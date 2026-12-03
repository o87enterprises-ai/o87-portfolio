/* o87 gallery — a walk-through 3D museum. Every site hangs on the wall as a live iframe.
   Technique: CSS3DRenderer (iframes) sits UNDER a transparent WebGL canvas; each painting has a
   "hole" plane (NoBlending, alpha 0) so the room occludes the iframes correctly. 1 world unit = 1 CSS px. */
(function () {
  'use strict';

  /* ---------------- works ---------------- */
  // embed:false  -> site refuses framing (X-Frame-Options), show poster + "open" instead
  // off:true     -> preview URL currently returns 404
  var WORKS = [
    { n: '001', tag: 'Surf Engine',      title: 'Truegle',        url: 'https://truegle.info',                                  img: 'previews/truegle.jpg',      st: 'live', embed: false, note: 'Truegle blocks being framed (X-Frame-Options: SAMEORIGIN), so it hangs as a poster.' },
    { n: '002', tag: 'AI Security',      title: 'MonkeyITM-VM',   url: 'https://monkeyitm-vm.o87enterprises.workers.dev',       img: 'previews/monkeyitm.jpg',    st: 'live', code: 'https://github.com/o87enterprises-ai/MonkeyITM-VM' },
    { n: '004', tag: 'Circuits',         title: 'OpenCircuitry',  url: 'https://virtual-electronics-lab.pages.dev',             img: 'previews/opencircuitry.jpg',st: 'live' },
    { n: '007', tag: 'Agent Economy',    title: 'MetClawPolis',   url: 'https://metclawpolis.pages.dev',                        img: 'previews/metclawpolis.jpg', st: 'dev',  code: 'https://github.com/o87enterprises-ai/MetClawPolis' },
    { n: '008', tag: '3D Build',         title: "Bricc'd",        url: 'https://briccd.o87enterprises.workers.dev',             img: 'previews/briccd.jpg',       st: 'live' },
    { n: '009', tag: 'Astrology',        title: 'Astrology API',  url: 'apps/astrology/index.html',                             img: '',                          st: 'dev' },
    { n: '011', tag: 'Survival Gear',    title: 'Chelle Shock',   url: 'https://chelleshock-preview.o87enterprises.workers.dev',img: 'previews/chelleshock.jpg',  st: 'dev' },
    { n: '015', tag: 'Standup Comedy', title: 'Bo Wimbley',     url: 'https://bo-wimbley.pages.dev',      img: 'previews/bowimbley.jpg', st: 'live' },
    { n: '016', tag: 'Real Estate',    title: 'AddieBear Realty',url: 'https://addiebearrealty.pages.dev', img: 'previews/addiebear.jpg', st: 'live' },
    { n: '017', tag: 'Home Services',  title: 'NW Siding',       url: 'https://nw-siding-demo.pages.dev',  img: 'previews/nwsiding.jpg',  st: 'live' },
    { n: '018', tag: 'Barbershop',     title: 'Golden State Barbershop', url: 'demos/golden-state/', img: 'previews/goldenstate.jpg', st: 'dev', demo: true, code: 'https://github.com/o87enterprises-ai/golden-state-barbershop' },
    { n: '019', tag: 'AI Security',    title: 'GenieITB-VM',     url: 'apps/genieitb-vm/index.html', img: 'previews/genieitb.jpg', st: 'dev', code: 'https://github.com/o87enterprises-ai/GenieITB-VM' },
    { n: '014', tag: 'Campaign',         title: 'LeAna Powell',   url: 'https://leanaforoaklandschools.com/',                   img: 'previews/leana.jpg',        st: 'live' }
  ];

  /* ---------------- hall geometry (units = px) ---------------- */
  var PAIR = 800, FIRST = -300;             // spacing + z of first pair
  var HW = 520, HH = 700, Z0 = 1500, Z1 = FIRST - (Math.ceil(WORKS.length / 2) - 1) * PAIR - 900, LEN = Z0 - Z1, ZC = (Z0 + Z1) / 2;
  var PW = 512, PH = 288, PY = 290;         // painting size / centre height
  var IW = 1280, IH = 720;                  // iframe layout size on the wall (scaled to PW x PH)
  var EYE = 170, FOV = 60;
  var MINZ = Z1 + 420, MAXZ = 1400;
  var PAIRS = Math.ceil(WORKS.length / 2);
  var LOAD_R = 1500, MAX_LIVE = 4;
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

  /* ---------------- textures ---------------- */
  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tex(c) { var t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }
  function workZ(i) { return FIRST - Math.floor(i / 2) * PAIR; }
  function workSide(i) { return i % 2 === 0 ? -1 : 1; }  // -1 left wall, +1 right wall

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
  function wallTexture(side) {
    var W = 4096, H = 384, c = cv(W, H), g = c.getContext('2d'), rnd = mkrnd(side < 0 ? 23 : 41);
    var base = g.createLinearGradient(0, 0, 0, H); base.addColorStop(0, '#1a0a45'); base.addColorStop(.6, '#0a0426'); base.addColorStop(1, '#03010c');
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    veins(g, W, H, 150, rnd, .6, 46); glows(g, W, H, 240, rnd, 26, .9);
    WORKS.forEach(function (_, i) {                       // calm dark pool behind each painting so its frame glows
      if (workSide(i) !== side) return;
      var z = workZ(i), u = side < 0 ? (Z0 - z) / LEN : (z - Z1) / LEN, cx = u * W, cy = H * (1 - PY / HH);
      g.save(); g.translate(cx, cy); g.scale(1, .62);
      var r = g.createRadialGradient(0, 0, 10, 0, 0, 230); r.addColorStop(0, 'rgba(2,0,10,.8)'); r.addColorStop(1, 'rgba(2,0,10,0)');
      g.fillStyle = r; g.fillRect(-240, -240, 480, 480); g.restore();
    });
    var bb = H * 90 / HH, dado = g.createLinearGradient(0, H - bb, 0, H); dado.addColorStop(0, 'rgba(4,2,16,.2)'); dado.addColorStop(1, 'rgba(2,0,8,.95)');
    g.fillStyle = dado; g.fillRect(0, H - bb, W, bb);
    g.shadowColor = '#5ff'; g.shadowBlur = 16; g.fillStyle = 'rgba(120,255,240,.85)'; g.fillRect(0, H - bb - 2, W, 3); g.shadowBlur = 0;
    return tex(c);
  }
  function floorTexture() {                       // dark glossy floor with a living hex mesh and glowing aisle
    var W = 512, H = 2048, c = cv(W, H), g = c.getContext('2d'), rnd = mkrnd(7);
    g.fillStyle = '#070319'; g.fillRect(0, 0, W, H);
    var r = 24;
    g.strokeStyle = 'rgba(90,255,235,.17)'; g.lineWidth = 1;
    for (var row = -1; row * r * 1.5 < H + r; row++) for (var col = -1; col * r * 1.732 < W + r; col++) {
      var cx = col * r * 1.732 + (row & 1 ? r * .866 : 0), cy = row * r * 1.5; g.beginPath();
      for (var q = 0; q < 6; q++) { var an = Math.PI / 3 * q + Math.PI / 6; g[q ? 'lineTo' : 'moveTo'](cx + Math.cos(an) * r, cy + Math.sin(an) * r); }
      g.closePath(); g.stroke();
    }
    glows(g, W, H, 90, rnd, 40, .55);
    for (var k = 0; k < PAIRS; k++) {            // ripple pools at each pair of paintings
      var yy = (FIRST - k * PAIR - Z1) / LEN * H;
      for (var n = 1; n <= 4; n++) { g.beginPath(); g.ellipse(W / 2, yy, 40 * n, 110 * n * .9, 0, 0, Math.PI * 2); g.strokeStyle = 'hsla(' + HUES[(k + n) % 5] + ',100%,65%,' + (.5 - n * .09) + ')'; g.lineWidth = 2; g.shadowColor = g.strokeStyle; g.shadowBlur = 12; g.stroke(); }
    }
    g.shadowBlur = 0;
    var ax = g.createLinearGradient(0, 0, W, 0); ax.addColorStop(0, 'rgba(255,80,220,.5)'); ax.addColorStop(.06, 'rgba(255,80,220,0)'); ax.addColorStop(.44, 'rgba(120,255,240,0)'); ax.addColorStop(.5, 'rgba(120,255,240,.38)'); ax.addColorStop(.56, 'rgba(120,255,240,0)'); ax.addColorStop(.94, 'rgba(255,80,220,0)'); ax.addColorStop(1, 'rgba(255,80,220,.5)');
    g.fillStyle = ax; g.fillRect(0, 0, W, H);
    veins(g, W, H, 26, rnd, .5, 60);
    return tex(c);
  }
  function ceilTexture() {                        // deep-sea canopy: glowing jellyfish lamps over each pair
    var W = 512, H = 2048, c = cv(W, H), g = c.getContext('2d'), rnd = mkrnd(19);
    g.fillStyle = '#05020f'; g.fillRect(0, 0, W, H);
    veins(g, W, H, 34, rnd, .45, 70); glows(g, W, H, 120, rnd, 30, .8);
    for (var k = 0; k < PAIRS; k++) {
      var yc = (FIRST - k * PAIR - Z1) / LEN * H, h = HUES[k % 5];
      g.save(); g.translate(W / 2, yc); g.scale(.9, 2.2);
      var gr = g.createRadialGradient(0, 0, 6, 0, 0, 170); gr.addColorStop(0, 'hsla(' + h + ',100%,88%,.95)'); gr.addColorStop(.3, 'hsla(' + h + ',100%,62%,.55)'); gr.addColorStop(1, 'hsla(' + h + ',100%,50%,0)');
      g.fillStyle = gr; g.fillRect(-180, -180, 360, 360); g.restore();
      g.strokeStyle = 'hsla(' + h + ',100%,75%,.5)'; g.lineWidth = 2; g.shadowColor = 'hsl(' + h + ',100%,60%)'; g.shadowBlur = 10;
      for (var i = 0; i < 14; i++) { var an = i / 14 * Math.PI * 2; g.beginPath(); g.moveTo(W / 2, yc); g.lineTo(W / 2 + Math.cos(an) * 150, yc + Math.sin(an) * 300); g.stroke(); }
      g.shadowBlur = 0;
    }
    return tex(c);
  }
  function beamTexture() {
    var c = cv(64, 256), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
    var side = g.createLinearGradient(0, 0, 64, 0); side.addColorStop(0, 'rgba(0,0,0,1)'); side.addColorStop(.5, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = side; g.fillRect(0, 0, 64, 256);
    return tex(c);
  }
  function haloTexture() {
    var c = cv(256, 256), g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 4, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return tex(c);
  }

  /* ---------------- room ---------------- */
  function basic(opts) { return new THREE.MeshBasicMaterial(opts); }
  scene.fog = new THREE.Fog(0x0b0420, 1500, 6200);
  var floorMat = basic({ map: floorTexture() }), ceilMat = basic({ map: ceilTexture() }), wallMats = [wallTexture(-1), wallTexture(1)].map(function (t) { return basic({ map: t }); });
  var floor = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, LEN), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, ZC); scene.add(floor);
  var ceil = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, LEN), ceilMat);
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, HH, ZC); scene.add(ceil);
  [-1, 1].forEach(function (s) {
    var w = new THREE.Mesh(new THREE.PlaneGeometry(LEN, HH), wallMats[s < 0 ? 0 : 1]);
    w.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2; w.position.set(s * HW, HH / 2, ZC); scene.add(w);
  });
  var back = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, HH), basic({ color: 0x0b0420 })); back.position.set(0, HH / 2, Z1); scene.add(back);
  var front = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, HH), basic({ color: 0x0b0420 })); front.rotation.y = Math.PI; front.position.set(0, HH / 2, Z0); scene.add(front);
  var niche = new THREE.Mesh(new THREE.PlaneGeometry(600, 330), basic({ color: 0x02000a })); niche.position.set(0, 370, Z1 + 2); scene.add(niche);
  var nicheFrame = new THREE.Mesh(new THREE.PlaneGeometry(624, 354), basic({ color: 0x7df9ff })); nicheFrame.position.set(0, 370, Z1 + 1); scene.add(nicheFrame);
  new THREE.TextureLoader().load('assets/o87-neon.webp', function (t) {
    var asp = t.image.width / t.image.height, w = 520;
    var m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / asp), basic({ map: t, transparent: true, fog: false }));
    m.position.set(0, 370, Z1 + 4); scene.add(m);
  });
  var beams = [], beamMats = [], beamTex = beamTexture();
  for (var k = 0; k < PAIRS; k++) {               // soft shafts of noon light from every skylight
    var bm = new THREE.Mesh(new THREE.PlaneGeometry(380, HH - 40), new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, opacity: .2, depthWrite: false, fog: false,
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide }));
    bm.position.set(0, HH / 2, FIRST - k * PAIR); bm.rotation.y = Math.PI / 2; scene.add(bm); beams.push(bm); beamMats.push(bm.material);
    var bm2 = bm.clone(); bm2.rotation.y = 0; bm2.scale.set(1.1, 1, 1); scene.add(bm2); beams.push(bm2);
  }

  /* ---------------- paintings ---------------- */
  var frameMats = [], holes = [], arts = [];
  var holeMat = new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, transparent: true, blending: THREE.NoBlending, side: THREE.DoubleSide, fog: false });

  WORKS.forEach(function (w, i) {
    var s = workSide(i), z = workZ(i), ry = s < 0 ? Math.PI / 2 : -Math.PI / 2;
    w.i = i; w.z = z; w.side = s;
    var fm = basic({ color: 0x7df9ff }); frameMats.push(fm);
    var g = new THREE.Group(); g.position.set(s * (HW - 7), PY, z); g.rotation.y = ry;
    var T = 16, D = 14;
    [[PW + 2 * T, T, 0, PH / 2 + T / 2], [PW + 2 * T, T, 0, -PH / 2 - T / 2], [T, PH, PW / 2 + T / 2, 0], [T, PH, -PW / 2 - T / 2, 0]].forEach(function (p) {
      var b = new THREE.Mesh(new THREE.BoxGeometry(p[0], p[1], D), fm); b.position.set(p[2], p[3], 0); g.add(b);
    });
    var back2 = new THREE.Mesh(new THREE.PlaneGeometry(PW + 2 * T, PH + 2 * T), basic({ color: 0x02000a })); back2.position.z = -D / 2 + 1; g.add(back2);
    scene.add(g);
    w.frame = g;

    var hole = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), holeMat);
    hole.position.set(s * (HW - 3), PY, z); hole.rotation.y = ry; hole.userData.i = i; scene.add(hole); holes.push(hole);

    var el = document.createElement('div'); el.className = 'art';
    el.style.width = IW + 'px'; el.style.height = IH + 'px';
    if (w.img) { var im = document.createElement('img'); im.className = 'poster'; im.alt = ''; im.src = w.img; im.decoding = 'async'; el.appendChild(im); }
    else { var pf = document.createElement('div'); pf.className = 'pf'; el.appendChild(pf); }
    var obj = new THREE.CSS3DObject(el);
    obj.position.copy(hole.position); obj.rotation.y = ry; obj.scale.setScalar(PW / IW);
    cssScene.add(obj);
    arts.push({ w: w, el: el, obj: obj, hole: hole, frame: g, iframe: null, fill: 0, fillT: 0, sx: 1, sy: 1 });
  });

  /* ---------------- the o87 logo: extruded from stacked alpha slices; the camera passes straight through it ---------------- */
  var lettersGroup = new THREE.Group(), halo = null; scene.add(lettersGroup);
  new THREE.TextureLoader().load('assets/o87-neon.webp', function (t) {
    var asp = t.image.width / t.image.height, w = innerWidth / innerHeight < .8 ? 440 : 960, h = w / asp, N = 16, depth = 150;
    var geo = new THREE.PlaneGeometry(w, h), grp = new THREE.Group();
    for (var k = 0; k < N; k++) {
      var col = k === 0 ? 0xffffff : new THREE.Color(0x9a6cff).lerp(new THREE.Color(0x08142e), (k - 1) / (N - 2));
      var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, alphaTest: .35, side: THREE.DoubleSide, color: col, fog: false }));
      m.position.z = -k * depth / N; grp.add(m);
    }
    grp.position.set(0, 235, 250); lettersGroup.add(grp);
    halo = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, h * 2.6), new THREE.MeshBasicMaterial({ map: haloTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide, opacity: .75 }));
    halo.position.set(0, 235, 250 - depth - 12); lettersGroup.add(halo);
  });

  /* floating glow spores */
  var spores = [];
  [[0x5ffcff, 6, 330], [0xff5fe0, 5, 300], [0xa6ff5f, 4, 260]].forEach(function (c, n) {
    var pos = new Float32Array(c[2] * 3);
    for (var d = 0; d < c[2]; d++) { pos[d * 3] = (Math.random() * 2 - 1) * (HW - 30); pos[d * 3 + 1] = 20 + Math.random() * (HH - 40); pos[d * 3 + 2] = Z1 + Math.random() * LEN; }
    var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: c[0], size: c[1], transparent: true, opacity: .9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    pts.userData.n = n; scene.add(pts); spores.push(pts);
  });

  /* ---------------- live iframe manager ---------------- */
  var started = false;
  function engage() { if (started) return; started = true; $('cue').classList.add('gone'); }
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
    var cz = camera.position.z;
    arts.forEach(function (a) { a.dist = Math.abs(a.w.z - cz); a.obj.visible = a.dist < 2600 || a === cur; });
    if (!started) return;
    var near = arts.filter(function (a) { return a.dist < LOAD_R || a === cur; }).sort(function (p, q) { return (p === cur ? -1 : p.dist) - (q === cur ? -1 : q.dist); }).slice(0, MAX_LIVE);
    arts.forEach(function (a) { if (near.indexOf(a) < 0) unmountIframe(a); });
    near.forEach(mountIframe);
  }

  /* ---------------- camera state ---------------- */
  function stationZ(k) { return FIRST - k * PAIR; }
  var labelEl = $('label'), hover = -1;
  function refreshLabel() {
    var i = hover >= 0 ? hover : (look ? lookIdx(look, lookK) : -1), ok = i >= 0 && state === 'walk' && WORKS[i];
    if (ok) labelEl.textContent = WORKS[i].title; labelEl.classList.toggle('on', !!ok);
  }
  var look = 0, lookK = 0, LOOK_D = 350, LOOK_YAW = Math.atan2(HW - 3, LOOK_D);
  function lookStation() { return Math.max(0, Math.min(PAIRS - 1, Math.round((FIRST - (cz - LOOK_D)) / PAIR))); }
  function lookIdx(dir, k) { return k * 2 + (dir > 0 ? 1 : 0); }
  var lookBtns = [$('look-l'), $('look-r')], lastLk = -9;
  function updateLook() {
    var k = look ? lookK : lookStation();
    [-1, 1].forEach(function (dir, n) {
      var w = WORKS[lookIdx(dir, k)], b = lookBtns[n];
      b.style.visibility = w ? 'visible' : 'hidden';
      if (w) b.setAttribute('aria-label', (look === dir ? 'Enter ' : 'Face ') + w.title);
      b.classList.toggle('on', look === dir);
    });
  }
  function setLook(dir) {
    if (state !== 'walk') return;
    engage();
    if (dir !== 0) { var k = lookStation(); if (!WORKS[lookIdx(dir, k)]) return; lookK = k; tz = clampZ(stationZ(k) + LOOK_D); }
    look = dir; lastLk = -9; updateLook(); refreshLabel();
  }
  function unlook() { if (look) { look = 0; lastLk = -9; updateLook(); refreshLabel(); } }
  function showLook(v) { lookBtns.forEach(function (b) { b.hidden = !v; }); }
  var state = 'walk';                    // walk | zoom | inside | leave
  var tz = MAXZ, cz = MAXZ, yaw = 0, pitch = 0, yawT = 0, pitchT = 0;
  var cur = null, saved = null;
  var mouse = { x: 0, y: 0, px: 0, py: 0, in: false };

  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function clampZ(z) { return Math.max(MINZ, Math.min(MAXZ, z)); }
  function applyWalk() {
    camera.position.set(0, EYE, cz);
    camera.rotation.set(pitch, yaw, 0);
  }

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

  /* fit the painting to the viewport (leave room for the top bar) */
  function fitFor(a) {
    var W = stage.clientWidth, H = stage.clientHeight;
    var barPx = W < 700 ? 92 : 74;
    var p = Math.min(W / PW, (H - barPx) / PH);
    var d = Math.min(1000, (H / 2) / (p * Math.tan(FOV * Math.PI / 360)));
    p = (H / 2) / (d * Math.tan(FOV * Math.PI / 360));
    return { d: d, p: p, shift: (barPx / 2) / p, bar: barPx, W: W, H: H };
  }
  function poseFor(a) {
    var f = fitFor(a), s = a.w.side;
    var pos = new THREE.Vector3(s * (HW - 3) - s * f.d, PY + f.shift, a.w.z);
    var q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s < 0 ? Math.PI / 2 : -Math.PI / 2, 0, 'YXZ'));
    return { pos: pos, quat: q, fit: f };
  }
  // Settle: the iframe's CSS size becomes the real on-screen viewport area (below the top bar), so the site
  // gets a true responsive layout and crisp text; the wall "hole" then grows from painting to full screen.
  function settle(a) {
    var f = fitFor(a), h = f.H - f.bar;
    a.el.style.width = f.W + 'px'; a.el.style.height = h + 'px';
    a.obj.scale.setScalar(1 / f.p);
    a.sx = f.W / (f.p * PW); a.sy = h / (f.p * PH); a.fillT = 1;
    a.frame.visible = false; lettersGroup.visible = false;
  }
  function unsettle(a) {
    a.el.style.width = IW + 'px'; a.el.style.height = IH + 'px'; a.obj.scale.setScalar(PW / IW);
    a.hole.scale.set(1, 1, 1); a.fill = 0; a.fillT = 0; a.frame.visible = true;
  }

  var xbtn = $('bar-leave'), openLink = $('bar-open');
  function openWork(i) {
    if (state !== 'walk') return;
    engage();
    if (WORKS[i].embed === false && !WORKS[i].off) {     // can't be framed (e.g. Truegle): launch it straight away on the first click
      var win = window.open(WORKS[i].url, '_blank');
      if (win) { try { win.opener = null; } catch (_) {} return; }
    }
    var a = arts[i]; cur = a; state = 'zoom'; xbtn.hidden = false; look = 0; refreshLabel();
    saved = { z: cz, yaw: yaw, pitch: pitch };
    beams.forEach(function (b) { b.visible = false; }); setHover(-1); showLook(false);
    manage(0); mountIframe(a);
    var pose = poseFor(a);
    tweenTo(pose.pos, pose.quat, 2800, function () {
      state = 'inside'; settle(a);
      a.el.classList.add('active'); stage.classList.add('inside'); document.body.classList.add('inside-mode');
      openLink.href = a.w.url; openLink.hidden = false;
      lettersGroup.visible = false; xbtn.focus({ preventScroll: true });
    });
  }
  function backToHall(ms) {
    var q = new THREE.Quaternion().setFromEuler(new THREE.Euler(saved.pitch, saved.yaw, 0, 'YXZ'));
    lettersGroup.visible = true;
    tweenTo(new THREE.Vector3(0, EYE, saved.z), q, ms, function () {
      cz = tz = saved.z; yaw = yawT = saved.yaw; pitch = pitchT = saved.pitch; cur = null; state = 'walk';
      beams.forEach(function (b) { b.visible = true; }); showLook(true); look = 0; updateLook(); refreshLabel();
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
    if (i !== hover) { hover = i; document.body.classList.toggle('cur-hover', i >= 0); refreshLabel(); }
  }
  stage.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    var r = stage.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1; mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    mouse.px = e.clientX; mouse.py = e.clientY; mouse.in = true;
    document.body.classList.add('cur-on');
    if (state === 'walk') setHover(pick(e.clientX, e.clientY), e.clientX - r.left, e.clientY - r.top);
  });
  stage.addEventListener('pointerleave', function () { mouse.in = false; document.body.classList.remove('cur-on'); setHover(-1); });

  var drag = null;
  glCanvas.addEventListener('pointerdown', function (e) {
    engage(); if (state !== 'walk') return;
    drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, hit: pick(e.clientX, e.clientY), id: e.pointerId, touch: e.pointerType === 'touch' };
    try { glCanvas.setPointerCapture(e.pointerId); } catch (_) {}
  });
  glCanvas.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 8) drag.moved = true;
    if (drag.touch && drag.moved) {
      if (!drag.axis) drag.axis = Math.abs(e.clientX - drag.x) > Math.abs(e.clientY - drag.y) ? 'x' : 'y';
      if (drag.axis === 'y') { unlook(); tz = clampZ(tz + (e.clientY - drag.ly) * 2.2); }   // swipe up = walk forward
    }
    drag.lx = e.clientX; drag.ly = e.clientY;
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag; drag = null;
    if (d.touch && d.axis === 'x' && state === 'walk') { var dx = e.clientX - d.x; if (Math.abs(dx) > 40) setLook(Math.max(-1, Math.min(1, look + (dx > 0 ? -1 : 1)))); return; }   // swipe sideways = face a site
    if (!d.moved && state === 'walk') { var i = d.hit >= 0 ? d.hit : pick(e.clientX, e.clientY); if (i >= 0) openWork(i); }
  }
  glCanvas.addEventListener('pointerup', endDrag);
  glCanvas.addEventListener('pointercancel', function () { drag = null; });

  stage.addEventListener('wheel', function (e) {
    engage();
    if (state !== 'walk') { if (state !== 'inside') e.preventDefault(); return; }
    if (window.scrollY > 4 && e.deltaY < 0) return;               // page is scrolled: let it scroll back up
    if (tz <= MINZ + 1 && e.deltaY > 0) return;                   // end of hall: let the page scroll to the footer
    e.preventDefault(); unlook(); tz = clampZ(tz - e.deltaY * 1.1);
  }, { passive: false });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (state === 'inside' || state === 'zoom') leave(); return; }
    engage();
    if (state !== 'walk' || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
    var k = e.key;
    if (k === 'ArrowUp' || k === 'w' || k === 'W') { unlook(); tz = clampZ(tz - 180); e.preventDefault(); }
    else if (k === 'ArrowDown' || k === 's' || k === 'S') { unlook(); tz = clampZ(tz + 180); e.preventDefault(); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { setLook(Math.min(1, look + 1)); e.preventDefault(); }
    else if (k === 'ArrowLeft' || k === 'a' || k === 'A') { setLook(Math.max(-1, look - 1)); e.preventDefault(); }
  });
  [-1, 1].forEach(function (dir, n) {
    lookBtns[n].addEventListener('click', function () { if (look === dir) openWork(lookIdx(dir, lookK)); else setLook(dir); });
  });
  $('bar-leave').addEventListener('click', leave);

  /* no gate: the hall is open on load */
  showLook(true); updateLook();
  stage.addEventListener('touchmove', engage, { passive: true });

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

  var last = performance.now(), lastHover = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!visible || document.hidden) return;

    if (state === 'walk') {
      cz += (tz - cz) * (1 - Math.exp(-dt * 4));
      if (look) { yawT = -look * LOOK_YAW; pitchT = 0; }
      else if (mouse.in && !coarse) { yawT = -Math.sign(mouse.x) * Math.max(0, Math.abs(mouse.x) - .14) / .86 * 1.25; pitchT = -mouse.y * .12; }
      else if (coarse) { yawT = 0; pitchT = 0; }
      else { yawT = Math.sin(now / 4000) * .06; pitchT = 0; }
      var k = 1 - Math.exp(-dt * 3);
      yaw += (yawT - yaw) * k; pitch += (pitchT - pitch) * k;
      applyWalk();
    } else stepTween(now);

    if (cur && (cur.fill !== cur.fillT)) { cur.fill += (cur.fillT - cur.fill) * (1 - Math.exp(-dt * 7)); if (Math.abs(cur.fillT - cur.fill) < .003) cur.fill = cur.fillT; cur.hole.scale.set(1 + (cur.sx - 1) * cur.fill, 1 + (cur.sy - 1) * cur.fill, 1); }
    var hue = (now / 1000 * .025) % 1;                 // the whole hall slowly shifts through the spectrum
    wallMats[0].color.setHSL(hue, .7, .66); wallMats[1].color.setHSL((hue + .5) % 1, .7, .66);
    floorMat.color.setHSL((hue + .33) % 1, .65, .72); ceilMat.color.setHSL((hue + .66) % 1, .7, .7);
    scene.fog.color.setHSL((hue + .8) % 1, .75, .075);
    for (var bi = 0; bi < beamMats.length; bi++) beamMats[bi].color.setHSL((hue * 2 + bi * .09) % 1, 1, .6);
    for (var fi = 0; fi < frameMats.length; fi++) frameMats[fi].color.setHSL((hue * 2 + fi * .083) % 1, 1, hover === fi ? .88 : .6);
    for (var si = 0; si < spores.length; si++) { spores[si].position.y = Math.sin(now / (5200 + si * 1300)) * 16; spores[si].position.x = Math.cos(now / (7100 + si * 900)) * 12; }
    if (halo) { halo.material.color.setHSL((hue * 3) % 1, 1, .6); halo.scale.setScalar(1 + Math.sin(now / 900) * .05); }
    cd.style.transform = 'translate(' + mouse.px + 'px,' + mouse.py + 'px) translate(-50%,-50%)';
    rx += (mouse.px - rx) * .18; ry2 += (mouse.py - ry2) * .18;
    cr.style.transform = 'translate(' + rx + 'px,' + ry2 + 'px) translate(-50%,-50%)';

    if (state === 'walk' && !look) { var lk = lookStation(); if (lk !== lastLk) { lastLk = lk; updateLook(); } }
    if (state === 'walk' && mouse.in && !coarse && now - lastHover > 90) { lastHover = now; var rr = stage.getBoundingClientRect(); setHover(pick(mouse.px, mouse.py), mouse.px - rr.left, mouse.py - rr.top); }
    manage(now);
    renderer.render(scene, camera);
    cssRenderer.render(cssScene, camera);
  }
  requestAnimationFrame(frame);

  window.__museum = { screen: function (i) { var v = holes[i].position.clone().project(camera), r = glCanvas.getBoundingClientRect(); return [(v.x + 1) / 2 * r.width + r.left, (1 - v.y) / 2 * r.height + r.top]; }, pick: pick, hole0: function(){ return holes[2].matrixWorld.elements.slice(12,15); }, cam: function(){ return [camera.position.toArray(), camera.rotation.toArray()]; }, WORKS: WORKS, open: openWork, leave: leave, state: function () { return state; }, setZ: function (z) { tz = cz = z; } };
})();
