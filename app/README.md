# o87 portfolio: spaceship viewport (React + R3F)
Source for the root `index.html`. Build output is written to the repo root (`index.html`, `app-assets/`), which Cloudflare Pages serves as-is (no build command).

    cd app && npm install && npm run build

Do not touch the root `package.json`, `wrangler.toml` or `node_modules` (they belong to the o87-chat worker).

## How it works
- `components/Viewport/Scene.tsx`: the window onto space (three.js via react-three-fiber). Custom GLSL: starfield (points that become radial streaks while warping), nebula backdrop, target beacons, a holographic projection of the selected project, and the wormhole tunnel. Bloom and chromatic aberration (`Effects.tsx`, lazy loaded) run on desktop only.
- `components/Hud/`: DOM/CSS head-up display (target brackets that track the contact on screen, target rail, console, plotted-course line) and the `Arrival` panel that reveals the project.
- `lib/flight.ts`: target positions and the sequence `idle -> plotting -> warping -> arrived`. `lib/store.ts` holds the phase.
- Cycling: auto-cycles until the visitor touches anything; then arrows, swipe, side-scroll, the rail, or `<- ->` / Enter.
- Projects live in `data/works.ts`. The plain "All Projects" list under the viewport is kept for no-3D use, and `classic.html` is the fallback when WebGL is missing.

## Performance and accessibility
- Phones: no post-processing, fewer stars, 2-octave nebula, dpr capped at 1.4. All devices: the frame-time watchdog drops to the light renderer when frames stay under ~24fps; rendering pauses off screen and while a project is revealed.
- `prefers-reduced-motion`: no drift, sway, streaks or tunnel. Engaging shows a short "plotting" readout, then fades straight to the project. The canvas renders on demand only.
