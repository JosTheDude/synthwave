import { expect, test } from "bun:test"
import { createTestApp } from "tui"
import { App } from "../src/app.ts"
import { defaults } from "../src/settings/config.ts"
import { brailleSupported } from "../src/view/braille.ts"
import { BUTTON, draw, onButton } from "../src/view/screen.ts"
import { fakeMpv } from "./helpers.ts"

function screen() {
  const mpv = fakeMpv()
  const app = new App({ ...defaults(), countdown: 0 }, mpv, 0)
  app.save = () => {} // keep the real settings file out of it
  let now = 0
  const tui = createTestApp({
    columns: 100,
    rows: 40,
    fps: 30, // so advance() draws a frame, as main.ts's timer does
    view: (frame) => (app.tick(now), draw(frame, app, now)),
    keys: (k) => app.onKey(k, now) === true,
  })
  return { app, mpv, tui, at: (t: number) => ((now = t), tui.advance(1)) }
}

test("draws the player", () => {
  const { app, tui, at } = screen()
  app.mpv.onMessage({ event: "property-change", name: "media-title", data: "synthwave radio 🌌 2026-12-07 10:00" })
  app.mpv.onMessage({ event: "file-loaded" })
  at(60) // long enough for the quote to type out
  const text = tui.screen().join("\n")
  for (const part of ["◓ synthwave", BUTTON, "synthwave radio 🌌", "lofi", "vol", "space play"]) {
    expect(text).toContain(part)
  }
  expect(text).not.toContain("2026-12-07") // the live stamp is dropped
})

test("keys drive mpv and the settings menu", () => {
  const { mpv, tui, at } = screen()
  at(1)
  tui.press("right")
  expect(mpv.sent).toContainEqual(["loadfile", "https://www.youtube.com/watch?v=rFZHOHl-L8A"])
  tui.press("o")
  expect(tui.screen().join("\n")).toContain("launch countdown")
  tui.press("escape")
  expect(tui.screen().join("\n")).not.toContain("launch countdown")
})

test("the new-quote button takes left clicks only", () => {
  const press = (x: number, y: number, button: "left" | "right" = "left") =>
    onButton({ action: "press", button, x, y }, 100)
  expect(press(87, 1)).toBe(true) // button spans columns 87..97 at width 100, row 1
  expect(press(97, 1)).toBe(true)
  expect(press(86, 1)).toBe(false)
  expect(press(90, 2)).toBe(false)
  expect(press(90, 1, "right")).toBe(false)
  expect(onButton({ action: "release", button: "left", x: 90, y: 1 }, 100)).toBe(false)
})

test("fish swim behind everything where braille shows, and can be turned off", () => {
  const braille = /[\u2801-\u28ff]/
  const on = screen()
  on.at(1)
  on.at(2)
  if (brailleSupported()) expect(on.tui.screen().join("")).toMatch(braille)
  else expect(on.tui.screen().join("")).not.toMatch(braille) // a legacy Windows console, as on CI
  const off = screen()
  off.app.settings.fish = "off"
  off.at(1)
  expect(off.tui.screen().join("")).not.toMatch(braille)
})

test("mpv's property changes are typed on the way in", () => {
  const { app } = screen()
  app.observe("volume", "loud")
  expect(app.props.volume).toBe(0)
  app.observe("media-title", "lofi radio 2026-12-08 09:00")
  expect(app.props["media-title"]).toBe("lofi radio") // the live stamp is dropped
  app.observe("unknown", 1)
  expect(Object.keys(app.props)).not.toContain("unknown")
})

test("a short terminal drops the quote instead of drawing it over the controls", () => {
  const { app, tui, at } = screen()
  at(60)
  tui.resize(40, 12)
  at(61)
  const rows = tui.screen()
  expect(rows.join("\n")).not.toContain(app.quote[1])
  expect(rows[12 - 2]).toContain("space play")
})

test("a load YouTube blocked says so, even at 80 columns, and the next load starts fresh", () => {
  const { app, tui, at } = screen()
  tui.resize(80, 24)
  const fail = (...log: string[]) => {
    app.mpv.onMessage({ event: "start-file" })
    for (const text of log) app.mpv.onMessage({ event: "log-message", text })
    app.mpv.onMessage({ event: "end-file", reason: "error" })
  }
  for (const text of ["ERROR: [youtube] x: Sign in to confirm you’re not a bot. Use --cookies", "HTTP error 429\n"]) {
    fail(text, "youtube-dl failed: unexpected error occurred\n")
    at(app.last + 1)
    expect(app.title).toBe("youtube appears to be blocking this connection. are you connected to a vpn?")
    expect(tui.screen().join(" ").replace(/\s+/g, " ")).toContain(app.title)
  }
  fail("ERROR: [youtube] x: Video unavailable")
  at(app.last + 1)
  expect(app.title).toBe("stream unavailable, try another station")
})
