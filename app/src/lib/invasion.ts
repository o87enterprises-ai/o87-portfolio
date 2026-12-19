import { useSyncExternalStore } from 'react'
import { FLOOR_Y, SAUCER } from '../components/Entry/world'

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
}

const START_HEALTH = 100
const ATTACK_RANGE = 1.6
const ATTACK_COOLDOWN = 0.7
const CZ = SAUCER.cz
const SPAWN_Z = CZ + SAUCER.R * 0.85

let nextId = 1
const player = { x: 0, z: 0 }

function makeEnemy(level: number, fromDoorOnly: boolean): Enemy {
  const roll = Math.random()
  const kind: EnemyKind = roll < 0.15 ? 'brute' : roll < 0.45 ? 'runner' : 'grunt'
  const base =
    kind === 'brute' ? { hp: 3, speed: 2.4, damage: 14, r: 1.4 } :
    kind === 'runner' ? { hp: 1, speed: 5.5, damage: 6, r: 0.9 } :
    { hp: 1, speed: 3.0, damage: 8, r: 1.0 }
  const hp = base.hp + Math.floor(level / 3)
  const fromDoor = fromDoorOnly || Math.random() < 0.5
  let x: number, z: number
  if (fromDoor) {
    x = (Math.random() - 0.5) * 16
    z = SPAWN_Z - Math.random() * 4
  } else {
    const angle = Math.random() * Math.PI * 2
    const r = 70 + Math.random() * 25
    x = Math.sin(angle) * r
    z = CZ + Math.cos(angle) * r
  }
  return {
    id: nextId++,
    kind, x, z, hp, maxHp: hp,
    speed: base.speed + level * 0.35,
    damage: base.damage + level * 1.5,
    hitRadius: base.r,
    alive: true, cd: 0,
  }
}

function spawnWave(level: number): Enemy[] {
  const count = 4 + level * 2
  const out: Enemy[] = []
  const doorOnly = level === 1
  for (let i = 0; i < count; i++) out.push(makeEnemy(level, doorOnly))
  return out
}

let state: InvasionState = {
  level: 1, health: START_HEALTH, maxHealth: START_HEALTH,
  kills: 0, enemies: [], gameOver: false,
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
    kills: 0, enemies: spawnWave(1), gameOver: false,
  }
  bump()
}
export function resetInvasion() {
  started = false
  state = { level: 1, health: START_HEALTH, maxHealth: START_HEALTH, kills: 0, enemies: [], gameOver: false }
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
      if (rr < 16) {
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

export function shoot(origin: [number, number, number], dir: [number, number, number]) {
  if (state.gameOver) return
  let hit: Enemy | null = null
  let hitDist = Infinity
  for (const e of state.enemies) {
    if (!e.alive) continue
    const cy = FLOOR_Y + 1.0
    const ox = origin[0] - e.x, oy = origin[1] - cy, oz = origin[2] - e.z
    const b = ox * dir[0] + oy * dir[1] + oz * dir[2]
    const radius = e.hitRadius * 1.3
    const c = ox * ox + oy * oy + oz * oz - radius * radius
    const disc = b * b - c
    if (disc < 0) continue
    const t = -b - Math.sqrt(disc)
    if (t < 0) continue
    if (t < hitDist) { hitDist = t; hit = e }
  }
  if (hit) {
    hit.hp -= 1
    if (hit.hp <= 0) {
      hit.alive = false
      state.kills += 1
      bump()
    }
  }
}
