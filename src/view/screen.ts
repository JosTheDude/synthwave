/** The main screen. Each frame is redrawn from App state; tui only sends the cells that changed. */
import { type Frame, type Mouse, type StyleInput, text, truncate, widthOf, wrap } from "tui"
import type { App } from "../app.ts"
import { STATIONS } from "../data/stations.ts"
import { type Keymap, label as keyLabel } from "../settings/keys.ts"
import { drawBars, MAX_ROWS, sample, wave } from "./bars.ts"
import { brailleSupported } from "./braille.ts"
import { drawSettings } from "./settings-panel.ts"
import { THEMES } from "./theme.ts"

const LOGO = "◓", TITLE = "synthwave" // a sun setting on the horizon
export const BUTTON = "↻ new quote" // top right, clickable
const TYPE_SPEED = 40 // quote characters revealed per second
const DIM: StyleInput = { dim: true }
const BRAILLE = brailleSupported()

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

/** Whether fish are drawn: wanted, and the terminal can show them. */
export const fishShown = (app: App) => app.settings.fish !== "off" && BRAILLE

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
  const { gradient, quote: quoteColor } = THEMES[app.station]!
  const W = Math.max(0, w - 4), n = gradient.length
  const accent = gradient[0]!, highlight = gradient[n - 1]!
  const put = (y: number, x: number, s: string, style: StyleInput = {}) => text(frame, x, y, s, style)

  put(1, 2, LOGO, { fg: accent, bold: true })
  put(1, 4, TITLE, { bold: true })
  const left = w - 2 - BUTTON.length
  put(1, left, BUTTON[0]!, { fg: quoteColor, bold: true })
  put(1, left + 1, BUTTON.slice(1), DIM)
  if (app.sleepAt) {
    const timer = `☾ ${Math.ceil((app.sleepAt - now) / 60)}m`
    put(1, left - 3 - widthOf(timer), timer, { fg: accent })
  }

  const [quote, who] = app.quote
  const lines = wrap(`“${quote}”`, Math.max(10, W)), credit = `— ${who}`
  let shown = Math.trunc((now - app.quoteAt) * TYPE_SPEED) // typewriter reveal, counted down line by line
  const horizon = h - 8, fits = 4 + lines.length < horizon // a short terminal drops the quote, not the controls
  if (fits) lines.forEach((line, i) => {
    put(3 + i, Math.floor((w - widthOf(line)) / 2), [...line].slice(0, Math.max(0, shown)).join(""),
      { fg: quoteColor, italic: true })
    shown -= [...line].length
  })
  if (fits) put(4 + lines.length, Math.floor((w - widthOf(credit)) / 2), credit.slice(0, Math.max(0, shown)), DIM)

  const mode = app.settings.visualizer
  const bars = mode !== "off" && app.energy > 0
  if (bars) {
    const rows = Math.max(0, Math.min(horizon - 8, MAX_ROWS)) // stay clear of the quote
    drawBars(frame, 2, horizon, W, rows, gradient, app.energy, (i, count) =>
      mode === "audio" ? sample(app.bands, i / Math.max(1, count - 1)) : wave(i, now))
  }
  put(horizon, 2, "▔".repeat(W), DIM)

  const [icon, title, label] = status(app, now)
  const room = Math.max(0, W - 6 - widthOf(label))
  const message = app.banner ? wrap(title, Math.max(10, room)).slice(0, 2) : [title] // errors may use the blank row above
  put(h - 5 - message.length, 2, icon, { fg: accent, bold: true })
  message.forEach((line, i) => put(h - 5 - message.length + i, 5, truncate(line, room, "")))
  put(h - 6, w - 2 - widthOf(label), label, DIM)

  let x = 2
  STATIONS.forEach(([name], i) => {
    put(h - 5, x, name, i === app.station ? { fg: highlight, bold: true } : DIM)
    x += name.length + 3
  })

  const mute = app.props.mute, bar = Math.max(0, Math.min(24, W - 30))
  const filled = Math.round((app.volume / 100) * bar), volume = mute ? DIM : { fg: highlight }
  put(h - 3, 2, "vol", DIM)
  put(h - 3, 6, "━".repeat(filled), volume)
  put(h - 3, 6 + filled, "─".repeat(bar - filled), DIM)
  put(h - 3, 7 + bar, mute ? "muted" : `${app.volume}%`, volume)
  const clock = new Date(app.listened * 1000).toISOString().slice(11, 19)
  put(h - 3, w - 2 - clock.length, clock, { fg: accent })
  put(h - 2, 2, helpLine(app.settings.keys), DIM)

  const fish = fishShown(app) && !app.menu
  if (fish) { // last: they fill only what the rest left blank, between the quote's credit and the horizon
    const swell = mode === "audio" ? Math.min(1, app.loudness * 2) : 0.6
    const colors = [accent, highlight, gradient[3]!, quoteColor, gradient[5]!, gradient[2]!]
    app.school.draw(frame, now, { energy: app.energy, swell }, { fish: colors, food: quoteColor },
      { top: 6 + lines.length, bottom: horizon })
  }
  if (app.menu) drawSettings(frame, app.menu, accent, highlight)
  return fish || bars || shown < credit.length
}
