import { expect, test } from "bun:test"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { missingTools, onPath } from "../src/platform/tools.ts"

test("finds tools on PATH, with Windows extensions", () => {
  const dir = mkdtempSync(join(tmpdir(), "synthwave-tools-"))
  writeFileSync(join(dir, "mpv"), "")
  writeFileSync(join(dir, "yt-dlp.EXE"), "")
  expect(onPath("mpv", { PATH: dir })).toBe(true)
  expect(onPath("yt-dlp", { PATH: dir })).toBe(false)
  expect(onPath("yt-dlp", { PATH: dir, PATHEXT: ".COM;.EXE" })).toBe(true)
  expect(missingTools({ PATH: dir })).toEqual(["yt-dlp"])
})
