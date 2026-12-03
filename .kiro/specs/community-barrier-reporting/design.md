# Design: community barrier reporting

## Overview

A four-step form on the frontend (`pages/ReportNew.tsx`) posts to FastAPI routes in `app/api/routes/reports.py` and `evidence.py`. Business logic lives in `app/services/`. Staff work issues through `app/api/routes/issues.py` and `pages/dashboard/`.

```
ReportNew ──► POST /api/evidence ──► utils/images.py (magic bytes, EXIF strip) ──► services/storage.py
          ──► POST /api/reports/classify ──► services/ai/classifier.py ──► Nebius tier │ keyword rules
          ──► POST /api/reports/duplicates ──► services/intelligence/duplicates.py
          ──► POST /api/reports ──► services/issues.py ──► confidence.py, hotspots.py
```

## Components

| Component | File | Responsibility |
|---|---|---|
| Report form | `frontend/src/pages/ReportNew.tsx` | Location, description, photos and voice, category, duplicate check |
| Evidence upload | `backend/app/api/routes/evidence.py`, `app/utils/images.py` | Validate type by magic bytes, strip EXIF/GPS, store privately |
| Storage | `app/services/storage.py` | Local disk by default; private Supabase bucket with 300 s signed URLs when hosted |
| Classifier | `app/services/ai/classifier.py`, `providers.py` | Provider chain: Nebius (MiniMax by default), then keyword rules |
| Duplicates | `app/services/intelligence/duplicates.py` | 50 m / 30 days, category match, text similarity |
| Confidence | `app/services/intelligence/confidence.py` | Evidence, corroboration, recency, credibility, with a breakdown |
| Issues | `app/services/issues.py`, `app/api/routes/issues.py` | State machine, assignment, audit trail, CSV/JSON export |
| Stale follow-up | `app/services/stale_followup.py` | Drafts for issues untouched seven days; staff approve |

## Data model

`Report`, `Evidence`, `Issue` and `IssueHistory` in `app/models/entities.py`. Reports keep the original text and language when a translation was used. Soft delete on reports hides evidence: no signed URL is ever issued for a deleted report or a draft upload.

## Error handling

- Model errors (401/403, 429, schema mismatch, empty answer) end that tier and fall through to keyword rules, with the reason carried in `fallback_reason`. Keys never appear in errors or logs.
- Upload errors return 413 for size and 415 for type, before any byte reaches storage.

## Testing strategy

- `backend/tests/test_reports.py`, `test_storage.py`, `test_ai_providers.py` (fake OpenAI server, no real provider), `test_issues.py`.
- Vitest with axe on the report form; Playwright files a report end to end and moves an issue through review.
