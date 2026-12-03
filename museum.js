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

  function wallTexture(side) {
    var W = 2048, H = 256, c = cv(W, H), g = c.getContext('2d');
    var base = g.createLinearGradient(0, 0, 0, H);
    base.addColorStop(0, '#f7f0df'); base.addColorStop(.55, '#eadfc6'); base.addColorStop(1, '#dccfb2');
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(120,100,60,.07)'; g.lineWidth = 1;                      // ashlar joints
    for (var x = 0; x < W; x += 64) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, H); g.stroke(); }
    for (var y = 20; y < H; y += 42) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(W, y + .5); g.stroke(); }
    var cor = g.createLinearGradient(0, 0, 0, 22); cor.addColorStop(0, 'rgba(120,100,60,.35)'); cor.addColorStop(1, 'rgba(120,100,60,0)');
    g.fillStyle = cor; g.fillRect(0, 0, W, 22);
    var bb = H * 90 / HH;                                                          // marble dado
    var dado = g.createLinearGradient(0, H - bb, 0, H); dado.addColorStop(0, '#b8aa8c'); dado.addColorStop(1, '#8f8266');
    g.fillStyle = dado; g.fillRect(0, H - bb, W, bb);
    g.fillStyle = '#c9a84c'; g.fillRect(0, H - bb - 3, W, 3);
    WORKS.forEach(function (_, i) {
      if (workSide(i) !== side) return;
      var z = workZ(i), u = side < 0 ? (Z0 - z) / LEN : (z - Z1) / LEN;
      var cx = u * W, cy = H * (1 - PY / HH);
      g.save(); g.translate(cx, cy); g.scale(1, .6);
      var r = g.createRadialGradient(0, 0, 4, 0, 0, 170);
      r.addColorStop(0, 'rgba(255,255,255,.7)'); r.addColorStop(.6, 'rgba(255,250,235,.25)'); r.addColorStop(1, 'rgba(255,250,235,0)');
      g.fillStyle = r; g.fillRect(-180, -180, 360, 360); g.restore();
    });
    return tex(c);
  }
  function floorTexture() {                       // herringbone oak parquet, lit by skylight pools
    var W = 512, H = 2048, c = cv(W, H), g = c.getContext('2d'), seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    g.fillStyle = '#b98f58'; g.fillRect(0, 0, W, H);
    var cell = 26;
    for (var y = -cell; y < H + cell; y += cell) for (var x = -cell; x < W + cell; x += cell) {
      var flip = ((x / cell + y / cell) & 1) ? 1 : -1, v = 150 + rnd() * 44 | 0;
      g.save(); g.translate(x + cell / 2, y + cell / 2); g.rotate(flip * Math.PI / 4);
      g.fillStyle = 'rgb(' + (v + 28) + ',' + (v - 4) + ',' + (v - 70) + ')'; g.fillRect(-cell / 1.4, -3.6, cell * 1.4, 7.2);
      g.strokeStyle = 'rgba(60,35,10,.35)'; g.lineWidth = 1; g.strokeRect(-cell / 1.4, -3.6, cell * 1.4, 7.2); g.restore();
    }
    for (var k = 0; k < PAIRS; k++) {            // sun pools under each skylight
      var yy = (FIRST - k * PAIR - Z1) / LEN * H;
      g.save(); g.translate(W / 2, yy); g.scale(.9, 2.4);
      var r = g.createRadialGradient(0, 0, 10, 0, 0, 150);
      r.addColorStop(0, 'rgba(255,252,236,.78)'); r.addColorStop(.55, 'rgba(255,244,214,.34)'); r.addColorStop(1, 'rgba(255,244,214,0)');
      g.fillStyle = r; g.fillRect(-160, -160, 320, 320); g.restore();
    }
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, 0, W, H);   // polish sheen
    return tex(c);
  }
  function ceilTexture() {                        // stone coffers with glass skylights
    var W = 512, H = 2048, c = cv(W, H), g = c.getContext('2d');
    g.fillStyle = '#e4d9bf'; g.fillRect(0, 0, W, H);
    for (var k = 0; k < PAIRS; k++) {
      var yc = (FIRST - k * PAIR - Z1) / LEN * H, hh = 200, x0 = 56, x1 = W - 56;
      var sky = g.createLinearGradient(0, yc - hh / 2, 0, yc + hh / 2);
      sky.addColorStop(0, '#bfe0ff'); sky.addColorStop(.5, '#ffffff'); sky.addColorStop(1, '#d9eeff');
      g.fillStyle = sky; g.fillRect(x0, yc - hh / 2, x1 - x0, hh);
      g.strokeStyle = 'rgba(95,82,56,.85)'; g.lineWidth = 3; g.strokeRect(x0, yc - hh / 2, x1 - x0, hh);
      g.lineWidth = 2;
      for (var i = 1; i < 6; i++) { var xx = x0 + (x1 - x0) * i / 6; g.beginPath(); g.moveTo(xx, yc - hh / 2); g.lineTo(xx, yc + hh / 2); g.stroke(); }
      for (var j = 1; j < 3; j++) { var yy2 = yc - hh / 2 + hh * j / 3; g.beginPath(); g.moveTo(x0, yy2); g.lineTo(x1, yy2); g.stroke(); }
      var gl = g.createRadialGradient(W / 2, yc, 20, W / 2, yc, 300); gl.addColorStop(0, 'rgba(255,255,255,.55)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gl; g.fillRect(0, yc - 300, W, 600);
    }
    return tex(c);
  }
  function beamTexture() {
    var c = cv(64, 256), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, 'rgba(255,248,220,.9)'); gr.addColorStop(1, 'rgba(255,248,220,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
    var side = g.createLinearGradient(0, 0, 64, 0); side.addColorStop(0, 'rgba(0,0,0,1)'); side.addColorStop(.5, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = side; g.fillRect(0, 0, 64, 256);
    return tex(c);
  }
  var FONT = '"Bebas Neue", Impact, "Arial Narrow Bold", sans-serif';
  function plaqueTexture(w) {
    var c = cv(512, 144), g = c.getContext('2d');
    g.fillStyle = '#f8f2e2'; g.fillRect(0, 0, 512, 144);
    g.strokeStyle = '#b8902f'; g.lineWidth = 5; g.strokeRect(5, 5, 502, 134);
    g.textAlign = 'center'; g.fillStyle = '#8a6a1c'; g.font = '400 26px ' + FONT;
    g.fillText((w.n + '  \u00b7  ' + w.tag).toUpperCase(), 256, 38);
    var t = w.title.toUpperCase(), fs = 70;
    for (; fs > 30; fs -= 2) { g.font = '400 ' + fs + 'px ' + FONT; if (g.measureText(t).width < 460) break; }
    g.fillStyle = '#17110a'; g.fillText(t, 256, 94);
    g.fillStyle = w.off ? '#b03a34' : (w.st === 'live' ? '#1f7a33' : '#8a6a1c'); g.font = '400 25px ' + FONT;
    g.fillText((w.off ? 'preview offline' : (w.demo ? 'demo mode' : (w.st === 'live' ? 'live' : 'in development'))).toUpperCase(), 256, 128);
    return tex(c);
  }

  /* ---------------- room ---------------- */
  function basic(opts) { return new THREE.MeshBasicMaterial(opts); }
  scene.fog = new THREE.Fog(0xf6efdc, 2600, 8200);
  var floor = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, LEN), basic({ map: floorTexture() }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, ZC); scene.add(floor);
  var ceil = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, LEN), basic({ map: ceilTexture() }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, HH, ZC); scene.add(ceil);
  [-1, 1].forEach(function (s) {
    var w = new THREE.Mesh(new THREE.PlaneGeometry(LEN, HH), basic({ map: wallTexture(s) }));
    w.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2; w.position.set(s * HW, HH / 2, ZC); scene.add(w);
  });
  var back = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, HH), basic({ color: 0xe6dcc4 })); back.position.set(0, HH / 2, Z1); scene.add(back);
  var front = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, HH), basic({ color: 0xe6dcc4 })); front.rotation.y = Math.PI; front.position.set(0, HH / 2, Z0); scene.add(front);
  var niche = new THREE.Mesh(new THREE.PlaneGeometry(600, 330), basic({ color: 0x0b0806 })); niche.position.set(0, 370, Z1 + 2); scene.add(niche);
  var nicheFrame = new THREE.Mesh(new THREE.PlaneGeometry(624, 354), basic({ color: 0xc9a84c })); nicheFrame.position.set(0, 370, Z1 + 1); scene.add(nicheFrame);
  new THREE.TextureLoader().load('assets/o87-neon.webp', function (t) {
    var asp = t.image.width / t.image.height, w = 520;
    var m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / asp), basic({ map: t, transparent: true, fog: false }));
    m.position.set(0, 370, Z1 + 4); scene.add(m);
  });
  var beams = [], beamTex = beamTexture();
  for (var k = 0; k < PAIRS; k++) {               // soft shafts of noon light from every skylight
    var bm = new THREE.Mesh(new THREE.PlaneGeometry(380, HH - 40), new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, opacity: .16, depthWrite: false, fog: false,
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide }));
    bm.position.set(0, HH / 2, FIRST - k * PAIR); bm.rotation.y = Math.PI / 2; scene.add(bm); beams.push(bm);
    var bm2 = bm.clone(); bm2.rotation.y = 0; bm2.scale.set(1.1, 1, 1); scene.add(bm2); beams.push(bm2);
  }

  /* ---------------- paintings ---------------- */
  var frameMats = [], holes = [], arts = [];
  var holeMat = new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, transparent: true, blending: THREE.NoBlending, side: THREE.DoubleSide, fog: false });
  var plaqueGeo = new THREE.PlaneGeometry(220, 62);

  WORKS.forEach(function (w, i) {
    var s = workSide(i), z = workZ(i), ry = s < 0 ? Math.PI / 2 : -Math.PI / 2;
    w.i = i; w.z = z; w.side = s;
    var fm = basic({ color: 0xc9a84c }); frameMats.push(fm);
    var g = new THREE.Group(); g.position.set(s * (HW - 7), PY, z); g.rotation.y = ry;
    var T = 16, D = 14;
    [[PW + 2 * T, T, 0, PH / 2 + T / 2], [PW + 2 * T, T, 0, -PH / 2 - T / 2], [T, PH, PW / 2 + T / 2, 0], [T, PH, -PW / 2 - T / 2, 0]].forEach(function (p) {
      var b = new THREE.Mesh(new THREE.BoxGeometry(p[0], p[1], D), fm); b.position.set(p[2], p[3], 0); g.add(b);
    });
    var back2 = new THREE.Mesh(new THREE.PlaneGeometry(PW + 2 * T, PH + 2 * T), basic({ color: 0x050403 })); back2.position.z = -D / 2 + 1; g.add(back2);
    scene.add(g);
    w.frame = g;

    var hole = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), holeMat);
    hole.position.set(s * (HW - 3), PY, z); hole.rotation.y = ry; hole.userData.i = i; scene.add(hole); holes.push(hole);

    w.plMat = basic({ map: plaqueTexture(w), transparent: true });
    var pl = new THREE.Mesh(plaqueGeo, w.plMat);
    pl.position.set(s * (HW - 2), 78, z); pl.rotation.y = ry; scene.add(pl);

    var el = document.createElement('div'); el.className = 'art';
    el.style.width = IW + 'px'; el.style.height = IH + 'px';
    if (w.img) { var im = document.createElement('img'); im.className = 'poster'; im.alt = ''; im.src = w.img; im.decoding = 'async'; el.appendChild(im); }
    else { var pf = document.createElement('div'); pf.className = 'pf'; pf.textContent = w.title; el.appendChild(pf); }
    var obj = new THREE.CSS3DObject(el);
    obj.position.copy(hole.position); obj.rotation.y = ry; obj.scale.setScalar(PW / IW);
    cssScene.add(obj);
    arts.push({ w: w, el: el, obj: obj, hole: hole, frame: g, iframe: null, fill: 0, fillT: 0, sx: 1, sy: 1 });
  });

  /* dust */
  var DN = 320, dpos = new Float32Array(DN * 3);
  for (var d = 0; d < DN; d++) { dpos[d * 3] = (Math.random() * 2 - 1) * HW; dpos[d * 3 + 1] = Math.random() * HH; dpos[d * 3 + 2] = Z1 + Math.random() * LEN; }
  var dgeo = new THREE.BufferGeometry(); dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  var dust = new THREE.Points(dgeo, new THREE.PointsMaterial({ color: 0xffffff, size: 3, transparent: true, opacity: .75, depthWrite: false, fog: false }));
  scene.add(dust);

  /* ---------------- giant cream letters (stacked alpha slices = extruded type) ---------------- */
  var lettersGroup = new THREE.Group(); scene.add(lettersGroup);
  function addLetters(lines, z, yc, scale, depth) {
    var m = cv(8, 8).getContext('2d'), pad = 50, W = 0, H = 0;
    lines.forEach(function (l) {
      m.font = '400 ' + l.size + 'px ' + FONT; if ('letterSpacing' in m) m.letterSpacing = (l.size * .05) + 'px';
      l.cap = l.size * .7; l.w = m.measureText(l.t).width + (l.ring ? l.cap * .98 + l.size * .06 : 0); W = Math.max(W, l.w); l.h = l.size * 1.12; H += l.h;
    });
    var c = cv(Math.ceil(W + pad * 2), Math.ceil(H + pad * 2)), g = c.getContext('2d'), y = pad;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    lines.forEach(function (l) {
      g.font = '400 ' + l.size + 'px ' + FONT; if ('letterSpacing' in g) g.letterSpacing = (l.size * .05) + 'px';
      g.lineWidth = Math.max(3, l.size * .03); g.strokeStyle = '#6a5016'; g.fillStyle = l.size >= 150 ? '#fffdf6' : '#fff1cf';
      var cx = c.width / 2, cy = y + l.h / 2, off = 0;
      if (l.ring) {                                 // a round O (Bebas' own O is too narrow and reads as a zero)
        var rw = l.cap * .98, lw = l.size * .17, r = rw / 2 - lw / 2, left = cx - l.w / 2, ccy = cy - l.size * .03;
        g.beginPath(); g.ellipse(left + rw / 2, ccy, r, l.cap / 2 - lw / 2, 0, 0, Math.PI * 2);
        g.lineWidth = lw + g.lineWidth * 2; g.strokeStyle = '#6a5016'; g.stroke(); g.lineWidth = lw; g.strokeStyle = '#fffdf6'; g.stroke();
        off = rw / 2 + l.size * .03; g.lineWidth = Math.max(3, l.size * .03); g.strokeStyle = '#6a5016';
      }
      g.strokeText(l.t, cx + off, cy); g.fillText(l.t, cx + off, cy); y += l.h;
    });
    var t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.anisotropy = 4;
    var sc = Math.min(scale, (innerWidth / innerHeight < .8 ? 440 : 960) / c.width), geo = new THREE.PlaneGeometry(c.width * sc, c.height * sc), N = 14, grp = new THREE.Group();
    for (var k = 0; k < N; k++) {
      var col = k === 0 ? 0xffffff : new THREE.Color(0xd8bd7c).lerp(new THREE.Color(0x5c4616), (k - 1) / (N - 2));
      var mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide, color: col }));
      mesh.position.z = -k * depth / N; grp.add(mesh);
    }
    grp.position.set(0, yc, z); lettersGroup.add(grp);
  }
  var textBuilt = false;
  function buildText() {
    if (textBuilt) return; textBuilt = true;
    WORKS.forEach(function (w) { w.plMat.map = plaqueTexture(w); w.plMat.needsUpdate = true; });
    addLetters([{ t: '87', size: 300, ring: true }], 250, 235, 1.5, 150);
  }
  (function () {
    var f = function () { buildText(); };
    try { document.fonts.load('64px "Bebas Neue"').then(f, f); } catch (e) { f(); }
    setTimeout(f, 2500);
  })();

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
  var look = 0, lookK = 0, LOOK_D = 350, LOOK_YAW = Math.atan2(HW - 3, LOOK_D);
  function lookStation() { return Math.max(0, Math.min(PAIRS - 1, Math.round((FIRST - (cz - LOOK_D)) / PAIR))); }
  function lookIdx(dir, k) { return k * 2 + (dir > 0 ? 1 : 0); }
  var lookBtns = [$('look-l'), $('look-r')], lastLk = -9;
  function updateLook() {
    var k = look ? lookK : lookStation();
    [-1, 1].forEach(function (dir, n) {
      var w = WORKS[lookIdx(dir, k)], b = lookBtns[n];
      b.style.visibility = w ? 'visible' : 'hidden';
      if (w) b.querySelector('.lt').textContent = look === dir ? 'Enter ' + w.title : w.title;
      b.classList.toggle('on', look === dir);
    });
  }
  function setLook(dir) {
    if (state !== 'walk') return;
    engage();
    if (dir !== 0) { var k = lookStation(); if (!WORKS[lookIdx(dir, k)]) return; lookK = k; tz = clampZ(stationZ(k) + LOOK_D); }
    look = dir; lastLk = -9; updateLook();
  }
  function unlook() { if (look) { look = 0; lastLk = -9; updateLook(); } }
  function showLook(v) { lookBtns.forEach(function (b) { b.hidden = !v; }); }
  var state = 'walk';                    // walk | zoom | inside | leave
  var tz = MAXZ, cz = MAXZ, yaw = 0, pitch = 0, yawT = 0, pitchT = 0;
  var cur = null, saved = null;
  var mouse = { x: 0, y: 0, px: 0, py: 0, in: false };

  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function clampZ(z) { return Math.max(MINZ, Math.min(MAXZ, z)); }
    function nearestStation() { return Math.max(0, Math.min(PAIRS - 1, Math.round((FIRST - cz) / PAIR))); }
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

  var bar = $('bar'), noembed = $('noembed'), xbtn = $('bar-leave');
  function openWork(i) {
    if (state !== 'walk') return;
    engage(); var a = arts[i]; cur = a; state = 'zoom'; xbtn.hidden = false; look = 0;
    saved = { z: cz, yaw: yaw, pitch: pitch };
    beams.forEach(function (b) { b.visible = false; }); setHover(-1); $('hud-top').hidden = true; $('hud-bottom').hidden = true; showLook(false); $('guide').hidden = true; $('guide-btn').setAttribute('aria-expanded', 'false'); $('tip').hidden = true;
    manage(0); mountIframe(a);
    var pose = poseFor(a);
    tweenTo(pose.pos, pose.quat, 2800, function () {
      state = 'inside'; settle(a);
      a.el.classList.add('active'); stage.classList.add('inside'); document.body.classList.add('inside-mode');
      $('bar-title').textContent = a.w.title; $('bar-tag').textContent = a.w.n + ' · ' + a.w.tag;
      var chip = $('bar-chip'); chip.className = 'chip ' + (a.w.off ? 'off' : (a.w.st === 'live' ? 'live' : ''));
      chip.textContent = a.w.off ? 'offline' : (a.w.demo ? 'demo mode' : (a.w.st === 'live' ? 'live' : 'in development'));
      var open = $('bar-open'); open.href = a.w.url;
      var code = $('bar-code'); if (a.w.code) { code.href = a.w.code; code.hidden = false; } else code.hidden = true;
      bar.hidden = false;
      var msg = a.w.off ? (a.w.note || a.w.title + "'s preview is offline right now — the poster is what we have on the wall.") : (a.w.embed === false ? (a.w.note || 'This site cannot be shown inside a frame.') : '');
      noembed.hidden = !msg; if (msg) { $('noembed-msg').textContent = msg; $('noembed-open').href = a.w.url; }
      lettersGroup.visible = false; xbtn.focus({ preventScroll: true });
    });
  }
  function backToHall(ms) {
    var q = new THREE.Quaternion().setFromEuler(new THREE.Euler(saved.pitch, saved.yaw, 0, 'YXZ'));
    lettersGroup.visible = true;
    tweenTo(new THREE.Vector3(0, EYE, saved.z), q, ms, function () {
      cz = tz = saved.z; yaw = yawT = saved.yaw; pitch = pitchT = saved.pitch; cur = null; state = 'walk';
      beams.forEach(function (b) { b.visible = true; }); $('hud-top').hidden = false; $('hud-bottom').hidden = false; showLook(true); look = 0; updateLook();
    });
  }
  function leave() {
    if (!cur) return;
    var a = cur;
    if (state === 'zoom') { state = 'leave'; xbtn.hidden = true; backToHall(1500); return; }   // changed your mind mid-zoom
    if (state !== 'inside') return;
    state = 'leave';
    bar.hidden = true; noembed.hidden = true; xbtn.hidden = true;
    a.el.classList.remove('active'); stage.classList.remove('inside'); document.body.classList.remove('inside-mode');
    a.fillT = 0;                                   // shrink the window back to a painting, then walk away
    var touched = a.iframe && document.activeElement === a.iframe;
    setTimeout(function () {
      if (touched && a.iframe) { a.iframe.classList.remove('on'); a.iframe.src = a.w.url; }   // back to its landing page
      unsettle(a); backToHall(2000);
    }, reduced ? 50 : 520);
  }

  /* ---------------- input ---------------- */
  var ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hover = -1;
  function pick(cx, cy) {
    var r = glCanvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    var h = ray.intersectObjects(holes, false);
    return h.length ? h[0].object.userData.i : -1;
  }
  function setHover(i, cx, cy) {
    if (i !== hover) {
      if (hover >= 0) frameMats[hover].color.setHex(0xc9a84c);
      if (i >= 0) frameMats[i].color.setHex(0xf3dc9a);
      hover = i; document.body.classList.toggle('cur-hover', i >= 0);
    }
    var tip = $('tip');
    if (i >= 0 && !coarse) { tip.hidden = false; tip.textContent = 'Enter · ' + WORKS[i].title; tip.style.left = cx + 'px'; tip.style.top = cy + 'px'; }
    else tip.hidden = true;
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
    if (e.key === 'Escape') { if (state === 'inside' || state === 'zoom') leave(); else $('guide').hidden = true; return; }
    engage();
    if (state !== 'walk' || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
    var k = e.key;
    if (k === 'ArrowUp' || k === 'w' || k === 'W') { unlook(); tz = clampZ(tz - 180); e.preventDefault(); }
    else if (k === 'ArrowDown' || k === 's' || k === 'S') { unlook(); tz = clampZ(tz + 180); e.preventDefault(); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { setLook(Math.min(1, look + 1)); e.preventDefault(); }
    else if (k === 'ArrowLeft' || k === 'a' || k === 'A') { setLook(Math.max(-1, look - 1)); e.preventDefault(); }
  });
  function goStation(k) { tz = clampZ(stationZ(Math.max(0, Math.min(PAIRS - 1, k)))); }
  [-1, 1].forEach(function (dir, n) {
    lookBtns[n].addEventListener('click', function () { if (look === dir) openWork(lookIdx(dir, lookK)); else setLook(dir); });
  });
  $('bar-leave').addEventListener('click', leave);

  /* guide */
  var gl = $('guide-list');
  WORKS.forEach(function (w, i) {
    var li = document.createElement('li'), b = document.createElement('button'); b.type = 'button';
    b.innerHTML = '<span class="n"></span><span class="t"></span><span class="s"></span>';
    b.children[0].textContent = w.n; b.children[1].textContent = w.title;
    var s = b.children[2]; s.textContent = w.off ? 'offline' : (w.demo ? 'demo' : (w.st === 'live' ? 'live' : 'dev')); s.className = 's ' + (w.off ? 'off' : (w.st === 'live' ? 'live' : 'dev'));
    b.addEventListener('click', function () { openWork(i); });
    li.appendChild(b); gl.appendChild(li);
  });
  $('guide-btn').addEventListener('click', function () {
    var g = $('guide'); g.hidden = !g.hidden; this.setAttribute('aria-expanded', String(!g.hidden));
  });
  $('fs-btn').addEventListener('click', function () {
    if (document.fullscreenElement) document.exitFullscreen(); else if (stage.requestFullscreen) stage.requestFullscreen();
  });

  /* no gate: the hall is open on load */
  $('hud-top').hidden = false; $('hud-bottom').hidden = false; showLook(true); updateLook();
  stage.addEventListener('touchmove', engage, { passive: true });

  if (coarse) $('cue').firstChild.textContent = 'Swipe up to enter';
  if (coarse) $('hint').textContent = 'Swipe up to walk \u00b7 swipe left or right to face a site \u00b7 tap to enter';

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
    dust.rotation.y = 0; dust.position.y = Math.sin(now / 6000) * 6;
    cd.style.transform = 'translate(' + mouse.px + 'px,' + mouse.py + 'px) translate(-50%,-50%)';
    rx += (mouse.px - rx) * .18; ry2 += (mouse.py - ry2) * .18;
    cr.style.transform = 'translate(' + rx + 'px,' + ry2 + 'px) translate(-50%,-50%)';

    var st = nearestStation();
    var lbl = $('station-label'), txt = 'Room ' + (st + 1) + ' / ' + PAIRS + ' — ' + WORKS[st * 2].title + (WORKS[st * 2 + 1] ? ' · ' + WORKS[st * 2 + 1].title : '');
    if (lbl.textContent !== txt && state === 'walk') lbl.textContent = txt;

    if (state === 'walk' && !look) { var lk = lookStation(); if (lk !== lastLk) { lastLk = lk; updateLook(); } }
    if (state === 'walk' && mouse.in && !coarse && now - lastHover > 90) { lastHover = now; var rr = stage.getBoundingClientRect(); setHover(pick(mouse.px, mouse.py), mouse.px - rr.left, mouse.py - rr.top); }
    manage(now);
    renderer.render(scene, camera);
    cssRenderer.render(cssScene, camera);
  }
  requestAnimationFrame(frame);

  window.__museum = { screen: function (i) { var v = holes[i].position.clone().project(camera), r = glCanvas.getBoundingClientRect(); return [(v.x + 1) / 2 * r.width + r.left, (1 - v.y) / 2 * r.height + r.top]; }, pick: pick, hole0: function(){ return holes[2].matrixWorld.elements.slice(12,15); }, cam: function(){ return [camera.position.toArray(), camera.rotation.toArray()]; }, WORKS: WORKS, open: openWork, leave: leave, state: function () { return state; }, setZ: function (z) { tz = cz = z; } };
})();
