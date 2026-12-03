# API

FastAPI generates the OpenAPI spec. With the backend running:

- Swagger UI: http://localhost:8000/api/docs (or via the frontend proxy at `/api/docs`)
- ReDoc: `/api/redoc`
- Spec: `/api/openapi.json`
- Hosted API: `https://accesssignal-api.onrender.com` (health check at `/api/health`)

Authenticated endpoints take `Authorization: Bearer <access_token>`. Errors return `{"detail": "..."}` with a human-readable message.

## Endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | – | Create account, returns token pair |
| POST | `/api/auth/login` | – | Token pair (rate limited) |
| POST | `/api/auth/refresh` | – | Rotate refresh token |
| POST | `/api/auth/logout` | – | Revoke refresh token |
| GET | `/api/auth/me` | user | Current user |
| GET | `/api/meta/taxonomy` | – | Categories, subcategories, features, service area |
| GET | `/api/meta/ai-status` | – | Cloud tiers and whether each has a key; which tier answers now; availability and limits for route descriptions and translations |
| POST | `/api/evidence` | user | Upload photo/voice (multipart: `file`, `transcription?`, `alt_text?`) |
| GET | `/api/evidence/{id}/file` | – | Evidence file (attached evidence only) |
| POST | `/api/reports/classify` | user | AI category suggestion |
| POST | `/api/reports/duplicates` | – | Likely duplicates near a point |
| POST | `/api/reports` | user | Create report |
| GET | `/api/reports` | – | List: `bbox`, `category[]`, `status[]`, `q`, `sort`, `offset`, `limit` |
| GET | `/api/reports/geojson` | – | Map layer |
| GET | `/api/reports/nearby` | – | `lat`, `lng`, `radius` |
| GET | `/api/reports/{id}` | – | Detail with evidence, confidence breakdown, corroborations |
| POST | `/api/reports/{id}/verify` | user | `{still_present, note}` community check-in |
| DELETE | `/api/reports/{id}` | owner/staff | Soft delete |
| GET | `/api/places` | – | `q`, `type[]`, `verification[]`, `feature`, `bbox`, `with_issues` |
| GET | `/api/places/types` | – | Counts by type |
| GET | `/api/places/{id}` | – | Profile, features, reports, timeline |
| POST | `/api/routing/route` | – | Routes for a profile |
| GET | `/api/issues` | staff | Queue with filters and sort |
| GET | `/api/issues/{id}` | staff | Detail, history, allowed transitions |
| PATCH | `/api/issues/{id}` | staff | Status, assignee, priority, notes, resolution |
| GET | `/api/issues/export?format=csv\|json` | staff | Export |
| GET | `/api/issues/assignees`, `/api/issues/stats` | staff | Helpers |
| GET | `/api/analytics/overview\|trends\|categories\|resolution\|heat\|coverage\|hotspots` | – | Public analytics |
| POST | `/api/analytics/hotspots/recalculate` | staff | Re-cluster |
| POST | `/api/routing/describe` | user, rate limited | Plan a route from one sentence `{text}`, with optional `start_place_id` or `end_place_id` to pick one of the candidates. A cloud model reads it into place names and limits, the router plans it, and a model explains it. Returns `{answer, source, model, route}`; `source` is null when no model wrote the explanation. If a name matches more than one place, `route.status` is `needs_choice` and `route.choices` lists them. Writes nothing. Without a cloud key: 503 |
| POST | `/api/assistant/ask` | user, rate limited | Planning assistant `{question}`. A cloud model chooses up to four read-only tools (`list_corridors`, `find_places`, `plan_route`, `corridor_brief`) and writes the answer. Returns `{answer, steps, source, model}`; `steps` lists each check it ran. Writes nothing. Without a cloud key: 503 |
| GET | `/api/rides` | – | Curated accessible ride services: name, kind, phone, `tel` for tel: links, https link, source page. Public; no AI |
| POST | `/api/rides/draft` | – | A fixed dispatcher message `{pickup, dropoff, barrier, passengers}` for review. Returns `{text, source: template, preview: true, label}`. No AI; writes nothing |
| GET | `/api/places/{id}/preflight` | – | Good / Caution / Blocked with tagged reasons, sources and screen-reader text. Rules only |
| POST | `/api/reports/translate` | user, rate limited | Translation draft `{text, target}` returns `{original, translation, target, source, model, label}`. Writes nothing |
| POST | `/api/reports/assist` | user, rate limited | Report intake assistant `{messages: [{role, content}]}`, up to 12 turns. Asks one question at a time, then offers a draft description the reporter may accept. Returns `{reply, draft, source, model}`. Writes nothing; nothing is filed. Without a cloud key: 503 |
| GET | `/api/alerts/push` | – | `{enabled, public_key}`. Push is off unless VAPID keys are set |
| POST | `/api/alerts/push-subscriptions` | user | Subscribe this browser `{endpoint (https), keys: {p256dh, auth}}` |
| POST | `/api/alerts/push-subscriptions/unsubscribe` | user | Remove this browser's subscription `{endpoint}` |
| GET / POST | `/api/alerts/corridors` | user | List saved routes, or save one (`name`, `origin`, `destination`, `profile`, alert kinds). Ten per account |
| PATCH / DELETE | `/api/alerts/corridors/{id}` | user | Change alert kinds, or remove a saved route |
| GET | `/api/alerts/corridors/{id}/brief` | user | Trip brief for a saved route: `status` (clear, caution, blocked), `headline`, `reasons`, route `distance_m` and `duration_min`, barriers on the route and avoided near the walk, out-of-service features near the walk, `checked_at`. Deterministic and read-only; no model is used |
| POST | `/api/alerts/corridors/{id}/briefing` | user, rate limited | A two or three sentence summary of the trip brief, written by a cloud model from the brief's own numbers. Returns `{text, source, model}`. Writes nothing. Without a cloud key: 503 |
| GET | `/api/alerts/inbox` | user | `{unread, items}`, newest 50. Each item has kind, title, body, corridor name and read state |
| POST | `/api/alerts/inbox/{id}/read`, `/api/alerts/inbox/read-all` | user | Mark one or all items read |
| POST | `/api/alerts/nearby/now` | – | Open barriers and out-of-service features within 100, 250 or 500 m of a point `{lat, lng, radius_m}`. Public. Nothing is stored or sent. No AI |
| GET / PUT | `/api/alerts/nearby/settings` | user | Alerts near me on or off, and the radius. Turning it off forgets the location |
| PUT / DELETE | `/api/alerts/nearby/location` | user | Share `{lat, lng}` (kept to four decimal places, expires after 24 hours; needs alerts near me on), or forget it |

- `POST /api/routing/route` also takes `prefer_reliable` (default `false`). When it is set, the first route includes `risk`: `high_risk_avoided`, `avoided_streets`, `extra_m`, `summary`, `formula` and `on_route`.

## Examples

Create a report:

```http
POST /api/reports
{
  "lat": 40.73478, "lng": -73.99071,
  "address": "Broadway & E 14th St, SW corner",
  "category": "sidewalk", "subcategory": "missing_curb_cut",
  "description": "New sidewalk work removed the curb cut.",
  "evidence_ids": ["7b0c…"],
  "ai_analysis": { "...": "classification returned by /classify" },
  "user_confirmed": true,
  "duplicate_of": null
}
```

Route:

```http
POST /api/routing/route
{ "origin": [40.7338, -73.9925], "destination": [40.7362, -73.9893], "profile": "wheelchair", "avoid_unknown": false, "alternatives": 2 }
```

Response (abridged):

```json
{
  "profile": "wheelchair",
  "routes": [{
    "label": "Recommended", "distance_m": 618.6, "duration_min": 10.3,
    "accessibility_score": 1.0, "unknown_share": 0.0, "barriers_avoided": 1, "barriers_on_route": 0,
    "explanation": ["Avoids 1 reported barrier on the shortest walking route: missing curb cut.", "170 m longer (+36%) than the shortest walking route."],
    "geometry": {"type": "LineString", "coordinates": [[-73.9925, 40.7338], "..."]},
    "segments": [{"name": "East 12th Street", "instruction": "Start on East 12th Street and continue 10 m", "surface": "asphalt", "...": "..."}]
  }],
  "warnings": []
}
```

Issue transition rules: `reported → under_review|confirmed`, `under_review → confirmed|reported`, `confirmed → assigned|under_review`, `assigned → in_progress|confirmed`, `in_progress → resolved|assigned`, `resolved → reverification`, `reverification → resolved|confirmed`. `assigned` needs an assignee; `resolved` needs resolution notes (10+ characters). Invalid moves return 409.

Staff stale follow-up drafts (Task #57):
- `GET /api/issues/stale-drafts?days=7` — staff-only read-only check returning unresolved issues untouched for `days`+ days with deterministic `draft_message` suggestions (`source: "rules"`).
- `POST /api/issues/{issue_id}/nudge` — staff-only approval endpoint recording `{ "message": "..." }` into `issue_history` and sending a privacy-safe inbox alert when assigned to another staff member.
- `POST /api/issues/{issue_id}/nudge/polish` — staff-only. A clearer, more polite version of a staff follow-up note `{ "message" }`. Returns `{text, source, model}`. Nothing is sent or recorded, and the staff member still approves the nudge separately. Without a cloud key: 503.

Voice / plain-language route planning:
- `POST /api/routing/describe` — accepts `{ "text": "...", "origin": [lat, lng], "origin_label": "..." }` (optional `origin` when the user asks to start from their current GPS location). Returns schema-checked `RoutePlanResult` from the A* router plus the cloud AI's `[T1]`-cited explanation.
