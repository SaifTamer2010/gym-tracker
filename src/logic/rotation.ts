import { db, getMeta, type Program, type Session, type TrainingDay } from '../db/schema'

export async function getActiveProgram(): Promise<Program | undefined> {
  const id = await getMeta<number | null>('activeProgramId', null)
  if (id != null) {
    const p = await db.programs.get(id)
    if (p) return p
  }
  return db.programs.toCollection().first()
}

/** Session started in the app and not finished yet. */
export async function getOpenSession(): Promise<Session | undefined> {
  const list = (await db.sessions.toArray()).filter((s) => s.source === 'app')
  return list.filter((s) => s.startAt && !s.endAt).sort((a, b) => (b.startAt ?? 0) - (a.startAt ?? 0))[0]
}

/** Latest finished (or imported) session that belongs to the program. */
export async function getLastSession(program?: Program): Promise<Session | undefined> {
  const sessions = await db.sessions.orderBy('date').reverse().toArray()
  const done = sessions.filter((s) => s.source === 'import' || s.endAt)
  done.sort((a, b) => (a.date === b.date ? (b.endAt ?? b.id) - (a.endAt ?? a.id) : a.date < b.date ? 1 : -1))
  if (!program) return done[0]
  return done.find((s) => s.dayId != null && program.dayIds.includes(s.dayId)) ?? done[0]
}

/** Next day in the rotation: the one after the last finished session's day. */
export async function getNextDay(program: Program): Promise<TrainingDay | undefined> {
  const days = await db.days.bulkGet(program.dayIds)
  const ordered = days.filter((d): d is TrainingDay => !!d)
  if (ordered.length === 0) return undefined
  const last = await getLastSession(program)
  if (!last || last.dayId == null) return ordered[0]
  const i = ordered.findIndex((d) => d.id === last.dayId)
  return ordered[(i + 1) % ordered.length] ?? ordered[0]
}
