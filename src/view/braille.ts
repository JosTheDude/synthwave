/**
 * A canvas of braille dots, 2 across and 4 down per cell, that draws only into cells the rest of the
 * screen left blank, so whatever it holds passes behind text on the terminal's own background.
 */
import { type Frame, text } from "tui"

// The bit for each dot in a braille cell, by row then column (Unicode's braille patterns, U+2800).
const BIT = [0x01, 0x08, 0x02, 0x10, 0x04, 0x20, 0x40, 0x80]
const BLANK = 0x20 // a cell nothing was written to holds a space

/**
 * Whether the terminal likely has a font with braille. Legacy Windows consoles (not Windows Terminal or an
 * editor's terminal) default to fonts without it, where every dot would show as a box.
 */
export function brailleSupported(env: Record<string, string | undefined> = process.env, platform = process.platform) {
  return platform !== "win32" || Boolean(env.WT_SESSION || env.TERM_PROGRAM)
}

export class Dots {
  columns = 0
  rows = 0
  private bits = new Uint8Array(0)
  private colors = new Int16Array(0)

  /** Width and height in dots. */
  get width() {
    return this.columns * 2
  }

  get height() {
    return this.rows * 4
  }

  /** Matches the canvas to a frame's size; true when the size changed. Clears it either way. */
  fit(columns: number, rows: number) {
    const changed = columns !== this.columns || rows !== this.rows
    if (changed) {
      this.columns = columns
      this.rows = rows
      this.bits = new Uint8Array(columns * rows)
      this.colors = new Int16Array(columns * rows)
    } else {
      this.bits.fill(0)
    }
    return changed
  }

  /** Sets the dot at x, y (in dots, fractions allowed) in a 256-colour index; a cell shows its last colour. */
  set(x: number, y: number, color: number) {
    const px = Math.floor(x), py = Math.floor(y)
    if (px < 0 || py < 0 || px >= this.columns * 2 || py >= this.rows * 4) return
    const at = (py >> 2) * this.columns + (px >> 1)
    this.bits[at]! |= BIT[(py & 3) * 2 + (px & 1)]!
    this.colors[at] = color
  }

  /** Draws every cell holding dots in rows top..bottom-1, skipping cells that hold anything else or sit next to text. */
  draw(frame: Frame, top = 0, bottom = this.rows) {
    const { columns } = this
    const under = frame.cells.chars.slice() // the screen as drawn before the dots
    const open = (at: number, column: number) => column < 0 || column >= columns || under[at] === BLANK
    for (let row = Math.max(0, top); row < Math.min(this.rows, bottom); row++) {
      for (let column = 0; column < columns; column++) {
        const at = row * columns + column, bits = this.bits[at]!
        if (bits === 0 || !open(at, column) || !open(at - 1, column - 1) || !open(at + 1, column + 1)) continue
        text(frame, column, row, String.fromCharCode(0x2800 + bits), { fg: this.colors[at]! })
      }
    }
  }
}
