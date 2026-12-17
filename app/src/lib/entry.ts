/** Shared state of the scroll-driven opening scene (read by the header logo, written by the scene). `nav` is the free-walk mode. */
export const entry = { present: false, p: 0, nav: false }

/** Touch-stick values for walk mode, each -1..1: m = move (x right, z forward), l = look (x right, y up). */
export const navIn = { mx: 0, mz: 0, lx: 0, ly: 0 }
