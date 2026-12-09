/** Entry point for `synthwave`: checks for updates and tools, then runs the player in tui's loop. */
import { runApp } from "tui"
import { App, clock } from "./app.ts"
import { missingTools } from "./platform/tools.ts"
import { check, cleanup } from "./platform/update.ts"
import { Mpv } from "./player/mpv.ts"
import { load } from "./settings/config.ts"
import { draw, fishShown, onButton } from "./view/screen.ts"

const FRAME_MS = 33, IDLE_MS = 500 // ~30 fps while anything moves, otherwise barely wake up

cleanup()
await check()
const missing = missingTools()
if (missing.length) {
  console.error(`synthwave needs ${missing.join(" and ")} on your PATH (see Install in the README)`)
  process.exit(1)
}

const settings = load()
const mpv = new Mpv(settings.volume) // connects once the first frame is up: mpv takes a moment to start
const app = new App(settings, mpv)
let timer: ReturnType<typeof setTimeout> | undefined
const ui = runApp({
  mouse: true,
  view(frame) {
    const now = clock()
    app.tick(now)
    const animating = draw(frame, app, now)
    clearTimeout(timer)
    timer = setTimeout(() => ui.redraw(), animating ? FRAME_MS : IDLE_MS)
  },
  keys(key, frame) {
    const now = clock()
    if (key.name === "mouse") {
      const mouse = key.mouse
      if (onButton(mouse, frame.rect.columns)) app.newQuote(now)
      else if (mouse && fishShown(app) && app.onClick(mouse, now)) ui.redraw()
      return true
    }
    const handled = app.onKey(key, now)
    if (handled === "quit") ui.stop()
    return handled !== false
  },
  onSignal: () => mpv.close(), // closing the terminal still stops mpv
})
const queue = mpv.onMessage // the app's inbox
mpv.onMessage = (msg) => {
  queue(msg)
  if (msg.event) ui.redraw() // show news now; replies (the ~30/s level polls) wait for the frame timer
}
let died = ""
const onExit = (code: number | null) => ((died = `synthwave: mpv exited (${code})`), ui.exit(1))
mpv.proc.once("exit", onExit)
mpv.connect().catch(() => ((died = "synthwave: couldn't connect to mpv"), ui.exit(1)))
const code = await ui.done()
clearTimeout(timer)
mpv.proc.off("exit", onExit)
await mpv.close()
if (died) console.error(died)
process.exit(code === 130 ? 0 : code) // Ctrl+C is a normal way out
