/* Arcade sounds made on the spot with WebAudio: no files to load. */
let ctx: AudioContext | null = null

// browsers only let sound start from a touch, click or key: wake it on any of them
function wake() {
  try { ctx ??= new AudioContext(); if (ctx.state !== 'running') void ctx.resume() } catch { /* no audio: the game plays silently */ }
}
for (const e of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(e, wake, { passive: true })

/** One swept tone: from `a` Hz to `b` Hz over `s` seconds. */
function tone(type: OscillatorType, a: number, b: number, s: number, vol = 0.12, delay = 0) {
  if (!ctx || ctx.state !== 'running') return
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + s)
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + s)
  o.connect(g).connect(ctx.destination)
  o.start(t); o.stop(t + s)
}

export const sfx = {
  shoot: () => tone('square', 880, 110, 0.1, 0.07),
  hit: () => tone('triangle', 320, 160, 0.07),
  head: () => { tone('square', 1200, 1800, 0.08); tone('square', 1800, 2400, 0.1, 0.1, 0.07) },
  kill: () => tone('sawtooth', 260, 50, 0.22),
  melee: () => tone('sawtooth', 180, 900, 0.09, 0.08),
  hurt: () => { tone('sawtooth', 220, 45, 0.3, 0.3); tone('square', 95, 40, 0.3, 0.2) },
  boom: () => { tone('sawtooth', 200, 25, 0.6, 0.3); tone('square', 70, 25, 0.5, 0.25) },
  drop: () => tone('sine', 700, 1400, 0.2),
  pickup: () => [523, 659, 784, 1047].forEach((f, i) => tone('square', f, f, 0.1, 0.1, i * 0.07)),
  nuke: () => { tone('sawtooth', 400, 30, 1.2, 0.25); tone('square', 90, 30, 1.2, 0.2) },
  level: () => [392, 523, 659].forEach((f, i) => tone('triangle', f, f, 0.18, 0.14, i * 0.12)),
  death: () => [440, 330, 262, 165].forEach((f, i) => tone('square', f, f * 0.9, 0.25, 0.14, i * 0.2)),
}
