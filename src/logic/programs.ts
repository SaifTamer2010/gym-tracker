import { db, setMeta, type DayExercise, type Program, type TrainingDay } from '../db/schema'

export const MAX_PROGRAMS = 3

export function listPrograms() {
  return db.programs.orderBy('id').toArray()
}

export function setActiveProgram(id: number) {
  return setMeta('activeProgramId', id)
}

/** New program, empty or a copy of another one (days and exercises). Becomes the active one. */
export async function createProgram(name: string, copyFromId: number | null) {
  return db.transaction('rw', [db.programs, db.days, db.dayExercises, db.meta], async () => {
    if ((await db.programs.count()) >= MAX_PROGRAMS) throw new Error(`You can have up to ${MAX_PROGRAMS} programs.`)
    const programId = (await db.programs.add({ name, dayIds: [] } as never)) as number
    const dayIds: number[] = []
    const source = copyFromId != null ? await db.programs.get(copyFromId) : undefined
    for (const oldDayId of source?.dayIds ?? []) {
      const day = await db.days.get(oldDayId)
      if (!day) continue
      const { id: _d, ...dayRest } = day as TrainingDay
      const newDayId = (await db.days.add({ ...dayRest, programId } as never)) as number
      dayIds.push(newDayId)
      const rows = await db.dayExercises.where('dayId').equals(oldDayId).toArray()
      for (const row of rows) {
        const { id: _r, ...rowRest } = row as DayExercise
        await db.dayExercises.add({ ...rowRest, dayId: newDayId } as never)
      }
    }
    await db.programs.update(programId, { dayIds })
    await setMeta('activeProgramId', programId)
    return programId
  })
}

export function renameProgram(id: number, name: string) {
  return db.programs.update(id, { name })
}

/** Deletes the program's days and plan. Past workouts stay in History. */
export async function deleteProgram(program: Program) {
  await db.transaction('rw', [db.programs, db.days, db.dayExercises, db.meta], async () => {
    if ((await db.programs.count()) <= 1) throw new Error('You need at least one program.')
    for (const dayId of program.dayIds) {
      await db.dayExercises.where('dayId').equals(dayId).delete()
      await db.days.delete(dayId)
    }
    await db.programs.delete(program.id)
    const active = await db.meta.get('activeProgramId')
    if (active?.value === program.id) {
      const next = await db.programs.orderBy('id').first()
      if (next) await setMeta('activeProgramId', next.id)
    }
  })
}
