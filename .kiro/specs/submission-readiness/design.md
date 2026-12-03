# Design: submission readiness

## Judge account

`backend/app/services/accounts.py` holds `ensure_judge_account(db)`. `app/main.py` calls it in the lifespan after `init_db`, wrapped so a database error logs a warning instead of stopping the server. It is skipped under pytest, which calls it directly instead.

- Seed personas get the password hash `!no-login`. It is not a bcrypt hash, so `verify_password` always returns False for it.
- The seed script uses the same constant and calls `ensure_judge_account` at the end, so a fresh seed and an existing hosted database end up in the same state.
- The judge has the admin role, which passes `manager_only` and sees the dashboard.

## Load time

| Change | Where | Effect |
|---|---|---|
| Remove the `three-vendor` manual chunk | `frontend/vite.config.ts` | The manual chunk also captured zustand, which every page imports, so every page preloaded about 850 kB of 3D code |
| Lazy-load the offline dataset | `frontend/src/services/api.ts` (`mock()` helper) | `mockApi` and its data load on first fallback only |

Initial JavaScript went from about 371 kB to about 127 kB gzip.

## One provider

`CloudProviderName = Literal["nebius"]` in `app/core/config.py`. The Gemini and Groq classes and settings are deleted, and the response schemas narrow `source` to `nebius` or `heuristic`. The frontend types and labels follow. Provider tests use `NebiusProvider` with `vision=True` where photos are exercised.

## Encoding

`ReportNew.tsx` had been saved through a cp1252 round trip, so `’` showed as `â€™`. Each run of mojibake was re-encoded to bytes and decoded as UTF-8. Every tracked text file was scanned for the same pattern afterwards.

## Hero scene

All in `frontend/src/components/hero/HeroCityScene.tsx`:

- `FacadeGrid`: one `LineSegments` per volume for floor lines and window bays on the two faces the camera sees.
- `Shopfront`, `WaterTank`, `Rooftop`: flags on each `BUILDINGS` entry choose them; tall blocks get a setback tower.
- `StreetFurniture`: trees on the avenue sidewalks away from the routes, three street lights, six parked cars, stop bars.
- `Pins`: a component inside the canvas reads the canvas width and opens labels toward the centre below 480 px.

The added colours sit in the scene's constant `C`, next to the existing three.js colours, because WebGL materials can't read Tailwind tokens.

## Testing strategy

- `backend/tests/test_accounts.py`: the judge account is created once and can sign in; old personas cannot.
- `backend/tests/test_ai_providers.py`: Nebius only, default model, unknown providers rejected.
- A browser sweep in Edge over the main pages and the signed-in pages, recording console errors (none).
