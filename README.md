# DJIC2POC-Client

Web console of the DJI C2 POC: Next.js 15 · React 19 · MUI 6 · Redux
Toolkit + RTK Query. Backend and deployment:
[djic2poc-api](https://gitlab.com/djic2poc/djic2poc-api).

> The design doc lists React 18; Next.js 15's App Router requires React 19,
> so this repo uses 19.

## Status (Sprint 1, part 1)

- Login page, session restore from the refresh cookie, logout
- App shell with the C2 navigation; screens not built yet are shown
  disabled with the reason
- Users and roles page (admin)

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
npm run dev          # http://localhost:3000, /api/* → C2_API_ORIGIN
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
src/theme/                #001528 / #0A243F / #00B4D8, Poppins + Kanit
```
