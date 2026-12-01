import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/services/api'
import { axeViolations } from '@/test/a11y'
import type { StaleFollowUpDraft } from '@/types'
import { StaleFollowUps } from './StaleFollowUps'

vi.mock('@/services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/api')>()
  return {
    ...actual,
    api: {
      ...actual.api,
      staleDrafts: vi.fn(),
      sendIssueNudge: vi.fn(),
      taxonomy: vi.fn().mockResolvedValue({
        categories: [{ key: 'curb_ramp', label: 'Curb ramp', subcategories: [{ key: 'blocked_ramp', label: 'Blocked ramp', severity: 0.8, blocks_wheelchair: true }] }],
        features: [],
        issue_statuses: ['reported'],
        service_area: { min_lat: 40.7, max_lat: 40.8, min_lng: -74.02, max_lng: -73.96 },
      }),
    },
  }
})

const DRAFT: StaleFollowUpDraft = {
  issue: {
    id: 'iss-1',
    status: 'assigned',
    priority: 'high',
    assigned_to: 'u2',
    assignee_name: 'Marcus Oyelaran',
    resolution_notes: null,
    created_at: '2026-11-01T00:00:00Z',
    updated_at: '2026-11-01T00:00:00Z',
    resolved_at: null,
    report: {
      id: 'rep-1',
      lat: 40.75,
      lng: -73.98,
      address: 'Herald Square',
      category: 'curb_ramp',
      subcategory: 'blocked_ramp',
      status: 'open',
      severity_score: 0.8,
      confidence_score: 0.7,
      description: 'Blocked ramp',
      reported_at: '2026-11-01T00:00:00Z',
      place_id: null,
      evidence_count: 1,
      issue_status: 'assigned',
    },
  },
  age_days: 12,
  reason: 'Assigned to Marcus Oyelaran 12 days ago with no progress update.',
  recommended_action: 'Check work schedule with the assignee.',
  draft_message: 'Status check for Marcus Oyelaran: Blocked ramp at Herald Square was assigned 12 days ago.',
  source: 'rules',
}

beforeEach(() => {
  vi.mocked(api.staleDrafts).mockReset().mockResolvedValue([DRAFT])
  vi.mocked(api.sendIssueNudge).mockReset().mockResolvedValue({ issue_id: 'iss-1', recorded_at: '2026-12-01T12:00:00Z', notified_assignee: true })
})

describe('StaleFollowUps', () => {
  it('shows drafts for review and only sends when approved', async () => {
    const user = userEvent.setup()
    const onApproved = vi.fn()
    const { container } = render(
      <MemoryRouter>
        <StaleFollowUps onApproved={onApproved} />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/Stale issue follow-up drafts \(1\)/)).toBeInTheDocument()
    expect(api.sendIssueNudge).not.toHaveBeenCalled()
    expect(await axeViolations(container)).toEqual([])

    const box = screen.getByLabelText(/Draft follow-up message/i)
    await user.clear(box)
    await user.type(box, 'Edited follow-up note for crew')
    await user.click(screen.getByRole('button', { name: /Approve & send nudge/i }))

    expect(api.sendIssueNudge).toHaveBeenCalledWith('iss-1', 'Edited follow-up note for crew')
    expect(await screen.findByText(/Approved and logged to the audit trail/)).toBeInTheDocument()
    expect(onApproved).toHaveBeenCalled()
  })
})
