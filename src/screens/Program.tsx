import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router'
import { db } from '../db/schema'
import { getActiveProgram, getNextDay } from '../logic/rotation'
import { Button, Icon, TabBar, TabHeader } from '../components/ui'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

async function load() {
  const program = await getActiveProgram()
  if (!program) return null
  const next = await getNextDay(program)
  const days = []
  for (const id of program.dayIds) {
    const day = await db.days.get(id)
    if (!day) continue
    const plan = (await db.dayExercises.where('dayId').equals(id).toArray()).sort((a, b) => a.order - b.order)
    const names = (await db.exercises.bulkGet(plan.map((p) => p.exerciseId))).map((e) => e?.name ?? '')
    days.push({ day, names })
  }
  return { program, days, nextId: next?.id }
}

export default function Program() {
  const data = useLiveQuery(load, [])
  const navigate = useNavigate()

  async function addDay() {
    if (!data) return
    const name = prompt('Name this day', `Day ${data.days.length + 1}`)?.trim()
    if (!name) return
    const program = data.program
    const dayId = await db.transaction('rw', db.days, db.programs, async () => {
      const id = (await db.days.add({ programId: program.id, name, weekday: -1 } as never)) as number
      const fresh = await db.programs.get(program.id)
      await db.programs.update(program.id, { dayIds: [...(fresh?.dayIds ?? []), id] })
      return id
    })
    navigate(`/program/day/${dayId}`)
  }

  return (
    <div className="screen">
      <TabHeader title="Program" />
      <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3.5">
        {data && (
          <Link to="/programs" className="flex-none flex items-center gap-3 min-h-[64px] py-2.5 pr-3.5 pl-4 rounded-[18px] bg-surface border border-line-strong text-ink no-underline">
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-muted">Active program</div>
              <div className="text-[19px] leading-6 font-extrabold truncate">{data.program.name}</div>
            </div>
            <span className="text-[15px] font-semibold text-muted">Change</span>
            <Icon name="chevron" size={20} className="text-muted" />
          </Link>
        )}
        {data && data.days.length > 0 && <div className="text-sm text-muted -mt-1">Days rotate in this order, whatever the weekday.</div>}
        {data?.days.map(({ day, names }) => {
          const shown = names.slice(0, 4).join(', ')
          const more = names.length - 4
          return (
            <Link
              key={day.id}
              to={`/program/day/${day.id}`}
              className="flex-none flex items-center gap-3 py-4 pr-3.5 pl-[18px] min-h-[128px] rounded-[20px] bg-surface border border-line text-ink no-underline"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[28px] leading-8 font-extrabold tracking-[-0.8px]">{day.name}</span>
                  {data.nextId === day.id && <span className="px-2 py-0.5 rounded-md bg-accent text-on-accent text-xs font-extrabold">NEXT</span>}
                </div>
                {WEEKDAYS[day.weekday] && <div className="mt-0.5 text-sm font-semibold text-muted">{WEEKDAYS[day.weekday]}</div>}
                <div className="mt-2 text-[15px] leading-[21px] text-ink-soft">
                  {names.length} exercises: {shown}
                  {more > 0 ? ` and ${more} more` : ''}
                </div>
              </div>
              <span className="text-muted flex">
                <Icon name="chevron" size={22} />
              </span>
            </Link>
          )
        })}
        {data && data.days.length === 0 && (
          <div className="text-[15px] leading-[21px] text-muted">No training days yet. Add your first day, like “Push”, “Upper A” or “Leg day”, then add its exercises.</div>
        )}
        {data && (
          <Button variant={data.days.length ? 'secondary' : 'primary'} onClick={addDay}>
            <Icon name="plus" size={22} /> Add day
          </Button>
        )}
      </main>
      <TabBar />
    </div>
  )
}
