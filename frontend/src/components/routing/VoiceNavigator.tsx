import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/common/Button'
import { Icon } from '@/components/common/Icon'
import type { Profile, RouteOption } from '@/types'
import { announce } from '@/utils/announce'
import { cx } from '@/utils/cx'
import { distance, minutes } from '@/utils/format'
import { buildSimulationTrack, evaluateNavProgress } from '@/utils/geoNav'
import {
  canSpeak,
  createSpeechRecognition,
  formatOverviewSpeech,
  formatStepSpeech,
  hasSpeechRecognition,
  naturalUnits,
  speak,
  stopSpeaking,
  type SpeechRecognitionLike,
} from '@/utils/speech'

interface Props {
  route: RouteOption
  profile: Profile
  activeStep: number
  onStepChange: (step: number) => void
  onUserMove: (pos: [number, number] | null) => void
  onReroute?: (from: [number, number]) => void
  /** Incrementing signal from "Start voice guidance" button in DescribeRoute. */
  autoStartKey?: number
}

/**
 * Google Maps–style turn-by-turn voice navigation for the selected route.
 * Speaks each maneuver, surface/slope/barrier caution, and upcoming turn alert via Web Speech API
 * + a polite screen-reader live region. Supports live GPS tracking and a desktop walk simulation.
 */
export function VoiceNavigator({ route, profile, activeStep, onStepChange, onUserMove, onReroute, autoStartKey }: Props) {
  const headingId = useId()
  const [guiding, setGuiding] = useState(false)
  const [muted, setMuted] = useState(false)
  const [rate, setRate] = useState<0.9 | 1 | 1.2>(1)
  const [mode, setMode] = useState<'idle' | 'gps' | 'sim'>('idle')
  const [gpsPos, setGpsPos] = useState<[number, number] | null>(null)
  const [remainingM, setRemainingM] = useState<number>(Math.round(route.distance_m))
  const [distToTurnM, setDistToTurnM] = useState<number | null>(null)
  const [offRoute, setOffRoute] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [listeningCmd, setListeningCmd] = useState(false)

  const watchId = useRef<number | null>(null)
  const simTimer = useRef<number | null>(null)
  const simIdx = useRef(0)
  const approachAnnounced = useRef(-1)
  const cmdRec = useRef<SpeechRecognitionLike | null>(null)
  const stepRef = useRef(activeStep)
  stepRef.current = activeStep
  const mutedRef = useRef(muted)
  mutedRef.current = muted
  const rateRef = useRef(rate)
  rateRef.current = rate

  const segs = route.segments
  const totalSteps = segs.length
  const currentSeg = segs[activeStep]
  const ttsSupported = canSpeak()
  const sttSupported = hasSpeechRecognition()

  function say(text: string) {
    setStatusMsg(text)
    announce(text)
    if (!mutedRef.current) speak(text, { rate: rateRef.current })
  }

  function stopTracking() {
    if (watchId.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchId.current)
      watchId.current = null
    }
    if (simTimer.current !== null) {
      window.clearInterval(simTimer.current)
      simTimer.current = null
    }
    setMode('idle')
  }

  function stopGuidance() {
    stopTracking()
    cmdRec.current?.stop()
    cmdRec.current = null
    setListeningCmd(false)
    stopSpeaking()
    setGuiding(false)
    setOffRoute(false)
    setDistToTurnM(null)
    onUserMove(null)
    announce('Voice guidance stopped.')
  }

  // Stop timers/TTS cleanly on unmount or when route changes.
  useEffect(() => {
    setRemainingM(Math.round(route.distance_m))
    setDistToTurnM(null)
    setOffRoute(false)
    approachAnnounced.current = -1
    return () => {
      stopTracking()
      stopSpeaking()
    }
  }, [route])

  // Auto-start when triggered from "Describe your route -> Start voice guidance".
  const lastAuto = useRef(0)
  useEffect(() => {
    if (autoStartKey && autoStartKey !== lastAuto.current && segs.length > 0) {
      lastAuto.current = autoStartKey
      startGuidance()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStartKey])

  function startGuidance() {
    if (segs.length === 0) return
    setGuiding(true)
    onStepChange(0)
    approachAnnounced.current = -1
    say(formatOverviewSpeech(route, profile))
  }

  function goToStep(next: number) {
    if (next < 0) return
    if (next >= totalSteps) {
      say('You have arrived at your destination.')
      stopTracking()
      return
    }
    onStepChange(next)
    approachAnnounced.current = -1
    say(formatStepSpeech(segs[next], next, totalSteps))
  }

  function handlePosition(pt: [number, number]) {
    setGpsPos(pt)
    onUserMove(pt)
    const p = evaluateNavProgress(pt, route, stepRef.current, approachAnnounced.current)
    setRemainingM(p.remainingM)
    setDistToTurnM(p.distanceToTurnM)
    setOffRoute(p.offRoute)

    if (p.offRoute) {
      say('You appear off route. Tap reroute to recalculate from your current location.')
      return
    }
    if (p.reachedEnd) {
      say('You have arrived at your destination.')
      stopTracking()
      return
    }
    if (p.shouldAdvance) {
      const next = stepRef.current + 1
      onStepChange(next)
      approachAnnounced.current = -1
      say(formatStepSpeech(segs[next], next, totalSteps))
      return
    }
    if (p.shouldAnnounceApproach && segs[stepRef.current + 1]) {
      approachAnnounced.current = stepRef.current
      const nextSeg = segs[stepRef.current + 1]
      say(`In ${p.distanceToTurnM} metres, ${naturalUnits(nextSeg.instruction)}.`)
    }
  }

  function toggleGps() {
    if (mode === 'gps') {
      stopTracking()
      onUserMove(null)
      return
    }
    if (!('geolocation' in navigator)) {
      setStatusMsg('Location tracking is unavailable in this browser. Use Simulate walk or Next step.')
      return
    }
    stopTracking()
    if (!guiding) startGuidance()
    setMode('gps')
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => handlePosition([pos.coords.latitude, pos.coords.longitude]),
      () => {
        setStatusMsg('Could not read GPS position. Switching to manual step controls.')
        stopTracking()
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 },
    )
  }

  function toggleSimulation() {
    if (mode === 'sim') {
      stopTracking()
      onUserMove(null)
      return
    }
    const track = buildSimulationTrack(segs)
    if (track.length === 0) return
    stopTracking()
    if (!guiding) {
      setGuiding(true)
      onStepChange(0)
      say(formatOverviewSpeech(route, profile))
    }
    setMode('sim')
    simIdx.current = 0
    onUserMove(track[0].pos)
    simTimer.current = window.setInterval(() => {
      simIdx.current += 1
      const item = track[simIdx.current]
      if (!item) {
        say('You have arrived at your destination.')
        stopTracking()
        return
      }
      onUserMove(item.pos)
      if (item.step !== stepRef.current) {
        onStepChange(item.step)
        say(formatStepSpeech(segs[item.step], item.step, totalSteps))
      } else {
        const p = evaluateNavProgress(item.pos, route, item.step, approachAnnounced.current)
        setRemainingM(p.remainingM)
        setDistToTurnM(p.distanceToTurnM)
      }
    }, 1600)
  }

  function toggleVoiceCommand() {
    if (listeningCmd) {
      cmdRec.current?.stop()
      cmdRec.current = null
      setListeningCmd(false)
      return
    }
    const r = createSpeechRecognition()
    if (!r) return
    r.continuous = false
    r.interimResults = false
    r.lang = 'en-US'
    r.onresult = (e) => {
      const cmd = e.results[0]?.[0]?.transcript.toLowerCase().trim() ?? ''
      if (cmd.includes('next')) goToStep(stepRef.current + 1)
      else if (cmd.includes('prev') || cmd.includes('back')) goToStep(Math.max(0, stepRef.current - 1))
      else if (cmd.includes('repeat') || cmd.includes('again')) say(formatStepSpeech(segs[stepRef.current], stepRef.current, totalSteps))
      else if (cmd.includes('stop') || cmd.includes('cancel')) stopGuidance()
      else if (cmd.includes('reroute') && gpsPos && onReroute) onReroute(gpsPos)
      else if (cmd.includes('status') || cmd.includes('left')) say(`${remainingM} metres remaining to destination.`)
    }
    r.onerror = () => setListeningCmd(false)
    r.onend = () => setListeningCmd(false)
    try {
      r.start()
      cmdRec.current = r
      setListeningCmd(true)
    } catch {
      setListeningCmd(false)
    }
  }

  const remainingMin = Math.max(1, Math.round((remainingM / Math.max(1, route.distance_m)) * route.duration_min))

  return (
    <section aria-labelledby={headingId} className="mt-2 border border-hair bg-paper-raised p-2">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <div>
          <h3 id={headingId} className="meta">
            Voice navigation
          </h3>
          <p className="text-xs text-muted">
            {guiding
              ? `Step ${activeStep + 1} of ${totalSteps} · ${distance(remainingM)} left · ${minutes(remainingMin)}`
              : 'Turn-by-turn spoken guidance with barrier warnings and live location tracking.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {!guiding ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={totalSteps === 0}
              onClick={startGuidance}
              icon={<Icon name="volume" size={16} />}
            >
              Start voice guidance
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={stopGuidance}
              icon={<Icon name="stop" size={16} />}
            >
              Stop guidance
            </Button>
          )}
        </div>
      </div>

      {!ttsSupported && (
        <p className="mt-1 text-xs text-muted">
          Spoken audio isn’t available in this browser; step updates will still appear here for screen readers.
        </p>
      )}

      {guiding && currentSeg && (
        <div className="mt-2 border-t border-hair pt-2">
          <p className="font-medium text-ink" aria-live="polite">
            {currentSeg.instruction}
          </p>
          {distToTurnM !== null && (
            <p className="mt-0.5 tabular font-mono text-xs text-muted">
              {distToTurnM} m to next turn
            </p>
          )}
          {currentSeg.barriers.length > 0 && (
            <p className="mt-0.5 text-sm text-signal-deep">
              Caution: {currentSeg.barriers.map((b) => b.label).join(', ')}
            </p>
          )}
          {offRoute && gpsPos && onReroute && (
            <div className="mt-1 flex flex-wrap items-center gap-1 border border-signal/40 bg-signal-wash p-1">
              <span className="text-sm text-signal-deep">Off route detected.</span>
              <Button type="button" variant="primary" size="sm" onClick={() => onReroute(gpsPos)}>
                Reroute from here
              </Button>
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={activeStep === 0}
              onClick={() => goToStep(activeStep - 1)}
              icon={<Icon name="chevronLeft" size={16} />}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => say(formatStepSpeech(currentSeg, activeStep, totalSteps))}
              icon={<Icon name="volume" size={16} />}
            >
              Repeat
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => goToStep(activeStep + 1)}
            >
              {activeStep >= totalSteps - 1 ? 'Arrive' : 'Next'}
              <Icon name="chevronRight" size={16} />
            </Button>
            <Button
              type="button"
              variant={mode === 'gps' ? 'primary' : 'ghost'}
              size="sm"
              aria-pressed={mode === 'gps'}
              onClick={toggleGps}
              icon={<Icon name="locate" size={16} />}
            >
              {mode === 'gps' ? 'GPS on' : 'Follow GPS'}
            </Button>
            <Button
              type="button"
              variant={mode === 'sim' ? 'primary' : 'ghost'}
              size="sm"
              aria-pressed={mode === 'sim'}
              onClick={toggleSimulation}
              icon={<Icon name={mode === 'sim' ? 'stop' : 'play'} size={16} />}
            >
              {mode === 'sim' ? 'Pause walk' : 'Simulate walk'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-pressed={muted}
              onClick={() => {
                const next = !muted
                setMuted(next)
                if (next) stopSpeaking()
              }}
            >
              {muted ? 'Unmute voice' : 'Mute voice'}
            </Button>
            <label className={cx('inline-flex min-h-touch items-center gap-1 px-1 text-xs text-muted')}>
              <span>Speed</span>
              <select
                aria-label="Voice speed"
                value={rate}
                onChange={(e) => setRate(Number(e.target.value) as 0.9 | 1 | 1.2)}
                className="min-h-[36px] rounded-sm border border-rule bg-paper px-1 text-xs text-ink"
              >
                <option value={0.9}>0.9x</option>
                <option value={1}>1.0x</option>
                <option value={1.2}>1.2x</option>
              </select>
            </label>
            {sttSupported && (
              <Button
                type="button"
                variant={listeningCmd ? 'primary' : 'ghost'}
                size="sm"
                aria-pressed={listeningCmd}
                onClick={toggleVoiceCommand}
                icon={<Icon name="mic" size={16} />}
              >
                {listeningCmd ? 'Listening…' : 'Voice command'}
              </Button>
            )}
          </div>
          {statusMsg && (
            <p className="mt-1 text-xs text-muted" role="status">
              {statusMsg}
            </p>
          )}
        </div>
      )}
    </section>
  )
}
