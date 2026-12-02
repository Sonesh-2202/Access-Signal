import { useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/common/Button'
import { Field, Textarea } from '@/components/common/Field'
import { ErrorNote } from '@/components/layout/Layout'
import { api } from '@/services/api'
import { useAuth } from '@/stores/auth'
import type { AssistantReply } from '@/types'
import { announce } from '@/utils/announce'
import { aiSourceShort } from '@/utils/aiSource'

const TOOL_LABEL: Record<string, string> = {
  list_corridors: 'Looked up your saved routes',
  find_places: 'Searched the places list',
  plan_route: 'Checked a route with the router',
  corridor_brief: 'Checked a saved route now',
}

/**
 * Planning assistant. Answers questions about places, routes and saved routes by running read-only checks,
 * and shows each check it ran. It changes nothing.
 */
export function AssistantPanel() {
  const user = useAuth((s) => s.user)
  const headingId = useId()
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const [reply, setReply] = useState<AssistantReply | null>(null)

  async function ask(e: FormEvent) {
    e.preventDefault()
    const q = question.trim()
    if (q.length < 3) return
    setBusy(true)
    setError(null)
    setReply(null)
    try {
      const r = await api.askAssistant(q)
      setReply(r)
      announce('The assistant answered.')
    } catch (err) {
      setError(err as Error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby={headingId} className="border-t border-hair pt-2">
      <h2 id={headingId} className="meta">
        Ask the assistant
      </h2>
      <p className="mt-0.5 text-xs text-muted">
        Ask about places, walking routes or your saved routes. The assistant runs read-only checks, lists them, and
        changes nothing. A cloud AI model writes the answer.
      </p>
      {!user ? (
        <p className="mt-1 text-sm">
          <Link to="/login" className="underline">
            Sign in
          </Link>{' '}
          to ask the assistant.
        </p>
      ) : (
        <form onSubmit={ask} className="mt-1 flex flex-col gap-1">
          <Field label="Your question">
            <Textarea
              rows={2}
              maxLength={500}
              placeholder="e.g. Is my home to work walk clear right now?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </Field>
          <div>
            <Button type="submit" variant="ghost" size="sm" busy={busy} disabled={question.trim().length < 3}>
              Ask
            </Button>
          </div>
        </form>
      )}
      {error && <ErrorNote error={error} />}
      {reply && (
        <div className="mt-2 flex flex-col gap-1 border border-hair bg-paper-raised p-2">
          <p className="meta">{reply.source ? `Written by ${aiSourceShort(reply.source)}` : 'Written without a model'}</p>
          <p className="text-sm">{reply.answer}</p>
          {reply.steps.length > 0 ? (
            <div>
              <p className="meta">Checks run</p>
              <ol className="list-decimal pl-3 text-sm">
                {reply.steps.map((s, i) => (
                  <li key={`${s.tool}-${i}`}>
                    {TOOL_LABEL[s.tool] ?? s.tool}: {s.summary}
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <p className="text-xs text-muted">No checks were needed for this answer.</p>
          )}
        </div>
      )}
    </section>
  )
}
