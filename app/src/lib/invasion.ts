import { useSyncExternalStore } from 'react'
import { FLOOR_Y, SAUCER, irradiated, smoothstep, terrain } from '../components/Entry/world'
import { sfx } from './sfx'

export type EnemyKind = 'grunt' | 'runner' | 'brute'

export type Enemy = {
  id: number
  kind: EnemyKind
  x: number
  z: number
  y: number             // feet: on the deck or on the ground under the ship
  hp: number
  speed: number
  hitRadius: number
  alive: boolean
  cd: number
}

export type Drop = { id: number; type: 'nuke' | 'insta' | 'auto' | 'grenade'; x: number; y: number; z: number; until: number }

export type InvasionState = {
  level: number
  health: number        // hits you can still take: refilled to livesFor(level) each level
  kills: number
  enemies: Enemy[]
  gameOver: boolean
  shotAt: number
  hitAt: number
  drops: Drop[]
  instaUntil: number
  nukeAt: number
  headAt: number
  hurtAt: number
  rad: number           // seconds of radiation soaked up towards the next lost hit
  autoUntil: number
  grenades: number
  thrown: Grenade[]
}

export type Grenade = { id: number; from: [number, number, number]; x: number; z: number; at: number; boomed?: boolean }

const ATTACK_RANGE = 5
const ATTACK_COOLDOWN = 0.9
const MERCY_MS = 800          // after a hit you cannot be hit again for this long, so a crowd does not take every life at once
export const MELEE_RANGE = 10
const INSTA_MS = 15000, DROP_MS = 20000, DROP_CHANCE = 0.2, PICKUP_RANGE = 7
const AUTO_MS = 30000
/** Radiation: the visitor loses a hit every this many seconds in it; an alien this many of its hit points a second. */
const RAD_SECONDS = 2, RAD_BURN = 0.7
export const FUSE_MS = 900
export const BLAST = 25
const CZ = SAUCER.cz
/** Hits it takes to kill you: 1 and 2 on the first two levels, 3 up to level 9, then one more every ten levels. */
export const livesFor = (level: number) => level < 3 ? level : 3 + Math.floor(level / 10)
/** How much bigger than the model an alien is: about the player's own height. */
export const ALIEN_SIZE = 6
export const KIND_SCALE: Record<EnemyKind, number> = { grunt: 1, runner: 0.85, brute: 1.4 }
/** Eye height above the feet, as the walker in Entry has it. */
const EYE = 9
/** The floor at a point, on the player's level: under the ship it is the ground; from the deck, the deck, the desert, and a climb between. */
export const alienY = (x: number, z: number) => {
  if (!player.up) return terrain(x, z)
  const out = smoothstep(SAUCER.R, SAUCER.R + 20, Math.hypot(x, z - CZ))
  return FLOOR_Y + (terrain(x, z) - FLOOR_Y) * out
}

let nextId = 1
const player = { x: 0, z: 0, feet: FLOOR_Y, up: true }

function makeEnemy(level: number, frontOnly: boolean): Enemy {
  const roll = Math.random()
  const kind: EnemyKind = roll < 0.15 ? 'brute' : roll < 0.45 ? 'runner' : 'grunt'
  const base =
    kind === 'brute' ? 9 : kind === 'runner' ? 18 : 13
  // outside the ship: the first wave from the front half, later waves from all round
  const angle = frontOnly ? (Math.random() - 0.5) * Math.PI : Math.random() * Math.PI * 2
  const r = SAUCER.R + 10 + Math.random() * 35
  const x = Math.sin(angle) * r, z = CZ + Math.cos(angle) * r
  return {
    id: nextId++,
    kind, x, z, y: terrain(x, z), hp: level,
    speed: base + (level - 1) * 1.8,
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

const fresh = (enemies: Enemy[]): InvasionState => ({
  level: 1, health: 1, kills: 0, enemies, gameOver: false,
  shotAt: 0, hitAt: 0, drops: [], instaUntil: 0, nukeAt: 0, headAt: 0, hurtAt: -1e9, rad: 0, autoUntil: 0, grenades: 0, thrown: [],
})
let state = fresh([])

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
  state = fresh(spawnWave(1))
  bump()
}
export function resetInvasion() {
  started = false
  state = fresh([])
  bump()
}

/** After a pause, move every clock-time on by how long it lasted, so power-ups, drops and grenades pick up where they were. */
export function shiftTimers(ms: number) {
  state.shotAt += ms; state.hitAt += ms; state.nukeAt += ms; state.headAt += ms; state.hurtAt += ms
  state.instaUntil += ms; state.autoUntil += ms
  for (const d of state.drops) d.until += ms
  for (const g of state.thrown) g.at += ms
}

export function setPlayer(x: number, eyeY: number, z: number) { player.x = x; player.z = z; player.up = eyeY > FLOOR_Y; player.feet = eyeY - EYE }

function kill(e: Enemy, mayDrop: boolean) {
  e.alive = false
  state.kills += 1
  sfx.kill()
  if (mayDrop && Math.random() < DROP_CHANCE) {
    state.drops.push({ id: nextId++, type: (['nuke', 'insta', 'auto', 'grenade'] as const)[Math.floor(Math.random() * 4)], x: e.x, y: e.y, z: e.z, until: performance.now() + DROP_MS })
    sfx.drop()
  }
  bump()
}

/** `amount` of the alien's hits: a shot is 1, a melee blow half, a headshot or instant kill all of them. */
function damage(e: Enemy, amount: number) {
  state.hitAt = performance.now()
  e.hp -= state.hitAt < state.instaUntil ? e.hp : amount
  if (e.hp <= 0) kill(e, true)
  else sfx.hit()
}

function collect() {
  const now = performance.now()
  const before = state.drops.length
  state.drops = state.drops.filter((d) => {
    if (now > d.until) return false
    if (Math.hypot(player.x - d.x, player.z - d.z) > PICKUP_RANGE || Math.abs(player.feet - d.y) > 12) return true
    sfx.pickup()
    if (d.type === 'insta') state.instaUntil = now + INSTA_MS
    else if (d.type === 'auto') state.autoUntil = now + AUTO_MS
    else if (d.type === 'grenade') state.grenades += 3
    else {
      state.nukeAt = now
      sfx.nuke()
      for (const e of state.enemies) if (e.alive) kill(e, false)
    }
    return false
  })
  if (state.drops.length !== before) bump()
}

/** A grenade lands where you aim (10 to 60 away) and goes off a moment later. */
export function throwGrenade(from: [number, number, number], dir: [number, number, number]) {
  if (state.gameOver || state.grenades <= 0) return
  state.grenades -= 1
  const flat = Math.hypot(dir[0], dir[2]) || 1
  const drop = from[1] - alienY(from[0], from[2])
  const reach = dir[1] < -0.02 ? Math.min(60, Math.max(10, (drop / -dir[1]) * flat)) : 45
  state.thrown.push({ id: nextId++, from, x: from[0] + (dir[0] / flat) * reach, z: from[2] + (dir[2] / flat) * reach, at: performance.now() })
  sfx.melee()
  bump()
}

function explode() {
  const now = performance.now()
  for (const g of state.thrown) {
    if (g.boomed || now - g.at < FUSE_MS) continue
    g.boomed = true
    sfx.boom()
    for (const e of state.enemies) if (e.alive && Math.hypot(e.x - g.x, e.z - g.z) <= BLAST) kill(e, true)
  }
  const before = state.thrown.length
  state.thrown = state.thrown.filter((g) => now - g.at < FUSE_MS + 400)      // kept a moment for the fireball
  if (state.thrown.length !== before) bump()
}

/** Whether the visitor is standing in the radiation (on the ground: the deck is well above it). */
export const exposed = () => !player.up && irradiated(player.x, player.z)

function lose() {
  state.hurtAt = performance.now()
  state.health -= 1
  sfx.hurt()
  if (state.health <= 0) { state.health = 0; state.gameOver = true; sfx.death() }
  bump()
}

export function tick(dt: number) {
  if (state.gameOver || state.enemies.length === 0) return
  collect()
  explode()
  // soaked up in the radiation, slowly shed outside it, so hopping in and out does not reset it
  state.rad = Math.max(0, state.rad + (exposed() ? dt : -dt))
  if (state.rad >= RAD_SECONDS) { state.rad = 0; lose(); if (state.gameOver) return }
  for (const e of state.enemies) {
    if (!e.alive) continue
    if (e.y < FLOOR_Y - 6 && irradiated(e.x, e.z)) { e.hp -= RAD_BURN * dt; if (e.hp <= 0) { kill(e, false); continue } }
    let dx = player.x - e.x
    let dz = player.z - e.z
    let dist = Math.hypot(dx, dz) || 1
    // an alien under the ship cannot come up through the hull: it runs out past the rim first, then climbs
    const fromC = Math.hypot(e.x, e.z - CZ) || 1
    const under = player.up && e.y < FLOOR_Y - 6 && fromC < SAUCER.R
    if (under) { dx = (e.x / fromC) * 99; dz = ((e.z - CZ) / fromC) * 99; dist = 99 }
    const floor = under ? terrain(e.x, e.z) : alienY(e.x, e.z)
    e.y += Math.max(-60 * dt, Math.min(60 * dt, floor - e.y))
    if (dist > ATTACK_RANGE || Math.abs(player.feet - e.y) > 8) {
      e.cd = 0
      const step = Math.max(0, Math.min(dist - ATTACK_RANGE, e.speed * dt))
      let nx = e.x + (dx / dist) * step
      let nz = e.z + (dz / dist) * step
      const rx = nx, rz = nz - CZ
      const rr = Math.hypot(rx, rz)
      if (rr < 16 && e.y > FLOOR_Y - 6) {  // the power rod, up on the deck
        nx = (rx / rr) * 16
        nz = CZ + (rz / rr) * 16
      }
      e.x = nx; e.z = nz
    } else {
      e.cd -= dt                           // 0 on arrival: touching you is the hit
      const now = performance.now()
      if (e.cd > 0 || now - state.hurtAt < MERCY_MS) continue
      e.cd = ATTACK_COOLDOWN
      lose()
      if (state.gameOver) return
    }
  }
  if (!state.enemies.some((e) => e.alive)) {
    state.level += 1
    state.health = livesFor(state.level)
    state.enemies = spawnWave(state.level)
    sfx.level()
    bump()
  }
}

export function shoot(origin: [number, number, number], dir: [number, number, number]): number | null {
  if (state.gameOver) return null
  state.shotAt = performance.now()
  sfx.shoot()
  let hit: Enemy | null = null
  let hitDist = Infinity
  let head = false
  const flat = dir[0] * dir[0] + dir[2] * dir[2] || 1
  for (const e of state.enemies) {
    if (!e.alive) continue
    // an upright column the alien stands in: how far along the shot it is, how far wide, and at what height the shot passes
    const t = ((e.x - origin[0]) * dir[0] + (e.z - origin[2]) * dir[2]) / flat
    if (t < 0 || t >= hitDist) continue
    const wide = Math.hypot(origin[0] + dir[0] * t - e.x, origin[2] + dir[2] * t - e.z)
    if (wide > e.hitRadius) continue
    const size = ALIEN_SIZE * KIND_SCALE[e.kind]
    const up = origin[1] + dir[1] * t - e.y
    if (up < -1 || up > 1.8 * size) continue
    hitDist = t; hit = e
    head = wide < 0.3 * size && up > 1.05 * size && up < 1.5 * size
  }
  if (!hit) return null
  if (head) { state.headAt = state.shotAt; sfx.head() }
  damage(hit, head ? hit.hp : 1)
  return hitDist
}

/** A swing at the nearest alien in reach and in front of you: two blows do the work of one shot. */
export function melee(dirX: number, dirZ: number) {
  if (state.gameOver) return
  sfx.melee()
  const flat = Math.hypot(dirX, dirZ) || 1
  let hit: Enemy | null = null
  let best = MELEE_RANGE
  for (const e of state.enemies) {
    if (!e.alive) continue
    const dx = e.x - player.x, dz = e.z - player.z, d = Math.hypot(dx, dz)
    if (d > best || Math.abs(player.feet - e.y) > 12 || (dx * dirX + dz * dirZ) / (d * flat || 1) < 0.4) continue
    best = d; hit = e
  }
  if (hit) damage(hit, 0.5)
}
