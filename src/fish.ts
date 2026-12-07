/**
 * Koi that swim behind everything, straight on the terminal's own background: only their own pixels are drawn,
 * two to a cell down with half blocks, and only in cells the UI left blank, a cell clear of any text. A click drops food they rush to. They swim while music plays and drift while paused.
 * The body, tail and steering are adapted from tui's koi example (Apache-2.0, vercel-labs/tui examples/koi.ts).
 */
import { type Frame, text } from "tui"

const VERMILION = 0xf0452a, WHITE = 0xf7f1e6, INK = 0x1a1a24, GOLD = 0xf2b33d, FOOD = 0xe8c27a, RIPPLE = 0x8fa8d8
const LOOKS: [number, number][] = [ // base colour, patch colour
  [WHITE, VERMILION], [VERMILION, WHITE], [WHITE, GOLD], [GOLD, GOLD], [WHITE, VERMILION], [VERMILION, VERMILION],
]
const RIPPLE_LIFE = 1.2, FOOD_LIFE = 20 // seconds

interface Koi {
  x: number
  y: number
  heading: number
  speed: number
  beat: number // how far through its tail beat, in radians
  turn: number // eased turn rate, so the body bends into a turn
  long: number
  base: number
  patch: number
  fin: number
  seed: number
  goalX: number
  goalY: number
}
interface Spot {
  x: number
  y: number
  at: number
}

const hex = (color: number) => `#${color.toString(16).padStart(6, "0")}` as const
const pale = (color: number) => { // halfway to white, for fins
  const ch = (shift: number) => (((((color >> shift) & 255) + 255) >> 1) << shift)
  return ch(16) | ch(8) | ch(0)
}

/** A fish's half width at a share of the way down its body. */
function girth(share: number, long: number) {
  const head = Math.sqrt(Math.min(1, share / 0.16))
  const taper = share < 0.3 ? 1 : Math.max(0.12, 1 - ((share - 0.3) / 0.7) ** 1.25 * 0.9)
  return long * 0.115 * head * taper
}

/** Smooth noise along a fish for its patches. */
function patches(seed: number, along: number, side: number) {
  const a = Math.sin(along * 0.42 + seed * 7.1) + Math.sin(along * 0.19 + side * 0.9 + seed * 3.3)
  return a * 0.5 + 0.35 * Math.sin(side * 1.3 + seed * 5 + along * 0.11)
}

export class School {
  wide = 0
  tall = 0
  pixels = new Int32Array(1) // 0xrrggbb, or -1 where the terminal shows through
  fish: Koi[] = []
  food: Spot[] = []
  ripples: Spot[] = []
  last = -1
  seed = 12345

  random() {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  /** Fits the school to a new screen size: about one fish per 1500 pixels, 3 to 7 of them. */
  resize(wide: number, tall: number) {
    const old = this.wide
    this.wide = wide
    this.tall = tall
    this.pixels = new Int32Array(Math.max(1, wide * tall))
    if (old && this.fish.length) { // keep the ones there are, inside the new edges
      for (const koi of this.fish) {
        koi.x = Math.min(koi.x, wide - 1)
        koi.y = Math.min(koi.y, tall - 1)
        this.wander(koi)
      }
      return
    }
    const count = Math.max(3, Math.min(7, Math.round((wide * tall) / 1500)))
    for (let i = 0; i < count; i++) {
      const look = LOOKS[i % LOOKS.length]!
      const koi: Koi = {
        x: this.random() * wide, y: this.random() * tall, heading: this.random() * Math.PI * 2, speed: 4,
        beat: this.random() * 6, turn: 0, long: 11 + this.random() * 4,
        base: look[0], patch: look[1], fin: pale(look[0]), seed: this.random() * 100, goalX: 0, goalY: 0,
      }
      this.wander(koi)
      this.fish.push(koi)
    }
  }

  /** Somewhere new to swim to. */
  wander(koi: Koi) {
    koi.goalX = this.wide * (0.1 + this.random() * 0.8)
    koi.goalY = this.tall * (0.1 + this.random() * 0.8)
  }

  /** Drops food at a cell, with a ripple. */
  drop(column: number, row: number, now: number) {
    const x = column + 0.5, y = row * 2 + 1
    for (let i = 0; i < 4; i++) this.food.push({ x: x + (this.random() - 0.5) * 6, y: y + (this.random() - 0.5) * 3, at: now })
    this.ripples.push({ x, y, at: now })
  }

  step(dt: number, now: number, energy: number) {
    const { wide, tall } = this
    this.food = this.food.filter((f) => now - f.at < FOOD_LIFE)
    this.ripples = this.ripples.filter((r) => now - r.at < RIPPLE_LIFE)
    for (const koi of this.fish) {
      let best: Spot | null = null, near = 1e9
      for (const f of this.food) {
        const d = Math.hypot(f.x - koi.x, f.y - koi.y)
        if (d < near) (near = d), (best = f)
      }
      const rush = best !== null
      let wantX = 0, wantY = 0
      if (best) {
        wantX = best.x - koi.x
        wantY = best.y - koi.y
        if (near < 3) {
          this.food.splice(this.food.indexOf(best), 1)
          this.ripples.push({ x: best.x, y: best.y, at: now - RIPPLE_LIFE * 0.5 }) // a small one
        }
      } else {
        wantX = koi.goalX - koi.x
        wantY = koi.goalY - koi.y
        if (Math.hypot(wantX, wantY) < koi.long) this.wander(koi)
      }
      const length = Math.hypot(wantX, wantY) + 0.01
      wantX /= length
      wantY /= length
      for (const other of this.fish) { // apart when close
        if (other === koi) continue
        const ox = koi.x - other.x, oy = koi.y - other.y, d = Math.hypot(ox, oy) + 0.01
        const room = rush ? 5 : koi.long
        if (d < room) (wantX += (ox / d) * (room - d) * 0.1), (wantY += (oy / d) * (room - d) * 0.1)
      }
      const edge = 4
      if (koi.x < edge) wantX += (edge - koi.x) * 0.3
      if (koi.x > wide - edge) wantX -= (koi.x - (wide - edge)) * 0.3
      if (koi.y < edge) wantY += (edge - koi.y) * 0.3
      if (koi.y > tall - edge) wantY -= (koi.y - (tall - edge)) * 0.3

      let off = Math.atan2(wantY, wantX) - koi.heading
      off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2 // to -π..π
      const most = rush ? 5 : 1.2
      koi.turn += (Math.max(-most, Math.min(most, off * (rush ? 5 : 2.5))) - koi.turn) * Math.min(1, dt * 6)
      koi.heading += koi.turn * dt
      const pace = rush ? 30 : (2 + 6 * energy) * (0.85 + (koi.seed % 5) * 0.07) // drift when paused, swim when playing
      koi.speed += (pace - koi.speed) * Math.min(1, dt * (rush ? 4 : 1.5))
      koi.x += Math.cos(koi.heading) * koi.speed * dt
      koi.y += Math.sin(koi.heading) * koi.speed * dt
      koi.beat += dt * (1.5 + koi.speed * 0.4)
    }
  }

  plot(x: number, y: number, color: number) {
    const px = Math.floor(x), py = Math.floor(y)
    if (px >= 0 && py >= 0 && px < this.wide && py < this.tall) this.pixels[py * this.wide + px] = color
  }

  drawKoi(koi: Koi) {
    const steps = Math.ceil(koi.long * 2)
    let x = koi.x, y = koi.y
    for (let i = 0; i <= steps; i++) { // the spine from the nose back, bent into a turn, a wave running to the tail
      const share = i / steps
      const local = koi.heading + Math.PI + Math.sin(koi.beat - share * 5.2) * 0.5 * share ** 1.4 - koi.turn * 0.16 * share
      const nx = -Math.sin(local), ny = Math.cos(local)
      const half = girth(share, koi.long)
      for (let side = -half; side <= half; side += 0.5) {
        this.plot(x + nx * side, y + ny * side, patches(koi.seed, share * koi.long, side) > 0.42 ? koi.patch : koi.base)
      }
      if (Math.abs(share - 0.1) < 0.5 / steps) this.plot(x + nx * half * 0.6, y + ny * half * 0.6, INK) // an eye
      x += Math.cos(local) * 0.5
      y += Math.sin(local) * 0.5
      if (i === steps) { // the tail fin, a small fan following the last of the wave
        const fan = koi.long * 0.25, sway = Math.sin(koi.beat - 5.6) * 0.35
        for (let r = 0; r < fan; r += 0.5) {
          const spread = (r / fan) * koi.long * 0.14
          for (let side = -spread; side <= spread; side += 0.5) {
            this.plot(x + Math.cos(local) * r + nx * (side + sway * r), y + Math.sin(local) * r + ny * (side + sway * r), koi.fin)
          }
        }
      }
    }
  }

  /** Steps the school and draws it into the cells still blank; call after drawing the rest. */
  draw(frame: Frame, now: number, energy: number) {
    const { columns, rows } = frame.rect
    if (columns < 8 || rows < 4) return
    if (columns !== this.wide || rows * 2 !== this.tall) this.resize(columns, rows * 2)
    const dt = this.last < 0 ? 0 : Math.max(0, Math.min(0.05, now - this.last))
    this.last = now
    this.step(dt, now, energy)

    this.pixels.fill(-1)
    for (const r of this.ripples) { // a ring that spreads and thins out
      const age = (now - r.at) / RIPPLE_LIFE, radius = 2 + age * 14, count = Math.ceil(radius * 4)
      for (let i = 0; i < count; i++) {
        if ((i * 7) % 10 < 10 * (1 - age)) this.plot(r.x + Math.cos((i / count) * Math.PI * 2) * radius, r.y + Math.sin((i / count) * Math.PI * 2) * radius, RIPPLE)
      }
    }
    for (const f of this.food) this.plot(f.x, f.y, FOOD)
    for (const koi of this.fish) this.drawKoi(koi)

    const ui = frame.cells.chars.slice() // what was drawn before the fish
    const blank = (at: number, column: number) => column < 0 || column >= columns || ui[at] === 32
    for (let row = 0; row < rows; row++) { // two pixels to a cell: ▀ in the top colour over the bottom one
      for (let column = 0; column < columns; column++) {
        const at = row * columns + column
        if (!blank(at, column) || !blank(at - 1, column - 1) || !blank(at + 1, column + 1)) continue // behind text
        const top = this.pixels[row * 2 * columns + column]!, bottom = this.pixels[(row * 2 + 1) * columns + column]!
        if (top < 0 && bottom < 0) continue
        if (bottom < 0) text(frame, column, row, "▀", { fg: hex(top) })
        else if (top < 0) text(frame, column, row, "▄", { fg: hex(bottom) })
        else if (top === bottom) text(frame, column, row, "█", { fg: hex(top) })
        else text(frame, column, row, "▀", { fg: hex(top), bg: hex(bottom) })
      }
    }
  }
}
