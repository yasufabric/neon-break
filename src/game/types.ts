export type AttackKind = 'straight' | 'laser' | 'missile'

export type Mode = 'ready' | 'play' | 'dead' | 'clear'

export type Phase = 1 | 2

export interface FrameInput {
  dragging: boolean
  /** Sim-space finger position. The ship uses it only while dragging. */
  fingerX: number
  fingerY: number
  tap: boolean
}

export interface Sweep {
  x0: number
  y0: number
  x1: number
  y1: number
}

export interface PlayerState {
  x: number
  y: number
  hp: number
  hits: number
  hitInvuln: number
}

interface TelegraphBase {
  kinds: AttackKind[]
  remaining: number
}

/**
 * Pattern telegraph. Cue fields are `undefined` here, not absent, so a line aim
 * or a band safe-side cannot be attached to a normal telegraph.
 */
export interface PatternTelegraph extends TelegraphBase {
  tutorial?: undefined
  aimX?: undefined
  aimY?: undefined
  safeFromLeft?: undefined
}

/** Aimed tutorial shot. The aim is locked when the telegraph opens. */
export interface LineTelegraph extends TelegraphBase {
  tutorial: 'line'
  aimX: number
  aimY: number
  safeFromLeft?: undefined
}

/** Tutorial laser band. The safe half is chosen when the telegraph opens. */
export interface BandTelegraph extends TelegraphBase {
  tutorial: 'band'
  aimX?: undefined
  aimY?: undefined
  /** When true, the left half of the band is the safe side. */
  safeFromLeft: boolean
}

export type Telegraph = PatternTelegraph | LineTelegraph | BandTelegraph

export interface BulletHazard {
  type: 'bullet'
  id: number
  kind: 'straight' | 'missile'
  x: number
  y: number
  px: number
  py: number
  vx: number
  vy: number
  r: number
  homingT: number
  life: number
  grazeCooldown: number
  /** Set when this bullet grazes, until it leaves the graze radius. Blocks a hit on that pass. */
  grazePass: boolean
  didHit: boolean
  frozenT?: number
  whiteT?: number
}

export interface LaserHazard {
  type: 'laser'
  id: number
  kind: 'laser'
  x: number
  px: number
  x0: number
  x1: number
  y: number
  width: number
  height: number
  t: number
  duration: number
  grazeCooldown: number
  /** Set when this beam grazes, until it leaves the graze radius. Blocks a hit on that pass. */
  grazePass: boolean
  didHit: boolean
  frozenT?: number
  whiteT?: number
}

export type Hazard = BulletHazard | LaserHazard

export interface StepResult {
  started: boolean
  retried: boolean
  justDodge: boolean
  hit: boolean
  died: boolean
  cleared: boolean
  fired: AttackKind[] | null
}
