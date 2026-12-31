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
- Perfect the town and the level 1-5 zone before building further zones.
- Testing: levels and gear are not saved. Only character name, class and look are remembered.
- Don't re-time leveling speed after every change; test it in segments now and then.
- Don't add more spells per class until the owner designs them.
