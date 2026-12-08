import { expect, test } from "bun:test"
import { createTestApp } from "tui"
import { brailleSupported, Dots } from "../src/view/braille.ts"
import { School } from "../src/view/fish.ts"

const COLORS = [199, 51, 177]

/** A school on an 80x24 screen; at(t) draws a frame at t seconds. */
function pond() {
  const school = new School()
  let now = 0
  const tui = createTestApp({
    columns: 80, rows: 24, fps: 30, view: (frame) => school.draw(frame, now, { energy: 1, swell: 0.5 }, { fish: COLORS, food: 222 }, { top: 0, bottom: 24 }),
  })
  return { school, tui, at: (t: number) => ((now = t), tui.advance(1)) }
}

test("braille dots pack two across and four down per cell", () => {
  const tui = createTestApp({
    columns: 4, rows: 1, view: (frame) => {
      const dots = new Dots()
      dots.fit(4, 1)
      dots.set(0, 0, 1) // top left of cell 0
      dots.set(3, 3, 1) // bottom right of cell 1
      dots.draw(frame)
    },
  })
  tui.advance(1)
  expect(tui.screen()[0]).toBe("⠁⢀")
})

test("dots stay a cell clear of text", () => {
  const tui = createTestApp({
    columns: 6, rows: 1, view: (frame) => {
      frame.cells.chars[2] = "x".charCodeAt(0)
      const dots = new Dots()
      dots.fit(6, 1)
      for (let x = 0; x < 12; x++) dots.set(x, 0, 1)
      dots.draw(frame)
    },
  })
  tui.advance(1)
  expect(tui.screen()[0]).toBe("⠉ x ⠉⠉")
})

test("braille is skipped only on legacy Windows consoles", () => {
  expect(brailleSupported({}, "darwin")).toBe(true)
  expect(brailleSupported({}, "win32")).toBe(false)
  expect(brailleSupported({ WT_SESSION: "1" }, "win32")).toBe(true)
  expect(brailleSupported({ TERM_PROGRAM: "vscode" }, "win32")).toBe(true)
})

test("the school swims in braille and keeps moving", () => {
  const { school, tui, at } = pond()
  at(0)
  const before = school.fish.map((koi) => koi.x)
  for (let t = 1; t <= 30; t++) at(t / 30)
  expect(tui.screen().join("")).toMatch(/[⠁-⣿]/)
  expect(school.fish.map((koi) => koi.x)).not.toEqual(before)
  expect(school.fish.length).toBeGreaterThanOrEqual(3)
})

test("a click drops food the fish eat, and a click on a fish startles it", () => {
  const { school, at } = pond()
  at(0)
  school.click(5, 22, 0) // a corner no fish starts in
  expect(school.food.length).toBe(3)
  let t = 0
  while (school.food.length && t < 14) at((t += 1 / 30))
  expect(t).toBeLessThan(14) // eaten, not expired

  const koi = school.fish[0]!
  school.click(Math.floor(koi.x / 2), Math.floor(koi.y / 4), t)
  expect(school.food.length).toBe(0)
  at(t + 0.1)
  expect(koi.speed).toBeGreaterThan(20)
})
