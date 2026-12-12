[![Fortune’s Mod (2027) — Play in your browser](public/cover.jpg)](https://fortunexbt.github.io/fortunes-mod/)

**[Play in your browser](https://fortunexbt.github.io/fortunes-mod/)**　·　[Download for offline play](https://github.com/fortunexbt/fortunes-mod/releases/latest/download/Fortunes-Mod-2027.html)　·　[Watch gameplay](https://github.com/fortunexbt/fortunes-mod/releases/download/v1.0.0/Fortunes-Mod-2027-Gameplay.mp4)　·　[Master plan](docs/MASTERPLAN.md)

The accountant has a question about the mileage on your office chair.

**Fortune’s Mod (2027)** is a first-person physics sandbox for one or two people. You get the keys to a working port, a housing estate, an Alpine resort, a disused airfield in Umbria and a shopping centre after closing. Nobody has thought to lock the tool cupboard.

### Start with the chair

Press **Q**, open **Assemblies** and pick **Middle management**. Set it on the runway, aim at the seat and press **E**. Give it some throttle. Press **K** at the top of the ramp.

Hold **Z** to find out exactly when things went wrong.

<img src="docs/media/middle-management.jpg" width="49%" alt="Racing a motorized swivel chair down the airfield runway"> <img src="docs/media/first-class.jpg" width="49%" alt="A hard-hatted pilot on a toilet flies above Novy Dvor on four fans">

Every wheel, thruster and piece of furniture in those machines is a separate object. Cut off a motor. Weld on a replacement at a peculiar angle. Aim at any connected part and press **Y** to keep your design, take it to another map or share a `.machine` file.

### Forty-two things the insurance company asked us to stop doing

| Where | Try this first |
| --- | --- |
| **Tumble Bay** | **Pier pressure** — Clear the harbor in a buggy. A good landing involves the second pier. |
| **Novy Dvor** | **Unexpected item** — Get two watermelons into the same shopping trolley. They have to survive. |
| **Val Brina** | **Winter tires** — Drive straight down the ski jump and land on the frozen lake. |
| **Campo Volo** | **First solo** — Fly the mail plane through a hoop and stop it in the landing circle. |
| **Galleria Aurora** | **Going up** — Deliver a parcel by escalator. Keep an eye on the landing. |

<img src="docs/media/pier-pressure.jpg" width="49%" alt="The buggy in flight above the bay, approaching the landing ring"> <img src="docs/media/winter-tires.jpg" width="49%" alt="Steering down a steep snowy run in Val Brina">

Each **Field test** borrows the map for a solo run. The timer starts on your first move. Chase a local medal or head back to the sandbox. Your build, your friend and your rewind history will be where you left them.

### The shops are closed. The cameras are on.

<img src="docs/media/galleria.jpg" width="49%" alt="The vaulted arcade and moving escalators of Galleria Aurora"> <img src="docs/media/launch.jpg" width="49%" alt="A municipal launch making a turn outside the port">

There are **109 things to spawn** and **ten tools**. Build a signal box, put a pressure pad on the stairs and wire it to a vending machine. Find the arcade upstairs for three games that fit inside the game. Back at the port, borrow a speedboat and take it through Needle Arch.

- **Make a show.** Set a studio camera and a television to the same channel. Press **8** and use **E** on a standing actor to direct the next routine. Try two accountants on Disco.
- **Save the evidence.** Press **P → Replay** to review up to 18 seconds. Trim the shot, choose a camera or set two marks and select **Camera path**. Export a 60 fps MP4 in browsers with H.264 encoding. The editor interpolates 15 snapshots per second. Audio export needs AAC support.
- **Make a race.** Pick **Field tests → My courses** and place gates with **E**. Race your best ghost or send a friend a `.course` file with the same starting scene.

### Two people. One keyboard if necessary.

Choose **Split screen**. Player one keeps the mouse and WASD. Hand the other player a controller or use IJKL and the arrow keys. You can drive separate cars, work on the same machine, or catch a friend in midair with the lift tool. In split screen, **N** is player one’s dive key.

| Solo controls | What happens |
| --- | --- |
| **WASD** · **Shift** · **Space** | Move, sprint, jump. In a car, drive, boost and brake. |
| **Hold left click** · **Right click** · **F** | Lift, pin or throw. Click a wall to grapple. |
| **Q** · **1–9, 0** · **B** | Open the spawn menu, change tools, place the last item again. |
| **G** · **R** · **Wheel** | Snap a placement to a surface, rotate, adjust reach. |
| **E** · **H** · **C** | Use or drive, repair or revive, copy a machine. In a car, C honks. |
| **Ctrl Z** · **Hold Z** · **Tab** | Undo an edit, rewind the world, hold for slow motion. |
| **M** · **X** · **V** | Change map or weather, fly freely, switch cameras. |
| **P** · **F2** | Open photo mode and replay, save a still. |
| **F1** · **Esc** | See the full guide or pause. |

Touch controls change with what you’re holding. Open **How to play** on a phone for the touch guide. Desktop with hardware acceleration is the best place to start.

### Online with up to three friends

Choose **Play online**. The host picks **Host this world** and sends the invite code or link. Each friend pastes it into **Join** and sends back the reply code, which the host pastes before **Connect**. The host's world runs the physics; guests can build, drive and throw things in it, while travel, loading, rewind and slow motion stay with the host. When the host ends the session, a guest can keep a copy of the world.

Browsers connect directly, helped by a public STUN server, so your IP address is shared with the people you play with. Some networks, such as many offices, schools and mobile hotspots, can't connect. Split screen is off while online.

[![Sunset clause lights up the harbor. Captured in the game.](docs/media/sunset.jpg)](https://github.com/fortunexbt/fortunes-mod/releases/download/v1.0.0/Fortunes-Mod-2027-Gameplay.mp4)

*Last photograph submitted by the harbor survey team.*

### Playing version 1.0

- The game runs in a modern WebGL 2 browser. For offline play, download **Fortunes-Mod-2027.html** from [Releases](https://github.com/fortunexbt/fortunes-mod/releases) and open it directly in a desktop browser. No server, login or installer.
- Browser saves stay on this device. Export a `.bay` for a whole scene or a `.machine` for one connected build. The hosted and downloaded games use separate browser storage. Loading a save or changing player count starts a fresh rewind history.
- The five maps are separate spaces. Some scenery is fixed, and large collapses can slow the simulation. Split screen is local. See the [release notes and limits](docs/MASTERPLAN.md#limits-of-version-10).
- Intended for mature players. Includes loud impacts, bright flashes and optional graphic injury effects. **Settings → Gameplay** has a blood and dismemberment switch. Volume and camera shake are adjustable.

### Build from source

Use Node.js 24 and npm. The engine is written in TypeScript with Three.js, Rapier and Web Audio. Game physics runs at 60 ticks per simulated second. The score, vehicle sounds and impacts are synthesized in the browser.

```sh
npm ci
npm run dev
```

```sh
npm run lint -- --error-on-warnings
npm test
npm run build
npx playwright install chromium
npm run smoke
```

`npm run build` typechecks the source, verifies [third-party notices](THIRD_PARTY.txt), then writes the web build to `dist/` and the self-contained game to `build/`. The smoke test opens that file with networking disabled. Set `CHROME_CHANNEL=chrome` to use installed Chrome. Run `npm run stress` for the five-map physics and rewind exercise, or `npm run stress -- alpine` for one map.

**[Play Fortune’s Mod](https://fortunexbt.github.io/fortunes-mod/)**　·　[Report an issue](https://github.com/fortunexbt/fortunes-mod/issues)　·　[More work by fortune](https://fortunexbt.com/)

*Municipal Works · Closed for maintenance since 2027.*
