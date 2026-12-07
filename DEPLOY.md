# Deploying Pulse's client

Pulse is two repositories and one origin. **Nothing in this repo runs on the server** —
Angular compiles to static files, and the Nest server in
[`Adisabag5/sequencer-server`](https://github.com/Adisabag5/sequencer-server) serves them
from the same domain as its API. That server's [`DEPLOY.md`](https://github.com/Adisabag5/sequencer-server/blob/main/DEPLOY.md)
is the runbook for the box itself: TLS, MySQL, backups, the server deploy. This file covers
only the client.

```
                     ┌──────────────── VPS ────────────────┐
  browser ──443──▶   │ Traefik (TLS) ──▶ Nest (port 3000)  │
                     │                      │              │
                     │        /api/*  ──────┤              │
                     │        anything ─────┴─▶ /srv/client (read-only bind mount)
                     │                            ▲        │
                     └────────────────────────────┼────────┘
                                                  │
                                      /var/www/pulse/client on the host
                                                  ▲
                                        rsync, from this repo's CI
```

The server falls back to `index.html` for any non-API GET, so deep links reach the Angular
router. Deploying the client is therefore nothing more than replacing files in a directory
— no restart, no build on the box, no coordination with a server release.

## Each deploy

**Nothing to run.** A merge to `main` deploys itself:

```
merge to main  →  CI (check + e2e + e2e-api)  →  pnpm build  →  rsync to the VPS
                                                             →  the live site is checked
```

`.github/workflows/deploy.yml` does it. Six decisions in there are worth knowing:

- **No approval gate**, unlike the server's deploy. There is no schema change here and
  nothing to roll back by hand; a bad frontend is fixed by the next merge. Asking for a
  click on every CSS fix only trains everyone to click without looking.
- **No server restart.** The directory is a read-only bind mount and Nest reads it per
  request, so the new files are live the moment `rsync` finishes. A restart would buy a few
  seconds of downtime and nothing else.
- **Two `rsync` passes, in this order.** `index.html` names content-hashed asset files, so
  copying it first would hand every visitor in the next few seconds a page referencing
  chunks that are not on the box yet. Pass 1 copies everything *except* `index.html`; pass 2
  copies `index.html`, flipping the site over. Neither pass deletes anything.
- **Old chunks are retired on a delay, not at copy time.** A tab that loaded the *previous*
  `index.html` minutes ago still lazy-loads its route chunks by their old hashed names.
  Deleting those the moment the new build lands breaks that tab — and not with a clean 404
  either: every non-API GET falls back to `index.html` with a `200`, so the browser is handed
  HTML where it expected JavaScript and dies on a syntax error. Instead, every file in the
  current build is `touch`ed on each deploy, so an mtime means "last seen in a live build",
  and anything that has been stale for longer than `STALE_HOURS` (48) is deleted. No
  bookkeeping file to keep in step — the mtimes *are* the record — and a chunk whose content
  never changes keeps its name, keeps being touched, and is never a candidate.
- **It will not put an older release live.** `workflow_run` fires whenever a CI run
  finishes, and runs finish out of order, so a slow run on an older commit can land after a
  newer one and quietly put the old app back. The box records the live commit in
  `<client dir>/.pulse-deploy/revision`, and a release whose history does not contain that
  commit is refused. The box has no checkout, so the runner sends it `git rev-list` of the
  candidate and the box only has to look its own revision up in that list — under `flock`
  on `.pulse-deploy/claim.lock`, because a decision made on the runner is already stale by
  the time the copy starts.
- **The deploy verifies itself, by content.** It reads the hashed `main-*.js` filename out
  of the build it just produced, fetches the live site, and fails unless the served
  `index.html` references *that* filename **and** the asset's sha256 matches the file that
  was just built. The digest is the part that matters: because of that `index.html`
  fallback, a request for a chunk that was never copied returns a `200`, so a status-code
  check passes while the site is broken.

Because it runs on `workflow_run`, the whole CI run has to be green first — the unit suite
and both Playwright projects, not just the fast check.

## What has to exist in GitHub

Settings → Environments → **production-client**. Deliberately **no required reviewer**: the
environment is there for the deployment record and to keep these secrets out of reach of
every other workflow.

| | Kind | Value |
|---|---|---|
| `DEPLOY_HOST` | secret | the VPS, hostname or IP |
| `DEPLOY_USER` | secret | the deploy user, not root |
| `DEPLOY_CLIENT_PATH` | secret | the host side of the bind mount: `/var/www/pulse/client` |
| `DEPLOY_SSH_KEY` | secret | the **private** half of a keypair whose public half is in that user's `authorized_keys` |
| `DEPLOY_SSH_KNOWN_HOSTS` | secret | `ssh-keyscan -H <host>` from a machine you trust, pasted whole |
| `DEPLOY_DOMAIN` | **variable** | `pulse.example.com`, for the verification fetch. A variable, not a secret: it is on every certificate the site serves |

The same values as the server repo's deploy, plus `DEPLOY_CLIENT_PATH`, and they are
separate copies on purpose — one repo's secrets are not the other's.

`DEPLOY_CLIENT_PATH` must be the **host** path, not the container path. The server sees
`/srv/client`; the host directory it is mounted from is what `rsync` writes to. Getting this
wrong does not fail loudly on the copy — it fails on the verification fetch, which is why
that step exists.

The deploy user needs write access to that directory and `rsync` installed on the box
(`apt install rsync`). It does **not** need Docker access, unlike the server's deploy user.

## Rolling back

There is no image and no tag here, so a rollback is a revert:

```bash
git revert <bad-commit> && git push
```

CI runs, the build goes out, and the site is back. That is the whole mechanism, and it is
enough because the client holds no state.

Two caveats:

- **Hard-pinning an old build is not supported.** The previous build's *assets* survive for
  48 hours, but its `index.html` does not — that is the one file each deploy overwrites — so
  there is nothing on the box to point back at. Reverting and letting the pipeline run is the
  path. If instead you need the pipeline to deploy a commit *older* than the live one, write
  that commit into `<client dir>/.pulse-deploy/revision` (or delete the file) first, or the
  claim step will refuse it.
- **A client that needs an API the deployed server does not have** is the one case a revert
  does not fix on its own. Pulse's saved beat payload is versioned (`data.version`) and the
  server stores it opaquely, which is what keeps the two deploys independent — but a *new*
  endpoint has to ship on the server first.

## Doing it by hand

The fallback when Actions is down:

```bash
pnpm build
rsync -a --exclude index.html dist/beat-it/browser/ you@vps:/var/www/pulse/client/
rsync -a                      dist/beat-it/browser/ you@vps:/var/www/pulse/client/
asset=$(curl -s https://pulse.example.com/ | grep -o 'main-[A-Za-z0-9_-]*\.js' | head -1)
curl -s "https://pulse.example.com/$asset" | sha256sum
sha256sum "dist/beat-it/browser/$asset"
```

Same two passes, same reason, and no `--delete` — old chunks are left for the pipeline to
retire. The last three lines are the check the pipeline does for you: compare the two
digests, because a `200` on its own means nothing here.

Doing it this way leaves `.pulse-deploy/revision` naming whatever the pipeline last
deployed. Update it if you want the next pipeline deploy to compare against reality.

## Things that will bite

- **An empty `/var/www/pulse/client`.** The server refuses to boot without an `index.html`
  there — deliberately, so a missing client is a loud failure rather than every page 404ing.
  That means the *first* client deploy has to happen before the server's first boot, or the
  server has to be restarted once after it.
- **The wrong destination.** The workflow refuses to run if `DEPLOY_CLIENT_PATH` is empty,
  because an empty path would make the destination the deploy user's home directory — and
  the retire step would then start deleting things in it that have not been touched for two
  days.
- **A cached `index.html`.** Nothing here sets cache headers (out of scope), so a browser
  may hold the old `index.html` for a while and keep asking for the chunks it names. The
  48-hour retirement window is what makes that survivable rather than instantly broken, but
  proper `Cache-Control` on `index.html` is the real answer, and it belongs on the server.
- **The project name in `angular.json`.** The output path is `dist/<project>/browser`, which
  the workflow has as `dist/beat-it/browser`. Rename the project and the deploy fails at the
  check for that directory — on purpose, rather than rsyncing nothing and reporting success.
