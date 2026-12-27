import Dexie, { type EntityTable } from 'dexie'

export type Equipment = 'dumbbell' | 'machine' | 'cable' | 'barbell' | 'bodyweight'

export interface Program {
  id: number
  name: string
  /** Training day ids in rotation order. */
  dayIds: number[]
}

export interface TrainingDay {
  id: number
  programId: number
  name: string
  /** 0 = Sunday … 6 = Saturday. Display only; rotation ignores it. */
  weekday: number
}

export interface Exercise {
  id: number
  name: string
  equipment: Equipment
  /** Smallest weight jump in kg. */
  weightStep: number
  /** Weight is per hand (dumbbells, single-arm). */
  perHand: boolean
  /** Sets are held for seconds, not counted in reps. */
  timed: boolean
  /** Standing note from the lifter, shown every time. */
  userNote: string
  /** Note from the AI coach, shown in the workout until dismissed. */
  aiNote?: string
  /** Weight the AI coach suggested; used for pre-fill until the exercise is logged again. */
  aiWeight?: { kg: number; at: number }
}

export interface DayExercise {
  id: number
  dayId: number
  exerciseId: number
  order: number
  sets: number
  repMin: number
  repMax: number
  restSec: number
}

export interface Session {
  id: number
  dayId: number | null
  dayName: string
  /** YYYY-MM-DD */
  date: string
  startAt?: number
  endAt?: number
  feeling: string
  pain: boolean
  source: 'app' | 'import'
}

export interface SessionExercise {
  id: number
  sessionId: number
  exerciseId: number
  date: string
  order: number
  /** Planned sets for this session (for the missing-sets flag). */
  plannedSets: number
  userNote: string
  trainerNote: string
  skipped: boolean
}

export interface SetEntry {
  id: number
  sessionExerciseId: number
  sessionId: number
  exerciseId: number
  setNo: number
  weightKg: number | null
  /** Reps, or seconds for timed exercises. */
  value: number
}

/** Monthly body check-in. InBody fields are optional. */
export interface BodyEntry {
  id: number
  /** YYYY-MM-DD */
  date: string
  weightKg: number
  heightCm: number | null
  fatPct?: number | null
  muscleKg?: number | null
  waterPct?: number | null
  boneKg?: number | null
  visceral?: number | null
  bmr?: number | null
}

export type GoalKind = 'lose' | 'muscle' | 'strength' | 'fit'

export interface Goal {
  kind: GoalKind
  targetKg: number | null
  note: string
}

export interface Meta {
  key: string
  value: unknown
}

export const db = new Dexie('gym-tracker') as Dexie & {
  programs: EntityTable<Program, 'id'>
  days: EntityTable<TrainingDay, 'id'>
  exercises: EntityTable<Exercise, 'id'>
  dayExercises: EntityTable<DayExercise, 'id'>
  sessions: EntityTable<Session, 'id'>
  sessionExercises: EntityTable<SessionExercise, 'id'>
  sets: EntityTable<SetEntry, 'id'>
  meta: EntityTable<Meta, 'key'>
  body: EntityTable<BodyEntry, 'id'>
}

db.version(1).stores({
  programs: '++id',
  days: '++id, programId',
  exercises: '++id, &name',
  dayExercises: '++id, dayId, exerciseId',
  sessions: '++id, date, dayId, [date+dayName]',
  sessionExercises: '++id, sessionId, exerciseId, [exerciseId+date]',
  sets: '++id, sessionExerciseId, sessionId, exerciseId',
  meta: 'key',
})

db.version(2).stores({
  body: '++id, date',
})

export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const row = await db.meta.get(key)
  return row ? (row.value as T) : fallback
}

export function setMeta(key: string, value: unknown) {
  return db.meta.put({ key, value })
}

export const ALL_TABLES = [
  'programs',
  'days',
  'exercises',
  'dayExercises',
  'sessions',
  'sessionExercises',
  'sets',
  'meta',
  'body',
] as const
