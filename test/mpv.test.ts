import { expect, test } from "bun:test"
import { parse } from "../src/mpv.ts"

test("keeps partial line for next read", () => {
  const [msgs, rest] = parse('{"event":"pause"}\n{"data":1}\n{"par')
  expect(msgs).toEqual([{ event: "pause" }, { data: 1 }])
  expect(rest).toBe('{"par')
  expect(parse(`${rest}tial":true}\n`)).toEqual([[{ partial: true }], ""])
})

test("empty", () => expect(parse("")).toEqual([[], ""]))
