# Deploying mimoskorea-saas

Runbook for this repository's two-step delivery flow. Publishes to
`https://mimoskorea.com.br/saas`, served by Nginx proxying `^~ /saas` to the
Node process on port **3003**, under PM2 with the name `mimoskorea-saas`.

The flow is intentionally **non-atomic**: `release.yml` creates the tag and
the GitHub Release, you review, and only then `deploy.yml` publishes. The
cost is one extra action; the benefit is that nothing reaches the client's
team without passing a named review, and there is always a tag to roll back
to.

---

## 1. Prerequisites (once)

### 1.1 Repository secrets on GitHub

`Settings > Secrets and variables > Actions > Repository secrets`.

| Secret | Purpose | Required |
|---|---|---|
| `SSH_HOST` | VPS IP or hostname | Yes |
| `SSH_USER` | SSH user for the deploy | Yes |
| `SERVER_SSH_KEY` | Private SSH key (full PEM, including the BEGIN/END lines) | Yes |
| `SSH_PORT` | SSH port, if not 22 | No (default 22) |
| `GIT_USER_NAME` | GitHub username for the authenticated clone on the server and tag authorship | Yes |
| `GIT_USER_EMAIL` | Email used for tag authorship | Yes |
| `GIT_TOKEN` | Personal Access Token with `repo` scope (the server clones over HTTPS) | Yes |

`GITHUB_TOKEN` is injected by GitHub Actions itself: do not create it.

**No runtime secret goes here.** OAuth tokens, `GEMINI_API_KEY`,
`CRON_SECRET`, `AUTH_SESSION_SECRET`, and the admin password live only in
the server's `.env`. CI does not need them and must not have them.

### 1.2 Directory and `.env` on the server

```bash
ssh <SSH_USER>@<SSH_HOST>
mkdir -p /home/fjallstoppur/mimoskorea-saas/data/state
mkdir -p /home/fjallstoppur/mimoskorea-saas/data/snapshots
cd /home/fjallstoppur/mimoskorea-saas
# Upload the .env over scp from the local machine; do not create it by
# copy-pasting into the terminal (it mangles long values and leaves secrets
# in the shell history).
```

`deploy.yml` refuses to run if `.env` is missing or if any of these is
absent: `AUTH_SESSION_SECRET`, `GEMINI_API_KEY`, `CRON_SECRET`,
`MKD_ADMIN_EMAIL`, `MKD_ADMIN_PASSWORD`.

It also refuses if `BLOB_READ_WRITE_TOKEN` is **present**: with it,
`lib/state/yaml.ts` switches the persistence backend from local disk to
remote storage, which is not the supported design in this deployment mode.
On a self-hosted server, state goes to disk, which is the safe path.

Server-specific settings in the `.env`:

```
PORT=3003
NEXT_PUBLIC_BASE_PATH=/saas
```

`NEXT_PUBLIC_BASE_PATH` is applied at **build time**. `deploy.yml` already
exports it before `npm run build`; having it in the `.env` only matters if
you run a manual build on the server.

### 1.3 Initial state (otherwise the panel opens empty)

`data/state/` and `data/snapshots/` are gitignored: they do not ship with
the deploy. A fresh server starts with no catalog and no token sidecars,
and in that state Mercado Livre, Meta, and Google Ads show up as
disconnected even with a correct `.env`.

```bash
# From the local machine, with the SaaS stopped or during a write-free window:
scp -r data/state/* <SSH_USER>@<SSH_HOST>:/home/fjallstoppur/mimoskorea-saas/data/state/
scp data/snapshots/linx-products.ndjson <SSH_USER>@<SSH_HOST>:/home/fjallstoppur/mimoskorea-saas/data/snapshots/
```

Alternative for the catalog: run `npm run linx:refresh` on the server,
which rebuilds the snapshot straight from Microvix.

### 1.4 Nginx

Paste the block from section **2** inside the `server { ... }` of
`/home/fjallstoppur/sites-available/mimoskorea-com-br`, next to the other
`location ^~` blocks, then:

```bash
nginx -t && systemctl reload nginx
```

Register port 3003 in `/etc/nginx/PORTS.md`, as the file's header asks.

### 1.5 Crons

`vercel.json` **does not work on this server**: that file is only read by
Vercel's platform. The four routines need system cron. See section **3**.

### 1.6 Branch protection (recommended)

`Settings > Branches > Add rule` on `main`: require a PR and require the
`gate (type-check + lint + test + build)` check from the `ci` workflow.

---

## 2. Nginx configuration

Block to paste into `/home/fjallstoppur/sites-available/mimoskorea-com-br`,
inside the `server` listening on 443, next to the `^~ /shop` and
`^~ /mimoskorea-data-analysis` blocks. Do not touch the other projects.

```nginx
    # Internal omnichannel SaaS panel (Next.js basePath /saas): never indexed.
    # Login-gated. SSE streaming works without extra directives here: the app
    # answers /saas/api/nhe with X-Accel-Buffering: no.
    location ^~ /saas {
        add_header X-Robots-Tag "noindex, nofollow, noarchive" always;
        include /etc/nginx/snippets/proxy-app.conf;
        proxy_pass http://127.0.0.1:3003;
        access_log /var/log/nginx/mimoskorea-saas.access.log;
        error_log  /var/log/nginx/mimoskorea-saas.error.log;
    }
```

The block is deliberately identical in shape to `^~ /shop`, which already
runs on this server. **Do not add proxy directives here.**

ATTENTION, real mistake made on 2026-08-05: a first version of this block
repeated `proxy_http_version`, `proxy_set_header`, and `proxy_buffering`
"for safety, in case the snippet does not define them". `proxy-app.conf`
already defines them, and the `include` expands inside this same
`location`, so nginx rejected the entire configuration:

```
[emerg] "proxy_http_version" directive is duplicate in
        /etc/nginx/sites-enabled/mimoskorea-com-br:82
nginx: configuration file /etc/nginx/nginx.conf test failed
```

Single-value directives (`proxy_http_version`, `proxy_buffering`,
`proxy_read_timeout`) are not idempotent: declaring them again is a fatal
error, not an override.

Correctness notes, verified against the file's current configuration:

- `^~ /saas` is a literal prefix and beats the `location ~*` regexes, so
  Next assets (`/saas/_next/static/...`) reach the app instead of falling
  into WordPress's 30-day cache rule.
- No conflict with the legacy `^~ /api/` rewrite: it only matches paths
  starting with `/api/`, and this app's start with `/saas/api/`.
- **The NHE streaming needs no nginx tuning.** The
  `app/api/nhe/route.ts` route answers with `X-Accel-Buffering: no`, a
  header nginx honours by disabling buffering for *that* response,
  whatever the snippet's `proxy_buffering` says. That is why the block
  must not (and cannot) declare `proxy_buffering off`.
- The `X-Forwarded-Host`/`X-Forwarded-Proto` headers that
  `getPublicOrigin` uses to build the OAuth `redirect_uri`s come from
  `proxy-app.conf` itself (it is what makes `/shop` work).
- The `server`-level `add_header Content-Security-Policy` still applies;
  since it already allows `'unsafe-inline'`, `'unsafe-eval'`, `ws:`, and
  `blob:`, Next and the NHE streaming work without adjustment.
- `client_max_body_size 64M` is inherited from the `server`, enough for
  the panel's uploads.

---

## 3. Server crons

The four routines from `vercel.json` need system cron. All of them require
the `Authorization: Bearer $CRON_SECRET` header; without it they answer 401.

```bash
# crontab -e  (same user that runs PM2)
# Reads CRON_SECRET from the .env without leaving it in the crontab.

0 6 * * *   cd /home/fjallstoppur/mimoskorea-saas && curl -fsS -H "Authorization: Bearer $(grep -m1 '^CRON_SECRET=' .env | cut -d= -f2-)" http://127.0.0.1:3003/saas/api/cron/linx-refresh   >> /var/log/mimoskorea-saas-cron.log 2>&1
0 7 * * *   cd /home/fjallstoppur/mimoskorea-saas && curl -fsS -H "Authorization: Bearer $(grep -m1 '^CRON_SECRET=' .env | cut -d= -f2-)" http://127.0.0.1:3003/saas/api/cron/price-snapshot >> /var/log/mimoskorea-saas-cron.log 2>&1
0 * * * *   cd /home/fjallstoppur/mimoskorea-saas && curl -fsS -H "Authorization: Bearer $(grep -m1 '^CRON_SECRET=' .env | cut -d= -f2-)" http://127.0.0.1:3003/saas/api/cron/shopee-sync    >> /var/log/mimoskorea-saas-cron.log 2>&1
0 3 * * *   cd /home/fjallstoppur/mimoskorea-saas && curl -fsS -H "Authorization: Bearer $(grep -m1 '^CRON_SECRET=' .env | cut -d= -f2-)" http://127.0.0.1:3003/saas/api/cron/token-refresh   >> /var/log/mimoskorea-saas-cron.log 2>&1
```

The daily `token-refresh` is what keeps Mercado Livre and Google Ads
alive. Without it, those integrations expire on their own within days.

---

## 4. Release flow

### 4.1 Prepare

```bash
# 1. Version in package.json (e.g. 1.0.0-canary)
# 2. Matching section in CHANGELOG.md — release.yml refuses without it
# 3. Commit and push (the `ci` workflow runs on its own)
```

### 4.2 Step 1: tag + GitHub Release

```bash
gh workflow run release.yml \
  -f version=1.0.0-canary \
  -f confirm=YES-CREATE-GITHUB-RELEASE
```

Creates the `v1.0.0-canary` tag and a Release titled
`[AWAITING DEPLOY]`. Review the Release page before proceeding.

### 4.3 Step 2: deploy

```bash
gh workflow run deploy.yml \
  -f version=1.0.0-canary \
  -f confirm=I-AM-THE-CREATOR-AND-I-DEPLOY-TO-PRODUCTION
```

Verifies the tag and Release exist, runs the whole gate (including a build
with `basePath=/saas`), publishes to the VPS, smoke-tests, and rewrites the
Release title to `[IN PRODUCTION]`.

### 4.4 Verify

```bash
curl -sS -o /dev/null -w "%{http_code}\n" https://mimoskorea.com.br/saas/login   # 200
ssh <SSH_USER>@<SSH_HOST> 'pm2 status mimoskorea-saas'
ssh <SSH_USER>@<SSH_HOST> 'pm2 logs mimoskorea-saas --lines 40 --nostream'
```

---

## 5. Rollback

Since every deploy ships a tag, going back is running `deploy.yml` on the
previous tag:

```bash
gh workflow run deploy.yml \
  -f version=<previous-version> \
  -f confirm=I-AM-THE-CREATOR-AND-I-DEPLOY-TO-PRODUCTION
```

The old tag's `package.json` declares the old version, so validation
passes. Manual rollback, if Actions is unavailable:

```bash
cd /home/fjallstoppur/mimoskorea-saas
git reset --hard refs/tags/v<previous-version>
npm ci --no-audit --no-fund
NEXT_PUBLIC_BASE_PATH=/saas NODE_ENV=production npm run build
PORT=3003 pm2 restart mimoskorea-saas --update-env
```

State (`data/state/`) is not versioned: a code rollback does not undo
state writes that already happened.

---

## 6. Diagnostics

| Symptom | Likely cause | Check |
|---|---|---|
| `/saas` answers a WordPress 404 | `^~ /saas` block missing or Nginx not reloaded | `nginx -t && systemctl reload nginx` |
| Page opens without CSS, assets 404 | Build done without `NEXT_PUBLIC_BASE_PATH=/saas` | Rebuild with the env exported |
| NHE stuck on "Pensando..." | Nginx buffering the SSE | Confirm the app's `X-Accel-Buffering: no` is reaching nginx (no `proxy_ignore_headers` in the snippet) |
| NHE answers 401 | Missing session, or `AUTH_SESSION_SECRET` differs from the one that signed the cookie | Log in again |
| Login rejects the correct password | `MKD_ADMIN_EMAIL`/`MKD_ADMIN_PASSWORD` missing in the server `.env` | `grep -c '^MKD_ADMIN' .env` |
| Channel OAuth returns a `redirect_uri` error | URI registered at the provider without the `/saas` prefix | Update it at the provider console to `https://mimoskorea.com.br/saas/api/integrations/<channel>/callback` |
| Empty catalog, 0 products | `data/snapshots/` not migrated | `npm run linx:refresh` on the server |
| Integrations "disconnected" with a correct `.env` | Token sidecars not migrated | Copy `data/state/*-token.yaml` |
| Crons not running | `vercel.json` does not apply on this server | Configure the crontab from section 3 |

---

## 7. Quick reference

| Item | Value |
|---|---|
| Repository | `davccavalcante/mimoskorea-saas` |
| Public URL | `https://mimoskorea.com.br/saas` |
| Server directory | `/home/fjallstoppur/mimoskorea-saas` |
| Port | `3003` |
| PM2 process | `mimoskorea-saas` |
| basePath | `/saas` (build-time, via `NEXT_PUBLIC_BASE_PATH`) |
| Nginx logs | `/var/log/nginx/mimoskorea-saas.{access,error}.log` |
| Nginx config | `/home/fjallstoppur/sites-available/mimoskorea-com-br` |
