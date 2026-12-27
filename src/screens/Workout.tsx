import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import { exerciseHistory, loadWorkout, type WorkoutItem } from '../db/queries'
import { bigJump, fmtKg, getHint } from '../logic/progression'
import { formatDate, toISODate } from '../logic/dates'
import { HintBanner, Icon, Stepper, cx } from '../components/ui'
import RestTimer, { useRest } from '../components/RestTimer'
import ExerciseInfoCard from '../components/ExerciseInfoCard'
import { useWakeLock } from '../components/useWakeLock'

interface Draft {
  w: number | null
  r: number
}

const restLabel = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

export default function Workout() {
  const sessionId = Number(useParams().sessionId)
  const navigate = useNavigate()
  const session = useLiveQuery(() => db.sessions.get(sessionId).then((s) => s ?? null), [sessionId])
  const items = useLiveQuery(() => loadWorkout(sessionId), [sessionId])
  const [idx, setIdx] = useState<number | null>(null)
  const [editing, setEditing] = useState<number | null>(null)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const rest = useRest(sessionId)
  useWakeLock()

  // Open on the first exercise that still has sets to do.
  useEffect(() => {
    if (idx !== null || !items) return
    const first = items.findIndex((it) => !it.se.skipped && it.sets.length < it.plan.sets)
    setIdx(first === -1 ? Math.max(0, items.length - 1) : first)
  }, [items, idx])

  const item: WorkoutItem | undefined = items && idx !== null ? items[idx] : undefined
  const history = useLiveQuery(async () => (item ? exerciseHistory(item.exercise.id, sessionId, 3) : []), [item?.exercise.id, sessionId])

  // Finished or deleted: nothing to log here.
  useEffect(() => {
    if (session === null) navigate('/', { replace: true })
    else if (session?.endAt) navigate(`/session/${sessionId}`, { replace: true })
  }, [session, sessionId, navigate])

  if (!session || !items || !item || idx === null || history === undefined) return <div className="screen" />

  return (
    <WorkoutView
      key={item.se.id}
      items={items}
      idx={idx}
      item={item}
      history={history}
      dayName={session?.dayName ?? ''}
      editing={editing}
      setEditing={setEditing}
      drafts={drafts}
      setDrafts={setDrafts}
      rest={rest}
      go={(d) => {
        const n = idx + d
        if (n >= 0 && n < items.length) {
          setIdx(n)
          setEditing(null)
        }
      }}
      onClose={() => navigate('/')}
      onFinish={() => navigate(`/summary/${sessionId}`)}
    />
  )
}

function WorkoutView({
  items,
  idx,
  item,
  history,
  dayName,
  editing,
  setEditing,
  drafts,
  setDrafts,
  rest,
  go,
  onClose,
  onFinish,
}: {
  items: WorkoutItem[]
  idx: number
  item: WorkoutItem
  history: Awaited<ReturnType<typeof exerciseHistory>>
  dayName: string
  editing: number | null
  setEditing: (n: number | null) => void
  drafts: Record<string, Draft>
  setDrafts: (fn: (d: Record<string, Draft>) => Record<string, Draft>) => void
  rest: ReturnType<typeof useRest>
  go: (d: number) => void
  onClose: () => void
  onFinish: () => void
}) {
  const { exercise: ex, plan, se, sets } = item
  const timed = ex.timed
  const weighted = !timed && ex.equipment !== 'bodyweight'
  const step = ex.weightStep || 2.5
  const repStep = timed ? 5 : 1
  const unit = ex.perHand ? 'kg/hand' : 'kg'
  const last = history[0]
  const hint = useMemo(() => getHint(plan, ex, history), [plan, ex, history])
  const [note, setNote] = useState(ex.userNote)
  const [showInfo, setShowInfo] = useState(false)
  const touch = useRef<{ x: number; y: number } | null>(null)

  // Coach's weight counts until this exercise is logged on a later day.
  const aiWeight = ex.aiWeight && (!last || toISODate(new Date(ex.aiWeight.at)) >= last.date) ? ex.aiWeight.kg : null
  const totalSets = Math.max(plan.sets, sets.length)
  const firstOpen = sets.length < totalSets ? sets.length : -1
  const active = editing ?? firstOpen
  const allDone = firstOpen === -1
  const isLast = idx === items.length - 1

  /** Value shown for set i: logged value, then a draft, then last time. */
  function valueFor(i: number): Draft {
    const logged = sets[i]
    const key = `${se.id}:${i}`
    if (drafts[key]) return drafts[key]
    if (logged) return { w: logged.weightKg, r: logged.value }
    const prevInSession = sets[sets.length - 1]
    const lastSet = last?.sets[i] ?? last?.sets[last.sets.length - 1]
    let w: number | null = null
    if (weighted) {
      if (prevInSession?.weightKg != null) w = prevInSession.weightKg
      else if (aiWeight != null) w = aiWeight
      else if (hint.kind === 'drop' && hint.weight != null) w = hint.weight
      else if (last?.weight != null) w = last.weight
      else w = ex.equipment === 'dumbbell' ? 5 : 20
    }
    const r = lastSet?.value ?? plan.repMin
    return { w, r }
  }

  function patch(i: number, change: (d: Draft) => Partial<Draft>) {
    const cur = valueFor(i)
    setDrafts((d) => ({ ...d, [`${se.id}:${i}`]: { ...cur, ...change(cur) } }))
  }

  function clearDraft(i: number) {
    setDrafts((d) => {
      const n = { ...d }
      delete n[`${se.id}:${i}`]
      return n
    })
  }

  async function log(i: number) {
    const v = valueFor(i)
    const existing = sets[i]
    if (existing) {
      await db.sets.update(existing.id, { weightKg: v.w, value: v.r })
      setEditing(null)
    } else {
      await db.sets.add({
        sessionExerciseId: se.id,
        sessionId: se.sessionId,
        exerciseId: ex.id,
        setNo: i + 1,
        weightKg: weighted ? v.w : null,
        value: v.r,
      } as never)
      if (se.skipped) await db.sessionExercises.update(se.id, { skipped: false })
      setEditing(null)
      rest.start(plan.restSec)
    }
    clearDraft(i)
  }

  async function undo(i: number) {
    const s = sets[i]
    if (!s) return
    await db.transaction('rw', db.sets, async () => {
      await db.sets.delete(s.id)
      // Keep set numbers in order after removing one.
      for (const [k, other] of sets.filter((x) => x.id !== s.id).entries()) {
        if (other.setNo !== k + 1) await db.sets.update(other.id, { setNo: k + 1 })
      }
    })
    setEditing(null)
    clearDraft(i)
  }

  async function skip() {
    if (sets.length === 0) await db.sessionExercises.update(se.id, { skipped: true })
    if (isLast) onFinish()
    else go(1)
  }

  function saveNote(v: string) {
    setNote(v)
    db.exercises.update(ex.id, { userNote: v })
  }

  const trainerNote = last?.sessionExercise.trainerNote?.trim()
  const lastLine = last
    ? `${formatDate(last.date).replace(/^\w+ /, '')} · ${timed ? `${last.values.join('/')} sec` : `${last.weight != null ? `${fmtKg(last.weight)} ${unit} · ` : ''}${last.values.join('/')}`}`
    : 'nothing logged yet'
  const range = plan.repMin === plan.repMax ? `${plan.repMin}` : `${plan.repMin}–${plan.repMax}`
  const target = `${plan.sets} × ${range}${timed ? ' sec' : ''} · rest ${restLabel(plan.restSec)}`

  return (
    <div className="screen">
      <header className="flex-none px-4">
        <div className="flex items-center justify-between h-12">
          <button type="button" aria-label="Close workout" onClick={onClose} className="w-12 h-12 -ml-3 flex items-center justify-center text-muted">
            <Icon name="close" />
          </button>
          <div className="text-[17px] font-bold">{dayName}</div>
          <div className="min-w-9 text-right text-[17px] font-bold text-muted">
            {idx + 1}/{items.length}
          </div>
        </div>
        <div aria-hidden="true" className="flex gap-1">
          {items.map((it, i) => (
            <div
              key={it.se.id}
              className={cx(
                'flex-1 h-1 rounded-sm',
                i === idx ? 'bg-ink' : it.sets.length >= it.plan.sets ? 'bg-accent' : it.se.skipped ? 'bg-line-strong' : 'bg-control',
              )}
            />
          ))}
        </div>
      </header>

      <main
        className="scroll px-4 pt-3.5 pb-3 flex flex-col gap-2.5"
        onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
        onTouchEnd={(e) => {
          if (!touch.current) return
          const t = e.changedTouches[0]
          const dx = t.clientX - touch.current.x
          const dy = t.clientY - touch.current.y
          if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) go(dx < 0 ? 1 : -1)
          touch.current = null
        }}
      >
        <div className="flex-none">
          <div className="flex items-start gap-2">
            <h1 className="m-0 flex-1 text-[28px] leading-[34px] font-extrabold tracking-[-0.5px]">{ex.name}</h1>
            <button type="button" aria-label={`About ${ex.name}`} onClick={() => setShowInfo(true)} className="flex-none w-11 h-11 -mr-2 -mt-1 flex items-center justify-center text-muted">
              <Icon name="info" size={24} />
            </button>
          </div>
          <div className="mt-0.5 text-base leading-[22px] font-medium text-muted">{target}</div>
        </div>

        <HintBanner kind={hint.kind} text={hint.text} />
        {hint.tips.map((t) => (
          <div key={t} className="flex-none -mt-1 text-sm leading-[19px] font-semibold text-ink-soft">
            {t}
          </div>
        ))}

        {aiWeight != null && (
          <div className="flex-none -mt-1 text-sm leading-[19px] font-semibold text-up">
            AI coach suggests {fmtKg(aiWeight)} {ex.perHand ? 'kg/hand' : 'kg'} today
          </div>
        )}

        <div className="flex-none text-[15px] leading-5 text-muted">
          Last time: <span className="text-ink font-semibold">{lastLine}</span>
        </div>

        <div className="flex-none rounded-[14px] bg-surface border border-line">
          <div className="py-2.5 px-3.5">
            <div className="text-xs leading-4 font-semibold text-muted">Trainer</div>
            <div className="text-[15px] leading-5 text-ink">{trainerNote ? `“${trainerNote}”` : 'Stop 1–2 reps before failure. Clean reps over heavy reps.'}</div>
          </div>
          {ex.aiNote && (
            <div className="flex items-start gap-2 py-2.5 pl-3.5 pr-1 border-t border-line">
              <div className="flex-1 min-w-0">
                <div className="text-xs leading-4 font-semibold text-muted">AI coach</div>
                <div className="text-[15px] leading-5 text-ink">“{ex.aiNote}”</div>
              </div>
              <button type="button" aria-label="Remove AI coach note" onClick={() => db.exercises.update(ex.id, { aiNote: undefined })} className="flex-none w-10 h-10 flex items-center justify-center text-muted">
                <Icon name="close" size={18} />
              </button>
            </div>
          )}
          <label className="flex items-center gap-2.5 min-h-12 px-3.5 border-t border-line text-xs font-semibold text-muted">
            Me
            <input
              value={note}
              onChange={(e) => saveNote(e.target.value)}
              placeholder="Add a note"
              className="flex-1 min-w-0 h-12 p-0 border-0 bg-transparent text-ink text-base font-medium outline-none"
            />
          </label>
        </div>

        <div className="flex-none mt-auto flex flex-col gap-2">
          {Array.from({ length: totalSets }, (_, i) => {
            const v = valueFor(i)
            const wasLogged = !!sets[i]
            const line = timed ? `${v.r} sec` : weighted ? `${fmtKg(v.w ?? 0)} × ${v.r}` : `${v.r} reps`

            if (i === active) {
              const jump = weighted && !!last && bigJump(last.weight, v.w, step)
              const caption = last
                ? `last ${timed ? `${last.values[i] ?? last.values[last.values.length - 1]} sec` : `${weighted && last.weight != null ? `${fmtKg(last.weight)} × ` : ''}${last.values[i] ?? '–'}`}`
                : 'no history yet'
              return (
                <div key={i} className={cx('pt-2.5 px-2 pb-2 rounded-[18px] bg-surface border-2', wasLogged ? 'border-ink' : 'border-line-strong')}>
                  <div className="flex items-baseline justify-between px-1.5 pb-2 text-sm leading-[18px] font-bold">
                    <span>{wasLogged ? `Editing set ${i + 1}` : `Set ${i + 1} of ${totalSets}`}</span>
                    <span className="font-medium text-muted">{caption}</span>
                  </div>
                  <div className="flex gap-2">
                    {weighted && (
                      <div className="flex-[1_1_200px] min-w-0 flex">
                        <Stepper
                          value={fmtKg(v.w ?? 0)}
                          unit={unit}
                          lessLabel="Less weight"
                          moreLabel="More weight"
                          onDown={() => patch(i, (d) => ({ w: Math.max(0, (d.w ?? 0) - step) }))}
                          onUp={() => patch(i, (d) => ({ w: (d.w ?? 0) + step }))}
                        />
                      </div>
                    )}
                    <div className="flex-[1_1_156px] min-w-0 flex">
                      <Stepper
                        value={v.r}
                        unit={timed ? 'sec' : 'reps'}
                        lessLabel={timed ? 'Less time' : 'Fewer reps'}
                        moreLabel={timed ? 'More time' : 'More reps'}
                        onDown={() => patch(i, (d) => ({ r: Math.max(0, d.r - repStep) }))}
                        onUp={() => patch(i, (d) => ({ r: d.r + repStep }))}
                      />
                    </div>
                  </div>
                  {jump && last?.weight != null && (
                    <div className="mt-2 flex items-center gap-2.5 py-1 pr-1 pl-3 rounded-[14px] bg-drop-bg border border-drop-line text-drop">
                      <div className="flex-1 text-sm leading-[18px] font-bold">
                        Big jump from {fmtKg(last.weight)} to {fmtKg(v.w ?? 0)} kg
                      </div>
                      <button
                        type="button"
                        onClick={() => patch(i, () => ({ w: last.weight! + step }))}
                        className="flex-none h-12 px-3.5 rounded-[11px] bg-alert text-on-accent text-[15px] font-bold"
                      >
                        Use {fmtKg(last.weight + step)} kg
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => log(i)}
                    className="mt-2 w-full h-[58px] rounded-[14px] bg-accent text-on-accent flex items-center justify-center gap-2.5 text-lg font-extrabold active:opacity-85"
                  >
                    <Icon name="check" stroke={3.5} />
                    {wasLogged ? `Save set ${i + 1}` : `Log set ${i + 1}`}
                  </button>
                </div>
              )
            }

            if (wasLogged) {
              return (
                <div key={i} className="flex items-center h-[54px] rounded-[14px] bg-surface border border-line">
                  <button
                    type="button"
                    onClick={() => setEditing(i)}
                    aria-label={`Edit set ${i + 1}`}
                    className="flex-1 h-[52px] pl-4 flex items-center gap-4 text-[21px] font-extrabold text-left text-ink"
                  >
                    <span className="w-3.5 text-[15px] font-bold text-muted">{i + 1}</span>
                    <span>{line}</span>
                    {weighted && <span className="text-sm font-medium text-muted">{unit}</span>}
                  </button>
                  <button type="button" onClick={() => undo(i)} aria-label={`Set ${i + 1} logged, tap to undo`} className="flex-none w-14 h-[52px] flex items-center justify-center">
                    <span className="w-[34px] h-[34px] rounded-full bg-accent text-on-accent flex items-center justify-center">
                      <Icon name="check" size={20} stroke={3.5} />
                    </span>
                  </button>
                </div>
              )
            }

            return (
              <div key={i} className="flex items-center h-[54px] rounded-[14px] border border-line">
                <button
                  type="button"
                  onClick={() => setEditing(i)}
                  aria-label={`Edit set ${i + 1}`}
                  className="flex-1 h-[52px] pl-4 flex items-center gap-4 text-[21px] font-bold text-left text-muted"
                >
                  <span className="w-3.5 text-[15px]">{i + 1}</span>
                  <span>{line}</span>
                  {weighted && <span className="text-sm font-medium">{unit}</span>}
                </button>
                <button type="button" onClick={() => log(i)} aria-label={`Log set ${i + 1}`} className="flex-none w-14 h-[52px] flex items-center justify-center">
                  <span className="w-[30px] h-[30px] rounded-full border-2 border-ring" />
                </button>
              </div>
            )
          })}
        </div>
      </main>

      <RestTimer rest={rest} caption={allDone ? 'Next exercise is up' : `${rest.done ? 'Go for set' : 'Rest, then set'} ${firstOpen + 1}`} />

      <footer className="flex-none flex gap-2 pt-2 px-4 border-t border-raised pb-safe">
        <button type="button" onClick={skip} className="flex-1 h-14 rounded-2xl border border-line-strong text-ink-soft text-base font-semibold">
          Skip exercise
        </button>
        <button
          type="button"
          onClick={isLast ? onFinish : () => go(1)}
          className={cx('flex-1 h-14 rounded-2xl text-lg font-extrabold', allDone ? 'bg-accent text-on-accent' : 'bg-control text-ink')}
        >
          {isLast ? 'Finish' : 'Next →'}
        </button>
      </footer>
      {showInfo && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60" onClick={() => setShowInfo(false)}>
          <div className="max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-bg border-t border-line-strong px-4 pt-3 pb-safe" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center h-12">
              <div className="flex-1 text-xl font-bold truncate">{ex.name}</div>
              <button type="button" aria-label="Close" onClick={() => setShowInfo(false)} className="w-12 h-12 -mr-3 flex items-center justify-center text-muted">
                <Icon name="close" />
              </button>
            </div>
            <div className="pb-4">
              <ExerciseInfoCard name={ex.name} />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
