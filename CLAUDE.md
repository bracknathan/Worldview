# Worldview

A swipe game in which players build their worldview from cards: claims and values that form logically valid arguments. Owner: Nathan (mathematics and philosophy background).

## Docs (read the relevant one before working)
- [README.md](README.md): what Worldview is, how to play
- [docs/architecture.md](docs/architecture.md): data files, z3 checker, `build_data.py`, game structure
- [docs/design-rules.md](docs/design-rules.md): rules for logic, cards and game UX (non-negotiable)
- [docs/setup.md](docs/setup.md): hosting, database, login, data protection
- [docs/roadmap.md](docs/roadmap.md): open ideas and next steps
- [docs/literature.md](docs/literature.md): literature

The design rules apply to every change:
@docs/design-rules.md

## Always
- After any change in `data/`: `python3 worldview_logic.py check` (must say ALL OK), then `python3 game/build_data.py`.
- After any change in `game/`: test in a headless browser (phone and desktop width).
- Before every push: `python3 -m unittest tests/unit/test_logic.py` (z3), `node tests/unit/game_logic.js` (GAME LOGIC OK) and `node tests/e2e/swipe_flow.js` (SWIPE FLOW OK) must pass (the pre-push hook runs all three after `git config core.hooksPath .githooks`; GitHub Pages only deploys if it passes). Extend the tests when the swipe flow, the counts, the mismatch rule or the dots change.

## Working with Nathan
- Reply in Swiss Standard German (no ß), short (1 to 5 sentences unless asked). Cards and code stay in English.
- Do only what he asks; ask before larger redesigns. Say plainly what was tested and what was not.
- Write new ideas he mentions into `docs/roadmap.md` when he asks.
- Early stage: commit and push directly to `main`, no pull requests unless he asks.
