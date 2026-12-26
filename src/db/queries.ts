import { db, type DayExercise, type Exercise, type SessionExercise, type SetEntry } from './schema'
import type { PastSession } from '../logic/progression'
import { todayISO } from '../logic/dates'

export interface PastEntry extends PastSession {
  date: string
  sessionId: number
  sessionExercise: SessionExercise
  sets: SetEntry[]
}

/** Past sessions of one exercise, newest first, skipping `excludeSessionId`. */
export async function exerciseHistory(exerciseId: number, excludeSessionId?: number, limit = 20): Promise<PastEntry[]> {
  const ses = await db.sessionExercises
    .where('[exerciseId+date]')
    .between([exerciseId, ''], [exerciseId, '\uffff'])
    .reverse()
    .toArray()
  const out: PastEntry[] = []
  for (const se of ses) {
    if (se.sessionId === excludeSessionId) continue
    const session = await db.sessions.get(se.sessionId)
    if (!session) continue
    if (session.source === 'app' && !session.endAt) continue
    const sets = (await db.sets.where('sessionExerciseId').equals(se.id).toArray()).sort((a, b) => a.setNo - b.setNo)
    if (sets.length === 0 && se.skipped) continue
    out.push({
      date: se.date,
      sessionId: se.sessionId,
      sessionExercise: se,
      sets,
      weight: topWeight(sets),
      values: sets.map((s) => s.value),
      pain: session.pain,
      note: se.userNote,
    })
    if (out.length >= limit) break
  }
  return out
}

/** The working weight: the most common weight across sets (ties → heaviest). */
export function topWeight(sets: SetEntry[]): number | null {
  const counts = new Map<number, number>()
  for (const s of sets) if (s.weightKg != null) counts.set(s.weightKg, (counts.get(s.weightKg) ?? 0) + 1)
  let best: number | null = null
  let bestCount = 0
  for (const [w, c] of counts) if (c > bestCount || (c === bestCount && best != null && w > best)) [best, bestCount] = [w, c]
  return best
}

/** Starts a session for a training day, with one row per planned exercise. */
export async function startSession(dayId: number) {
  const day = await db.days.get(dayId)
  if (!day) throw new Error('Unknown day')
  const plan = (await db.dayExercises.where('dayId').equals(dayId).toArray()).sort((a, b) => a.order - b.order)
  const date = todayISO()
  return db.transaction('rw', [db.sessions, db.sessionExercises], async () => {
    const sessionId = (await db.sessions.add({
      dayId,
      dayName: day.name,
      date,
      startAt: Date.now(),
      feeling: '',
      pain: false,
      source: 'app',
    } as never)) as number
    for (const [i, p] of plan.entries()) {
      await db.sessionExercises.add({
        sessionId,
        exerciseId: p.exerciseId,
        date,
        order: i,
        plannedSets: p.sets,
        userNote: '',
        trainerNote: '',
        skipped: false,
      } as never)
    }
    return sessionId
  })
}

/** Deletes a session with all its rows. */
export async function deleteSession(sessionId: number) {
  await db.transaction('rw', [db.sessions, db.sessionExercises, db.sets], async () => {
    await db.sets.where('sessionId').equals(sessionId).delete()
    await db.sessionExercises.where('sessionId').equals(sessionId).delete()
    await db.sessions.delete(sessionId)
  })
}

export interface WorkoutItem {
  se: SessionExercise
  exercise: Exercise
  plan: Pick<DayExercise, 'sets' | 'repMin' | 'repMax' | 'restSec'>
  sets: SetEntry[]
}

/** Everything the workout screen needs for one session. */
export async function loadWorkout(sessionId: number): Promise<WorkoutItem[]> {
  const session = await db.sessions.get(sessionId)
  if (!session) return []
  const ses = (await db.sessionExercises.where('sessionId').equals(sessionId).toArray()).sort((a, b) => a.order - b.order)
  const plans = session.dayId != null ? await db.dayExercises.where('dayId').equals(session.dayId).toArray() : []
  const sets = await db.sets.where('sessionId').equals(sessionId).toArray()
  const items: WorkoutItem[] = []
  for (const se of ses) {
    const exercise = await db.exercises.get(se.exerciseId)
    if (!exercise) continue
    const p = plans.find((d) => d.exerciseId === se.exerciseId)
    items.push({
      se,
      exercise,
      plan: p ?? { sets: se.plannedSets || 3, repMin: 8, repMax: 12, restSec: 90 },
      sets: sets.filter((s) => s.sessionExerciseId === se.id).sort((a, b) => a.setNo - b.setNo),
    })
  }
  return items
}
