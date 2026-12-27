import { db } from '../db/schema'
import { getExerciseInfo } from '../data/exerciseInfo'
import { toISODate, weekStartISO, fromISODate } from './dates'

/** Muscle groups shown in charts, in body order (top to bottom). */
export const MUSCLE_GROUPS = [
  'Chest',
  'Front delts',
  'Side delts',
  'Rear delts',
  'Traps',
  'Lats',
  'Mid back',
  'Lower back',
  'Biceps',
  'Triceps',
  'Forearms',
  'Abs',
  'Hip flexors',
  'Glutes',
  'Quads',
  'Hamstrings',
  'Adductors',
  'Calves',
] as const

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]

/** Muscle names used in exerciseInfo → chart group. Small helpers (rotator cuff) are left out. */
const TO_GROUP: Record<string, MuscleGroup | null> = {
  chest: 'Chest',
  'upper chest': 'Chest',
  'front delts': 'Front delts',
  shoulders: 'Front delts',
  'side delts': 'Side delts',
  'rear delts': 'Rear delts',
  'rotator cuff': null,
  'upper traps': 'Traps',
  'upper back & traps': 'Traps',
  'core & upper traps': 'Traps',
  lats: 'Lats',
  'mid back': 'Mid back',
  'mid back & traps': 'Mid back',
  'lower back': 'Lower back',
  'lower back & core': 'Lower back',
  biceps: 'Biceps',
  brachialis: 'Biceps',
  'triceps lateral head': 'Triceps',
  'triceps medial head': 'Triceps',
  'triceps long head': 'Triceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  'grip & forearms': 'Forearms',
  abs: 'Abs',
  obliques: 'Abs',
  'deep core': 'Abs',
  core: 'Abs',
  'hip flexors': 'Hip flexors',
  glutes: 'Glutes',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  adductors: 'Adductors',
  calves: 'Calves',
  'gastrocnemius (upper calf)': 'Calves',
  'soleus (lower calf)': 'Calves',
}

/** Share of one set that goes to each group (middle of the estimated range). */
export function groupShares(exerciseName: string): Partial<Record<MuscleGroup, number>> {
  const info = getExerciseInfo(exerciseName)
  const out: Partial<Record<MuscleGroup, number>> = {}
  if (!info) return out
  for (const [muscle, min, max] of info.muscles) {
    const g = TO_GROUP[muscle.toLowerCase()]
    if (!g) continue
    out[g] = (out[g] ?? 0) + (min + max) / 200
  }
  return out
}

export type GroupTotal = { group: MuscleGroup; sets: number }

function addSets(totals: Map<MuscleGroup, number>, exerciseName: string, sets: number) {
  for (const [g, share] of Object.entries(groupShares(exerciseName)) as [MuscleGroup, number][]) {
    totals.set(g, (totals.get(g) ?? 0) + sets * share)
  }
}

const round1 = (n: number) => Math.round(n * 10) / 10

/** Estimated sets per muscle for one training day's plan, biggest first. */
export async function dayMuscles(dayId: number): Promise<GroupTotal[]> {
  const plan = await db.dayExercises.where('dayId').equals(dayId).toArray()
  const exs = await db.exercises.bulkGet(plan.map((p) => p.exerciseId))
  const totals = new Map<MuscleGroup, number>()
  plan.forEach((p, i) => {
    const ex = exs[i]
    if (ex) addSets(totals, ex.name, p.sets)
  })
  return [...totals.entries()]
    .map(([group, sets]) => ({ group, sets: round1(sets) }))
    .filter((t) => t.sets >= 0.1)
    .sort((a, b) => b.sets - a.sets)
}

export type WeekRow = { weekStart: string; byGroup: Partial<Record<MuscleGroup, number>> }

/** Estimated sets per muscle for each of the last `weeks` weeks (oldest first), from logged sets. */
export async function weeklyMuscles(weeks = 8): Promise<WeekRow[]> {
  const starts: string[] = []
  const thisWeek = fromISODate(weekStartISO())
  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(thisWeek)
    d.setDate(d.getDate() - 7 * i)
    starts.push(toISODate(d))
  }
  const sessions = (await db.sessions.where('date').aboveOrEqual(starts[0]).toArray()).filter((s) => s.source === 'import' || s.endAt)
  const rows: WeekRow[] = starts.map((weekStart) => ({ weekStart, byGroup: {} }))
  const nameCache = new Map<number, string>()

  for (const s of sessions) {
    let w = -1
    starts.forEach((st, i) => {
      if (s.date >= st) w = i
    })
    if (w < 0) continue
    const totals = new Map<MuscleGroup, number>()
    const sets = await db.sets.where('sessionId').equals(s.id).toArray()
    for (const set of sets) {
      let name = nameCache.get(set.exerciseId)
      if (name === undefined) {
        name = (await db.exercises.get(set.exerciseId))?.name ?? ''
        nameCache.set(set.exerciseId, name)
      }
      addSets(totals, name, 1)
    }
    for (const [g, n] of totals) rows[w].byGroup[g] = round1((rows[w].byGroup[g] ?? 0) + n)
  }
  return rows
}
