/** The settings panel, centred over everything else. Its rows and key handling live in settings/menu.ts. */
import { drawBox, type Frame, paint, type StyleInput, text, widthOf } from "tui"
import { type Choice, choiceOf } from "../settings/config.ts"
import { label as keyLabel } from "../settings/keys.ts"
import { type Menu, ROWS } from "../settings/menu.ts"

const WIDTH = 46
const DIM: StyleInput = { dim: true }
const VISUALIZER: Record<string, string> = { audio: "real audio", decorative: "decorative", off: "off" }
const FISH: Record<string, string> = { feed: "swim + feed", swim: "swim only", off: "off" }

/** How a choice reads in the panel. */
export function choiceText(field: Choice, value: string | number) {
  if (field === "visualizer") return VISUALIZER[value] ?? String(value)
  if (field === "fish") return FISH[value] ?? String(value)
  if (field === "quote_minutes") return value ? `every ${value} min` : "never"
  return value ? `${value} s` : "off" // countdown
}

export function drawSettings(frame: Frame, menu: Menu, accent: number, highlight: number) {
  const { columns: w, rows: h } = frame.rect
  const put = (y: number, x: number, s: string, style: StyleInput = {}) => text(frame, x, y, s, style)
  const bw = Math.min(WIDTH, w), bh = ROWS.length + 7
  const top = Math.max(0, Math.floor((h - bh) / 2)), left = Math.floor((w - bw) / 2)
  const box = { x: left, y: top, columns: bw, rows: bh }
  paint(frame, box) // over everything behind it
  drawBox(frame.cells, box, {
    border: "rounded", style: frame.styles.style(DIM), title: " settings ",
    titleStyle: frame.styles.style({ fg: accent, bold: true }),
  })

  let y = top + 2
  ROWS.forEach(([kind, field, label], i) => {
    if (kind === "key" && ROWS[i - 1]![0] !== "key") { // a heading over the key bindings
      put(y + 1, left + 4, "keys", DIM)
      y += 2
    }
    const selected = i === menu.row
    let value = ""
    if (kind === "choice") {
      value = choiceText(field, choiceOf(menu.settings, field))
      if (selected) value = `‹ ${value} ›`
    } else if (kind === "key") {
      value = selected && menu.capturing ? "press a key…" : keyLabel(menu.settings.keys[field])
    }
    put(y, left + 2, selected ? "›" : " ", { fg: accent, bold: true })
    put(y, left + 4, label, selected ? {} : DIM)
    put(y, left + bw - 3 - widthOf(value), value, selected ? { fg: menu.capturing ? accent : highlight, bold: true } : {})
    y += 1
  })

  const hint = menu.capturing ? "esc cancel" : "↑↓ move · ←→ change · enter set · esc close"
  put(top + bh - 2, left + Math.floor((bw - widthOf(hint)) / 2), hint, DIM)
}
