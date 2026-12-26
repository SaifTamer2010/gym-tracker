import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { seedEmptyProgram } from '../db/seed'
import { requestPersistentStorage } from '../db/backup'
import { Button, Icon, cx, type IconName } from '../components/ui'

const SLIDES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'check',
    title: 'Log sets in one tap',
    text: 'Weights and reps are filled in from last time. Tap Log, and the rest timer starts by itself.',
  },
  {
    icon: 'up',
    title: 'Know what to lift next',
    text: 'After each session the app tells you when to go up, keep the weight, or drop it.',
  },
  {
    icon: 'spark',
    title: 'Your goal, your coach',
    text: 'Set a goal, check in your weight once a month, and ask the AI coach how you’re doing. Your data stays on this phone.',
  },
]

export default function Welcome() {
  const navigate = useNavigate()
  const [i, setI] = useState(0)
  const [choose, setChoose] = useState(false)
  const [busy, setBusy] = useState(false)
  const touchX = useRef<number | null>(null)
  const last = i === SLIDES.length - 1
  const slide = SLIDES[i]

  async function makeOwn() {
    if (busy) return
    setBusy(true)
    await seedEmptyProgram()
    await requestPersistentStorage()
    navigate('/program', { replace: true })
  }

  const go = (n: number) => {
    if (n >= SLIDES.length) return setChoose(true)
    setI(Math.max(0, n))
  }

  // ---------- After the tour: pick how to start ----------
  if (choose) {
    return (
      <div className="screen px-6 pb-safe">
        <header className="flex-none h-[52px] flex items-center -ml-3">
          <button type="button" aria-label="Back" onClick={() => setChoose(false)} className="w-12 h-12 flex items-center justify-center text-muted">
            <Icon name="back" />
          </button>
        </header>
        <div className="flex-1 min-h-0 flex flex-col justify-center">
          <h1 className="m-0 text-[44px] leading-[48px] font-extrabold tracking-[-1.6px]">How do you want to start?</h1>
          <p className="mt-4 mb-0 text-lg leading-[26px] text-muted">You can change your program any time.</p>
        </div>
        <div className="flex-none flex flex-col gap-3 pb-4">
          <button
            type="button"
            onClick={makeOwn}
            disabled={busy}
            className="flex items-center gap-4 min-h-[92px] py-3.5 px-5 rounded-[20px] bg-accent border border-accent text-on-accent text-left active:opacity-85"
          >
            <Icon name="list" size={28} />
            <span className="flex-1">
              <span className="block text-[19px] leading-[25px] font-extrabold">Make my own program</span>
              <span className="block mt-0.5 text-[15px] leading-5 font-medium text-[#26330d]">Pick your days and exercises</span>
            </span>
            <Icon name="chevron" size={22} stroke={3} />
          </button>
          <Link
            to="/import?from=welcome"
            className="flex items-center gap-4 min-h-[92px] py-3.5 px-5 rounded-[20px] bg-surface border border-line-strong text-ink no-underline active:opacity-85"
          >
            <Icon name="sheet" size={28} />
            <span className="flex-1">
              <span className="block text-[19px] leading-[25px] font-extrabold">Sync my Google Sheet</span>
              <span className="block mt-0.5 text-[15px] leading-5 font-medium text-muted">Keep the sessions you already logged</span>
            </span>
            <Icon name="chevron" size={22} stroke={3} />
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div
      className="screen px-6 pb-safe"
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current == null) return
        const dx = e.changedTouches[0].clientX - touchX.current
        touchX.current = null
        if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1))
      }}
    >
      <header className="flex-none h-[52px] flex items-center justify-between">
        <span className="text-lg font-extrabold tracking-[-0.4px]">Gym Tracker</span>
        {!last && (
          <button type="button" onClick={() => setChoose(true)} className="min-h-12 px-2 -mr-2 text-base font-semibold text-muted">
            Skip
          </button>
        )}
      </header>

      <div key={i} className="flex-1 min-h-0 flex flex-col justify-center">
        <div className="w-[120px] h-[120px] rounded-[32px] bg-accent text-on-accent flex items-center justify-center">
          <Icon name={slide.icon} size={64} stroke={2.8} />
        </div>
        <h1 className="mt-8 mb-0 text-[44px] leading-[48px] font-extrabold tracking-[-1.6px]">{slide.title}</h1>
        <p className="mt-4 mb-0 text-lg leading-[26px] text-muted">{slide.text}</p>
      </div>

      <div role="img" aria-label={`Page ${i + 1} of ${SLIDES.length}`} className="flex-none flex gap-2 justify-center pb-5">
        {SLIDES.map((_, n) => (
          <span key={n} className={cx('h-2 rounded-full transition-all', n === i ? 'w-6 bg-accent' : 'w-2 bg-control')} />
        ))}
      </div>

      <div className="flex-none flex flex-col gap-2 pb-4">
        <Button onClick={() => go(i + 1)} className="min-h-[64px] text-[20px] rounded-[18px]">
          {last ? 'Get started' : 'Next'}
        </Button>
      </div>
    </div>
  )
}
