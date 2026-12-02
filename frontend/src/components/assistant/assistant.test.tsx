import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ReportAssistant } from '@/components/reports/ReportAssistant'
import { DescribeRoute } from '@/components/routing/DescribeRoute'
import { api } from '@/services/api'
import { useAuth } from '@/stores/auth'
import { axeViolations } from '@/test/a11y'
import type { AssistantReply, DescribeReply, ReportAssistReply, RoutePlanResult } from '@/types'
import { AssistantPanel } from './AssistantPanel'

vi.mock('@/services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/api')>()
  return {
    ...actual,
    api: {
      ...actual.api,
      askAssistant: vi.fn(),
      reportAssist: vi.fn(),
      describeRoute: vi.fn(),
    },
  }
})

const askAssistant = vi.mocked(api.askAssistant)
const reportAssist = vi.mocked(api.reportAssist)
const describeRoute = vi.mocked(api.describeRoute)
const USER = { id: 'u1', email: 'a@example.org', display_name: 'Alex', role: 'user' as const, created_at: '2026-01-01T00:00:00Z' }

const ANSWER: AssistantReply = {
  answer: 'The walk is about 440 metres from Grand Central to Union Square.',
  steps: [{ tool: 'find_places', summary: '2 place(s) match "Grand Central"' }],
  source: 'nebius',
  model: 'test-model',
}

const CHOICE_REPLY: DescribeReply = {
  answer: 'More than one place matches "Grid West Corner". Choose the one you mean.',
  source: 'nebius',
  model: 'test-model',
  route: {
    status: 'needs_choice',
    intent: { profile: 'wheelchair', start: 'Grid West Corner', end: 'Grid East Corner', avoid_features: [], max_detour_pct: null, max_incline: null },
    start: null,
    end: null,
    route: null,
    choice_side: 'start',
    choices: [
      { id: 'a', name: 'Grid West Corner', lat: 40.735, lng: -73.993 },
      { id: 'b', name: 'Grid West Corner', lat: 40.7351, lng: -73.993 },
    ],
    notes: [],
    unsupported: [],
    message: 'More than one place matches "Grid West Corner". Choose the one you mean.',
  } as RoutePlanResult,
}

const PLANNED_REPLY: DescribeReply = { ...CHOICE_REPLY, answer: 'The walk is short.', route: { ...CHOICE_REPLY.route, status: 'planned', choices: [], choice_side: null } as RoutePlanResult }

beforeEach(() => {
  askAssistant.mockReset()
  reportAssist.mockReset()
  describeRoute.mockReset()
  useAuth.setState({ user: USER, accessToken: 't' })
})

describe('planning assistant', () => {
  it('shows the answer and each check it ran', async () => {
    askAssistant.mockResolvedValue(ANSWER)
    const user = userEvent.setup()
    render(<MemoryRouter><AssistantPanel /></MemoryRouter>)
    await user.type(screen.getByLabelText('Your question'), 'How far is Grand Central from Union Square?')
    await user.click(screen.getByRole('button', { name: 'Ask' }))
    expect(await screen.findByText(ANSWER.answer)).toBeInTheDocument()
    expect(screen.getByText('Checks run')).toBeInTheDocument()
    expect(screen.getByText(/Searched the places list/)).toBeInTheDocument()
    expect(askAssistant).toHaveBeenCalledWith('How far is Grand Central from Union Square?')
  })

  it('asks people to sign in before using it', () => {
    useAuth.setState({ user: null, accessToken: null })
    render(<MemoryRouter><AssistantPanel /></MemoryRouter>)
    expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Your question')).toBeNull()
  })

  it('has no axe violations', async () => {
    const { container } = render(<MemoryRouter><AssistantPanel /></MemoryRouter>)
    expect(await axeViolations(container)).toEqual([])
  })
})

describe('report intake assistant', () => {
  it('fills the description only when the reporter accepts the draft', async () => {
    const reply: ReportAssistReply = {
      reply: 'Please review this draft before filing.',
      draft: 'The curb ramp on the north side is blocked by a parked delivery truck.',
      source: 'nebius',
      model: 'test-model',
    }
    reportAssist.mockResolvedValue(reply)
    const onUseDraft = vi.fn()
    const user = userEvent.setup()
    render(<ReportAssistant onUseDraft={onUseDraft} />)
    await user.type(screen.getByLabelText('Your answer to the assistant'), 'curb ramp, truck parked across it')
    await user.click(screen.getByRole('button', { name: 'Send to assistant' }))
    expect(await screen.findByText(reply.draft!)).toBeInTheDocument()
    expect(onUseDraft).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Use this description' }))
    expect(onUseDraft).toHaveBeenCalledWith(reply.draft)
  })
})

describe('route candidate picker', () => {
  it('asks again with the chosen place id pinned', async () => {
    describeRoute.mockResolvedValueOnce(CHOICE_REPLY).mockResolvedValueOnce(PLANNED_REPLY)
    const user = userEvent.setup()
    render(<MemoryRouter><DescribeRoute onShow={vi.fn()} /></MemoryRouter>)
    const text = 'Step-free from Grid West Corner to Grid East Corner'
    await user.type(screen.getByLabelText('Your request'), text)
    await user.click(screen.getByRole('button', { name: 'Plan from my words' }))
    await user.click(await screen.findByRole('button', { name: /Use Grid West Corner \(40\.7350, -73\.9930\) as the start/ }))
    expect(describeRoute).toHaveBeenLastCalledWith(text, expect.objectContaining({ start_place_id: 'a' }))
  })
})
