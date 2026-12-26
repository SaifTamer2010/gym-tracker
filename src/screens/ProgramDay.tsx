import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate, useParams } from 'react-router'
import { db } from '../db/schema'
import { BackHeader, ButtonLink, Footer, Icon, cx } from '../components/ui'

async function load(dayId: number) {
  const day = await db.days.get(dayId)
  const plan = (await db.dayExercises.where('dayId').equals(dayId).toArray()).sort((a, b) => a.order - b.order)
  const exercises = await db.exercises.bulkGet(plan.map((p) => p.exerciseId))
  return { day, rows: plan.map((p, i) => ({ p, ex: exercises[i] })) }
}

export default function ProgramDay() {
  const dayId = Number(useParams().dayId)
  const data = useLiveQuery(() => load(dayId), [dayId])
  const navigate = useNavigate()
  if (!data?.day) return <div className="screen" />
  const day = data.day

  async function rename() {
    const name = prompt('Rename this day', day.name)?.trim()
    if (name && name !== day.name) await db.days.update(day.id, { name })
  }

  async function removeDay() {
    if (!confirm(`Delete ${day.name} from your program? Past workouts stay in History.`)) return
    await db.transaction('rw', db.days, db.dayExercises, db.programs, async () => {
      await db.dayExercises.where('dayId').equals(day.id).delete()
      const program = await db.programs.get(day.programId)
      if (program) await db.programs.update(program.id, { dayIds: program.dayIds.filter((id) => id !== day.id) })
      await db.days.delete(day.id)
    })
    navigate('/program', { replace: true })
  }

  async function move(i: number, d: number) {
    const rows = data!.rows
    const j = i + d
    if (j < 0 || j >= rows.length) return
    await db.transaction('rw', db.dayExercises, async () => {
      const order = rows.map((r) => r.p.id)
      ;[order[i], order[j]] = [order[j], order[i]]
      for (const [k, id] of order.entries()) await db.dayExercises.update(id, { order: k })
    })
  }

  return (
    <div className="screen">
      <BackHeader title={data.day.name} sub={`${data.rows.length} exercises`} to="/program" />
      <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3.5">
        <section className="flex-none rounded-[18px] bg-surface border border-line overflow-hidden">
          {data.rows.map(({ p, ex }, i) => (
            <div key={p.id} className={cx('flex items-center min-h-[66px] pl-1', i < data.rows.length - 1 && 'border-b border-line')}>
              <div className="flex flex-col">
                <button type="button" aria-label={`Move ${ex?.name} up`} disabled={i === 0} onClick={() => move(i, -1)} className="w-11 h-8 flex items-center justify-center text-muted disabled:opacity-25">
                  <Icon name="down" size={20} className="rotate-180" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${ex?.name} down`}
                  disabled={i === data.rows.length - 1}
                  onClick={() => move(i, 1)}
                  className="w-11 h-8 flex items-center justify-center text-muted disabled:opacity-25"
                >
                  <Icon name="down" size={20} />
                </button>
              </div>
              <Link to={`/program/day/${dayId}/item/${p.id}`} className="flex-1 min-w-0 flex items-center gap-3 py-2.5 pr-3.5 pl-1 text-ink no-underline">
                <div className="flex-1 min-w-0">
                  <div className="text-[17px] leading-[23px] font-semibold truncate">{ex?.name}</div>
                  <div className="mt-0.5 text-sm leading-[19px] text-muted">
                    {p.sets} × {p.repMin === p.repMax ? p.repMin : `${p.repMin}–${p.repMax}`}
                    {ex?.timed ? ' sec' : ''} · rest {Math.floor(p.restSec / 60)}:{String(p.restSec % 60).padStart(2, '0')}
                  </div>
                </div>
                <span className="text-muted flex">
                  <Icon name="chevron" size={20} />
                </span>
              </Link>
            </div>
          ))}
          {data.rows.length === 0 && <div className="p-4 text-muted">No exercises yet.</div>}
        </section>
        <div className="flex gap-5 mt-1">
          <button type="button" onClick={rename} className="text-[15px] font-semibold text-muted underline underline-offset-4">
            Rename day
          </button>
          <button type="button" onClick={removeDay} className="text-[15px] font-semibold text-drop underline underline-offset-4">
            Delete day
          </button>
        </div>
      </main>
      <Footer>
        <ButtonLink to={`/program/day/${dayId}/pick`} variant="secondary">
          <Icon name="plus" size={22} /> Add exercise
        </ButtonLink>
      </Footer>
    </div>
  )
}
