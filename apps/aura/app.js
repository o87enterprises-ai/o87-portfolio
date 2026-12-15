import { makeCymatic } from './cymatic.js';

const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';
const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = (w = 1, h = 1) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// Bass, mids, highs: [color, low Hz, high Hz, glow radius, spread]
const BANDS = [['#ff3ea5', 40, 150, 22, 10], ['#8b5cff', 150, 2000, 14, 5], ['#3ef0ff', 2000, 9000, 7, 1]];

// Stand-in beat (124 bpm) for the landing page, and for when the mic is unavailable.
function demoSound(t) {
  const phase = (t / 484) % 1;
  const beat = Math.floor(t / 484);
  return {
    levels: [Math.exp(-phase * 5), 0.45 + 0.35 * Math.sin(t / 700), 0.35 + 0.3 * Math.sin(t / 230)],
    beat,
    pitch: 0.5 + 0.4 * Math.sin(t / 2600),
  };
}

function micSound(stream) {
  const ac = new AudioContext();
  ac.resume();
  const an = ac.createAnalyser();
  an.fftSize = 2048;
  an.smoothingTimeConstant = 0.5;
  ac.createMediaStreamSource(stream).connect(an);
  const data = new Uint8Array(an.frequencyBinCount);
  const hz = ac.sampleRate / an.fftSize;
  const peaks = [0.2, 0.2, 0.2];
  const history = [];
  let beat = 0, last = 0;
  const read = (t) => {
    an.getByteFrequencyData(data);
    const raw = BANDS.map(([, lo, hi]) => {
      const part = data.subarray(Math.floor(lo / hz), Math.ceil(hi / hz));
      return part.reduce((a, b) => a + b, 0) / part.length / 255;
    });
    // Each band is scaled to its own recent peak, so quiet rooms and loud stages both move.
    const levels = raw.map((v, i) => {
      peaks[i] = Math.max(v, peaks[i] * 0.995, 0.15);
      return (v / peaks[i]) ** 2;
    });
    const avg = history.reduce((a, b) => a + b, 0) / (history.length || 1);
    // 340 ms minimum gap keeps pulses under 3 per second (photosensitivity limit).
    if (raw[0] > 0.2 && raw[0] > avg * 1.18 && t - last > 340) { beat++; last = t; navigator.vibrate?.(30); }
    history.push(raw[0]);
    if (history.length > 45) history.shift();
    // Where the sound's weight sits between 60 Hz and 4 kHz, on a musical (log) scale.
    let weight = 0, sum = 0;
    for (let i = Math.floor(60 / hz); i < 4000 / hz; i++) { const p = data[i] ** 4; weight += p; sum += p * i * hz; }
    const pitch = weight ? Math.min(1, Math.max(0, Math.log2(sum / weight / 60) / Math.log2(4000 / 60))) : 0.4;
    return { levels, beat, pitch, loud: (raw[0] + raw[1] + raw[2]) / 3 };
  };
  read.close = () => ac.close();
  return read;
}

// Draws background, halo around `mask` (a canvas whose alpha is the person), then rings.
function makeRenderer(target, overlay = false) {
  const ctx = target.getContext('2d');
  const halo = canvas(), tint = canvas();
  const hx = halo.getContext('2d'), tx = tint.getContext('2d');
  let rings = [], seen = -1;
  return function render({ levels, beat }, background, mask, rect, mirror) {
    const { width: W, height: H } = target;
    const w = 270, h = Math.round((w * H) / W);
    if (halo.width !== w || halo.height !== h) { halo.width = tint.width = w; halo.height = tint.height = h; }
    const place = (c, img, k) => {
      c.save();
      if (mirror) { c.translate(W * k, 0); c.scale(-1, 1); }
      c.drawImage(img, rect.x * k, rect.y * k, rect.w * k, rect.h * k);
      c.restore();
    };

    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#08060f';
    if (overlay) ctx.clearRect(0, 0, W, H);
    else ctx.fillRect(0, 0, W, H);
    if (background) {
      place(ctx, background, 1);
      ctx.fillStyle = 'rgba(8,6,15,.35)';
      ctx.fillRect(0, 0, W, H);
    }

    if (mask) {
      const k = w / W;
      hx.globalCompositeOperation = 'source-over';
      hx.clearRect(0, 0, w, h);
      BANDS.forEach(([color, , , radius, spread], i) => {
        const level = calm ? 0.5 : levels[i];
        const d = spread * (0.4 + level);
        tx.globalCompositeOperation = 'source-over';
        tx.clearRect(0, 0, w, h);
        // Grow the silhouette so each band shows as its own ring of color.
        for (let a = 0; a < 8; a++) {
          tx.save();
          tx.translate(Math.cos((a * Math.PI) / 4) * d, Math.sin((a * Math.PI) / 4) * d);
          place(tx, mask, k);
          tx.restore();
        }
        tx.globalCompositeOperation = 'source-in';
        tx.fillStyle = color;
        tx.fillRect(0, 0, w, h);
        // Shadow offset trick: only the glow lands on screen. Works where ctx.filter does not (iOS).
        hx.save();
        hx.shadowColor = color;
        hx.shadowBlur = radius * (0.5 + level);
        hx.shadowOffsetX = w * 2;
        hx.globalAlpha = 0.35 + 0.65 * level;
        hx.drawImage(tint, -w * 2, 0);
        hx.drawImage(tint, -w * 2, 0);
        hx.restore();
      });
      hx.globalCompositeOperation = 'destination-out';
      hx.globalAlpha = 0.9;
      place(hx, mask, k);
      hx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(halo, 0, 0, W, H);
    }

    ctx.globalCompositeOperation = 'lighter';
    if (beat !== seen) { if (seen >= 0 && !calm) rings.push(performance.now()); seen = beat; }
    rings = rings.filter((born) => performance.now() - born < 900); // time based, so slow phones do not pile them up
    for (const born of rings) {
      const r = (performance.now() - born) / 900;
      ctx.strokeStyle = `rgba(255,62,165,${(1 - r) * (overlay ? 0.25 : 0.5)})`;
      ctx.lineWidth = (1 - r) * W * 0.025;
      ctx.beginPath();
      ctx.arc(rect.cx, rect.cy, Math.min(W, H) * 0.3 + r * Math.max(W, H) * 0.6, 0, Math.PI * 2);
      ctx.stroke();
    }
  };
}

function fit(el) {
  const dpr = Math.min(devicePixelRatio, 1.5);
  const w = Math.round(el.clientWidth * dpr), h = Math.round(el.clientHeight * dpr);
  if (w && (el.width !== w || el.height !== h)) { el.width = w; el.height = h; }
}

/* ---------- landing hero: the photo, with the glow running on a demo beat ---------- */
const photo = $('heroPhoto');
const hero = $('heroCanvas');
const renderHero = makeRenderer(hero, true);
const figure = canvas();
let figureReady = false;
function drawHero(t) {
  fit(hero);
  const { width: W, height: H } = hero;
  if (!photo.naturalWidth) return;
  // Mirrors the CSS: object-fit cover, object-position 50% 100%.
  const k = Math.max(W / photo.naturalWidth, H / photo.naturalHeight);
  const w = photo.naturalWidth * k, h = photo.naturalHeight * k;
  const rect = { x: (W - w) / 2, y: H - h, w, h, cx: W / 2, cy: H * 0.5 };
  renderHero(demoSound(t), null, figureReady ? figure : null, rect, false);
}

/* ---------- viewer ---------- */
const stage = $('stage');
const renderStage = makeRenderer(stage);
const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true });
const mask = canvas();
const small = canvas();
const cymatic = makeCymatic(calm);
let style = cymatic ? 'cymatic' : 'glow';
let open = false, stream = null, sound = demoSound, segmenter = null, hasMask = false;
let facing = 'environment', lastFrame = -1, wake = null, session = 0;

const say = (text) => { $('status').textContent = text; };

let loading = null;
const getSegmenter = () => (loading ??= loadSegmenter().catch((e) => { loading = null; throw e; }));

function paintMask(target, result) {
  const m = result.confidenceMasks[0];
  const values = m.getAsFloat32Array();
  if (target.width !== m.width || target.height !== m.height) { target.width = m.width; target.height = m.height; }
  const image = new ImageData(m.width, m.height);
  for (let i = 0; i < values.length; i++) image.data[i * 4 + 3] = (values[i] - 0.3) * 640; // soft edge, clamped by the array
  target.getContext('2d').putImageData(image, 0, 0);
}

async function loadSegmenter() {
  const { ImageSegmenter, FilesetResolver } = await import(`${MP}/vision_bundle.mjs`);
  const files = await FilesetResolver.forVisionTasks(`${MP}/wasm`);
  return ImageSegmenter.createFromOptions(files, {
    baseOptions: { modelAssetPath: MODEL, delegate: 'GPU' },
    runningMode: 'VIDEO',
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  });
}

function segment(t) {
  if (!segmenter || video.readyState < 2 || video.currentTime === lastFrame) return;
  lastFrame = video.currentTime;
  const k = 256 / Math.max(video.videoWidth, video.videoHeight);
  const w = Math.round(video.videoWidth * k), h = Math.round(video.videoHeight * k);
  if (small.width !== w || small.height !== h) { small.width = w; small.height = h; }
  small.getContext('2d').drawImage(video, 0, 0, w, h);
  segmenter.segmentForVideo(small, t, (result) => {
    paintMask(mask, result);
    hasMask = true;
  });
}

function drawStage(t) {
  fit(stage);
  const { width: W, height: H } = stage;
  const live = video.readyState >= 2;
  const k = live ? Math.max(W / video.videoWidth, H / video.videoHeight) : 1;
  const w = live ? video.videoWidth * k : W, h = live ? video.videoHeight * k : H;
  const rect = { x: (W - w) / 2, y: (H - h) / 2, w, h, cx: W / 2, cy: H / 2 };
  try { segment(t); } catch (e) { console.error(e); segmenter = null; hasMask = false; say('Glow unavailable on this phone. Beat rings only.'); }
  const heard = sound(t), mirror = facing === 'user';
  if (style === 'glow') {
    renderStage(heard, live ? video : null, hasMask ? mask : null, rect, mirror);
    return;
  }
  const ctx = stage.getContext('2d');
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#08060f';
  ctx.fillRect(0, 0, W, H);
  if (live) {
    ctx.save();
    if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    ctx.drawImage(video, rect.x, rect.y, rect.w, rect.h);
    ctx.restore();
    ctx.fillStyle = 'rgba(8,6,15,.45)';
    ctx.fillRect(0, 0, W, H);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(cymatic(heard, hasMask ? mask : null, rect, mirror, W, H), 0, 0, W, H);
}

async function getStream(audio) {
  return navigator.mediaDevices.getUserMedia({
    video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
    // Phone call processing would flatten music, so switch it off.
    audio: audio && { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
}

const stopTracks = (tracks) => tracks.forEach((t) => t.stop());

async function start() {
  const mine = ++session;
  $('gate').hidden = true;
  say('Starting camera…');
  if (!navigator.mediaDevices) { say('Camera needs an https:// address.'); return; }
  let next;
  try {
    next = await getStream(true).catch(() => getStream(false));
  } catch {
    say('Camera blocked. Allow it in your browser settings, then reopen.');
    return;
  }
  if (mine !== session) { stopTracks(next.getTracks()); return; }
  stream = next;
  const hasMic = stream.getAudioTracks().length > 0;
  sound = hasMic ? micSound(stream) : demoSound;
  video.srcObject = stream;
  await video.play().catch(() => {});
  wake = await navigator.wakeLock?.request('screen').catch(() => null);
  const note = hasMic ? '' : 'No mic: demo beat';
  say('Loading glow…');
  try {
    segmenter ??= await getSegmenter();
    if (mine === session) say(note);
  } catch (e) {
    console.error(e);
    if (mine === session) say('Glow could not load. Beat rings only.');
  }
}

async function flip() {
  if (!stream) return;
  facing = facing === 'user' ? 'environment' : 'user';
  const mine = session;
  stopTracks(stream.getVideoTracks());
  try {
    const next = await getStream(false);
    if (mine !== session) { stopTracks(next.getTracks()); return; }
    stream.getVideoTracks().forEach((t) => stream.removeTrack(t));
    stream.addTrack(next.getVideoTracks()[0]);
    hasMask = false;
    video.srcObject = new MediaStream(stream.getVideoTracks());
    await video.play();
  } catch {
    say('Could not switch camera.');
  }
}

function close() {
  session++;
  open = false;
  if (stream) stopTracks(stream.getTracks());
  sound.close?.();
  wake?.release();
  stream = wake = null;
  sound = demoSound;
  video.srcObject = null;
  hasMask = false;
  say('');
  $('viewer').hidden = true;
  $('page').inert = false;
  document.body.style.overflow = '';
}

function snap() {
  stage.toBlob(async (blob) => {
    const file = new File([blob], 'aura.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => {});
      return;
    }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name });
    a.click();
    URL.revokeObjectURL(a.href);
  });
}

document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => {
  open = true;
  $('viewer').hidden = false;
  $('gate').hidden = false;
  $('page').inert = true;
  document.body.style.overflow = 'hidden';
  $('start').focus();
}));
$('start').onclick = start;
$('back').onclick = $('close').onclick = close;
$('flip').onclick = flip;
$('snap').onclick = snap;
$('style').hidden = !cymatic;
$('style').onclick = () => {
  style = style === 'cymatic' ? 'glow' : 'cymatic';
  $('style').textContent = style === 'cymatic' ? 'Style: Cymatic' : 'Style: Glow';
};
addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) close(); });

requestAnimationFrame(function loop(t) {
  if (open) drawStage(t);
  else if (hero.getBoundingClientRect().bottom > 0) drawHero(t);
  requestAnimationFrame(loop);
});

// Outline the hero photo once the page is up. Without it the photo simply stands alone.
photo.decode()
  .then(getSegmenter)
  .then((seg) => seg.segmentForVideo(photo, performance.now(), (result) => {
    paintMask(figure, result);
    figureReady = true;
  }))
  .catch((e) => console.warn('Hero glow unavailable', e));
// Open straight into the viewer at /#live, skipping the landing page.
if (location.hash === '#live') document.querySelector('[data-open]').click();
