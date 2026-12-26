import { describe, expect, it } from 'vitest'
import { bigJump, getHint, type ExerciseInfo, type Target } from './progression'

const target: Target = { sets: 3, repMin: 8, repMax: 12 }
const db: ExerciseInfo = { weightStep: 2.5, perHand: true, timed: false, userNote: '' }
const cable: ExerciseInfo = { weightStep: 5, perHand: false, timed: false, userNote: '' }
const past = (weight: number | null, values: number[], pain = false, note = '') => ({ weight, values, pain, note })

describe('getHint', () => {
  it('first time', () => {
    expect(getHint(target, db, []).text).toMatch(/First time/)
  })

  it('goes up when every set hits the top', () => {
    const h = getHint(target, cable, [past(70, [12, 12, 12])])
    expect(h.kind).toBe('up')
    expect(h.weight).toBe(75)
  })

  it('keeps the weight inside the range', () => {
    const h = getHint(target, cable, [past(70, [11, 11, 11])])
    expect(h.kind).toBe('keep')
    expect(h.weight).toBe(70)
  })

  it('keeps once below range, drops after twice', () => {
    expect(getHint(target, cable, [past(35, [7, 7, 6])]).kind).toBe('keep')
    const h = getHint(target, cable, [past(35, [7, 7, 6]), past(35, [7, 6, 6])])
    expect(h.kind).toBe('drop')
    expect(h.weight).toBe(30)
  })

  it('does not go up with a missing set', () => {
    const h = getHint({ ...target, repMin: 10 }, cable, [past(32, [12, 12])])
    expect(h.kind).toBe('keep')
    expect(h.tips.join()).toMatch(/1 set short/)
  })

  it('pain means lighter', () => {
    const h = getHint(target, db, [past(20, [8, 8], true)])
    expect(h.kind).toBe('drop')
    expect(h.weight).toBe(15)
  })

  it('imbalance tip for per-hand work', () => {
    const h = getHint(target, db, [past(10, [9, 10], false, 'left is stronger than right')])
    expect(h.tips.join()).toMatch(/weaker side/)
  })
})

describe('bigJump', () => {
  it('flags more than one step', () => {
    expect(bigJump(17.5, 22.5, 2.5)).toBe(true)
    expect(bigJump(17.5, 20, 2.5)).toBe(false)
  })
})
