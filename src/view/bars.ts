/** The visualizer bars, drawn from the shown audio levels or from the decorative wave. */
import type { Frame } from "tui"
import { text } from "tui"

const BLOCKS = " ▁▂▃▄▅▆▇█" // eighths of a cell
export const MAX_ROWS = 12

/** Bands linearly interpolated at x in 0..1, so any number of bars can show them. */
export function sample(bands: readonly number[], x: number) {
  const pos = x * (bands.length - 1)
  const i = Math.min(Math.trunc(pos), bands.length - 2)
  return bands[i]! + (bands[i + 1]! - bands[i]!) * (pos - i)
}

/** The decorative mode: layered sines in about 0..1, fluid at any frame rate. */
export const wave = (i: number, t: number) =>
  0.5 + 0.22 * Math.sin(t * 1.3 + i * 0.45) + 0.16 * Math.sin(t * 2.9 + i * 1.7) + 0.12 * Math.sin(t * 4.7 + i * 2.9)

/**
 * One bar every other column from x across width, standing on the row above bottom and up to rows high.
 * Each bar is height(i) of the way up, times energy; colours run along the gradient from left to right.
 */
export function drawBars(frame: Frame, x: number, bottom: number, width: number, rows: number,
  gradient: readonly number[], energy: number, height: (i: number, count: number) => number) {
  const count = Math.floor(width / 2), n = gradient.length
  const eighths = Array.from({ length: count }, (_, i) => Math.trunc(energy * height(i, count) * rows * 8))
  for (let r = 0; r < rows; r++) { // bottom row first
    const line = eighths.map((e) => BLOCKS[Math.max(0, Math.min(8, e - r * 8))]).join(" ")
    for (let c = 0; c < n; c++) { // one colour per band of columns
      const a = Math.floor((c * width) / n), b = Math.floor(((c + 1) * width) / n)
      text(frame, x + a, bottom - 1 - r, line.slice(a, b), { fg: gradient[c] })
    }
  }
}
