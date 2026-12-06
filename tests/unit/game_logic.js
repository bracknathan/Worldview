// Unit tests for the game logic in game/index.html. The logic runs in the real page (no copy), driven through window.__wv.
// Run: node tests/unit/game_logic.js   (needs Playwright with Chromium; ~10 s)
// Covered:
//   1. "Your reasons" count ("3 reasons for, 1 against")
//   2. "It's a mismatch!" only when the answer contradicts the judged reasons (every act)
//   3. progress dots = number of cards in the reasons stack (every act, several answer patterns)
//   4. two UI rules: Yes/No/Undecided can be tapped on a card, × can be tapped in the worldview (phone and desktop)
// The z3 validity of every argument is tested in tests/unit/test_logic.py.
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..", "..", "game");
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

let failed = 0, passed = 0;
function test(name, problems) {
  if (problems.length) { failed++; console.log(`  FAIL ${name}`); problems.slice(0, 8).forEach(p => console.log(`       - ${p}`)); if (problems.length > 8) console.log(`       ... ${problems.length - 8} more`); }
  else { passed++; console.log(`  ok   ${name}`); }
}

// Helpers injected into the page. They only set answers (A) and call the game's own functions.
const HELPERS = () => {
  const H = window.__T = {};
  H.reset = (ans = {}) => { window.__wv("A=" + JSON.stringify(ans)); };
  H.A = () => window.__wv("A");
  H.state = act => window.__wv(`actState(${JSON.stringify(act)})`);
  // accept a reason: yes to its claim and to the value it needs (trivial values already count as yes)
  H.accept = x => { const A = H.A(); A[x.has.id] = "yes"; const s = H.state(x.arg.act), y = [...s.pros, ...s.cons].find(y => y.has.id === x.has.id); if (y.vo.v !== true) A[y.vo.via || y.val.id] = "yes"; };
  H.reject = x => { H.A()[x.has.id] = "no"; };
  H.acts = () => window.__wv("Object.keys(ACTS)").filter(a => window.__wv(`!!CARDS[${JSON.stringify(a + "_is_right")}]`) && window.__wv(`ARGS.some(x=>x.act===${JSON.stringify(a)})`));
  // the "Your reasons" line as the worldview shows it
  H.yourReasons = act => { const d = document.createElement("div"); d.innerHTML = window.__wv(`lvAct(${JSON.stringify(act)})`);
    const sec = [...d.querySelectorAll(".sech")].find(b => b.querySelector(".sect") && b.querySelector(".sect").textContent === "Your reasons");
    return { teaser: sec ? sec.querySelector(".tz").textContent : null, mismatch: d.textContent.includes("It’s a mismatch!") }; };
};

const plural = (n, w) => n + (n === 1 ? " reason" : " reasons") + " " + w;

async function main() {
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  const open = async (viewport, mobile) => {
    const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, reducedMotion: "reduce" });
    // returning player: intro done, no hints
    await ctx.addInitScript(() => { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", 1); localStorage.setItem("wv_intro", JSON.stringify({ end: true })); localStorage.setItem("wv_coach", JSON.stringify({ ot: 6, cloud: 1, taught: 1 })); } });
    const page = await ctx.newPage();
    await page.route(u => !u.href.startsWith(url), r => r.abort()); // hermetic: no fonts, no database
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(url); await page.waitForTimeout(500);
    await page.evaluate(HELPERS);
    return page;
  };
  try {
    const page = await open({ width: 390, height: 844 }, true);
    const run = fn => page.evaluate(fn);

    // ---------- 1. "Your reasons" count ----------
    test("countText wording", await run(() => {
      const c = (f, a) => window.__wv(`countText(${f},${a})`), p = [];
      const want = [[3, 1, "3 reasons for, 1 against"], [1, 0, "1 reason for"], [0, 2, "2 reasons against"], [1, 1, "1 reason for, 1 against"], [0, 0, ""]];
      for (const [f, a, w] of want) if (c(f, a) !== w) p.push(`countText(${f},${a}) = "${c(f, a)}", expected "${w}"`);
      return p;
    }));
    test("Your reasons counts the accepted reasons (every act)", await run(() => {
      const T = window.__T, p = [];
      const plural = (n, w) => n + (n === 1 ? " reason" : " reasons") + " " + w;
      const expect = (f, a) => f ? plural(f, "for") + (a ? ", " + a + " against" : "") : a ? plural(a, "against") : "";
      for (const act of T.acts()) {
        const s0 = T.state(act);
        // Yes to the question, all pros accepted, one con accepted, the other cons rejected
        T.reset({ [act + "_is_right"]: "yes" });
        s0.pros.forEach(T.accept); s0.cons.forEach((x, i) => i ? T.reject(x) : T.accept(x));
        const off = n => ""; // turned-down reasons are listed in the dropdown, not counted in the summary
        let got = T.yourReasons(act).teaser, want = expect(s0.pros.length, Math.min(1, s0.cons.length)) + off(Math.max(0, s0.cons.length - 1));
        if (got !== want) p.push(`${act} (yes): "${got}", expected "${want}"`);
        // No to the question: the cons are the reasons for your view
        T.reset({ [act + "_is_right"]: "no" });
        s0.cons.forEach(T.accept); s0.pros.forEach(T.reject);
        got = T.yourReasons(act).teaser; want = expect(s0.cons.length, 0) + off(s0.pros.length);
        if (got !== want) p.push(`${act} (no): "${got}", expected "${want}"`);
        // every reason turned down
        T.reset({ [act + "_is_right"]: "yes" });
        [...s0.pros, ...s0.cons].forEach(T.reject);
        got = T.yourReasons(act).teaser;
        if (got !== "None convinced you yet") p.push(`${act} (all rejected): "${got}", expected "None convinced you yet"`);
      }
      return p;
    }));

    // ---------- 2. mismatch ----------
    test("mismatch only when the answer contradicts the judged reasons (every act)", await run(() => {
      const T = window.__T, p = [];
      for (const act of T.acts()) {
        const s0 = T.state(act), v = act + "_is_right";
        const mm = () => window.__wv(`actState(${JSON.stringify(act)}).mismatch`);
        const inList = () => window.__wv(`tensions().some(t=>t.act===${JSON.stringify(act)})`);
        const cases = [];
        if (s0.cons.length) cases.push(["Yes, every pro rejected, cons accepted", "yes", () => { s0.pros.forEach(T.reject); s0.cons.forEach(T.accept); }, true]);
        if (s0.pros.length) cases.push(["No, every con rejected, pros accepted", "no", () => { s0.cons.forEach(T.reject); s0.pros.forEach(T.accept); }, true]);
        cases.push(["Yes, every reason accepted", "yes", () => [...s0.pros, ...s0.cons].forEach(T.accept), false]);
        if (s0.pros.length) cases.push(["Yes, pros accepted, cons rejected", "yes", () => { s0.pros.forEach(T.accept); s0.cons.forEach(T.reject); }, false]);
        cases.push(["Yes, every reason rejected", "yes", () => [...s0.pros, ...s0.cons].forEach(T.reject), false]);
        if (s0.cons.length && s0.pros.length) {
          cases.push(["Yes, cons accepted, one pro not judged yet", "yes", () => { s0.pros.slice(1).forEach(T.reject); s0.cons.forEach(T.accept); }, false]);
          cases.push(["Undecided, every pro rejected, cons accepted", "skip", () => { s0.pros.forEach(T.reject); s0.cons.forEach(T.accept); }, false]);
          cases.push(["Yes, cons accepted, value behind a pro turned down", "yes", () => { s0.cons.forEach(T.accept); s0.pros.forEach(T.accept); const x = s0.pros[0]; if (!x.val.trivial) T.A()[x.val.id] = "no"; else T.reject(x); s0.pros.slice(1).forEach(T.reject); }, true]);
        }
        for (const [name, gut, setup, want] of cases) {
          T.reset({ [v]: gut }); setup();
          const got = mm(), shown = T.yourReasons(act).mismatch;
          if (got !== want) p.push(`${act}: ${name}: mismatch ${got}, expected ${want}`);
          if (inList() !== want) p.push(`${act}: ${name}: tensions() disagrees`);
          if (shown !== want) p.push(`${act}: ${name}: worldview ${shown ? "shows" : "does not show"} "It’s a mismatch!"`);
        }
      }
      return p;
    }));

    // ---------- 2b. general principles are defaults: a direct No to an application wins, no mismatch ----------
    test("principles: Yes to a principle carries over to its applications, a direct No wins (data/principles.json)", await run(() => {
      const T = window.__T, p = [], P = window.__wv("DATA.principles||{}");
      const card = f => window.__wv(`(DATA.cards.find(c=>c.p.k==="val"&&c.p.f===${JSON.stringify(f)})||{}).id`);
      const vo = (f, pc) => window.__wv(`valueOf(${JSON.stringify(f)},CARDS[${JSON.stringify(pc)}].p.pol)`);
      let n = 0;
      for (const [pr, apps] of Object.entries(P)) {
        const pc = card(pr); if (!pc) continue;
        for (const a of apps) {
          const ac = card(a); if (!ac || window.__wv(`!!CARDS[${JSON.stringify(ac)}].trivial`)) continue; n++;
          T.reset({ [pc]: "yes" }); if (vo(a, pc).v !== true) p.push(`${pr} -> ${a}: Yes to the principle does not carry over`);
          T.reset({ [pc]: "yes", [ac]: "no" }); if (vo(a, pc).v !== false) p.push(`${pr} -> ${a}: a direct No does not win`);
          if (window.__wv(`ASSUMED.has(${JSON.stringify(ac)})`)) continue;
          T.reset({ [pc]: "no" }); if (vo(a, pc).v !== undefined) p.push(`${pr} -> ${a}: No to the principle still decides`);
        }
      }
      if (!n) p.push("no principle with an application in the game");
      return p;
    }));

    // ---------- 3. progress dots in a reasons stack ----------
    test("dots = cards in the reasons stack (every act; last card full, exact from the start with all yes, never growing)", await run(() => {
      const T = window.__T, p = [];
      const dots = () => { const d = document.querySelector("#stage .card.top .spdots"); if (!d) return null; const i = [...d.querySelectorAll("i")]; return { n: i.length, cur: i.findIndex(x => x.classList.contains("cur")) }; };
      const patterns = { "all yes": () => "yes", "all no": () => "no", "mixed": k => ["yes", "no", "skip"][k % 3] };
      for (const act of T.acts()) for (const [pname, pick] of Object.entries(patterns)) {
        T.reset({ [act + "_is_right"]: "yes" });
        window.__wv(`why=null;QS.clear();mode="swipe";deckTopic="act:"+${JSON.stringify(act)};renderDeck()`);
        const seen = []; let k = 0, d;
        while ((d = dots()) && k < 40) {
          const id = window.__wv("curId");
          if (d.cur !== k) { p.push(`${act} ${pname}: card ${k + 1} shows dot ${d.cur + 1} of ${d.n}`); break; }
          seen.push(d.n); T.A()[id] = pick(k); k++;
          window.__wv("why=null;renderDeck()");
        }
        if (!k) { if (window.__wv(`flow(${JSON.stringify(act)}).length`)) p.push(`${act} ${pname}: reasons stack without dots`); continue; }
        // the last card always shows the full dots (a No may drop a follow-up value card mid-stack, never at the end)
        if (seen[seen.length - 1] !== k) p.push(`${act} ${pname}: ${k} cards, last card shows ${seen[seen.length - 1]} dots`);
        if (seen.some((n, i) => i && n > seen[i - 1])) p.push(`${act} ${pname}: dot count grows during the stack (${seen.join(",")})`);
        if (pname === "all yes" && seen.some(n => n !== k)) p.push(`${act} all yes: dot count changes during the stack (${seen.join(",")}), expected ${k} from the start`);
      }
      window.__wv(`deckTopic=null;A={};renderDeck()`);
      return p;
    }));
    await page.context().close();

    // ---------- 4. UI rules (phone and desktop) ----------
    for (const [name, vp, mobile] of [["phone", { width: 390, height: 844 }, true], ["desktop", { width: 1280, height: 800 }, false]]) {
      const pg = await open(vp, mobile);
      const tappable = sel => pg.evaluate(sel => { const el = document.querySelector(sel); if (!el) return "missing"; const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return "not visible"; if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) return "outside the screen";
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return hit && (hit === el || el.contains(hit)) ? "" : "covered by " + (hit ? hit.className || hit.tagName : "nothing"); }, sel);
      const p1 = [];
      await pg.evaluate(() => window.__wv(`A={};deckTopic=null;mode="swipe";renderDeck()`)); await pg.waitForTimeout(300);
      for (const [label, sel] of [["Yes", "#stage .card.top .swy .yes"], ["No", "#stage .card.top .swy .no"], ["Undecided", '#btns button[data-v="skip"]']]) { const r = await tappable(sel); if (r) p1.push(`${label}: ${r}`); }
      test(`${name}: Yes, No and Undecided can be tapped on a card`, p1);
      const p2 = [];
      const act = await pg.evaluate(() => window.__T.acts()[0]);
      await pg.evaluate(act => window.__wv(`A={[${JSON.stringify(act + "_is_right")}]:"yes"};setMode("sky",null,{sel:ACTS[${JSON.stringify(act)}].topic,nav:[{t:"topic",k:ACTS[${JSON.stringify(act)}].topic},{t:"act",k:${JSON.stringify(act)}}]})`), act);
      await pg.waitForTimeout(1500);
      const r = await tappable("#sky .cloud.sel .crumbs .x"); if (r) p2.push(`×: ${r}`);
      test(`${name}: × can be tapped on an open question`, p2);
      await pg.context().close();
    }
    test("no page errors", errors);
  } finally { await browser.close(); srv.close(); }
  console.log(failed ? `GAME LOGIC: ${failed} FAILED, ${passed} passed` : `GAME LOGIC OK (${passed} tests)`);
  process.exit(failed ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });
