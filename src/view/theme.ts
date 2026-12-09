/** Per-station colours, as 256-colour palette indices; tui maps them down on terminals with fewer colours. */

export interface Theme {
  /** An 8-step gradient from the accent (left, logo) to the highlight (right, selection). */
  gradient: readonly number[]
  /** The quote's colour, also the new-quote button's icon. */
  quote: number
}

/** In STATIONS order. */
export const THEMES: readonly Theme[] = [
  { gradient: [199, 205, 213, 177, 141, 105, 75, 51], quote: 183 }, // synthwave
  { gradient: [203, 209, 215, 221, 186, 150, 114, 79], quote: 223 }, // lofi
  { gradient: [99, 105, 111, 117, 75, 69, 63, 57], quote: 153 }, // sleep
  { gradient: [130, 166, 172, 208, 214, 220, 221, 228], quote: 222 }, // jazz
  { gradient: [190, 154, 118, 82, 46, 48, 43, 37], quote: 157 }, // house
  { gradient: [67, 68, 74, 110, 116, 152, 153, 159], quote: 195 }, // rainy
  { gradient: [29, 35, 41, 48, 79, 115, 151, 157], quote: 194 }, // ambient
  { gradient: [88, 124, 160, 196, 161, 125, 89, 53], quote: 217 }, // dark
]
