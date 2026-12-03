# Deployment

AccessSignal runs in three modes from the same code. Local is the default and needs no cloud account.

| Mode | Frontend | API | Database | Files | AI |
|---|---|---|---|---|---|
| **Local** (default) | Vite dev server | uvicorn on your machine | SQLite | `backend/uploads/` | Keyword rules, or cloud models once you add a key |
| **Docker** | nginx | container | PostGIS container | volume | Keyword rules, or cloud models with keys in `.env` |
| **Hosted demo** | GitHub Pages | Render free web service | Supabase Postgres | Supabase Storage (private bucket) | Nebius Token Factory (project credits), then keyword rules |

- [Judge quick demo](#judge-quick-demo)
- [AI keys and free tiers](#ai-keys-and-free-tiers)
- [Hosting the demo yourself](#hosting-the-demo-yourself)
- [Decisions](#decisions)
- [Free-tier facts](#free-tier-facts)
- [Known limits](#known-limits)

---

## Judge quick demo

About five minutes. Open the demo URL on a laptop or phone.

> **The first load may show "Demo server waking up — retrying…".** The free API host sleeps after 15 minutes without traffic and takes about a minute to start. The pages show the bundled demo data meanwhile, and switch to live data by themselves when the server answers. Signing in waits for it.

Sign in with the judge account. The credentials are public on purpose; the demo database is disposable and reset between sessions.

| Email | Password | Role |
|---|---|---|
| `judge1@example.com` | `judge1234` | Admin: files reports and opens the staff dashboard |

The API creates this account on startup if it is missing. The other people named in the sample data are report authors only and cannot sign in.

1. **Home.** The most corroborated open report, its confidence breakdown, and a walking-versus-wheelchair route comparison.
2. **Plan a route.** Open *Plan a route*, pick the wheelchair profile. The route avoids the missing curb cut at Union Square and says what that costs: *"Avoids 1 reported barrier … 170 m longer"*.
3. **File a report** as the judge. On a phone, use *Use my location* or the address search; dragging the pin is optional. Add a photo, then *Suggest category*. The badge says which model answered, for example *Cloud AI (Nebius)*, and the model name. *Draft this report* offers a preview you can accept or discard.
4. **Turn on alerts near me.** In Settings, switch on *Alerts near me* and allow location. Open the home page and press *Check near me*: open barriers and out-of-service features within 250 m are listed with their distance. The inbox shows the same alerts.
5. **Manager workflow.** *Dashboard* shows the priority queue. Open an issue, move it to *Under review*, add a note, and see it in the audit trail.

The demo files real reports. Ask the owner to reseed afterwards (see [Reset the demo](#reset-the-demo)).

---

## AI keys and free tiers

The app works with no AI key. Suggestions then come from keyword rules, labelled *Keyword rules, AI offline*. Translation and route descriptions are unavailable. Alerts near me, the route planner and the scores work in full, because they use no AI.

To use cloud models, set keys in the backend's environment (a platform variable, or `.env` at the repository root for local runs). Each provider is used only when its key is set:

| Variable | Provider | Photos | Get a key |
|---|---|---|---|
| `NEBIUS_API_KEY` | Nebius Token Factory (needed for AI features) | Text only unless `NEBIUS_VISION=true` | [Nebius Token Factory](https://tokenfactory.nebius.com/project/api-keys) |

`AI_PROVIDER=cloud` (the default) uses `NEBIUS_API_KEY` when it is set. `AI_CLOUD_ORDER` defaults to `nebius`. `AI_PROVIDER=none` turns cloud calls off and uses keyword rules only. At startup the API logs one line for the Nebius tier. If no key is set, it logs a warning that names `NEBIUS_API_KEY`.

**No personal keys.** The browser never sends a model key. Visitors, including judges, use the server's Nebius key.


**Photos.** Providers receive photos first. If a model rejects image input while accepting text, the log says so once, and later requests send text only.

---

## Hosting the demo yourself

Zero running cost: every service below is on a free plan with no card required, and the AI runs on the project's Nebius credits.

Live addresses for this project:

| Part | Address |
|---|---|
| Website | https://sonesh-2202.github.io/Access-Signal/ |
| API | https://accesssignal-api.onrender.com (health check at `/api/health`) |
| Repository | https://github.com/Sonesh-2202/Access-Signal |

### 1. Supabase (database and photo storage)

1. Create a project at [supabase.com](https://supabase.com). Pick a region near your Render region.
2. **Connect → Session pooler**: copy the connection string. Use the pooler, not the direct `db.<ref>.supabase.co` host: the direct host is IPv6-only on free projects and Render's outbound network is IPv4. `postgresql://` URLs are accepted; the app switches them to psycopg 3 and adds `sslmode=require`.
3. **Integrations → Data API** shows the project URL. **Configuration → API Keys** shows the `service_role` key. If the page is split into tabs, look under *Legacy API keys*. The service key stays server-side (Render env vars and GitHub secrets). Never put it in a `VITE_` variable.
4. PostGIS: migration `0002` enables it automatically (`CREATE EXTENSION postgis WITH SCHEMA extensions`). The app stores coordinates as plain lat/lng floats, so nothing depends on it yet.

### 2. Seed the hosted database (one-off)

In GitHub: **Settings → Secrets and variables → Actions → Secrets**, add `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`. Then **Actions → Seed hosted database → Run workflow**. It:

- creates the private `evidence` bucket (`scripts/supabase_setup.py`, idempotent),
- runs Alembic migrations,
- loads the routing graph (24,527 edges), 918 places, the demo narrative and the judge account.

Seeding runs in one transaction and skips itself when data exists, so re-running is safe. It never runs on boot. Locally the same thing is:

```bash
cd backend
DATABASE_URL=... SUPABASE_URL=... SUPABASE_SERVICE_KEY=... python -m scripts.supabase_setup
DATABASE_URL=... python -m scripts.seed_demo
```

#### Reset the demo

Run the workflow with **reset** ticked, or `python -m scripts.seed_demo --reset`. This deletes every report filed during the demo. Uploaded photos stay in the bucket; delete the bucket's contents in the Supabase dashboard if you want them gone.

### 3. Render (API)

1. [dashboard.render.com](https://dashboard.render.com) → **New → Blueprint** → pick this repository. `render.yaml` defines a free Python web service rooted at `backend/`.
2. Fill the prompted secrets: `DATABASE_URL`, `NEBIUS_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`. `SECRET_KEY` is generated.
3. Check that `CORS_ORIGINS` contains `https://sonesh-2202.github.io` (origin only, no path). The Blueprint form does not ask for it. If it is missing, add it under the service's **Environment** tab.
4. Deploy. Start command: `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1`. Health check: `/api/health`.

The same backend image runs on Koyeb or a Hugging Face Docker Space: `backend/Dockerfile` honours `$PORT`. Set the same env vars there.

### 4. GitHub Pages (frontend)

1. **Settings → Pages → Source: GitHub Actions.**
2. **Settings → Secrets and variables → Actions → Variables**: `VITE_API_BASE` = your Render URL, e.g. `https://accesssignal-api.onrender.com`. It's a variable, not a secret: it ends up in public JavaScript anyway.
3. Push to `main` (or run **Deploy frontend to GitHub Pages**). The site appears at `https://sonesh-2202.github.io/Access-Signal/`.

The workflow builds with `VITE_BASE_PATH=/<repo>/` and copies `index.html` to `404.html`, so refreshing `/map`, `/reports` or `/dashboard` loads the app instead of a GitHub 404. For a custom domain, set the variable `PAGES_BASE_PATH=/`.

To try a Pages build locally, `scripts/pages_preview.py` serves `frontend/dist` the way Pages does (sub-path, 404 fallback, no proxy).

### 5. Keep it warm during judging

Render spins a free service down after 15 minutes without traffic; Supabase pauses a free project after 7 days without activity. `/api/health` touches both.

- Repository variables: `KEEP_WARM=true`, `API_HEALTH_URL=https://<your-service>.onrender.com/api/health`.
- `.github/workflows/keep-warm.yml` then pings every 10 minutes between 13:00 and 04:59 UTC. Edit the cron to match the judging window.
- GitHub can delay scheduled runs by several minutes, which is why the spacing is 10 rather than 14 minutes. GitHub also disables scheduled workflows in repositories with no activity for 60 days.
- One always-on service uses about 744 of Render's 750 free instance hours a month, so even 24/7 fits, but turn `KEEP_WARM` off after the event.

The frontend handles any remaining cold start: it shows the bundled dataset and the *Demo server waking up — retrying…* banner, pings `/api/health` with backoff for about 2.5 minutes, holds sign-in and report submission until the server answers, and then reloads live data.

### 6. Run the E2E suite against the live site

```bash
cd frontend
E2E_BASE_URL=https://sonesh-2202.github.io/Access-Signal/ npx playwright test
```

The tests navigate relative to that URL, so the sub-path is kept. They file a report and edit an issue, so reset the demo afterwards. Wake the server first (open `/api/health`), or the first test may spend its timeout on the cold start.

### Environment variables

All of these are platform environment variables. Nothing secret is committed; `.env`, `.env.*` (except `.env.example`), `*.local`, `*.pem` and `*.key` are git-ignored.

| Variable | Where | Purpose |
|---|---|---|
| `ENVIRONMENT` | Render | `production` refuses the development `SECRET_KEY` |
| `SECRET_KEY` | Render (generated) | JWT signing |
| `DATABASE_URL` | Render, GitHub secret | Supabase session pooler URL |
| `AUTO_CREATE_TABLES` | Render | `false`: Alembic owns the schema |
| `AI_PROVIDER` | Render | `cloud` (default) uses the keys below; `none` uses keyword rules only |
| `AI_CLOUD_ORDER` | Render | default `nebius` |
| `NEBIUS_API_KEY` | Render | the AI tier is used only when this key is set |
| `NEBIUS_MODEL`, `NEBIUS_VISION` | optional | model overrides |
| `STORAGE_BACKEND` | Render | `supabase` |
| `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` | Render, GitHub secret | Storage REST API, server-side only |
| `SUPABASE_STORAGE_BUCKET` | Render | default `evidence` |
| `SIGNED_URL_TTL_SECONDS` | optional | default 300 |
| `CORS_ORIGINS` | Render | Pages origin plus localhost dev origins |
| `TRUSTED_PROXY_HOPS` | Render | `1`; see [Known limits](#known-limits) |
| `JUDGE_EMAIL`, `JUDGE_PASSWORD` | optional | judge sign-in created on startup; defaults `judge1@example.com` / `judge1234` |
| `CLASSIFY_RATE_LIMIT_PER_MINUTE`, `CLASSIFY_MAX_BODY_BYTES` | optional | classification limits |
| `TEXT_AI_RATE_LIMIT_PER_MINUTE`, `TEXT_AI_MAX_TOKENS`, `TEXT_AI_TEMPERATURE`, `TEXT_AI_MAX_BODY_BYTES` | optional | Limits for route descriptions and translations |
| `VITE_API_BASE` | GitHub variable | API origin baked into the frontend build |
| `VITE_BASE_PATH` / `PAGES_BASE_PATH` | workflow | site sub-path |

---

## Decisions

**Auth stays in FastAPI; Supabase Auth is not used.** The existing bcrypt + JWT + rotating refresh tokens (with replay detection) are covered by the backend tests, and the roles (community, infrastructure manager, admin) are app-specific. Moving to Supabase Auth would rewrite the auth layer and its tests for no functional gain in a demo. Supabase is used as Postgres and Storage only. Please don't reopen this without a new requirement.

**Photos: private bucket and signed URLs.** The API checks the evidence privacy rules first (a draft upload or evidence on a deleted report gets 404 and no URL is signed), then answers with a 307 redirect to a signed URL valid for `SIGNED_URL_TTL_SECONDS` (300 s). Object names are `YYYY/MM/<128-bit random hex>.<ext>`. Magic-byte checks and EXIF/GPS stripping run in the API before any bytes reach storage, on every backend. `backend/tests/test_storage.py` proves these rules against a mocked Supabase API.

**Cloud tier.** Nebius Token Factory is the only cloud tier, with `MiniMaxAI/MiniMax-M3.1-Flash` as the default model. Each classification result carries `source`, `model`, `images_reviewed` and `fallback_reason`, and the UI shows them. Photos are not sent while `NEBIUS_VISION` is off.

**Scheduled alert checks.** `python -m scripts.check_corridors` checks saved routes and alerts near me in one run. The workflow `.github/workflows/route-alerts.yml` runs it every 15 minutes. It is off unless the repository variable `ROUTE_ALERTS_ENABLED` is `true`, so forks and the public demo don't run it. To enable it, set the secret `DATABASE_URL` (the database the API uses) and, for browser push, `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` (generate them once with `python -m scripts.generate_vapid`), with `VAPID_SUBJECT` as an optional `mailto:` address. Without the VAPID keys alerts still reach the inbox, and only browser push is skipped. No cloud AI key is needed. GitHub may delay scheduled runs by several minutes.

**Local models are not supported.** Earlier versions could call a model server running on the same machine. That path was removed to keep the product to one code path: server-side cloud models, then keyword rules. A setting that selects a local server now fails validation at startup. The old URL and model variables are ignored.

**Text features are read-only.** `POST /api/routing/describe` and `POST /api/reports/translate` read one sentence or draft, return text, and write nothing. They need sign-in, a rate limit, and the server's cloud key. Without one they say so. Nothing else uses a model.

**No personal keys.** The browser never sends a model key, and the API no longer reads `X-AI-Provider` or `X-AI-Key` headers.

**Privacy.** Nebius applies its own data policy to text sent for suggestions, route descriptions and translations. The report form and the route description box say where your text goes before you send it. Do not put personal details in either.

---

## Free-tier facts

These change often. Re-check before an event and update this table rather than guessing.

| Service | What we found | Source |
|---|---|---|
| Nebius Token Factory | OpenAI-compatible at `https://api.tokenfactory.nebius.com/v1/`, key in `NEBIUS_API_KEY`. Only Flash models are used: `MiniMaxAI/MiniMax-M3.1-Flash` (the default) or `deepseek-ai/DeepSeek-V4.1-Flash-1017`. Any other `NEBIUS_MODEL` falls back to the default and logs a warning. The default model is `MiniMaxAI/MiniMax-M3.1-Flash`, a flash-tier model listed by `GET /v1/models`. The Nemotron models on that list leave Serverless on December 24, 2026. Check `GET /v1/models` with your key before each release, and set `NEBIUS_MODEL` (and `NEBIUS_VISION=true` for a vision model) | [API intro](https://docs.tokenfactory.nebius.com/api-reference/introduction), [December 2026 deprecations](https://docs.tokenfactory.nebius.com/model-deprecations-december-2026.md) |
| Render | Free web service: spins down after 15 minutes without inbound traffic, about a minute to wake, ephemeral local disk, rollbacks to the two most recent deploys. The RAM (512 MB) and instance-hour (750 per month) figures were not re-checked | [Render free docs](https://render.com/docs/free) |
| Koyeb | Free instance scales to zero after an hour idle and wakes in seconds; bandwidth over 100 GB/month is billed, so a card may be on file. Kept as the alternative | [Koyeb scale-to-zero](https://www.koyeb.com/docs/run-and-scale/scale-to-zero), [pricing FAQ](https://www.koyeb.com/docs/faqs/pricing) |
| Supabase | Free plan: 500 MB database, 1 GB file storage, 5 GB egress, 2 active projects, paused after 1 week of inactivity, no automatic backups. The per-file size limit (50 MB) was not re-checked. Our data is small: the routing graph file is about 6.8 MB and there are 918 places | [storage limits](https://supabase.com/docs/guides/storage/uploads/file-limits), plan summary in [SSD Nodes, October 2026](https://www.ssdnodes.com/learn/is-supabase-free-cloud-vs-self-hosted) |
| Fly.io | Not used: no meaningful free allowance | — |

---

## Known limits

- **Rate limiting is per process.** Login, registration, token refresh, classification and text-AI limits live in memory. The free host runs one uvicorn worker (`--workers 1`), so the limits hold. More workers or instances would each count separately; a shared store (Redis) would be needed then. The routing graph cache is per process too, and 512 MB fits one copy.
- **Client IPs behind Render's proxy.** Per-IP limits use `TRUSTED_PROXY_HOPS`: with `1`, the right-most `X-Forwarded-For` entry (written by the platform's proxy) is used, and client-forged entries further left are ignored. We haven't confirmed Render's hop count from inside a live service. After deploying, check that `X-Forwarded-For` has the shape you expect and adjust.
- **Cold starts.** The first request after 15 idle minutes waits about a minute. Handled by the keep-warm workflow and the wake-up banner.
- **Data size and memory.** The routing graph has 24,527 edges and loads into the API process. The free instance has 512 MB of memory. Check Render's Metrics page early in judging to confirm memory stays well below that limit.
- **Shared AI quota.** The demo's Nebius credits are shared by everyone using the demo. When they run out, classification falls back to keyword rules with the reason shown, and route descriptions and translations ask the user to try again later.
- **Supabase pause.** A week without traffic pauses the project; restore it from the Supabase dashboard (the data is kept).
