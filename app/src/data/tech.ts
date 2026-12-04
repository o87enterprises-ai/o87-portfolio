export const TECHNOLOGIES = [
  { k: 'Real-time 3D', t: 'three.js & WebGL', d: 'This gallery, the OpenCircuitry breadboard lab and the Bricc’d brick studio all render live 3D in the browser.' },
  { k: 'Modern web apps', t: 'React & Next.js', d: 'Interactive sites with a 3D scene, a booking flow and a CRM behind them, such as the Willamette Valley Outfitters build.' },
  { k: 'Edge hosting', t: 'Cloudflare Pages & Workers', d: 'Most of these sites are served from the edge on pages.dev and workers.dev, so they load fast and stay cheap to run.' },
  { k: 'AI assistants', t: 'Hosted & local inference', d: 'Chat and search helpers backed by hosted or self-run language models, with the prompts and guardrails kept on our side.' },
  { k: 'Privacy by design', t: 'No ads. No cookies.', d: 'Truegle sets zero cookies, runs no third-party ads, and uses cookieless analytics that respect Do Not Track.' },
  { k: 'Booking & payments', t: 'Stripe, calendars & CRM', d: 'Lead capture, availability calendars, staged payment schedules and automated review requests for client businesses.' },
] as const

export const FEATURED = ['Truegle', 'OpenCircuitry', "Bricc'd", 'Willamette Valley Outfitters', 'LeAna Powell', 'Astrology API'] as const
