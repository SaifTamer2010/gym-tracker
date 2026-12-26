import { db, getMeta, setMeta, type BodyEntry, type Goal, type GoalKind } from '../db/schema'
import { fromISODate } from './dates'

export const CHECK_IN_DAYS = 30
const SNOOZE_DAYS = 3

export const GOAL_LABEL: Record<GoalKind, string> = {
  lose: 'Lose fat',
  muscle: 'Build muscle',
  strength: 'Get stronger',
  fit: 'Stay fit',
}

export type Sex = 'male' | 'female'

export function getSex() {
  return getMeta<Sex | null>('sex', null)
}

export function saveSex(sex: Sex) {
  return setMeta('sex', sex)
}

export function getGoal() {
  return getMeta<Goal | null>('goal', null)
}

export function saveGoal(goal: Goal) {
  return setMeta('goal', goal)
}

/** Newest first. */
export async function bodyEntries() {
  return (await db.body.orderBy('date').reverse().toArray()).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
}

export function bmi(e: Pick<BodyEntry, 'weightKg' | 'heightCm'>) {
  if (!e.heightCm) return null
  const m = e.heightCm / 100
  return Math.round((e.weightKg / (m * m)) * 10) / 10
}

export function daysSince(iso: string, now = new Date()) {
  return Math.floor((now.getTime() - fromISODate(iso).getTime()) / 86_400_000)
}

/** Monthly check-in is due when there is none yet, or the last one is 30+ days old (unless snoozed). */
export async function checkInDue(now = Date.now()) {
  const last = await db.body.orderBy('date').last()
  const snoozeUntil = await getMeta<number>('checkInSnooze', 0)
  if (now < snoozeUntil) return null
  if (!last) return { first: true as const }
  const days = daysSince(last.date, new Date(now))
  return days >= CHECK_IN_DAYS ? { first: false as const, days } : null
}

export function snoozeCheckIn(now = Date.now()) {
  return setMeta('checkInSnooze', now + SNOOZE_DAYS * 86_400_000)
}

export function clearCheckInSnooze() {
  return setMeta('checkInSnooze', 0)
}

/** "fat 18% · muscle 34 kg" for the InBody fields that are filled in. */
export function inbodyParts(e: BodyEntry) {
  const parts: string[] = []
  if (e.fatPct != null) parts.push(`body fat ${e.fatPct}%`)
  if (e.muscleKg != null) parts.push(`muscle ${e.muscleKg} kg`)
  if (e.waterPct != null) parts.push(`water ${e.waterPct}%`)
  if (e.boneKg != null) parts.push(`bone ${e.boneKg} kg`)
  if (e.visceral != null) parts.push(`visceral fat ${e.visceral}`)
  if (e.bmr != null) parts.push(`BMR ${e.bmr} kcal`)
  return parts
}
