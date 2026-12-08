import { expect, test } from "bun:test"
import { defaults } from "../src/settings/config.ts"
import { DEFAULTS } from "../src/settings/keys.ts"
import { Menu, ROWS } from "../src/settings/menu.ts"
import { key } from "./helpers.ts"

function menuAt(kind: string, field: string) {
  const menu = new Menu(defaults())
  menu.row = ROWS.findIndex(([k, f]) => k === kind && f === field)
  return menu
}

test("cycles choices both ways", () => {
  const menu = menuAt("choice", "visualizer")
  expect(menu.onKey(key("right"))).toBe("visualizer")
  expect(menu.settings.visualizer).toBe("decorative")
  menu.onKey(key("left"))
  menu.onKey(key("left"))
  expect(menu.settings.visualizer).toBe("off")
  menu.onKey(key("left"))
  expect(menu.settings.visualizer).toBe("decorative")
})

test("rebind swaps with the old owner", () => {
  const menu = menuAt("key", "quote")
  menu.onKey(key("enter")) // wait for a key
  expect(menu.onKey(key("1"))).toBeNull() // digits are reserved, still waiting
  expect(menu.onKey(key("m"))).toBe("keys")
  expect([menu.settings.keys.quote, menu.settings.keys.mute]).toEqual(["m", "n"])
  expect(menu.capturing).toBe(false)
})

test("esc cancels a rebind, then closes", () => {
  const menu = menuAt("key", "quit")
  menu.onKey(key("enter"))
  expect(menu.onKey(key("escape"))).toBeNull()
  expect(menu.settings.keys).toEqual(DEFAULTS)
  expect(menu.open).toBe(true)
  menu.onKey(key("escape"))
  expect(menu.open).toBe(false)
})

test("reset and wraparound", () => {
  const menu = menuAt("reset", "keys")
  menu.settings.keys.quit = "x"
  expect(menu.onKey(key("enter"))).toBe("keys")
  expect(menu.settings.keys).toEqual(DEFAULTS)
  menu.onKey(key("down"))
  expect(menu.row).toBe(0)
})
