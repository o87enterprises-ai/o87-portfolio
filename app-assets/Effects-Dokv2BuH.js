import{r as s,u as c,a as f,j as o,V as n,U as r}from"./index-CQ0dzWUr.js";import{E as m,B as p,C as v,a as h}from"./index-5OePMxqJ.js";const d=`
uniform vec2 uHole; uniform float uPull, uAsp;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec2 d = uv - uHole; d.x *= uAsp;
  float r = length(d);
  float w = uPull * exp(-r * 2.2);
  if (w < 0.003) { outputColor = inputColor; return; }
  float a = w * 2.4, c = cos(a), s = sin(a);
  vec2 dt = vec2(c * d.x - s * d.y, s * d.x + c * d.y);            // twist: the nearer to the hole, the more it has swung round
  vec4 acc = vec4(0.0); float tot = 0.0;
  for (int i = 0; i < 12; i++) {                                    // smear along the line to the hole: content is stretched into streaks
    float f = float(i) / 11.0;
    float k = 1.0 + w * (1.6 + 4.0 * f);                            // sampled from further out (so it looks drawn in), more so along the streak
    vec2 q = uHole + vec2(dt.x / uAsp, dt.y) * k;
    float wt = 1.0 - f * 0.55;
    acc += texture2D(inputBuffer, clamp(q, 0.001, 0.999)) * wt; tot += wt;
  }
  vec4 col = acc / tot;
  col.rgb *= 1.0 - uPull * smoothstep(0.16, 0.0, r) * 0.9;           // the event horizon: nothing comes back out
  outputColor = vec4(col.rgb, inputColor.a);
}`;class w extends h{constructor(){super("PullEffect",d,{uniforms:new Map([["uHole",new r(new n(.5,.5))],["uPull",new r(0)],["uAsp",new r(1)]])})}}function C({u:e}){const u=s.useRef(null),l=s.useRef(null),t=s.useMemo(()=>new w,[]),a=c(i=>i.size);return f(()=>{u.current&&(u.current.intensity=.55+e.uWarp.value*1.4+e.uFlash.value*2),l.current&&l.current.offset.set(4e-4+e.uWarp.value*.006,4e-4+e.uWarp.value*.006),t.uniforms.get("uHole").value.copy(e.uHole.value),t.uniforms.get("uPull").value=e.uPull.value,t.uniforms.get("uAsp").value=a.width/a.height}),o.jsxs(m,{multisampling:0,enableNormalPass:!1,children:[o.jsx("primitive",{object:t}),o.jsx(p,{ref:u,mipmapBlur:!0,intensity:.55,luminanceThreshold:.55,luminanceSmoothing:.3,radius:.7}),o.jsx(v,{ref:l,offset:new n(4e-4,4e-4),radialModulation:!1,modulationOffset:0})]})}export{C as default};
