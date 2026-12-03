# Design: accessible routing

## Overview

```
RoutePlanner.tsx ──► POST /api/routing/route ──► services/routing/engine.py (A*)
                                                   ├─ costs.py   per-profile edge cost, unknown penalty
                                                   └─ risk.py    corridor risk when prefer_reliable
DescribeRoute.tsx ─► POST /api/routing/describe ─► services/ai/describe_route.py
                                                   ├─ model: schema-checked intent only
                                                   ├─ places table: name → coordinates
                                                   └─ engine.py: the actual route
VoiceNavigator.tsx ─ speechSynthesis + watchPosition, utils/geoNav.ts for progress maths
```

## Graph

`scripts/osm_extract.py` pulls the pedestrian network from Overpass into `backend/data/manhattan_graph.json`; the seed loads it into `path_edges`. The engine loads columns only and is warmed in a background thread on startup.

## Costs

`base_cost(attrs, profile)` in `costs.py` multiplies length by factors for steps, slope, surface, kerb height and crossings. Wheelchair profiles treat steps without a ramp as impassable. Missing attributes add a penalty that grows when *Avoid segments with missing data* is on. Open reports on a segment block it for the profiles the subcategory affects.

## Risk

`risk.py` scores corridors from hotspots, open reports, confidence and hour of day. The penalty is clamped at zero or above, so cost ≥ length always holds. Hypothesis tests check that bound.

## Route description safeguards

The model returns an intent object (origin, destination, profile). Names are matched in the places table; ties and unknown names are refused. Coordinates never come from the model. The endpoint is rate-limited with `text_ai_limit`, its body is capped, and it makes no writes.

## Testing strategy

- Property tests on costs and risk bounds; engine tests on a 5×5 grid fixture (`tests/conftest.py`).
- Describe-route tests against the fake OpenAI server: schema checks, GPS origin, no writes, offline message.
- Playwright: the wheelchair route avoids the Union Square curb cut; voice guidance starts and stops.
