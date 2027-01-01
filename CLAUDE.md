# Tyra MMO

A simple cartoony MMORPG (similar in style to Ragnarok Online, Spirit Vale and MapleStory, never a copy).
See `README.md` for the file layout, design decisions and roadmap.

## Running it

No build step and no Node. Serve the folder and open http://localhost:8765 (needs internet for Three.js).

- Mac: `python3 -m http.server 8765` (preview config `game-mac`)
- Windows: `py -m http.server 8765 --bind 127.0.0.1` (preview config `game`)

## How the owner wants it built

- Browser single-player first; the server comes once that works. Later the server owns all data and rules.
- Keep game rules (`sim.js`, `world.js`, `data.js`, `mobs.js`, `zones.js`, `hive.js`, `trees.js`, `quests.js`) free of graphics so they can move to the server.
- The game is being built out to level 50 (zones, classes, stats). Each zone has its own creatures and a champion (`mobs.js`); jellies remain in the early zones and set the toughness of each step.
- Every zone has its own gear set, farmed in that zone. `+1 to a spell` rolls only on rings, necklaces and earrings.
- Quests live in `quests.js` and show in the quest log (L); more will be added.
- Auto attack (paladin, warrior, rogue, enchanter, hunter; `AUTO` in `data.js`): weak with bare hands, grows only with the weapon's
  damage, well behind spells, and never starts a fight by itself. Spells are only ever cast by a key press.
- Gear should make you a bit stronger, never be required. About 70% of drops are for your class; drops stay fairly rare.
- Testing: levels and gear are not saved. Only character name, class, look and bestiary are remembered.
- The game is about grinding mobs, not quests (2027-01-01). Make hunting itself interesting rather than adding quest chains.
- Bestiary (`bestiary.js`, J): kills unlock a creature's page and give small permanent damage/health bonuses up to 10,000
  kills; rare trophies and golden/giant spawns add to it. A new creature needs a lore line, a new champion its own moves in
  `tactics.js`.
- Also built on hunting: gear upgrading with scrap (five small steps), the loot wisp (ten creature pages at 100 kills), zone
  events (`events.js`: hordes and one world boss per zone, a new zone needs its boss) and titles. Rankings only cover your own
  characters until there is a server. The owner put a new dungeon and the server on hold (2027-01-01).
- Don't re-time leveling speed after every change; test it in segments now and then.
- The owner asked for every class to be designed to level 50 (2026-12-31). Wizard first; spells should give a reason to visit the trainer every 5 levels.
- The bot party *watch* mode is for testing only and must never be in the live game. It lives in `dev/` (loaded only on localhost); leave that folder out of any release.
- Bots themselves are a game feature (`bots.js`): you can queue for a dungeon and bots fill your group by role (one tank, one support, two damage dealers, four at most). They wear gear of the dungeon's level and must know its mechanics, so teach them every new boss mechanic.
- This will be an MMORPG: design every feature as if other players are in the same map or world. A shared world is not a party: experience, loot, heals and buffs go to your own group only (see `createSim(character, world, group)`).
- Everything will be server-side. A player's game loads only their own area (`art.loadArea`) and never deals with what happens in other areas.
- Dungeons: only bosses drop loot, each from its own themed list with its own look (`BOSS_LOOT` in `data.js`). Give every new dungeon boss items and a skin that fit its theme.
- Combat screen: you see only your own damage numbers, other players' spell effects can be faded in Settings, and boss warnings are never faded. The damage meter (K) covers your group.
- Camera: third person behind the character with MMO mouse and keyboard controls (`camera.js`, 2027-01-01). Behind the character the mouse is locked to the game (mouse look with a crosshair; Alt, Esc, chat or an open window frees it; new windows go in `PANELS` in `hud.js` so they free it too). Top down stays as a setting. Design scenery and effects to look good from behind as well as from above.
- Models (2027-01-01): free CC0 packs only, no paid tiers or AI generators. Keep only the files the game uses in `assets/`,
  with credits in `assets/CREDITS.md`. Characters are `people.js`, monsters `creatures.js`; boars and beetles have no
  free CC0 model and are built in `art.js`. A new creature or item look needs a mapping there.
- Spell effects use the models and Kenney's particle pictures from `assets/` (`EFFECT_PICTURES` in `assets.js`) before anything
  painted in code.
- Anything worn must follow the body: head pieces are built in `heads.js` from the measured head, body gear is weighted to the
  skeleton in `clothes.js`. Do not hang rigid primitive shapes on a character.
- One outfit, one palette: every armor piece takes its colours from the chest (Hive boss pieces excepted), and held things
  must sit in a closed hand at a believable size (`handFrame` and `arm` in `people.js`).
- Art direction (2027-01-01): soft and painterly, inspired by forest adventure games such as Kena but never a copy. No ink outlines, smooth light, slimmer figures, lush undergrowth (`foliage.js`), spell effects made of light (ribbons, petals, soft domes; shared pieces in `spellfx.js`), dark-glass menus. The camera stays behind the character as in WoW, not over the shoulder.
- Casters (2027-01-01): the staff is worn on the back and spells are cast with bare hands (each caster class has its own gesture);
  Z draws or puts away the staff. Off-hands hang on the belt, except rogue weapons and the paladin shield.
- Loading screens (`loading.js`) are pictures made from the game's own models showing that zone's creatures.
- Parties (`party.js`, P): up to four, invited by player ID or name. Character names are unique. A world boss needs two or more
  (or ten levels over it), and only one is alive at a time.
- Online play (2027-01-01): `server/` runs the rules (Node), the game connects with `?online` (`net.js`). The repo is public;
  friends run `TyraMMO-Setup.exe` (`launcher/`), which always downloads the latest `main`, so never commit secrets.
  Accounts are email and password (`server/accounts.js`). Client and server must be the same version, so restart the server after each push. The host
  runs from `C:\Users\user\TyraServer` (its own clone, `Start-Server.bat`, saves in `data/`). A new thing the screen reads
  from the rules must also be sent by `server/server.js`; a new action needs an entry in its `COMMANDS`.
- A server restart drops everyone; their game waits for it, has the launcher update (`POST update`) if the server is newer,
  and comes back by itself (`lost` in `net.js`).
- A kill you helped with makes the melee gap closers (charge, leap, shadowstep, vault) ready again, so fighters can chain monsters.
- Ranged spells, the hunter's arrows and the imp reach `RANGED_RANGE` (20 m).
- Nobody should ever need a new launcher: it rebuilds itself from `launcher/*.cs` (`SelfUpdate.cs`, options in `build.rsp`,
  C# 5). `--check` must keep working, and a pushed launcher change reaches every friend, so test it first.
- Online movement: the player's game walks its own character (`sim.walk`), the server checks it (`walked` in `server.js`);
  the rest of the world is drawn on one shared clock behind the server's. New movement rules must work in both.
- Great spells (`BIG_SPELLS` in `data.js`) have a stance of their own (`poseBig` in `people.js`) and heavier effects (`spellfx.js`); give a new big spell an entry. Cast animations follow the cast's progress, so talents and haste must keep speeding them up.
