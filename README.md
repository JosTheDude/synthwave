# synthwave

[![Build](https://github.com/JosTheDude/synthwave/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/JosTheDude/synthwave/actions/workflows/release.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-ff5fd7.svg)](LICENSE)

A tiny, vibey terminal radio for [Lofi Girl](https://www.youtube.com/@LofiGirl)'s live streams.
It's a single native binary for macOS, Linux and Windows that draws its first frame in about 6 ms
and uses about 6 MB of memory, plus [mpv](https://mpv.io) for the audio.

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

[Install](#install) · [Keys](#keys) · [Settings](#settings) · [Troubleshooting](#troubleshooting) · [How it works](#how-it-works) · [Development](#development)

## Features

- **Eight stations:** synthwave, lofi, sleep, jazz, house, rainy, ambient and dark
- **A real visualizer:** 14 frequency bands that follow the music that's playing
- **Koi:** they swim behind the interface, and you can click to feed them
- **Sleep timer:** 15, 30, 60 or 90 minutes
- **Lid-close pause:** music doesn't blast when you wake your laptop
- **Rebindable keys:** change them, and everything else, from a menu inside the app
- **Picks up where you left off:** your station, volume and settings are saved

## Install

### macOS and Linux

```sh
curl -fsSL https://raw.githubusercontent.com/JosTheDude/synthwave/main/install.sh | sh
```

### Windows

```powershell
irm https://raw.githubusercontent.com/JosTheDude/synthwave/main/install.ps1 | iex
```

The installers put synthwave in `~/.local/bin`, along with anything missing from mpv,
[yt-dlp](https://github.com/yt-dlp/yt-dlp) and [uv](https://docs.astral.sh/uv/) (which installs yt-dlp).
mpv comes from your package manager: Homebrew on macOS; apt, dnf, pacman or zypper on Linux; Scoop or
winget on Windows.

### Homebrew

```sh
brew tap JosTheDude/synthwave https://github.com/JosTheDude/synthwave
brew install synthwave
```

### Manual

Install mpv and yt-dlp so both are on your PATH, then download the binary for your machine from the
[edge release](https://github.com/JosTheDude/synthwave/releases/tag/edge). Rename it to `synthwave`
(`synthwave.exe` on Windows), put it on your PATH, and on macOS or Linux run `chmod +x` on it.

There are builds for macOS and Linux on x64 and arm64, and for Windows on x64.

### Update

synthwave checks GitHub for a new version when it starts and asks before installing it. You can also
update by running the installer again, or with `brew upgrade synthwave`.

### Uninstall

Run `brew uninstall synthwave` for a Homebrew install. Otherwise, delete `~/.local/bin/synthwave`
(`synthwave.exe` on Windows). Your settings are in `~/.config/synthwave.json`. mpv, yt-dlp and uv stay
installed, since other programs may use them.

## Usage

```sh
synthwave
```

Your last station starts after a five-second countdown. Pick another one before then, or press `enter`
to play right away.

### Keys

| Key | Action |
| --- | --- |
| `space` | Play or pause |
| `←` `→` | Previous or next station |
| `1`–`8` | Jump to a station |
| `↑` `↓` | Volume |
| `m` | Mute |
| `s` | Cycle the sleep timer |
| `n` | New quote (or click `↻ new quote`) |
| `o` | Settings |
| `enter` | Play now |
| `q` | Quit |

You can rebind every key except `enter` and `1`–`8`.

### Settings

Press `o` to open settings. `↑` `↓` picks a row, `←` `→` or `enter` changes it, and `esc` closes the menu.
Changes save as you make them.

| Setting | Choices | Default |
| --- | --- | --- |
| visualizer | real audio, decorative, off | real audio |
| fish | swim + feed, swim only, off | swim + feed |
| new quote | every 1, 2, 5 or 10 minutes, or never | 2 minutes |
| launch countdown | off, or 3, 5 or 10 seconds | 5 seconds |

To rebind a key, select its action, press `enter`, then press the new key. If another action already
uses that key, the two swap.

Settings are stored in `$XDG_CONFIG_HOME/synthwave.json`, or `~/.config/synthwave.json` if that isn't
set. You can edit the file by hand; anything invalid falls back to its default.

## Troubleshooting

**"stream unavailable, try another station"**: yt-dlp is probably out of date. YouTube changes often, and
distro packages can lag behind, especially on Debian and Ubuntu. Install it with `uv tool install yt-dlp`
and keep it fresh with `uv tool upgrade yt-dlp`. If only one station fails, Lofi Girl may have restarted
that stream; see [Contributing](#contributing).

**"synthwave needs mpv on your PATH"**: install the tool it names, then open a new terminal.

**Clicks do nothing**: turn on mouse reporting in your terminal. Most have it on already; in Warp it's a
setting.

**Can't select text**: synthwave captures the mouse while it's open. Hold Shift (Option in iTerm2) as you
drag.

**No fish, or broken characters, on Windows**: use Windows Terminal. Older console fonts have no braille
characters, so the fish stay hidden there.

**Using more CPU than you'd like**: set the visualizer to decorative or off, which saves about 6% of one
core in mpv. Turning the fish off saves about 3% more, since they keep the screen redrawing even when
paused.

## How it works

synthwave is written in TypeScript, drawn with [tui](https://tui-sdk.dev) and compiled to a native binary
by [scriptc](https://scriptc.dev). It runs mpv in the background and controls it over mpv's
[JSON IPC socket](https://mpv.io/manual/stable/#json-ipc); mpv uses yt-dlp to open the YouTube streams.

For the visualizer, synthwave adds an ffmpeg filter to mpv's audio chain. The filter copies the music into
14 extra channels, narrows each one to its own frequency band and measures its loudness, then mixes back
down to stereo, so what you hear doesn't change. Bar heights are relative to each stream's recent loudness,
so quiet stations fill the space too.

## Development

You need [Bun](https://bun.sh), plus mpv and yt-dlp on your PATH.

```sh
git clone https://github.com/JosTheDude/synthwave.git
cd synthwave
bun install
bun start        # run from source
bun run check    # typecheck and test
bun run build    # compile to dist/synthwave
```

| Path | What's there |
| --- | --- |
| `src/main.ts`, `src/app.ts` | Entry point, player state and input handling |
| `src/player/` | mpv process and IPC client, audio levels |
| `src/view/` | Main screen, visualizer, fish, settings panel and themes |
| `src/settings/` | Settings file, key bindings and menu logic |
| `src/platform/` | Tool detection and updates |
| `src/data/` | Stations and quotes |
| `test/` | Tests |
| `pyproject.toml`, `synthwave/` | Moves old Python installs to the native binary |

Pushes to `main` that touch the app rebuild every binary and publish them to the `edge` release.

### Contributing

Issues and pull requests are welcome. Run `bun run check` and `bun run build` before you open one.

- **Fix a station:** Lofi Girl sometimes restarts a stream, which changes its YouTube ID. Copy the new ID
  from [the live streams page](https://www.youtube.com/@LofiGirl/streams) into `src/data/stations.ts`.
- **Add a quote:** put it in `src/data/quotes.ts`, and keep it short enough to fit on one line.

## License

[MIT](LICENSE). Not affiliated with Lofi Girl; all music streams belong to their owners.
