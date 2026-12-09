import { beforeEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { defaults, load, save } from "../src/settings/config.ts"
import { DEFAULTS } from "../src/settings/keys.ts"
import { STATIONS } from "../src/data/stations.ts"

let path = ""
beforeEach(() => (path = join(mkdtempSync(join(tmpdir(), "synthwave-")), "nested", "synthwave.json")))
const write = (text: string) => (mkdirSync(dirname(path), { recursive: true }), writeFileSync(path, text))

test("defaults when missing", () => expect(load(path)).toEqual(defaults()))

test("round trip", () => {
  const settings = { ...defaults(), station: 3, volume: 40, visualizer: "off" as const, countdown: 0 as const }
  settings.keys.quit = "x"
  save(settings, path)
  expect(load(path)).toEqual(settings)
})

test("corrupt file falls back", () => {
  write("{garbage")
  expect(load(path)).toEqual(defaults())
  write("[1, 2]")
  expect(load(path)).toEqual(defaults())
})

test("out of range values are clamped", () => {
  write(`{"station": ${STATIONS.length + 1}, "volume": 500}`)
  expect([load(path).station, load(path).volume]).toEqual([1, 100])
})

test("bad values keep their default only", () => {
  write(JSON.stringify({ volume: 30, visualizer: "lasers", quote_minutes: "soon", keys: 5 }))
  expect(load(path)).toEqual({ ...defaults(), volume: 30 })
})

test("keys merge over defaults and reject clashes", () => {
  write(JSON.stringify({ keys: { quit: "x", nonsense: "y", mute: "5" } }))
  expect(load(path).keys).toEqual({ ...DEFAULTS, quit: "x" })
  write(JSON.stringify({ keys: { quit: "m" } })) // m is already mute
  expect(load(path).keys).toEqual(DEFAULTS)
})
