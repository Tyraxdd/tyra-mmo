# Tyra MMO

A cartoony, angled top-down online RPG. Current version: single player, in the browser.

## Run it

Double-click `index.html`, or run this in the game folder and open http://localhost:8765:

```powershell
py -m http.server 8765 --bind 127.0.0.1
```

The 3D library (Three.js) loads from the web, so you need an internet connection.
For testing, progress is not saved: every class pick starts a new level 1 character. Graphics settings are remembered.

## Files

| File | What's in it |
| --- | --- |
| `trees.js` | The three talent trees of each class. |
| `data.js` | Classes, skills, sub-talents, monsters, spawns, hex tiles, items. Most balancing happens here. |
| `mobs.js` | The creatures, their traits, which three live in each zone, and each zone's champion. |
| `zones.js` | The hunting zones: where packs, champions and trees stand. |
| `keys.js` | Which key does what, and re-binding (Settings). |
| `tactics.js` | Champion moves, each creature's habit, golden and giant spawns. |
| `bestiary.js`, `bestiaryui.js` | Kill counts, their permanent bonuses and trophies, and the screen for them (J). |
| `party.js` | Parties, invites and unique names. Bots stand in for other players until the server. |
| `events.js` | Hordes and world bosses that visit a hunting ground. |
| `landmarks.js`, `landmarkart.js` | Three named places in every zone: where they are, and how they look. |
| `hive.js` | The Hive dungeon: maze, bosses and their attacks. |
| `belfry.js`, `belfryart.js` | The Frozen Belfry dungeon: its rules and fights, and how it looks. |
| `deeps.js`, `deepsart.js` | The Ember Foundry and the Hollow Cathedral: their rules, and how they look. |
| `world.js` | Hex geometry and how things move between tiles. |
| `quests.js` | Quests: the intro, your mentor at level 5, a hunt and a bounty for every zone, and one quest per dungeon. |
| `sim.js` | Game rules (combat, AI, XP, loot). No graphics, so it can move to a server. |
| `iconart.js`, `spellicons.js`, `gear.js` | Icon shapes (game-icons.net) and the painted tiles for spells, talents, potions and gear. |
| `town.js`, `townart.js` | Town layout, townsfolk and buildings. |
| `loading.js` | Loading screens. |
| `account.js`, `creator.js`, `looks.js` | Character slots, the creator and appearance options. |
| `sound.js` | Spells, hits, steps, menus and each place's background sound, from `assets/sounds/`. |
| `merge.js` | Joins the town's still scenery into fewer pieces so it draws quickly. |
| `dev/leveler.js` | Testing only: a bot that plays from level 1 to a goal using only what a player can do. |
| `art.js` | The look: scenery, textures, and the creatures that have no model. |
| `assets.js`, `assets/` | Loads the free CC0 models (credits in `assets/CREDITS.md`). |
| `people.js`, `creatures.js` | Builds, dresses and animates characters and monsters from those models. |
| `heads.js` | Hair, jewellery, helmets and hats, grown from the shape of each head. |
| `clothes.js` | Robes, armor plates and capes that bend with the body. |
| `foliage.js` | Where the plants, boulders and great trees of the open zones stand. |
| `view.js` | Camera, effects, controls, graphics settings. |
| `hud.js` | Frames, spell bar, panels, minimap and world map. |
| `index.html`, `style.css` | Page layout and looks. |

## Decisions so far

- Each area is its own hex-shaped map with a loading screen. The travel map (M) shows them as connected hexagons.
  Add an area to `TILES` and a gate to `EXITS`.
- Town: healing fountain and healer in the middle, blacksmith (later) to the east with the warrior trainer, stash,
  church (priest), paladin hall, wizard tower, rogue corner by the sewers (south-west), warlock corner (south-east).
- Gold: every monster drops one coin (a group shares it) and quests pay a few. A class's whole book of spell ranks
  costs `TRAIN_TOTAL` (1,600) coins; levelling to 50 brings in about 1,200, so the last upgrades are grinded for.
- Class balance: `MIGHT` in `data.js` sets how hard each class hits. Tuned 2027-01-01 with the leveling bot: every
  class reaches 50 in 42 to 49 minutes of game time (a person takes longer than the bot).
- Melee: a key press up to `STEP_IN` metres out of reach runs you in and strikes.
- Spells are learned and ranked at your class trainer. Talents are extras: passives plus a few extra spells that are
  unlocked with a point and then ranked at the trainer.
- Characters start in an undershirt and shorts; worn gear shows. Armor weights: cloth (Wizard, Priest, Warlock),
  leather (Rogue), mail (Enchanter), plate (Paladin, Warrior). A class can also wear lighter armor.
- Character select: five slots, held by `account.js`. Plan: a server owns all character data and game rules,
  so the client can't cheat. Testing only remembers name, class and look.
- Creation: male or female, 10 hairstyles each, hair and eye colours, accessories (piercings, earrings, eye patch,
  glasses, hair bow), name, then class
  (only a short description, no spells shown). Styles are in `looks.js`.
- Teleport crystals: every area has one. Touch it (F) to attune, then click that area on the map (M).
- Potions: health (Q) and mana (E), percentage based, 30s cooldown, start at 15% and are upgraded at the healer.
- Playable classes: Paladin, Wizard, Priest, plus placeholder Warrior, Rogue, Warlock and Enchanter (melee staff support)
  with one spell each and no talents yet.
- Later: progress saves, and the class you pick is permanent for that character.
- Every class has three talent trees, like World of Warcraft. Frost Bolt, Arcane Blast, the passive talents and the
  tree names for Warden and Lightmender are placeholders to design together.
- Spells cost mana, which only comes back through regeneration, so casting has to be chosen carefully.
- Low zones drop only white (common) gear. Other rarities are still to be designed.
- Art style: soft and painterly, inspired by forest adventure games, never a copy. Models come from free CC0 packs,
  recoloured to fit. Camera is third person behind the character.
- Basic spells have no cooldown, only a cast time. Every press starts a half-second global cooldown, and a spell pressed in the last 0.4 s of a cast or cooldown is cast next. Moving cancels a
  cast; Shield Strike is instant. A cast speed stat exists in the rules, but no items give it yet.
- The spell bar starts with only the first spell; learned spells are dragged onto it from the talent panel.
- Grouped players split XP with a bonus (two players get 60% each). The rule is in place; grouping needs online play.
- Early game is single-target: you kill monsters one at a time. Area attacks unlock around levels 24-30.
- From then on, pulling big packs and using area attacks is the fastest way to level. Players who want to fight
  zones above their level can switch their build to single target (talent reset is free).
- Gear: weapon, helmet, shoulders, chest, cloak, gloves, belt, pants, boots, necklace, 2 rings, 2 earrings, 2 trinkets.
- Outdoor tiles are leveling zones with no bosses. Dungeons and raids will be instanced.
- Monsters never give up a chase, so packs can be pulled and killed together.
- Loot drops on the ground and is picked up with F. A loot pet can come later (it only needs to call `pickup`).
- Current focus: perfect the town and the level 1-5 meadow before adding zones.

## The Frozen Belfry (level 40, four players)

A drowned bell tower under Glacier Foot: three round halls over a chasm, joined by bridges, with a pack of trash on
each bridge. Each boss has a rotation of smaller attacks and a big one at 75%, 50% and 25% health.

| Boss | Always | 75% | 50% | 25% |
| --- | --- | --- | --- | --- |
| The Frostkeeper | Cold builds up; stand by the lit lamp. Cone, slam, icicles, charge. | Whiteout: reach one of two burning lamps. | Avalanche: walls of ice with one gap. | Lantern's Gaze: a sweeping beam. |
| The Chain Warden | Chain lashes, cross, ring, frost brand, slam. | Shackles: chained players run apart. | Ice Tomb: break your friend out. | Anvils: someone in every circle. |
| The Bell Wraith | Rings, icicles, cone, stack, frozen pools. | The Bell Tolls: rings with one gap each. | Echoes: kill them before the knell. | The outer floor falls away. |

The Keeper and Warden drop rare pieces, the Wraith epic ones. Quest: The Bell Beneath the Ice.

## The Ember Foundry (level 60) and the Hollow Cathedral (level 80), four players

Doors on Ironworks Road and Chapelyard Hill. Both are laid out like the Belfry (three halls, trash on the bridges) and
run on the same fight code (`belfry.js`); `deeps.js` holds their bosses, attacks and trash. The trash has marked
attacks too. One quest per dungeon, finished by one clear.

| Boss | 75% | 50% | 25% |
| --- | --- | --- | --- |
| Forgehand Brakk | Anvils: someone in every circle. | The Bellows: rows of floor go up in turn. | Shockwaves with one gap. |
| The Furnace Heart | Blast Furnace: reach a cooling vent. | Walls of fire with one gap. | The outer floor melts. |
| Magnate Ratchet | Powder kegs: break them in time. | Magnet chains: run apart. | The cutting beam. |
| The Choirmother | The Hymn: rings with a gap. | Silence the choir before the last note. | Reach a circle of candlelight. |
| The Confessor | Break your friend out of the cage. | Quarters of the floor burn by turns. | Penance chains. |
| The Hollow Saint | Out, in, out again. | The sweeping halo. | The nave falls away. |

## Class lineup (draft, change anything)

| Class | Role | Idea | Built |
| --- | --- | --- | --- |
| Paladin | Tank | Shield and sword, holds monsters | Yes |
| Stoneheart | Tank | Huge hammer, stuns and knockbacks | |
| Wizard | DPS | Fire, Frost and Arcane trees | Yes |
| Thornshot | DPS | Bow, traps, kiting | |
| Duskblade | DPS | Fast melee, damage over time | |
| Stormcaller | DPS | Chain lightning, many targets | |
| Priest | Support | Heals and shields | Yes |
| Bellsinger | Support | Buffs allies, weakens enemies | |

## Roadmap

1. **Perfect the start** (now): town, level 1-5 meadow, movement, combat, HUD. Spells for slots 5-8 will be designed together later.
2. **Content**: remaining classes, deeper talent trees, zones 5-10 and up, quests and shops, loot pet.
3. **Online**: server that runs the rules, accounts, chat, seeing each other.
4. **Group play**: parties, threat between players, healing allies.
5. **Dungeons and raids**: designed together, private instances, boss mechanics.

Healing and shields only affect yourself until there are other players.
The server will most likely run the same JavaScript rules, which means installing Node.js then.

## Future world plan (not built yet)

- Much bigger maps, with roads leading out toward the sides. Not every map has to connect to every other.
- Going up from a zone leads to the next level range.
  1. Levels 1-5: forest, with fairies and the like.
  2. Levels 5-10: snowy biome.
  3. Next: plains, maybe goblins.
  4. Then a castle, and much deeper beyond it.

## World layout

Zones cover three levels each (1-3, 3-6 ... 249-250), 84 in all, on a hex map that snakes up one column and down
the next. Each column is a region: Forest (1-21), Snowfields (21-42), Goblin Plains, The Castle, then proposed
regions. Built so far: Dewdrop Woods (1-3), Whisperleaf Forest (3-6), Mossheart Grove (6-9).
Monsters come in packs with loners between them (`zones.js`).
## Wizard spell path

1: Frostbolt, Arcane Blast, Fireball. 5: Fire Blast. 10: Ice Barrier, Arcane Missiles. 15: Pyroblast. 20: Frost Wave.
20: Ice Lance, Blink. 25: Blizzard. 30: Flame Nova. 35: Arcane Explosion. 40: Frost Nova. 45: Firestorm.
50: Arcane Surge. Ranks are bought every five levels after learning. Testing: Settings has a +5 levels button.

The other six classes have spell paths to 50 in `spells.js`. Wizard talent trees are seven rows deep (`trees.js`).

## Stats, gear and zones (to level 50)

Strength (paladin, warrior, enchanter), agility (rogue, hunter) or intellect (wizard, priest, warlock) add damage; intellect adds healing; stamina adds health; luck adds crit chance and crit damage. Gear only adds to what levels give. 70% of drops are made for your class. 17 zones: Forest 1-21, Snowfields 21-42, Goblin Plains 42-50. Monsters stand in packs of about four.

## Playing together

Friends: see [PLAYING.md](PLAYING.md).

The server runs the world and every player's game draws it (`server/server.js`, Node, no packages). It loads the same rules
files as the browser. The game connects when opened with `?online`; without it you play alone in the browser, as before.

Host: `node server/server.js <data folder>`. The first run writes `config.json` (`password` is the invite code for new
accounts; `port`, default 8777). Each account and its characters are one file in `players/` there; `key.pem` is the key
passwords are encrypted with. Put `{"address": "host or IP"}` in `server.json` at the top of the project and players are no longer asked for the
address; push a new one if it changes. A forgotten password: stop the server, `node server/reset.js <data folder> <email> <new>`. Restart the server after every update: players must be on the same version.

| File | What it does |
| --- | --- |
| `server/` | The game server, its WebSocket handling and the loading of the rules. |
| `net.js`, `netcode.js` | The player's side of the connection, and what both sides share. |
| `launcher/` | The Windows installer and launcher (`build.ps1` makes `TyraMMO-Setup.exe`; it goes on a GitHub release). |
| `play.ps1`, `Play.bat`, `Play.command` | Start the game from a copy of this folder. |
