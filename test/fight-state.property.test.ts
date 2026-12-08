import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { config, hitboxRadius } from '../src/game/config'
import { createFight, stepFight, type Fight, type StepResult } from '../src/game/fight'

const hearts = config.player.hitPoints
/** Adding a capped frame onto the running clock can land one ulp past the cap. */
const clockSlack = 1e-9

// Fingers on and off the phone, plus values far past either edge.
const fingerArb = fc.oneof(
  fc.double({ min: -2e3, max: 4e3, noNaN: true }),
  fc.double({ min: -1e9, max: 1e9, noNaN: true }),
)
// A backwards or zero clock, a real frame, or a stall the sim must cap.
const dtArb = fc.oneof(
  fc.double({ min: -1e3, max: 0, noNaN: true }),
  fc.double({ min: 1e-3, max: config.sim.maxFrameSec, noNaN: true }),
  fc.double({ min: config.sim.maxFrameSec, max: 1e3, noNaN: true }),
)
const frameArb = fc.record({
  dragging: fc.boolean(),
  tap: fc.boolean(),
  fingerX: fingerArb,
  fingerY: fingerArb,
  dt: dtArb,
})
// size: 'max' lets a sequence reach a short clear. The default size stops around 10.
const runArb = fc.record({
  w: fc.integer({ min: 200, max: 900 }),
  h: fc.integer({ min: 480, max: 1600 }),
  // Full boss, plus a short one so a sequence can reach clear and a retry.
  bossHp: fc.oneof(fc.constant(config.boss.hp), fc.integer({ min: 1, max: 25 })),
  frames: fc.array(frameArb, { minLength: 0, maxLength: 120, size: 'max' }),
})

type SimFrame = {
  dragging: boolean
  tap: boolean
  fingerX: number
  fingerY: number
  dt: number
}

const ignored: StepResult = {
  started: false,
  retried: false,
  justDodge: false,
  hit: false,
  died: false,
  cleared: false,
  fired: null,
}

function playfield(fight: Fight): { minX: number; maxX: number; minY: number; maxY: number } {
  const radius = hitboxRadius(fight.w)
  return {
    minX: radius,
    maxX: fight.w - radius,
    minY: fight.h * config.player.playTopFraction,
    maxY: fight.h * config.player.playBottomFraction,
  }
}

function assertLegal(fight: Fight, step: number): void {
  const box = playfield(fight)
  const { player } = fight
  const where = `step ${step}`
  expect(player.x, `${where} x in [${box.minX}, ${box.maxX}]`).toBeGreaterThanOrEqual(box.minX)
  expect(player.x, `${where} x in [${box.minX}, ${box.maxX}]`).toBeLessThanOrEqual(box.maxX)
  expect(player.y, `${where} y in [${box.minY}, ${box.maxY}]`).toBeGreaterThanOrEqual(box.minY)
  expect(player.y, `${where} y in [${box.minY}, ${box.maxY}]`).toBeLessThanOrEqual(box.maxY)
  expect(player.hp, where).toBeGreaterThanOrEqual(0)
  expect(player.hp, where).toBeLessThanOrEqual(hearts)
  expect(player.hits, where).toBeGreaterThanOrEqual(0)
  expect(player.hits, where).toBeLessThanOrEqual(hearts)
  expect(player.hp + player.hits, where).toBe(hearts)
  expect(Number.isInteger(player.hp), where).toBe(true)
  expect(Number.isInteger(player.hits), where).toBe(true)
  expect(player.hitInvuln, where).toBeGreaterThanOrEqual(0)
  expect(fight.bossHp, where).toBeGreaterThanOrEqual(0)
  expect(fight.bossHp, where).toBeLessThanOrEqual(fight.bossMaxHp)
  expect(fight.time, where).toBeGreaterThanOrEqual(0)
  expect(fight.justDodges, where).toBeGreaterThanOrEqual(0)
  expect(Number.isInteger(fight.justDodges), where).toBe(true)

  switch (fight.mode) {
    case 'ready':
      expect(fight.time, where).toBe(0)
      expect(player.hp, where).toBe(hearts)
      expect(player.hits, where).toBe(0)
      expect(fight.bossHp, where).toBeGreaterThan(0)
      break
    case 'play':
      expect(player.hp, where).toBeGreaterThan(0)
      expect(fight.bossHp, where).toBeGreaterThan(0)
      break
    case 'dead':
      expect(player.hp, where).toBe(0)
      expect(fight.bossHp, where).toBeGreaterThan(0)
      break
    case 'clear':
      expect(fight.bossHp, where).toBe(0)
      expect(player.hp, where).toBeGreaterThan(0)
      break
    default: {
      const never: never = fight.mode
      return never
    }
  }
}

function assertStep(
  fight: Fight,
  before: Fight,
  frame: SimFrame,
  result: StepResult,
  step: number,
): void {
  if (frame.dt <= 0) {
    expect(fight, `step ${step} ignores a non-positive dt`).toEqual(before)
    expect(result, `step ${step} result`).toEqual(ignored)
    return
  }
  const cap = Math.min(frame.dt, config.sim.maxFrameSec)
  if (result.retried) {
    expect(['dead', 'clear'], `step ${step} retry`).toContain(before.mode)
    expect(fight.mode, `step ${step}`).toBe('play')
    expect(fight.time, `step ${step}`).toBe(0)
    expect(fight.player.hp, `step ${step}`).toBe(hearts)
    expect(fight.player.hits, `step ${step}`).toBe(0)
    expect(fight.bossHp, `step ${step}`).toBe(fight.bossMaxHp)
    expect(fight.justDodges, `step ${step}`).toBe(0)
  } else {
    expect(fight.time, `step ${step}`).toBeGreaterThanOrEqual(before.time)
    expect(fight.time - before.time, `step ${step} clock`).toBeLessThanOrEqual(cap + clockSlack)
    expect(fight.bossHp, `step ${step}`).toBeLessThanOrEqual(before.bossHp)
    expect(fight.player.hits, `step ${step}`).toBeGreaterThanOrEqual(before.player.hits)
    expect(fight.player.hp, `step ${step}`).toBeLessThanOrEqual(before.player.hp)
    expect(fight.justDodges, `step ${step}`).toBeGreaterThanOrEqual(before.justDodges)
  }
  assertLegal(fight, step)
}

describe('stepFight', () => {
  it('keeps a legal run for any finger, frame delta, and sequence', () => {
    fc.assert(
      fc.property(runArb, ({ w, h, bossHp, frames }) => {
        const fight = createFight({
          w,
          h,
          bossHp,
          attacksEnabled: true,
        })
        assertLegal(fight, 0)
        for (const [index, frame] of frames.entries()) {
          const before = structuredClone(fight)
          const result = stepFight(fight, frame, frame.dt)
          assertStep(fight, before, frame, result, index + 1)
        }
      }),
      { numRuns: 100 },
    )
  })
})
