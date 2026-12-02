import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { IssueStatusBadge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Field, Textarea } from '@/components/common/Field'
import { useAsync } from '@/hooks/useAsync'
import { subLabel, useTaxonomy } from '@/hooks/useTaxonomy'
import { api } from '@/services/api'
import type { StaleFollowUpDraft } from '@/types'
import { announce } from '@/utils/announce'

/**
 * Staff follow-up drafts for stale issues (Task #57).
 * Read-only rules identify issues untouched for 7+ days and draft a polite nudge.
 * Nothing is recorded or sent until a staff member edits (if needed) and approves it.
 */
export function StaleFollowUps({ onApproved }: { onApproved?: () => void }) {
  const headingId = useId()
  const t = useTaxonomy()
  const drafts = useAsync(() => api.staleDrafts(7), [])
  const [dismissed, setDismissed] = useState<Record<string, boolean>>({})
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [sending, setSending] = useState<string | null>(null)
  const [sent, setSent] = useState<Record<string, boolean>>({})
  const [error, setError] = useState<string | null>(null)
  const [polishing, setPolishing] = useState<string | null>(null)

  const visible = (drafts.data ?? []).filter((d) => !dismissed[d.issue.id])
  if (drafts.loading || drafts.error || visible.length === 0) return null

  async function approve(d: StaleFollowUpDraft) {
    const msg = (notes[d.issue.id] ?? d.draft_message).trim()
    if (msg.length < 5) return
    setSending(d.issue.id)
    setError(null)
    try {
      const res = await api.sendIssueNudge(d.issue.id, msg)
      setSent((prev) => ({ ...prev, [d.issue.id]: true }))
      announce(res.notified_assignee ? 'Follow-up recorded and assignee notified.' : 'Follow-up recorded in audit trail.')
      onApproved?.()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSending(null)
    }
  }

  /** Rewrites the note in the box. The staff member still reviews the text and approves it. */
  async function polish(d: StaleFollowUpDraft) {
    const current = (notes[d.issue.id] ?? d.draft_message).trim()
    if (current.length < 5) return
    setPolishing(d.issue.id)
    setError(null)
    try {
      const res = await api.polishIssueNudge(d.issue.id, current)
      setNotes((prev) => ({ ...prev, [d.issue.id]: res.text }))
      announce('Wording polished. Review it before you approve.')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setPolishing(null)
    }
  }

  return (
    <section aria-labelledby={headingId} className="mb-3 border border-hair bg-paper-raised p-2">
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <div>
          <h2 id={headingId} className="meta">
            Stale issue follow-up drafts ({visible.length})
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            Untouched for 7+ days. Rules drafted these nudges — nothing is logged or sent until you approve it.
          </p>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-1 text-sm text-signal">
          {error}
        </p>
      )}
      <ul className="mt-2 flex flex-col gap-2">
        {visible.map((d) => {
          const id = d.issue.id
          const isSent = !!sent[id]
          const value = notes[id] ?? d.draft_message
          return (
            <li key={id} className="border-t border-hair pt-2">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <div className="flex flex-wrap items-center gap-1">
                  <Link to={`/dashboard/issues/${id}`} className="font-medium underline">
                    {subLabel(t, d.issue.report.category, d.issue.report.subcategory)}
                  </Link>
                  <IssueStatusBadge status={d.issue.status} />
                  <span className="tabular font-mono text-xs text-muted">{d.age_days}d untouched</span>
                </div>
                <span className="text-xs text-muted">{d.recommended_action}</span>
              </div>
              <p className="mt-0.5 text-xs text-muted">{d.reason}</p>
              {isSent ? (
                <p className="mt-1 text-sm text-ok" role="status">
                  Approved and logged to the audit trail.
                </p>
              ) : (
                <div className="mt-1 flex flex-col gap-1">
                  <Field label="Draft follow-up message (review before sending)">
                    <Textarea
                      rows={2}
                      maxLength={1000}
                      value={value}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [id]: e.target.value }))}
                    />
                  </Field>
                  <div className="flex flex-wrap gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      busy={polishing === id}
                      disabled={value.trim().length < 5}
                      onClick={() => polish(d)}
                    >
                      Polish wording (AI)
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      busy={sending === id}
                      disabled={value.trim().length < 5}
                      onClick={() => approve(d)}
                    >
                      Approve &amp; send nudge
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setDismissed((prev) => ({ ...prev, [id]: true }))}
                    >
                      Dismiss
                    </Button>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
