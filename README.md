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
| `world.js` | Hex geometry and how things move between tiles. |
| `sim.js` | Game rules (combat, AI, XP, loot). No graphics, so it can move to a server. |
| `town.js`, `townart.js` | Town layout, townsfolk and buildings. |
| `loading.js` | Loading screens. |
| `account.js`, `creator.js`, `looks.js` | Character slots, the creator and appearance options. |
| `art.js` | The look: characters, monsters, scenery, textures. |
| `view.js` | Camera, effects, controls, graphics settings. |
| `hud.js` | Frames, spell bar, panels, minimap and world map. |
| `index.html`, `style.css` | Page layout and looks. |

## Decisions so far

- Each area is its own hex-shaped map with a loading screen. The travel map (M) shows them as connected hexagons.
  Add an area to `TILES` and a gate to `EXITS`.
- Town: healing fountain and healer in the middle, blacksmith (later) to the east with the warrior trainer, stash,
  church (priest), paladin hall, wizard tower, rogue corner by the sewers (south-west), warlock corner (south-east).
- Spells are learned and ranked at your class trainer. Talents are extras: passives plus a few extra spells that are
  unlocked with a point and then ranked at the trainer.
- Characters start in an undershirt and shorts; worn gear shows. Armor weights: cloth (Wizard, Priest, Warlock),
  leather (Rogue), mail (Enchanter), plate (Paladin, Warrior). A class can also wear lighter armor.
- Character select: five slots, held by `account.js`. Plan: a server owns all character data and game rules,
  so the client can't cheat. Testing only remembers name, class and look.
- Creation: male or female, 10 hairstyles each, 8 eye styles, 5 mouths, hair and eye colours, accessories (piercings, scar, war paint,
  eye patch, glasses and more), name, then class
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
- Art style: bright animated cartoon with big heads, anime-ish faces, outlines and painted ground. Inspired by
  Spirit Vale, Ragnarok Online and MapleStory without copying them. Camera stays angled top-down.
- Basic spells have no cooldown, only a cast time. Every press starts a 1 second global cooldown. Moving cancels a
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
Monsters come in packs with loners between them (`FOREST_ZONES` in `data.js`).
## Wizard spell path

1: Frostbolt, Arcane Blast, Fireball. 5: Fire Blast. 10: Ice Barrier, Arcane Missiles. 15: Pyroblast. 20: Frost Wave.
20: Ice Lance, Blink. 25: Blizzard. 30: Flame Nova. 35: Arcane Explosion. 40: Frost Nova. 45: Firestorm.
50: Arcane Surge. Ranks are bought every five levels after learning. Testing: Settings has a +5 levels button.

The other six classes have spell paths to 50 in `spells.js`. Wizard talent trees are seven rows deep (`trees.js`).

## Stats, gear and zones (to level 50)

Strength (paladin, warrior, enchanter), agility (rogue, hunter) or intellect (wizard, priest, warlock) add damage; intellect adds healing; stamina adds health; luck adds crit chance and crit damage. Gear only adds to what levels give. 70% of drops are made for your class. 17 zones: Forest 1-21, Snowfields 21-42, Goblin Plains 42-50. Monsters stand in packs of about four.
