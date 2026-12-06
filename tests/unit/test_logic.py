"""Unit tests for the z3 logic layer. Run: python3 -m unittest tests/unit/test_logic.py"""
import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))
import worldview_logic as wl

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

if __name__ == "__main__":
    unittest.main()
