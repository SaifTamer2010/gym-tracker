import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from './ui'

interface RestState {
  endAt: number
  total: number
}

let audio: AudioContext | null = null

/** iOS only plays sound after a tap, so this runs inside the "Log set" tap. */
function unlockAudio() {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume()
  } catch {
    /* no audio */
  }
}

function beep() {
  if (!audio) return
  const t = audio.currentTime
  for (const [i, f] of [880, 1175].entries()) {
    const o = audio.createOscillator()
    const g = audio.createGain()
    o.frequency.value = f
    g.gain.setValueAtTime(0.0001, t + i * 0.18)
    g.gain.exponentialRampToValueAtTime(0.3, t + i * 0.18 + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.18 + 0.16)
    o.connect(g).connect(audio.destination)
    o.start(t + i * 0.18)
    o.stop(t + i * 0.18 + 0.17)
  }
}

/**
 * Rest timer kept as an end time, not a countdown, so it stays right
 * when the phone locks or the app is reopened.
 */
export function useRest(sessionId: number) {
  const key = `rest:${sessionId}`
  const [state, setState] = useState<RestState | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? 'null')
    } catch {
      return null
    }
  })
  const [now, setNow] = useState(Date.now())
  const beeped = useRef(false)

  const save = useCallback(
    (s: RestState | null) => {
      setState(s)
      if (s) localStorage.setItem(key, JSON.stringify(s))
      else localStorage.removeItem(key)
    },
    [key],
  )

  useEffect(() => {
    if (!state) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [state])

  const left = state ? Math.max(0, Math.ceil((state.endAt - now) / 1000)) : 0
  const done = !!state && left === 0

  useEffect(() => {
    if (done && !beeped.current) {
      beeped.current = true
      // Only beep if it just ended, not when reopening long after.
      if (state && Date.now() - state.endAt < 3000) beep()
    }
  }, [done, state])

  return {
    active: !!state,
    left,
    done,
    total: state?.total ?? 0,
    start(sec: number) {
      unlockAudio()
      beeped.current = false
      const s = { endAt: Date.now() + sec * 1000, total: sec }
      setNow(Date.now())
      save(s)
    },
    add(sec: number) {
      beeped.current = false
      const base = state && state.endAt > Date.now() ? state.endAt : Date.now()
      setNow(Date.now())
      save({ endAt: base + sec * 1000, total: Math.max(state?.total ?? 0, Math.ceil((base + sec * 1000 - Date.now()) / 1000)) })
    },
    stop() {
      save(null)
    },
  }
}

export default function RestTimer({ rest, caption }: { rest: ReturnType<typeof useRest>; caption: string }) {
  if (!rest.active) return null
  const clock = `${Math.floor(rest.left / 60)}:${String(rest.left % 60).padStart(2, '0')}`
  const pct = rest.total ? Math.min(100, (rest.left / rest.total) * 100) : 0

  if (rest.done) {
    return (
      <div className="flex-none mx-4 mb-2 rounded-[18px] bg-ink text-bg flex items-center gap-2 py-2.5 pr-2 pl-4">
        <div role="status" className="flex-1">
          <div className="text-2xl leading-[30px] font-extrabold tracking-[-0.5px]">Rest done</div>
          <div className="text-sm leading-[18px] font-semibold text-line-strong">{caption}</div>
        </div>
        <button type="button" onClick={() => rest.add(30)} className="h-14 w-[76px] rounded-[13px] bg-ink-soft text-bg text-base font-bold">
          +30s
        </button>
        <button type="button" onClick={rest.stop} aria-label="Dismiss timer" className="h-14 w-14 rounded-[13px] bg-ink-soft text-bg flex items-center justify-center">
          <Icon name="close" size={22} stroke={3} />
        </button>
      </div>
    )
  }

  return (
    <div className="flex-none mx-4 mb-2 rounded-[18px] bg-raised border border-line-strong overflow-hidden">
      <div className="flex items-center gap-2 py-2 pr-2 pl-4">
        <div role="timer" className="flex-1">
          <div className="text-4xl leading-[38px] font-extrabold tracking-[-1px]">{clock}</div>
          <div className="text-[13px] leading-4 font-medium text-muted">{caption}</div>
        </div>
        <button type="button" onClick={() => rest.add(30)} className="h-14 w-[76px] rounded-[13px] bg-control text-ink text-base font-bold">
          +30s
        </button>
        <button type="button" onClick={rest.stop} className="h-14 w-[76px] rounded-[13px] bg-control text-ink text-base font-bold">
          Skip
        </button>
      </div>
      <div className="h-[5px] bg-control">
        <div className="h-[5px] bg-accent transition-[width] duration-200" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
