/** Player state, key and mouse handling. The loop itself is tui's: main.ts wires this to runApp. */
import type { Key, Mouse } from "tui"
import { QUOTES } from "./data/quotes.ts"
import { STATIONS, url } from "./data/stations.ts"
import { BANDS, FILTER, LABEL, Meter, PROPERTY } from "./player/levels.ts"
import type { Message, Mpv } from "./player/mpv.ts"
import { save, type Settings } from "./settings/config.ts"
import { type Action, bindings, name } from "./settings/keys.ts"
import { Menu } from "./settings/menu.ts"
import { School } from "./view/fish.ts"

const SLEEP_STEPS = [0, 15, 30, 60, 90] // sleep timer presets in minutes, 0 = off
const LIVE_STAMP = / \d{4}-\d\d-\d\d \d\d:\d\d$/ // yt-dlp appends the start time to live titles
const BLOCKED = /not a bot|HTTP error 429/i // yt-dlp's and curl's errors when YouTube refuses this address
const LEVELS = 1 // request id for visualizer level polls

/** The mpv properties App observes, as mpv reports them. */
export interface Props {
  pause: boolean
  volume: number
  mute: boolean
  "media-title": string
  "core-idle": boolean
}

/** Monotonic seconds; stops while the machine sleeps. */
export const clock = () => performance.now() / 1000

export class App {
  station: number
  bindings: Map<string, Action>
  menu: Menu | null = null
  props: Props
  banner: string | null = "" // shown instead of the stream title; null once the stream has loaded
  blocked = false // YouTube refused the current load
  autoplayAt: number | null
  sleepStep = 0
  sleepAt: number | null = null
  listened = 0
  energy = 0
  last: number
  meter = new Meter()
  school = new School()
  bands: number[] = Array(BANDS).fill(0) // shown audio levels
  target: number[] = Array(BANDS).fill(0) // latest measured audio levels
  drift: number
  quote = QUOTES[Math.floor(Math.random() * QUOTES.length)]!
  quoteAt: number
  private inbox: Message[] = []

  readonly settings: Settings
  readonly mpv: Mpv

  constructor(settings: Settings, mpv: Mpv, now = clock()) {
    this.settings = settings
    this.mpv = mpv
    this.station = settings.station
    this.bindings = bindings(settings.keys)
    mpv.onMessage = (msg) => this.inbox.push(msg)
    if (settings.visualizer === "audio") mpv.send("af", "add", FILTER)
    mpv.send("loadfile", url(this.station)) // buffers while paused, so autoplay starts instantly
    this.props = { pause: true, volume: settings.volume, mute: false, "media-title": "", "core-idle": true }
    this.autoplayAt = now + settings.countdown
    this.last = now
    this.drift = Date.now() / 1000 - now
    this.quoteAt = now
  }

  get playing() {
    return !this.props.pause && !this.props["core-idle"]
  }

  get volume() {
    return Math.trunc(this.props.volume)
  }

  get title(): string {
    return this.banner ?? this.props["media-title"]
  }

  /** The shown audio levels' average, 0..1. */
  get loudness() {
    return this.bands.reduce((a, b) => a + b, 0) / this.bands.length
  }

  newQuote(now: number) {
    const others = QUOTES.filter((q) => q !== this.quote)
    this.quote = others[Math.floor(Math.random() * others.length)]!
    this.quoteAt = now
  }

  save() {
    const { visualizer, fish, quote_minutes, countdown, keys } = this.settings // one literal keeps the file's key order
    save({ station: this.station, volume: this.volume, visualizer, fish, quote_minutes, countdown, keys })
  }

  play() {
    this.autoplayAt = null
    this.mpv.set("pause", false)
  }

  pause() {
    this.autoplayAt = null
    this.mpv.set("pause", true)
  }

  tune(station: number, now: number) {
    this.station = ((station % STATIONS.length) + STATIONS.length) % STATIONS.length
    this.mpv.send("loadfile", url(this.station))
    if (this.autoplayAt) {
      this.autoplayAt = now + this.settings.countdown // still choosing: wait for the dial to settle
    } else {
      this.mpv.set("pause", false)
    }
    this.save()
  }

  /** Applies a setting the menu just changed, then saves. */
  changed(setting: string) {
    if (setting === "visualizer") {
      this.mpv.send("af", "remove", `@${LABEL}`) // no-op when it isn't there
      if (this.settings.visualizer === "audio") this.mpv.send("af", "add", FILTER)
    } else if (setting === "keys") {
      this.bindings = bindings(this.settings.keys)
    }
    this.save()
  }

  tick(now: number) {
    for (const msg of this.inbox.splice(0)) this.receive(msg)

    // monotonic time stops while the machine sleeps, so a jump against wall time means the lid was closed
    const wall = Date.now() / 1000
    if (wall - now - this.drift > 5) this.pause()
    this.drift = wall - now
    if (this.autoplayAt && now >= this.autoplayAt) this.play()
    if (this.sleepAt && now >= this.sleepAt) {
      this.pause()
      this.sleepStep = 0
      this.sleepAt = null
    }

    const dt = now - this.last
    this.last = now
    const playing = Number(this.playing)
    this.listened += dt * playing
    this.energy += (playing - this.energy) * Math.min(1, dt * 4) // bars ease in and out
    if (this.energy < 0.001) this.energy = 0
    if (this.settings.visualizer === "audio" && this.playing) {
      this.mpv.sendWith({ request_id: LEVELS }, "get_property", PROPERTY)
    }
    const rise = Math.min(1, dt * 25), fall = Math.min(1, dt * 6) // snap up on a beat, settle down gently
    this.bands = this.bands.map((b, i) => b + (this.target[i]! - b) * (this.target[i]! > b ? rise : fall))
    const minutes = this.settings.quote_minutes
    if (minutes && now - this.quoteAt > minutes * 60) this.newQuote(now)
  }

  /** Takes in one message from mpv. */
  receive(msg: Message) {
    const event = msg.event ?? ""
    if (event === "property-change") {
      if ("data" in msg) this.observe(msg.name ?? "", msg.data) // no data: the property has no value yet
    } else if (event === "start-file") {
      this.banner = ""
      this.blocked = false
    } else if (event === "file-loaded") this.banner = null
    else if (event === "log-message") this.blocked ||= BLOCKED.test(msg.text ?? "")
    else if (event === "end-file" && msg.reason === "error") {
      this.banner = this.blocked
        ? "youtube appears to be blocking this connection. are you connected to a vpn?"
        : "stream unavailable, try another station"
    }
    else if (msg.request_id === LEVELS) this.target = this.meter.heights(msg.data) ?? Array(BANDS).fill(0)
  }

  /** Takes in a property change from mpv. Spelled out per property: scriptc compiles keyed writes only on uniform objects. */
  observe(prop: string, value: unknown) {
    if (prop === "pause") this.props.pause = Boolean(value)
    else if (prop === "volume") this.props.volume = Number(value) || 0
    else if (prop === "mute") this.props.mute = Boolean(value)
    else if (prop === "media-title") this.props["media-title"] = String(value ?? "").replace(LIVE_STAMP, "")
    else if (prop === "core-idle") this.props["core-idle"] = Boolean(value)
  }

  /** A left click away from the new-quote button: the fish's, when they take clicks. Returns whether it was used. */
  onClick(mouse: Mouse, now: number) {
    if (mouse.action !== "press" || mouse.button !== "left" || this.menu || this.settings.fish !== "feed") return false
    return this.school.click(mouse.x, mouse.y, now)
  }

  /** Handles one key press; returns "quit" to quit, else whether it took the key. */
  onKey(key: Key, now: number): boolean | "quit" {
    if (this.menu) {
      const changed = this.menu.onKey(key)
      if (changed) this.changed(changed)
      if (!this.menu.open) this.menu = null
      return true
    }
    const action = this.bindings.get(name(key) ?? "")
    if (action === "quit") return "quit"
    if (action === "play") {
      if (this.autoplayAt) this.play()
      else this.mpv.send("cycle", "pause")
    } else if (key.name === "enter") {
      this.play()
    } else if (action === "mute") {
      this.mpv.send("cycle", "mute")
    } else if (action === "quote") {
      this.newQuote(now)
    } else if (action === "sleep") {
      this.sleepStep = (this.sleepStep + 1) % SLEEP_STEPS.length
      this.sleepAt = this.sleepStep ? now + SLEEP_STEPS[this.sleepStep]! * 60 : null
    } else if (action === "louder" || action === "quieter") {
      const volume = Math.max(0, Math.min(100, this.volume + (action === "louder" ? 5 : -5)))
      this.props.volume = volume // update now so fast repeats don't read a stale value
      this.mpv.set("volume", volume)
      this.save()
    } else if (action === "prev" || action === "next") {
      this.tune(this.station + (action === "next" ? 1 : -1), now)
    } else if (action === "settings") {
      this.menu = new Menu(this.settings)
    } else if (key.name === "char" && key.text >= "1" && key.text <= String(STATIONS.length)) {
      this.tune(Number(key.text) - 1, now)
    } else {
      return false
    }
    return true
  }
}

