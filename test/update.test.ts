import { expect, test } from "bun:test"
import { mkdtempSync, writeFileSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { cleanup, installed, outdated } from "../src/platform/update.ts"

test("dev runs never update", () => expect(installed("/usr/local/bin/node", "")).toBeNull())

test("Homebrew builds upgrade with brew", () => {
  expect(installed("/opt/homebrew/Cellar/synthwave/0.2.0-a30dbc8/bin/synthwave", "a30dbc8")).toEqual(
    ["a30dbc8", ["brew", "upgrade", "synthwave"]])
})

test("installer builds rerun the installer", () => {
  expect(installed("/home/me/.local/bin/synthwave", "abc", "linux")?.[1][0]).toBe("sh")
  expect(installed("C:\\Users\\me\\.local\\bin\\synthwave.exe", "abc", "win32")?.[1][0]).toBe("powershell")
})

test("only app changes count", () => {
  expect(outdated([{ filename: "README.md" }, { filename: "Formula/synthwave.rb" }])).toBe(false)
  expect(outdated([{ filename: "src/app.ts" }])).toBe(true)
  expect(outdated([])).toBe(false)
})

test("Windows starts clear out the exe the installer swapped away", () => {
  const bin = mkdtempSync(join(tmpdir(), "synthwave-")), old = join(bin, "synthwave.old")
  writeFileSync(old, "")
  cleanup(join(bin, "synthwave.exe"), "linux")
  expect(existsSync(old)).toBe(true) // only Windows renames instead of replacing
  cleanup(join(bin, "synthwave.exe"), "win32", "no-such-uv")
  expect(existsSync(old)).toBe(false)
})
