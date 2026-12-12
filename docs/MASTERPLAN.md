# Fortune’s Mod (2027) · Master plan

**North star** — Give someone an ordinary office chair, a half-finished bridge and a few minutes alone. When they come back, the chair should be somewhere deeply improbable, with a trail of physical evidence explaining how it got there.

The target is a grown-up first-person physics comedy. Mundane objects, believable weight and an indifferent municipal setting do the work. The player supplies the punchline.

## The first hour

| Time | What the player can discover | Test for success |
| --- | --- | --- |
| First minute | Lift an office chair, let go, throw it, freeze it. Find the accountant. | No mission or tutorial blocks the first experiment. |
| Five minutes | Print a document, overload the washing machine, break a window, drop a wall, rewind. | Each experiment looks and sounds distinct. The wreckage explains the collision. |
| Fifteen minutes | Attach a motor, build a tow line, ride a buggy, cross the water, fly to the lighthouse. | The same objects and constraints work in a hand-built contraption and a timed test. |
| Thirty minutes | Pose a ragdoll, start a chain reaction, stop time and frame the aftermath. | A saved scene can be opened later, including its joints and the marks on the walls. |
| One hour | Return with a more ridiculous idea. | There is no prescribed end state. A clean site is always one action away. |

## Production board

Track the actual build here. A component can pass its own tests before the complete game is playable. Public binaries appear under [pre-releases](https://github.com/fortunexbt/fortunes-mod/releases).

| Workstream | Scope | Current status |
| --- | --- | --- |
| 01 · The bay | Open island harbor, industrial test deck, impact-reactive crane, freight pier, crash hall, landing strip, coast road, lighthouse, signal array, moving airship | Playable in the local build |
| 02 · The world remembers | Rigid bodies, material fracture, persistent marks, deformation, partial support loss, falling structural sections, water, tire tracks and footprints | Simulation tests passing on the first cases |
| 03 · Hand tools | Pick up, rotate, freeze, fling, grapple, join, cable, spring, axle, paint, copy, remove, undo and rewind | Playable in the local build |
| 04 · Found objects | A working vehicle fleet, appliances, furniture, glass, fruit, scrap, simple components and preassembled contraptions | 55 spawn choices in the first playable build |
| 05 · The employees | Original adult characters with articulated motion, reaction poses, expressions, breakable joints, optional blood and surface traces | In production |
| 06 · Catastrophes | Fictional physics emitters, chain reactions, spectacular timed props and a rare map-scale event with a rolling pressure front and sound delay | Integrated, stress testing pending |
| 07 · Sound and atmosphere | Material-dependent impacts, moving sources, score, surf, rain, wind, time of day, underwater mix and slow motion | Audio and graphics in integration |
| 08 · Things to try | Standalone field tests, local records, instant retry and a return to the exact sandbox you left | Twelve port courses passed simulated playthroughs |
| 09 · The municipal district | A second, more austere location with apartment blocks, open grass, a supermarket and an unfinished development | Playable in the local build |
| 10 · Val Brina | Snow, hotel, reservoir ice, a working cable car and a ski jump | Playable in the local build |
| 11 · Ownership | Save slots, portable world files, frozen-time photography, an offline browser build and a public pre-release | In production |

## Rules for the simulation

- A window can shatter. A slab can crack, move or fall when its supports go. A tire should leave a mark and move on. Distant scenery can be decorative, but reachable surfaces need a useful response.
- Loose debris has a cost. Keep the important bodies and structural changes. Recycle the oldest small fragments and marks before physics stalls.
- One physics clock drives manipulation, vehicles, weather and contacts. Drawing a frame twice must not apply a second impulse.
- A rewind should restore the cause as well as the result. Bodies, links, power switches, marks and world changes belong to the same snapshot.
- Make the impossible events read clearly. Brightness, sound, dust and motion have different arrival times. Each should communicate a useful cue.
- Keep relaxed experiments viable. Separate sandbox and competitive records, expose sound and motion controls, and provide a switch for mature impact effects.

## Release gate

- [ ] Launch a clean checkout, typecheck, lint, test and build.
- [ ] Play the public artifact locally with network access disabled.
- [ ] Check the first view, spawn menu, controls, pause and recovery from lost pointer lock.
- [ ] Break a structure, save, reload, rewind and check the visible and collision state.
- [ ] Exercise the vehicles and complete each field test. Restore a modified sandbox afterward.
- [ ] Stress the largest event and measure the recovery. Document hardware, settings and limits.
- [ ] Capture the actual game, package third-party notices and verify the downloadable files and hashes.
- [ ] Publish a public GitHub pre-release with accurate notes about remaining issues.

## After the first release

The next questions are about what people build. Saved contraption templates, player-made courses and shared worlds are candidates. Each needs its own working prototype and playtest before it becomes a release promise.
