# Design rules

Rules for the logic, the cards and the game UX. Every change to `data/` or `game/` must follow them.

## Logic (non-negotiable)
- Vocabulary only: `Has/2`, `Good/1`, `Bad/1`, `Right/1`, `Wrong/1`, `Includes/2`. Do not add predicates without asking.
- Every argument must be deductively valid: run `python3 worldview_logic.py check` after every change; it must say ALL OK.
- Hidden premises become their own cards. Correlation is never treated as causation; evidence goes into `bears_on` or `evidence`, not into deductions.
- Trivial premises (near-universal agreement, e.g. "Pleasure is good.") get `"trivial": true`: they stay in the logic but are not asked; the game treats them as accepted unless the player says No in the worldview view. Every argument keeps at least one premise that is asked.
- One verdict card per act, of one of two kinds (Skip = neutral for both):
  - "good" questions ("It's good to have children.", "Ban hate speech."): Yes = `Right(x)`, No = `~Right(x)` (not necessarily wrong).
  - "okay" questions ("It's okay to eat meat."): Yes = `~Wrong(x)` (permitted, not necessarily good), No = `Wrong(x)`.
  - Pick per question the wording that sounds natural; the `no_text` must match the No formula.
- Meta-ethical cards (realism, free will, etc.) are standalone with `form: null`.

## Cards
- English, analytic, plain ("dummy-proof"), no LLM-style phrasing.
- Every card must be self-contained: no "this", "it", or "the X" pointing to something outside the card.
- Politically balanced: playable for left and right; the strongest reasons on both sides.
- Phrase statements positively ("Ban social media for under-16s.", not "Don't ban ..."), so that No is never a double negative. Next to Yes/Undecided/No the positive statement is always shown; the negated stance sentence (`no_text`) only appears where there are no answer buttons (e.g. the "Your view" card or a mismatch).
- Every card is a "Claim" or a "Value" in the data (logically important), but players never see these words anywhere. The swipe card shows only the statement and the progress dots, no topic or act title.

## Survey numbers
- Only real opinion surveys (e.g. Sotomo, Gallup, Pew, YouGov, Ipsos, WVS, ESS) that ask the act's question or a closely related one.
- No popular votes or referendum results: a vote decides a concrete bill, not the act's question.
- No single-policy proxies from the same area (e.g. a 13th pension payment is not "expanding the welfare state").
- If no fitting survey exists, the act gets no percentage.
- Always give source, country and year; the player sees "x% ..." first and the source on tap.
- Never invent or estimate numbers.

## Game UX
- Less is more: no logic notation, no graphs, no "not yet" lists in the UI. The argument graph is the backbone, not the showroom.
- Starts with swiping; clouds grow with every answer; there is one kind of conflict, called "It's a mismatch!": the verdict is answered, every asked reason is judged, and the accepted reasons all point against the verdict. Reasons on both sides are not a mismatch. Players are never asked to weigh two reasons against each other, and the logic has no weighing either: an act is right if it has a good feature and no bad one, wrong if it has a bad feature and no good one, and open with reasons on both sides (`data/axioms.json`).
- Test changes in a headless browser (phone and desktop width) before saying they work.
