import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router'
import { db } from '../db/schema'
import { loadWorkout, startSession } from '../db/queries'
import { getActiveProgram, getLastSession, getNextDay, getOpenSession } from '../logic/rotation'
import { formatDate, todayISO, weekStartISO } from '../logic/dates'
import { checkInDue, snoozeCheckIn } from '../logic/body'
import { dayMuscles } from '../logic/muscles'
import { DayMuscleBars } from '../components/MuscleCharts'
import { ButtonLink, Button, Card, Icon, TabBar, TabHeader, cx } from '../components/ui'

async function loadHome() {
  const program = await getActiveProgram()
  if (!program) return null
  const [nextDay, open, last] = await Promise.all([getNextDay(program), getOpenSession(), getLastSession(program)])
  const plan = nextDay ? (await db.dayExercises.where('dayId').equals(nextDay.id).toArray()).sort((a, b) => a.order - b.order) : []
  const names = (await db.exercises.bulkGet(plan.map((p) => p.exerciseId))).map((e) => e?.name ?? '')

  const weekStart = weekStartISO()
  const sessions = await db.sessions.where('date').aboveOrEqual(weekStart).toArray()
  const doneThisWeek = sessions.filter((s) => s.source === 'import' || s.endAt).length

  let lastSets = 0
  if (last) lastSets = await db.sets.where('sessionId').equals(last.id).count()

  let resume: { name: string; exerciseNo: number; total: number; nextUp: string; startedAt: string } | null = null
  if (open) {
    const items = await loadWorkout(open.id)
    const idx = items.findIndex((it) => !it.se.skipped && it.sets.length < it.plan.sets)
    const i = idx === -1 ? items.length - 1 : idx
    const it = items[i]
    resume = {
      name: open.dayName,
      exerciseNo: i + 1,
      total: items.length,
      nextUp: it ? `${it.exercise.name}, set ${Math.min(it.sets.length + 1, it.plan.sets)}` : '',
      startedAt: new Date(open.startAt!).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
    }
  }

  const checkIn = await checkInDue()
  const muscleDayId = open?.dayId ?? nextDay?.id
  const muscles = muscleDayId != null ? await dayMuscles(muscleDayId) : []

  return { program, nextDay, names, open, last, lastSets, doneThisWeek, perWeek: program.dayIds.length, resume, checkIn, muscles }
}

export default function Home() {
  const data = useLiveQuery(loadHome, [])
  const navigate = useNavigate()

  async function start() {
    if (!data?.nextDay) return
    const id = await startSession(data.nextDay.id)
    navigate(`/workout/${id}`)
  }

  const today = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

  return (
    <div className="screen">
      <TabHeader title="Today" right={today} />
      <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3.5">
        {data && (
          <>
            {data.checkIn && (
              <Card className="border-line-strong">
                <div className="p-4 flex flex-col gap-3">
                  <div>
                    <div className="text-[17px] font-bold">{data.checkIn.first ? 'Add your weight and height' : 'Monthly check-in'}</div>
                    <div className="mt-0.5 text-[15px] leading-[21px] text-muted">
                      {data.checkIn.first ? 'So the coach knows where you start.' : `Last one was ${data.checkIn.days} days ago.`} InBody results are optional.
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <ButtonLink to="/you/checkin" className="flex-1 min-h-[52px]">
                      Check in
                    </ButtonLink>
                    <Button variant="ghost" onClick={() => snoozeCheckIn()} className="min-h-[52px]">
                      Later
                    </Button>
                  </div>
                </div>
              </Card>
            )}

            <Card>
              <div role="img" aria-label={`${data.doneThisWeek} of ${data.perWeek} workouts done this week`} className="flex items-center py-[18px] px-4">
                <span className="flex-1 text-[17px] font-semibold">
                  This week <span className="font-extrabold">{data.doneThisWeek}/{data.perWeek}</span>
                </span>
                <span className="flex gap-2.5">
                  {Array.from({ length: data.perWeek }, (_, i) => (
                    <span key={i} className={cx('w-[18px] h-[18px] rounded-full', i < data.doneThisWeek ? 'bg-accent' : 'border-2 border-ring')} />
                  ))}
                </span>
              </div>
              {!data.last && <div className="px-4 pb-4 -mt-1 text-[15px] leading-[21px] text-muted">No sessions yet. Your last one will show up here.</div>}
            </Card>

            {data.last && (
              <Card>
                <Link to={`/session/${data.last.id}`} className="w-full min-h-[72px] py-2.5 pr-3.5 pl-4 flex items-center gap-3 text-ink no-underline">
                  <div className="flex-1 min-w-0">
                    <div className="text-[17px] leading-[23px] font-semibold">{data.last.dayName || 'Session'}</div>
                    <div className="mt-0.5 text-sm leading-[19px] text-muted">
                      Last session, {data.last.date === todayISO() ? 'today' : formatDate(data.last.date)} · {data.lastSets} sets
                    </div>
                  </div>
                  <span className="text-muted flex">
                    <Icon name="chevron" size={20} />
                  </span>
                </Link>
              </Card>
            )}

            {data.muscles.length > 0 && (
              <Card>
                <div className="p-4 flex flex-col gap-3">
                  <div>
                    <div className="text-[17px] font-bold">Muscles {data.open ? 'today' : `in ${data.nextDay?.name ?? 'next workout'}`}</div>
                    <div className="text-sm text-muted">Sets per muscle, estimated from the exercise split</div>
                  </div>
                  <DayMuscleBars totals={data.muscles} />
                </div>
              </Card>
            )}

            <div className="flex-1" />

            {data.resume && data.open ? (
              <section className="flex-none rounded-3xl bg-surface border border-line-strong">
                <div className="pt-5 px-[18px] pb-[18px]">
                  <div className="text-[15px] font-semibold text-muted">In progress, started {data.resume.startedAt}</div>
                  <div className="mt-1 text-5xl leading-[54px] font-extrabold tracking-[-1.8px]">{data.resume.name}</div>
                  <div className="text-lg leading-[25px] text-muted">
                    Exercise {data.resume.exerciseNo} of {data.resume.total}
                  </div>
                  {data.resume.nextUp && <div className="mt-3.5 mb-[18px] text-base leading-[25px] text-ink-soft">Next up: {data.resume.nextUp}</div>}
                  <div className="flex flex-col gap-2">
                    <ButtonLink to={`/workout/${data.open.id}`} className="min-h-[72px] text-[22px] rounded-[18px]">
                      Resume
                    </ButtonLink>
                    <ButtonLink to={`/summary/${data.open.id}`} variant="ghost" className="min-h-[52px]">
                      End session
                    </ButtonLink>
                  </div>
                </div>
              </section>
            ) : data.nextDay ? (
              <section className="flex-none rounded-3xl bg-surface border border-line-strong">
                <div className="pt-5 px-[18px] pb-[18px]">
                  <div className="text-[15px] font-semibold text-muted">{data.last ? 'Next workout' : 'First workout'}</div>
                  <div className="mt-1 text-5xl leading-[54px] font-extrabold tracking-[-1.8px]">{data.nextDay.name}</div>
                  <div className="text-lg leading-[25px] text-muted">{data.names.length} exercises</div>
                  {data.last ? (
                    <div className="mt-3.5 mb-[18px] text-base leading-[25px] text-ink-soft">
                      {data.names.map((n, i) => (
                        <div key={i}>{n}</div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-3.5 mb-[18px] text-base leading-[23px] text-ink-soft">No history to pre-fill, so pick a weight you can lift for 8 clean reps.</div>
                  )}
                  <Button onClick={start} className="w-full min-h-[72px] text-[22px] rounded-[18px]">
                    Start
                  </Button>
                </div>
              </section>
            ) : (
              <Card>
                <div className="p-4 text-muted">
                  Your program has no training days. <Link to="/program" className="text-ink">Open Program</Link>
                </div>
              </Card>
            )}
          </>
        )}
      </main>
      <TabBar />
    </div>
  )
}
