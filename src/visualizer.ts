/** Bar heights: real audio levels measured by an mpv filter, or a decorative fake. */
export const BANDS = 14
const FREQS = Array.from({ length: BANDS }, (_, i) => 40 * 350 ** (i / (BANDS - 1))) // 40 Hz to 14 kHz, evenly spaced in pitch
const OCTAVES = Math.log2(350) / (BANDS - 1) // width of each band, so neighbours just touch
export const CHANNELS = "FC BL BR BC SL SR TFL TFC TFR TBL TBC TBR WL WR".split(" ") // the spare channels of a 16-channel layout

// mpv only reads stats from the main chain (amerge drops frame metadata), so each band rides along as
// an extra channel: copy the mono mix into it, band-pass it, measure every channel, then mix back to stereo
export const GRAPH = [
  "aformat=channel_layouts=stereo",
  `pan=hexadecagonal|FL=c0|FR=c1|${CHANNELS.map((c) => `${c}=0.5*c0+0.5*c1`).join("|")}`,
  ...FREQS.map((f, i) => `bandpass=f=${Math.round(f)}:width_type=o:width=${OCTAVES.toFixed(2)}:channels=${CHANNELS[i]}`),
  "astats=metadata=1:reset=1:measure_overall=none:measure_perchannel=RMS_level",
  "pan=stereo|c0=c0|c1=c1",
].join(",")
export const LABEL = "viz"
export const FILTER = `@${LABEL}:lavfi=graph=%${GRAPH.length}%${GRAPH}` // %n% quoting keeps mpv from parsing the graph's , | =
export const PROPERTY = `af-metadata/${LABEL}`
// tuned on recordings of three Lofi Girl streams: bars average about 40% high and rarely pin at full
export const TILT = 2.5 // dB lift per band: music has far less energy up high, this keeps the right side alive
export const FLOOR = -8, RANGE = 22 // dB below the stream's loudness for an empty bar, dB span to a full one
const SILENCE = -100
const ADAPT = 0.01 // per poll (~30 a second), so the loudness reference follows over a few seconds

/**
 * Bar heights from mpv's band levels, relative to the stream's own recent loudness:
 * some stations are mixed 10 dB louder than others, and a fixed scale would pin them at full.
 */
export class Meter {
  reference: number | null = null

  /** 0..1 per band from mpv's af-metadata, or null while no audio has gone through the filter. */
  heights(meta: unknown): number[] | null {
    if (typeof meta !== "object" || meta === null) return null
    const dbs: number[] = []
    for (let i = 0; i < BANDS; i++) { // astats channels 1 and 2 are the music itself
      const raw = String((meta as Record<string, unknown>)[`lavfi.astats.${i + 3}.RMS_level`] ?? "").trim()
      const db = raw ? Number(raw.replace(/^([+-]?)inf$/i, "$1Infinity")) : Number.NaN // ffmpeg writes silence as -inf
      if (Number.isNaN(db)) return null
      dbs.push(Math.max(SILENCE, db) + TILT * i)
    }
    const loudness = dbs.reduce((a, b) => a + b) / BANDS
    if (loudness > SILENCE + 30) { // don't let a silent gap drag the reference down
      this.reference = this.reference === null ? loudness : this.reference + (loudness - this.reference) * ADAPT
    }
    const reference = this.reference
    if (reference === null) return Array(BANDS).fill(0)
    return dbs.map((db) => Math.max(0, Math.min(1, (db - reference - FLOOR) / RANGE)))
  }
}

/** Bands linearly interpolated at x in 0..1, so any number of bars can show them. */
export function sample(bands: number[], x: number) {
  const pos = x * (bands.length - 1)
  const i = Math.min(Math.trunc(pos), bands.length - 2)
  return bands[i]! + (bands[i + 1]! - bands[i]!) * (pos - i)
}

/** The decorative mode: layered sines in about 0..1, fluid at any frame rate. */
export const wave = (i: number, t: number) =>
  0.5 + 0.22 * Math.sin(t * 1.3 + i * 0.45) + 0.16 * Math.sin(t * 2.9 + i * 1.7) + 0.12 * Math.sin(t * 4.7 + i * 2.9)
