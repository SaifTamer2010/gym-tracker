import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { db, type Session } from '../db/schema'
import { topWeight } from '../db/queries'
import { getActiveProgram, getNextDay } from '../logic/rotation'
import { formatDate, fromISODate, weekStartISO } from '../logic/dates'
import { fmtKg } from '../logic/progression'
import { ButtonLink, Card, Icon, RowLink, SectionLabel, TabBar, TabHeader, cx } from '../components/ui'

async function loadSessions() {
  const sessions = (await db.sessions.orderBy('date').reverse().toArray()).filter((s) => s.source === 'import' || s.endAt)
  const counts = new Map<number, { ex: number; sets: number }>()
  for (const s of sessions) {
    const ex = await db.sessionExercises.where('sessionId').equals(s.id).filter((x) => !x.skipped).count()
    const sets = await db.sets.where('sessionId').equals(s.id).count()
    counts.set(s.id, { ex, sets })
  }
  const program = await getActiveProgram()
  const next = program ? await getNextDay(program) : undefined
  return { sessions, counts, next }
}

async function loadExercises() {
  const exercises = await db.exercises.orderBy('name').toArray()
  const out: { id: number; name: string; sub: string; date: string }[] = []
  for (const e of exercises) {
    const se = await db.sessionExercises.where('[exerciseId+date]').between([e.id, ''], [e.id, '\uffff']).reverse().first()
    if (!se) continue
    const sets = (await db.sets.where('sessionExerciseId').equals(se.id).toArray()).sort((a, b) => a.setNo - b.setNo)
    const w = topWeight(sets)
    const vals = sets.map((s) => s.value).join('/')
    const unit = e.perHand ? 'kg/hand' : 'kg'
    out.push({ id: e.id, name: e.name, date: se.date, sub: e.timed ? `${vals} sec` : `${w != null ? `${fmtKg(w)} ${unit} · ` : ''}${vals}` })
  }
  return out
}

function groupSessions(sessions: Session[]) {
  const week = weekStartISO()
  const groups: { label: string; items: Session[] }[] = []
  for (const s of sessions) {
    const label = s.date >= week ? 'This week' : fromISODate(s.date).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
    const g = groups[groups.length - 1]
    if (g && g.label === label) g.items.push(s)
    else groups.push({ label, items: [s] })
  }
  return groups
}

export default function History({ tab = 'sessions' }: { tab?: 'sessions' | 'exercises' }) {
  const data = useLiveQuery(loadSessions, [])
  const exercises = useLiveQuery(() => (tab === 'exercises' ? loadExercises() : Promise.resolve(null)), [tab])

  const empty = data && data.sessions.length === 0

  return (
    <div className="screen">
      <TabHeader title="History" />
      {!empty && (
        <div className="flex-none px-4 pb-2">
          <div className="flex p-1 gap-1 rounded-[14px] bg-surface border border-line">
            {(['sessions', 'exercises'] as const).map((t) => (
              <Link
                key={t}
                to={t === 'sessions' ? '/history' : '/history/exercises'}
                replace
                className={cx('flex-1 h-12 rounded-[11px] text-base font-bold flex items-center justify-center no-underline capitalize', tab === t ? 'bg-control text-ink' : 'text-muted')}
              >
                {t}
              </Link>
            ))}
          </div>
        </div>
      )}
      <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3.5">
        {empty && (
          <div className="flex-1 flex flex-col justify-center gap-3.5">
            <span className="w-14 h-14 rounded-2xl bg-surface border border-line text-muted flex items-center justify-center">
              <Icon name="history" size={28} />
            </span>
            <h2 className="m-0 text-[28px] leading-[34px] font-extrabold tracking-[-0.6px]">No history yet</h2>
            <p className="m-0 text-base leading-[23px] text-muted">Finish a workout and it lands here, or bring in the sessions from your Google Sheet.</p>
            <div className="flex flex-col gap-2 mt-2">
              {data?.next && <ButtonLink to="/">Start {data.next.name}</ButtonLink>}
              <ButtonLink to="/import" variant="ghost">
                Import my Google Sheet
              </ButtonLink>
            </div>
          </div>
        )}

        {tab === 'sessions' &&
          data &&
          groupSessions(data.sessions).map((g) => (
            <div key={g.label} className="flex flex-col gap-3.5">
              <SectionLabel className="mt-1 -mb-1.5">{g.label}</SectionLabel>
              <Card>
                {g.items.map((s, i) => {
                  const c = data.counts.get(s.id)
                  return (
                    <RowLink
                      key={s.id}
                      to={`/session/${s.id}`}
                      last={i === g.items.length - 1}
                      title={
                        <>
                          {s.dayName || 'Session'}
                          {s.pain && <span className="ml-2 text-sm font-bold text-drop">pain</span>}
                        </>
                      }
                      sub={`${formatDate(s.date)} · ${c?.ex ?? 0} exercises, ${c?.sets ?? 0} sets`}
                    />
                  )
                })}
              </Card>
            </div>
          ))}

        {tab === 'exercises' && exercises && exercises.length > 0 && (
          <Card>
            {exercises.map((e, i) => (
              <RowLink key={e.id} to={`/exercise/${e.id}`} last={i === exercises.length - 1} title={e.name} sub={e.sub} />
            ))}
          </Card>
        )}
      </main>
      <TabBar />
    </div>
  )
}
