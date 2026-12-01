import type { Profile, RouteOption, RouteSegment } from '@/types'
import { PROFILE_LABEL } from './format'

export interface SpeechRecognitionLike {
  continuous: boolean
  interimResults: boolean
  lang: string
  start: () => void
  stop: () => void
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null
  onerror: ((e: { error?: string }) => void) | null
  onend: (() => void) | null
}

export function hasSpeechRecognition(): boolean {
  if (typeof window === 'undefined') return false
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }
  return !!(w.SpeechRecognition ?? w.webkitSpeechRecognition)
}

export function createSpeechRecognition(): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike
    webkitSpeechRecognition?: new () => SpeechRecognitionLike
  }
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition
  return Ctor ? new Ctor() : null
}

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel()
}

export function speak(
  text: string,
  opts: { rate?: number; interrupt?: boolean; onEnd?: () => void } = {},
): boolean {
  if (!canSpeak() || !text.trim()) return false
  if (opts.interrupt !== false) window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'en-US'
  u.rate = opts.rate ?? 1
  if (opts.onEnd) u.onend = opts.onEnd
  window.speechSynthesis.speak(u)
  return true
}

/** Expands "120 m" into "120 metres" so screen-readers and TTS voices sound natural. */
export function naturalUnits(text: string): string {
  return text.replace(/(\d+(?:\.\d+)?)\s*m\b/g, '$1 metres').replace(/(\d+(?:\.\d+)?)\s*km\b/g, '$1 kilometres')
}

export function formatOverviewSpeech(route: RouteOption, profile: Profile): string {
  const dist = route.distance_m >= 1000 ? `${(route.distance_m / 1000).toFixed(1)} kilometres` : `${Math.round(route.distance_m)} metres`
  const mins = Math.max(1, Math.round(route.duration_min))
  const parts = [
    `Starting ${PROFILE_LABEL[profile].toLowerCase()} voice guidance.`,
    `${dist}, about ${mins} minute${mins === 1 ? '' : 's'}.`,
  ]
  if (route.barriers_avoided > 0) {
    parts.push(`Avoids ${route.barriers_avoided} reported barrier${route.barriers_avoided === 1 ? '' : 's'}.`)
  }
  if (route.barriers_on_route > 0) {
    parts.push(`Caution: ${route.barriers_on_route} reported issue${route.barriers_on_route === 1 ? '' : 's'} on this route.`)
  }
  if (route.segments[0]) {
    parts.push(`First: ${naturalUnits(route.segments[0].instruction)}.`)
  }
  return parts.join(' ')
}

export function formatStepSpeech(seg: RouteSegment, index: number, total: number): string {
  const parts = [`Step ${index + 1} of ${total}. ${naturalUnits(seg.instruction)}.`]
  if (seg.has_steps) parts.push('Caution: stairs on this section.')
  if (seg.incline != null && seg.incline >= 0.05) parts.push(`Slope about ${Math.round(seg.incline * 100)} percent.`)
  if (seg.kerb === 'raised') parts.push('Raised kerb reported.')
  if (seg.barriers.length > 0) {
    const names = seg.barriers.map((b) => b.label).join(', ')
    parts.push(`Caution ahead: ${names}.`)
  }
  return parts.join(' ')
}
