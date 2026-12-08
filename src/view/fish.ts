/**
 * Koi that swoop across the terminal behind everything, in braille dots on its own background.
 *
 * Each fish cruises along a slow travelling wave, and the waves swell and quicken with the music.
 * A click drops food that sinks while the fish dart for it; a click on a fish startles it away.
 * They wrap round the edges, so the school never piles up against a wall.
 * Body shape and tail beat are adapted from tui's koi example (Apache-2.0, vercel-labs/tui examples/koi.ts).
 */
import type { Frame } from "tui"
import { Dots } from "./braille.ts"

// All sizes and positions are in braille dots: 2 per cell across, 4 down, which come out about square.
const LENGTH = 16 // nose to tail root
const TAIL = 5
const DEPTH = 2.8 // half the body's height at its widest
const MAX_PITCH = 0.5 // radians a cruising fish climbs or dives at most, so swoops stay gentle
const FOOD_LIFE = 14, RIPPLE_LIFE = 0.9 // seconds
const SINK = 2.5 // dots a second

interface Koi {
  x: number
  y: number
  heading: number // radians, 0 = right, y grows down
  speed: number
  dir: 1 | -1 // which way it cruises
  lane: number // the height its wave rides around
  phase: number
  wavelength: number
  pace: number // its own speed, as a share of the school's
  beat: number // tail beat, radians
  color: number
  startled: number // until when it darts away from a click
}
interface Spot {
  x: number
  y: number
  at: number
}

/** What the music is doing: energy eases in while it plays (0..1), swell follows its loudness (0..1). */
export interface Mood {
  energy: number
  swell: number
}

/** 256-colour indices: one per fish, cycling, and one for food and ripples. */
export interface Colors {
  fish: readonly number[]
  food: number
}

/** The rows the school swims in: top inclusive, bottom exclusive. */
export interface Area {
  top: number
  bottom: number
}

/** The body's half height at a share of the way from nose (0) to tail root (1). */
function girth(t: number) {
  return t < 0.25 ? Math.sqrt(t / 0.25) : 1 - ((t - 0.25) / 0.75) ** 1.6 * 0.82
}

/** The shortest signed turn from one angle to another. */
function turnTo(from: number, to: number) {
  const off = to - from
  return off - Math.round(off / (Math.PI * 2)) * Math.PI * 2
}

export class School {
  readonly dots = new Dots()
  fish: Koi[] = []
  food: Spot[] = []
  ripples: Spot[] = []
  private last = -1
  private seed = 12345
  private top = 0 // the swimming area, in dots
  private bottom = 0

  /** Deterministic, so tests and screenshots repeat. */
  private random() {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  /** How far a cruising fish swoops above and below its lane: more with louder music. */
  private amplitude(swell: number) {
    return Math.min(14, (this.bottom - this.top) * (0.04 + 0.08 * swell))
  }

  /** A lane near the given height, or anywhere, far enough inside the area for a full swoop. */
  private pickLane(koi: Koi, near = -1) {
    const middle = (this.top + this.bottom) / 2
    const margin = Math.min((this.bottom - this.top) / 2, this.amplitude(1) + DEPTH * 2)
    const lane = near >= 0 ? near : this.top + margin + this.random() * (this.bottom - this.top - margin * 2)
    koi.lane = Math.max(Math.min(middle, this.top + margin), Math.min(Math.max(middle, this.bottom - margin), lane))
  }

  /** One fish per ~300 cells of water, 2 to 6 of them, spread over the height and both ways across. */
  private populate(colors: readonly number[]) {
    const { width } = this.dots
    const cells = (this.dots.columns * (this.bottom - this.top)) / 4
    const count = Math.max(2, Math.min(6, Math.round(cells / 300)))
    this.fish = []
    for (let i = 0; i < count; i++) {
      const dir = this.random() < 0.5 ? 1 : -1
      const koi: Koi = {
        x: this.random() * width, y: 0, heading: dir > 0 ? 0 : Math.PI, speed: 10, dir,
        lane: 0, phase: this.random() * Math.PI * 2, wavelength: 140 + this.random() * 80,
        pace: 0.8 + this.random() * 0.4, beat: this.random() * 6, color: colors[i % colors.length]!, startled: -1,
      }
      this.pickLane(koi, this.top + (this.bottom - this.top) * (0.15 + (0.7 * (i + 0.5)) / count))
      koi.y = koi.lane
      this.fish.push(koi)
    }
  }

  /** A left click at a cell: startles a fish there, else drops food. False when it's outside the water. */
  click(column: number, row: number, now: number) {
    const x = column * 2 + 1, y = row * 4 + 2
    if (y < this.top || y >= this.bottom) return false
    const hit = this.fish.find((koi) => Math.hypot(koi.x - x, koi.y - y) < LENGTH * 0.6)
    if (hit) {
      hit.heading += (this.random() < 0.5 ? -1 : 1) * Math.PI * 0.6
      hit.startled = now + 0.7
      return true
    }
    for (let i = 0; i < 3; i++) this.food.push({ x: x + (this.random() - 0.5) * 6, y: y + (this.random() - 0.5) * 3, at: now })
    this.ripples.push({ x, y, at: now })
    return true
  }

  private step(dt: number, now: number, swell: number) {
    const { width } = this.dots
    for (const f of this.food) f.y += SINK * dt
    this.food = this.food.filter((f) => now - f.at < FOOD_LIFE && f.y < this.bottom)
    this.ripples = this.ripples.filter((r) => now - r.at < RIPPLE_LIFE)
    const amplitude = this.amplitude(swell)

    for (const koi of this.fish) {
      let meal: Spot | null = null, near = Infinity
      for (const f of this.food) {
        const d = Math.hypot(f.x - koi.x, f.y - koi.y)
        if (d < near) (near = d), (meal = f)
      }
      const startled = now < koi.startled
      let target = koi.heading // a startled fish holds its new course
      if (meal && !startled) {
        target = Math.atan2(meal.y - koi.y, meal.x - koi.x)
      } else if (!startled) { // ride the wave a little way ahead, never steeper than MAX_PITCH
        const ahead = koi.x + koi.dir * 16
        const crest = koi.lane + amplitude * Math.sin((ahead / koi.wavelength) * Math.PI * 2 + koi.phase + now * 0.5)
        const pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, Math.atan2(crest - koi.y, 16)))
        target = koi.dir > 0 ? pitch : Math.PI - pitch
      }
      const rate = meal || startled ? 5 : 1.4 // radians a second at most: smooth swoops, sharp dashes
      koi.heading += Math.max(-rate, Math.min(rate, turnTo(koi.heading, target) * 4)) * dt

      const want = startled ? 75 : meal ? 55 : (7 + 18 * swell) * koi.pace
      koi.speed += (want - koi.speed) * Math.min(1, dt * 3)
      koi.x += Math.cos(koi.heading) * koi.speed * dt
      koi.y += Math.sin(koi.heading) * koi.speed * dt
      koi.beat += dt * (2 + koi.speed * 0.3)

      if (meal && near < 3) {
        this.food.splice(this.food.indexOf(meal), 1)
        this.ripples.push({ x: meal.x, y: meal.y, at: now - RIPPLE_LIFE / 2 }) // a smaller one
      }
      if (meal || startled) { // pick up cruising from wherever the dash left it
        koi.dir = Math.cos(koi.heading) >= 0 ? 1 : -1
        this.pickLane(koi, koi.y)
      }
      const reach = LENGTH + TAIL
      if (koi.dir > 0 && koi.x > width + reach) (koi.x = -reach), this.pickLane(koi)
      if (koi.dir < 0 && koi.x < -reach) (koi.x = width + reach), this.pickLane(koi)
    }
  }

  /** Fills each dot inside a fish's outline, side on, with its back kept up whichever way it swims. */
  private drawKoi(koi: Koi) {
    const cos = Math.cos(koi.heading), sin = Math.sin(koi.heading), up = cos >= 0 ? 1 : -1
    const reach = LENGTH + TAIL, wag = Math.sin(koi.beat) * 0.45
    for (let py = Math.floor(koi.y - reach); py <= koi.y + reach; py++) {
      for (let px = Math.floor(koi.x - reach); px <= koi.x + reach; px++) {
        const dx = px + 0.5 - koi.x, dy = py + 0.5 - koi.y
        const along = -(dx * cos + dy * sin) // 0 at the nose, LENGTH at the tail root
        if (along < 0 || along > reach) continue
        const t = along / LENGTH
        const across = (dy * cos - dx * sin) * up - Math.sin(koi.beat - t * 3) * t * t * DEPTH * 0.5 // a wave down the body
        if (t <= 1) {
          if (Math.abs(across) > DEPTH * girth(t)) continue
          if (Math.hypot(along - LENGTH * 0.13, across + DEPTH * 0.3) < 0.9) continue // the eye: a gap in the dots
        } else { // the tail: a slim crescent that wags
          const r = (along - LENGTH) / TAIL, side = Math.abs(across - wag * r * TAIL)
          const spread = DEPTH * (0.2 + 0.95 * r)
          if (side > spread || (r > 0.35 && side < (r - 0.35) * spread * 1.9)) continue
        }
        this.dots.set(px, py, koi.color)
      }
    }
  }

  /** Steps the school and draws it into the area's cells still blank, so call it after the rest of the screen. */
  draw(frame: Frame, now: number, mood: Mood, colors: Colors, area: Area) {
    const { columns, rows } = frame.rect
    if (columns < 16 || area.bottom - area.top < 3) return
    const moved = area.top * 4 !== this.top || area.bottom * 4 !== this.bottom
    this.top = area.top * 4
    this.bottom = area.bottom * 4
    if (this.dots.fit(columns, rows) || moved || this.fish.length === 0) this.populate(colors.fish)
    this.fish.forEach((koi, i) => (koi.color = colors.fish[i % colors.fish.length]!)) // follow the station's theme
    const dt = this.last < 0 ? 0 : Math.max(0, Math.min(0.05, now - this.last))
    this.last = now
    this.step(dt, now, 0.15 + 0.85 * mood.energy * mood.swell)

    for (const r of this.ripples) { // a thin ring that spreads and thins out
      const age = (now - r.at) / RIPPLE_LIFE, radius = 2 + age * 12, count = Math.ceil(radius * 5)
      for (let i = 0; i < count; i++) {
        if ((i * 7) % 10 >= 10 * (1 - age)) continue
        const angle = (i / count) * Math.PI * 2
        this.dots.set(r.x + Math.cos(angle) * radius, r.y + Math.sin(angle) * radius, colors.food)
      }
    }
    for (const f of this.food) this.dots.set(f.x, f.y, colors.food)
    for (const koi of this.fish) this.drawKoi(koi)
    this.dots.draw(frame, area.top, area.bottom)
  }
}
