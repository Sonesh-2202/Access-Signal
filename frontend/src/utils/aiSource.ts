import type { AISource, AIStatus } from '@/types'

const NAMES: Record<AISource, string> = {
  gemini: 'Gemini',
  groq: 'Groq',
  nebius: 'Nebius',
  heuristic: 'keyword rules',
}

export const isModelSource = (s: AISource | undefined) => !!s && s !== 'heuristic'

/** Badge text for a classification: which tier produced it. */
export function aiSourceLabel(source: AISource | undefined): string {
  if (!source || source === 'heuristic') return 'Keyword rules, AI offline'
  return `Cloud AI (${NAMES[source]})`
}

/** Short form for tables and notes: "Cloud AI (Nebius)", "Keyword classifier". */
export function aiSourceShort(source: AISource | undefined): string {
  if (!source || source === 'heuristic') return 'Keyword classifier'
  return `Cloud AI (${NAMES[source]})`
}

/** Shown with a planned route: the router computes the path, the AI only reads the request and explains it. */
export const routeSourceNote =
  'Route calculated by AccessSignal’s router from OpenStreetMap paths and open reports. The AI only reads your request and explains the result.'

/** Plain-language note on where report text goes when a suggestion is requested. */
export function aiPrivacyNote(status: AIStatus | undefined): string {
  const p = status?.available ? status.provider : 'heuristic'
  if (p === 'gemini' || p === 'groq' || p === 'nebius') {
    return `Your text goes to ${NAMES[p]} for the suggestion. Don’t include personal details.`
  }
  return 'No cloud AI model is connected right now, so keyword rules suggest a category from your text. Nothing leaves AccessSignal’s server.'
}
