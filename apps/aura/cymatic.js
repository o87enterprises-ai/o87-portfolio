// Cymatic style: standing-wave (Chladni-like) patterns twisted into a vortex around the person.
// Pitch sets how many arms the figure has, bass drives its reach, beats send a wave outward.
const VERT = `attribute vec2 p; varying vec2 uv;
void main() { uv = vec2(p.x, -p.y) * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `precision highp float;
varying vec2 uv;
uniform sampler2D mask;
uniform vec2 center;
uniform float aspect, time, bass, mids, highs, pitch, beat, person;
uniform vec3 deepTone, midTone, paleTone;

float body(vec2 o) { return texture2D(mask, uv + vec2(o.x, o.y / aspect)).a; }

// How close this pixel is to the person: a heavily blurred mask, so edges are never jagged.
float nearness() {
  float s = 0.0;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 0.5236;
    vec2 d = vec2(cos(a), sin(a));
    s += body(d * 0.025) + body(d * 0.065) + body(d * 0.13);
  }
  return s / 36.0;
}

float figure(float n, float r, float a) {
  float swirl = a + 1.6 * log(r + 0.08) - time * 0.35;
  float k = 20.0 + 26.0 * pitch;
  return 0.65 * cos(n * swirl) * sin(k * r - time * 2.2)
       + 0.35 * cos((n + 3.0) * (a + time * 0.12)) * sin(k * 0.6 * r + time);
}

void main() {
  vec2 p = (uv - center) * vec2(1.0, aspect);
  float r = length(p);
  float a = atan(p.y, p.x);
  float inside = body(vec2(0.0));
  float near = nearness();

  float front = beat * 1.1;
  float wave = exp(-pow((r - front) * 11.0, 2.0)) * max(0.0, 1.0 - beat / 0.9);

  // Morph between whole-number arm counts so the shape never jumps.
  float arms = 3.0 + 8.0 * pitch;
  float lo = floor(arms);
  float w = mix(figure(lo, r - wave * 0.03, a), figure(lo + 1.0, r - wave * 0.03, a), smoothstep(0.0, 1.0, fract(arms)));
  float nodes = pow(max(0.0, 1.0 - abs(w) * 2.4), 3.0);
  float rings = pow(max(0.0, sin(near * 30.0 + time * 5.0)), 6.0) * smoothstep(0.02, 0.2, near);

  float halo = smoothstep(0.0, 0.3, near) * person;
  float field = exp(-r * (3.4 - 1.8 * bass)) * (0.35 + 0.65 * bass);
  float envelope = max(halo, field);

  // Light treble tones sit close in, deep bass tones reach outward, the rest carries the pitch.
  float wDeep = bass * bass * (0.15 + 1.6 * smoothstep(0.15, 0.55, r));
  float wPale = highs * highs * (0.15 + 1.6 * (1.0 - smoothstep(0.08, 0.4, r)));
  float wMid = 0.25 + 0.5 * mids;
  vec3 spread = (deepTone * wDeep + midTone * wMid + paleTone * wPale) / (wDeep + wMid + wPale);

  float lines = nodes * envelope * (0.65 + 0.35 * mids);
  float contour = rings * (0.45 + 0.55 * highs) * person;
  float aura = halo * 0.22 * (0.4 + 0.6 * bass);
  float pulse = wave * (0.2 + nodes * 0.8) * 0.8;
  float light = lines + contour + aura + pulse;
  vec3 color = (spread * lines + mix(spread, paleTone, highs) * contour + midTone * aura + deepTone * pulse) / max(light, 0.001);
  light *= 1.0 - 0.88 * smoothstep(0.35, 0.75, inside) * person; // keep faces clear
  light = min(light * (1.0 + 0.8 * wDeep / (wDeep + wMid + wPale)), 1.0); // deep tones need more body to read
  gl_FragColor = vec4(color * light, light);
}`;

// Tone colors, low to high: dark for bass, light for treble.
const SPECTRUM = [[165, 10, 80], [90, 35, 215], [40, 90, 220], [20, 190, 190], [150, 240, 190], [255, 240, 190]];
// Soft neutrals that drift into one another while the music is ambient.
const NEUTRALS = [[186, 170, 152], [150, 170, 150], [140, 156, 180], [172, 148, 168], [205, 195, 176]];

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function ramp(stops, x, loop) {
  const at = loop ? x % stops.length : Math.min(Math.max(x, 0), 1) * (stops.length - 1);
  const i = Math.floor(at);
  return mix(stops[i], stops[(i + 1) % stops.length], at - i);
}

export function makeCymatic(calm) {
  const out = document.createElement('canvas');
  const gl = out.getContext('webgl', { preserveDrawingBuffer: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('Cymatic style unavailable', gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
    gl.texParameteri(gl.TEXTURE_2D, key, value);
  }
  const uniform = {};
  for (const name of ['deepTone', 'midTone', 'paleTone', 'center', 'aspect', 'time', 'bass', 'mids', 'highs', 'pitch', 'beat', 'person']) {
    uniform[name] = gl.getUniformLocation(program, name);
  }

  // The person mask redrawn in screen space, small.
  const field = document.createElement('canvas');
  const fx = field.getContext('2d', { willReadFrequently: true });
  const smooth = { bass: 0, mids: 0, highs: 0, pitch: 0.4, person: 0, x: 0.5, y: 0.5, ambient: 0 };
  const ease = (key, to, speed) => (smooth[key] += (to - smooth[key]) * speed);
  let seen = -1, born = -1e9, heardBeat = performance.now(), frame = 0, found = { x: 0.5, y: 0.5, person: 0 };

  return function draw({ levels, beat, pitch = 0.4, loud = 0.5 }, mask, rect, mirror, W, H) {
    const w = Math.min(540, W), h = Math.round((w * H) / W);
    if (out.width !== w || out.height !== h) { out.width = w; out.height = h; }
    const fw = 120, fh = Math.round((fw * H) / W);
    if (field.width !== fw || field.height !== fh) { field.width = fw; field.height = fh; }

    fx.clearRect(0, 0, fw, fh);
    if (mask) {
      const k = fw / W;
      fx.save();
      if (mirror) { fx.translate(fw, 0); fx.scale(-1, 1); }
      fx.drawImage(mask, rect.x * k, rect.y * k, rect.w * k, rect.h * k);
      fx.restore();
    }
    // Find the person's middle a few times a second; the vortex follows it.
    if (frame++ % 6 === 0) {
      const data = fx.getImageData(0, 0, fw, fh).data;
      let sum = 0, sx = 0, sy = 0;
      for (let i = 3, n = 0; i < data.length; i += 4, n++) {
        if (data[i] > 128) { sum++; sx += n % fw; sy += Math.floor(n / fw); }
      }
      found = sum > fw * fh * 0.02
        ? { x: sx / sum / fw, y: sy / sum / fh, person: 1 }
        : { x: 0.5, y: 0.5, person: 0 };
    }
    ease('x', found.x, 0.08); ease('y', found.y, 0.08); ease('person', found.person, 0.1);
    ease('bass', levels[0], 0.3); ease('mids', levels[1], 0.2); ease('highs', levels[2], 0.25);
    ease('pitch', pitch, 0.06);

    const now = performance.now();
    if (beat !== seen) { if (seen >= 0 && !calm) born = now; seen = beat; heardBeat = now; }
    // Ambient: quiet, or no beat for a couple of seconds. Ease in slowly, leave quickly.
    const drifting = loud < 0.12 || now - heardBeat > 2000;
    ease('ambient', drifting ? 1 : 0, drifting ? 0.02 : 0.08);
    const drift = now / 5000;
    const tones = {
      deepTone: mix(ramp(SPECTRUM, smooth.pitch * 0.3), ramp(NEUTRALS, drift, true), smooth.ambient),
      midTone: mix(ramp(SPECTRUM, smooth.pitch), ramp(NEUTRALS, drift + 1.7, true), smooth.ambient),
      paleTone: mix(ramp(SPECTRUM, 0.75 + smooth.pitch * 0.25), ramp(NEUTRALS, drift + 3.4, true), smooth.ambient),
    };

    gl.viewport(0, 0, w, h);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, field);
    for (const [name, rgb] of Object.entries(tones)) gl.uniform3f(uniform[name], rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
    gl.uniform2f(uniform.center, smooth.x, smooth.y);
    gl.uniform1f(uniform.aspect, H / W);
    gl.uniform1f(uniform.time, (calm ? 0.15 : 1) * (now / 1000 % 1000));
    for (const key of ['bass', 'mids', 'highs', 'pitch', 'person']) gl.uniform1f(uniform[key], smooth[key]);
    gl.uniform1f(uniform.beat, Math.min((now - born) / 1000, 10));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return out;
  };
}
