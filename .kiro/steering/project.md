---
inclusion: always
---

# AccessSignal project rules

AccessSignal reports and routes around physical accessibility barriers in Manhattan (ramps, elevators, curb cuts, crossings). Backend: FastAPI, SQLAlchemy, Alembic, SQLite locally and Postgres in hosted mode. Frontend: React, TypeScript strict, Vite, Tailwind, Zustand, MapLibre.

## AI rules
- The only cloud model tier is Nebius Token Factory, read from the server key `NEBIUS_API_KEY`. Keyword rules answer when no model does.
- Personal or browser-held model keys are not supported. Do not add `X-AI-Provider`, `X-AI-Key`, or any code that reads a model key from a request.
- Never log, echo, or store a model key. Error messages must not include request headers.
- Routing, confidence scores, hotspots, preflight, and alerts are deterministic. Do not add a model to them.
- A model may read text and return schema-checked output. A model never supplies coordinates, filings, or status changes.

## Accessibility
- Accessibility is the product, not a feature. New UI must work with keyboard, screen readers, 200% zoom, and a 390 px width.
- Manual screen-reader and zoom testing has not been done yet. Do not claim that any screen is verified by assistive technology.

## Security and data
- Never commit `.env`, keys, or database files. `.kiro/` must stay out of `.gitignore`; the hackathon rules require it at the repo root.
- The judge account (`judge1@example.com`) is the only sign-in. Its password is public on purpose and exists only in the disposable demo database. Seeded personas cannot sign in.
- Evidence photos have EXIF stripped before storage. Push and alert text carries no addresses, names, or report text.

## Working agreement
- Before saying a change is done, run the tests that cover it:
  - Backend: `backend\.venv\Scripts\python.exe -m pytest -p no:cacheprovider` from `backend/`.
  - Frontend: `npm run typecheck`, `npm run lint`, and `npx vitest --run` from `frontend/`.
- Keep the docs in step with the code: README, `docs/DEPLOYMENT.md`, `docs/API.md`, `.env.example`.
- Line endings in this repo are CRLF. Keep them.
