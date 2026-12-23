// collage-reel round things: a barrel, a can, a drum or a mug that really turns. Its skin is a picture that goes once
// around it (left to right = all the way round, the middle faces the front; top to bottom = top to bottom). Its shape is a
// list of [height from 0 to 1, radius as a share of the height]. What comes out is a paper cut-out with a white rim, drawn
// new for every angle: `turn` spins it, `pitch` tips its lid towards the camera.
import { clamp, lerp, smooth, mk, rgb, noise1, PAL } from './paper.js';

// a wooden barrel, measured from a photo of 1902
export const BARREL = [[0, 0.217], [0.083, 0.226], [0.167, 0.234], [0.25, 0.241], [0.333, 0.248], [0.417, 0.252], [0.5, 0.246], [0.583, 0.238], [0.667, 0.222], [0.75, 0.205], [0.833, 0.185], [0.917, 0.163], [1, 0.142]];
const SKINS = new Map(), RAD = Math.PI / 180;
function skinOf(id, im) { // the picture in grey, small enough to keep
  if (SKINS.has(id)) return SKINS.get(id); const w = 1080, h = Math.round((w * im.height) / im.width), c = mk(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h); for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11; const q = { g, w, h }; SKINS.set(id, q); return q;
}
export const widest = (shape = BARREL) => Math.max(...shape.map((p) => p[1]));
const radiusAt = (shape, h) => { let i = 1; while (i < shape.length - 1 && shape[i][0] < h) i++; const [a, r] = shape[i - 1], [b, s] = shape[i]; return lerp(r, s, clamp((h - a) / (b - a || 1))); };

// H = its height in pixels. The canvas is symmetric around the middle of the thing, with `pad` pixels to spare.
export function roundThing(im, id, H, { shape = BARREL, turn = 0, pitch = 0, rim = 7, pad = 30, seed = 1, dots = 0.5, screen = 7, bright = 1, light = -32, ink = PAL.ink, paper = PAL.cream, rimColour = PAL.white, lid = true, plain = null } = {}) {
  const S = skinOf(id, im), N = 96, R = new Float32Array(N + 2), sp = Math.sin(pitch * RAD), cp = Math.max(0.2, Math.cos(pitch * RAD)), as = Math.abs(sp); for (let i = 0; i <= N + 1; i++) R[i] = radiusAt(shape, Math.min(1, i / N)) * H;
  const rad = (h) => { const u = clamp(h) * N, i = Math.floor(u); return R[i] + (R[i + 1] - R[i]) * (u - i); }, r0 = R[0], r1 = R[N], rm = Math.max(...R), yt = -0.5 * H * cp, yb = 0.5 * H * cp, hw = Math.ceil(rm + 2), hh = Math.ceil(Math.max(-yt + r0 * as, yb + r1 * as) + 2), w = hw * 2, h = hh * 2, body = mk(w, h), bx = body.getContext('2d', { willReadFrequently: true }), out = bx.createImageData(w, h), d = out.data;
  const I = rgb(ink), P = rgb(paper), f = (2 * Math.PI) / screen, ca = Math.cos(0.62), sa = Math.sin(0.62), soft = 1.3 / screen + 0.09, ct = Math.cos(turn * RAD), st = Math.sin(turn * RAD), la = light * RAD, nz = noise1('lid' + id), pl = plain ? rgb(plain) : null;
  const pick = (u, v) => { const X = (((u % 1) + 1) % 1) * S.w, Y = clamp(v, 0, 0.9999) * (S.h - 1), i = Math.floor(X), j = Math.floor(Y), fx = X - i, fy = Y - j, i2 = (i + 1) % S.w, a = S.g[j * S.w + (i % S.w)], b = S.g[j * S.w + i2], c = S.g[(j + 1) * S.w + (i % S.w)], e = S.g[(j + 1) * S.w + i2]; return ((a + (b - a) * fx) * (1 - fy) + (c + (e - c) * fx) * fy) / 255; };
  for (let py = 0; py < h; py++) { const y = py - hh; for (let px = 0; px < w; px++) { const x = px - hw; if (Math.abs(x) > rm) continue; let k = y / (H * cp) + 0.5, r = 0, cc = 0; for (let n = 0; n < (as > 0.02 ? 6 : 1); n++) { r = rad(k); const s = x / r; cc = Math.abs(s) < 1 ? Math.sqrt(1 - s * s) : 0; k = (y - r * cc * sp) / (H * cp) + 0.5; } r = rad(k); let v;
      if (k >= 0 && k <= 1 && Math.abs(x) <= r) { const th = Math.asin(clamp(x / r, -1, 1)), lam = Math.max(0, Math.cos(th - la)); v = (pl ? 0.62 + 0.38 * pick(th / (2 * Math.PI) + turn / 360 + 0.5, k) : pick(th / (2 * Math.PI) + turn / 360 + 0.5, k)) * (0.26 + 1.12 * Math.pow(lam, 1.15)) * 1.18 * bright * (1 - 0.35 * smooth(0.9, 1, Math.abs(x / r))); }
      else { const top = sp > 0, re = top ? r0 : r1, ex = x / re, ey = (y - (top ? yt : yb)) / (re * as || 1e-6), q = ex * ex + ey * ey; if (!lid || q > 1 || as < 0.03) continue; const a = ex * ct - ey * st, b = ex * st + ey * ct, e = Math.sqrt(q), plank = Math.abs(((b * 2.5 + 0.5) % 1 + 1) % 1 - 0.5); v = (0.36 + 0.5 * pick(0.72 + a * 0.13 + Math.floor(b * 2.5 + 0.5) * 0.07, 0.05 + 0.13 * (0.5 + 0.5 * b))) * (plank > 0.46 ? 0.45 : 1) * (0.86 + 0.14 * nz(b * 30)) * bright; if (e > 0.87) v = e < 0.9 ? 0.12 : v * 1.35; else v *= 0.72 + 0.3 * smooth(-0.9, 0.7, ey - ex * 0.4); }
      const dk = 1 - clamp(v), kk = Math.cos(px * ca * f - py * sa * f) * Math.cos(px * sa * f + py * ca * f), hard = smooth(-soft, soft, dk - (0.5 - 0.46 * kk)), m = clamp(lerp(dk, hard, dots * (dk > 0.94 ? 0.35 : dk < 0.05 ? 0.4 : 1))), i = (py * w + px) * 4; for (let j = 0; j < 3; j++) d[i + j] = lerp(pl ? pl[j] : P[j], I[j], m * (pl ? 0.55 : 1)); d[i + 3] = 255; } }
  bx.putImageData(out, 0, 0);
  // the outline with its paper rim: the same snips at every angle, so only the skin moves
  const c = mk(w + pad * 2, h + pad * 2), g = c.getContext('2d'), nr = noise1(seed + ':rim'), Q = [], K = 18; for (let i = 0; i <= K; i++) { const a = Math.PI + (Math.PI * i) / K; Q.push([r0 * Math.cos(a), yt + r0 * as * Math.sin(a)]); } for (let i = 1; i <= 14; i++) Q.push([rad(i / 14), yt + (yb - yt) * (i / 14)]); for (let i = 1; i <= K; i++) { const a = (Math.PI * i) / K; Q.push([r1 * Math.cos(a), yb + r1 * as * Math.sin(a)]); } for (let i = 13; i >= 1; i--) Q.push([-rad(i / 14), yt + (yb - yt) * (i / 14)]);
  if (rim > 0) { g.fillStyle = g.strokeStyle = rimColour; g.lineJoin = 'round'; g.beginPath(); Q.forEach(([a, b], i) => { const L = Math.hypot(a, b) || 1, o = rim * 0.35 * nr(i * 1.3); g[i ? 'lineTo' : 'moveTo'](pad + hw + a + (a / L) * o, pad + hh + b + (b / L) * o); }); g.closePath(); g.lineWidth = rim * 2; g.stroke(); g.fill(); }
  g.drawImage(body, pad, pad); return c;
}

// the part of the story kit: s.round('skin', [x, y, height, turn], { spin, turn, pitch })
export const roundKit = ({ need, images, fitRes, ease, stepOf, S, P }) => ({
  round(id, pos, o = {}) {
    const im = need(images, id, 'photo'), H = pos[2], shape = o.shape ?? P.shapes?.[id] ?? BARREL, w = 2 * widest(shape) * H, res = fitRes(w, H, o.res ?? 150), e = this.el('round', [pos[0], pos[1], w, pos[3] ?? 0], { how: 'slide', ...o, lift: o.lift ?? 0.26 }, { h: H, res, photo: id }), T = [], tw = (L, when, by, over = 0.6, es = 'inout') => L.push({ k0: stepOf(this.when(when)), n: Math.max(1, Math.round(over * (1 / S))), by, es });
    const sum = (L, k) => L.reduce((a, q) => a + q.by * ease[q.es](clamp((k - q.k0) / q.n)), 0), PT = [], sf = o.spin ? [].concat(o.spin) : null, sa = sf ? stepOf(this.when(sf[1] ?? 0)) : 0, sb = sf ? stepOf(sf[2] != null ? this.when(sf[2]) : this.t1 + 1) : 0;
    e.turnAt = (k) => (o.turn ?? 0) + sum(T, k) + (sf ? sf[0] * S * clamp(k - sa, 0, sb - sa) : 0); e.pitchAt = (k) => (o.pitch ?? 0) + sum(PT, k);
    e.tex = (k) => { const a = ((Math.round(e.turnAt(k) / 6) * 6) % 360 + 360) % 360, p = Math.round(e.pitchAt(k) / 4) * 4, key = `round:${id}:${H.toFixed(2)}:${a}:${p}:${o.plain ?? ''}:${o.bright ?? ''}`; return { key, build: () => roundThing(im, id, H * res, { shape, turn: a, pitch: p, rim: (o.rim ?? 0.06) * res, pad: 34, seed: id, screen: 6 * (res / 120), bright: o.bright, plain: o.plain, dots: o.dots }) }; };
    e.turn = (when, by, over, es) => { tw(T, when, by, over, es); const t = this.when(when); this.ev(t, t + (over ?? 0.6)); return e; }; e.pitch = (when, by, over, es) => (tw(PT, when, by, over, es), e);
    // roll it along the wall: it turns as far as it travels, and the side we see goes the way it rolls
    e.roll = (when, [dx, dy = 0], over = 1, es = 'inout') => { const a = e.rot * RAD, far = dx * Math.cos(a) + dy * Math.sin(a); tw(T, when, -(far / (widest(shape) * H)) * (180 / Math.PI), over, es); this.move(e, when, { dx, dy, sound: false }, over, es); this.cue(this.when(when), 'roll', o.db ?? -4, { dur: over }); return e; };
    this.life(e, { ...o, turn: null }); return e;
  },
});
