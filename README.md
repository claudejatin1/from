# Ambry Fold

An original 3D survival horror game for phones and desktop browsers, built with Three.js, HTML, CSS and plain JavaScript modules. There is no build step.

Every road out of Ambry Fold leads back into it. After dark the Callers come: polite, smiling, with skin creased like an old map. They cannot pass a lit tether lamp and a shut door, so they talk until somebody opens it. Play either side of that door.

The town, people, creatures, lamps, symbols, story and sound are original to this project.

## Run it

Serve the folder with any static server and open it:

    npx http-server . -p 8080

Opening `index.html` straight from disk does not work, because browsers block modules on `file://`.

## Two ways to play

- **Resident.** Search twenty-three buildings, hang and fuel lamps, board doors, win people's trust, hide, and keep them from opening up. Escape by finding three brass pins and setting them in the stone under the town.
- **Caller.** Listen for hearts through walls, learn what each person wants to hear, talk your way in, send others to the back door, and be in the trees by sunrise.

Switch sides at any time from the pause menu. It is the same town and the same night.

**The land** is a sheet 528 by 416 metres that joins its own edges. The town sits in the middle, with six outlying places: Kiln Row, Halt End, Survey Hill, Marl Farm, Eleven Stones and Stillwater. Each has houses, people and a landmark; visiting all six is a mission. The map in the Bag shows either the ground near you or the whole land.

**The village.** More than 110 residents are alive on day one. 31 have a body of their own; the other 84 share sixteen and are painted individually. Everyone belongs to one of four crews (Lampwrights, Growers, Menders, Pacers) that do visible work by day and fill a common store of food, oil and boards. Helping a crew earns its daily favour. At the notice board the town votes each day on one rule for the night.

**Slips.** Once a day the land may stop making sense: a parcel from nobody, a neighbour drawn twice, a white fog that erases whatever is outdoors, a minute of night at noon, or every door opening at once.

**Two ways out.** Set three brass pins under the town, or write down fifteen true names, win over two crews and ring the Kiln Row bell at dusk.

**The story.** Seven chapters follow E. Ambry, the surveyor who folded the land. Each has people to hear out and a puzzle played by touch: folding, trimming wicks, tuning, a census, an echo and a boundary line. It ends in the last count, a night fight in the main street that finishes the Callers for good, with two endings. The puzzles can be replayed at the Long House. Playing as a Caller uncovers five memories of its own.

**Playing a monster, simply.** By default a night has one goal (catch a few people) and three steps: walk to a house, pick replies that fit what someone inside is thinking until they open the door, then walk into people to catch them. One button does the rest, and each monster has one special skill. *Full rules* in Settings brings back listening, moods, masks, orders and the run for the trees.

**Nights get longer teeth.** The first two nights bring the usual six to eight Callers. After that one more comes each night, up to twelve, thirteen or fourteen by difficulty, and three new ones arrive: the Lodger (night 3), the Snuffer (night 4) and the Latecomer (night 5). Each has one habit and one answer to it.

**Inside their heads.** As a Caller, learn someone, persuade them a little, then follow three of their own thoughts. After that they are yours, and will open the door or a window from inside, put out the lamp, or talk the others round. Steady neighbours may pull them back.

**Nightfall** reshuffles every night: who shelters where, who wanders, who is careless, which hiding places jam, which street lamps work, and which Callers come from where.

**Finding your way.** A red thread on the ground and a marker on screen lead to the next step. Pick another mission in the bag with *Show me the way*, or turn the guide down or off in Settings.

## Controls

| | Desktop | Touch |
|---|---|---|
| Move / look | WASD / mouse | left side / right side |
| Main / second action | E / Q | red button / the one beside it |
| Run | Shift | Run (tap on, tap off) |
| Torch, or Listen | F | Torch / Listen |
| Crouch, or Unsettle | C | Crouch / Bend |
| Flare, or Call others | G | Flare / Call |
| Bag / view / menu | Tab / V / Esc | Bag / Settings / Menu |

## Code map

| File | What it does |
|---|---|
| `js/main.js` | Start-up, quality choice, main loop, title scene |
| `js/game.js` | Clock, Nightfall, lamps and doors, loot, missions, saving, camera |
| `js/player.js` | Resident and Caller controls and actions |
| `js/agents.js` | Movement and the AI of residents and Callers |
| `js/guide.js`, `js/brief.js` | What to do next: objectives, marker, red thread, first-day lessons, picture guide |
| `js/nav.js` | Grid pathfinding with doors |
| `js/crowd.js` | The 84 shared-body residents and the four crews |
| `js/village.js` | Common store, votes, hope, crew favours and slips |
| `js/easy.js` | The simple monster night, and the one job each Caller has |
| `js/minds.js` | Getting inside someone's head as a Caller, and the orders that follow |
| `js/story.js` | The seven chapters, the last count and its endings, Caller memories |
| `js/puzzles.js` | The six touch puzzles and the rules that keep them solvable |
| `js/places.js` | The six outlying places, their buildings and landmarks |
| `js/world.js` | Town, buildings, forest, tunnel, collision |
| `js/builder.js`, `js/textures.js` | Merged geometry and procedural surfaces |
| `js/human.js`, `js/anim.js`, `js/cast.js` | Body and face generator, procedural animation, character definitions |
| `js/render.js` | Lighting, sky, fog, post-processing, graphics levels |
| `js/audio.js` | Synthesised sound |
| `js/speech.js` | Spoken lines through the device's own voices, with the murmur as a fallback |
| `js/script.js` | Dialogue, notes, missions, achievements |
| `js/ui.js`, `js/input.js` | Menus and HUD, keyboard, mouse and touch |
| `dev/` | Small headless scripts for screenshots and play tests |

Three.js (MIT) is vendored in `js/vendor`.

## Not built yet

Online multiplayer. Everyone in town is run by `Agent` objects that either an AI or a player can drive, which is where network players would plug in.
