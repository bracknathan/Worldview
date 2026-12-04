# Design rules

Rules for the logic, the cards and the game UX. Every change to `data/` or `game/` must follow them.

## Logic (non-negotiable)
- Vocabulary only: `Has/2`, `Good/1`, `Bad/1`, `Outweighs/3`, `Right/1`, `Wrong/1`, `Includes/2`. Do not add predicates without asking.
- Every argument must be deductively valid: run `python3 worldview_logic.py check` after every change; it must say ALL OK.
- Hidden premises become their own cards. Correlation is never treated as causation; evidence goes into `bears_on` or `evidence`, not into deductions.
- One verdict card per act: Yes = `Right(x)`, No = `Wrong(x)` (`no_form`), Skip = neutral.
- Meta-ethical cards (realism, free will, etc.) are standalone with `form: null`.

## Cards
- English, analytic, plain ("dummy-proof"), no LLM-style phrasing.
- Every card must be self-contained: no "this", "it", or "the X" pointing to something outside the card.
- Politically balanced: playable for left and right; the strongest reasons on both sides.
- Shown to players only as "Claim" or "Value".

## Game UX
- Less is more: no logic notation, no graphs, no "not yet" lists in the UI. The argument graph is the backbone, not the showroom.
- Starts with swiping; clouds grow with every answer; conflicts are all called "It's a mismatch!".
- Test changes in a headless browser (phone and desktop width) before saying they work.
