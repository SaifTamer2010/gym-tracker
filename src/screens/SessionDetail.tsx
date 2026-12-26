import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import { deleteSession, loadWorkout } from '../db/queries'
import { formatDate } from '../logic/dates'
import { fmtKg } from '../logic/progression'
import { BackHeader, Button, Card, Footer, SectionLabel } from '../components/ui'

export default function SessionDetail() {
  const sessionId = Number(useParams().sessionId)
  const navigate = useNavigate()
  const session = useLiveQuery(() => db.sessions.get(sessionId), [sessionId])
  const items = useLiveQuery(() => loadWorkout(sessionId), [sessionId])
  const [notes, setNotes] = useState<Record<number, string>>({})
  const [saved, setSaved] = useState(false)

  if (!session || !items) return <div className="screen" />
  const dirty = Object.keys(notes).length > 0

  async function save() {
    await db.transaction('rw', db.sessionExercises, async () => {
      for (const [id, text] of Object.entries(notes)) await db.sessionExercises.update(Number(id), { trainerNote: text.trim() })
    })
    setNotes({})
    setSaved(true)
    setTimeout(() => setSaved(false), 1800)
  }

  async function remove() {
    if (!confirm('Delete this session and all its sets?')) return
    await deleteSession(sessionId)
    navigate('/history', { replace: true })
  }

  return (
    <div className="screen">
      <BackHeader title={session.dayName || 'Session'} sub={formatDate(session.date)} />
      <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3.5">
        {(session.feeling || session.pain) && (
          <Card>
            <div className="py-3 px-4">
              <div className="text-sm font-semibold text-muted">Me</div>
              <div className="mt-0.5 text-[17px] leading-6">
                {session.pain && <span className="font-bold text-drop">Pain flagged. </span>}
                {session.feeling}
              </div>
            </div>
          </Card>
        )}

        {items.map((it) => {
          const unit = it.exercise.perHand ? 'kg/hand' : 'kg'
          const weights = [...new Set(it.sets.map((s) => s.weightKg).filter((w) => w != null))] as number[]
          const missing = it.plan.sets - it.sets.length
          const value = notes[it.se.id] ?? it.se.trainerNote
          return (
            <Card key={it.se.id}>
              <div className="pt-3 px-4 pb-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[17px] leading-[23px] font-semibold">{it.exercise.name}</span>
                  <span className="text-sm text-muted flex-none">
                    {it.exercise.timed ? 'sec' : weights.length ? `${weights.map(fmtKg).join(' / ')} ${unit}` : ''}
                  </span>
                </div>
                <div className="mt-2 flex gap-2 flex-wrap">
                  {it.se.skipped && it.sets.length === 0 ? (
                    <span className="text-[15px] font-semibold text-drop">Skipped</span>
                  ) : (
                    it.sets.map((s) => (
                      <span key={s.id} className="min-w-12 h-10 px-2 rounded-[11px] bg-raised flex items-center justify-center text-lg font-extrabold">
                        {s.value}
                      </span>
                    ))
                  )}
                  {missing > 0 && it.sets.length > 0 && (
                    <span className="h-10 flex items-center text-sm font-semibold text-drop">
                      {missing === 1 ? `set ${it.plan.sets} missing` : `${missing} sets missing`}
                    </span>
                  )}
                </div>
                {it.se.userNote && <div className="mt-2 text-[15px] leading-5 text-ink-soft">Me: {it.se.userNote}</div>}
              </div>
              <label className="block px-4 pt-2 pb-3 border-t border-line mt-2">
                <span className="text-sm font-semibold text-muted">Trainer note</span>
                <textarea
                  rows={2}
                  value={value}
                  onChange={(e) => setNotes({ ...notes, [it.se.id]: e.target.value })}
                  placeholder="Shown next time you do this exercise"
                  className="block w-full mt-0.5 p-0 resize-none border-0 bg-transparent text-ink text-base leading-[22px] font-medium outline-none"
                />
              </label>
            </Card>
          )
        })}

        <button type="button" onClick={remove} className="self-start mt-2 text-[15px] font-semibold text-drop underline underline-offset-4">
          Delete session
        </button>
        <SectionLabel className="text-sm font-medium">Trainer notes show up on the workout screen the next time you do each exercise.</SectionLabel>
      </main>
      {(dirty || saved) && (
        <Footer>
          <Button variant={saved ? 'secondary' : 'primary'} onClick={save} disabled={saved}>
            {saved ? 'Saved' : 'Save trainer notes'}
          </Button>
        </Footer>
      )}
    </div>
  )
}
