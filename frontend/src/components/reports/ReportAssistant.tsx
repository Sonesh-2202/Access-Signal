import { useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/common/Button'
import { Field, Textarea } from '@/components/common/Field'
import { ErrorNote } from '@/components/layout/Layout'
import { api } from '@/services/api'
import { useAuth } from '@/stores/auth'
import type { ReportAssistTurn } from '@/types'
import { announce } from '@/utils/announce'

/**
 * Report intake assistant. It asks a question at a time, then offers a draft description. Accepting the draft
 * only fills the description box. The reporter still reviews it and files with the form.
 */
export function ReportAssistant({ onUseDraft }: { onUseDraft: (text: string) => void }) {
  const user = useAuth((s) => s.user)
  const headingId = useId()
  const [turns, setTurns] = useState<ReportAssistTurn[]>([])
  const [answer, setAnswer] = useState('')
  const [draft, setDraft] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  async function send(e: FormEvent) {
    e.preventDefault()
    const text = answer.trim()
    if (!text) return
    const next: ReportAssistTurn[] = [...turns, { role: 'user', content: text }]
    setBusy(true)
    setError(null)
    setDraft(null)
    try {
      const r = await api.reportAssist(next)
      setTurns([...next, { role: 'assistant', content: r.reply }])
      setDraft(r.draft)
      setAnswer('')
      announce(r.draft ? 'A draft description is ready to review.' : 'The assistant replied.')
    } catch (err) {
      setError(err as Error)
    } finally {
      setBusy(false)
    }
  }

  function useDraft() {
    if (!draft) return
    onUseDraft(draft)
    announce('Draft copied into the description. Review it before you file.')
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-1 border border-hair bg-paper-raised p-2">
      <h2 id={headingId} className="meta">
        Help me describe it
      </h2>
      <p className="text-xs text-muted">
        Answer a few questions and an assistant drafts the description for you to review. Nothing is filed from here.
      </p>
      {!user ? (
        <p className="text-sm">
          <Link to="/login" className="underline">
            Sign in
          </Link>{' '}
          to use the assistant.
        </p>
      ) : (
        <>
          {turns.length > 0 && (
            <ol aria-label="Conversation with the assistant" className="flex flex-col gap-1 text-sm">
              {turns.map((t, i) => (
                <li key={i}>
                  <span className="meta">{t.role === 'user' ? 'You' : 'Assistant'}: </span>
                  {t.content}
                </li>
              ))}
            </ol>
          )}
          {draft && (
            <div className="flex flex-col gap-1 border-l-2 border-ok p-1">
              <p className="meta">Draft</p>
              <p className="text-sm">{draft}</p>
              <div>
                <Button type="button" variant="secondary" size="sm" onClick={useDraft}>
                  Use this description
                </Button>
              </div>
            </div>
          )}
          <form onSubmit={send} className="flex flex-col gap-1">
            <Field label="Your answer to the assistant">
              <Textarea
                rows={2}
                maxLength={600}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="e.g. The curb ramp on the north side, a delivery truck is parked across it."
              />
            </Field>
            <div>
              <Button type="submit" variant="ghost" size="sm" busy={busy} disabled={!answer.trim()}>
                Send to assistant
              </Button>
            </div>
          </form>
        </>
      )}
      {error && <ErrorNote error={error} />}
    </section>
  )
}
