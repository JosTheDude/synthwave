import { expect, test } from "bun:test"
import { parse } from "../src/player/mpv.ts"

test("keeps the partial line for the next read", () => {
  const [msgs, rest] = parse('{"event":"pause"}\n{"data":1}\n{"request_')
  expect(msgs).toEqual([{ event: "pause" }, { data: 1 }])
  expect(rest).toBe('{"request_')
  expect(parse(`${rest}id":1}\n`)).toEqual([[{ request_id: 1 }], ""])
})

test("drops lines that aren't objects", () => expect(parse('1\n[]\nnull\n{"event":"idle"}\n')).toEqual([[{ event: "idle" }], ""]))

test("empty", () => expect(parse("")).toEqual([[], ""]))
