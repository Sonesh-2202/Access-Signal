# Design: alerts near me

## Overview

```
Settings → NearbySettings.tsx ─► PUT /api/alerts/nearby/settings, PUT /api/alerts/nearby/location
Home → NearbyCard.tsx ─────────► POST /api/alerts/nearby/now   (stores nothing)
scripts/check_corridors.py ────► services/alerts/check.py ─► matching.py ─► notify.py ─► push.py │ inbox
```

## Matching

`services/alerts/matching.py` measures haversine distance from the stored or one-off point to open reports and out-of-service place features. Stored locations older than `NEARBY_LOCATION_TTL` (24 hours) are ignored and cleared. Radius is a `Literal[100, 250, 500]` in `schemas.py`, so other values fail validation.

## Delivery

`notify.py` writes an inbox row per person per record (the dedupe key) and hands a generic message to `push.py`. Push uses self-hosted VAPID keys through `pywebpush`; without keys the push step is skipped and the inbox still has the alert. Message text is fixed templates with no addresses, names or report text.

## Saved routes

Migration `0003` adds saved routes, push subscriptions and the inbox; `0004` adds nearby settings. The scheduled check re-plans each saved route with the routing engine and alerts on a change. `GET /api/alerts/corridors/{id}/brief` returns clear, caution or blocked from rules.

## Testing strategy

- `tests/test_nearby.py` and `tests/test_alerts.py`: distance matching, opt-in, 24-hour expiry, dedupe, push mocked with no personal text.
- Vitest: nearby card and alert settings across permission states, one location read per press.
