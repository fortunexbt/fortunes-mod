# Fortune’s Mod (2027) · Master plan

[Play the current build](https://fortunexbt.github.io/fortunes-mod/) · [Downloads](https://github.com/fortunexbt/fortunes-mod/releases) · [Development checks](https://github.com/fortunexbt/fortunes-mod/actions/workflows/check.yml)

**Give someone an office chair, a half-finished bridge and a few minutes alone.** When they come back, the chair should be somewhere deeply improbable, with a trail of physical evidence explaining how it got there.

The comedy comes from ordinary things behaving with conviction. A heavy load tips a forklift. A shopping trolley steers badly. An accountant tries to get back to work after his office falls into the sea. The player supplies the punchline.

## The first hour

| Time | What to try | What has to hold up |
| --- | --- | --- |
| First minute | Lift a chair. Pin it to the sky. Throw it. Pull yourself up a wall. | Play begins at the test deck. Nothing stands between the player and the tools. |
| Five minutes | Print a claim form. Start a spin cycle. Drive through a window. | Weight, materials, impact sounds and damage distinguish one object from the next. |
| Fifteen minutes | Attach a motor, hitch a trailer, take a jump and eject. | A home-built car uses the same controls and world as a stock one. |
| Half an hour | Join a friend. Drop the crane. Rewind the collapse. Pause in midair for a photo. | Both views agree on what fell, what broke and where the pieces are. |
| One hour | Take a design to the mountains. Hand a friend the file and try their version. | Shared builds keep their joints, scale, finish and controls. A player can always recover a clean site. |

## In the public alpha

### Four separate playgrounds

- **Tumble Bay** — An island harbor with a test deck, freight pier, crash hall, landing strip, coast road, lighthouse and moving airship. Twelve field tests start here.
- **Novy Dvor** — A municipal housing estate around a market, pool, building site and unfinished viaduct. Six tests include a supermarket run and a flight between apartment blocks.
- **Val Brina** — A hotel, two cable cars, a ski jump and reservoir ice. Six tests range from moving luggage to curling with office furniture.
- **Campo Volo** — A former airfield with hangars, a banked circuit, a loading apron and a flooded basin. Six tests cover freight, mechanics, salvage and driving.

### Systems that work together

| System | In the build |
| --- | --- |
| Construction | 86 spawn choices and nine tools. Lift, launch, freeze, weld, spring, tether, pivot, paint, copy, erase and pose. A 25 cm surface grid and 15° snapping make repeat builds practical. |
| Machines | Buggy, estate car, forklift and fan skimmer. Custom seats can steer linked wheels, propulsion and lift. The Workshop carries your designs between maps. |
| Physical comedy | Two adult character designs, a six-piece test volunteer and a flat cardboard understudy. Fifteen-part active human rigs can follow, stumble, fall, recover and change expression. The player can dive or eject and steer the tumble. |
| Destruction | Fractured props, dented vehicles, detachable body panels, failing supports and sections that move with their colliders. Impacts leave marks, deform selected ground surfaces and disturb loose objects. |
| Large events | Four emitter modes and five fictional effect props. Gravity, cascading bursts and the map-scale Sunset clause interact with scenery and loose objects. Light, pressure and delayed audio give the largest event its sense of scale. |
| Atmosphere | Adjustable daylight, weather, wind, gravity and breakage. Local ambience, stereo motion, material-dependent impacts, vehicle sounds, underwater filtering and an original procedural score. |
| Time | A 60 Hz simulation, interpolated display, slow motion, up to 30 edit snapshots and roughly 18 seconds of rewind. Photo mode lets the player freeze time and move a separate camera. |
| Local play | One or two players in the same scene. Keyboard, mouse, touch and standard controller input. A solo field test parks the sandbox and restores both players and their history on return. |
| Files | Local saved games, quick save and local medal records. A `.bay` holds one scene. A `.machine` holds a connected design. A single HTML file carries the game and its runtime assets offline. |

## Limits of the alpha

- The four maps have boundaries and load separately. Some facades, landscape, background buildings and terrain foundations stay fixed. Damage models vary by material and structure.
- Destruction has a budget. Small fragments and old marks are recycled. Very large events and busy split-screen scenes can slow down, particularly on integrated graphics. **Settings → Performance** and adaptive resolution reduce rendering work.
- This is local multiplayer. There is no matchmaking, hosting service or public upload catalogue. A design travels as a file.
- A saved world remembers physical state and damage. It does not contain its undo stack, the live audio mix or transient particles. Loading a scene or changing player count begins a new history. Keep a downloaded copy before clearing site storage.
- A desktop WebGL 2 browser with hardware acceleration is the reference setup. Touch controls are included. Browser storage, opening local HTML and sustained performance vary on phones.
- Bright flashes, loud impacts and optional blood and dismemberment make this a mature game. The effects switch, sound levels and camera shake live in Settings.

## Next experiments

These are development goals. Availability follows the versioned release notes.

| Priority | Work | Ready when |
| --- | --- | --- |
| The builder’s bench | Switches, triggers and timers for small automatic machines. More designs worth taking apart. | A player can build a working sequence, copy it by any part, share the file and rewind it without losing connections. |
| Galleria Aurora | An Italian shopping centre after closing, with two levels, a glazed roof, delivery access and a very long drive to the food court. | Both floors work on foot and in a vehicle. Collapsing glass and bridges are reversible. The entire route has a measured rendering budget. |
| Harbor service | A municipal speedboat with steering, water drag, landing response and a cockpit. | Launch, turn, beach, recover and rewind in real water. Controls work solo and in split screen. |
| Player courses | Lay out gates, save a route and retry a custom challenge. | A shared course remains playable on another device. Custom results stay separate from the built-in records. |
| More ways to share | Better replays, portable builds and a curated pack of example machines. | Files round-trip through the public build. The experience still works offline. |

## Release practice

1. Build on a clean Node.js 24 installation with the lockfile. Typecheck source and scripts, lint, run all simulation tests and verify the bundled licenses.
2. Run the program from its standalone file with networking disabled. Check placement, undo, export, the second player, a solo challenge and the trip back.
3. Exercise the maps and vehicles, the Workshop and one complete playthrough of each field test. Keep automated control runs distinct from human playtests.
4. Trigger the largest cascade on each map, validate a saved aftermath and rewind to the intact scene. Measure simulation time separately from display frame rate.
5. Play the deployed site, publish the tagged source and downloadable game, and compare the public files with their checksums. Document remaining limits alongside the build.

`npm run stress` runs the simulation exercise. `npm run smoke` checks the standalone build. `npm run smoke -- https://fortunexbt.github.io/fortunes-mod/` checks the public game. See the [build instructions](../README.md#build-from-source).

<details>
<summary>The first test deck</summary>

![The port during early development](media/test-deck.jpg)

</details>
