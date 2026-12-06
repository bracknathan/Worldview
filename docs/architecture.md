# Architecture

How the data, the logic checker and the game fit together.

## Data (`data/`)
- `cards/*.json`: one card per file. Fields: `id`, `text`, `type`, `topic`, `form`, `no_form`, `no_text`, `evidence`, `bears_on`, `human_reviewed`, `trivial` (optional).
  - `form` is the card's formula when the player says Yes; `no_form` (optional) is the formula for No, otherwise No means the negation of `form`. Verdict cards come in two kinds: "good" (`Right(x)` / `~Right(x)`) and "okay" (`~Wrong(x)` / `Wrong(x)`); `check` rejects any other pair.
  - `human_reviewed` is false until Nathan has approved the card.
  - `trivial: true` marks a premise almost everyone accepts. The game does not ask it and treats it as accepted.
  - `evidence`: info texts shown on tap as "What scientists say" (claims) or "What philosophers say" (values): `[{summary, reference, kind}]`, short plain text with inline citations like "Kant 1785"; `reference` holds the full sources. Never invent sources.
  - `teaser`: one short English sentence (about 10 words) that sums up the info text and makes players want to read it. Shown above the collapsed info text.
- `arguments/*.json`: premises (a claim AND a value) lead to a conclusion of the form `<act>_is_right`.
- `axioms.json`: game rules that hold for every player and are not cards (e.g. nothing is both right and wrong).
- `taxonomy.json`: kind-of hierarchy (`Includes`). A value of a general kind carries over to every special kind.
- `principles.json`: general principles and their applications (`{principle feature: [application features]}`), e.g. "If you would accept help from others, you should be willing to give the same help." applied to organ donation. Unlike `taxonomy.json` these are defaults, not strict: a Yes to the principle carries over to each application unless the player says No to that application directly (no contradiction, no mismatch). In z3 this is default reasoning (`apply_principles`): the application is added only if it is consistent with the answers. Principle cards have `"principle": true` and are asked like other value cards.
- `topics.json`: the clouds (topics) and the acts inside them.
- `surveys.json`: real opinion survey results per act (no popular votes) (yes %, no %, question, country, year, source, url). Shown in the act view as "x% agree"; tapping it shows the source. Only checked figures, never invented ones. The intro topic is sampled only from acts that have a survey entry and an info text (`evidence`) on every asked reason.

## Logic checker (`worldview_logic.py`)
Uses the z3 SMT solver (`pip install z3-solver`).

```
python3 worldview_logic.py check                                 # validate cards, arguments and game rules (must say ALL OK)
python3 worldview_logic.py cnl                                   # print the controlled-language sentence of every card
python3 worldview_logic.py evaluate tests/answers_example.json   # derive verdicts from one player's answers
```

Besides `axioms.json`, the checker adds: all named things are distinct, an act has only the features that appear as Has-cards (closed world), and the kind-of relations from `taxonomy.json`.

## Tests (`tests/`)
Example answer sets for `evaluate`. Each maps card ids to `"yes"`, `"no"` or `"skip"`:
`answers_example.json`, `answers_left_leaning.json`, `answers_right_leaning.json`, `answers_scope_conflict.json`.

`tests/e2e/swipe_flow.js` plays the game on a phone-sized headless Chromium (Playwright): intro (main card first, reasons with dots), worldview, breadcrumb with ← and ×, the "Swipe reasons" button (must not answer the card underneath), reasons with dots, "Your view". `--shots DIR` saves screenshots. It runs in the Pages workflow before deploy and in `.githooks/pre-push`. The game exposes `window.__wv(expr)` only for the tests.

Unit tests (also in the Pages workflow and the pre-push hook):
- `tests/unit/test_logic.py` (z3): game rules consistent, every argument valid, the checker rejects broken arguments (value premise dropped, stance flipped; every 10th argument), every argument asks at least one premise.
- `tests/unit/game_logic.js` (Playwright, ~10 s): calls the game's own functions in the real page for every act: the "Your reasons" count, "It's a mismatch!" only when the answer contradicts every judged reason, progress dots = cards in a reasons stack, and two UI rules (Yes/No/Undecided and × can be tapped, phone and desktop). No UI layout beyond that, it changes too often.

## Game (`game/`)
Plain HTML/JS, no build tool and no dependencies.
- `index.html`: the whole game (UI and game logic). For now it shows only worked-out acts (a survey entry and an info text on every asked reason); all other cards stay in `data/` but are hidden, and shared cards move to the cloud of the first worked-out act they belong to.
- `build_data.py`: bundles everything in `data/` into `data.js`. Run `python3 game/build_data.py` after every change in `data/`.
- `data.js`: generated, do not edit by hand. Lets the game run when `index.html` is opened as a plain file.
