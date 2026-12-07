/** Drawing. Each frame is redrawn from App state; tui only sends the cells that changed. */
import { drawBox, type Frame, type Mouse, paint, type StyleInput, text, truncate, widthOf, wrap } from "tui"
import type { App } from "./app.ts"
import { type Choice, choiceOf } from "./config.ts"
import { type Keymap, label as keyLabel } from "./keys.ts"
import { type Menu, ROWS } from "./settings.ts"
import { Pond } from "./koi.ts"
import { STATIONS } from "./stations.ts"
import { sample, wave } from "./visualizer.ts"

// Per station, in STATIONS order: an 8-step 256-colour gradient (accent -> highlight) and the quote colour.
// tui maps them down on terminals with fewer colours.
const THEMES: [number[], number][] = [
  [[199, 205, 213, 177, 141, 105, 75, 51], 183], // synthwave
  [[203, 209, 215, 221, 186, 150, 114, 79], 223], // lofi
  [[99, 105, 111, 117, 75, 69, 63, 57], 153], // sleep
  [[130, 166, 172, 208, 214, 220, 221, 228], 222], // jazz
  [[190, 154, 118, 82, 46, 48, 43, 37], 157], // house
  [[67, 68, 74, 110, 116, 152, 153, 159], 195], // rainy
  [[29, 35, 41, 48, 79, 115, 151, 157], 194], // ambient
  [[88, 124, 160, 196, 161, 125, 89, 53], 217], // dark
]
const BLOCKS = " ▁▂▃▄▅▆▇█"
const LOGO = "◓", TITLE = "synthwave" // a sun setting on the horizon
export const BUTTON = "↻ new quote" // top right, clickable
const TYPE_SPEED = 40 // quote characters revealed per second
const MAX_BAR_ROWS = 12
const VISUALIZER_TEXT: Record<string, string> = { audio: "real audio", decorative: "decorative", koi: "koi pond", off: "off" }
const MENU_WIDTH = 46
const DIM: StyleInput = { dim: true }
const pond = new Pond()

/** True if the mouse event is a left click on the new-quote button. */
export function onButton(mouse: Mouse | undefined, width: number) {
  if (!mouse || mouse.action !== "press" || mouse.button !== "left") return false
  const left = width - 2 - BUTTON.length
  return mouse.y === 1 && left <= mouse.x && mouse.x < left + BUTTON.length
}

/** Fits 80 columns with the default keys; the quote key lives on the button and in settings. */
export function helpLine(keymap: Keymap) {
  const k = Object.fromEntries(Object.entries(keymap).map(([action, key]) => [action, keyLabel(key)])) as Keymap
  return `${k.play} play · ${k.prev}/${k.next} station · ${k.louder}/${k.quieter} vol · ` +
    `${k.sleep} sleep · ${k.mute} mute · ${k.settings} settings · ${k.quit} quit`
}

function settingText(field: Choice, value: unknown) {
  if (field === "visualizer") return VISUALIZER_TEXT[value as string]!
  if (field === "quote_minutes") return value ? `every ${value} min` : "never"
  return value ? `${value} s` : "off" // countdown
}

/** [icon, text, right-aligned label] for the now-playing line. */
function status(app: App, now: number): [string, string, string] {
  if (app.autoplayAt) {
    return ["◌", `${STATIONS[app.station]![0]} starts in ${Math.ceil(app.autoplayAt - now)}…`, "enter to play now"]
  }
  if (app.props.pause) return ["❚❚", app.title, "paused"]
  if (app.playing) return ["▶", app.title, ""]
  return ["◌", app.title, app.banner ? "" : "tuning in…"]
}

/** Draws one frame; returns true while something is still animating. */
export function draw(frame: Frame, app: App, now: number) {
  const { columns: w, rows: h } = frame.rect
  const [palette, quoteColor] = THEMES[app.station]!
  const W = Math.max(0, w - 4), n = palette.length
  const color = (i: number, extra?: StyleInput): StyleInput => ({ fg: palette[i], ...extra })
  const pink = color(0), cyan = color(n - 1)
  const put = (y: number, x: number, s: string, style: StyleInput = {}) => text(frame, x, y, s, style)

  put(1, 2, LOGO, color(0, { bold: true }))
  put(1, 4, TITLE, { bold: true })
  const left = w - 2 - BUTTON.length
  put(1, left, BUTTON[0]!, { fg: quoteColor, bold: true })
  put(1, left + 1, BUTTON.slice(1), DIM)
  if (app.sleepAt) {
    const timer = `☾ ${Math.ceil((app.sleepAt - now) / 60)}m`
    put(1, left - 3 - widthOf(timer), timer, pink)
  }

  const [quote, who] = app.quote
  const lines = wrap(`“${quote}”`, Math.max(10, W)), credit = `— ${who}`
  let shown = Math.trunc((now - app.quoteAt) * TYPE_SPEED) // typewriter reveal, counted down line by line
  lines.forEach((line, i) => {
    put(3 + i, Math.floor((w - widthOf(line)) / 2), [...line].slice(0, Math.max(0, shown)).join(""),
      { fg: quoteColor, italic: true })
    shown -= [...line].length
  })
  put(4 + lines.length, Math.floor((w - widthOf(credit)) / 2), credit.slice(0, Math.max(0, shown)), DIM)

  const horizon = h - 8
  const rows = Math.max(0, Math.min(horizon - 8, MAX_BAR_ROWS)) // stay clear of the quote
  const mode = app.settings.visualizer, count = Math.floor(W / 2)
  if (mode === "koi") {
    const top = 6 + lines.length // the pond takes all the room under the quote
    pond.draw(frame, { x: 2, y: top, columns: W, rows: Math.max(0, horizon - top) }, now, app.energy)
  } else if (mode !== "off" && app.energy) {
    const heights = Array.from({ length: count }, (_, i) =>
      mode === "audio" ? sample(app.bands, i / Math.max(1, count - 1)) : wave(i, now))
    const eighths = heights.map((height) => Math.trunc(app.energy * height * rows * 8))
    for (let r = 0; r < rows; r++) { // bottom row first
      const line = eighths.map((e) => BLOCKS[Math.max(0, Math.min(8, e - r * 8))]).join(" ")
      for (let c = 0; c < n; c++) { // one colour per band of columns, accent on the left to highlight on the right
        const a = Math.floor((c * W) / n), b = Math.floor(((c + 1) * W) / n)
        put(horizon - 1 - r, 2 + a, line.slice(a, b), color(c))
      }
    }
  }
  put(horizon, 2, "▔".repeat(W), DIM)

  const [icon, title, label] = status(app, now)
  put(h - 6, 2, icon, color(0, { bold: true }))
  put(h - 6, 5, truncate(title, Math.max(0, W - 6 - widthOf(label)), ""))
  put(h - 6, w - 2 - widthOf(label), label, DIM)

  let x = 2
  STATIONS.forEach(([name], i) => {
    put(h - 5, x, name, i === app.station ? color(n - 1, { bold: true }) : DIM)
    x += name.length + 3
  })

  const mute = app.props.mute, bar = Math.max(0, Math.min(24, W - 30))
  const filled = Math.round((app.volume / 100) * bar)
  put(h - 3, 2, "vol", DIM)
  put(h - 3, 6, "━".repeat(filled), mute ? DIM : cyan)
  put(h - 3, 6 + filled, "─".repeat(bar - filled), DIM)
  put(h - 3, 7 + bar, mute ? "muted" : `${app.volume}%`, mute ? DIM : cyan)
  const clock = new Date(app.listened * 1000).toISOString().slice(11, 19)
  put(h - 3, w - 2 - clock.length, clock, pink)
  put(h - 2, 2, helpLine(app.settings.keys), DIM)
  if (app.menu) drawMenu(frame, app.menu, palette)
  return mode === "koi" || (mode !== "off" && Boolean(app.energy)) || shown < credit.length
}

/** The settings panel, centred over everything else. */
function drawMenu(frame: Frame, menu: Menu, palette: number[]) {
  const { columns: w, rows: h } = frame.rect
  const pink = palette[0]!, cyan = palette.at(-1)!
  const put = (y: number, x: number, s: string, style: StyleInput = {}) => text(frame, x, y, s, style)
  const bw = Math.min(MENU_WIDTH, w), bh = ROWS.length + 7
  const top = Math.max(0, Math.floor((h - bh) / 2)), left = Math.floor((w - bw) / 2)
  const box = { x: left, y: top, columns: bw, rows: bh }
  paint(frame, box) // over the visualizer
  drawBox(frame.cells, box, {
    border: "rounded", style: frame.styles.style(DIM), title: " settings ",
    titleStyle: frame.styles.style({ fg: pink, bold: true }),
  })

  let y = top + 2
  ROWS.forEach(([kind, field, label], i) => {
    if (kind === "key" && ROWS[i - 1]![0] !== "key") {
      put(y + 1, left + 4, "keys", DIM)
      y += 2
    }
    const selected = i === menu.row
    let value = ""
    if (kind === "choice") {
      value = settingText(field, choiceOf(menu.settings, field))
      if (selected) value = `‹ ${value} ›`
    } else if (kind === "key") {
      value = selected && menu.capturing ? "press a key…" : keyLabel(menu.settings.keys[field])
    }
    put(y, left + 2, selected ? "›" : " ", { fg: pink, bold: true })
    put(y, left + 4, label, selected ? {} : DIM)
    put(y, left + bw - 3 - widthOf(value), value, selected ? { fg: menu.capturing ? pink : cyan, bold: true } : {})
    y += 1
  })

  const hint = menu.capturing ? "esc cancel" : "↑↓ move · ←→ change · enter set · esc close"
  put(top + bh - 2, left + Math.floor((bw - widthOf(hint)) / 2), hint, DIM)
}
