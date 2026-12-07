/**
 * The koi visualizer: a pond seen from above, where a small shoal circles under rippling light.
 * They swim while the music plays and drift when it's paused.
 * Adapted from tui's koi example (Apache-2.0, vercel-labs/tui examples/koi.ts), resized for a short, wide strip.
 */
import { drawShader, type Frame, type Rect } from "tui"

const WATER = 0x0b1140, DEEP = 0x060a2b, LIGHT = 0x3a56c8, SHADOW = 0x02030f
const VERMILION = 0xf0452a, WHITE = 0xf7f1e6, INK = 0x1a1a24, GOLD = 0xf2b33d
const LOOKS: [number, number][] = [ // base colour, patch colour
  [WHITE, VERMILION], [VERMILION, WHITE], [WHITE, INK], [WHITE, VERMILION], [GOLD, GOLD], [VERMILION, VERMILION],
]

interface Koi {
  x: number
  y: number
  heading: number
  speed: number
  beat: number // how far through its tail beat, in radians
  turn: number // its eased turn rate, so the body bends into a turn
  long: number
  base: number
  patch: number
  seed: number
}

function mix(under: number, color: number, cover: number) {
  const ch = (shift: number) => {
    const a = (under >> shift) & 255
    return Math.round(a + (((color >> shift) & 255) - a) * cover) << shift
  }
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

export class Pond {
  wide = 0
  tall = 0
  colors = new Int32Array(1)
  fish: Koi[] = []
  last = -1
  seed = 12345

  random() {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  /** Fills the pond again for a new size: about one fish per 900 pixels, 3 to 7 of them. */
  resize(wide: number, tall: number) {
    this.wide = wide
    this.tall = tall
    this.colors = new Int32Array(Math.max(1, wide * tall))
    this.fish = []
    const count = Math.max(3, Math.min(7, Math.round((wide * tall) / 900)))
    for (let i = 0; i < count; i++) {
      const look = LOOKS[i % LOOKS.length]!
      const angle = (i / count) * Math.PI * 2 + this.random() * 0.4
      this.fish.push({
        x: wide / 2 + Math.cos(angle) * wide * 0.3,
        y: tall / 2 + Math.sin(angle) * tall * 0.3,
        heading: angle + Math.PI / 2,
        speed: 8,
        beat: this.random() * 6,
        turn: 0,
        long: Math.max(8, Math.min(15, tall * 0.4)) * (0.85 + this.random() * 0.3),
        base: look[0],
        patch: look[1],
        seed: this.random() * 100,
      })
    }
  }

  plot(x: number, y: number, color: number, cover = 1) {
    const px = x | 0, py = y | 0
    if (px < 0 || py < 0 || px >= this.wide || py >= this.tall || cover <= 0) return
    const at = py * this.wide + px
    this.colors[at] = cover >= 1 ? color : mix(this.colors[at]!, color, cover)
  }

  /** Steers each fish round the pond's middle, apart from the others and off the edges. */
  step(dt: number, energy: number) {
    const { wide, tall } = this
    const edge = Math.min(10, tall * 0.25)
    for (const koi of this.fish) {
      // an ellipse round the middle, so a wide pond gets a wide loop
      const dx = (koi.x - wide / 2) / (wide / 2), dy = (koi.y - tall / 2) / (tall / 2)
      const reach = Math.hypot(dx, dy) + 0.01
      let wantX = -dy / reach + (dx / reach) * (0.6 - reach) * 1.5
      let wantY = dx / reach + (dy / reach) * (0.6 - reach) * 1.5
      for (const other of this.fish) {
        if (other === koi) continue
        const ox = koi.x - other.x, oy = koi.y - other.y
        const distance = Math.hypot(ox, oy) + 0.01, room = koi.long * 0.7
        if (distance < room) {
          wantX += (ox / distance) * (room - distance) * 0.15
          wantY += (oy / distance) * (room - distance) * 0.15
        }
      }
      if (koi.x < edge) wantX += (edge - koi.x) * 0.3
      if (koi.x > wide - edge) wantX -= (koi.x - (wide - edge)) * 0.3
      if (koi.y < edge) wantY += (edge - koi.y) * 0.3
      if (koi.y > tall - edge) wantY -= (koi.y - (tall - edge)) * 0.3

      let off = Math.atan2(wantY, wantX) - koi.heading
      off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2 // to -π..π
      koi.turn += (Math.max(-1.5, Math.min(1.5, off * 3.5)) - koi.turn) * Math.min(1, dt * 7)
      koi.heading += koi.turn * dt
      const pace = (3 + 9 * energy) * (0.9 + (koi.seed % 5) * 0.05) // a drift when paused, a swim when playing
      koi.speed += (pace - koi.speed) * Math.min(1, dt * 1.6)
      koi.x += Math.cos(koi.heading) * koi.speed * dt
      koi.y += Math.sin(koi.heading) * koi.speed * dt
      koi.beat += dt * (1.5 + koi.speed * 0.35)
    }
  }

  drawKoi(koi: Koi, shadow: boolean) {
    const steps = Math.ceil(koi.long * 2)
    let x = koi.x, y = koi.y
    const lift = shadow ? 3 : 0
    for (let i = 0; i <= steps; i++) { // the spine from the nose back, bent into a turn, a wave running to the tail
      const share = i / steps
      const local = koi.heading + Math.PI + Math.sin(koi.beat - share * 5.2) * 0.5 * share ** 1.4 - koi.turn * 0.16 * share
      const nx = -Math.sin(local), ny = Math.cos(local)
      const half = girth(share, koi.long)
      for (let side = -half; side <= half; side += 0.5) {
        const px = x + nx * side + lift, py = y + ny * side + lift
        if (shadow) {
          this.plot(px, py, SHADOW, 0.16)
          continue
        }
        const edge = 1 - Math.abs(side) / (half + 0.01)
        let color = patches(koi.seed, share * koi.long, side) > 0.42 ? koi.patch : koi.base
        color = mix(color, 0x1b1030, (1 - Math.min(1, edge * 2.2)) * 0.5) // rounder in the middle
        this.plot(px, py, color, Math.min(1, 0.55 + edge * 2))
      }
      if (!shadow && Math.abs(share - 0.07) < 0.5 / steps) {
        this.plot(x + nx * half * 0.8, y + ny * half * 0.8, INK)
        this.plot(x - nx * half * 0.8, y - ny * half * 0.8, INK)
      }
      x += Math.cos(local) * 0.5
      y += Math.sin(local) * 0.5
      if (i === steps) { // the tail fin, a fan following the last of the wave
        const fan = koi.long * 0.3
        for (let r = 0; r < fan; r += 0.5) {
          const spread = (r / fan) * koi.long * 0.16, sway = Math.sin(koi.beat - 5.6) * r * 0.35
          for (let side = -spread; side <= spread; side += 0.5) {
            this.plot(x + Math.cos(local) * r + nx * (side + sway) + lift, y + Math.sin(local) * r + ny * (side + sway) + lift,
              shadow ? SHADOW : mix(koi.base, 0xffffff, 0.45), shadow ? 0.1 : 0.5)
          }
        }
      }
    }
  }

  /** Steps the shoal and draws the pond into rect: one pixel across a cell, two down. */
  draw(frame: Frame, rect: Rect, now: number, energy: number) {
    if (rect.columns < 8 || rect.rows < 2) return
    if (rect.columns !== this.wide || rect.rows * 2 !== this.tall) this.resize(rect.columns, rect.rows * 2)
    const dt = this.last < 0 ? 0 : Math.max(0, Math.min(0.05, now - this.last))
    this.last = now
    this.step(dt, energy)

    const { wide, tall } = this
    for (let y = 0; y < tall; y++) { // deeper at its edges, with slow bands of light on its floor
      for (let x = 0; x < wide; x++) {
        const out = Math.hypot((x - wide / 2) / wide, (y - tall / 2) / tall) * 1.4
        const light = Math.sin(x * 0.11 + Math.sin(y * 0.14 + now * 0.5) * 2.2 + now * 0.35) +
          Math.sin(y * 0.26 - Math.sin(x * 0.06 - now * 0.4) * 2.4 - now * 0.3)
        let color = mix(WATER, DEEP, Math.min(1, out * out * 1.5))
        if (light > 1.25) color = mix(color, LIGHT, (light - 1.25) * 0.5)
        this.colors[y * wide + x] = color
      }
    }
    for (const koi of this.fish) this.drawKoi(koi, true)
    for (const koi of this.fish) this.drawKoi(koi, false)
    drawShader(frame, rect, (x, y) => this.colors[y * wide + x]!)
  }
}
