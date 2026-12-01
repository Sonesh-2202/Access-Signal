import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axeViolations } from '@/test/a11y'
import type { RouteOption } from '@/types'
import { VoiceNavigator } from './VoiceNavigator'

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
      incline: 0.02,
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

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('VoiceNavigator', () => {
  it('starts guidance, steps through turns, announces cautions, and passes axe', async () => {
    const user = userEvent.setup()
    const onStepChange = vi.fn()
    const onUserMove = vi.fn()
    let step = 0
    const { container, rerender } = render(
      <VoiceNavigator
        route={ROUTE}
        profile="wheelchair"
        activeStep={step}
        onStepChange={(s) => {
          step = s
          onStepChange(s)
        }}
        onUserMove={onUserMove}
      />,
    )

    expect(await axeViolations(container)).toEqual([])

    await user.click(screen.getByRole('button', { name: /Start voice guidance/i }))
    expect(screen.getByText('Start on E 14th St and continue 90 m')).toBeInTheDocument()
    expect(await axeViolations(container)).toEqual([])

    await user.click(screen.getByRole('button', { name: /^Next$/i }))
    expect(onStepChange).toHaveBeenCalledWith(1)
    rerender(
      <VoiceNavigator
        route={ROUTE}
        profile="wheelchair"
        activeStep={1}
        onStepChange={onStepChange}
        onUserMove={onUserMove}
      />,
    )
    expect(screen.getByText(/Caution: Blocked ramp/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Stop guidance/i }))
    expect(screen.getByRole('button', { name: /Start voice guidance/i })).toBeInTheDocument()
  })
})
