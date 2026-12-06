// Plays through the swipe flow on a phone-sized screen and fails on the first step that breaks.
// Run: node tests/e2e/swipe_flow.js            (needs Playwright with Chromium)
//      node tests/e2e/swipe_flow.js --shots DIR (also saves screenshots of each step)
// Covered: intro (main card first, reasons with dots), the intro question opening in its cloud with the learn-by-doing hints (reasons, what others think, the cloud, keep swiping), breadcrumb and ← / × navigation,
// the "Swipe reasons" button (must not answer the question underneath), reasons with dots, "Your view".
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..", "..", "game");
const shotsAt = process.argv.indexOf("--shots"), SHOTS = shotsAt > 0 ? process.argv[shotsAt + 1] : null;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml" };

function serve() {
  const srv = http.createServer((req, res) => {
    const p = path.join(ROOT, decodeURIComponent(req.url.split("?")[0]).replace(/^\/$/, "/index.html"));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(p)] || "application/octet-stream" });
    fs.createReadStream(p).pipe(res);
  });
  return new Promise(r => srv.listen(0, "127.0.0.1", () => r(srv)));
}

let step = 0;
const log = m => console.log(`  ${String(++step).padStart(2)}. ${m}`);
function check(ok, msg) { if (!ok) throw new Error(msg); }

async function main() {
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, isMobile: true, hasTouch: true, reducedMotion: "no-preference" });
  const page = await ctx.newPage();
  // hermetic: no fonts, no database; the game must work offline
  await page.route(u => !u.href.startsWith(url), r => r.abort());
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + ".png") }); } };
  const ev = expr => page.evaluate(e => window.__wv(e), expr);
  const top = () => page.locator("#stage .card.top");
  const settle = (ms = 450) => page.waitForTimeout(ms);
  const topText = async () => ((await top().locator(".stmt").first().textContent({ timeout: 4000 })) || "").trim();
  const dots = async () => ev(`(()=>{const d=document.querySelector("#stage .card.top .spdots");if(!d)return null;const i=[...d.querySelectorAll("i")];return{n:i.length,cur:i.findIndex(x=>x.classList.contains("cur"))}})()`);
  const tapYes = async () => { await top().locator(".swy .yes").tap(); await settle(900); };
  const tapCard = async () => { await top().tap(); await settle(450); };

  try {
    await page.goto(url);
    await settle(600);
    const act = await ev(`SP.act`), title = await ev(`ACTS[SP.act].title`), topic = await ev(`ACTS[SP.act].topic`);
    console.log(`Intro act: ${act}`);

    // ---------- intro ----------
    check((await topText()).startsWith("What do you think about"), "intro card missing");
    log("intro card shown"); await shot("01-intro");
    await tapCard();
    const vText = await ev(`CARDS[SP.act+"_is_right"].text`);
    check(await topText() === vText, `main card should come first, got "${await topText()}"`);
    check(await dots() === null, "main card must not show reason dots");
    log("main card first, without dots"); await shot("02-main-card");
    await tapYes();
    check(await top().locator(".sbig").count() === 1, "percentage card missing after the main card");
    log("percentage card"); await tapCard();
    check((await topText()) === "Why do you think so?", "'Why do you think so?' card missing");
    await tapCard();
    let n = 0, k = 0;
    check(await ev(`flow(SP.act).length`) > 0, "intro act has no reasons");
    while (await dots()) {
      const d = await dots();
      // a Yes can add a follow-up value card, so the total may grow, but the current dot always moves on by one
      check(d.cur === k && d.n > k, `reason ${k + 1}: dots show ${d.cur + 1} of ${d.n}, expected ${k + 1}`);
      n = d.n;
      if (k === 0) await shot("03-reason-dots");
      await tapYes(); k++;
      if (await top().locator("[data-keep]").count()) await top().locator("[data-keep]").tap(), await settle();
    }
    check(k === n, `answered ${k} reasons, expected ${n}`);
    log(`${n} reasons, dots 1..${n} correct`);
    const coachText = async () => (await page.locator("#coach").isHidden()) ? null : (await page.locator("#coach .ct").innerText()).trim();
    // ---------- after the intro: the stack flies into its small cloud, then that cloud opens on the question ----------
    await page.waitForFunction(() => document.querySelectorAll(".flystack").length > 0, null, { timeout: 4000 });
    await settle(350); await shot("04a-stack-flies");
    log("the stack of cards flies into its small cloud");
    await page.waitForFunction(() => window.__wv(`mode==="sky"&&!!sel&&nav.length===2`), null, { timeout: 8000 });
    await settle(1000);
    check(await ev(`sel`) === topic && await ev(`nav[1].k`) === act, "after the intro its cloud should open on its question");
    check(await coachText() === null, "the question must stand alone for a moment before the first hint");
    await shot("04-question-alone"); await settle(1700);
    log("its cloud opens on the question");

    // ---------- learning by doing: dimmed screen, one bright target, one line ----------
    const inner = page.locator("#sky .cloud.sel .inner");
    const lit = sel => ev(`(()=>{const h=document.getElementById("hole"),t=${sel};if(h.hidden||!t)return false;const a=h.getBoundingClientRect(),b=t.getBoundingClientRect();return a.left<=b.left+1&&a.top<=b.top+1&&a.right>=b.right-1&&a.bottom>=b.bottom-1})()`);
    const state = () => ev(`JSON.stringify({mode,sel,nav,ot:CO.ot,A})`);
    const tapAt = async sel => { const b = await page.locator(sel).first().boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await settle(500); };
    // step 1, no dimming: both sections glow once, one quiet line; everything stays tappable
    check(await coachText() === null && await ev(`document.getElementById("hole").hidden`), "step 1 must not dim the screen: " + await coachText() + " " + await ev(`CO.ot+" "+outro+" "+JSON.stringify(nav)`));
    check(await ev(`document.querySelectorAll("#sky .cloud.sel .sech.glow").length`) === 2, "Your reasons and What others think must glow");
    check((await inner.locator(".olead").innerText()).trim() === "Explore your reasons and see what others think.", "quiet line missing");
    log("step 1: reasons and What others think glow, one quiet line, no dimming"); await shot("05-invite");
    await inner.locator("[data-acc]").click(); await settle(400);
    check(await inner.locator(".sech.reason").first().isVisible(), "Your reasons must open normally");
    log("Your reasons opens normally"); await shot("06-reasons-open");
    await inner.locator(".sech[data-sec]").filter({ hasText: "What others think" }).click(); await settle(700);
    check(await ev(`nav[nav.length-1].t`) === "sec", "What others think did not open");
    check(await coachText() === null, "no hint inside What others think");
    log("What others think opens, no hint"); await shot("07-others");
    await inner.locator("[data-back]").click(); await settle(2000);
    check(await coachText() === "Tap to see your whole worldview", `× hint after coming back: "${await coachText()}"`);
    check(await lit(`document.querySelector("#sky .cloud.sel .x")`), "× must be the bright spot");
    const s1 = await state(); await tapAt('#sky .cloud.sel .sech[data-sec]'); check(await state() === s1, "only × may react during its hint");
    log("back on the question: × bright, nothing else reacts"); await shot("08-hint-x");
    await inner.locator(".x").click(); await settle(350);
    check(await page.locator(".flyq").count() === 1, "× must start the flight of the question into its cloud");
    await shot("08b-flying"); await settle(400); await shot("08c-flying"); await settle(1400);
    check(await page.locator(".flyq").count() === 0, "the flying question must be gone after landing");
    check(await coachText() === null, "the whole worldview must show undimmed for a moment"); await shot("08d-worldview-alone"); await settle(2000);
    check(await ev(`mode==="sky"&&sel===null`), "× must show the whole worldview");
    check(await coachText() === "Tap to keep swiping", `hint 4: "${await coachText()}"`);
    check(await lit(`document.getElementById("pull")`), "hint 4: Swipe button must be the bright spot");
    log("× → the question flies into its cloud, whole worldview, Swipe button bright"); await shot("09-hint-swipe");
    const s3 = await state(); await page.locator(`#sky .cloud[data-k="${topic}"]`).click({ force: true }); await settle(600);
    check(await state() === s3, "clouds must not react during hint 4");
    await page.locator("#pull").tap(); await settle(1300);
    check(await ev(`mode==="swipe"`) && (await topText()).length > 0, "no swipe question after the hints");
    check(await coachText() === null, "no hint right after the intro: swiping goes straight on");
    log(`swiping goes on with "${await topText()}", no hint`);
    // the small-cloud hint comes once, after the 5th swipe
    for (let i = 0; i < 16 && (await coachText()) === null; i++) {
      if (await top().locator(".swy .yes").count()) await tapYes(); else await tapCard();
      await settle(300);
    }
    check(await ev(`Object.keys(A).length-CO.n5`) >= 5, "small-cloud hint came before the 5th swipe");
    check(await coachText() === "Tap the cloud anytime to see your worldview", `cloud hint: "${await coachText()}"`);
    check(await lit(`document.querySelector('#sky .cloud[data-k="${topic}"]')`), "cloud hint: the small cloud must be the bright spot");
    log(`after ${await ev(`Object.keys(A).length-CO.n5`)} swipes: the small cloud bright once`); await shot("10-hint-cloud");
    await tapAt(`#sky .cloud[data-k="${topic}"]`); await settle(800);
    check(await coachText() === null, "hint 5 must go away on a tap");
    check(await ev(`CO.ot`) === 6, "intro hints must be done");
    check(await ev(`mode==="sky"&&sel===null`), "tapping the small cloud must open the whole worldview");
    log("tapping the cloud ends the hints and opens the whole worldview"); await shot("11-worldview");
    await page.locator("#pull").tap(); await settle(1300);
    check(await ev(`mode==="swipe"`), "Swipe button must go back to swiping");
    const ub = await page.locator('#btns [data-v="skip"]').boundingBox(); // where Undecided sits while swiping

    // ---------- breadcrumb and navigation ----------
    await page.locator("#home").click(); await settle(1000);
    check(await ev(`mode==="sky"&&sel===null`), "the title must open the whole worldview");
    log("title opens the whole worldview");
    await page.locator(`#sky .cloud[data-k="${topic}"]`).click({ force: true }); await settle(1100);
    await inner.locator(`.bub[data-go="act:${act}"]`).click(); await settle();
    const crumbs = async () => (await inner.locator(".bc").innerText()).replace(/\s+/g, " ").trim();
    const tName = await ev(`TOPICS[${JSON.stringify(topic)}]`);
    check(await crumbs() === `${tName} › ${title}`, `question path: "${await crumbs()}"`);
    log(`path on question: "${await crumbs()}"`); await shot("10-path-act");
    if (await inner.locator(".sech.reason").first().isHidden()) { await inner.locator("[data-acc]").click(); await settle(200); }
    await inner.locator(".sech.reason").first().click(); await settle();
    check(await ev(`nav[nav.length-1].t`) === "card", "reason card did not open");
    check(await crumbs() === `${tName} › ${title}`, `card path: "${await crumbs()}"`);
    log(`path on a reason card: "${await crumbs()}"`);
    await inner.locator("[data-back]").click(); await settle();
    check(await ev(`nav[nav.length-1].t`) === "act", "← on a card must go back to the question");
    log("← goes one level back (card → question)");
    await inner.locator(".bc [data-jump='0']").click(); await settle();
    check(await ev(`nav.length===1&&nav[0].t==="topic"`), "tapping the topic in the path must go to the topic");
    check(await crumbs() === tName, `topic path: "${await crumbs()}"`);
    check((await inner.locator("[data-back].hide").count()) === 1, "← must be hidden on the topic level");
    log(`tapping the topic in the path jumps there ("${tName}", no ←)`);
    await inner.locator(".x").click(); await settle(900);
    check(await ev(`sel===null`), "× must close to the cloud overview");
    log("× closes to the clouds");

    // ---------- Swipe reasons → main card first, dots, Your view ----------
    const other = await ev(`(()=>{const a=Object.keys(ACTS).find(a=>a!==SP.act&&!((a+"_is_right") in A)&&inDeck(CARDS[a+"_is_right"]||{})&&flow(a).length>0);return a?{a,t:ACTS[a].topic}:null})()`);
    check(other, "no second question with reasons found");
    await page.locator(`#sky .cloud[data-k="${other.t}"]`).click({ force: true }); await settle(1100);
    check(await ev(`sel`) === other.t, "cloud did not open");
    await inner.locator(`.bub[data-go="act:${other.a}"]`).click(); await settle();
    check((await page.locator("#pullt").textContent()) === "Swipe reasons", `Swipe button says "${await page.locator("#pullt").textContent()}"`);
    log(`"Swipe reasons" on ${other.a}`);
    const before = await ev(`JSON.stringify(A)`);
    // on a phone the finger is wider than the gap between the Swipe button and the Undecided button that appears above it,
    // so the late click of the same tap can land there. Emulate it: tap Swipe, then click right away where Undecided appears.
    await page.locator("#pull").tap(); await settle(450); await page.mouse.click(ub.x + ub.width / 2, ub.y + ub.height / 2); await settle(900);
    check(await ev(`JSON.stringify(A)`) === before, "tapping Swipe reasons changed an answer (tap went through to a button underneath)");
    const q = other.a + "_is_right";
    check(await ev(`mode`) === "swipe", "Swipe reasons did not open the deck");
    check(!(await ev(`${JSON.stringify(q)} in A`)), "tapping Swipe reasons answered the question underneath");
    check(await topText() === await ev(`CARDS[${JSON.stringify(q)}].text`), `deck must start with the main card, got "${await topText()}"`);
    check(await dots() === null, "main card must not show reason dots");
    log("deck starts with the main card, unanswered, no dots"); await shot("07-swipe-reasons-main");
    await tapYes();
    check((await topText()) === "Why do you think so?", "'Why do you think so?' missing after the main card");
    await tapCard();
    // reasons shared with questions answered before already count as done, so the first dot may not be the first
    const k0 = await ev(`reasonsDone(${JSON.stringify(other.a)})`); k = k0;
    let lastDots = null;
    while (await dots()) {
      const d = await dots();
      check(d.cur === k, `reason ${k + 1}: current dot is ${d.cur + 1}`);
      lastDots = d; await tapYes(); k++;
      if (await top().locator("[data-keep]").count()) await top().locator("[data-keep]").tap(), await settle();
    }
    check(k > k0 && lastDots && lastDots.n === k, `ended at dot ${k}, dots said ${lastDots && lastDots.n}`);
    log(`${k - k0} reasons with dots (${k} of ${k} done)`);
    check((await top().locator(".shead").textContent()) === "Your view", "'Your view' card missing after the last reason");
    log("'Your view' card"); await shot("08-your-view");
    await top().tap(); await settle(300);
    check(await page.locator(".flystack").count() > 0, "end of the reasons stack: the cards must fly into the worldview");
    await shot("08b-stack-end"); await settle(1600);
    log("end of the reasons stack: the cards fly into the small cloud");
    check(await ev(`mode`) === "sky", "after 'Your view' the game should return to the question");
    log("returns to the question in the worldview");

    // a question whose reasons were all turned down must still show "Your reasons" (it used to go missing)
    check(await ev(`(()=>{const a=SP.act,keep=JSON.stringify(A);ARGS.filter(x=>x.act===a).forEach(x=>A[x.premises[0]]="no");const h=lvAct(a);A=JSON.parse(keep);return /Your reasons/.test(h)&&/None convinced you yet/.test(h)})()`), "Your reasons missing when no reason was accepted");
    log("Your reasons shows even when no reason was accepted");
    check(!errors.length, "page errors: " + errors.join(" | "));
    console.log("SWIPE FLOW OK");
  } catch (e) {
    console.error("SWIPE FLOW FAILED: " + e.message);
    if (SHOTS) await shot("failure").catch(() => {});
    process.exitCode = 1;
  } finally { await browser.close(); srv.close(); }
}
main();
