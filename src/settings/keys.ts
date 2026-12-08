/** Rebindable actions, and the key names the settings file stores for them. */
import type { Key } from "tui"

export const ACTIONS = [ // [action, label in the settings menu, default key]
  ["play", "play / pause", "space"],
  ["prev", "previous station", "left"],
  ["next", "next station", "right"],
  ["louder", "volume up", "up"],
  ["quieter", "volume down", "down"],
  ["mute", "mute", "m"],
  ["quote", "new quote", "n"],
  ["sleep", "sleep timer", "s"],
  ["settings", "settings", "o"],
  ["quit", "quit", "q"],
] as const
export type Action = (typeof ACTIONS)[number][0]
export type Keymap = Record<Action, string>
export const DEFAULTS = Object.fromEntries(ACTIONS.map(([action, , key]) => [action, key])) as Keymap
const NAMED = new Set(["space", "left", "right", "up", "down"])
const SYMBOLS: Record<string, string> = { left: "←", right: "→", up: "↑", down: "↓" }

/** Whether a key name can be bound. Digits stay reserved for picking stations. */
export const bindable = (n: unknown): n is string =>
  typeof n === "string" && (NAMED.has(n) || (n.length === 1 && n > " " && n <= "~" && !(n >= "0" && n <= "9")))

/** The bindable name of a pressed key, else null. */
export function name(key: Key): string | null {
  if (key.ctrl || key.alt) return null
  const n = key.name === "char" ? (key.text === " " ? "space" : key.text) : key.name
  return bindable(n) ? n : null
}

export const label = (n: string) => SYMBOLS[n] ?? n

/** key name -> action, from action -> key name. */
export const bindings = (keymap: Keymap) =>
  new Map(Object.entries(keymap).map(([action, key]) => [key, action as Action]))
