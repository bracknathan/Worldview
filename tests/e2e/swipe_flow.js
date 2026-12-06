// Plays through the swipe flow on a phone-sized screen and fails on the first step that breaks.
// Run: node tests/e2e/swipe_flow.js            (needs Playwright with Chromium)
//      node tests/e2e/swipe_flow.js --shots DIR (also saves screenshots of each step)
// Covered: intro (main card first, reasons with dots), the intro question opening in its cloud, breadcrumb and ← / × navigation,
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
    // ---------- after the intro: its question opens in its cloud ----------
    await page.waitForFunction(() => window.__wv(`mode==="sky"&&!!sel&&nav.length===2`), null, { timeout: 8000 });
    await settle(900);
    check(await ev(`sel`) === topic && await ev(`nav[1].k`) === act, "after the intro its question should open in its cloud");
    log("intro question opens in its cloud");

    // ---------- breadcrumb and navigation ----------
    const inner = page.locator("#sky .cloud.sel .inner");
    const crumbs = async () => (await inner.locator(".bc").innerText()).replace(/\s+/g, " ").trim();
    const tName = await ev(`TOPICS[${JSON.stringify(topic)}]`);
    check(await crumbs() === `${tName} › ${title}`, `question path: "${await crumbs()}"`);
    log(`path on question: "${await crumbs()}"`); await shot("04-path-act");
    if (await inner.locator(".sech.reason").first().isHidden()) { await inner.locator("[data-acc]").click(); await settle(200); }
    await inner.locator(".sech.reason").first().click(); await settle();
    check(await ev(`nav[nav.length-1].t`) === "card", "reason card did not open");
    check(await crumbs() === `${tName} › ${title}`, `card path: "${await crumbs()}"`);
    log(`path on a reason card: "${await crumbs()}"`); await shot("05-path-card");
    await inner.locator("[data-back]").click(); await settle();
    check(await ev(`nav[nav.length-1].t`) === "act", "← on a card must go back to the question");
    log("← goes one level back (card → question)");
    await inner.locator(".bc [data-jump='0']").click(); await settle();
    check(await ev(`nav.length===1&&nav[0].t==="topic"`), "tapping the topic in the path must go to the topic");
    check(await crumbs() === tName, `topic path: "${await crumbs()}"`);
    check((await inner.locator("[data-back].hide").count()) === 1, "← must be hidden on the topic level");
    log(`tapping the topic in the path jumps there ("${tName}", no ←)`); await shot("06-path-topic");
    await inner.locator(`.bub[data-go="act:${act}"]`).click(); await settle();
    await inner.locator(".x").click(); await settle(900);
    check(await ev(`sel===null`), "× must close to the cloud overview");
    log("× closes to the clouds");
    // the one-time hint on the title is tapped away; then swiping goes on
    if (await page.locator("#scrim.tapaway").count()) await page.locator("#scrim").click({ force: true });
    await page.waitForFunction(() => window.__wv(`mode==="swipe"`), null, { timeout: 8000 });
    await settle(900);
    const ub = await page.locator('#btns [data-v="skip"]').boundingBox(); // where Undecided sits while swiping
    await page.locator("#home").click(); await settle(1000);
    check(await ev(`mode==="sky"&&sel===null`), "the title must open the whole worldview");
    log("title opens the whole worldview");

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
    await tapCard(); await settle(900);
    check(await ev(`mode`) === "sky", "after 'Your view' the game should return to the question");
    log("returns to the question in the worldview");

    check(!errors.length, "page errors: " + errors.join(" | "));
    console.log("SWIPE FLOW OK");
  } catch (e) {
    console.error("SWIPE FLOW FAILED: " + e.message);
    if (SHOTS) await shot("failure").catch(() => {});
    process.exitCode = 1;
  } finally { await browser.close(); srv.close(); }
}
main();
