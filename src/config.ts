/** Settings, saved in $XDG_CONFIG_HOME/synthwave.json. */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"
import { bindable, DEFAULTS, type Keymap } from "./keys.ts"
import { STATIONS } from "./stations.ts"

export const PATH = join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "synthwave.json")
export const CHOICES = { // settings the menu cycles through, in menu order
  visualizer: ["audio", "decorative", "off"],
  fish: ["feed", "swim", "off"], // koi behind everything: clicks drop food, they only swim, or none
  quote_minutes: [1, 2, 5, 10, 0], // 0 = keep the same quote
  countdown: [0, 3, 5, 10], // seconds to pick a station at launch, 0 = play right away
} as const
export type Choice = keyof typeof CHOICES

export const defaults = () => ({
  station: 0,
  volume: 100,
  visualizer: "audio" as (typeof CHOICES.visualizer)[number],
  fish: "feed" as (typeof CHOICES.fish)[number],
  quote_minutes: 2 as (typeof CHOICES.quote_minutes)[number],
  countdown: 5 as (typeof CHOICES.countdown)[number],
  keys: { ...DEFAULTS },
})
export type Settings = ReturnType<typeof defaults>

/** A menu setting's current value. Spelled out because scriptc compiles keyed reads only on uniform objects. */
export const choiceOf = (settings: Settings, field: Choice): string | number =>
  field === "visualizer" ? settings.visualizer : field === "fish" ? settings.fish : field === "quote_minutes" ? settings.quote_minutes : settings.countdown

const int = (value: unknown) => {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`not a number: ${value}`)
  return Math.trunc(value)
}

/** The value if it's valid for that setting (clamped where that makes sense); throws otherwise. */
export function clean(field: string, value: unknown): unknown {
  if (field === "station") return ((int(value) % STATIONS.length) + STATIONS.length) % STATIONS.length
  if (field === "volume") return Math.max(0, Math.min(100, int(value)))
  if (field === "keys") {
    if (typeof value !== "object" || value === null) throw new Error("keys must be an object")
    const keymap: Keymap = { ...DEFAULTS }
    for (const [action, key] of Object.entries(value)) {
      if (action in DEFAULTS && bindable(key)) keymap[action as keyof Keymap] = key
    }
    if (new Set(Object.values(keymap)).size < Object.keys(keymap).length) throw new Error("two actions share a key")
    return keymap
  }
  if (field in CHOICES && (CHOICES[field as Choice] as readonly unknown[]).includes(value)) return value
  throw new Error(`invalid ${field}: ${value}`)
}

/** Saved settings over the defaults; anything missing or invalid keeps its default. */
export function load(path = PATH): Settings {
  const settings: Record<string, unknown> = defaults()
  let saved: unknown
  try {
    saved = JSON.parse(readFileSync(path, "utf8"))
  } catch { // missing or corrupt
    return settings as Settings
  }
  if (typeof saved !== "object" || saved === null || Array.isArray(saved)) return settings as Settings
  for (const [field, value] of Object.entries(saved)) {
    try {
      settings[field] = clean(field, value)
    } catch {}
  }
  return settings as Settings
}

export function save(settings: Settings, path = PATH) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(`${path}.tmp`, JSON.stringify(settings, null, 2))
  renameSync(`${path}.tmp`, path) // atomic, so a crash never leaves a half-written file
}
