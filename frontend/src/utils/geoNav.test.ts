import { describe, expect, it } from 'vitest'
import type { RouteOption } from '@/types'
import { buildSimulationTrack, distanceToPolylineMeters, evaluateNavProgress, haversineMeters } from './geoNav'
import { formatOverviewSpeech, formatStepSpeech, naturalUnits } from './speech'

const ROUTE: RouteOption = {
  label: 'Recommended',
  distance_m: 220,
  duration_min: 3.1,
  cost: 220,
  accessibility_score: 0.95,
  unknown_share: 0,
  barriers_avoided: 1,
  barriers_on_route: 0,
  explanation: [],
  geometry: {
    type: 'LineString',
    coordinates: [
      [-73.99, 40.735],
      [-73.989, 40.735],
      [-73.989, 40.736],
    ],
  },
  segments: [
    {
      name: 'E 14th St',
      length_m: 85,
      instruction: 'Start on E 14th St and continue 90 m',
      surface: 'asphalt',
      incline: 0.01,
      kerb: 'flush',
      has_steps: false,
      unknown_attributes: [],
      barriers: [],
      coords: [
        [-73.99, 40.735],
        [-73.989, 40.735],
      ],
    },
    {
      name: 'Broadway',
      length_m: 135,
      instruction: 'Turn left onto Broadway and continue 140 m',
      surface: 'paved',
      incline: 0.06,
      kerb: 'flush',
      has_steps: false,
      unknown_attributes: [],
      barriers: [{ report_id: 'r1', label: 'Blocked ramp', severity: 0.8, confidence: 0.9 }],
      coords: [
        [-73.989, 40.735],
        [-73.989, 40.736],
      ],
    },
  ],
}

describe('geoNav and speech formatting', () => {
  it('computes haversine and polyline distance accurately', () => {
    const d = haversineMeters([40.735, -73.99], [40.735, -73.989])
    expect(d).toBeGreaterThan(70)
    expect(d).toBeLessThan(100)
    expect(distanceToPolylineMeters([40.735, -73.9895], ROUTE.geometry.coordinates as [number, number][])).toBeLessThan(2)
    expect(distanceToPolylineMeters([40.74, -73.9895], ROUTE.geometry.coordinates as [number, number][])).toBeGreaterThan(400)
  })

  it('triggers approach announcement, step advance, off-route, and arrival', () => {
    // ~25 m before turn at [-73.989, 40.735]
    const approach = evaluateNavProgress([40.735, -73.9893], ROUTE, 0, -1)
    expect(approach.shouldAnnounceApproach).toBe(true)
    expect(approach.shouldAdvance).toBe(false)
    expect(approach.offRoute).toBe(false)

    // At turn endpoint
    const turn = evaluateNavProgress([40.735, -73.989], ROUTE, 0, 0)
    expect(turn.shouldAdvance).toBe(true)

    // Off route
    const off = evaluateNavProgress([40.738, -73.985], ROUTE, 0, -1)
    expect(off.offRoute).toBe(true)

    // Arrival at final endpoint
    const end = evaluateNavProgress([40.736, -73.989], ROUTE, 1, -1)
    expect(end.reachedEnd).toBe(true)
  })

  it('builds a deduplicated simulation track and natural speech strings', () => {
    const track = buildSimulationTrack(ROUTE.segments)
    expect(track.length).toBe(4)
    expect(naturalUnits('Continue 120 m then 1.5 km')).toBe('Continue 120 metres then 1.5 kilometres')
    expect(formatOverviewSpeech(ROUTE, 'wheelchair')).toContain('Avoids 1 reported barrier')
    const stepText = formatStepSpeech(ROUTE.segments[1], 1, 2)
    expect(stepText).toContain('Step 2 of 2')
    expect(stepText).toContain('Slope about 6 percent')
    expect(stepText).toContain('Caution ahead: Blocked ramp')
  })
})
