import { expect, test } from "bun:test"
import { bindable, bindings, DEFAULTS, name } from "../src/settings/keys.ts"
import { key } from "./helpers.ts"

test("names of bindable keys", () => {
  for (const [k, n] of [[" ", "space"], ["left", "left"], ["up", "up"], ["q", "q"], ["?", "?"], ["Z", "Z"]]) {
    expect(name(key(k!))).toBe(n!)
  }
})

test("unbindable", () => {
  for (const k of ["enter", "escape", "1", "tab"]) expect(name(key(k))).toBeNull()
  expect(name({ ...key("k"), ctrl: true })).toBeNull()
  for (const n of ["3", "enter", "", "qq", null, 5]) expect(bindable(n)).toBe(false)
})

test("defaults are distinct and bindable", () => {
  expect(new Set(Object.values(DEFAULTS)).size).toBe(Object.keys(DEFAULTS).length)
  expect(Object.values(DEFAULTS).every(bindable)).toBe(true)
  expect(bindings(DEFAULTS).get("space")).toBe("play")
})
