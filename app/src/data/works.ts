export type Work = {
  n: string
  tag: string
  title: string
  url: string
  img: string
  st: 'live' | 'dev'
  sec: 0 | 1 | 2
  blurb: string
  embed?: boolean       // false = the site refuses framing (X-Frame-Options): opens in a new tab on the first click
  off?: boolean         // preview URL currently returns 404
  offer?: boolean       // the free web marketplace offer: the jump lands on the sign-up form, not a site
  hidden?: boolean      // hidden from public HUD/list views; only visible in the ring
}

export const SECTIONS = [
  { name: 'Archive', hue: 0.52, note: 'Our own products' },
  { name: 'Client Work', hue: 0.13, note: 'Built for clients' },
  { name: 'Demos & APIs', hue: 0.62, note: 'Demos and APIs' },
] as const

export const WORKS: Work[] = [
  { n: '000', tag: 'Free Offer', title: 'Free Web Marketplace', url: '#offer', img: 'previews/free-website.svg', st: 'live', sec: 0, offer: true,
    blurb: 'We design and host your web marketplace at no cost. Jump in and claim it.' },
  { n: '001', tag: 'Surf Engine', title: 'Truegle', url: 'https://truegle.info', img: 'previews/truegle.jpg', st: 'live', embed: false, sec: 0,
    blurb: 'A privacy-first search engine built as an alternative to the search monopoly. No ads, no cookies, no tracking.' },
  { n: '021', tag: '3D Shop', title: 'Natural Beauty', url: 'https://naturalbeauty-preview.o87enterprises.workers.dev', img: 'previews/naturalbeauty.jpg', st: 'dev', sec: 0,
    blurb: 'A scroll-driven 3D skincare landing page: a real-time Three.js beauty tub opens to reveal products and glowing ingredient molecules.' },
  { n: '026', tag: 'Dating Coach', title: 'Munch', url: 'https://munch-1a7.pages.dev', img: 'previews/munch.jpg', st: 'live', embed: false, sec: 0,
    blurb: 'A texting coach for dating. Upload a screenshot of a chat and get a read on her interest, a coaching tip and replies worth sending.' },
  { n: '004', tag: 'Circuits', title: 'OpenCircuitry', url: 'https://virtual-electronics-lab.pages.dev', img: 'previews/opencircuitry.jpg', st: 'live', sec: 0,
    blurb: 'A virtual electronics lab. Build circuits on a 3D breadboard, watch them simulate live, and follow a guided build with a coach.' },
  { n: '022', tag: 'Real Estate AI', title: 'GenieList', url: 'https://genielist-demo.o87enterprises.workers.dev', img: 'previews/genielist.jpg', st: 'dev', sec: 0,
    blurb: 'Turns a listing\'s photos and floor plan into an interactive 3D tour, with a site, leads, ads and mail for agents in one place.' },
  { n: '023', tag: 'SEO / AEO / GEO', title: 'Optimo Prim3', url: 'https://optimo-prim3.o87enterprises.workers.dev', img: 'previews/optimo-prim3.jpg', st: 'live', sec: 0,
    blurb: 'A dashboard that tracks how customers find your business, in search engines and in AI answers.' },
  { n: '024', tag: 'Shorts Maker', title: "Clip'd", url: 'https://clipd-8lo.pages.dev', img: 'previews/clipd.jpg', st: 'dev', sec: 0,
    blurb: 'Turns long videos into branded YouTube Shorts: finds the most replayed moments, adds captions and music, and credits the creator.' },
  { n: '025', tag: 'Music Filter', title: 'Aura', url: 'apps/aura/index.html', img: 'previews/aura.jpg', st: 'dev', embed: false, sec: 0,
    blurb: 'A live camera filter that lights up the people on screen with whatever music is playing: bass runs deep, mids carry color, highs turn light.' },
  { n: '015', tag: 'Standup Comedy', title: 'Bo Wimbley', url: 'https://bo-wimbley.pages.dev', img: 'previews/bowimbley.jpg', st: 'live', sec: 1,
    blurb: 'The official website for standup comedian Bo Wimbley.' },
  { n: '016', tag: 'Real Estate', title: 'AddieBear Realty', url: 'https://addiebearrealty.pages.dev', img: 'previews/addiebear.jpg', st: 'live', sec: 1,
    blurb: 'A real-estate website for AddieBear Realty.' },
  { n: '017', tag: 'Home Services', title: 'NW Siding', url: 'https://nw-siding-demo.pages.dev', img: 'previews/nwsiding.jpg', st: 'live', sec: 1,
    blurb: 'A website for a Northwest home-services and siding contractor.' },
  { n: '020', tag: 'Fishing Guides', title: 'Willamette Valley Outfitters', url: 'https://willamette-outfitters-demo.o87enterprises.workers.dev', img: 'previews/willamette.jpg', st: 'dev', sec: 1,
    blurb: 'A redesign for a licensed Oregon guide service: full-day fishing and duck hunting from the Columbia to the Cascades.' },
  { n: '011', tag: 'Survival Gear', title: 'Chelle Shock', url: 'https://chelleshock-preview.o87enterprises.workers.dev', img: 'previews/chelleshock.jpg', st: 'dev', sec: 2,
    blurb: 'A preview site for Chelle Shock: survival gear and alternative housing for an uncertain future.' },
  { n: '018', tag: 'Barbershop', title: 'Golden State Barbershop', url: 'demos/golden-state/', img: 'previews/goldenstate.jpg', st: 'dev', sec: 2,
    blurb: 'A demo website for a barbershop, built as a pitch for the business.' },
  { n: '002', tag: 'AI Security', title: 'MonkeyITM-VM', url: 'https://monkeyitm-vm.o87enterprises.workers.dev', img: 'previews/monkeyitm.jpg', st: 'live', sec: 0,
    blurb: 'An AI-security project, packaged as a virtual machine.' },
  { n: '019', tag: 'AI Security', title: 'GenieITB-VM', url: 'apps/genieitb-vm/index.html', img: 'previews/genieitb.jpg', st: 'dev', sec: 0,
    blurb: 'An AI-security project in virtual-machine form, still in development.' },
  { n: '008', tag: '3D Build', title: "Bricc'd", url: 'https://briccd.o87enterprises.workers.dev', img: 'previews/briccd.jpg', st: 'live', sec: 0,
    blurb: 'A 3D brick-building studio that runs in the browser, with a WebXR mode where the device supports it.' },
]

// Secret project: lives in the ring but is hidden from all public views.
export const INVASION_WORK: Work = {
  n: '999',
  tag: 'Secret',
  title: 'Invasion',
  url: '#invasion',
  img: 'previews/briccd.jpg',
  st: 'live',
  sec: 0,
  hidden: true,
  blurb: 'A crude endless wave shooter. Pull the lever. Hold the line.',
}

// Ring-visible works: public list plus the secret tile.
export const RING_WORKS: Work[] = [...WORKS, INVASION_WORK]
export const RING_N = RING_WORKS.length
export const RING_STEP = (Math.PI * 2) / RING_N
export const INVASION_INDEX = RING_N - 1
RING_WORKS.forEach((w, i) => { (w as Work & { i: number }).i = i })

// Public exports (unchanged shape).
export const N = WORKS.length
export const STEP = (Math.PI * 2) / N
WORKS.forEach((w, i) => { (w as Work & { i: number }).i = i })

export const sectionOf = (i: number) => WORKS[i].sec
export const firstOfSection = (sc: number) => WORKS.findIndex((w) => w.sec === sc)
export function sectionPos(i: number) {
  const sc = WORKS[i].sec
  let cnt = 0, pos = 0
  WORKS.forEach((w, k) => { if (w.sec === sc) { cnt++; if (k <= i) pos = cnt } })
  return { pos, cnt }
}
