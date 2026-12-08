/** The command-line tools synthwave plays through, and whether they're installed. */
import { existsSync } from "node:fs"
import { delimiter, join } from "node:path"

export const TOOLS = ["mpv", "yt-dlp"] as const

/** Whether a command is on PATH; on Windows, tool.exe and the rest of PATHEXT count for tool. */
export function onPath(tool: string, env: Record<string, string | undefined> = process.env) {
  const exts = ["", ...(env.PATHEXT ?? "").split(";").filter(Boolean)]
  return (env.PATH ?? "").split(delimiter).some((dir) => dir && exts.some((ext) => existsSync(join(dir, tool + ext))))
}

/** The required tools that aren't installed. Looked up rather than run, so startup stays instant. */
export const missingTools = (env: Record<string, string | undefined> = process.env) => TOOLS.filter((tool) => !onPath(tool, env))
