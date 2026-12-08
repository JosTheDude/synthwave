import type { Key } from "tui"
import type { Mpv } from "../src/player/mpv.ts"

/** A key as tui reports it, by name or character. */
export function key(k: string): Key {
  const named = ["enter", "escape", "up", "down", "left", "right", "tab", "mouse"].includes(k)
  return {
    name: named ? (k as Key["name"]) : "char", text: named ? "" : k, base: k === " " ? "space" : k.toLowerCase(),
    event: "press", ctrl: false, alt: false, shift: false, alone: true,
  }
}

/** An mpv that records commands instead of playing anything. */
export function fakeMpv() {
  const sent: unknown[][] = []
  const mpv = {
    sent,
    onMessage: (_: Record<string, unknown>) => {},
    send: (...cmd: unknown[]) => void sent.push(cmd),
    sendWith: (_: unknown, ...cmd: unknown[]) => void sent.push(cmd),
    set: (prop: string, value: unknown) => void sent.push(["set_property", prop, value]),
  }
  return mpv as typeof mpv & Mpv
}
