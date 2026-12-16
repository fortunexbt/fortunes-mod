# Fortune's Mod (2027)

First-person browser physics sandbox built with TypeScript, Three.js, Rapier and Web Audio. It has five maps, 109 spawnable things, a contraption Workshop, field tests, replay export, split screen and online play for up to four browsers. Live at https://fortunexbt.github.io/fortunes-mod/. Releases ship an offline single-file HTML.

## Commands

Node 24 and npm.

- `npm ci`, then `npm run dev` (Vite on 127.0.0.1).
- A change is done when `npm run lint`, `npm test`, `npm run build`, then `npx playwright install chromium && npm run smoke` all pass. This is the `Check game` workflow on every push and PR, and it takes 8 to 14 minutes.
- `npm run build` typechecks, verifies `THIRD_PARTY.txt`, writes the web build to `dist/` and the offline game to `build/Fortunes-Mod-2027.html`. Run `npm run notices` after changing dependencies.
- `npm run stress [-- <map>]` runs destruction, save and rewind on every map. `npm run smoke -- https://fortunexbt.github.io/fortunes-mod/` checks the live site.
- Worker: `cd worker && npm ci && npm test`.

## Layout

- `src/sim` holds the 60 Hz simulation, saves, replay, Workshop and field tests. Map ids are in `src/locations.ts`: `bay` Tumble Bay, `district` Novy Dvor, `alpine` Val Brina, `campo` Campo Volo, `galleria` Galleria Aurora. Each map except the bay has a matching `src/<id>/` folder.
- `src/net` holds the online layer. The host simulates, and each guest mirrors the host with local prediction over WebRTC. `src/ui/online.ts` is the menu.
- `worker/` is the optional Cloudflare Worker switchboard for room codes and capped TURN. Its README documents the API, limits and TURN budget.
- `docs/MASTERPLAN.md` lists the first-hour target, what shipped, the limits and the release practice.
- Code style is compact TypeScript that Biome lints and does not format. Match the file you edit.

## Rules

- Tone is deadpan municipal absurdity with accountants, claim forms and insurance. It should feel like Garry's Mod without looking like a kids' game. The README copy is the reference.
- Keep `.bay`, `.machine` and `.course` files and the `fm1.` invite format backward compatible. Load old saves before tagging a release.
- The offline file makes no network requests. The switchboard client is compiled in only when `VITE_SWITCHBOARD` is set.
- A hung online host test once ran away with memory. Keep the default `--test-concurrency=2`, run one suite at a time, and fix a stalled test before rerunning it.
- Graphic injury effects stay behind the blood and dismemberment switch in Settings → Gameplay.

## Shipping

- Merge to `main` only with `Check game` green.
- The live site is the `gh-pages` branch, which holds a built `dist/` plus `.nojekyll`. To publish, build from the merged commit with the deployed Worker URL, replace the branch contents with `dist/`, and commit "Publish … from <sha>". Get the URL with `git grep -hoE 'fortunes-mod-switchboard[.a-z0-9-]*workers\.dev' origin/gh-pages | head -1` and pass it as `VITE_SWITCHBOARD=https://<url> npm run build`. Building without it removes room codes from the live game.
- Releases are tags `vX.Y.Z`. On a clean checkout, `npm run release` writes the source zip and `SHA256SUMS` into `build/`. Attach the HTML, the source zip, the gameplay MP4 and the checksums.
- The Worker deploys with `npx wrangler deploy` from `worker/` on the owner's Cloudflare account. TURN secrets `TURN_KEY_ID` and `TURN_KEY_API_TOKEN` come from Realtime → TURN Server, not Serverless SFU. Set them with `npx wrangler secret put <NAME> --name fortunes-mod-switchboard`.
