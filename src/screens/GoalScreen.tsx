import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import type { GoalKind } from '../db/schema'
import { getGoal, GOAL_LABEL, saveGoal } from '../logic/body'
import { BackHeader, Button, Card, Footer, Icon, SectionLabel, cx } from '../components/ui'

const KINDS: { kind: GoalKind; sub: string }[] = [
  { kind: 'lose', sub: 'Drop body fat, keep your strength' },
  { kind: 'muscle', sub: 'Gain size, slow weight gain' },
  { kind: 'strength', sub: 'Lift heavier on the big lifts' },
  { kind: 'fit', sub: 'Stay healthy and consistent' },
]

const inputCls = 'w-full px-4 rounded-[14px] bg-bg text-ink text-[17px] font-medium outline-none border border-line-strong'

export default function GoalScreen() {
  const navigate = useNavigate()
  const [kind, setKind] = useState<GoalKind | null>(null)
  const [target, setTarget] = useState('')
  const [note, setNote] = useState('')

  useEffect(() => {
    getGoal().then((g) => {
      if (!g) return
      setKind(g.kind)
      setTarget(g.targetKg ? String(g.targetKg) : '')
      setNote(g.note)
    })
  }, [])

  async function save() {
    if (!kind) return
    const t = parseFloat(target.replace(',', '.'))
    await saveGoal({ kind, targetKg: Number.isFinite(t) && t > 0 ? t : null, note: note.trim() })
    navigate('/you', { replace: true })
  }

  return (
    <div className="screen">
      <BackHeader title="Your goal" to="/you" />
      <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3.5">
        <Card>
          {KINDS.map((k, i) => (
            <button
              key={k.kind}
              type="button"
              aria-pressed={kind === k.kind}
              onClick={() => setKind(k.kind)}
              className={cx('w-full min-h-[66px] py-2.5 px-4 flex items-center gap-3 text-left', i < KINDS.length - 1 && 'border-b border-line')}
            >
              <div className="flex-1">
                <div className="text-[17px] font-semibold">{GOAL_LABEL[k.kind]}</div>
                <div className="text-sm text-muted">{k.sub}</div>
              </div>
              <span className={cx('w-7 h-7 rounded-full flex items-center justify-center', kind === k.kind ? 'bg-accent text-on-accent' : 'border-2 border-ring')}>
                {kind === k.kind && <Icon name="check" size={18} stroke={3} />}
              </span>
            </button>
          ))}
        </Card>

        <SectionLabel className="mt-2">Details (optional)</SectionLabel>
        <Card>
          <div className="p-4 flex flex-col gap-3">
            <label className="flex flex-col gap-2 text-[15px] font-semibold text-muted">
              Target weight
              <div className="relative">
                <input type="text" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} className={cx(inputCls, 'h-[58px] pr-14')} />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-base text-muted">kg</span>
              </div>
            </label>
            <label className="flex flex-col gap-2 text-[15px] font-semibold text-muted">
              In your words
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Bench 100 kg by summer, lose the belly…"
                className={cx(inputCls, 'py-3 resize-none')}
              />
            </label>
          </div>
        </Card>
      </main>
      <Footer>
        <Button onClick={save} disabled={!kind}>
          Save goal
        </Button>
      </Footer>
    </div>
  )
}
