# synthwave

A tiny, vibey terminal radio for [Lofi Girl](https://www.youtube.com/@LofiGirl)'s live streams.
One small native binary, written in TypeScript with [tui](https://tui-sdk.dev) and compiled by
[scriptc](https://scriptc.dev). It draws its first frame in about 6 ms and uses about 6 MB of memory
and around 1% CPU while it animates.

```
  ◓ synthwave                                                ☾ 30m   ↻ new quote

              “Not all those who wander are lost.”  — J.R.R. Tolkien

                      ▂           ▅ ▆ ▃                   ▇ ▄
          ▄ ▆ ▂     ▃ █ ▆       ▂ █ █ █ ▅               ▃ █ █ ▅
        ▂ █ █ █ ▇ ▅ █ █ █ ▃   ▄ █ █ █ █ █ ▆ ▁         ▆ █ █ █ █ ▂
  ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔

  ▶  synthwave radio 🌌 beats to chill/game to
  synthwave   lofi   sleep   jazz   house   rainy   ambient   dark

  vol ━━━━━━━━━━━━━━━━━━──────── 75%                              01:24:09
  space play · ←/→ station · ↑/↓ vol · s sleep · m mute · o settings · q quit
```

## Features

- Eight Lofi Girl stations: synthwave, lofi, sleep, jazz, house, rainy, ambient and dark
- A visualizer that follows the real audio (or a decorative one, or none)
- Koi that swim across the terminal behind everything; click to feed them
- A few seconds to pick a station at launch, then your last one starts on its own
- Sleep timer (15, 30, 60 or 90 minutes)
- Pauses when your laptop sleeps, so music doesn't blast when you open the lid
- A settings menu for the visualizer, quotes, launch countdown and every key
- Remembers your station, volume and settings
- A new quote every couple of minutes, or whenever you click for one
- Checks for updates when it starts and offers to install them (Homebrew and installer installs)

## Install

One command sets up everything: mpv (through Homebrew, apt, dnf, pacman, zypper, Scoop or winget),
[uv](https://docs.astral.sh/uv/) and yt-dlp, then downloads the synthwave binary for your machine into
`~/.local/bin`. Run it again any time to update.

```sh
# macOS and Linux
curl -fsSL https://raw.githubusercontent.com/JosTheDude/synthwave/main/install.sh | sh
```

```powershell
# Windows (PowerShell)
irm https://raw.githubusercontent.com/JosTheDude/synthwave/main/install.ps1 | iex
```

### Homebrew

```sh
brew tap JosTheDude/synthwave https://github.com/JosTheDude/synthwave
brew install synthwave         # pulls in mpv and yt-dlp, and compiles synthwave
synthwave
```

### By hand

You need [mpv](https://mpv.io) and [yt-dlp](https://github.com/yt-dlp/yt-dlp) on your PATH. Then
download the binary for your machine from the
[edge release](https://github.com/JosTheDude/synthwave/releases/tag/edge) (macOS and Linux on x64 and arm64,
Windows on x64), put it on your PATH as `synthwave`, and make it executable.

```sh
brew install mpv yt-dlp                     # macOS
sudo apt install mpv && uv tool install yt-dlp  # Debian and Ubuntu
scoop install mpv yt-dlp                    # Windows, after `scoop bucket add extras`
```

YouTube changes often, and distro `yt-dlp` packages (Debian and Ubuntu especially) can lag far
enough behind to stop working. If a station says "stream unavailable", install yt-dlp with
`uv tool install yt-dlp` instead and keep it fresh with `uv tool upgrade yt-dlp`.

On Windows, use Windows Terminal for colors and the visualizer's block characters.

### From source

synthwave runs straight from its TypeScript on [Bun](https://bun.sh) or Node.js 24+:

```sh
bun install
bun start               # or: node src/main.ts
bun run build           # writes the native binary to dist/synthwave
```

## Keys

These are the defaults; every one of them can be changed in settings.

| Key | Action |
| --- | --- |
| `space` | play or pause |
| `←` `→` | previous or next station |
| `↑` `↓` | volume |
| `n` | new quote (or click `↻ new quote`) |
| `s` | cycle the sleep timer |
| `m` | mute |
| `o` | settings |
| `q` | quit |

`enter` (play now, skipping the countdown) and `1`–`8` (jump to a station) always work and
can't be rebound. Clicking needs mouse reporting, which most terminals have on. In Warp it's a
setting. While synthwave is open, hold Shift (Option in iTerm2) to select text.

## Settings

Press `o`. Use `↑` `↓` to pick a row, `←` `→` or `enter` to change it, and `esc` to close.
Changes save as you make them.

| Setting | Choices |
| --- | --- |
| visualizer | **real audio** (default), **decorative** or **off** |
| fish | **swim + feed** (default), **swim only** or **off** |
| new quote | every 1, 2 (default), 5 or 10 minutes, or never |
| launch countdown | off, 3, 5 (default) or 10 seconds |
| keys | select an action, press `enter`, then press the new key. If another action had that key, the two swap. `esc` cancels. |

**real audio** bars show the music that's actually playing, split into 14 bands from deep bass
on the left to treble on the right. Heights are measured against each stream's own recent
loudness, so loud and quiet stations both fill the space. Measuring adds about 6% of one CPU
core to mpv. **decorative** bars are layered sine waves that only follow play and pause, and
they cost almost nothing.

**fish** puts a few koi on the terminal's own background. They swim while music plays, drift while
it's paused, and keep a cell clear of any text. **swim + feed** (default) lets a click drop food
they rush to, **swim only** ignores clicks, and **off** removes them. They keep the screen redrawing
even when paused, about 3% of one CPU core.

## How it works

synthwave runs a headless `mpv` and controls it over mpv's
[JSON IPC socket](https://mpv.io/manual/stable/#json-ipc).

For the real-audio visualizer, it adds an ffmpeg filter to mpv's audio chain. The filter copies
the music into 14 extra channels, band-passes each one to its own frequency band, measures every
channel's loudness, then mixes back down to plain stereo, so what you hear doesn't change. The
app reads the levels about 30 times a second. Switching to another mode removes the filter.

Settings live in `$XDG_CONFIG_HOME/synthwave.json` (by default `~/.config/synthwave.json`). You
can edit the file by hand too. Anything invalid falls back to its default.

The screen is drawn with [tui](https://tui-sdk.dev): each frame is drawn from the app's state,
and tui sends the terminal only the cells that changed. It redraws about 30 times a second while
the bars or the quote are moving, and twice a second otherwise.

| File | What it does |
| --- | --- |
| `src/main.ts` | entry point: starts mpv and runs the app with tui |
| `src/app.ts` | player state, actions |
| `src/ui.ts` | all drawing, including the settings panel, and mouse clicks |
| `src/settings.ts` | settings menu rows and how keys change them |
| `src/keys.ts` | rebindable actions and key names |
| `src/visualizer.ts` | the audio filter, level meter and decorative wave |
| `src/fish.ts` | the background koi, adapted from tui's own koi example |
| `src/mpv.ts` | mpv process and IPC client |
| `src/config.ts` | settings file: defaults, validation, saving |
| `src/update.ts` | startup update check and updater |
| `src/stations.ts` | station list |
| `src/quotes.ts` | quote list |

## Contributing

Run the tests with `bun test`, and check types with `bun run typecheck`.

Lofi Girl sometimes restarts a stream, which changes its YouTube ID. If a station says
"stream unavailable", update its ID in `src/stations.ts` from
[Lofi Girl's live streams](https://www.youtube.com/@LofiGirl/streams). New quotes go in
`src/quotes.ts`; keep them short enough to fit on one line.

## License

[MIT](LICENSE). Not affiliated with Lofi Girl; all music streams belong to their owners.
