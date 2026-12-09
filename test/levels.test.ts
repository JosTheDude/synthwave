import { expect, test } from "bun:test"
import { BANDS, CHANNELS, FLOOR, GRAPH, Meter, RANGE, TILT } from "../src/player/levels.ts"
import { sample } from "../src/view/bars.ts"

const meta = (...dbs: number[]) =>
  Object.fromEntries(dbs.map((db, i) => [`lavfi.astats.${i + 3}.RMS_level`, String(db - TILT * i)]))
const flat = Array<number>(BANDS).fill(-30)

test("heights are relative to the stream's loudness", () => {
  const quiet = new Meter(), loud = new Meter()
  const q = quiet.heights(meta(...flat))!, l = loud.heights(meta(...flat.map((db) => db + 10)))!
  q.forEach((h, i) => expect(h).toBeCloseTo(l[i]!))
  const peak = quiet.heights(meta(-30 + FLOOR + RANGE + 10, ...flat.slice(1)))!
  expect(peak[0]).toBe(1) // well above the reference clamps to a full bar
  expect(Math.abs(peak[1]! - -FLOOR / RANGE)).toBeLessThan(0.05) // at the reference sits mid-height
})

test("silence neither fills nor skews", () => {
  const meter = new Meter()
  const silent = Object.fromEntries(flat.map((_, i) => [`lavfi.astats.${i + 3}.RMS_level`, "-inf"]))
  expect(meter.heights(silent)).toEqual(Array(BANDS).fill(0))
  expect(meter.reference).toBeNull()
})

test("no audio yet", () => {
  expect(new Meter().heights(null)).toBeNull()
  expect(new Meter().heights({})).toBeNull()
})

test("sample interpolates across bars", () => {
  expect([0, 0.25, 0.5, 1].map((x) => sample([0, 1, 0], x))).toEqual([0, 0.5, 1, 0])
})

test("graph has one channel per band", () => {
  expect(CHANNELS.length).toBe(BANDS)
  expect(GRAPH.split("bandpass=").length - 1).toBe(BANDS)
})
