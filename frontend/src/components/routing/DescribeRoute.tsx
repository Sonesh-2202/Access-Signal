import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/common/Button'
import { Checkbox, Field, Textarea } from '@/components/common/Field'
import { Icon } from '@/components/common/Icon'
import { api } from '@/services/api'
import { useAuth } from '@/stores/auth'
import type { DescribeReply, RoutePlanResult } from '@/types'
import { announce } from '@/utils/announce'
import { aiSourceShort, routeSourceNote } from '@/utils/aiSource'
import { currentPosition } from '@/utils/geolocation'
import { canSpeak, createSpeechRecognition, hasSpeechRecognition, speak, stopSpeaking, type SpeechRecognitionLike } from '@/utils/speech'

/**
 * Describe or speak a route in plain words. A cloud model reads the request into a route with place names,
 * the existing router plans it, and the model explains it. Nothing is drawn until the person asks.
 */
export function DescribeRoute({
  onShow,
  onStartGuidance,
}: {
  onShow: (plan: RoutePlanResult) => void
  onStartGuidance?: (plan: RoutePlanResult) => void
}) {
  const user = useAuth((s) => s.user)
  const headingId = useId()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [useGps, setUseGps] = useState(false)
  const [speakReply, setSpeakReply] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reply, setReply] = useState<DescribeReply | null>(null)
  const recRef = useRef<SpeechRecognitionLike | null>(null)
  const wantListenRef = useRef(false)
  const transcriptRef = useRef('')
  /** Place ids the person picked from a candidate list. Sent with the next request, cleared by a new request. */
  const pinnedRef = useRef<{ start_place_id?: string; end_place_id?: string }>({})
  const lastQuestionRef = useRef('')

  const canMic = hasSpeechRecognition()

  useEffect(() => () => {
    wantListenRef.current = false
    recRef.current?.stop()
    stopSpeaking()
  }, [])

  async function submitText(raw: string) {
    const q = raw.trim()
    if (q.length < 3) return
    lastQuestionRef.current = q
    setBusy(true)
    setError(null)
    setReply(null)
    try {
      let origin: [number, number] | undefined
      if (useGps) {
        try {
          const pos = await currentPosition()
          origin = [pos.lat, pos.lng]
        } catch {
          setError('Could not read your GPS location. Name a starting place or uncheck Use my location.')
          setBusy(false)
          return
        }
      }
      const r = await api.describeRoute(q, { ...(origin ? { origin } : {}), ...pinnedRef.current })
      setReply(r)
      const spoken = r.route.status === 'planned' ? r.answer : r.route.message
      announce(r.route.status === 'planned' ? 'Route planned from your words' : r.route.message)
      if (speakReply && canSpeak()) speak(spoken)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function describe(e: FormEvent) {
    e.preventDefault()
    pinnedRef.current = {}
    void submitText(text)
  }

  /** The person picked one of the places a name could mean. Asks again with that place pinned. */
  function chooseCandidate(side: 'start' | 'end', id: string) {
    pinnedRef.current = { ...pinnedRef.current, [side === 'start' ? 'start_place_id' : 'end_place_id']: id }
    void submitText(lastQuestionRef.current)
  }

  /** Ends a voice session: sends the words heard so far as a route request. */
  function finishListening() {
    wantListenRef.current = false
    recRef.current = null
    setListening(false)
    pinnedRef.current = {}
    const q = transcriptRef.current.trim()
    transcriptRef.current = ''
    if (q.length >= 3) void submitText(q)
  }

  function startListening(): boolean {
    const r = createSpeechRecognition()
    if (!r) return false
    // Keep listening through pauses. The browser still ends sessions on its own, so onend
    // restarts the session until the user presses Stop.
    r.continuous = true
    r.interimResults = true
    r.lang = 'en-US'
    r.onresult = (e) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]
        if (res.isFinal) transcriptRef.current += res[0].transcript + ' '
        else interim += res[0].transcript
      }
      const combined = (transcriptRef.current + interim).trim()
      if (combined) setText(combined)
    }
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture') {
        wantListenRef.current = false
        setError('Microphone access is blocked or unavailable. Allow the microphone in your browser, or type the trip.')
      }
    }
    r.onend = () => {
      if (!wantListenRef.current) {
        finishListening()
        return
      }
      try {
        r.start()
      } catch {
        finishListening()
      }
    }
    recRef.current = r
    try {
      r.start()
      return true
    } catch {
      recRef.current = null
      return false
    }
  }

  function toggleSpeakTrip() {
    if (wantListenRef.current) {
      // onend runs finishListening, which sends the transcript and clears the button.
      wantListenRef.current = false
      if (recRef.current) recRef.current.stop()
      else finishListening()
      return
    }
    transcriptRef.current = ''
    wantListenRef.current = true
    if (!startListening()) {
      wantListenRef.current = false
      return
    }
    setListening(true)
    announce('Listening for your route request')
  }

  return (
    <section aria-labelledby={headingId} className="border-t border-hair pt-2">
      <h2 id={headingId} className="meta">
        Describe your route
      </h2>
      <p className="mt-0.5 text-xs text-muted">
        Say or type the trip in your own words. A cloud AI model reads the request and explains the route. The router plans it. Only
        places on the places list (or your GPS location) can be used as start and destination.
      </p>
      {!user ? (
        <p className="mt-1 text-sm">
          <Link to="/login" className="underline">
            Sign in
          </Link>{' '}
          to describe a route. The form above works without an account.
        </p>
      ) : (
        <form onSubmit={describe} className="mt-1 flex flex-col gap-1">
          <Field label="Your request">
            <Textarea
              rows={2}
              maxLength={1000}
              placeholder="e.g. Step-free from Union Square to Grand Central"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Checkbox
              label="Use my location as start"
              checked={useGps}
              onChange={(e) => setUseGps(e.target.checked)}
            />
            {canSpeak() && (
              <Checkbox
                label="Speak AI reply aloud"
                checked={speakReply}
                onChange={(e) => setSpeakReply(e.target.checked)}
              />
            )}
          </div>
          <div className="flex flex-wrap gap-1">
            <Button type="submit" variant="ghost" size="sm" busy={busy} disabled={!text.trim()}>
              Plan from my words
            </Button>
            {canMic && (
              <Button
                type="button"
                variant={listening ? 'primary' : 'ghost'}
                size="sm"
                aria-pressed={listening}
                onClick={toggleSpeakTrip}
                icon={<Icon name={listening ? 'stop' : 'mic'} size={16} />}
              >
                {listening ? 'Stop listening' : 'Speak trip'}
              </Button>
            )}
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-1 text-sm text-signal">
          {error}
        </p>
      )}
      {reply && <Reply reply={reply} onShow={onShow} onStartGuidance={onStartGuidance} onChoose={chooseCandidate} />}
    </section>
  )
}

function Reply({
  reply,
  onShow,
  onStartGuidance,
  onChoose,
}: {
  reply: DescribeReply
  onShow: (plan: RoutePlanResult) => void
  onStartGuidance?: (plan: RoutePlanResult) => void
  onChoose: (side: 'start' | 'end', id: string) => void
}) {
  const { route } = reply
  if (route.status === 'needs_choice' && route.choice_side) {
    const side = route.choice_side
    return (
      <div className="mt-1 flex flex-col gap-1">
        <p className="text-sm">{route.message}</p>
        <ul className="flex flex-col items-start gap-1">
          {route.choices.map((c) => (
            <li key={c.id}>
              <Button type="button" variant="ghost" size="sm" onClick={() => onChoose(side, c.id)}>
                Use {c.name} ({c.lat.toFixed(4)}, {c.lng.toFixed(4)}) as the {side === 'start' ? 'start' : 'destination'}
              </Button>
            </li>
          ))}
        </ul>
      </div>
    )
  }
  if (route.status !== 'planned' || !route.start || !route.end) {
    return <p className="mt-1 text-sm">{route.message}</p>
  }
  return (
    <div className="mt-2 flex flex-col gap-1 border border-hair bg-paper-raised p-2">
      <p className="meta">
        {reply.source ? `Explained by ${aiSourceShort(reply.source)}` : 'Route summary from the router (no model wrote an explanation)'}
      </p>
      <p className="text-sm">{reply.answer}</p>
      {route.notes.length > 0 && (
        <ul className="list-disc pl-4 text-sm">
          {route.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
      {route.unsupported.length > 0 && (
        <p className="text-sm">Not enforced for this profile: {route.unsupported.map((f) => f.replace(/_/g, ' ')).join(', ')}.</p>
      )}
      <p className="text-xs text-muted">{routeSourceNote}</p>
      <div className="flex flex-wrap gap-1">
        <Button type="button" variant="primary" size="sm" onClick={() => onShow(route)}>
          Show this route on the map
        </Button>
        {onStartGuidance && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onStartGuidance(route)}
            icon={<Icon name="volume" size={16} />}
          >
            Start voice guidance
          </Button>
        )}
        {canSpeak() && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => speak(reply.answer)}
            icon={<Icon name="volume" size={16} />}
          >
            Read aloud
          </Button>
        )}
      </div>
    </div>
  )
}
