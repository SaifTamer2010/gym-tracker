import { db, type Exercise } from '../db/schema'
import { fmtKg } from './progression'
import { getActiveProgram } from './rotation'

/**
 * The AI coach can propose three kinds of change. It writes them at the end of
 * its answer as one JSON code block; the app reads it, shows each change, and
 * applies only what the user accepts.
 */

export const ACTIONS_PROMPT = `If you recommend concrete changes, end your answer with ONE code block in exactly this JSON format (no other JSON blocks):
\`\`\`json
{"gymTracker": 1, "actions": [
  {"type": "note", "exercise": "<exact exercise name>", "text": "<short cue for next time, max 140 chars>"},
  {"type": "plan", "exercise": "<exact exercise name>", "day": "<day name, optional>", "sets": 3, "repMin": 8, "repMax": 12, "restSec": 90},
  {"type": "weight", "exercise": "<exact exercise name>", "kg": 42.5}
]}
\`\`\`
Rules: use exercise names exactly as in my program. "plan" may leave out fields that don't change. "weight" is the weight for my next session (per hand for dumbbells). Leave the block out if you have no concrete changes.`

export type AiAction =
  | { type: 'note'; exercise: string; text: string }
  | { type: 'plan'; exercise: string; day?: string; sets?: number; repMin?: number; repMax?: number; restSec?: number }
  | { type: 'weight'; exercise: string; kg: number }

const isNum = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
const isStr = (v: unknown, max: number) => typeof v === 'string' && v.trim().length > 0 && v.length <= max

function validate(a: unknown): AiAction | null {
  if (!a || typeof a !== 'object') return null
  const o = a as Record<string, unknown>
  if (!isStr(o.exercise, 80)) return null
  const exercise = (o.exercise as string).trim()
  if (o.type === 'note') return isStr(o.text, 300) ? { type: 'note', exercise, text: (o.text as string).trim() } : null
  if (o.type === 'weight') return isNum(o.kg, 0, 500) ? { type: 'weight', exercise, kg: Math.round((o.kg as number) * 100) / 100 } : null
  if (o.type === 'plan') {
    const out: AiAction = { type: 'plan', exercise }
    if (o.day !== undefined) {
      if (!isStr(o.day, 60)) return null
      out.day = (o.day as string).trim()
    }
    if (o.sets !== undefined) {
      if (!isNum(o.sets, 1, 10) || !Number.isInteger(o.sets)) return null
      out.sets = o.sets as number
    }
    if (o.repMin !== undefined) {
      if (!isNum(o.repMin, 1, 300) || !Number.isInteger(o.repMin)) return null
      out.repMin = o.repMin as number
    }
    if (o.repMax !== undefined) {
      if (!isNum(o.repMax, 1, 300) || !Number.isInteger(o.repMax)) return null
      out.repMax = o.repMax as number
    }
    if (o.restSec !== undefined) {
      if (!isNum(o.restSec, 15, 600) || !Number.isInteger(o.restSec)) return null
      out.restSec = o.restSec as number
    }
    if (out.repMin && out.repMax && out.repMin > out.repMax) return null
    return out.sets || out.repMin || out.repMax || out.restSec ? out : null
  }
  return null
}

const BLOCK = /```(?:json)?\s*(\{[\s\S]*?"gymTracker"[\s\S]*?\})\s*```/i

/** Finds the actions block in an AI answer. Returns the answer text without it, too. */
export function parseActions(answer: string): { text: string; actions: AiAction[]; skipped: number; found: boolean } {
  const m = answer.match(BLOCK)
  let raw = m?.[1]
  // Pasted answers sometimes lose the ``` fences: fall back to a bare object.
  if (!raw) {
    const i = answer.indexOf('{"gymTracker"')
    const j = answer.lastIndexOf('}')
    if (i >= 0 && j > i) raw = answer.slice(i, j + 1)
  }
  if (!raw) return { text: answer, actions: [], skipped: 0, found: false }
  const text = (m ? answer.replace(m[0], '') : answer.replace(raw, '')).trim()
  try {
    const json = JSON.parse(raw)
    const list: unknown[] = Array.isArray(json?.actions) ? json.actions.slice(0, 30) : []
    const actions = list.map(validate).filter((a): a is AiAction => a !== null)
    return { text, actions, skipped: list.length - actions.length, found: true }
  } catch {
    return { text, actions: [], skipped: 0, found: true }
  }
}

export type ResolvedAction = { action: AiAction; title: string; detail: string; ok: boolean; problem?: string }

async function findExercise(name: string): Promise<Exercise | undefined> {
  const all = await db.exercises.toArray()
  const n = name.toLowerCase()
  return all.find((e) => e.name.toLowerCase() === n)
}

async function planRows(action: Extract<AiAction, { type: 'plan' }>, exerciseId: number) {
  const program = await getActiveProgram()
  if (!program) return []
  const days = (await db.days.bulkGet(program.dayIds)).filter((d) => !!d)
  const target = action.day ? days.filter((d) => d!.name.toLowerCase() === action.day!.toLowerCase()) : days
  const rows = []
  for (const d of target) {
    for (const r of await db.dayExercises.where('dayId').equals(d!.id).toArray()) if (r.exerciseId === exerciseId) rows.push({ row: r, day: d! })
  }
  return rows
}

/** Turns actions into readable lines and checks they match this phone's data. */
export async function resolveActions(actions: AiAction[]): Promise<ResolvedAction[]> {
  const out: ResolvedAction[] = []
  for (const action of actions) {
    const ex = await findExercise(action.exercise)
    const title = ex?.name ?? action.exercise
    if (!ex) {
      out.push({ action, title, detail: '', ok: false, problem: 'Not in your exercises' })
      continue
    }
    if (action.type === 'note') out.push({ action, title, detail: `Note: “${action.text}”`, ok: true })
    else if (action.type === 'weight') out.push({ action, title, detail: `Next time: ${fmtKg(action.kg)} kg${ex.perHand ? ' per hand' : ''}`, ok: true })
    else {
      const rows = await planRows(action, ex.id)
      if (!rows.length) {
        out.push({ action, title, detail: '', ok: false, problem: action.day ? `Not in ${action.day}` : 'Not in your active program' })
        continue
      }
      const r = rows[0].row
      const sets = action.sets ?? r.sets
      const lo = action.repMin ?? r.repMin
      const hi = action.repMax ?? r.repMax
      const rest = action.restSec ?? r.restSec
      const unit = ex.timed ? ' sec' : ''
      const where = rows.length > 1 ? ` (${rows.length} days)` : ` (${rows[0].day.name})`
      out.push({
        action,
        title,
        detail: `${r.sets} × ${r.repMin}–${r.repMax}${unit}, rest ${r.restSec}s → ${sets} × ${lo}–${hi}${unit}, rest ${rest}s${where}`,
        ok: lo <= hi,
        problem: lo <= hi ? undefined : 'Reps don’t make sense',
      })
    }
  }
  return out
}

export async function applyAction(action: AiAction) {
  const ex = await findExercise(action.exercise)
  if (!ex) throw new Error('Exercise not found')
  if (action.type === 'note') return db.exercises.update(ex.id, { aiNote: action.text })
  if (action.type === 'weight') return db.exercises.update(ex.id, { aiWeight: { kg: action.kg, at: Date.now() } })
  const rows = await planRows(action, ex.id)
  await db.transaction('rw', db.dayExercises, async () => {
    for (const { row } of rows) {
      const change: Record<string, number> = {}
      if (action.sets) change.sets = action.sets
      if (action.repMin) change.repMin = action.repMin
      if (action.repMax) change.repMax = action.repMax
      if (action.restSec) change.restSec = action.restSec
      await db.dayExercises.update(row.id, change)
    }
  })
}
