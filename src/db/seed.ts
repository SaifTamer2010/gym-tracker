import { db, setMeta, type Equipment } from './schema'

type ExDef = [name: string, equipment: Equipment, perHand?: boolean, timed?: boolean]

const EXERCISES: ExDef[] = [
  ['Incline DB press', 'dumbbell', true],
  ['Lat pulldown', 'cable'],
  ['Shoulder press machine', 'machine'],
  ['Seated cable row', 'cable'],
  ['Lateral raises', 'dumbbell', true],
  ['Rope pushdown', 'cable'],
  ['DB curls', 'dumbbell', true],
  ['Leg press', 'machine'],
  ['DB Romanian deadlift', 'dumbbell', true],
  ['Leg extension', 'machine'],
  ['Hamstring curl', 'machine'],
  ['Calf raises', 'machine'],
  ['Plank', 'bodyweight', false, true],
  ['Flat DB press', 'dumbbell', true],
  ['T-bar row', 'machine'],
  ['Single-arm low row', 'cable', true],
  ['Butterfly', 'machine'],
  ['Face pulls', 'cable'],
  ['Preacher curl', 'dumbbell'],
  ['Overhead triceps extension', 'cable'],
  ['Hack squat', 'machine'],
  ['Hip thrust', 'machine'],
  ['Walking lunges', 'dumbbell', true],
  ['Lying hamstring curl', 'machine'],
  ['Hanging knee raises', 'bodyweight'],
  ['Barbell bench press', 'barbell'],
  ['Pull-up', 'bodyweight'],
  ['Deadlift', 'barbell'],
  ['Overhead press', 'barbell'],
  ['Back squat', 'barbell'],
]

/** Big compound lifts get 2 min rest, the rest 90 sec. */
const BIG_LIFTS = new Set([
  'Incline DB press',
  'Lat pulldown',
  'Shoulder press machine',
  'Seated cable row',
  'Leg press',
  'DB Romanian deadlift',
  'Flat DB press',
  'T-bar row',
  'Hack squat',
  'Hip thrust',
])

type Row = [exercise: string, sets: number, repMin: number, repMax: number]

const DAYS: { name: string; weekday: number; rows: Row[] }[] = [
  {
    name: 'Upper A',
    weekday: 6,
    rows: [
      ['Incline DB press', 3, 8, 12],
      ['Lat pulldown', 3, 8, 12],
      ['Shoulder press machine', 3, 8, 12],
      ['Seated cable row', 3, 10, 12],
      ['Lateral raises', 2, 12, 15],
      ['Rope pushdown', 2, 10, 15],
      ['DB curls', 2, 10, 15],
    ],
  },
  {
    name: 'Lower A',
    weekday: 0,
    rows: [
      ['Leg press', 3, 8, 12],
      ['DB Romanian deadlift', 3, 8, 12],
      ['Leg extension', 2, 12, 15],
      ['Hamstring curl', 2, 10, 15],
      ['Calf raises', 3, 10, 15],
      ['Plank', 3, 30, 60],
    ],
  },
  {
    name: 'Upper B',
    weekday: 2,
    rows: [
      ['Flat DB press', 3, 8, 12],
      ['T-bar row', 3, 8, 12],
      ['Single-arm low row', 2, 10, 12],
      ['Butterfly', 2, 12, 15],
      ['Face pulls', 2, 12, 15],
      ['Preacher curl', 2, 10, 12],
      ['Overhead triceps extension', 2, 10, 12],
    ],
  },
  {
    name: 'Lower B',
    weekday: 4,
    rows: [
      ['Hack squat', 3, 8, 12],
      ['Hip thrust', 3, 10, 12],
      ['Walking lunges', 2, 10, 10],
      ['Lying hamstring curl', 2, 10, 15],
      ['Calf raises', 3, 12, 15],
      ['Hanging knee raises', 2, 10, 15],
    ],
  },
]

export function defaultStep(equipment: Equipment) {
  return equipment === 'dumbbell' ? 2.5 : equipment === 'bodyweight' ? 0 : 5
}

/** Loads the default Upper/Lower program. Never loads any history. */
export async function seedDefaultProgram() {
  await db.transaction('rw', [db.programs, db.days, db.exercises, db.dayExercises, db.meta], async () => {
    if ((await db.programs.count()) > 0) return

    const exIds = new Map<string, number>()
    for (const [name, equipment, perHand = false, timed = false] of EXERCISES) {
      const existing = await db.exercises.where('name').equals(name).first()
      if (existing) {
        exIds.set(name, existing.id)
        continue
      }
      const id = await db.exercises.add({
        name,
        equipment,
        weightStep: defaultStep(equipment),
        perHand,
        timed,
        userNote: '',
      } as never)
      exIds.set(name, id as number)
    }

    const programId = (await db.programs.add({ name: 'Upper/Lower 4-day', dayIds: [] } as never)) as number
    const dayIds: number[] = []
    for (const day of DAYS) {
      const dayId = (await db.days.add({ programId, name: day.name, weekday: day.weekday } as never)) as number
      dayIds.push(dayId)
      for (const [i, [exercise, sets, repMin, repMax]] of day.rows.entries()) {
        const timed = exercise === 'Plank'
        await db.dayExercises.add({
          dayId,
          exerciseId: exIds.get(exercise)!,
          order: i,
          sets,
          repMin,
          repMax,
          restSec: timed ? 60 : BIG_LIFTS.has(exercise) ? 120 : 90,
        } as never)
      }
    }
    await db.programs.update(programId, { dayIds })
    await setMeta('activeProgramId', programId)
  })
}

/** "Make my own program": the exercise library and an empty program, no days yet. */
export async function seedEmptyProgram() {
  await db.transaction('rw', [db.programs, db.exercises, db.meta], async () => {
    if ((await db.programs.count()) > 0) return
    for (const [name, equipment, perHand = false, timed = false] of EXERCISES) {
      if (await db.exercises.where('name').equals(name).count()) continue
      await db.exercises.add({ name, equipment, weightStep: defaultStep(equipment), perHand, timed, userNote: '' } as never)
    }
    const programId = (await db.programs.add({ name: 'My program', dayIds: [] } as never)) as number
    await setMeta('activeProgramId', programId)
  })
}

/** Adds library exercises that came out after this phone was set up. */
export async function ensureLibrary() {
  await db.transaction('rw', db.exercises, async () => {
    for (const [name, equipment, perHand = false, timed = false] of EXERCISES) {
      if (await db.exercises.where('name').equals(name).count()) continue
      await db.exercises.add({ name, equipment, weightStep: defaultStep(equipment), perHand, timed, userNote: '' } as never)
    }
  })
}
