"""Worldview logic layer.

  python3 worldview_logic.py check                 validate cards, arguments and game rules
  python3 worldview_logic.py cnl                   print the controlled-language sentence of every card (pipeline step 1)
  python3 worldview_logic.py evaluate tests/answers_example.json  derive verdicts from one player's answers

answers.json maps card ids to "yes", "no" or "skip". Needs: pip install z3-solver
"""
import json, glob, os, re, sys
import z3

D = os.path.dirname(os.path.abspath(__file__))
VOCAB = {("Includes", 2), ("Has", 2), ("Good", 1), ("Bad", 1), ("Right", 1), ("Wrong", 1)}
KEYWORDS = {"forall", "exists"}
DOMAIN = []  # every named thing in the cards; names are distinct and nothing else exists
SUBJ, FEAT = [], []  # two sorts: things that have features (acts, groups) and features/values
SUBJ_VARS = ("x", "y")  # variables named x or y range over SUBJ, all other variables over FEAT
FEAT_OF = {}  # features each subject has according to its Has-cards (closed world)
# Speed-up: inside a rule that binds x, the other variables only range over x's own features.
# Because of the closed world, Has(x, q) is false for every other q, so this does not change what follows.

def load():
    cards = {}
    for f in glob.glob(os.path.join(D, "data", "cards", "*.json")):
        c = json.load(open(f)); cards[c["id"]] = c
    args = [json.load(open(f)) for f in sorted(glob.glob(os.path.join(D, "data", "arguments", "*.json")))]
    rules = json.load(open(os.path.join(D, "data", "axioms.json")))["axioms"]
    tax = json.load(open(os.path.join(D, "data", "taxonomy.json")))["includes"]
    names = {t for c in cards.values() for k in ("form", "no_form") if c.get(k)
             for t in re.findall(r"[a-z_][a-z0-9_]*", c[k]) if t not in KEYWORDS}
    names |= {n for g, subs in tax.items() for n in [g, *subs]}
    DOMAIN[:] = sorted(names)
    subj = set()
    for c in cards.values():
        for k in ("form", "no_form"):
            if c.get(k): subj |= set(re.findall(r"(?:Has|Right|Wrong)\((\w+)", c[k]))
    SUBJ[:] = sorted(subj); FEAT[:] = sorted(names - subj)
    FEAT_OF.clear()
    for c in cards.values():
        m = re.fullmatch(r"Has\((\w+), (\w+)\)", c.get("form") or "")
        if m: FEAT_OF.setdefault(m[1], []).append(m[2])
    rules = rules + [f"Includes({g}, {x})" for g, subs in tax.items() for x in subs]
    # Includes holds only where the taxonomy (or transitivity) says so
    known = {(g, x) for g, subs in tax.items() for x in subs}
    changed = True
    while changed:
        changed = False
        for (a, b) in list(known):
            for (c, d) in list(known):
                if b == c and (a, d) not in known: known.add((a, d)); changed = True
    rules += [f"~Includes({a}, {b})" for a in FEAT for b in FEAT if (a, b) not in known]
    return cards, args, rules

def principles():
    """General principles (data/principles.json): {principle feature: [application features]}. Defaults, not strict rules."""
    return json.load(open(os.path.join(D, "data", "principles.json")))["applies"]

def value_card(cards, f):
    return next((c for c in cards.values() if re.fullmatch(rf"(Good|Bad)\({f}\)", c.get("form") or "")), None)

def apply_principles(cards, th):
    """Default reasoning (Reiter): if your answers entail Good(p) (or Bad(p)) for a principle p, its application
    Good(a) is added as long as it is consistent with everything else. A direct No to the application blocks it."""
    th, changed = list(th), True
    while changed:
        changed = False
        for p, apps in principles().items():
            pol = value_card(cards, p)["form"].split("(")[0]
            if not holds(th, atom_var(pol, [p])): continue
            for a in apps:
                g = atom_var(pol, [a])
                if not holds(th, g) and consistent(th + [g]): th.append(g); changed = True
    return th

def atom_var(pred, args): return z3.Bool(f"{pred}({','.join(args)})")

# ---------- parser: forall/exists, ~, &, |, ->, <->, =, != ----------
# The domain is finite, so quantifiers are expanded over it and the result is plain propositional logic.
def tokens(s): return re.findall(r"forall|exists|<->|->|!=|[A-Za-z_][A-Za-z0-9_]*|[(),.&|~=]", s)

def parse(s):
    T, i = tokens(s), [0]
    pk = lambda o=0: T[i[0] + o] if i[0] + o < len(T) else None
    def nx(e=None):
        t = T[i[0]]; i[0] += 1
        if e and t != e: raise SyntaxError(f"expected '{e}', got '{t}' in: {s}")
        return t
    def term():
        n = nx()
        def f(env):
            if n in env: return env[n]
            if n not in DOMAIN: raise SyntaxError(f"unknown name '{n}' in: {s}")
            return n
        return f
    def atom():
        t = pk()
        if t in KEYWORDS:
            q = nx(); vs = []
            while pk() != ".": vs.append(nx())
            nx("."); body = iff()
            def quant(env):
                combos = [dict()]
                for v in vs:
                    nxt = []
                    for c in combos:
                        e2 = {**env, **c}
                        dom = SUBJ if v in SUBJ_VARS else (FEAT_OF.get(e2["x"], []) if "x" in e2 else FEAT)
                        nxt += [dict(c, **{v: d}) for d in dom]
                    combos = nxt
                parts = [body({**env, **c}) for c in combos]
                if not parts: return z3.BoolVal(q == "forall")
                return z3.And(*parts) if q == "forall" else z3.Or(*parts)
            return quant
        if t == "~": nx(); a = atom(); return lambda env: z3.Not(a(env))
        if t == "(": nx(); r = iff(); nx(")"); return r
        if pk(1) in ("=", "!="):
            a = term(); op = nx(); b = term()
            return lambda env: z3.BoolVal((a(env) == b(env)) == (op == "="))
        n = nx(); nx("("); a = [term()]
        while pk() == ",": nx(); a.append(term())
        nx(")")
        if (n, len(a)) not in VOCAB: raise SyntaxError(f"{n}/{len(a)} is not in the vocabulary: {s}")
        return lambda env: atom_var(n, [x(env) for x in a])
    def chain(sub, op, mk):
        e = [sub()]
        while pk() == op: nx(); e.append(sub())
        return e[0] if len(e) == 1 else (lambda env: mk(*[x(env) for x in e]))
    conj = lambda: chain(atom, "&", z3.And)
    disj = lambda: chain(conj, "|", z3.Or)
    def imp():
        a = disj()
        if pk() == "->": nx(); b = imp(); return lambda env: z3.Implies(a(env), b(env))
        return a
    def iff():
        a = imp()
        if pk() == "<->": nx(); b = iff(); return lambda env: a(env) == b(env)
        return a
    r = iff()
    if i[0] != len(T): raise SyntaxError("trailing tokens in: " + s)
    return z3.simplify(r({}))

# ---------- background: game rules + closed world ----------
def background(cards, rules):
    bg = [parse(r) for r in rules]
    feats = {}
    for c in cards.values():
        if c.get("form"): parse(c["form"])
        if c.get("no_form"): parse(c["no_form"])
        m = re.fullmatch(r"Has\((\w+), (\w+)\)", c.get("form") or "")
        if m: feats.setdefault(m[1], set()).add(m[2])
    for x in SUBJ:  # an act has only the features that appear as Has-cards
        for q in FEAT:
            if q not in feats.get(x, ()): bg.append(z3.Not(atom_var("Has", [x, q])))
    return bg, feats

_S = {"solver": None, "base": [], "n": 0}
def _solver(theory):
    """Reuse one solver for the shared background; only the extra formulas are pushed."""
    base = theory[:_S["n"]] if _S["solver"] and len(theory) >= _S["n"] and all(a is b for a, b in zip(theory, _S["base"])) else None
    if base is None:
        _S["solver"] = z3.Solver(); _S["solver"].add(*theory); _S["base"] = list(theory); _S["n"] = len(theory); return _S["solver"], []
    return _S["solver"], theory[_S["n"]:]
def holds(theory, goal):
    s, extra = _solver(theory); s.push(); s.add(*extra, z3.Not(goal)); r = s.check() == z3.unsat; s.pop(); return r
def consistent(theory):
    s, extra = _solver(theory); s.push(); s.add(*extra); r = s.check() == z3.sat; s.pop(); return r

# ---------- step 1: deterministic controlled language ----------
def words(n): return n.replace("_", " ")
def cnl(form):
    pats = [(r"Has\((\w+), (\w+)\)", lambda m: f"{words(m[1]).capitalize()} has the feature {words(m[2])}."),
            (r"Good\((\w+)\)", lambda m: f"{words(m[1]).capitalize()} is good."),
            (r"Bad\((\w+)\)", lambda m: f"{words(m[1]).capitalize()} is bad."),
            (r"Includes\((\w+), (\w+)\)", lambda m: f"{words(m[2]).capitalize()} is a kind of {words(m[1])}."),
            (r"Right\((\w+)\)", lambda m: f"{words(m[1]).capitalize()} is right."),
            (r"Wrong\((\w+)\)", lambda m: f"{words(m[1]).capitalize()} is wrong."),
            (r"~Wrong\((\w+)\)", lambda m: f"{words(m[1]).capitalize()} is not wrong."),
            (r"~Right\((\w+)\)", lambda m: f"{words(m[1]).capitalize()} is not right.")]
    for p, f in pats:
        m = re.fullmatch(p, form)
        if m: return f(m)
    return "(no template) " + form

# ---------- commands ----------
def question_kind(c):
    """'good': Yes = Right(x), No = ~Right(x). 'okay' (permission): Yes = ~Wrong(x), No = Wrong(x)."""
    return "okay" if (c.get("form") or "").startswith("~Wrong(") else "good"

def check():
    cards, args, rules = load()
    bg, feats = background(cards, rules)
    ok = consistent(bg); print("game rules consistent:", ok)
    for a in args:
        missing = [p for p in a["premises"] + [a["supports"]] if p not in cards]
        if missing: print("MISSING CARDS", a["id"], missing); ok = False; continue
        ps = [parse(cards[p]["form"]) for p in a["premises"]]
        reason = parse(f"exists f. (Has({a['act']}, f) & {'Good' if a['stance'] == 'pro' else 'Bad'}(f))")
        v, c = holds(bg + ps, reason), consistent(bg + ps)
        print(("OK     " if v and c else "PROBLEM"), a["id"], f"({a['stance']} {a['act']})")
        ok &= v and c
    # two kinds of verdict card: "good" questions (Yes = Right(x), No = ~Right(x)) and "okay" questions (Yes = ~Wrong(x), No = Wrong(x))
    for c in cards.values():
        if c["type"] != "should": continue
        m = re.fullmatch(r"(~Wrong|Right)\((\w+)\)", c.get("form") or "")
        if not m or c.get("no_form") != (f"~Right({m[2]})" if m[1] == "Right" else f"Wrong({m[2]})"):
            print("BAD VERDICT CARD", c["id"], c.get("form"), c.get("no_form")); ok = False
    # principles: principle and applications are value cards of the same kind (Good/Bad); a direct No to an application
    # stays consistent with a Yes to the principle (default, not strict); every argument with an application as its value
    # premise also follows from the principle alone
    for p, apps in principles().items():
        pc = value_card(cards, p)
        if not pc: print("PRINCIPLE WITHOUT CARD", p); ok = False; continue
        pol = pc["form"].split("(")[0]
        for a in apps:
            ac = value_card(cards, a)
            if not ac or not ac["form"].startswith(pol + "("): print("BAD PRINCIPLE APPLICATION", p, a); ok = False; continue
            if not consistent(bg + [atom_var(pol, [p]), z3.Not(atom_var(pol, [a]))]): print("PRINCIPLE IS STRICT", p, a); ok = False
            for x in args:
                if x["premises"][1] != ac["id"]: continue
                th = apply_principles(cards, bg + [parse(cards[x["premises"][0]]["form"]), atom_var(pol, [p])])
                r = parse(f"exists f. (Has({x['act']}, f) & {'Good' if x['stance'] == 'pro' else 'Bad'}(f))")
                print(("OK     " if holds(th, r) else "PROBLEM"), x["id"], f"via principle {p}"); ok &= holds(th, r)
    # evidential links (not deductive): only check that they point to existing fact cards
    for c in cards.values():
        for b in c.get("bears_on", []):
            if b["card"] not in cards or b["relation"] not in ("supports", "undermines"):
                print("BAD EVIDENCE LINK", c["id"], b); ok = False
    print("ALL OK" if ok else "PROBLEMS FOUND")

def find_conflict(bg, ans, cards):
    """Smallest-ish set of answers that cannot all hold together (z3 unsat core)."""
    s = z3.Solver(); s.add(*bg); s.set(unsat_core=True); tags = {}
    for cid, a in ans.items():
        c = cards[cid]
        if c["type"] == "should" or a == "skip" or not c.get("form"): continue
        f = parse(c["form"]) if a == "yes" else (parse(c["no_form"]) if "no_form" in c else z3.Not(parse(c["form"])))
        t = z3.Bool("ans_" + cid); tags[str(t)] = cid; s.assert_and_track(f, t)
    s.check(); return [tags[str(t)] for t in s.unsat_core()]

def evaluate(path):
    cards, args, rules = load()
    bg, feats = background(cards, rules)
    ans = json.load(open(path)); th = list(bg)
    for cid, a in ans.items():
        c = cards[cid]
        if c["type"] == "should" or a == "skip" or not c.get("form"): continue
        th.append(parse(c["form"]) if a == "yes" else (parse(c["no_form"]) if "no_form" in c else z3.Not(parse(c["form"]))))
    if not consistent(th):
        core = find_conflict(bg, ans, cards)
        print("Your answers contradict each other:"); [print("  -", cards[c]["text"], f"({ans[c]})") for c in core]; return
    th = apply_principles(cards, th)
    for act in sorted({re.search(r'\((\w+)\)', c['form'])[1] for c in cards.values() if c['type'] == 'should' and c.get('form')}):
        r = "right" if holds(th, atom_var("Right", [act])) else "wrong" if holds(th, atom_var("Wrong", [act])) else "open"
        a, okay = ans.get(f"{act}_is_right"), question_kind(cards[f"{act}_is_right"]) == "okay"
        said = {"yes": "not wrong" if okay else "right", "no": "wrong" if okay else "not right"}.get(a)
        clash = said and r != "open" and r == {"right": "wrong", "not wrong": "wrong", "wrong": "right", "not right": "right"}[said]
        note = f"   <- you said {said}" if clash else ""
        print(f"{words(act):24s} follows: {r}{note}")

if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "check"
    if cmd == "check": check()
    elif cmd == "cnl":
        cards, _, _ = load()
        for c in sorted(cards.values(), key=lambda c: c["id"]): print(f"{c['id']:45s} {cnl(c['form']) if c.get('form') else '(standalone, no logical form)'}")
    elif cmd == "evaluate": evaluate(sys.argv[2])
    else: print(__doc__)
