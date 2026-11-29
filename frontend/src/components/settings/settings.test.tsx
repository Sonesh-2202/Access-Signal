import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { WakeBanner } from '@/components/layout/WakeBanner'
import { VoiceRecorder } from '@/components/reports/VoiceRecorder'
import { useDataSource } from '@/stores/dataSource'
import { axeViolations } from '@/test/a11y'

afterEach(() => {
  vi.unstubAllGlobals()
  useDataSource.setState({ mode: 'unknown', reason: null, epoch: 0, attempt: 0, wokeAt: null })
})

describe('wake banner', () => {
  it('says the demo server is waking instead of showing an error', async () => {
    useDataSource.setState({ mode: 'waking', attempt: 2 })
    const { container } = render(<WakeBanner />)
    expect(screen.getByRole('status')).toHaveTextContent('Demo server waking up — retrying…')
    expect(await axeViolations(container)).toEqual([])
  })

  it('renders nothing in normal operation', () => {
    useDataSource.setState({ mode: 'live' })
    const { container } = render(<WakeBanner />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('voice note without the Web Speech API (Firefox)', () => {
  it('offers recording and says transcription is unavailable before you start', () => {
    vi.stubGlobal('MediaRecorder', class {})
    Object.defineProperty(navigator, 'mediaDevices', { value: {}, configurable: true })
    render(<VoiceRecorder onDone={() => undefined} />)
    expect(screen.getByRole('button', { name: 'Record a voice note' })).toBeInTheDocument()
    expect(screen.getByText(/can’t transcribe it as you speak/)).toBeInTheDocument()
  })

  it('falls back to typing when recording is unsupported', () => {
    vi.stubGlobal('MediaRecorder', undefined)
    render(<VoiceRecorder onDone={() => undefined} />)
    expect(screen.getByText(/Type a description instead/)).toBeInTheDocument()
  })
})
