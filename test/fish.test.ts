import { expect, test } from "bun:test"
import { createTestApp } from "tui"
import { School } from "../src/fish.ts"

test("fish eat food dropped by a click", () => {
  const school = new School()
  let now = 0
  const tui = createTestApp({ columns: 80, rows: 24, fps: 30, view: (frame) => void school.draw(frame, now, 1) })
  tui.advance(1)
  school.drop(40, 12, now)
  expect(school.food.length).toBe(4)
  for (let i = 0; i < 600 && school.food.length; i++) (now += 0.033), tui.advance(1) // up to 20 s
  expect(school.food.length).toBe(0)
})
