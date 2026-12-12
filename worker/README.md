# Switchboard

An optional Cloudflare Worker that makes Fortune's Mod online play one click. The game still works without it: players can copy and paste `fm1.` invite and reply codes, and the browsers connect directly over STUN.

With the switchboard:

- the host gets a six-character room code instead of a long invite code;
- guests type the room code, and their replies reach the host without copy and paste;
- both sides can get short-lived Cloudflare TURN relay credentials, within a hard budget, so networks that block direct connections can still play.

It runs on the Workers Free plan: one Worker, two SQLite-backed Durable Objects and a rate limit binding. TURN stays inside Cloudflare's free allowance by construction (see [TURN budget](#turn-budget)).

The game only talks to the switchboard when the build sets `VITE_SWITCHBOARD` and a player clicks Host or Join. Without it, the client module is removed from the bundle entirely.

## HTTP API

The base URL is the Worker's URL, for example `https://fortunes-mod-switchboard.<subdomain>.workers.dev`. Every response is JSON with `cache-control: no-store`. Errors are `{"error":why}`.

| Request | Body | Success | Errors |
|---|---|---|---|
| `POST /v1/ice` | none | `200 {ice:RTCIceServer[],relay:boolean}` | never fails: falls back to STUN with `relay:false` |
| `POST /v1/rooms` | none | `201 {room,token}` | `429 slow` |
| `PUT /v1/rooms/:room/invite` | `{invite}`, bearer `token` | `200 {n}` | `401 token`, `409 full`, `409 spent` |
| `POST /v1/rooms/:room/join` | none | `200 {n,invite,ticket}` | `409 wait`, `410 full`, `404 gone`, `429 slow` |
| `POST /v1/rooms/:room/reply` | `{ticket,reply}` | `200 {n}` | `409 late`, `404 gone` |
| `GET /v1/rooms/:room/replies?after=n` | bearer `token` | `200 {replies:[{n,reply}],guests}` | `401 token`, `404 gone` |
| `GET /v1/rooms/:room/ws` | WebSocket upgrade | `101`; send `{"token":…}` first, then receive `{n,reply}` per reply, including earlier ones | close `4001` bad token, `4004` room gone |
| `DELETE /v1/rooms/:room` | bearer `token` | `204` | `401 token` |

Any route can also answer `400 bad`, `403 origin`, `405 method`, `413 big` or `429 slow`.

**Rooms.**

- Each `RTCPeerConnection` offer can be answered only once, so the host posts one invite per guest.
- `PUT …/invite` numbers each invite `n`. A guest's `join` claims the current invite for 60 s. Its `reply` is delivered to the host under the same `n`, and then the host posts the next invite.
- While another guest holds the claim, or before the host has posted the next invite, `join` answers `409 wait`.
- A room takes 3 replies and 12 invites at most.
- A room is deleted after 10 minutes with no activity, or when the host deletes it.

**Codes.** Room codes are 6 Crockford base32 symbols (`0-9A-Z` without `I L O U`), so there are about 10⁹ of them. The client reads `O` as `0` and `I` or `L` as `1`. Invites and replies must match `^fm1\.[A-Za-z0-9_-]{16,6000}$`. The switchboard stores them as opaque strings and never decodes or logs them.

**Limits.**

- Request bodies are capped at 8 KiB. The cap is enforced while reading the stream, whatever `Content-Length` says.
- The `LIMIT` binding allows 60 requests a minute per IP. It counts per Cloudflare location and is approximate.
- The `Meter` Durable Object enforces strict limits per IP: 10 rooms an hour, 60 joins an hour and 10 relay credentials a day. Addresses are stored only as salted SHA-256 hashes, and expired counters are deleted hourly.
- Each room accepts at most 2 WebSockets.

**CORS.** Only origins in `ORIGINS` are served, and everything else gets `403`, preflight included. The default list is `https://fortunexbt.github.io,http://127.0.0.1:*,http://localhost:*`. A `:*` suffix matches any port. Browsers don't apply CORS to WebSockets, so the Worker checks `Origin` on upgrades too. The downloadable single-file game runs from `file:` and sends `Origin: null`, so it is never served.

**Privacy.** Worker observability is off in `wrangler.jsonc`, and the code never logs. Invites contain the players' IP addresses (that is how WebRTC works). They are kept only for the room's lifetime, and only someone holding the room code can read them.

## TURN budget

Cloudflare Realtime bills TURN egress after 1,000 GB a month, at $0.05 per GB. The switchboard keeps a ledger in the `Meter` Durable Object so the free allowance is never used up:

- **Reservations.** Every minted credential reserves `TURN_RESERVE_MB` (default 1,000 MB) for its lifetime of `TURN_TTL` seconds (default 3 h). That is a sustained 93 KB/s, above the game's measured state stream.
- **Rolling window.** Reservations are summed over a rolling 31 days, so no billing month, however it is aligned, can exceed `TURN_BUDGET_GB` (default 500 GB). The default leaves the other half of the allowance for anything else on the account.
- **Measured usage (optional).** With `CF_ACCOUNT_ID` and `CF_ANALYTICS_TOKEN` set, the Meter also asks the GraphQL Analytics API (`callsTurnUsageAdaptiveGroups.sum.egressBytes`) for the key's measured egress over the 31 days, at most every 5 minutes. Spending then counts as measured egress plus full reservations for credentials still inside their TTL. That frees the unused part of finished reservations. If the query fails, the Meter falls back to reservations alone.
- **Over budget or unconfigured.** When the budget would be exceeded, the TURN secrets are missing, Cloudflare's API fails, or an IP has used its 10 credentials for the day, `/v1/ice` returns STUN only (`relay:false`). A failed mint is refunded.

ICE only uses the relay when a direct path fails, so actual egress is usually far below the reservations. The response is trimmed to one STUN URL and three TURN URLs: UDP 3478, TCP 3478 and TLS 443. Five or more URLs slow gathering, and the game caps gathering at 4 s.

**Remaining risk.** Without analytics, a credential that relays more than its reservation can go over the estimate. Only a session averaging over 93 KB/s for its whole TTL would do that. With analytics, the overrun is bounded by about 5 minutes of the excess.

## Client

`src/net/switchboard.ts` exports `switchboard`, which is `undefined` unless `VITE_SWITCHBOARD` was set at build time. It also exports `board(base)`, `roomCode(text)`, `SwitchboardError` (`why`) and the `Room`, `Seat`, `Why` and `Board` types.

Host:

```ts
const ice=await switchboard.ice()            // pass to rtc({ice:async()=>ice??ICE})
const room=await switchboard.host()          // show room.room
const n=await switchboard.offer(room,invite) // invite from links.host()
const stop=switchboard.watch(room,(n,reply)=>link(n).accept(reply),why=>…)
await switchboard.close(room)                // when full or cancelled
```

Guest:

```ts
const seat=await switchboard.join(roomCode(text)!,abort.signal) // retries "wait" for 30 s
// links.join(seat.invite) with the ice from switchboard.ice(), then:
await switchboard.reply(code,seat,reply)
```

`watch` uses the WebSocket and falls back to polling every 2 s. It delivers each `n` once and calls `end('gone')` when the room expires.

## Develop and test

Everything below runs locally and never touches a Cloudflare account:

```sh
cd worker
npm install
npm test            # node:test via tsx: Worker, Durable Objects, budget and the game client
npm run typecheck
npm run dev         # local workerd on http://127.0.0.1:8787 (no login needed)
npx wrangler deploy --dry-run --outdir .cache/dry
```

To try it in the game, run `VITE_SWITCHBOARD=http://127.0.0.1:8787 npm run dev` from the repository root. For local TURN tests, put the secrets in `worker/.dev.vars` (gitignored) as `KEY=value` lines.

## Deploy (owner)

These steps need the owner's Cloudflare account. Run them from `worker/`.

1. **Sign in.** Create or sign in to a Cloudflare account; the Free plan is enough. Run `npx wrangler login`.
2. **Deploy.** Run `npx wrangler deploy`. This creates the Worker, both Durable Object classes (migration `v1`) and the rate limit binding, and prints the URL, `https://fortunes-mod-switchboard.<subdomain>.workers.dev`. Rooms work now. `/v1/ice` returns STUN only until step 3.
   - If another Worker on the account already uses rate limit `namespace_id` `4101`, change it in `wrangler.jsonc` first.
3. **TURN key.** In the dashboard, open **Realtime → TURN Server** and click **Create**. Name the key, for example `fortunes-mod`. Copy the key ID and its API token; the token is shown once. Then:
   ```sh
   npx wrangler secret put TURN_KEY_ID
   npx wrangler secret put TURN_KEY_API_TOKEN
   ```
4. **Measured usage (optional, recommended).** Create an API token under **My Profile → API Tokens → Create Token → Custom token**, with the permission **Account → Account Analytics → Read** for this account only. Copy the Account ID from the account's dashboard sidebar. Then:
   ```sh
   npx wrangler secret put CF_ACCOUNT_ID
   npx wrangler secret put CF_ANALYTICS_TOKEN
   ```
5. **Tune (optional).** Edit `vars` in `wrangler.jsonc` and run `npx wrangler deploy` again:
   - `ORIGINS` for another site or a custom domain;
   - `TURN_BUDGET_GB`, `TURN_RESERVE_MB` and `TURN_TTL` for the budget.
6. **Check.** Run this command; the answer should include `"relay":true` once TURN is set up:
   ```sh
   curl -s -X POST -H 'Origin: https://fortunexbt.github.io' https://fortunes-mod-switchboard.<subdomain>.workers.dev/v1/ice
   ```
7. **Build the Pages copy with the switchboard.** Set the variable only for the GitHub Pages build:
   ```sh
   VITE_SWITCHBOARD=https://fortunes-mod-switchboard.<subdomain>.workers.dev npm run build
   ```
   - To build in GitHub Actions, add a repository variable `VITE_SWITCHBOARD` under **Settings → Secrets and variables → Actions → Variables**, and set `env: VITE_SWITCHBOARD: ${{ vars.VITE_SWITCHBOARD }}` on the build step.
   - Build the downloadable single-file release, and the build that runs `npm run smoke`, without the variable. Those stay fully offline.
8. **Watch usage.** **Realtime → TURN Server → Analytics** shows egress. To stop all relaying at once, run `npx wrangler secret delete TURN_KEY_API_TOKEN`. To shut the switchboard down, run `npx wrangler delete`.
