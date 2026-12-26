import { Link, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import { exerciseHistory } from '../db/queries'
import { formatDate } from '../logic/dates'
import { fmtKg } from '../logic/progression'
import { BackHeader, Card, Icon, SectionLabel, TabBar } from '../components/ui'
import ExerciseInfoCard from '../components/ExerciseInfoCard'

export default function ExerciseHistory() {
  const exerciseId = Number(useParams().exerciseId)
  const exercise = useLiveQuery(() => db.exercises.get(exerciseId), [exerciseId])
  const history = useLiveQuery(() => exerciseHistory(exerciseId, undefined, 200), [exerciseId])

  if (!exercise || !history) return <div className="screen" />
  const unit = exercise.perHand ? 'kg/hand' : 'kg'

  return (
    <div className="screen">
      <BackHeader title={exercise.name} />
      <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3.5">
        <ExerciseInfoCard name={exercise.name} />
        <SectionLabel className="mt-2">History</SectionLabel>
        <Card>
          {history.map((h, i) => {
            const older = history[i + 1]
            const wentUp = older && h.weight != null && older.weight != null && h.weight > older.weight
            return (
              <Link
                key={h.sessionExercise.id}
                to={`/session/${h.sessionId}`}
                className={`w-full min-h-[66px] py-2.5 pr-3.5 pl-4 flex items-center gap-3 text-ink no-underline ${i < history.length - 1 ? 'border-b border-line' : ''}`}
              >
                <div className="flex-1 min-w-0">
                  <div className="text-[17px] leading-[23px] font-semibold">
                    {exercise.timed ? `${h.values.join('/')} sec` : `${h.weight != null ? `${fmtKg(h.weight)} ${unit} · ` : ''}${h.values.join('/')}`}
                  </div>
                  <div className="mt-0.5 text-sm leading-[19px] text-muted">
                    {formatDate(h.date)}
                    {h.pain && <span className="text-drop font-semibold"> · pain</span>}
                  </div>
                </div>
                {wentUp && <span className="text-sm font-bold text-up">went up</span>}
                <span className="text-muted flex">
                  <Icon name="chevron" size={20} />
                </span>
              </Link>
            )
          })}
          {history.length === 0 && <div className="p-4 text-muted">Nothing logged yet.</div>}
        </Card>
      </main>
      <TabBar />
    </div>
  )
}
