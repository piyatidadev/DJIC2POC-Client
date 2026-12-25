# DJIC2POC-Client

Web console of the DJI C2 POC: Next.js 15 · React 19 · MUI 6 · Redux
Toolkit + RTK Query. Backend and deployment:
[djic2poc-api](https://gitlab.com/djic2poc/djic2poc-api).

> The design doc lists React 18; Next.js 15's App Router requires React 19,
> so this repo uses 19.

## Status

- Login page, session restore from the refresh cookie, logout
- App shell: top bar (connection, osd/s, clock, user menu) and the C2 menu;
  screens a role cannot open are shown disabled with the reason
- Users and roles page (admin)
- Photos page `/media` (every role): thumbnail grid, pins on the map,
  filters by lens / drone / time / type / map box, metadata panel with
  links to the original (presigned MinIO URLs from c2-server)

- Operations page `/live` (every role), laid out as the design doc's mock:
  approved aircraft and the latest alerts on the left; the live map with
  tracks, takeoff points, active zones and the 40 newest photos; and the
  selected aircraft's picture, readings, control panel and event log on the right
- Click-to-fly on `/live` (operators): ask the pilot for control, click the map,
  confirm height and speed after the server's checks; stop, return home, photo.
  Tested with the simulator only
- Flights page `/flights` (every role): past flights, and for each one its track,
  height graph and a slider to replay it
- Fleet page `/fleet` (every role; changes are admin only): pairing codes with
  QR, approve / reject / suspend / enable, callsign and capability, last seen,
  pairing history. Admins see a badge on the menu and a notice on every
  screen when a new device waits for approval
- Live video page `/video` (every role; operators open, close and set the
  quality): one tile per aircraft, over WebRTC, HTTP-FLV or HLS
- Alerts page `/alerts` (every role; operators acknowledge): HMS alarms and
  other device events, filtered by level, refreshed every 5 s
- Zones page `/zones` (admin): draw, edit, switch on or off and delete allowed
  and no-fly areas. Click-to-fly refuses to fly without an allowed zone
- Audit page `/audit` (admin): who did what and when, filtered by type, user
  and time
- Pilot 2 H5 page `/pilot` (no login; opened inside DJI Pilot 2 on the
  controller): pairing code → bind → hands the login to Pilot 2

## Live map

`src/features/live`: `LiveProvider` keeps one connection for every screen.
`LiveSocket` trades the access token for a one-time
ticket (`POST /api/v1/ws/ticket`) and keeps `GET /api/v1/ws` open with
backoff; messages go into `LiveStore`, a plain object outside React. The
map reads the store directly (markers moved with `setLngLat`, one GeoJSON
update per animation frame), and the side panels re-render at most twice a
second, so 5 updates/s per aircraft do not re-render React.

In `npm run dev` the WebSocket goes straight to c2-server
(`NEXT_PUBLIC_WS_ORIGIN` in `.env.development`), because Next.js rewrites
do not carry WebSockets; behind Traefik it is the same origin.

## Click-to-fly

`src/features/control`. The server owns every rule: sessions arrive over the
WebSocket into `LiveStore`, and the dialog only shows the result of
`POST /control/sessions/{id}/check`. A command without an answer is shown as
unknown and never sent again by the page.

## Live video

`src/features/video`: `players.ts` attaches a stream to a `<video>` in one of
three ways: WHEP on `RTCPeerConnection` (with webrtc-adapter), HTTP-FLV with
mpegts.js, HLS with hls.js. `keepPlaying.ts` reconnects with backoff after an
error or when the picture stands still for 10 s, asking c2-server for new
addresses each time. The delays shown are the design doc's estimates.

In `npm run dev` the video paths go to the dev stack's Traefik
(`C2_MEDIA_ORIGIN`, default `http://localhost`), not to `C2_API_ORIGIN`.

## Pilot H5 page

`src/app/pilot` and `src/features/pilot` (typed JSBridge wrapper). The
pilot enters `https://<C2 host>/pilot` in Pilot 2 → Cloud Service → Open
Platform. Open `/pilot?mock=1` (optionally `&rc=SN&ac=SN`) in a desktop
browser to run the flow with a stand-in bridge; the Api repo's `c2-sim`
simulates the MQTT side.

## Map

`src/components/map/BaseMap.tsx` is the shared MapLibre map. Set
`NEXT_PUBLIC_MAP_STYLE` to a style.json URL (e.g. our own offline tile
server) at build time; without it the map uses OpenStreetMap raster tiles,
which need internet.

## Auth model

- The access token (15 min) is kept only in Redux memory.
- The refresh token is an httpOnly cookie on `/api/v1/auth`, rotated on
  every refresh. The server treats a reused token as theft, so all
  refreshes go through `refreshOnce()` (one request in flight at a time).
- Any 401 from the API triggers one shared refresh and a retry; if that
  fails the user is sent to `/login`.
- Buttons are hidden or disabled by role for convenience only; the server
  checks the role on every request.

## Develop

```sh
npm install
npm run dev          # http://localhost:3000, /api/* and /pilot-api/* → C2_API_ORIGIN
npm test             # vitest
npm run lint && npm run typecheck
```

`C2_API_ORIGIN` comes from `.env.development` (committed, default
`http://localhost:8080`). Override it on your machine in `.env.local`,
which is git-ignored.

The full stack (Traefik, c2-server, Postgres, Redis, this app) runs from the
Api repo's `deploy/compose.dev.yaml`.

## Layout

```
src/app/login/            login page
src/app/(c2)/             screens behind the session guard
src/components/           Providers, AppShell
src/features/api/         RTK Query base + refresh single-flight
src/features/auth/        slice, endpoints, types, useSession
src/features/users/       admin user endpoints
src/features/media/       photos page: endpoints, filters, grid, map, detail
src/features/live/        live map: WebSocket client, store, map, device list
src/features/video/       video wall: endpoints, the three players, reconnecting
src/features/flights/     flights page: endpoints, track map, height graph, replay
src/features/alerts/      alerts page: endpoints
src/features/zones/       zones page: endpoints, map with drawing
src/features/audit/       audit page: endpoint, action labels, detail text
src/features/pilot/       Pilot 2 JSBridge wrapper and /pilot-api calls
src/features/fleet/       fleet page: endpoints, rules (actions per status), dialogs
src/components/map/       BaseMap (MapLibre), shared by every map screen
src/theme/                #001528 / #0A243F / #00B4D8, IBM Plex Sans Thai
```
