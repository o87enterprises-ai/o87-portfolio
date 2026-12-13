/** Geometry of the o87 logo artwork (in the 1536x1024 space of logo.png), measured from its transparency. */
export const LOGO = {
  w: 1536, h: 1024,
  src: 'logo-intro.webp',
  bg: 'galaxy-intro.webp',
  /** centre of the solid artwork */
  cx: 794, cy: 502, solidW: 1036, solidH: 576,
  /** where the stage floor meets the wall, just under the logo */
  floor: 860,
  /** inner edge of the lower loop of the "8": the camera flies through this */
  hole: [[931,616],[930,630],[927,644],[922,658],[914,671],[904,682],[892,691],[879,698],[864,702],[849,704],[834,702],[819,699],[804,694],[791,686],[779,674],[771,661],[766,646],[762,631],[760,616],[763,601],[766,586],[774,573],[783,561],[794,551],[808,544],[821,538],[835,536],[849,535],[863,536],[877,540],[889,546],[900,555],[910,565],[918,576],[925,588],[929,602]] as [number, number][],
}
const xs = LOGO.hole.map((p) => p[0]), ys = LOGO.hole.map((p) => p[1])
/** centre of the loop */
export const HOLE_C = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
/** smallest radius of the loop, so the hole is guaranteed to cover the screen by the end */
export const HOLE_R = Math.min(...LOGO.hole.map(([x, y]) => Math.hypot(x - HOLE_C.x, y - HOLE_C.y)))
