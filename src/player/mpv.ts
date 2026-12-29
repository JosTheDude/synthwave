/** A minimal client for mpv's JSON IPC socket (https://mpv.io/manual/stable/#json-ipc). */
import { type ChildProcess, spawn } from "node:child_process"
import { rmSync } from "node:fs"
import { createConnection, type Socket } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"

const PROPS = ["pause", "volume", "mute", "media-title", "core-idle"]
const WINDOWS = process.platform === "win32"
/** What mpv sends: an event (property changes are events too), or a reply to a command. */
export interface Message {
  event?: string
  name?: string // the property, for property-change
  data?: unknown
  reason?: string // why a file ended, for end-file
  text?: string // the line, for log-message
  request_id?: number
  error?: string
}

/** Split mpv's newline-delimited JSON into messages plus the leftover partial line. Lines that aren't objects are dropped. */
export function parse(buf: string): [Message[], string] {
  const lines = buf.split("\n")
  const rest = lines.pop()!
  const messages: Message[] = []
  for (const line of lines) {
    if (!line) continue
    const msg: unknown = JSON.parse(line)
    if (typeof msg === "object" && msg !== null && !Array.isArray(msg)) messages.push(msg as Message)
  }
  return [messages, rest]
}

/** Headless mpv, started paused and idle; property changes and replies arrive through onMessage. */
export class Mpv {
  readonly proc: ChildProcess
  private sock!: Socket
  private buf = ""
  private pending: string[] = [] // commands sent before the socket opened
  private readonly path: string
  onMessage: (msg: Message) => void = () => {}

  constructor(volume: number) {
    const name = `synthwave-${process.pid}`
    this.path = WINDOWS ? `\\\\.\\pipe\\${name}` : join(tmpdir(), `${name}.sock`) // Node speaks named pipes too
    this.proc = spawn("mpv", ["--no-video", "--no-terminal", "--idle=yes", "--pause", `--volume=${volume}`,
      `--input-ipc-server=${this.path}`], { stdio: "ignore" })
    this.proc.on("error", () => {}) // a failed spawn shows up as connect() failing
  }

  /** Waits for mpv to open its socket, up to 5 s. */
  async connect() {
    for (let i = 0; i < 100; i++) {
      const sock = await new Promise<Socket | null>((resolve) => {
        const s = createConnection(this.path)
        s.once("connect", () => resolve(s))
        s.once("error", () => resolve(null))
      })
      if (sock) {
        this.sock = sock
        sock.setEncoding("utf8")
        sock.on("data", (data: string) => {
          const [msgs, rest] = parse(this.buf + data)
          this.buf = rest
          for (const msg of msgs) this.onMessage(msg)
        })
        sock.on("error", () => {}) // mpv quitting closes it; proc's exit says what happened
        PROPS.forEach((prop, i) => this.send("observe_property", i, prop))
        this.send("request_log_messages", "error") // end-file only says "loading failed"; the log says why
        sock.write(this.pending.join(""))
        return
      }
      await new Promise((r) => setTimeout(r, 50))
    }
    this.proc.kill()
    throw new Error("couldn't connect to mpv")
  }

  /** Runs an mpv command. Commands sent before connect() finishes wait for it. */
  send(...cmd: unknown[]) {
    this.sendWith({}, ...cmd)
  }

  /** send, with extra fields: a request_id matches the command to its reply. */
  sendWith(fields: { request_id?: number }, ...cmd: unknown[]) {
    const line = `${JSON.stringify({ command: cmd, ...fields })}\n`
    if (this.sock?.writable) this.sock.write(line)
    else if (!this.sock) this.pending.push(line)
  }

  set(prop: string, value: unknown) {
    this.send("set_property", prop, value)
  }

  async close() {
    if (!this.sock) this.proc.kill() // quit before mpv was even listening
    this.send("quit")
    const exited = this.proc.exitCode !== null || this.proc.signalCode !== null || await new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), 2000)
      this.proc.once("exit", () => (clearTimeout(timer), resolve(true)))
    })
    if (!exited) this.proc.kill()
    this.sock?.destroy()
    if (!WINDOWS) rmSync(this.path, { force: true }) // a named pipe goes away by itself
  }
}
