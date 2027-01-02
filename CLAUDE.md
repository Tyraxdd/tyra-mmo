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
- The Hive bosses are `personal`: every player in the group gets their own drop, made for their class, that only they see and
  take. Every kill the Broodguard drops each the bee off-hand (`BEE_OFFHANDS`) and the Queen the bee weapon (`BEE_WEAPONS`), each plus one other piece of theirs. Their
  `bee_*` models (`people.js`) were made in Blender (`C:\Users\user\Tools\Blender-5.2`, run headless).
- Combat screen: you see only your own damage numbers, other players' spell effects can be faded in Settings, and boss warnings are never faded. The damage meter (K) covers your group.
- Camera: third person behind the character with MMO mouse and keyboard controls (`camera.js`, 2027-01-01). Behind the character the mouse is locked to the game (mouse look with a crosshair; Alt, Esc, chat or an open window frees it; new windows go in `PANELS` in `hud.js` so they free it too). Top down stays as a setting. Design scenery and effects to look good from behind as well as from above.
- Models (2027-01-01): free CC0 packs only, no paid tiers or AI generators. Keep only the files the game uses in `assets/`,
  with credits in `assets/CREDITS.md`. Characters are `people.js`, monsters `creatures.js`; boars and beetles have no
  free CC0 model and are built in `art.js`. A new creature or item look needs a mapping there.
- Spell effects use the models and Kenney's particle pictures from `assets/` (`EFFECT_PICTURES` in `assets.js`) before anything
  painted in code.
- Gear of level 30 and up wears the finer outfits (`HIGH_ARMOR` in `people.js`: one design and painting per class).
  Players are to be able to colour their own armor later: `character.look.dye = { cloth, metal }` already recolours it.
- Anything worn must follow the body: head pieces are built in `heads.js` from the measured head, body gear is weighted to the
  skeleton in `clothes.js`. Do not hang rigid primitive shapes on a character.
- One outfit, one palette: every armor piece takes its colours from the chest (Hive boss pieces excepted), and held things
  must sit in a closed hand at a believable size (`handFrame` and `arm` in `people.js`).
- Art direction (2027-01-01): soft and painterly, inspired by forest adventure games such as Kena but never a copy. No ink outlines, smooth light, slimmer figures, lush undergrowth (`foliage.js`), spell effects made of light (ribbons, petals, soft domes; shared pieces in `spellfx.js`), dark-glass menus. The camera stays behind the character as in WoW, not over the shoulder.
- Casters (2027-01-01): the staff is worn on the back and spells are cast with bare hands (each caster class has its own gesture);
  Z draws or puts away the staff. Off-hands hang on the belt, except rogue weapons and the paladin shield.
- Loading screens (`loading.js`) are pictures made from the game's own models showing that zone's creatures.
- Parties (`party.js`, P): up to four, invited by player ID or name. Character names are unique. A world boss can be killed alone by a geared player (full damage, no scaling down)
  and only one is alive at a time.
- Online play (2027-01-01): `server/` runs the rules (Node), the game connects with `?online` (`net.js`). The repo is public;
  friends run `TyraMMO-Setup.exe` (`launcher/`), which always downloads the latest `main`, so never commit secrets.
  Accounts are email and password (`server/accounts.js`). Client and server must be the same version, so restart the server after each push. The host
  runs from `C:\Users\user\TyraServer` (its own clone, `Start-Server.bat`, saves in `data/`). A new thing the screen reads
  from the rules must also be sent by `server/server.js`; a new action needs an entry in its `COMMANDS`.
- A server restart drops everyone; their game waits for it and comes back by itself. If the server is newer, the only
  button closes the game, and the launcher fetches the update (`lost`, `updateGame` in `net.js`).
- The launcher opens the game in its own window (Edge or Chrome app mode, profile in `window/` of its folder).
- A kill you helped with makes the melee gap closers (charge, leap, shadowstep, vault) ready again, so fighters can chain monsters.
- Ranged spells, the hunter's arrows and the imp reach `RANGED_RANGE` (20 m).
- Nobody should ever need a new launcher: it rebuilds itself from `launcher/*.cs` (`SelfUpdate.cs`, options in `build.rsp`,
  C# 5). `--check` must keep working, and a pushed launcher change reaches every friend, so test it first.
- Online movement: the player's game walks its own character (`sim.walk`), the server checks it (`walked` in `server.js`);
  the rest of the world is drawn on one shared clock behind the server's. New movement rules must work in both.
- Great spells (`BIG_SPELLS` in `data.js`) have a stance of their own (`poseBig` in `people.js`) and heavier effects (`spellfx.js`); give a new big spell an entry. Cast animations follow the cast's progress, so talents and haste must keep speeding them up.
- Special packs (`formPack` in `tactics.js`, `updatePacks` in `sim.js`): now and then a leader with one trait (`RARES` with
  `lead`: raging, mending, stoneskin, bursting) gathers three neighbours in a hunting ground, and always leaves gear.
- Hotfixes: spell numbers go in `tuning.json` (rules in `tuning.js`). The running server reads it from GitHub `main` every minute
  (`config.tuning`: `"local"` for testing) and sends it to players: no restart, no download. Numbers only; anything else needs
  a normal update. When a hotfix is folded into the shipped numbers, take it out of `tuning.json`.
- Every hunting ground has two elite-led packs (`ELITE` in `mobs.js`, `eliteTick` in `tactics.js`): the leader's attacks
  are skill checks. Champions and world bosses also have a signature pattern every third move (`SIGNATURES`).
- Attribute points (`ATTR_PER_LEVEL` a level, spent in the stats column): gear carries `GEAR_ATTR` of the attributes it once did,
  so keep the two in step.
- Jumping (Space; dodge is Shift) is for mechanics too: give a ground attack `low: true` (a move in `tactics.js`, a pool, or the
  options of `blast`) and a well-timed jump goes over it. Low warnings are pale blue. Teach bots with
  the first such mechanic, and allow for online delay when timing one. The `quake` floor slam (`belfry.js`) is the first:
  Forgehand Brakk and the Confessor use it, and bots hop its waves (`hop` in `bots.js`).
- The first five zones are peaceful (`PEACEFUL_ZONES` in `events.js`): no hordes or world bosses. Special packs still gather there.
- Dungeon walls and shut doors block sight: a new way of reaching a monster or ally must go through `sight` in `sim.js`.
  Boss doors shut only once every living player in the dungeon is inside (`pastDoor`).
- The Ember Foundry and Hollow Cathedral (`deeps.js`, `deepsart.js`) are Belfry-shaped and fight through `belfry.js`; each boss
  has three great attacks (`DEEP_GREAT`). Dungeon trash can have marked attacks of its own (`moves` on the monster). One quest per
  dungeon, done in one clear. Their weapons and off-hands (`forge_*`, `crown_*`) were made in Blender.
- A spell with `pierce: true` flies its full range towards the target and hits everything in its path.
- Bots are deliberately weak in the Hive (`BOT_SOFT` in `hive.js`). Dungeons have a Leave dungeon button (`exitDungeon`).
- Sub-talents (`twists.js`): every spell has five and takes up to three; all change behaviour and must stack, so a spell's five
  use five different effects. A new spell needs its five there. Area spells that land as one big hit have a cooldown; only lasting ones can be spammed.
- Trading (`trade.js`, online only): from a party member's portrait; both accept, then confirm.
- Enemy debuffs show on name plates and the target frame (`debuffs.js`). Top down, your bars sit over your head and ground
  spells are aimed with the mouse (`cast(slot, early, x, z)`).
- Items are dragged between bag, worn slots, stash and trade. Interface size has five steps (`--hud`).
- Sub-talents (2027-01-01): every spell has five with behaviour of their own (`classsubs.js`, `classsubs2.js`, hooks
  explained at the top of the first; `subkit.js` is what a hook may do). `bounce` is only for things that fly. A new spell
  needs five there, and any three must work together. Enchanter mantra, sweep, skyfall and lotus still use `twists.js`.
- Each class has its own casting look (`SIGILS` and `gathering` in `spellfx.js`): runes are the wizard's only.
- Paladin, warrior, rogue, enchanter and hunter start with a simple weapon. Gear below level 30 has plain names; from 30 on
  the set names (`CLASS_SETS`, `WEIGHT_SETS` in `data.js`). Levels 30-50 ask for 40% more XP (`SLOW_BY`).
- Sub-talent picks follow the spell's level (trained rank plus gear): one at 2, two at 4, three at 6 (`subSlots`). Descriptions state exact numbers.
- Packs are 4-5 monsters, 7-8 from level 25 (`BIG_PACKS_FROM` in `zones.js`), where area spells are in.
- Every window and HUD piece can be dragged (`drag.js`), saved per character; a new one goes in `MOVABLE` there.
- The stats column beside the inventory (`renderSheet` in `hud.js`) explains every stat on hover: when a stat's rule
  changes, change its text there.
- Talent points: two every three levels (`talentPoints` in `data.js`), 66 at level 100: one tree of 44 to its last
  talent and half of another. Keep every tree at 44. Raising `TALENT_PLAN` hands all characters their points back once.
- Every dungeon boss is `personal`: each player gets their own pieces. The first `always` piece of each is that dungeon's own
  weapon or off-hand, and it drops on every kill.
- Every world drop rolls the same odds (`RARITIES`): 80% common (grey), 15% rare, 4.5% epic, 0.5% legendary, and belongs
  to one player (`only`). In a party the players roll for it in the open (`rollFor` in `sim.js`).
- Loot pets (`COMPANIONS`, pet slot in the inventory): the little slime is given by the tutorial (`welcome` in `quests.js`; older saves, with no `slime` mark, keep theirs), the wisp is earned. Update Pip's lines when a mechanic changes. `c.petSkip` and
  `c.autoScrap` are rarity filters; dungeon boss pieces are never auto-scrapped. Hired bots have no pet.
- The server saves where you stand (`sim.spot`, `sim.resume`); a spot inside a dungeon puts you at its door.
- Damage over time can crit (`tickHit`), and stealth never clears debuffs. Melee classes' area spells grow with rank
  (`AOE_GROWTH`). A monster holds its facing while a marked attack winds up (`holdPose`).
- A kill reward on a spell (reset, refund) uses `x.onKill`: it counts if anything finishes that enemy within `RESET_WINDOW`.
- Spell book (N): every class spell, put on the bar by pressing or dragging, with its sub-talents (`subPicker` in `hud.js`).
- Bounce sub-talents hit `BOUNCES` more enemies, each hop keeping `BOUNCE_KEEPS`. Poison stacks to `POISON_STACKS` (10), each dose biting
  at `POISON_SHARE` (half) of its number; descriptions state the halved number.
  Reset-on-kill sub-talents halve the wait (movement skills keep a full reset). Poisoned Blade has a sixth sub-talent
  that makes it ranged (`reach`).
- Online, what the screen draws must move smoothly between server news: boss warnings go through `glide`, the loot pet is
  moved by the screen (`followPet`).
- The sun's shadows redraw at most 60 times a second (`view.js`), which is what lets a fast screen reach high frame rates.
- Spells with `fromShadow` (rogue's Nightfall) work only in stealth or `SHADOW_AFTER` seconds after it.
- Gear numbers have one decimal and are `GEAR_TRIM` (0.75) of what they were; round sums and differences with `tenth`.
- The game runs to level 150 (`MAX_LEVEL`). Lands past 42 are in `lands.js` (`FAR_LANDS`). Six dungeons: the Starless Vault (100)
  and the Tomb of the Sun King (120) are in `deeps.js`. Every dungeon boss piece is legendary.
- From level 100 (`STEEP_FROM`) monsters outside dungeons have 70% more health and damage, packs are 10-15 strong and every
  pack has an elite; a window says so on reaching 100 (`steep` event).
- Veterans (`KEEN`, `KEEN_MOVES`): a slightly tougher monster with a skill check, standing in some packs.
- Dungeon bots have preset builds (`BOT_BUILDS` in `bots.js`: talents, trained ranks, sub-talents), are 15% stronger
  (`BOT_BOOST`) and add 60% of their player's health, power, healing and armor (`BOT_SHARE`). A new class needs a build.
- A dead last boss opens two doorways: back to the entrance, and to town. Both leave a bot party (`unparty` event).
- Teleport stones attune when you run up to them. Spells with a cooldown of 3s or more announce themselves over the bar
  when ready. The minimap always marks the champion your active quest asks for.
- The FPS counter is top left. Your spells' effects are built on entering an area (`warmSpells`), so none stalls on first use.
- A dungeon's quest opens `DIVE_EARLY` (5) levels before the dungeon: its keeper calls once (`summons` card). Quest XP is
  scaled by `QUEST_XP` (0.5) in `quests.js`.
- Dungeon floors (`halls.js` rules, `hallsart.js` drawing): every dungeon but the Hive has its own hall shape and route
  (`HALL_PLANS`). Walls, gates, bots and boss attacks read the room's shape, so a new dungeon starts with a plan there.
  A boss with `collapse` drops the outer floor in its own hall.
- Minimap: square, zoomed with its buttons, wheel or `-`/`=`, dragged to look around; epic and legendary drops are stars.
- Static creature parts are welded into one mesh per body (`weld` in `art.js`); keep it that way, it is most of the FPS.
- Other players' spell effects have a budget (the fourth argument of `createSpellFx`): thinned when busy, skipped when full.
- Bleeds are separate 3s doses (`BLEED_TICKS`) with no stack limit; a new one never renews an old one.
- Talent points can be taken back one at a time (`unlearn`, right-click) while every later pick stays earned.
- Each dungeon's quest is given by someone beside its door (end of `deeps.js`), drawn in the zone by `art.js`.
- Leveling test on the server: `server/trainees.js` runs `dev/leveler.js` bots to level 50 while `data/bots.txt` says how
  many (`Start-Bots.bat` / `Stop-Bots.bat` on the host); progress in `data/bots-report.txt`. Switched on only when asked.
- Monsters `FAR_GAP` (20) levels above you give a tenth of their XP, 20 below give 1 (`reward` in `sim.js`).
- The big demons' clips are authored in `dev/demons.py` (`reanimate_demons`); their tails (`Tail1`-`Tail4`) are swung by `swayTail` in `art.js`.
- Options > Game > "Target the next of the pack on a kill" (`settings.packTarget`, `nextOfPack` in `view.js`): groups are
  marked `crew` in `zones.js` (`pack` also makes them fight as one).
- Molten Ground (`reach`) widens every wizard area: `reach()` in `sim.js`, `x.wide` in `subkit.js`. A new area effect must
  add it.
- Enemy models (2027-01-02) are built by `dev/enemies.py` (boars and beetles too, no longer code-built in `art.js`).
  A new creature needs a line in `monsterlooks.js`, which gives each name its own set of parts.
- `XP_RATE` (`data.js`) scales all experience earned (0.85 for now). Zone kill quests ask for 50 monsters.
  `dev/` is not in the repo: after changing `dev/leveler.js`, copy it to `C:\Users\user\TyraServer\game\dev\`.
- Options > Game > "Run into range to cast" (`settings.approach`, off by default): the screen walks you (`approach` in `view.js`).
- Warlock minions: imp (1), demon tank (10), Fel Reaver (20, axe melee). The reaver only takes a monster off its owner once it has
  done more damage to it than the owner has. Melee minions emit `petblow` for the impact effect.
- Channeled spells (`channel: N` on the skill, cast time in `CAST_TIME`): N shots spread over the cast, damage split between them;
  mana and cooldown are paid with the first. A dodge or another spell breaks it off. Arcane Missiles is the first.
- Spells with nothing flying (bursts, beams, curses) go in `STRIKES_AT_ONCE` (`data.js`) so their damage lands as they are cast.
- Esc opens the menu (`gamemenu`); every setting goes on a page of Options (`renderSettings` in `hud.js`).
- A monster carrying any debuff wakes up (`AFFLICTIONS` in `sim.js`); a reset must `cleanse` it.
- Out in the zones, monsters up to `LEASH_LEVEL` (20) give up `LEASH` (40 m) from their spot: they run home immune (`returning`) and are whole again. Higher ones never give up.
- A summoned pet has its owner's crit, armor and haste, and a share of health and power (`updatePet`). Its screen movement is `walkPet` (`view.js`).
- Warlock pets: the imp casts from the air, the demon tanks (it takes what comes for you, never what is on a tank).
  Their bodies are painted by vertex colour in Blender (`dev/demons.py`) on monster-pack skeletons. The pet's health bar is `#minion`.
- A talent proc makes its spell instant and free of cooldown (`rollProcs`); its bar button glows.
- You walk at `CAST_WALK` (30%) while casting, facing your target; moving never cancels a cast, a dodge or a jump does until `CAST_SAFE`
  (93%, marked on the cast bar). The server allows full speed for `CAST_GRACE` after a cast begins.
- Levels 150-250: zones in `endlands.js`, dungeons in `enddeeps.js` (every 20 levels, last at 240) with mechanics in
  `endfights.js`; from 200 each level asks 25% more XP (`LATE_FROM`). New biomes and dungeons need a sky mood (`camera.js`)
  and a loading scene (`loading.js`).
- Gear of level 150 and up is six sets (`END_SETS` in `gear.js`) with their own weapons, off-hands and armor ornaments,
  made in Blender (`dev/endgear.py`).
- Arcane wizard: Arcane Missiles (level 1) is channelled while walking at 60% and costs 5% mana a missile; every third
  missile gives an Arcane Charge (3 at most), which Arcane Barrage spends. Arcane Blast is gone.
- Options > Game > "Movement skills go towards the mouse"; Heroic Leap lands on the spot you aim at.
