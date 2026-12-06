"""Unit tests for the z3 logic layer. Run: python3 -m unittest tests/unit/test_logic.py"""
import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))
import worldview_logic as wl
import z3

cards, args, rules = wl.load()
bg, _ = wl.background(cards, rules)
RULES_OK = wl.consistent(bg)  # also loads the shared background into z3 once; later checks only push their premises

def reason(a, stance=None):
    pol = "Good" if (stance or a["stance"]) == "pro" else "Bad"
    return wl.parse(f"exists f. (Has({a['act']}, f) & {pol}(f))")

class Logic(unittest.TestCase):
    def test_game_rules_consistent(self):
        self.assertTrue(RULES_OK)

    def test_every_argument_valid(self):
        bad = []
        for a in args:
            ps = [wl.parse(cards[p]["form"]) for p in a["premises"]]
            if not (wl.holds(bg + ps, reason(a)) and wl.consistent(bg + ps)): bad.append(a["id"])
        self.assertEqual(bad, [], "invalid or inconsistent arguments")

    def test_checker_rejects_broken_arguments(self):
        # the check must not be trivially true: without its value premise, or with the stance flipped, no argument follows
        # (a sample of every 10th argument: each failing proof takes z3 about 0.4 s)
        wrong = []
        for a in args[::10]:
            has = [wl.parse(cards[a["premises"][0]]["form"])]
            if wl.holds(bg + has, reason(a)): wrong.append(a["id"] + " (value premise dropped)")
            ps = [wl.parse(cards[p]["form"]) for p in a["premises"]]
            if wl.holds(bg + ps, reason(a, "con" if a["stance"] == "pro" else "pro")): wrong.append(a["id"] + " (stance flipped)")
        self.assertEqual(wrong, [])

    def test_every_argument_asks_something(self):
        # design rule: every argument keeps at least one premise that is asked
        self.assertEqual([a["id"] for a in args if all(cards[p].get("trivial") for p in a["premises"])], [])

    def test_two_question_kinds(self):
        # "good" questions: Yes = Right(x), No = ~Right(x). "okay" questions: Yes = ~Wrong(x), No = Wrong(x).
        # For both kinds, Yes and No exclude each other, and "okay but not good" (neither right nor wrong) stays possible.
        bad = []
        for c in cards.values():
            if c["type"] != "should": continue
            yes, no = wl.parse(c["form"]), wl.parse(c["no_form"])
            act = c["form"].split("(")[1][:-1]
            if wl.consistent(bg + [yes, no]): bad.append(c["id"] + " (Yes and No compatible)")
            if not wl.consistent(bg + [yes]) or not wl.consistent(bg + [no]): bad.append(c["id"] + " (an answer is impossible)")
            if wl.question_kind(c) == "okay" and not wl.consistent(bg + [yes, wl.parse(f"~Right({act})")]): bad.append(c["id"] + " (okay forces right)")
        self.assertEqual(bad, [])
        self.assertEqual(wl.question_kind(cards["having_children_is_right"]), "good")
        self.assertEqual(wl.question_kind(cards["eating_meat_is_right"]), "okay")

    def test_verdict_follows_only_from_one_sided_reasons(self):
        # same rule as the game's mismatch: reasons on one side only decide the verdict, reasons on both sides leave it open
        bad = []
        acts = sorted({a["act"] for a in args})
        for act in acts[::5]:
            pro = [a for a in args if a["act"] == act and a["stance"] == "pro"]
            con = [a for a in args if a["act"] == act and a["stance"] == "con"]
            if not pro or not con: continue
            P = [wl.parse(cards[p]["form"]) for a in pro for p in a["premises"]]
            C = [wl.parse(cards[p]["form"]) for a in con for p in a["premises"]]
            noC = [z3.Not(wl.parse(cards[a["premises"][0]]["form"])) for a in con]
            noP = [z3.Not(wl.parse(cards[a["premises"][0]]["form"])) for a in pro]
            R, W = wl.atom_var("Right", [act]), wl.atom_var("Wrong", [act])
            if not wl.holds(bg + P + noC, R): bad.append(act + " (pros only, not right)")
            if not wl.holds(bg + C + noP, W): bad.append(act + " (cons only, not wrong)")
            if wl.holds(bg + P + C, R) or wl.holds(bg + P + C, W): bad.append(act + " (both sides, but decided)")
        self.assertEqual(bad, [])

    def test_principles_are_defaults(self):
        # a principle carries over to each application unless the player says No to that application directly
        bad = []
        for p, apps in wl.principles().items():
            pol = wl.value_card(cards, p)["form"].split("(")[0]
            P = wl.atom_var(pol, [p])
            th = wl.apply_principles(cards, bg + [P])
            for a in apps:
                A = wl.atom_var(pol, [a])
                if not wl.holds(th, A): bad.append(f"{p} -> {a} (not derived)")
                no = bg + [P, z3.Not(A)]
                if not wl.consistent(no): bad.append(f"{p} -> {a} (direct No contradicts the principle)")
                elif wl.holds(wl.apply_principles(cards, no), A): bad.append(f"{p} -> {a} (direct No overruled)")
            if wl.holds(wl.apply_principles(cards, bg + [z3.Not(P)]), wl.atom_var(pol, [apps[0]])): bad.append(f"{p} (No to the principle still derives)")
        self.assertEqual(bad, [])

if __name__ == "__main__":
    unittest.main()
