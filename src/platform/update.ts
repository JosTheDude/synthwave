/** Startup update check: compares the built commit with GitHub's main and offers to update. */
import { spawnSync } from "node:child_process"
import { realpathSync } from "node:fs"
import { createInterface } from "node:readline/promises"
import { COMMIT } from "../build.ts"

const REPO = "JosTheDude/synthwave"
const RAW = `https://raw.githubusercontent.com/${REPO}/main`

/** [commit, update command] for a Homebrew or installer build, else null (a dev run from source). */
export function installed(exe = realpathSync(process.execPath), commit = COMMIT, platform = process.platform):
  [string, string[]] | null {
  if (!commit) return null
  if (exe.replaceAll("\\", "/").includes("/Cellar/synthwave/")) return [commit, ["brew", "upgrade", "synthwave"]]
  return [commit, platform === "win32"
    ? ["powershell", "-NoProfile", "-Command", `irm ${RAW}/install.ps1 | iex`]
    : ["sh", "-c", `curl -fsSL ${RAW}/install.sh | sh`]]
}

/** True when the changed files touch the app itself, not just docs or the formula. */
export const outdated = (files: { filename: string }[]) =>
  files.some((f) => /^(src\/|package\.json|bun\.lock)/.test(f.filename))

async function newer(commit: string) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/compare/${commit}...main`, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "synthwave" },
    signal: AbortSignal.timeout(2000),
  })
  if (!r.ok) throw new Error(`GitHub said ${r.status}`)
  return outdated(((await r.json()) as { files?: { filename: string }[] }).files ?? [])
}

/** Offers to update before the TUI starts. Any network trouble just skips the check. */
export async function check() {
  const found = installed()
  if (!found || !process.stdin.isTTY) return
  const [commit, command] = found
  const [cmd, ...args] = command
  try {
    if (!(await newer(commit))) return
  } catch { // offline, rate limited, GitHub down: just play music
    return
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  rl.on("SIGINT", () => process.exit(130))
  const answer = (await rl.question("  synthwave: an update is available. Update now? [Y/n] ")).trim().toLowerCase()
  rl.close()
  if (!["", "y", "yes"].includes(answer)) return
  console.log(`  running ${[cmd, ...args].join(" ")}\n`)
  if (spawnSync(cmd!, args, { stdio: "inherit" }).status !== 0) { // also when brew or sh is gone
    console.log("\n  synthwave: the update didn't finish; starting the version you have\n")
    return
  }
  if (process.platform === "win32") { // Windows can't replace a running executable under itself
    console.log("\n  synthwave: updated. run synthwave again to tune in")
    process.exit(0)
  }
  console.log("\n  synthwave: updated. restarting…\n")
  process.exit(spawnSync("synthwave", process.argv.slice(2), { stdio: "inherit" }).status ?? 1)
}
