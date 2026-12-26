import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import { deleteSession, loadWorkout, topWeight } from '../db/queries'
import { fmtKg, readyToGoUp } from '../logic/progression'
import { fromISODate } from '../logic/dates'
import { BackHeader, Button, Card, Footer, Notice, Row, SectionLabel, Toggle } from '../components/ui'

export default function Summary() {
  const sessionId = Number(useParams().sessionId)
  const navigate = useNavigate()
  const session = useLiveQuery(() => db.sessions.get(sessionId), [sessionId])
  const items = useLiveQuery(() => loadWorkout(sessionId), [sessionId])
  const [feeling, setFeeling] = useState('')
  const [pain, setPain] = useState(false)

  useEffect(() => {
    if (session) {
      setFeeling(session.feeling)
      setPain(session.pain)
    }
  }, [session?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!session || !items) return <div className="screen" />

  const planned = items.reduce((n, it) => n + it.plan.sets, 0)
  const done = items.reduce((n, it) => n + it.sets.length, 0)
  const ready = items.filter((it) => !it.exercise.timed && it.sets.length > 0 && readyToGoUp(it.plan, it.sets.map((s) => s.value)))
  const missing = items.filter((it) => it.sets.length < it.plan.sets)
  const dateLabel = fromISODate(session.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

  async function save() {
    await db.sessions.update(sessionId, { endAt: Date.now(), feeling: feeling.trim(), pain })
    localStorage.removeItem(`rest:${sessionId}`)
    navigate('/', { replace: true })
  }

  async function discard() {
    if (!confirm('Delete this session? Nothing from it will be kept.')) return
    await deleteSession(sessionId)
    localStorage.removeItem(`rest:${sessionId}`)
    navigate('/', { replace: true })
  }

  return (
    <div className="screen">
      <BackHeader title={`${session.dayName}, done`} sub={dateLabel} onBack={() => navigate(session.endAt ? `/session/${sessionId}` : `/workout/${sessionId}`)} />
      <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3.5">
        <div className="pt-1">
          <div className="text-[60px] leading-[69px] font-extrabold tracking-[-1.8px]">{done} sets</div>
          <div className="text-base text-muted">
            {done} of {planned} sets done
          </div>
        </div>

        {ready.length > 0 && (
          <>
            <SectionLabel className="mt-0.5">Ready to go up</SectionLabel>
            <Card className="-mt-1.5">
              {ready.map((it, i) => {
                const w = topWeight(it.sets)
                const unit = it.exercise.perHand ? 'kg/hand' : 'kg'
                return (
                  <Row
                    key={it.se.id}
                    last={i === ready.length - 1}
                    title={it.exercise.name}
                    sub={`${w != null ? `${fmtKg(w)} ${unit} · ` : ''}${it.sets.map((s) => s.value).join('/')}`}
                    right={
                      w != null && it.exercise.weightStep > 0 ? (
                        <span className="text-[17px] font-extrabold text-up">→ {fmtKg(w + it.exercise.weightStep)} kg</span>
                      ) : undefined
                    }
                  />
                )
              })}
            </Card>
          </>
        )}

        {missing.length > 0 && (
          <>
            <SectionLabel>Skipped or missing</SectionLabel>
            <Card className="-mt-1.5">
              {missing.map((it, i) => {
                const short = it.plan.sets - it.sets.length
                const label =
                  it.sets.length === 0
                    ? 'Skipped'
                    : short === 1
                      ? `Set ${it.plan.sets} missing`
                      : `Sets ${it.sets.length + 1}–${it.plan.sets} missing`
                return <Row key={it.se.id} last={i === missing.length - 1} title={it.exercise.name} right={<span className="text-[15px] font-semibold text-drop">{label}</span>} />
              })}
            </Card>
          </>
        )}

        <label className="flex flex-col gap-2 text-[15px] font-semibold text-muted">
          How did it feel?
          <textarea
            rows={2}
            value={feeling}
            onChange={(e) => setFeeling(e.target.value)}
            placeholder="Energy, sleep, anything to remember"
            className="w-full h-[76px] resize-none py-[13px] px-4 rounded-[14px] border border-line-strong bg-surface text-ink text-[17px] leading-6 font-medium outline-none"
          />
        </label>

        {done === 0 && (
          <button type="button" onClick={discard} className="self-start text-[15px] font-semibold text-drop underline underline-offset-4">
            Nothing logged. Delete this session
          </button>
        )}
      </main>
      <Footer>
        {pain && (
          <Notice>Chest pain with shortness of breath, dizziness, or pain spreading to the arm or jaw: stop and seek medical help.</Notice>
        )}
        <Card>
          <div className="flex items-center pl-4 pr-1 min-h-[60px]">
            <div className="flex-1">
              <div className="text-[17px] font-semibold">Pain today</div>
              {pain && <div className="text-sm text-muted">Next time: 20–30% lighter on these exercises</div>}
            </div>
            <Toggle on={pain} onChange={setPain} label="Pain today" />
          </div>
        </Card>
        <Button onClick={save}>Save session</Button>
      </Footer>
    </div>
  )
}
