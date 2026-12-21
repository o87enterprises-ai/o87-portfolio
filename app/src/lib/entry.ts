/** Shared state of the scroll-driven opening scene (read by the header logo, written by the scene). `nav` is the free-walk mode.
 *  `near`: the project card you are facing and can touch (-1 none); `locking`: the card you have touched, being flown into (-1 none);
 *  `jump`: set by the page, called once the camera has reached the card. */
export const entry = { tour: false, present: false, p: 0, nav: false, near: -1, locking: -1, nearLever: false, jump: null as null | ((i: number) => void) }

/** Touch-stick values for walk mode, each -1..1: m = move (x right, z forward), l = look (x right, y up). */
export const navIn = { mx: 0, mz: 0, lx: 0, ly: 0 }
