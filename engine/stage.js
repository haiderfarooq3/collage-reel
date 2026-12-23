// collage-reel stage: the wall in real 3D. Every scrap is a plane with a picture on it, painted back to front by a real
// perspective camera, so moving the camera gives true parallax. Each scrap throws a shadow that gets wider and softer
// the higher it hangs, and goes out of focus when it is close to the lens. Units: 16 x 9 (wide) or 9 x 16 (tall) fill the
// frame at zoom 1, 120 pixels per unit.
import * as T from 'three';
import { clamp, rgb, PAL } from './paper.js';

export const D0 = 14; // how far the camera stands from the wall at zoom 1
const VERT = `uniform vec2 uSize, uGrow; uniform vec4 uCurl; varying vec2 vUv; varying vec3 vW; varying float vBend;
void main(){ vec2 q = position.xy * uGrow; vUv = q + 0.5; float d = clamp(dot(q, uCurl.yz) + 0.5, 0.0, 1.0); d = max(0.0, d - uCurl.w) / (1.0 - uCurl.w); vBend = uCurl.x * d; vec4 w = modelMatrix * vec4(q * uSize, uCurl.x * d * d, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = `uniform sampler2D map; uniform vec2 uTexel, uRepeat, uScreen; uniform float uBlur, uShadow, uAlpha, uFace, uLit; uniform vec3 uBack, uDark, uTint; uniform vec2 uSizeF; uniform vec4 uPool; varying vec2 vUv; varying vec3 vW; varying float vBend;
vec4 pick(vec2 u, float l){ vec2 s = step(vec2(0.0), u) * step(u, vec2(1.0)); return textureLod(map, u, l) * s.x * s.y; }
vec4 soft(vec2 u, float r){ vec2 a = dFdx(u) / uTexel, b = dFdy(u) / uTexel; float base = 0.5 * log2(max(max(dot(a, a), dot(b, b)), 1e-6));
  if (r < 0.7) { vec2 s = step(vec2(0.0), u) * step(u, vec2(1.0)); return texture2D(map, u, -0.35) * s.x * s.y; }
  vec4 c = vec4(0.0); float l = max(base, log2(r * 0.5)); for (int i = 0; i < 20; i++) { float k = float(i), an = k * 2.399963, q = sqrt((k + 0.5) / 20.0) * r; c += pick(u + vec2(cos(an), sin(an)) * q * uTexel, l); } return c / 20.0; }
void main(){
  if (uRepeat.x > 0.0) { vec4 c = texture2D(map, vUv * uRepeat); float p = mix(1.0, smoothstep(uPool.z * 1.3, uPool.z * 0.3, distance(vW.xy, uPool.xy)), uPool.w); gl_FragColor = vec4(c.rgb * mix(uDark, vec3(1.0), uLit * p), 1.0); return; }
  if (uRepeat.x < 0.0) { vec2 e = min(vUv, 1.0 - vUv) * uSizeF; vec4 c = texture2D(map, gl_FragCoord.xy / uScreen); gl_FragColor = vec4(c.rgb * (0.35 + 0.65 * smoothstep(0.0, 0.5, min(e.x, e.y))), 1.0); return; }
  vec4 c = soft(vUv, uBlur); if (c.a < 0.003) discard;
  if (uShadow > 0.0) { float a = c.a * uShadow; gl_FragColor = vec4(vec3(0.045, 0.03, 0.015) * a, a); return; }
  if (!gl_FrontFacing) c.rgb = uBack * c.a; float p = mix(1.0, smoothstep(uPool.z * 1.3, uPool.z * 0.3, distance(vW.xy, uPool.xy)), uPool.w);
  c.rgb *= uTint * uFace * (1.0 - clamp(vBend, -0.6, 1.6) * 0.2) * mix(uDark, vec3(1.0), uLit * p); gl_FragColor = c * uAlpha; }`;
const POST = `uniform sampler2D tex; uniform vec3 uVel; uniform vec2 uRes; uniform vec3 uTone; uniform vec4 uOnly; uniform float uFlash, uGrain, uSeed, uVig, uFade; varying vec2 vUv;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){ vec2 v = uVel.xy + (vUv - 0.5) * uVel.z; vec3 c = vec3(0.0); if (dot(v * uRes, v * uRes) < 2.0) c = texture2D(tex, vUv).rgb; else { float j = h(gl_FragCoord.xy); for (int i = 0; i < 28; i++) c += texture2D(tex, clamp(vUv + v * ((float(i) + j) / 28.0 - 0.5), vec2(0.001), vec2(0.999))).rgb; c /= 28.0; }
  if (uOnly.w > 0.0) { float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, smoothstep(0.02, 0.075, dot(c - l, uOnly.xyz))); }
  vec2 e = (vUv - 0.5) * vec2(1.0, uRes.y > uRes.x ? 0.82 : 1.0); c *= 1.0 - uVig * smoothstep(0.32, 0.86, length(e)); c = mix(c, c * c * (3.0 - 2.0 * c), 0.24); c *= uTone; c = c * (1.0 + 2.2 * uFlash); c = 1.0 - (1.0 - min(c, 1.0)) * (1.0 - uFlash * mix(vec3(0.96, 0.93, 0.86), vec3(0.93, 0.94, 0.95), uOnly.w)); c *= 1.0 - uFade; c += (h(gl_FragCoord.xy + uSeed * 17.0) - 0.5) * uGrain; gl_FragColor = vec4(c, 1.0); }`;

export function makeStage(W, H, { budget = 420e6 } = {}) {
  T.ColorManagement.enabled = false;
  const wide = W > H, FW = wide ? 16 : 9, FH = wide ? 9 : 16, PPU = W / FW;
  const R = new T.WebGLRenderer({ antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); R.outputColorSpace = T.LinearSRGBColorSpace; R.setPixelRatio(1); R.setSize(W, H, false); R.setClearColor(0x0d0b09, 1); R.autoClear = true;
  const cam = new T.PerspectiveCamera((2 * Math.atan(FH / 2 / D0) * 180) / Math.PI, W / H, 0.4, 200), scene = new T.Scene(), geo = new T.PlaneGeometry(1, 1, 14, 14), maxA = Math.min(8, R.capabilities.getMaxAnisotropy()), maxT = Math.min(4096, R.capabilities.maxTextureSize);
  const G = { uPool: { value: new T.Vector4(0, 0, 12, 0.3) }, uDark: { value: new T.Vector3(0.07, 0.07, 0.1) }, uLit: { value: 1 } };
  const rt = () => new T.WebGLRenderTarget(W, H, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, stencilBuffer: false, colorSpace: T.NoColorSpace }), main = rt(), other = rt();
  const post = new T.ShaderMaterial({ uniforms: { tex: { value: main.texture }, uVel: { value: new T.Vector3() }, uRes: { value: new T.Vector2(W, H) }, uFlash: { value: 0 }, uGrain: { value: 0.035 }, uSeed: { value: 0 }, uVig: { value: 0.42 }, uFade: { value: 0 }, uOnly: { value: new T.Vector4() }, uTone: { value: new T.Vector3(1.03, 1, 0.955) } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }', fragmentShader: POST, depthTest: false, depthWrite: false }), quad = new T.Scene(), qm = new T.Mesh(new T.PlaneGeometry(1, 1), post); qm.frustumCulled = false; quad.add(qm);

  // ---- textures: built when first needed, thrown away when the budget is full
  const TEX = new Map(); let used = 0, tick = 0, built = 0;
  function texture(key, build) {
    let q = TEX.get(key); if (q) { q.tick = tick; return q; }
    const c = build(); if (Math.max(c.width, c.height) > maxT) throw new Error(`texture ${key} is ${c.width}x${c.height}, more than ${maxT}`);
    const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.premultiplyAlpha = true; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = maxA; t.wrapS = t.wrapT = key.startsWith('board') ? T.RepeatWrapping : T.ClampToEdgeWrapping;
    q = { t, w: c.width, h: c.height, bytes: c.width * c.height * 5.4, tick, info: { crop: c.crop, w0: c.w0, h0: c.h0 } }; R.initTexture(t); c.width = c.height = 1; TEX.set(key, q); used += q.bytes; built++;
    if (used > budget) for (const [k, v] of [...TEX].sort((a, b) => a[1].tick - b[1].tick)) { if (used <= budget * 0.8 || v.tick >= tick - 1) break; drop(k); }
    return q;
  }
  const drop = (k) => { const v = TEX.get(k); if (v) { v.t.dispose(); used -= v.bytes; TEX.delete(k); } };

  // ---- meshes are kept in a pool: two per scrap (shadow and paper)
  const pool = []; let n = 0;
  const mat = () => new T.ShaderMaterial({ uniforms: { map: { value: null }, uTexel: { value: new T.Vector2() }, uRepeat: { value: new T.Vector2() }, uScreen: { value: new T.Vector2(W, H) }, uSizeF: { value: new T.Vector2() }, uSize: { value: new T.Vector2() }, uGrow: { value: new T.Vector2(1, 1) }, uCurl: { value: new T.Vector4(0, 1, 0, 0) }, uBlur: { value: 0 }, uShadow: { value: 0 }, uAlpha: { value: 1 }, uFace: { value: 1 }, uBack: { value: new T.Vector3() }, uTint: { value: new T.Vector3(1, 1, 1) }, ...G }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
  const take = () => { if (n === pool.length) { const m = new T.Mesh(geo, mat()); m.frustumCulled = false; pool.push(m); scene.add(m); } const m = pool[n]; m.visible = true; m.renderOrder = n++; return m; };
  const N = new T.Vector3(), LIGHT = new T.Vector3(-0.42, 0.5, 0.76).normalize(), back = rgb(PAL.cream).map((v) => (v / 255) * 0.93);

  // list: [{ q: texture, res, p: pose }] in paint order; pose: x, y (world units), z, h (height over its own layer), rot, rx, ry, sx, sy, curl, alpha, lift, hinge
  function draw(list, view, target) {
    for (const m of pool) m.visible = false; n = 0; const D = D0 / view.zoom; cam.position.set(view.x, view.y, D); cam.rotation.set(0, 0, (view.rot * Math.PI) / 180); cam.updateMatrixWorld();
    G.uPool.value.set(view.pool?.[0] ?? view.x - 1.5 / view.zoom, view.pool?.[1] ?? view.y + 1 / view.zoom, (view.pool?.[2] ?? 11) / (view.pool ? 1 : Math.max(0.8, view.zoom)), view.pool?.[3] ?? 0.34); G.uLit.value = view.lit ?? 1;
    const bd = take(), bu = bd.material.uniforms, bq = texture('board', view.board), bw = 60; bd.position.set(Math.round(view.x / 8) * 8, Math.round(view.y / 8) * 8, 0); bd.rotation.set(0, 0, 0); bd.scale.set(1, 1, 1); bu.map.value = bq.t; bu.uRepeat.value.set(bw / 8, bw / 8); bu.uSize.value.set(bw, bw); bu.uGrow.value.set(1, 1); bu.uCurl.value.set(0, 1, 0, 0);
    let shown = 0;
    for (const { q, res, p } of list) {
      const z = p.z + p.h, dz = Math.max(0.6, D - z), uw = q.w / res, uh = q.h / res, half = Math.hypot(uw * p.sx, uh * p.sy) / 2 + 0.6, vw = (FW / 2 / D0) * dz, vh = (FH / 2 / D0) * dz, rr = Math.hypot(vw, vh); if (z > D - 0.6 || Math.abs(p.x - view.x) > half + rr || Math.abs(p.y - view.y) > half + rr) continue; shown++;
      const lens = Math.max(0, Math.abs(z - (view.focus ?? 0.5)) - 0.9) * (view.aperture ?? 0.36) / dz * dz * 0.13, set = (m, blurU, sh) => { const u = m.material.uniforms, r = blurU * res; u.map.value = q.t; u.uTexel.value.set(1 / q.w, 1 / q.h); u.uRepeat.value.set(q.live ? -1 : 0, 0); u.uSize.value.set(uw, uh); u.uSizeF.value.set(uw * p.sx, uh * p.sy); u.uGrow.value.set(1 + (2.2 * r) / q.w, 1 + (2.2 * r) / q.h); u.uBlur.value = r; u.uShadow.value = sh; u.uCurl.value.set(...(p.curl ?? [0, 1, 0, 0])); return u; };
      const sh = p.h + p.lift, wall = p.shadow ?? 0.62;
      if (wall > 0 && p.alpha > 0.5) { const m = take(); set(m, 0.035 + sh * 0.2 + lens, (wall / (1 + 0.5 * sh)) * p.alpha); pose(m, p, uw, p.z); m.position.x += 0.035 + sh * 0.3; m.position.y -= 0.045 + sh * 0.4; }
      const m = take(), u = set(m, lens, 0); pose(m, p, uw, z); u.uAlpha.value = p.alpha; u.uBack.value.set(...back); N.set(0, 0, 1).applyEuler(m.rotation); u.uFace.value = p.rx || p.ry ? clamp(0.62 + (0.4 * Math.abs(N.dot(LIGHT))) / 0.76, 0.5, 1.12) : 1; const tint = p.tint ?? 1; u.uTint.value.set(tint, tint, tint);
    }
    R.setRenderTarget(target); R.clear(); R.render(scene, cam); R.setRenderTarget(null); return shown;
  }
  function pose(m, p, uw, z) { m.rotation.set(p.rx ?? 0, p.ry ?? 0, (p.rot * Math.PI) / 180, 'ZYX'); m.scale.set(p.sx, p.sy, 1); m.position.set(p.x, p.y, z); if (p.hinge) { const a = p.ry ?? 0, L = (p.hinge * p.sx) / 2, c = Math.cos((p.rot * Math.PI) / 180), s = Math.sin((p.rot * Math.PI) / 180), dx = -L + Math.cos(a) * L; m.position.x += dx * c; m.position.y += dx * s; m.position.z += Math.abs(Math.sin(a) * L); } }
  function finish(o = {}) { const u = post.uniforms; u.tex.value = main.texture; u.uVel.value.set(o.vx ?? 0, o.vy ?? 0, o.vz ?? 0); u.uFlash.value = o.flash ?? 0; u.uFade.value = o.fade ?? 0; u.uSeed.value = o.seed ?? 0; if (o.grain != null) u.uGrain.value = o.grain; if (o.only) { const q = rgb(o.only), l = q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11, v = q.map((a) => a - l), n = Math.hypot(...v) || 1; u.uOnly.value.set(v[0] / n, v[1] / n, v[2] / n, 1); } else u.uOnly.value.set(0, 0, 0, 0); u.uTone.value.set(...(o.tone ?? [1.03, 1, 0.955])); if (o.vig != null) u.uVig.value = o.vig; R.setRenderTarget(null); R.render(quad, cam); return R.domElement; }
  // the picture of another scene, as a texture for a print that opens like a door
  const inside = { t: other.texture, w: W, h: H, live: true };
  return { W, H, FW, FH, PPU, wide, canvas: R.domElement, texture, drop, begin: () => { tick++; }, draw: (list, view) => draw(list, view, main), drawInside: (list, view) => draw(list, view, other), inside, finish, stats: () => ({ textures: TEX.size, mb: Math.round(used / 1e6), built }),
    // where a point of the world lands on the screen, in pixels
    project: (x, y, z, view) => { const D = D0 / view.zoom, a = (-view.rot * Math.PI) / 180, dx = x - view.x, dy = y - view.y, k = (D0 / (D - z)) * PPU; return [W / 2 + (dx * Math.cos(a) - dy * Math.sin(a)) * k, H / 2 - (dx * Math.sin(a) + dy * Math.cos(a)) * k]; } };
}
