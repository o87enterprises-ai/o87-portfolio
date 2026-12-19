import { useSyncExternalStore } from 'react'
import { FLOOR_Y, SAUCER, smoothstep, terrain } from '../components/Entry/world'

export type EnemyKind = 'grunt' | 'runner' | 'brute'

export type Enemy = {
  id: number
  kind: EnemyKind
  x: number
  z: number
  hp: number
  maxHp: number
  speed: number
  damage: number
  hitRadius: number
  alive: boolean
  cd: number
}

export type InvasionState = {
  level: number
  health: number
  maxHealth: number
  kills: number
  enemies: Enemy[]
  gameOver: boolean
  shotAt: number
  hitAt: number
}

const START_HEALTH = 100
const ATTACK_RANGE = 5
const ATTACK_COOLDOWN = 0.7
const CZ = SAUCER.cz
/** How much bigger than the model an alien is: about the player's own height. */
export const ALIEN_SIZE = 6
export const KIND_SCALE: Record<EnemyKind, number> = { grunt: 1, runner: 0.85, brute: 1.4 }
/** The deck inside the ship, the desert outside, and a climb between the two. */
export const alienY = (x: number, z: number) => {
  const out = smoothstep(SAUCER.R, SAUCER.R + 20, Math.hypot(x, z - CZ))
  return FLOOR_Y + (terrain(x, z) - FLOOR_Y) * out
}

let nextId = 1
const player = { x: 0, z: 0 }

function makeEnemy(level: number, frontOnly: boolean): Enemy {
  const roll = Math.random()
  const kind: EnemyKind = roll < 0.15 ? 'brute' : roll < 0.45 ? 'runner' : 'grunt'
  const base =
    kind === 'brute' ? { hp: 3, speed: 9, damage: 14 } :
    kind === 'runner' ? { hp: 1, speed: 20, damage: 6 } :
    { hp: 1, speed: 13, damage: 8 }
  const hp = base.hp + Math.floor(level / 3)
  // outside the ship: the first wave from the front half, later waves from all round
  const angle = frontOnly ? (Math.random() - 0.5) * Math.PI : Math.random() * Math.PI * 2
  const r = SAUCER.R + 10 + Math.random() * 35
  const x = Math.sin(angle) * r, z = CZ + Math.cos(angle) * r
  return {
    id: nextId++,
    kind, x, z, hp, maxHp: hp,
    speed: base.speed + level * 0.8,
    damage: base.damage + level * 1.5,
    hitRadius: 0.55 * ALIEN_SIZE * KIND_SCALE[kind],
    alive: true, cd: 0,
  }
}

function spawnWave(level: number): Enemy[] {
  const count = 4 + level * 2
  const out: Enemy[] = []
  const frontOnly = level === 1
  for (let i = 0; i < count; i++) out.push(makeEnemy(level, frontOnly))
  return out
}

let state: InvasionState = {
  level: 1, health: START_HEALTH, maxHealth: START_HEALTH,
  kills: 0, enemies: [], gameOver: false, shotAt: 0, hitAt: 0,
}

let version = 0
const subs = new Set<() => void>()
function bump() { version++; subs.forEach((f) => f()) }
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const getInvasion = () => state
export const useInvasionVersion = () => useSyncExternalStore(subscribe, () => version, () => version)

let started = false
export function startInvasion() {
  if (started) return
  started = true
  state = {
    level: 1, health: START_HEALTH, maxHealth: START_HEALTH,
    kills: 0, enemies: spawnWave(1), gameOver: false, shotAt: 0, hitAt: 0,
  }
  bump()
}
export function resetInvasion() {
  started = false
  state = { level: 1, health: START_HEALTH, maxHealth: START_HEALTH, kills: 0, enemies: [], gameOver: false, shotAt: 0, hitAt: 0 }
  bump()
}

export function setPlayer(x: number, z: number) { player.x = x; player.z = z }

export function tick(dt: number) {
  if (state.gameOver || state.enemies.length === 0) return
  let dmg = 0
  for (const e of state.enemies) {
    if (!e.alive) continue
    const dx = player.x - e.x
    const dz = player.z - e.z
    const dist = Math.hypot(dx, dz) || 1
    if (dist > ATTACK_RANGE) {
      const step = Math.min(dist - ATTACK_RANGE, e.speed * dt)
      let nx = e.x + (dx / dist) * step
      let nz = e.z + (dz / dist) * step
      const rx = nx, rz = nz - CZ
      const rr = Math.hypot(rx, rz)
      if (rr < 16) {                       // the power rod
        nx = (rx / rr) * 16
        nz = CZ + (rz / rr) * 16
      }
      e.x = nx; e.z = nz
    } else {
      e.cd -= dt
      if (e.cd <= 0) { dmg += e.damage; e.cd = ATTACK_COOLDOWN }
    }
  }
  if (dmg > 0) {
    state.health = Math.max(0, state.health - dmg)
    if (state.health === 0) { state.gameOver = true; bump() }
  }
  if (!state.enemies.some((e) => e.alive)) {
    state.level += 1
    state.enemies = spawnWave(state.level)
    bump()
  }
}

export function shoot(origin: [number, number, number], dir: [number, number, number]): number | null {
  if (state.gameOver) return null
  state.shotAt = performance.now()
  let hit: Enemy | null = null
  let hitDist = Infinity
  const flat = dir[0] * dir[0] + dir[2] * dir[2] || 1
  for (const e of state.enemies) {
    if (!e.alive) continue
    // an upright column the alien stands in: how far along the shot it is, how far wide, and at what height the shot passes
    const t = ((e.x - origin[0]) * dir[0] + (e.z - origin[2]) * dir[2]) / flat
    if (t < 0 || t >= hitDist) continue
    if (Math.hypot(origin[0] + dir[0] * t - e.x, origin[2] + dir[2] * t - e.z) > e.hitRadius) continue
    const up = origin[1] + dir[1] * t - alienY(e.x, e.z)
    if (up < -1 || up > 1.8 * ALIEN_SIZE * KIND_SCALE[e.kind]) continue
    hitDist = t; hit = e
  }
  if (hit) {
    state.hitAt = state.shotAt
    hit.hp -= 1
    if (hit.hp <= 0) {
      hit.alive = false
      state.kills += 1
      bump()
    }
  }
  return hit ? hitDist : null
}
