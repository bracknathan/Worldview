// Plays through the swipe flow on a phone-sized screen and fails on the first step that breaks.
// Run: node tests/e2e/swipe_flow.js            (needs Playwright with Chromium)
//      node tests/e2e/swipe_flow.js --shots DIR (also saves screenshots of each step)
// Covered: intro (main card first, reasons with dots), the intro question opening in its cloud with the learn-by-doing hints (reasons, what others think, the cloud, keep swiping), breadcrumb and ← / × navigation,
// the "Swipe reasons" button (must not answer the question underneath), reasons with dots, the stack flying into its cloud.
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
  // until finite CSS animations are done: CI machines are slower, and a tap during a fade can miss its target
  const idle = () => page.waitForFunction(() => !document.getAnimations().some(a => a.playState === "running" && a.effect && a.effect.getTiming().iterations !== Infinity), null, { timeout: 3000, polling: 50 }).catch(() => {});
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
    check(await top().locator(".shead").count() === 0, "first card must not have the Share your worldview line");
    log("intro card shown"); await shot("01-intro");
    await tapCard();
    const vText = await ev(`CARDS[SP.act+"_is_right"].text`);
    check(await topText() === vText, `main card should come first, got "${await topText()}"`);
    check(await dots() === null, "main card must not show reason dots");
    log("main card first, without dots"); await shot("02-main-card");
    const introBox = await top().boundingBox();
    await tapYes();
    check(await top().locator(".sbig").count() === 1, "percentage card missing after the main card");
    check(await top().locator(".ssplit").count() === 0 && /see it like you|voted like you/.test(await top().locator(".sl1").innerText()) && await top().locator(".sl2").count() === 1 && await top().locator(".ssrc").count() === 1, "intro percentage card: your share, the other two, the source; no bar chart");
    // every intro question, every answer: each of the lines fits on one line
    const wide = await ev(`(()=>{const keep=JSON.stringify(A),sp=JSON.stringify(SP),bad=[];for(const a of introPool())for(const g of ["yes","no","skip"]){A={};A[a+"_is_right"]=g;SP={act:a,step:2,end:false};renderDeck();document.querySelectorAll("#stage .sbig").forEach(b=>b.textContent=b.dataset.n+"%");document.querySelectorAll("#stage .sl1,#stage .sl2").forEach(l=>{if(l.scrollWidth>l.clientWidth)bad.push(a+"/"+g+": "+l.textContent)});const t1=document.querySelector("#stage .sl1t"),t2=document.querySelector("#stage .sl2");if(t1&&t2&&getComputedStyle(t1).fontSize!==getComputedStyle(t2).fontSize)bad.push(a+"/"+g+": sizes differ")}A=JSON.parse(keep);SP=JSON.parse(sp);renderDeck();return bad})()`);
    check(!wide.length, "survey lines too wide: " + wide.slice(0, 4).join(" | ")); await settle(900);
    log("percentage card (no bar chart)"); await shot("02b-percentage"); await tapCard();
    await settle(500);
    check((await topText()) !== "Why do you think so?" && await dots() !== null, "after the percentage card the reasons follow right away, no 'Why do you think so?' card");
    let n = 0, k = 0;
    check(await ev(`flow(SP.act).length`) > 0, "intro act has no reasons");
    while (await dots()) {
      const d = await dots();
      // a Yes can add a follow-up value card, so the total may grow, but the current dot always moves on by one
      check(d.cur === k && d.n > k, `reason ${k + 1}: dots show ${d.cur + 1} of ${d.n}, expected ${k + 1}`);
      n = d.n;
      if (k === 0) { check(await ev(`document.querySelector("#stage .card.top .spdots").classList.contains("in")`), "intro: the dots must come in on the first reason"); await shot("03-reason-dots"); }
      if (k === 1) check(!(await ev(`document.querySelector("#stage .card.top .spdots").classList.contains("in")`)), "the dots come in only once per stack");
      await tapYes(); k++;
      if (await top().locator("[data-keep]").count()) await top().locator("[data-keep]").tap(), await settle();
    }
    check(k === n, `answered ${k} reasons, expected ${n}`);
    log(`${n} reasons, dots 1..${n} correct`);
    const coachText = async () => (await page.locator("#coach").isHidden()) ? null : (await page.locator("#coach .ct").innerText()).trim();
    // ---------- after the intro: the question opens right away ----------
    const inner = page.locator("#sky .cloud.sel .inner");
    const lit = sel => ev(`(()=>{const h=document.getElementById("hole"),t=${sel};if(h.hidden||!t)return false;const a=h.getBoundingClientRect(),b=t.getBoundingClientRect();return a.left<=b.left+1&&a.top<=b.top+1&&a.right>=b.right-1&&a.bottom>=b.bottom-1})()`);
    const state = () => ev(`JSON.stringify({mode,sel,nav,ot:CO.ot,A})`);
    const tapAt = async sel => { const b = await page.locator(sel).first().boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await settle(500); };
    await settle(150);
    check(await ev(`mode==="sky"&&sel===${JSON.stringify(topic)}&&nav.length===2&&nav[1].k===${JSON.stringify(act)}`), "right after the intro stack its question must open");
    check(await ev(`[...document.querySelectorAll("#sky .cloud:not(.sel)")].every(c=>getComputedStyle(c).opacity==="0")`), "no other clouds while the question opens");
    check(await page.locator(".flystack").count() === 0, "no fly animation before the question");
    await settle(900);
    check(!(await ev(`document.querySelector(".cloud.sel").classList.contains("lvtopic")`)), "the question must open as a card");
    check(await coachText() === null && await ev(`document.getElementById("hole").hidden`), "no hints, no dimming on the card");
    check(await ev(`document.querySelector("#sky .cloud.sel .x").classList.contains("soft")`), "× must glow softly");
    check(await ev(`getComputedStyle(document.getElementById("pull")).opacity==="0"&&getComputedStyle(document.getElementById("pull")).pointerEvents==="none"`), "no Swipe button on the intro card, only ×");
    log("right after the stack the question opens as a card, × glows, no Swipe button, no hints");
    await ev(`document.querySelector("#sky .cloud.sel .x").getAnimations().forEach(a=>{a.currentTime=900;a.pause()})`); await shot("05-card"); await ev(`document.querySelector("#sky .cloud.sel .x").getAnimations().forEach(a=>a.play())`);
    // free exploring: everything works, nothing moves on by itself
    const rot = sel => ev(`getComputedStyle(document.querySelector(${JSON.stringify(sel)})).transform`);
    check(/^matrix\(0(\.0+)?(e-\d+)?, 1/.test(await rot("#sky .cloud.sel .inner [data-acc] i")) || (await rot("#sky .cloud.sel .inner [data-acc] i")).startsWith("matrix(6.1"), "Your reasons (dropdown) must show ⌄: " + await rot("#sky .cloud.sel .inner [data-acc] i"));
    check(await rot("#sky .cloud.sel .inner .sech[data-sec] i") === "none", "sections that open a new view must show ›");
    await inner.locator("[data-acc]").click(); await settle(400);
    check(/, -1, /.test(await rot("#sky .cloud.sel .inner [data-acc] i")), "open dropdown must show ⌃: " + await rot("#sky .cloud.sel .inner [data-acc] i"));
    check(await inner.locator(".sech.reason").first().isVisible(), "Your reasons must open");
    await inner.locator(".sech[data-sec]").filter({ hasText: "What others think" }).click(); await settle(700);
    check(await ev(`nav[nav.length-1].t`) === "sec", "What others think did not open");
    await inner.locator("[data-back]").click(); await settle(3000);
    check(await ev(`!!outro&&nav[nav.length-1].t==="act"`) && await coachText() === null, "nothing may move on by itself");
    log("free exploring, nothing moves on by itself");
    // the intro ends here: × just closes to the clouds, no more hints anywhere
    await inner.locator(".x").click({ force: true }); await settle(350);
    check(await page.locator(".flycard").count() === 1, "× on the intro card: the card must fly into its cloud"); await shot("07-card-flies-home");
    await settle(1000);
    check(await page.locator(".flycard").count() === 0 && await ev(`getComputedStyle(document.querySelector('#sky .cloud[data-k="'+${JSON.stringify(topic)}+'"]')).opacity==="1"`), "after the fly the cloud must be visible");
    check(await ev(`mode==="sky"&&sel===null&&!outro`), "× must close to the whole worldview and end the intro");
    await settle(2500);
    check(await coachText() === null, "no hint after the intro"); await shot("08-worldview-no-hint");
    { const g = await ev(`(()=>{const cs=[...document.querySelectorAll("#sky .cloud")].map(c=>c.getBoundingClientRect());return [Math.min(...cs.map(r=>r.top))-document.getElementById("home").getBoundingClientRect().bottom,document.getElementById("pull").getBoundingClientRect().top-Math.max(...cs.map(r=>r.bottom))]})()`);
      check(Math.abs(g[0] - g[1]) < 24, `the worldview must sit in the middle between title and Swipe button (gaps ${g.map(Math.round)})`); }
    log("the worldview sits in the middle");
    log("× closes to the whole worldview, no hints");
    await page.locator("#pull").tap(); await settle(1300);
    check(await ev(`mode==="swipe"`) && (await topText()).length > 0, "the Swipe button must go on with a question");
    { const b = await top().boundingBox(); check(Math.abs(b.width - introBox.width) < 2 && Math.abs(b.height - introBox.height) < 2, `swipe cards must keep the intro size: intro ${Math.round(introBox.width)}×${Math.round(introBox.height)}, later ${Math.round(b.width)}×${Math.round(b.height)}`); }
    log("swipe cards are as big as in the intro");
    for (let i = 0; i < 7; i++) { if (await top().locator(".swy .yes").count()) await tapYes(); else await tapCard(); await settle(300);
      check(await coachText() === null, "no hint while swiping after the intro"); }
    log("swiping goes on, no hints");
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
    await idle(); await inner.locator(".sech.reason").first().click(); await settle();
    check(await ev(`nav[nav.length-1].t`) === "card", "reason card did not open");
    check(await crumbs() === `${tName} › ${title}`, `card path: "${await crumbs()}"`);
    log(`path on a reason card: "${await crumbs()}"`);
    await idle(); await inner.locator("[data-back]").click(); await settle(); await idle();
    check(await ev(`nav[nav.length-1].t`) === "act", "← on a card must go back to the question");
    log("← goes one level back (card → question)");
    await inner.locator(".bc [data-jump='0']").click(); await settle(); await idle();
    check(await ev(`nav.length===1&&nav[0].t==="topic"`), "tapping the topic in the path must go to the topic: " + await ev(`JSON.stringify({nav,mode,sel,outro})`));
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
    await tapYes(); await settle(500);
    check((await topText()) !== "Why do you think so?" && await dots() !== null, "after the main card the reasons follow right away, no extra card");
    check(await ev(`document.querySelector("#stage .card.top .spdots").classList.contains("in")`), "the dots must come in on the first reason (the separator)");
    log("no extra card between the main card and its reasons; the dots come in on the first reason"); await shot("07b-first-reason");
    // reasons shared with questions answered before already count as done, so the first dot may not be the first
    const k0 = await ev(`reasonsDone(${JSON.stringify(other.a)})`); k = k0;
    let lastDots = null;
    while (await dots()) {
      const d = await dots();
      check(d.cur === k, `reason ${k + 1}: current dot is ${d.cur + 1}`);
      lastDots = d;
      if (d.cur === d.n - 1) { // the last reason: the whole stack flies into the cloud, no summary card
        await top().locator(".swy .yes").tap(); await settle(350);
        check(await page.locator(".flystack").count() > 0, "end of the reasons stack: the cards must fly into the worldview");
        await shot("08b-stack-end"); await settle(1800); k++; break;
      }
      await tapYes(); k++;
      if (await top().locator("[data-keep]").count()) await top().locator("[data-keep]").tap(), await settle();
    }
    check(k > k0 && lastDots && lastDots.n === k, `ended at dot ${k}, dots said ${lastDots && lastDots.n}`);
    log(`${k - k0} reasons with dots (${k} of ${k} done)`);
    check(await page.locator("#stage .shead").count() === 0, "no 'Your view' card after the last reason");
    log("end of the reasons stack: the cards fly into the small cloud, no summary card");
    check(await ev(`mode`) === "sky", "after the last reason the game should return to the question");
    log("returns to the question in the worldview");

    // answered on the card, then "Swipe reasons": the reasons start right away, no repeat of the question, no "Why do you think so?"
    const third = await ev(`(()=>{const a=Object.keys(ACTS).find(a=>a!==SP.act&&a!==${JSON.stringify(other.a)}&&CARDS[a+"_is_right"]&&flow(a).length>0);return a?{a,t:ACTS[a].topic}:null})()`);
    check(third, "no third question with reasons found");
    await page.locator("#home").click(); await settle(900);
    await page.locator(`#sky .cloud[data-k="${third.t}"]`).click({ force: true }); await settle(1100);
    await inner.locator(`.bub[data-go="act:${third.a}"]`).click(); await settle();
    await inner.locator(`.yn [data-set="${third.a}_is_right:yes"]`).click(); await settle();
    await page.locator("#pull").tap(); await settle(1000);
    check(await ev(`mode`) === "swipe", "Swipe reasons did not open the deck");
    const firstText = await topText();
    check(firstText !== await ev(`CARDS[${JSON.stringify(third.a + "_is_right")}].text`) && firstText !== "Why do you think so?", `after answering on the card the reasons must start right away, got "${firstText}"`);
    check(await dots() !== null, "the first reason must show its dots");
    log("answered on the card → Swipe reasons starts with the first reason"); await shot("09-answered-then-reasons");

    // saying yes to a reason on its card must update "Your reasons" right away (it used to stay at "None convinced you yet")
    check(await ev(`(()=>{const a=SP.act,keep=JSON.stringify(A);ARGS.filter(x=>x.act===a).forEach(x=>{x.premises.forEach(q=>delete A[q]);A[mainOf(x)]="no"});const p=ARGS.find(x=>x.act===a);A[mainOf(p)]="yes";const h=lvAct(a);A=JSON.parse(keep);return /Your reasons/.test(h)&&!/None convinced you yet/.test(h)&&/1 reason/.test(h)})()`), "Your reasons does not count a reason you said yes to");
    log("Your reasons counts a reason right after you say yes to it");
    // all reasons answered, some yes: "Your reasons" must count them ("x reasons for, y against"), never "None convinced you yet"
    check(await ev(`(()=>{const keep=JSON.stringify(A);let ok=true;for(const a of introPool()){A={};A[a+"_is_right"]="yes";for(let i=0;i<40;i++){const f=flow(a);if(!f.length)break;A[f[0].id]=i%3===2?"no":"yes"}
const h=lvAct(a);if(!/Your reasons/.test(h)||/None convinced/.test(h)||!/reasons? (for|against)/.test(h))ok=false}A=JSON.parse(keep);return ok})()`), "Your reasons must count the reasons after all were answered");
    log("all reasons answered: Your reasons counts them for every intro question");
    // a question whose reasons were all turned down must still show "Your reasons" (it used to go missing)
    check(await ev(`(()=>{const a=SP.act,keep=JSON.stringify(A);ARGS.filter(x=>x.act===a).forEach(x=>A[mainOf(x)]="no");const h=lvAct(a);A=JSON.parse(keep);return /Your reasons/.test(h)&&/None convinced you yet/.test(h)})()`), "Your reasons missing when no reason was accepted");
    log("Your reasons shows even when no reason was accepted");
    // every reason asked in a stack is listed under Your reasons, also the ones that did not convince you
    const miss = await ev(`(()=>{const keep=JSON.stringify(A),bad=[];for(const a of Object.keys(ACTS)){if(!CARDS[a+"_is_right"])continue;for(const pat of [0,1,2]){A={};A[a+"_is_right"]="yes";for(let i=0;i<60;i++){const f=flow(a);if(!f.length)break;A[f[0].id]=pat===0?"yes":pat===1?(i%2?"no":"yes"):"no"}
const h=lvAct(a);ARGS.filter(x=>x.act===a&&x.premises[0] in A).forEach(x=>{if(!h.includes('data-go="card:'+x.premises[0]+'"'))bad.push(a+"/"+pat+": "+x.premises[0])})}}A=JSON.parse(keep);return bad})()`);
    check(!miss.length, "reasons asked but not listed: " + miss.slice(0, 5).join(" | "));
    log("every asked reason is listed under Your reasons");
    // a reason's card shows its second premise as "Assumes: ..." only when it is contested; trivial premises are shown nowhere
    const asmBad = await ev(`(()=>{const bad=[];for(const x of ARGS){const m=mainOf(x),h=lvCard(m);x.premises.filter(q=>q!==m).forEach(q=>{const on=h.includes('data-go="card:'+q+'"');if(CARDS[q].trivial&&on)bad.push("trivial shown: "+q);if(!CARDS[q].trivial&&!on)bad.push("contested missing: "+m+" → "+q)})}return bad})()`);
    check(!asmBad.length, "Assumes line wrong: " + asmBad.slice(0, 5).join(" | "));
    log("Assumes shows contested second premises only, trivial ones nowhere");
    // per reason exactly one card is asked, its main premise; no follow-up cards, trivial premises never
    const asked = await ev(`(()=>{const keep=JSON.stringify(A),bad=new Set();for(const a of Object.keys(ACTS)){if(!CARDS[a+"_is_right"])continue;for(const pat of [0,1]){A={};A[a+"_is_right"]="yes";const seen=[];for(let i=0;i<60;i++){const f=flow(a);if(!f.length)break;seen.push(f[0].id);A[f[0].id]=pat?"no":"yes"}
const mains=new Set(ARGS.filter(x=>x.act===a).map(mainOf));seen.forEach(id=>{if(!mains.has(id))bad.add("not a main premise: "+id);if(CARDS[id].trivial)bad.add("trivial: "+id)});mains.forEach(m=>{if(!seen.includes(m))bad.add("main not asked: "+m)})}}
A={};for(let i=0;i<400;i++){const q=queue();if(!q.length)break;if(q[0].trivial||ASSUMED.has(q[0].id))bad.add("in deck: "+q[0].id);A[q[0].id]=i%3?"yes":"no"}A=JSON.parse(keep);return [...bad]})()`);
    check(!asked.length, "reason cards asked wrongly: " + asked.slice(0, 6).join(" | "));
    log("one card per reason (its main premise), no follow-ups, trivial never asked");
    // the Your reasons summary always matches the rows it lists (convincing ones counted, turned-down ones faded and not counted)
    const cnt = await ev(`(()=>{const keep=JSON.stringify(A),bad=[];for(const a of Object.keys(ACTS)){if(!CARDS[a+"_is_right"])continue;for(const g of ["yes","no","skip"])for(const pat of [0,1,2]){A={};A[a+"_is_right"]=g;let i=0;for(;i<60;i++){const f=flow(a);if(!f.length)break;A[f[0].id]=pat===0?"yes":pat===1?(i%2?"no":"yes"):(i%3?"yes":"no")}
const d=document.createElement("div");d.innerHTML=lvAct(a);const tz=d.querySelector("[data-acc] .tz");if(!tz)continue;const rows=[...d.querySelectorAll(".reasons .sech.reason:not(.off) .sect")].map(x=>x.textContent),n=t=>{const m=tz.textContent.match(new RegExp("([0-9]+)( reasons?)? "+t));return m?+m[1]:0};
const f1=rows.filter(r=>/Because|For/.test(r)).length,f2=rows.filter(r=>/Even though|Against/.test(r)).length;if(n("for")+n("against")!==rows.length)bad.push(a+"/"+g+"/"+pat+": "+tz.textContent+" vs "+rows.length+" rows")}}A=JSON.parse(keep);return bad})()`);
    check(!cnt.length, "Your reasons summary does not match its list: " + cnt.slice(0, 4).join(" | "));
    log("Your reasons summary matches the listed reasons (all acts, all answers)");
    // progress dots: in every reasons stack the dot count known at the first card is never exceeded (value cards that only appear after a Yes are counted up front)
    const dotBad = await ev(`(()=>{const keep=JSON.stringify(A),bad=[];for(const a of Object.keys(ACTS)){if(!CARDS[a+"_is_right"])continue;for(const pat of [0,1,2]){A={};A[a+"_is_right"]="yes";const tot=reasonsDone(a)+reasonsLeft(a);let n=0;
for(let i=0;i<60;i++){const f=flow(a);if(!f.length)break;n++;const t=reasonsDone(a)+reasonsLeft(a);if(t>tot||reasonsDone(a)>=t)bad.push(a+"/"+pat+" step "+n+": "+reasonsDone(a)+"/"+t+" of "+tot);A[f[0].id]=pat===0?"yes":pat===1?(i%2?"no":"yes"):"no"}
if(pat===0&&n!==tot)bad.push(a+": "+n+" cards but "+tot+" dots")}}A=JSON.parse(keep);return bad})()`);
    check(!dotBad.length, "dots do not match the stack: " + dotBad.slice(0, 5).join(" | "));
    log("dots match the reasons stack in every topic");
    // mismatch card: three light options; Rethink shows the answer buttons, Missing a reason opens a comment box
    await ev(`(()=>{const a=SP.act;ARGS.filter(x=>x.act===a).forEach(x=>{A[x.premises[0]]=x.stance==="pro"?"no":"yes";A[x.premises[1]]=x.stance==="pro"?"no":"yes"});A[a+"_is_right"]="yes";mode="swipe";why=null;const t=tensions().find(t=>t.act===a);if(t)showGotcha(t);return !!t})()`);
    await settle(400);
    const gbtn = await page.locator(".card.gc .gacts button").allInnerTexts();
    check(JSON.stringify(gbtn) === JSON.stringify(["Rethink my answer", "My reason is missing", "I can live with that"]), "mismatch options wrong: " + JSON.stringify(gbtn));
    check(await ev(`(()=>{const bs=[...document.querySelectorAll(".card.gc .gacts button")].map(b=>getComputedStyle(b));return bs.every(c=>c.textAlign===bs[0].textAlign&&c.backgroundColor===bs[0].backgroundColor&&c.color===bs[0].color)})()`), "mismatch options must look the same");
    check(await ev(`document.getElementById("stats").textContent===""`), "no mismatch counter at the top");
    await shot("10-mismatch");
    await page.locator(".card.gc [data-view=rethink]").click(); await settle(300);
    check(await page.locator(".card.gc .grethink button").count() === 3, "Rethink my answer must show Yes / Undecided / No");
    await page.locator(".card.gc [data-back]").click(); await settle(300);
    await page.locator(".card.gc [data-view=missing]").click(); await settle(300);
    check(await page.locator(".card.gc .gmiss textarea").isVisible(), "My reason is missing must open a comment box");
    await shot("11-missing-reason");
    check(await ev(`actState(SP.act).mismatch&&!/mismatch/i.test(lvTopic(ACTS[SP.act].topic))&&/Your reasons point the other way/.test(lvAct(SP.act))`), "topic level must show only names, the question says 'Your reasons point the other way'");
    log("mismatch: three equal options (Rethink my answer, My reason is missing, I can live with that), no counter, nothing on the topic level");
    check(await ev(`!document.querySelector("#stage a[href^=http], #sky a[href^=http]") && !svSrc({url:"https://x",source:"S",country:"C",year:1}).includes("<a")`), "survey sources must be text, not links");
    log("sources are plain text, no links out of the game");
    // "Not interested" on the intro question: the intro goes on with another question, no old guided hints anywhere
    await ev(`(localStorage.clear(),1)`); await page.reload(); await settle(800);
    const act1 = await ev(`SP.act`);
    await tapCard();
    await page.locator('#btns [data-v="pass"]').tap(); await settle(900);
    const act2 = await ev(`SP.act`);
    check(act2 !== act1 && await topText() === await ev(`CARDS[SP.act+"_is_right"].text`) && await ev(`!SP.end`), "Not interested must go on with another intro question");
    await shot("12-not-interested-next");
    await tapYes(); await tapCard(); await tapCard();
    for (let i = 0; i < 12 && await ev(`!SP.end||!!outro===false&&mode==="swipe"`); i++) { if (await top().locator(".swy .yes").count()) await tapYes(); else await tapCard(); await settle(200); if (await ev(`!!outro`)) break; }
    check(await ev(`!!outro&&mode==="sky"`), "after Not interested the intro must end with the question card like always");
    for (let i = 0; i < 6; i++) { await settle(700); check(await page.locator("#coach").isHidden() && await ev(`document.getElementById("hole").hidden&&!document.body.classList.contains("guide")`), "no old guided hints after Not interested"); }
    log("Not interested → another intro question, ends on the card, no old hints");
    check(!errors.length, "page errors: " + errors.join(" | "));
    console.log("SWIPE FLOW OK");
  } catch (e) {
    console.error("SWIPE FLOW FAILED: " + e.message);
    if (SHOTS) await shot("failure").catch(() => {});
    process.exitCode = 1;
  } finally { await browser.close(); srv.close(); }
}
main();
