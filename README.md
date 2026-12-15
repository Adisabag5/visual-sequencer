# Beat It

Beat It is an 8-track × 16-step drum-machine sequencer for the browser, built with Angular
and Tone.js and laid out like a hardware mixer. Its backend is
[`sequencer-server`](https://github.com/Adisabag5/sequencer-server) (NestJS + MySQL), which
adds accounts and saved **beats**; the sequencer itself works without it and auto-saves the
current **pattern** in the browser.

A _pattern_ is the 8×16 grid you are editing; a _beat_ is a pattern saved under a title to
your account. See the [glossary](claude-docs/02-glossary.md) for the rest of the vocabulary.

## Prerequisites

- **Node 24** (see `.nvmrc`)
- **pnpm 11** (pinned in `package.json`'s `packageManager`; `corepack enable` picks it up)
- For anything involving accounts: a local checkout of `sequencer-server` and MySQL

## Install and run

```bash
pnpm install
pnpm start
```

Open http://localhost:4200. The mixer works straight away; signing in and the Beats page
need the server.

### Pointing at a local server

In development the client calls `http://localhost:3000/api`
(`src/environments/environment.ts`). Run `sequencer-server` on port 3000 — its README covers
its `.env` and database — and the client finds it. If you run the server on another port,
change `apiBaseUrl` to match, keeping the `/api` prefix.

In production the client calls `/api` on its own origin, because the server serves the
built client itself.

## Tests and checks

```bash
pnpm test        # unit tests (Vitest)
pnpm lint        # angular-eslint
pnpm typecheck   # tsc -b --noEmit
pnpm e2e         # Playwright: both projects below
pnpm e2e:app     # the instrument alone: no server, no database
pnpm e2e:api     # against a real server and a throwaway MySQL database
```

`pnpm e2e:api` starts the server from a sibling checkout of `sequencer-server`, by default
`../nest-server` (the folder kept its old name); set `PULSE_API_DIR` to point elsewhere. It uses a database named
`pulse_e2e` (`PULSE_E2E_DB` to change it), which must exist in your local MySQL.

Use `pnpm typecheck`, not plain `tsc --noEmit`: the root `tsconfig.json` only holds project
references, so without `-b` it checks nothing.

## Build and deploy

```bash
pnpm build
```

The production build lands in `dist/beat-it/browser`. A merge to `main` deploys it from CI;
[`DEPLOY.md`](DEPLOY.md) explains how, and what to do when that needs a hand.

## Docs

- [`CLAUDE.md`](CLAUDE.md) — working rules: layering, conventions, toolchain
- [`claude-docs/`](claude-docs/) — overview and scope, glossary, audio engine, tech stack,
  architecture, and the Beat It design handoff
- [`sequencer-server`](https://github.com/Adisabag5/sequencer-server) — the API, its routes
  and its own deploy runbook
