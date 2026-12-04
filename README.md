# Worldview

A swipe game in which you build your worldview from cards. Each card is a **claim** (how the world is) or a **value** (what matters). Swipe Yes, No or Skip. Behind the scenes, the cards form logically valid arguments, so the game can show you where your answers lead and where they clash ("It's a mismatch!").

## Play
Open `game/index.html` in any browser. No install, no server.

## Develop
```
pip install -r requirements.txt
python3 worldview_logic.py check      # every argument must be valid: ALL OK
python3 game/build_data.py            # after every change in data/
```

## Docs
- [Architecture](docs/architecture.md): data files, z3 checker, build script, game structure
- [Design rules](docs/design-rules.md): rules for logic, cards and game UX
- [Setup and hosting](docs/setup.md): hosting, database, login, data protection
- [Roadmap](docs/roadmap.md): open ideas and next steps
- [Literature](docs/literature.md): research the project builds on
- [CLAUDE.md](CLAUDE.md): instructions for Claude Code

## License
[MIT](LICENSE)
