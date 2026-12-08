/** Settings, saved in $XDG_CONFIG_HOME/synthwave.json. */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"
import { STATIONS } from "../data/stations.ts"
import { bindable, DEFAULTS, type Keymap } from "./keys.ts"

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

// The accessors below are spelled out per setting: scriptc compiles keyed reads only on uniform objects,
// and converting the tuples above to plain arrays would copy them.

/** A menu setting's current value. */
export const choiceOf = (settings: Settings, field: Choice): string | number =>
  field === "visualizer" ? settings.visualizer : field === "fish" ? settings.fish : field === "quote_minutes" ? settings.quote_minutes : settings.countdown

/** A menu setting's choices, in menu order, as a new array. */
export function options(field: Choice) {
  const out: (string | number)[] = []
  if (field === "visualizer") for (const v of CHOICES.visualizer) out.push(v)
  else if (field === "fish") for (const v of CHOICES.fish) out.push(v)
  else if (field === "quote_minutes") for (const v of CHOICES.quote_minutes) out.push(v)
  else for (const v of CHOICES.countdown) out.push(v)
  return out
}

/** Sets a menu setting to one of its choices. */
export function setChoice(settings: Settings, field: Choice, value: string | number) {
  if (field === "visualizer") settings.visualizer = value as Settings["visualizer"]
  else if (field === "fish") settings.fish = value as Settings["fish"]
  else if (field === "quote_minutes") settings.quote_minutes = value as Settings["quote_minutes"]
  else settings.countdown = value as Settings["countdown"]
}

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
  if (field in CHOICES && (typeof value === "string" || typeof value === "number") && options(field as Choice).includes(value)) {
    return value
  }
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
