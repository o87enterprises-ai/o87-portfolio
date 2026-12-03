/* o87 gallery — a bioluminescent rotunda. Every site hangs on a curved wall as a live iframe; swipe to walk round.
   Technique: CSS3DRenderer (iframes) sits UNDER a transparent WebGL canvas; each painting has a
   "hole" plane (NoBlending, alpha 0) so the room occludes the iframes correctly. 1 world unit = 1 CSS px. */
(function () {
  'use strict';

  /* ---------------- works ---------------- */
  // embed:false  -> site refuses framing (X-Frame-Options): launches in a new tab on the first click
  // off:true     -> preview URL currently returns 404
  var WORKS = [
    { n: '001', tag: 'Surf Engine',      title: 'Truegle',        url: 'https://truegle.info',                                  img: 'previews/truegle.jpg',      st: 'live', embed: false },
    { n: '002', tag: 'AI Security',      title: 'MonkeyITM-VM',   url: 'https://monkeyitm-vm.o87enterprises.workers.dev',       img: 'previews/monkeyitm.jpg',    st: 'live' },
    { n: '004', tag: 'Circuits',         title: 'OpenCircuitry',  url: 'https://virtual-electronics-lab.pages.dev',             img: 'previews/opencircuitry.jpg',st: 'live' },
    { n: '007', tag: 'Agent Economy',    title: 'MetClawPolis',   url: 'https://metclawpolis.pages.dev',                        img: 'previews/metclawpolis.jpg', st: 'dev' },
    { n: '008', tag: '3D Build',         title: "Bricc'd",        url: 'https://briccd.o87enterprises.workers.dev',             img: 'previews/briccd.jpg',       st: 'live' },
    { n: '009', tag: 'Astrology',        title: 'Astrology API',  url: 'apps/astrology/index.html',                             img: '',                          st: 'dev' },
    { n: '011', tag: 'Survival Gear',    title: 'Chelle Shock',   url: 'https://chelleshock-preview.o87enterprises.workers.dev',img: 'previews/chelleshock.jpg',  st: 'dev' },
    { n: '015', tag: 'Standup Comedy',   title: 'Bo Wimbley',     url: 'https://bo-wimbley.pages.dev',                          img: 'previews/bowimbley.jpg',    st: 'live' },
    { n: '016', tag: 'Real Estate',      title: 'AddieBear Realty',url: 'https://addiebearrealty.pages.dev',                    img: 'previews/addiebear.jpg',    st: 'live' },
    { n: '017', tag: 'Home Services',    title: 'NW Siding',      url: 'https://nw-siding-demo.pages.dev',                      img: 'previews/nwsiding.jpg',     st: 'live' },
    { n: '018', tag: 'Barbershop',      title: 'Golden State Barbershop', url: 'demos/golden-state/',                         img: 'previews/goldenstate.jpg',  st: 'dev', demo: true },
    { n: '019', tag: 'AI Security',      title: 'GenieITB-VM',    url: 'apps/genieitb-vm/index.html',                           img: 'previews/genieitb.jpg',     st: 'dev' },
    { n: '014', tag: 'Campaign',         title: 'LeAna Powell',   url: 'https://leanaforoaklandschools.com/',                   img: 'previews/leana.jpg',        st: 'live' }
  ];
  var N = WORKS.length, TAU = Math.PI * 2, STEP = TAU / N;

  /* ---------------- rotunda geometry (units = px) ---------------- */
  var R = 1500, HH = 700;                   // wall radius, wall height
  var PW = 512, PH = 288, PY = 290;         // painting size / centre height
  var IW = 1280, IH = 720;                  // iframe layout size on the wall (scaled to PW x PH)
  var EYE = 170, FOV = 60;
  var START_Z = 1100, LOGO_Z = 300;         // intro: you start near the wall and push through the logo to the centre
  var LOAD_N = 2, MAX_LIVE = 5;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(id) { return document.getElementById(id); }
  var stage = $('stage'), glCanvas = $('gl'), cssHost = $('css3d');
  var coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  if (coarse) { document.body.classList.add('coarse'); stage.classList.add('coarse'); }

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { renderer = null; }
  if (!renderer) { location.replace('classic.html'); return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);

  var scene = new THREE.Scene(), cssScene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(FOV, 1, 10, 9000);
  camera.rotation.order = 'YXZ';
  var cssRenderer = new THREE.CSS3DRenderer();
  cssHost.appendChild(cssRenderer.domElement);

  function phi(i) { return i * STEP; }                                  // painting i sits at angle phi, 0 = straight ahead (-z)
  function mod(a, n) { return ((a % n) + n) % n; }

  /* ---------------- textures ---------------- */
  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tex(c) { var t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }
  function mkrnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
  var HUES = [175, 300, 150, 265, 330];
  function veins(g, W, H, n, rnd, alpha, reach) {      // glowing, branching bioluminescent filaments
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (var i = 0; i < n; i++) {
      var h = HUES[i % 5] + rnd() * 24 - 12, x = rnd() * W, y = rnd() * H, a = rnd() * 6.28, steps = 5 + (rnd() * 8 | 0);
      g.beginPath(); g.moveTo(x, y);
      for (var j = 0; j < steps; j++) {
        a += (rnd() - .5) * 1.5; var nx = x + Math.cos(a) * (reach * .5 + rnd() * reach), ny = y + Math.sin(a) * (reach * .5 + rnd() * reach);
        g.quadraticCurveTo(x + Math.cos(a + .8) * reach * .6, y + Math.sin(a + .8) * reach * .6, nx, ny); x = nx; y = ny;
      }
      g.shadowColor = 'hsl(' + h + ',100%,60%)'; g.shadowBlur = 14; g.strokeStyle = 'hsla(' + h + ',100%,' + (62 + rnd() * 18) + '%,' + alpha + ')'; g.lineWidth = 1 + rnd() * 2.6; g.stroke();
    }
    g.shadowBlur = 0;
  }
  function glows(g, W, H, n, rnd, rmax, a) {            // soft spore / polyp glows
    for (var i = 0; i < n; i++) {
      var x = rnd() * W, y = rnd() * H, r = 4 + rnd() * rmax, h = HUES[(rnd() * 5) | 0], gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'hsla(' + h + ',100%,82%,' + a + ')'); gr.addColorStop(.35, 'hsla(' + h + ',100%,60%,' + a * .4 + ')'); gr.addColorStop(1, 'hsla(' + h + ',100%,50%,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  function fronds(g, W, H, n, rnd) {                    // glowing ferns rising from the floor line
    g.lineCap = 'round';
    for (var i = 0; i < n; i++) {
      var h = HUES[i % 5] + rnd() * 20 - 10, x = rnd() * W, y = H * (.86 + rnd() * .14), len = 90 + rnd() * 190, lean = (rnd() - .5) * 120;
      g.strokeStyle = 'hsla(' + h + ',100%,68%,.8)'; g.shadowColor = 'hsl(' + h + ',100%,60%)'; g.shadowBlur = 12; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + lean * .3, y - len * .5, x + lean, y - len); g.stroke();
      for (var t = .12; t < 1; t += .09) {
        var bx = x + lean * t * t * 1.6 + lean * .3 * t * (1 - t), by = y - len * t, bl = (1 - t) * 34 + 6;
        g.lineWidth = 1.4; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx - bl, by - bl * .5); g.moveTo(bx, by); g.lineTo(bx + bl, by - bl * .5); g.stroke();
      }
    }
    g.shadowBlur = 0;
  }
  function vines(g, W, n, rnd, maxLen) {                 // glowing vines hanging from the canopy
    for (var i = 0; i < n; i++) {
      var h = HUES[(rnd() * 5) | 0], x = rnd() * W, len = 40 + rnd() * maxLen, sway = (rnd() - .5) * 40;
      g.strokeStyle = 'hsla(' + h + ',100%,70%,.55)'; g.shadowColor = 'hsl(' + h + ',100%,60%)'; g.shadowBlur = 10; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + sway, len * .5, x + sway * .4, len); g.stroke();
      var gr = g.createRadialGradient(x + sway * .4, len, 0, x + sway * .4, len, 9); gr.addColorStop(0, 'hsla(' + h + ',100%,85%,.95)'); gr.addColorStop(1, 'hsla(' + h + ',100%,60%,0)');
      g.fillStyle = gr; g.fillRect(x + sway * .4 - 9, len - 9, 18, 18);
    }
    g.shadowBlur = 0;
  }
  function wallTexture() {                               // living wall: base, vines, ferns, veins, spores, and a glowing arch behind every painting
    var W = 4096, H = 512, c = cv(W, H), g = c.getContext('2d'), rnd = mkrnd(23);
    var base = g.createLinearGradient(0, 0, 0, H); base.addColorStop(0, '#12073a'); base.addColorStop(.55, '#07163a'); base.addColorStop(1, '#021014');
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    veins(g, W, H, 110, rnd, .55, 46); vines(g, W, 70, rnd, 150); fronds(g, W, H, 110, rnd); glows(g, W, H, 220, rnd, 26, .85);
    var pcy = H * (1 - PY / HH);
    WORKS.forEach(function (_, i) {
      var cx = mod((Math.PI - phi(i)) / TAU, 1) * W, aw = 150, ah = 215;
      g.save(); g.globalCompositeOperation = 'lighter'; g.shadowColor = 'rgba(255,255,255,.9)'; g.shadowBlur = 60; g.fillStyle = 'rgba(255,255,255,.1)';
      g.beginPath(); g.moveTo(cx - aw, pcy + ah); g.lineTo(cx - aw, pcy - ah + aw); g.arc(cx, pcy - ah + aw, aw, Math.PI, 0); g.lineTo(cx + aw, pcy + ah); g.closePath(); g.fill(); g.restore();
    });
    var bb = H * 70 / HH, dado = g.createLinearGradient(0, H - bb, 0, H); dado.addColorStop(0, 'rgba(2,8,14,0)'); dado.addColorStop(1, 'rgba(1,4,8,.9)');
    g.fillStyle = dado; g.fillRect(0, H - bb, W, bb);
    return tex(c);
  }
  function floorTexture() {                              // dark glossy floor: living hex mesh, ripples radiating from the centre
    var S = 1024, c = cv(S, S), g = c.getContext('2d'), rnd = mkrnd(7);
    g.fillStyle = '#05071a'; g.fillRect(0, 0, S, S);
    var r = 26; g.strokeStyle = 'rgba(90,255,235,.16)'; g.lineWidth = 1;
    for (var row = -1; row * r * 1.5 < S + r; row++) for (var col = -1; col * r * 1.732 < S + r; col++) {
      var cx = col * r * 1.732 + (row & 1 ? r * .866 : 0), cy = row * r * 1.5; g.beginPath();
      for (var q = 0; q < 6; q++) { var an = Math.PI / 3 * q + Math.PI / 6; g[q ? 'lineTo' : 'moveTo'](cx + Math.cos(an) * r, cy + Math.sin(an) * r); }
      g.closePath(); g.stroke();
    }
    glows(g, S, S, 120, rnd, 44, .5);
    for (var n = 1; n <= 7; n++) { g.beginPath(); g.arc(S / 2, S / 2, n * 62, 0, TAU); g.strokeStyle = 'hsla(' + HUES[n % 5] + ',100%,65%,' + (.55 - n * .06) + ')'; g.lineWidth = 2; g.shadowColor = g.strokeStyle; g.shadowBlur = 14; g.stroke(); }
    g.shadowBlur = 0; veins(g, S, S, 40, rnd, .5, 70);
    return tex(c);
  }
  function ceilTexture() {                               // deep canopy: jellyfish lamps, ribs, hanging glow
    var S = 1024, c = cv(S, S), g = c.getContext('2d'), rnd = mkrnd(19);
    g.fillStyle = '#04030f'; g.fillRect(0, 0, S, S);
    veins(g, S, S, 60, rnd, .45, 80); glows(g, S, S, 160, rnd, 34, .8);
    for (var k = 0; k < 7; k++) {
      var an = k / 7 * TAU, rr = k ? 300 : 0, x = S / 2 + Math.cos(an) * rr, y = S / 2 + Math.sin(an) * rr, h = HUES[k % 5];
      var gr = g.createRadialGradient(x, y, 4, x, y, k ? 120 : 190); gr.addColorStop(0, 'hsla(' + h + ',100%,88%,.95)'); gr.addColorStop(.3, 'hsla(' + h + ',100%,62%,.55)'); gr.addColorStop(1, 'hsla(' + h + ',100%,50%,0)');
      g.fillStyle = gr; g.fillRect(x - 200, y - 200, 400, 400);
    }
    g.strokeStyle = 'hsla(190,100%,75%,.4)'; g.lineWidth = 2; g.shadowColor = '#5ff'; g.shadowBlur = 10;
    for (var i = 0; i < 26; i++) { var a2 = i / 26 * TAU; g.beginPath(); g.moveTo(S / 2, S / 2); g.lineTo(S / 2 + Math.cos(a2) * 520, S / 2 + Math.sin(a2) * 520); g.stroke(); }
    g.shadowBlur = 0;
    return tex(c);
  }
  function haloTexture() {
    var c = cv(256, 256), g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 4, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return tex(c);
  }

  /* ---------------- the rotunda ---------------- */
  function basic(opts) { return new THREE.MeshBasicMaterial(opts); }
  var wallMat = basic({ map: wallTexture(), side: THREE.BackSide }), floorMat = basic({ map: floorTexture() }), ceilMat = basic({ map: ceilTexture() });
  var wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, HH, 160, 1, true), wallMat); wall.position.y = HH / 2; scene.add(wall);
  var floor = new THREE.Mesh(new THREE.CircleGeometry(R + 4, 128), floorMat); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  var ceil = new THREE.Mesh(new THREE.CircleGeometry(R + 4, 128), ceilMat); ceil.rotation.x = Math.PI / 2; ceil.position.y = HH; scene.add(ceil);

  /* ---------------- paintings ---------------- */
  var frameMats = [], holes = [], arts = [];
  var holeMat = new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, transparent: true, blending: THREE.NoBlending, side: THREE.DoubleSide, fog: false });

  WORKS.forEach(function (w, i) {
    var a = phi(i), ry = -a, sx = Math.sin(a), cz = -Math.cos(a);
    w.i = i; w.phi = a;
    var fm = basic({ color: 0x7df9ff }); frameMats.push(fm);
    var g = new THREE.Group(); g.position.set(sx * (R - 40), PY, cz * (R - 40)); g.rotation.y = ry;
    var T = 12, D = 14;
    [[PW + 2 * T, T, 0, PH / 2 + T / 2], [PW + 2 * T, T, 0, -PH / 2 - T / 2], [T, PH, PW / 2 + T / 2, 0], [T, PH, -PW / 2 - T / 2, 0]].forEach(function (p) {
      var b = new THREE.Mesh(new THREE.BoxGeometry(p[0], p[1], D), fm); b.position.set(p[2], p[3], 0); g.add(b);
    });
    var back2 = new THREE.Mesh(new THREE.PlaneGeometry(PW + 2 * T, PH + 2 * T), basic({ color: 0x02000a })); back2.position.z = -D / 2 + 1; g.add(back2);
    scene.add(g); w.frame = g;

    var hole = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), holeMat);
    hole.position.set(sx * (R - 36), PY, cz * (R - 36)); hole.rotation.y = ry; hole.userData.i = i; scene.add(hole); holes.push(hole);

    var el = document.createElement('div'); el.className = 'art';
    el.style.width = IW + 'px'; el.style.height = IH + 'px';
    if (w.img) { var im = document.createElement('img'); im.className = 'poster'; im.alt = ''; im.src = w.img; im.decoding = 'async'; el.appendChild(im); }
    else { var pf = document.createElement('div'); pf.className = 'pf'; el.appendChild(pf); }
    var obj = new THREE.CSS3DObject(el);
    obj.position.copy(hole.position); obj.rotation.y = ry; obj.scale.setScalar(PW / IW);
    cssScene.add(obj);
    arts.push({ w: w, el: el, obj: obj, hole: hole, frame: g, iframe: null, fill: 0, fillT: 0, sx: 1, sy: 1, dist: 0 });
  });

  /* ---------------- the o87 logo: extruded from stacked alpha slices; you push straight through it ---------------- */
  var lettersGroup = new THREE.Group(), halo = null; scene.add(lettersGroup);
  new THREE.TextureLoader().load('assets/o87-neon.webp', function (t) {
    var asp = t.image.width / t.image.height, w = innerWidth / innerHeight < .8 ? 440 : 900, h = w / asp, L = 16, depth = 150;
    var geo = new THREE.PlaneGeometry(w, h), grp = new THREE.Group();
    for (var k = 0; k < L; k++) {
      var col = k === 0 ? 0xffffff : new THREE.Color(0x9a6cff).lerp(new THREE.Color(0x08142e), (k - 1) / (L - 2));
      var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, alphaTest: .35, side: THREE.DoubleSide, color: col, fog: false }));
      m.position.z = -k * depth / L; grp.add(m);
    }
    grp.position.set(0, 235, LOGO_Z); lettersGroup.add(grp);
    halo = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, h * 2.6), new THREE.MeshBasicMaterial({ map: haloTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide, opacity: .75 }));
    halo.position.set(0, 235, LOGO_Z - depth - 12); lettersGroup.add(halo);
  });

  /* floating glow spores + big drifting wood-sprite orbs */
  var spores = [], orbs = [], rr0 = mkrnd(99);
  [[0x5ffcff, 6, 360], [0xff5fe0, 5, 320], [0xa6ff5f, 4, 280]].forEach(function (c) {
    var pos = new Float32Array(c[2] * 3);
    for (var d = 0; d < c[2]; d++) {
      var an = Math.random() * TAU, rad = Math.sqrt(Math.random()) * (R - 60);
      pos[d * 3] = Math.cos(an) * rad; pos[d * 3 + 1] = 20 + Math.random() * (HH - 40); pos[d * 3 + 2] = Math.sin(an) * rad;
    }
    var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: c[0], size: c[1], transparent: true, opacity: .9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    scene.add(pts); spores.push(pts);
  });
  var haloTex = haloTexture();
  for (var oi = 0; oi < 18; oi++) {
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .55, fog: false }));
    var oa = rr0() * TAU, orad = 300 + rr0() * (R - 500);
    sp.position.set(Math.cos(oa) * orad, 60 + rr0() * (HH - 120), Math.sin(oa) * orad); sp.scale.setScalar(90 + rr0() * 200);
    sp.userData = { y0: sp.position.y, ph: rr0() * 6.28, h: oi * .055 }; scene.add(sp); orbs.push(sp);
  }

  /* ---------------- state ---------------- */
  var state = 'intro';                   // intro | enter | walk | zoom | inside | leave
  var started = false, yaw = 0, yawT = 0, cur = null, saved = null;
  var mouse = { x: 0, y: 0, px: 0, py: 0, in: false };
  var hover = -1, dragging = false;
  var capEl = $('cap'), capTitle = $('cap-title'), stepsEl = $('steps'), hintEl = $('hint'), cueEl = $('cue'), xbtn = $('bar-leave'), openLink = $('bar-open'), downBtn = $('down');

  function curIdx() { return mod(Math.round(-yaw / STEP), N); }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  /* tween between two camera poses */
  var tw = null;
  function tweenTo(pos, quat, ms, done) {
    tw = { p0: camera.position.clone(), q0: camera.quaternion.clone(), p1: pos, q1: quat, t0: performance.now(), ms: reduced ? Math.min(ms, 500) : ms, done: done };
  }
  function stepTween(now) {
    if (!tw) return;
    var t = Math.min(1, (now - tw.t0) / tw.ms), e = ease(t);
    camera.position.lerpVectors(tw.p0, tw.p1, e);
    camera.quaternion.copy(tw.q0).slerp(tw.q1, e);
    if (t >= 1) { var f = tw.done; tw = null; if (f) f(); }
  }
  function showUI(v) {
    capEl.hidden = !v; stepsEl.hidden = !v; downBtn.hidden = !v;
    document.body.classList.toggle('ui-off', !v);
  }
  function quatY(a) { return new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0, 'YXZ')); }

  /* ---------------- live iframe manager ---------------- */
  function mountIframe(a) {
    if (a.iframe || a.w.off || a.w.embed === false) return;
    var f = document.createElement('iframe');
    f.title = a.w.title + ' (live)'; f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-pointer-lock');
    f.setAttribute('allow', 'fullscreen; autoplay; xr-spatial-tracking'); f.referrerPolicy = 'no-referrer'; f.setAttribute('scrolling', 'yes');
    f.addEventListener('load', function () { f.classList.add('on'); });
    f.src = a.w.url; a.el.appendChild(f); a.iframe = f;
  }
  function unmountIframe(a) { if (a.iframe) { a.iframe.remove(); a.iframe = null; } }
  var lastMgr = 0;
  function manage(now) {
    if (now - lastMgr < 250) return; lastMgr = now;
    var c = curIdx();
    arts.forEach(function (a, i) { var d = Math.abs(i - c); d = Math.min(d, N - d); a.dist = d; a.obj.visible = d <= 4 || a === cur; });
    if (!started) return;
    var near = arts.filter(function (a) { return a.dist <= LOAD_N || a === cur; }).sort(function (p, q) { return (p === cur ? -1 : p.dist) - (q === cur ? -1 : q.dist); }).slice(0, MAX_LIVE);
    arts.forEach(function (a) { if (near.indexOf(a) < 0) unmountIframe(a); });
    near.forEach(mountIframe);
  }

  /* fit the painting to the viewport (leave room for the top bar) */
  function fitFor() {
    var W = stage.clientWidth, H = stage.clientHeight;
    var barPx = W < 700 ? 92 : 74;
    var p = Math.min(W / PW, (H - barPx) / PH);
    var d = Math.min(1000, (H / 2) / (p * Math.tan(FOV * Math.PI / 360)));
    p = (H / 2) / (d * Math.tan(FOV * Math.PI / 360));
    return { d: d, p: p, shift: (barPx / 2) / p, bar: barPx, W: W, H: H };
  }
  function poseFor(a) {
    var f = fitFor(), ph = a.w.phi, rad = R - 36 - f.d;
    return { pos: new THREE.Vector3(Math.sin(ph) * rad, PY + f.shift, -Math.cos(ph) * rad), quat: quatY(-ph), fit: f };
  }
  // Settle: the iframe's CSS size becomes the real on-screen viewport area (below the top bar), so the site
  // gets a true responsive layout; the wall "hole" then grows from painting to full screen.
  function settle(a) {
    var f = fitFor(), h = f.H - f.bar;
    a.el.style.width = f.W + 'px'; a.el.style.height = h + 'px';
    a.obj.scale.setScalar(1 / f.p);
    a.sx = f.W / (f.p * PW); a.sy = h / (f.p * PH); a.fillT = 1;
    a.frame.visible = false;
  }
  function unsettle(a) {
    a.el.style.width = IW + 'px'; a.el.style.height = IH + 'px'; a.obj.scale.setScalar(PW / IW);
    a.hole.scale.set(1, 1, 1); a.fill = 0; a.fillT = 0; a.frame.visible = true;
  }

  function openWork(i) {
    if (state !== 'walk') return;
    var w = WORKS[i];
    if (w.embed === false && !w.off) {                    // can't be framed (e.g. Truegle): launch it straight away on the first click
      var win = window.open(w.url, '_blank');
      if (win) { try { win.opener = null; } catch (_) {} return; }
    }
    var a = arts[i]; cur = a; state = 'zoom'; xbtn.hidden = false;
    saved = { yaw: yaw };
    setHover(-1); showUI(false);
    manage(0); mountIframe(a);
    var pose = poseFor(a);
    tweenTo(pose.pos, pose.quat, 2800, function () {
      state = 'inside'; settle(a);
      a.el.classList.add('active'); stage.classList.add('inside'); document.body.classList.add('inside-mode');
      openLink.href = a.w.url; openLink.hidden = false;
      xbtn.focus({ preventScroll: true });
    });
  }
  function backToHall(ms) {
    tweenTo(new THREE.Vector3(0, EYE, 0), quatY(saved.yaw), ms, function () {
      yaw = yawT = saved.yaw; cur = null; state = 'walk'; showUI(true); updateCaption(true);
    });
  }
  function leave() {
    if (!cur) return;
    var a = cur;
    if (state === 'zoom') { state = 'leave'; xbtn.hidden = true; backToHall(1500); return; }   // changed your mind mid-zoom
    if (state !== 'inside') return;
    state = 'leave';
    openLink.hidden = true; xbtn.hidden = true;
    a.el.classList.remove('active'); stage.classList.remove('inside'); document.body.classList.remove('inside-mode');
    a.fillT = 0;                                   // shrink the window back to a painting, then walk away
    var touched = a.iframe && document.activeElement === a.iframe;
    setTimeout(function () {
      if (touched && a.iframe) { a.iframe.classList.remove('on'); a.iframe.src = a.w.url; }   // back to its landing page
      unsettle(a); backToHall(2000);
    }, reduced ? 50 : 520);
  }

  /* ---------------- walking round ---------------- */
  function radPerPx() { return 2 * Math.atan(Math.tan(FOV * Math.PI / 360) * camera.aspect) / Math.max(1, stage.clientWidth); }
  function snap(a) { return -Math.round(-a / STEP) * STEP; }
  function step(d) {
    if (state !== 'walk') return;
    hintEl.classList.add('gone'); yawT = snap(yawT) - d * STEP;
  }
  var lastCap = -1;
  function updateCaption(force) {
    var i = curIdx(); if (!force && i === lastCap) return; lastCap = i;
    capTitle.textContent = WORKS[i].title;
  }
  function engage() {
    if (started) return; started = true; cueEl.classList.add('gone');
    if (state === 'intro') {                         // push straight through the logo to the middle of the rotunda
      state = 'enter';
      tweenTo(new THREE.Vector3(0, EYE, 0), quatY(0), 2800, function () {
        state = 'walk'; yaw = yawT = 0; lettersGroup.visible = false; showUI(true); updateCaption(true); hintEl.hidden = false;
      });
    }
  }

  /* ---------------- input ---------------- */
  var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(cx, cy) {
    var r = glCanvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    var h = ray.intersectObjects(holes, false);
    return h.length ? h[0].object.userData.i : -1;
  }
  function setHover(i) {
    if (i !== hover) { hover = i; document.body.classList.toggle('cur-hover', i >= 0); }
  }
  stage.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    var r = stage.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1; mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    mouse.px = e.clientX; mouse.py = e.clientY; mouse.in = true;
    document.body.classList.add('cur-on');
    if (state === 'walk' && !dragging) setHover(pick(e.clientX, e.clientY));
  });
  stage.addEventListener('pointerleave', function () { mouse.in = false; document.body.classList.remove('cur-on'); setHover(-1); });

  var drag = null;
  glCanvas.addEventListener('pointerdown', function (e) {
    engage(); if (state !== 'walk') return;
    yawT = yaw;
    drag = { x: e.clientX, lx: e.clientX, lt: performance.now(), y0: yaw, moved: false, vx: 0, id: e.pointerId, hit: pick(e.clientX, e.clientY) };
    try { glCanvas.setPointerCapture(e.pointerId); } catch (_) {}
  });
  glCanvas.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.abs(e.clientX - drag.x) > 8) { drag.moved = true; dragging = true; hintEl.classList.add('gone'); }
    if (drag.moved) {
      var now = performance.now(), dt = Math.max(1, now - drag.lt);
      drag.vx = drag.vx * .7 + ((e.clientX - drag.lx) / dt) * .3; drag.lx = e.clientX; drag.lt = now;
      yawT = drag.y0 + (e.clientX - drag.x) * radPerPx();       // finger right = look left, like pulling the wall along
    }
  });
  function endDrag(e, cancelled) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    var d = drag; drag = null; dragging = false;
    if (!d.moved) { if (!cancelled && state === 'walk') { var i = d.hit >= 0 ? d.hit : pick(e.clientX, e.clientY); if (i >= 0) openWork(i); } return; }
    yawT = snap(yawT + d.vx * radPerPx() * 220);                // a flick carries on, then settles on a painting
  }
  glCanvas.addEventListener('pointerup', function (e) { endDrag(e, false); });
  glCanvas.addEventListener('pointercancel', function () { endDrag(null, true); });

  var lastWheel = 0;
  stage.addEventListener('wheel', function (e) {
    engage();
    if (state !== 'walk') { if (state !== 'inside') e.preventDefault(); return; }
    if (window.scrollY > 4) return;                                // page is scrolled: let it scroll
    e.preventDefault();
    var now = performance.now(), d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (now - lastWheel < 380 || Math.abs(d) < 4) return; lastWheel = now; step(d > 0 ? 1 : -1);
  }, { passive: false });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (state === 'inside' || state === 'zoom') leave(); return; }
    if (/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
    var k = e.key;
    if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'd' || k === 'D' || k === 's' || k === 'S') { engage(); step(1); e.preventDefault(); }
    else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'a' || k === 'A' || k === 'w' || k === 'W') { engage(); step(-1); e.preventDefault(); }
    else if ((k === 'Enter' || k === ' ') && state === 'walk' && document.activeElement === document.body) { openWork(curIdx()); e.preventDefault(); }
  });
  $('prev').addEventListener('click', function () { step(-1); });
  $('next').addEventListener('click', function () { step(1); });
  $('cap-go').addEventListener('click', function () { openWork(curIdx()); });
  xbtn.addEventListener('click', leave);
  downBtn.addEventListener('click', function () { var f = $('o87-footer-anchor'); if (f) f.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); });
  stage.addEventListener('touchstart', engage, { passive: true });

  hintEl.innerHTML = coarse ? '<span>swipe to walk round</span><span>tap a painting to look closer</span>' : '<span>drag or use the arrow keys to walk round</span><span>click a painting to look closer</span>';
  hintEl.hidden = true;

  /* cursor */
  var cd = $('cursor'), cr = $('cursor-ring'), rx = 0, ry2 = 0;

  /* ---------------- resize + loop ---------------- */
  function resize() {
    var w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false); cssRenderer.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (state === 'inside' && cur) { settle(cur); cur.fill = 1; cur.hole.scale.set(cur.sx, cur.sy, 1); var p = poseFor(cur); camera.position.copy(p.pos); }
  }
  window.addEventListener('resize', resize); resize();

  var visible = true;
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(stage);

  camera.position.set(0, EYE, START_Z);
  var last = performance.now(), lastHover = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!visible || document.hidden) return;

    if (state === 'intro') {
      camera.position.set(0, EYE, START_Z); camera.rotation.set(0, Math.sin(now / 4000) * .03, 0);
    } else if (state === 'walk') {
      yaw += (yawT - yaw) * (1 - Math.exp(-dt * (dragging ? 22 : 6)));
      var par = mouse.in && !coarse && !dragging ? -mouse.x * .06 : 0;
      camera.position.set(0, EYE, 0); camera.rotation.set(Math.sin(now / 5000) * .01, yaw + par, 0);
      updateCaption(false);
    } else stepTween(now);

    if (cur && (cur.fill !== cur.fillT)) { cur.fill += (cur.fillT - cur.fill) * (1 - Math.exp(-dt * 7)); if (Math.abs(cur.fillT - cur.fill) < .003) cur.fill = cur.fillT; cur.hole.scale.set(1 + (cur.sx - 1) * cur.fill, 1 + (cur.sy - 1) * cur.fill, 1); }

    var hue = (now / 1000 * .025) % 1;                 // the whole rainforest slowly shifts through the spectrum
    wallMat.color.setHSL(hue, .7, .66); floorMat.color.setHSL((hue + .33) % 1, .65, .72); ceilMat.color.setHSL((hue + .66) % 1, .7, .7);
    for (var fi = 0; fi < frameMats.length; fi++) frameMats[fi].color.setHSL((hue * 2 + fi * .083) % 1, 1, hover === fi ? .88 : .6);
    for (var si = 0; si < spores.length; si++) { spores[si].position.y = Math.sin(now / (5200 + si * 1300)) * 16; spores[si].rotation.y = now / (60000 + si * 9000); }
    for (var oi2 = 0; oi2 < orbs.length; oi2++) { var o = orbs[oi2]; o.position.y = o.userData.y0 + Math.sin(now / 2600 + o.userData.ph) * 30; o.material.color.setHSL((hue * 3 + o.userData.h) % 1, 1, .6); o.material.opacity = .4 + Math.sin(now / 1700 + o.userData.ph) * .15; }
    if (halo) { halo.material.color.setHSL((hue * 3) % 1, 1, .6); halo.scale.setScalar(1 + Math.sin(now / 900) * .05); }

    cd.style.transform = 'translate(' + mouse.px + 'px,' + mouse.py + 'px) translate(-50%,-50%)';
    rx += (mouse.px - rx) * .18; ry2 += (mouse.py - ry2) * .18;
    cr.style.transform = 'translate(' + rx + 'px,' + ry2 + 'px) translate(-50%,-50%)';

    if (state === 'walk' && mouse.in && !coarse && !dragging && now - lastHover > 90) { lastHover = now; setHover(pick(mouse.px, mouse.py)); }
    manage(now);
    renderer.render(scene, camera);
    cssRenderer.render(cssScene, camera);
  }
  requestAnimationFrame(frame);

  window.__museum = {
    screen: function (i) { var v = holes[i].position.clone().project(camera), r = glCanvas.getBoundingClientRect(); return [(v.x + 1) / 2 * r.width + r.left, (1 - v.y) / 2 * r.height + r.top]; },
    pick: pick, cam: function () { return [camera.position.toArray(), camera.rotation.toArray()]; }, WORKS: WORKS, open: openWork, leave: leave,
    state: function () { return state; }, step: step, engage: engage, idx: curIdx, setYaw: function (a) { yaw = yawT = a; }
  };
})();
