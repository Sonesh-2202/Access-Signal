import type { RouteOption, RouteSegment } from '@/types'

const EARTH_R_M = 6_371_000
const rad = (deg: number) => (deg * Math.PI) / 180

/** Great-circle distance in metres between two [lat, lng] points. */
export function haversineMeters(a: [number, number], b: [number, number]): number {
  const dLat = rad(b[0] - a[0])
  const dLng = rad(b[1] - a[1])
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_R_M * Math.asin(Math.min(1, Math.sqrt(s)))
}

/** Shortest distance in metres from [lat, lng] to segment [lng1, lat1] -> [lng2, lat2]. */
export function pointToSegmentMeters(pt: [number, number], aLngLat: [number, number], bLngLat: [number, number]): number {
  const cosLat = Math.cos(rad(pt[0]))
  const toXY = ([lng, lat]: [number, number]): [number, number] => [lng * 111_320 * cosLat, lat * 110_540]
  const [px, py] = toXY([pt[1], pt[0]])
  const [ax, ay] = toXY(aLngLat)
  const [bx, by] = toXY(bLngLat)
  const dx = bx - ax
  const dy = by - ay
  const lenSq = dx * dx + dy * dy
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

export function distanceToPolylineMeters(pt: [number, number], coordsLngLat: [number, number][]): number {
  if (coordsLngLat.length === 0) return Infinity
  if (coordsLngLat.length === 1) return haversineMeters(pt, [coordsLngLat[0][1], coordsLngLat[0][0]])
  let best = Infinity
  for (let i = 0; i < coordsLngLat.length - 1; i++) {
    const d = pointToSegmentMeters(pt, coordsLngLat[i], coordsLngLat[i + 1])
    if (d < best) best = d
  }
  return best
}

export const ARRIVE_STEP_M = 18
export const APPROACH_STEP_M = 35
export const OFF_ROUTE_M = 45

export interface NavProgress {
  distanceToTurnM: number
  remainingM: number
  reachedEnd: boolean
  shouldAdvance: boolean
  shouldAnnounceApproach: boolean
  offRoute: boolean
}

export function evaluateNavProgress(
  pt: [number, number],
  route: RouteOption,
  currentStep: number,
  approachAnnouncedForStep: number,
): NavProgress {
  const segs = route.segments
  const seg = segs[currentStep]
  if (!seg || seg.coords.length === 0) {
    return {
      distanceToTurnM: 0,
      remainingM: 0,
      reachedEnd: true,
      shouldAdvance: false,
      shouldAnnounceApproach: false,
      offRoute: false,
    }
  }
  const endLngLat = seg.coords[seg.coords.length - 1]
  const distToEnd = haversineMeters(pt, [endLngLat[1], endLngLat[0]])
  const laterM = segs.slice(currentStep + 1).reduce((sum, s) => sum + s.length_m, 0)
  const remainingM = Math.round(distToEnd + laterM)
  const allCoords = route.geometry.coordinates as [number, number][]
  const offRoute = allCoords.length > 0 && distanceToPolylineMeters(pt, allCoords) > OFF_ROUTE_M
  const isLast = currentStep >= segs.length - 1
  const shouldAdvance = !isLast && distToEnd <= ARRIVE_STEP_M
  const reachedEnd = isLast && distToEnd <= ARRIVE_STEP_M
  const shouldAnnounceApproach =
    !isLast &&
    !shouldAdvance &&
    distToEnd <= APPROACH_STEP_M &&
    approachAnnouncedForStep !== currentStep

  return {
    distanceToTurnM: Math.round(distToEnd),
    remainingM,
    reachedEnd,
    shouldAdvance,
    shouldAnnounceApproach,
    offRoute,
  }
}

/** Produces [lat, lng, segmentIndex] waypoints for desktop walk simulation. */
export function buildSimulationTrack(segments: RouteSegment[]): { pos: [number, number]; step: number }[] {
  const track: { pos: [number, number]; step: number }[] = []
  segments.forEach((seg, stepIdx) => {
    const pts = seg.coords
    if (pts.length === 0) return
    for (let i = 0; i < pts.length; i++) {
      const [lng, lat] = pts[i]
      // Avoid duplicate consecutive coordinates between segments
      const prev = track[track.length - 1]
      if (!prev || prev.pos[0] !== lat || prev.pos[1] !== lng || prev.step !== stepIdx) {
        track.push({ pos: [lat, lng], step: stepIdx })
      }
    }
  })
  return track
}
