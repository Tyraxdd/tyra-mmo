# Tyra MMO

A simple cartoony MMORPG (similar in style to Ragnarok Online, Spirit Vale and MapleStory, never a copy).
See `README.md` for the file layout, design decisions and roadmap.

## Running it

No build step and no Node. Serve the folder and open http://localhost:8765 (needs internet for Three.js).

- Mac: `python3 -m http.server 8765` (preview config `game-mac`)
- Windows: `py -m http.server 8765 --bind 127.0.0.1` (preview config `game`)

## How the owner wants it built

- Browser single-player first; the server comes once that works. Later the server owns all data and rules.
- Keep game rules (`sim.js`, `world.js`, `data.js`, `trees.js`) free of graphics so they can move to the server.
- The game is being built out to level 50 (zones, classes, stats). Slimes are placeholder monsters.
- Gear should make you a bit stronger, never be required. About 70% of drops are for your class; drops stay fairly rare.
- Testing: levels and gear are not saved. Only character name, class and look are remembered.
- Don't re-time leveling speed after every change; test it in segments now and then.
- The owner asked for every class to be designed to level 50 (2026-12-31). Wizard first; spells should give a reason to visit the trainer every 5 levels.
