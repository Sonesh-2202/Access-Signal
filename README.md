<div align="center">

<br>

# AccessSignal

### Know which ramps, elevators and curb cuts are working before you leave.

Community-reported accessibility conditions for Midtown and Lower Manhattan, checked against each other, scored by rule, and routed around. The alert that matters most needs no AI at all: a barrier or an out-of-service elevator recorded near where you are is shown to you, with its distance.

<br>

![React](https://img.shields.io/badge/React_18-TypeScript-1C1B19?style=flat-square&logo=react&logoColor=F4F1EA)
![Vite](https://img.shields.io/badge/Vite-6-1C1B19?style=flat-square&logo=vite&logoColor=F4F1EA)
![MapLibre](https://img.shields.io/badge/MapLibre_GL-5-1C1B19?style=flat-square&logo=maplibre&logoColor=F4F1EA)
![FastAPI](https://img.shields.io/badge/FastAPI-Python_3.11+-1C1B19?style=flat-square&logo=fastapi&logoColor=F4F1EA)
![PostGIS](https://img.shields.io/badge/PostgreSQL-PostGIS-1C1B19?style=flat-square&logo=postgresql&logoColor=F4F1EA)
![Tests](https://img.shields.io/badge/tests-311_passing-A8360F?style=flat-square)
![Cost](https://img.shields.io/badge/running_cost-%240-A8360F?style=flat-square)
![License](https://img.shields.io/badge/code-MIT-1C1B19?style=flat-square)
![Data](https://img.shields.io/badge/data-OpenStreetMap_ODbL-1C1B19?style=flat-square)

<br>

[Live demo](https://sonesh-2202.github.io/Access-Signal/) · [Judge guide](docs/DEPLOYMENT.md#judge-quick-demo) · [Built with Kiro](#built-with-kiro) · [Quick start](#quick-start) · [Features](#what-it-does) · [Architecture](#architecture) · [Tests](#tests) · [Docs](#documentation)

<br>

</div>

<p align="center"><b>Judge sign-in:</b> <code>judge1@example.com</code> / <code>judge1234</code></p>

<p align="center">
  <img src="docs/screenshots/home.png" alt="AccessSignal home page with the headline, open barrier counts, and an isometric model of a Manhattan corner with facades, water tanks, trees and parked cars, showing the step-free route around a reported elevator outage" width="900">
</p>

---

## What it does

AccessSignal is built around one question: *can I get there step-free right now?* Static maps can't answer it, because a ramp that was fine last week can be blocked by a delivery truck this morning.

<table>
<tr>
<td width="50%" valign="top">

### Map of live conditions
Every open barrier on one map, sized and outlined by severity so the level reads without colour. Switch to a list-only view, add a severity heat map, or see hotspots and the blocks where nobody has reported anything.

</td>
<td width="50%" valign="top">

### Routes that avoid barriers
Seven travel profiles: manual wheelchair, power wheelchair, reduced effort, low vision, mobility aid, stroller/luggage, and standard walking. Each route explains what it avoids and what it costs, for example *"Avoids 1 reported barrier … 170 m longer (+36%)"*.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### Reports you can trust
Each report carries a confidence score built from evidence, independent corroboration, recency and reporter history. Every factor shows its reason. Duplicates are detected before they're filed.

</td>
<td width="50%" valign="top">

### Know what is broken near you, and where AI is used
Turn on **alerts near me** and AccessSignal tells you when an open barrier, or a ramp, elevator or step-free entrance marked out of service, is recorded within 100, 250 or 500 metres. This is plain distance on stored records, with no AI. Your location is kept only while alerts are on, and for 24 hours at most. Push works where your browser allows it, and every alert is also in your inbox.

AI is used only in the places below. Text is classified by a cloud model when one is available (Nebius, on the project's credits). Photos are not sent to the model for now. Translation drafts a report in another language for you to review before filing. Describing a route in plain words turns one sentence into a route with place names, and the router plans it. Keyword rules take over when no cloud model answers, and every result says which one produced it. Four assistants also read text and return a draft or an answer: a report intake assistant that asks questions before drafting a description, a short explanation of a saved route's trip brief, a polish for staff follow-up notes, and a planning assistant that runs read-only checks and lists them. None of them writes data, and a person confirms every change. Routing, scores, hotspots, preflight and alerts never use AI.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### Issues through to repair
Staff work a priority queue through a seven-stage workflow with an audit trail. A fix only closes after someone nearby confirms it. Every status change is recorded with the person who made it.

</td>
<td width="50%" valign="top">

### Built for assistive technology
Keyboard-first, with skip links, focus management, data tables behind every chart and a text equivalent for every map. Automated axe checks pass on the main pages, and no page scrolls sideways down to 320 px.

</td>
</tr>
</table>

## Screenshots

<table>
<tr>
<td width="50%"><img src="docs/screenshots/map.png" alt="Map of Manhattan with clustered barrier reports beside a list of the reports in view"><br><sub><b>Map.</b> Reports are sized and outlined by severity, with the same reports listed beside the map.</sub></td>
<td width="50%"><img src="docs/screenshots/route.png" alt="Route planner with a wheelchair route and directions"><br><sub><b>Route planner.</b> The wheelchair route avoids a reported missing curb cut.</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/place.png" alt="Place profile for Grand Central Terminal with a before-you-go check, accessibility features and an entrance schematic"><br><sub><b>Place profile.</b> A rules-based before-you-go check, and the source and confidence of each feature.</sub></td>
<td width="50%"><img src="docs/screenshots/dashboard.png" alt="Staff issue queue with counts per stage, filters and drafted follow-ups for stale issues"><br><sub><b>Issue queue.</b> Signed in as the judge account. Counts per stage, filters, and follow-up drafts for stale issues.</sub></td>
</tr>
</table>

<table>
<tr>
<td width="50%"><img src="docs/screenshots/login.png" alt="Sign-in page with the judge account email and password shown beside the form"><br><sub><b>Sign in.</b> One judge account, shown on the page with a button that fills it in.</sub></td>
<td width="50%"><img src="docs/screenshots/analytics.png" alt="Trends page with weekly reported and resolved line chart, time to repair and hotspots"><br><sub><b>Trends.</b> Public weekly figures, median time to repair, and where barriers concentrate.</sub></td>
</tr>
</table>

<p align="center"><img src="docs/screenshots/report.png" alt="Report form, step two: photo and voice note options and a description asking what is blocking access, who it affects and the exact spot" width="900"><br><sub><b>Filing a report.</b> Photos lose their location data before storage. The description asks what blocks access, who it affects and the exact spot.</sub></p>

## Built with Kiro

The `.kiro/` folder at the repository root holds everything Kiro used to build this project.

| Folder | What's in it |
|---|---|
| [`.kiro/specs`](.kiro/specs) | Four specs, each with `requirements.md` (EARS acceptance criteria), `design.md` and `tasks.md`: [community barrier reporting](.kiro/specs/community-barrier-reporting), [accessible routing](.kiro/specs/accessible-routing), [alerts near me](.kiro/specs/alerts-near-me), [submission readiness](.kiro/specs/submission-readiness) |
| [`.kiro/steering`](.kiro/steering) | Project, backend and frontend rules: Nebius as the only AI tier, no model in routing or scores, accessibility requirements, tests to run before a change is done |
| [`.kiro/hooks`](.kiro/hooks) | Typecheck on save, backend tests on save, and a check that config and docs agree when a config file changes |
| [`.kiro/agents`](.kiro/agents) | Accessibility reviewer, privacy reviewer, ride-data checker and test runner |

## Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser"]
        UI["React 18 + Vite<br/>Tailwind, custom SVG icons"]
        Map["MapLibre GL<br/>vector map, heat, hotspots"]
        Three["Three.js<br/>entrance model, lazy-loaded"]
        Near["Near you now<br/>alerts near me, inbox, push"]
    end

    subgraph API["FastAPI backend"]
        Routes["REST routes<br/>reports · places · issues · analytics"]
        Route["Routing engine<br/>A* over NetworkX graph"]
        Intel["Intelligence<br/>duplicates · confidence · DBSCAN hotspots"]
        AI["AI classifier<br/>Nebius, then keyword rules"]
        Describe["Route description<br/>POST /api/routing/describe, plans with the router"]
        AlertsAPI["Alerts<br/>nearby check, saved routes, inbox; no AI"]
    end

    subgraph Storage["Storage"]
        DB[("SQLite or<br/>PostgreSQL + PostGIS")]
        Disk[("Disk uploads")]
    end

    subgraph Hosted["Hosted demo (free tiers)"]
        Pages["GitHub Pages<br/>static frontend"]
        Supa[("Supabase<br/>Postgres + PostGIS")]
        Bucket[("Supabase Storage<br/>private bucket, signed URLs")]
    end

    subgraph Cloud["Cloud AI"]
        CloudAI["Nebius Token Factory<br/>(text only)"]
    end

    KW["Keyword rules<br/>always the last tier"]
    OSM["OpenStreetMap<br/>24,527 path segments<br/>918 places"]

    UI --> Map
    UI --> Three
    UI --> Near
    UI -- "/api" --> Routes
    Near -- "POST /api/alerts/nearby/now" --> AlertsAPI
    Pages -. "serves" .-> UI
    Routes --> Route
    Routes --> Intel
    Routes --> AI
    Routes --> Describe
    AI -- "OpenAI-compatible,<br/>server key" --> CloudAI
    Describe -- "one sentence in; schema-checked route intent" --> CloudAI
    AI --> KW
    Routes --> DB
    AlertsAPI -- "reads records; stores an opt-in location only" --> DB
    Routes --> Disk
    Routes -.-> Supa
    Routes -.-> Bucket
    Route --> OSM
```

| Layer | Choice | Why |
|---|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind | Fast builds, strict types, design tokens in one config |
| Maps | MapLibre GL, OpenFreeMap tiles | Open source, no API key, extruded buildings for 3D |
| 3D | Three.js with React Three Fiber | Used selectively, with a 2D fallback when WebGL is missing |
| Backend | FastAPI, SQLAlchemy 2, Pydantic | Typed endpoints and generated OpenAPI docs |
| Routing | NetworkX A* with per-profile costs | Transparent weights, so every route can explain itself |
| AI | Nebius Token Factory through one OpenAI-compatible client, with keyword rules as the fallback | Classification reads messy text with a schema and the taxonomy. Translation and route descriptions use plain text. Routing, scores, hotspots, preflight and alerts use no AI |
| Hosting | GitHub Pages, Render, Supabase (free tiers) | $0 demo. Auth stays in FastAPI; Supabase is Postgres and Storage only. See [DEPLOYMENT.md](docs/DEPLOYMENT.md) |
| Data | OpenStreetMap via Overpass (ODbL) | Real pedestrian network, not a synthetic grid |

## Quick start

**Windows** (PowerShell):

```powershell
.\scripts\setup_dev.ps1      # virtualenv, dependencies, OSM graph if missing, demo data, npm install
```

Then start both the FastAPI backend and Vite frontend in one command from the repository root (or inside `frontend/`):

```powershell
npm run dev
```

Or run them in separate terminals (`uvicorn app.main:app --port 8000` in `backend/` and `npm run dev:vite` in `frontend/`).

Open **http://localhost:5173**. On macOS or Linux, run `scripts/setup_dev.sh`.

> If port 5173 is already in use, run `npx vite --port 5180` in `frontend/` and open http://localhost:5180.

<details>
<summary><b>Judge account</b> (<code>judge1@example.com</code> / <code>judge1234</code>)</summary>

<br>

| Email | Password | Role | What to see |
|---|---|---|---|
| `judge1@example.com` | `judge1234` | Admin | Filing reports, routing, the staff issue queue and workflow |

The API creates this account on startup if it is missing, locally and on the hosted demo. The other people named in the sample data are report authors only and cannot sign in.
The seed data is a five-part Manhattan story: a blocked hospital ramp with three corroborating reports, a subway elevator outage, a missing curb cut at Union Square, a resolved fix at Grand Central awaiting reverification, and an unmapped block on Orchard Street.

Reset at any time:

```powershell
cd backend; .\.venv\Scripts\python.exe -m scripts.seed_demo --reset
```

</details>

<details>
<summary><b>AI keys (optional)</b></summary>

<br>

The app runs without any AI key: suggestions come from keyword rules, labelled *Keyword rules, AI offline*. Translation and route descriptions are unavailable. The route planner, alerts near me, scores and hotspots all work. To turn on cloud models, add a key to `.env` at the repository root:

| Provider | Variable | Get a key | Photos |
|---|---|---|---|
| Nebius | `NEBIUS_API_KEY` | [Nebius Token Factory](https://tokenfactory.nebius.com/project/api-keys) | Required for AI features. Text only unless `NEBIUS_VISION=true` |

Set `NEBIUS_API_KEY` and `AI_PROVIDER=cloud` (the default), then restart the API. The startup log says whether the key was found. Details and free-tier limits are in [DEPLOYMENT.md](docs/DEPLOYMENT.md#ai-keys-and-free-tiers).

</details>

<details>
<summary><b>Docker with PostGIS</b></summary>

<br>

```bash
docker compose up --build
docker compose exec backend python -m scripts.seed_demo --reset
```

Then open http://localhost:3000. The Postgres path (Alembic migrations and seeding on `postgis/postgis:16-3.4`) is verified; the compose file as a whole has not been run end to end. See [`PROJECT_STATUS.md`](PROJECT_STATUS.md).

</details>

## Tests

| Suite | Count | Command | Covers |
|---|---:|---|---|
| Backend | 216 | `pytest` | Judge account creation and closed seed-persona sign-in, Alerts near me (distance matching, opt-in location, 24-hour expiry, dedupe, mocked push with no personal text), saved-route alerts, corridor risk (Hypothesis bounds), 7 travel profiles, Redis/in-memory rate limiters, route description (schema checks, GPS origin, no writes, offline message), stale issue follow-up drafts, translation, rides and preflight (rules), API flows, issue state machine, evidence privacy, cloud providers and keyword fallback against a fake OpenAI server, CORS, deploy config |
| Frontend unit | 95 | `npm test` | Voice navigation and geo-progress math, stale follow-up drafts, nearby card and alerts settings (permission states, one location read per press, no loops), inbox filters, route description, reliable-route breakdown, rides, preflight, translation, form controls, password rules, legal pages, route guards, demo dataset, cold-start banner, axe checks |
| End-to-end | 31+ | `npm run test:e2e` | Filing a report, manager workflow, route avoidance & voice guidance, place preflight, axe on 10 pages, overflow at desktop, mobile and 390 px. Point `E2E_BASE_URL` at the live site to run it there |

The E2E suite files a real report and edits an issue, so reseed afterwards.

## Documentation

| Document | What's in it |
|---|---|
| [Architecture](docs/ARCHITECTURE.md) | Components, data model, request flow, security decisions |
| [API](docs/API.md) | Endpoint reference and examples. Interactive docs at `/api/docs` |
| [User guide](docs/USER_GUIDE.md) | How to report, route and manage issues |
| [Accessibility audit](docs/ACCESSIBILITY_AUDIT.md) | What's automated, contrast ratios, and what's still manual |
| [Design audit](docs/DESIGN_AUDIT.md) | Checks against the anti-AI design directive |
| [Open source and cost audit](docs/OPEN_SOURCE_AND_COST_AUDIT.md) | Licences for every dependency and service |
| [Hackathon strategy](docs/HACKATHON_STRATEGY.md) | Five-minute demo script |
| [Deployment](docs/DEPLOYMENT.md) | Judge demo script, AI keys and free-tier facts, hosting on Pages + Render + Supabase |
| [Project status](PROJECT_STATUS.md) | Task-by-task status against the plan, and what's unverified |

## Principles

- **Zero running cost.** Nothing needs a key to run. The hosted demo uses free tiers only, with server-side Nebius AI credits and deterministic keyword rules as fallback.
- **Explainable by default.** Every score, route and hotspot shows its reasons.
- **No single channel.** The map always has a list beside it, charts have tables, routes have written directions, and the route planner's description box sits beside the form, not in place of it.
- **Human decisions stay human.** AI reads messy text and can draft a translation, and a person reviews it before anything is filed. Routes, scores, hotspots and alerts are rules. Staff confirm, assign and resolve.

## Licence

Code is MIT. Map and path data © OpenStreetMap contributors, available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).

