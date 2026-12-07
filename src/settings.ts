/** The settings menu: what it lists and how keys change it. Drawing lives in ui.ts. */
import type { Key } from "tui"
import { CHOICES, type Choice, choiceOf, type Settings } from "./config.ts"
import { ACTIONS, type Action, DEFAULTS, name } from "./keys.ts"

export type Row = ["choice", Choice, string] | ["key", Action, string] | ["reset", "keys", string]
export const ROWS: Row[] = [ // [kind, setting or action, label]
  ["choice", "visualizer", "visualizer"],
  ["choice", "fish", "fish"],
  ["choice", "quote_minutes", "new quote"],
  ["choice", "countdown", "launch countdown"],
  ...ACTIONS.map(([action, label]): Row => ["key", action, label]),
  ["reset", "keys", "reset keys to defaults"],
]

/** ↑/↓ pick a row, ←/→ or enter change it, esc closes. Edits the settings object in place. */
export class Menu {
  row = 0
  capturing = false
  open = true
  readonly settings: Settings
  constructor(settings: Settings) {
    this.settings = settings
  }

  /** Handles one key; returns the name of the setting it changed, if any. */
  onKey(key: Key): string | null {
    const [kind, field] = ROWS[this.row]!
    if (this.capturing) return this.bind(field as Action, key)
    if (key.name === "up" || key.name === "down") {
      this.row = (this.row + (key.name === "down" ? 1 : -1) + ROWS.length) % ROWS.length
    } else if (kind === "choice" && ["left", "right", "enter"].includes(key.name)) {
      const options: (string | number)[] = [...CHOICES[field]]
      const step = key.name === "left" ? -1 : 1
      const value = options[(options.indexOf(choiceOf(this.settings, field)) + step + options.length) % options.length]
      if (field === "visualizer") this.settings.visualizer = value as Settings["visualizer"]
      else if (field === "fish") this.settings.fish = value as Settings["fish"]
      else if (field === "quote_minutes") this.settings.quote_minutes = value as Settings["quote_minutes"]
      else this.settings.countdown = value as Settings["countdown"]
      return field
    } else if (kind === "key" && key.name === "enter") {
      this.capturing = true
    } else if (kind === "reset" && key.name === "enter") {
      this.settings.keys = { ...DEFAULTS }
      return "keys"
    } else if (key.name === "escape" || [this.settings.keys.settings, this.settings.keys.quit].includes(name(key) ?? "")) {
      this.open = false
    }
    return null
  }

  /** Gives the action the pressed key, swapping with whichever action had it. Esc cancels. */
  bind(action: Action, key: Key): string | null {
    const pressed = name(key)
    if (key.name !== "escape" && pressed === null) return null // not bindable: keep waiting
    this.capturing = false
    if (pressed === null) return null
    const keymap = this.settings.keys
    for (const [other, old] of Object.entries(keymap)) {
      if (old === pressed) keymap[other as Action] = keymap[action]
    }
    keymap[action] = pressed
    return "keys"
  }
}
