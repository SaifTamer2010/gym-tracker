/**
 * Progression and coaching rules from the product plan.
 * Pure functions: no database, no UI.
 */

export type HintKind = 'up' | 'keep' | 'drop'

export interface Hint {
  kind: HintKind
  text: string
  /** Suggested working weight for this session, if it has one. */
  weight: number | null
  /** Extra one-line tips (imbalance, missing sets). */
  tips: string[]
}

export interface Target {
  sets: number
  repMin: number
  repMax: number
}

export interface ExerciseInfo {
  weightStep: number
  perHand: boolean
  timed: boolean
  userNote: string
}

export interface PastSession {
  /** Working weight (kg). Null for bodyweight or timed. */
  weight: number | null
  /** Reps, or seconds when timed, per logged set. */
  values: number[]
  /** The session was flagged for pain. */
  pain: boolean
  /** Notes written for this exercise that day. */
  note: string
}

export const fmtKg = (kg: number) => String(Math.round(kg * 100) / 100)

function unit(ex: ExerciseInfo) {
  return ex.perHand ? 'kg/hand' : 'kg'
}

function roundToStep(kg: number, step: number) {
  if (!step) return Math.round(kg * 2) / 2
  return Math.max(step, Math.round(kg / step) * step)
}

const IMBALANCE = /stronger|imbalance|weaker/i

/**
 * Hint for the next session of one exercise.
 * `history` is newest first.
 */
export function getHint(target: Target, ex: ExerciseInfo, history: PastSession[]): Hint {
  const tips: string[] = []
  const last = history[0]

  if (ex.perHand && (IMBALANCE.test(ex.userNote) || history.slice(0, 3).some((h) => IMBALANCE.test(h.note)))) {
    tips.push('Start with the weaker side, then match its reps.')
  }

  if (!last || last.values.length === 0) {
    const text = ex.timed
      ? `First time: hold for ${target.repMin} sec`
      : last === undefined && ex.weightStep === 0
        ? `First time: aim for ${target.repMin} clean reps`
        : `First time: pick a weight for ${target.repMin} clean reps`
    return { kind: 'keep', text, weight: null, tips }
  }

  if (last.values.length < target.sets) {
    const missing = target.sets - last.values.length
    tips.push(`Last time ${missing} set${missing > 1 ? 's' : ''} short. Do all ${target.sets} today.`)
  }

  // Rule 7: pain pauses progression.
  if (last.pain) {
    if (last.weight != null && !ex.timed) {
      const lighter = roundToStep(last.weight * 0.75, ex.weightStep)
      return {
        kind: 'drop',
        text: `Pain last time → go 20–30% lighter, about ${fmtKg(lighter)} ${unit(ex)}`,
        weight: lighter,
        tips,
      }
    }
    return { kind: 'drop', text: 'Pain last time → go easy and stop if it hurts', weight: last.weight, tips }
  }

  const allTop = last.values.length >= target.sets && last.values.every((v) => v >= target.repMax)
  const anyBelow = last.values.some((v) => v < target.repMin)

  if (ex.timed) {
    if (allTop) return { kind: 'up', text: `Hit ${target.repMax} sec on all sets → add a set or a harder variation`, weight: null, tips }
    return { kind: 'keep', text: `Keep it here, aim for ${target.repMax} sec on all sets`, weight: null, tips }
  }

  if (last.weight == null || ex.weightStep === 0) {
    if (allTop) return { kind: 'up', text: `Hit ${target.repMax} on all sets → make it harder`, weight: null, tips }
    return { kind: 'keep', text: `Aim for ${target.repMax} on all sets`, weight: null, tips }
  }

  const w = last.weight
  // Rule 1: double progression.
  if (allTop) {
    const next = w + ex.weightStep
    return { kind: 'up', text: `Hit ${target.repMax} on all sets → go to ${fmtKg(next)} ${unit(ex)}`, weight: next, tips }
  }

  // Rule 2: below range.
  if (anyBelow) {
    const prev = history[1]
    const prevBelow = prev && prev.weight === w && prev.values.some((v) => v < target.repMin)
    if (prevBelow) {
      const lower = Math.max(0, w - ex.weightStep)
      return { kind: 'drop', text: `Below ${target.repMin} twice → drop to ${fmtKg(lower)} ${unit(ex)}`, weight: lower, tips }
    }
    return { kind: 'keep', text: `Below range → keep ${fmtKg(w)} ${unit(ex)}, aim for ${target.repMin}+`, weight: w, tips }
  }

  return { kind: 'keep', text: `Keep ${fmtKg(w)} ${unit(ex)}, aim for ${target.repMax} on all sets`, weight: w, tips }
}

/** Rule 3: warn when the new weight is more than one step above last time. */
export function bigJump(lastWeight: number | null, newWeight: number | null, step: number) {
  if (lastWeight == null || newWeight == null || !step) return false
  return newWeight - lastWeight > step + 1e-9
}

/** Every logged set reached the top of the range (used by the summary). */
export function readyToGoUp(target: Target, values: number[]) {
  return values.length >= target.sets && values.every((v) => v >= target.repMax)
}
