<h1 align="center">synthwave</h1>

<p align="center">Lofi radio for your terminal, with a visualizer that follows the music and fish you can feed.</p>

<p align="center">
  <a href="https://github.com/JosTheDude/synthwave/actions/workflows/release.yml"><img alt="Build status" src="https://github.com/JosTheDude/synthwave/actions/workflows/release.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-ff5fd7.svg"></a>
</p>

<p align="center">
  <img src="assets/screenshot.png" width="800" alt="synthwave playing in a terminal: a quote at the top, colorful visualizer bars with three fish swimming behind them, and the station list and volume at the bottom">
</p>

synthwave plays [Lofi Girl](https://www.youtube.com/@LofiGirl)'s live streams without a browser tab.
It's free, runs on macOS, Linux and Windows, and uses about 6 MB of memory, plus what mpv needs to play the
audio.

## Install

**macOS and Linux**

```sh
curl -fsSL https://raw.githubusercontent.com/JosTheDude/synthwave/main/install.sh | sh
```

**Windows** (in PowerShell)

```powershell
irm https://raw.githubusercontent.com/JosTheDude/synthwave/main/install.ps1 | iex
```

**Homebrew**

```sh
brew tap JosTheDude/synthwave https://github.com/JosTheDude/synthwave
brew install synthwave
```

Then run `synthwave`. Music starts after five seconds, or right away if you press `enter`.

All three also install what synthwave needs to play music: [mpv](https://mpv.io) and
[yt-dlp](https://github.com/yt-dlp/yt-dlp). On macOS, the first command needs [Homebrew](https://brew.sh).
On Windows, you need [Scoop](https://scoop.sh) or winget.

<details>
<summary>Install by hand</summary>

1. Install mpv and yt-dlp.
2. Download the file for your computer from the
   [latest release](https://github.com/JosTheDude/synthwave/releases/tag/edge).
3. Rename it to `synthwave` (`synthwave.exe` on Windows) and move it to a folder on your PATH.
4. On macOS and Linux, run `chmod +x` on it.

</details>

## What you get

- **Eight stations:** synthwave, lofi, sleep, jazz, house, rainy, ambient and dark
- **A visualizer** that moves with the music you're hearing
- **Fish** that swim behind it all; click to drop food
- **A sleep timer** for 15, 30, 60 or 90 minutes
- **Quiet when you open your laptop:** the music pauses when it goes to sleep
- **Your setup, remembered:** station, volume, settings and keys

## Keys

| Key | What it does |
| --- | --- |
| `space` | Play or pause |
| `←` `→` | Change station |
| `1`–`8` | Jump to a station |
| `↑` `↓` | Change the volume |
| `m` | Mute |
| `s` | Set the sleep timer |
| `n` | Show a new quote |
| `o` | Open settings |
| `q` | Quit |

## Settings

Press `o` to change these. They save as you go.

| Setting | Choices (default in bold) |
| --- | --- |
| visualizer | **real audio**, decorative (doesn't follow the music), off |
| fish | **swim + feed**, swim only, off |
| new quote | every 1, **2**, 5 or 10 minutes, or never |
| launch countdown | off, 3, **5** or 10 seconds |

You can also change every key except `enter` and `1`–`8`: select an action, press `enter`, then press the
new key.

## Update or uninstall

synthwave tells you when there's a new version and offers to install it.

To uninstall, run `brew uninstall synthwave` if you used Homebrew. Otherwise, delete
`~/.local/bin/synthwave` (`synthwave.exe` on Windows). Your settings are in `~/.config/synthwave.json`.

## Troubleshooting

**It says "stream unavailable".** Try another station first. If none of them work, yt-dlp is probably out of
date. Run `brew upgrade yt-dlp` if you use Homebrew, or `uv tool upgrade yt-dlp` if you used the installer.
If you got yt-dlp from your Linux distribution, its version may be too old; run `uv tool install yt-dlp`
to get a current one.

**It says "youtube appears to be blocking this connection".** YouTube is refusing your IP address, which often
happens on a VPN. Switch to another VPN server or turn the VPN off, then change stations to try again.

**It says synthwave needs mpv or yt-dlp.** Install the one it names, then open a new terminal.

**Clicking does nothing.** Turn on mouse support (often called "mouse reporting") in your terminal's settings.

**You can't select text.** Hold `Shift` while you drag, or `Option` in iTerm2.

**There are no fish on Windows.** Use Windows Terminal. Older Windows consoles can't draw them.

**It uses too much CPU.** Turn off the fish, and set the visualizer to decorative or off.

Something else? [Open an issue](https://github.com/JosTheDude/synthwave/issues).

## Contributing

Pull requests are welcome. You need [Bun](https://bun.sh), mpv and yt-dlp.

```sh
git clone https://github.com/JosTheDude/synthwave.git
cd synthwave
bun install
bun start        # run the app
bun run check    # check types and run the tests
bun run build    # build the app into dist/
```

Two easy places to start:

- **Fix a station.** Its YouTube link changes when Lofi Girl restarts the stream. Copy the new video ID from
  [the live streams page](https://www.youtube.com/@LofiGirl/streams) into `src/data/stations.ts`.
- **Add a quote** to `src/data/quotes.ts`. Keep it short enough for one line.

<details>
<summary>How it works</summary>

synthwave is written in TypeScript. [tui](https://tui-sdk.dev) draws the screen, and
[scriptc](https://scriptc.dev) turns the code into a single program, so you don't need Bun or Node.js to run
it. yt-dlp finds the audio for each stream, and mpv plays it in the background.

For the visualizer, mpv measures how loud the music is in 14 ranges, from deep bass to high treble.
synthwave reads those levels about 30 times a second and draws them as bars. What you hear doesn't change.

| Folder | What's inside |
| --- | --- |
| `src/player/` | Playing music and measuring its loudness |
| `src/view/` | Everything drawn on screen |
| `src/settings/` | Settings, keys and the settings menu |
| `src/platform/` | Updates, and checking that mpv and yt-dlp are installed |
| `src/data/` | Stations and quotes |
| `test/` | Tests |
| `synthwave/` | Moves people on the old Python version to this one |

Every change to the app on `main` is built and released automatically.

</details>

## License

[MIT](LICENSE). synthwave isn't affiliated with Lofi Girl. The streams belong to their owners.
