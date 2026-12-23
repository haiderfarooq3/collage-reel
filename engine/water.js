// collage-reel water: everything wet is torn paper. s.sea() is rows of strips that roll like the waves of an old theatre
// stage, s.falls() is a waterfall of strips that never stops coming down, s.foam() boils at its foot, s.spray() throws
// shreds at the lens. s.freeze('word') holds all the water of a scene still from that word on.
import { clamp, lerp, mk, rng, hash, drawCover, halftone, wear, grain, tear, PAL } from './paper.js';

export const WATER = ['#0b2239', '#154369', '#2568a0', '#4f94c8', '#9ccbea', '#edf4f7']; // deep to foam; piece.json "water" sets your own
const h01 = (a, b) => { let t = Math.imul(a ^ (b * 0x9e3779b1), 0x85ebca6b); t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };

// a sheet of water: blue paper with the streaks of the current, or (with im) a real photo of water printed in blue ink.
// tone 0 (deep) to 5 (foam); down: the streaks run from top to bottom
export function waterPaper(w, h, tone, seed, { im = null, down = false, colours = WATER, over = 0.3, streaks = 1 } = {}) {
  const c = mk(w, h), x = c.getContext('2d', { willReadFrequently: true }), r = rng(seed), base = colours[tone], lo = colours[Math.max(0, tone - 1)], hi = colours[Math.min(5, tone + 1)];
  if (im) { drawCover(x, im, c.width, c.height, { focus: [r.range(0.2, 0.8), r.range(0.3, 0.7)], zoom: r.range(1.1, 1.9), flip: r() < 0.5 }); halftone(c, { ink: lo, paper: hi, pitch: 6.4, dots: 0.6, contrast: 1.25, seed: 1 + (seed.length ?? seed) }); x.globalAlpha = over; } x.fillStyle = base; x.fillRect(0, 0, c.width, c.height); x.globalAlpha = 1;
  const W = c.width, H = c.height, L = down ? H : W, B = down ? W : H, n = Math.round((B / (down ? 5 : 9)) * streaks); x.lineCap = 'round';
  for (let i = 0; i < n; i++) { const a = r() * L, b = r() * B, l = L * r.range(0.06, 0.34), k = r.range(-0.04, 0.04) * B, up = r() < 0.55; x.strokeStyle = up ? hi : lo; x.globalAlpha = r.range(0.14, up ? 0.6 : 0.5); x.lineWidth = r.range(0.8, up ? 3.4 : 5); x.beginPath(); if (down) { x.moveTo(b, a); x.quadraticCurveTo(b + k * 2, a + l / 2, b + k, a + l); } else { x.moveTo(a, b); x.quadraticCurveTo(a + l / 2, b - Math.abs(k) * 3, a + l, b); } x.stroke(); } x.globalAlpha = 1;
  wear(x, W, H, seed, { folds: 1, stains: 1, dark: 0.1 }); grain(x, W, H, 0.7, seed); return c;
}
// the top edge of a wave strip: sharp crests, round valleys. Points in pixels, and which sides are torn
export function waveShape(W, H, { amp, len, phase = 0, top = null, step = 14 }) {
  const P = [], n = Math.max(8, Math.round(W / step)), y0 = top ?? amp * 1.5 + 6; for (let i = 0; i <= n; i++) { const X = 5 + ((W - 10) * i) / n, u = X / len + phase, s = Math.abs(Math.sin(Math.PI * u)), q = 0.62 * (1 - Math.pow(s, 0.8)) + 0.38 * (0.5 + 0.5 * Math.cos(2 * Math.PI * u * 0.5 + 1)); P.push([X, y0 + amp * (0.5 - q) * 2]); } P.push([W - 5, H - 5], [5, H - 5]); return { shape: P, sides: [...Array(n).fill('torn'), 'cut', 'cut', 'cut'] };
}
// a long strip of falling water: wavy torn sides, the lower end frayed like a torn ribbon
export function stripShape(W, H, r) { const P = [], n = Math.max(4, Math.round(H / (W * 0.8))), m = W * 0.1, wob = () => r.range(0.25, 1.5) * m, top = 8 + r() * m, low = H - 8 - Math.min(H * 0.24, W * 1.5); for (let i = 0; i <= n; i++) P.push([W - wob(), lerp(top, low, i / n)]); const f = 5; for (let i = 1; i < f; i++) P.push([W * (1 - i / f) + r.range(-0.3, 0.3) * (W / f), i % 2 ? lerp(low, H - 8, r.range(0.55, 1)) : lerp(low, H - 8, r.range(-0.25, 0.25))]); for (let i = n; i >= 0; i--) P.push([wob(), lerp(top, low, i / n)]); return P; }

// the outline of a small cloud: the outer edge of a handful of circles
const cloud = (W, q) => { const B = Array.from({ length: 8 }, (_, i) => { const a = ((i + q.range(-0.3, 0.3)) / 8) * 6.283; return [Math.cos(a) * q.range(0.2, 0.28) * W, Math.sin(a) * q.range(0.1, 0.16) * W, q.range(0.1, 0.165) * W]; }); return Array.from({ length: 54 }, (_, i) => { const g = (i / 54) * 6.283, c = Math.cos(g), s = Math.sin(g), d = Math.max(0.14 * W, ...B.map(([x, y, r]) => { const p = x * c + y * s, m = x * x + y * y - p * p; return p > 0 && m < r * r ? p + Math.sqrt(r * r - m) : 0; })); return [W / 2 + c * d, W / 2 + s * d]; }); };

export const waterKit = ({ images, V, P, wide, FW, FH, fitRes, stepOf, S, ease }) => {
  const col = P.water ?? WATER, pic = (o, d) => { const id = [].concat(o.print ?? P[d] ?? []); return id.map((q) => images[q]).filter(Boolean); }, quiet = { extra: true, bleed: true, quiet: true, loose: 0 };
  return {
    freeze(when) { this.still = this.when(when); this.ev(this.still, this.still + 0.2); return this; },
    // o.clock of the scene shifts the water in time: with clock: 'loop' it stands at the end of the film where it stood at the start
    wet(k) { const c = this.o.clock === 'loop' ? Math.ceil(V.duration / S - 1e-6) * S : this.o.clock ?? 0; return (this.still == null ? k * S : Math.min(k * S, Math.floor(this.still / S) * S)) - c; },
    // rows of waves. pos: [x, y of the first (farthest) row, width]. flow: units a second (minus = to the left)
    sea(pos, o = {}) {
      const [x, y, w0] = pos, n = o.rows ?? 4, gap = o.gap ?? 0.85, flow = o.flow ?? 0, life = Math.max(1, (o.life ?? this.t1 - this.t0) + 0.6), w = w0 + 1.4 + Math.abs(flow) * life, tones = o.tones ?? [2, 3, 1, 2, 0, 3, 1, 2], ims = pic(o, 'seaPhotos'), els = [], T = o.in == null ? null : this.when(o.in), G = o.out == null ? null : this.when(o.out);
      for (let i = 0; i < n; i++) { const h = (o.deep ?? 2.4) * (i === n - 1 ? o.last ?? 1 : 1), tone = tones[i % tones.length], res = fitRes(w, h, o.res ?? 95), v = o.v ?? 0, key = `sea:${this.name}:${w.toFixed(1)}:${h}:${i}:${tone}:${v}`, r = rng(key), len = (o.wave ?? 2.2) * r.range(0.85, 1.2) * res, amp = (o.amp ?? 0.2) * r.range(0.8, 1.2) * res, ph = r(), e = this.el('sea', [x, y - i * gap - h / 2, w, 0], { ...quiet, z: (o.z ?? 1) + i * (o.dz ?? 0.14), lift: 0.16, shadow: o.shadow ?? 0.5 }, { h, res }), dir = o.sway === 0 ? 0 : i % 2 ? 1 : -1, x0 = flow ? -Math.sign(flow) * (w - w0 - 1.4) / 2 : 0, t0 = this.t0;
        e.tex = () => ({ key, build: () => { const W = Math.round(w * res), H = Math.round(h * res), q = waveShape(W, H, { amp, len, phase: ph }); return tear(waterPaper(W, H, tone, key, { im: ims.length ? ims[i % ims.length] : null, colours: col, over: o.over }), { pad: 24, seed: key, amp: 0.05 * res, white: (o.white ?? 0.2) * res, shape: q.shape, sides: q.sides, rim: PAL.white }); } });
        e.mods.push((p, k) => { const t = this.wet(k), a = t * (o.pace ?? 0.55) * 2 * Math.PI + i * 1.9; p.x += x0 + flow * (1 + i * 0.05) * (t - t0) * (flow ? 1 : 0) + dir * (o.sway ?? 0.32) * Math.sin(a * 0.6); p.y += (o.bob ?? 0.11) * Math.sin(a) + (o.lift ? o.lift(t, i) : 0); });
        if (T != null) { const over = o.over1 ?? 0.6, d = i * (o.stagger ?? 0.05); e.from = T + d - 0.1; e.mods.push((p, k) => { const u = clamp((k * S - T - d) / over); if (u <= 0) { p.vis = false; return; } p.y -= (o.rise ?? FH * 0.6) * (1 - ease.out(u)); }); }
        if (G != null) { const over = o.outOver ?? 0.6; e.to = G + over + 0.3; e.mods.push((p, k) => { const u = clamp((k * S - G - (n - 1 - i) * 0.03) / over); p.y -= FH * 1.1 * u * u; if (u >= 1) p.vis = false; }); } els.push(e); }
      if (T != null) { this.ev(T, T + 0.6); if (o.sound !== false) this.cue(T, 'wave', -6); } return { els };
    },
    // a waterfall. pos: [x, y of the edge it falls from, width]; h: how deep; speed: units a second
    falls(pos, o = {}) {
      const [x, y, w] = pos, h = o.h ?? FH * 0.6, n = o.n ?? Math.max(3, Math.round(w / 0.92)), len = o.len ?? 6.4, speed = o.speed ?? 9, tones = o.tones ?? [2, 3, 1, 4, 2, 3, 0, 3], ims = pic(o, 'fallsPhotos'), els = [], r = rng(`${this.name}falls${o.seed ?? ''}`), T = o.in == null ? -1e9 : this.when(o.in), G = o.out == null ? 1e9 : this.when(o.out), fan = o.fan ?? 0.08;
      for (let i = 0; i < n; i++) { const lw = (w / n) * r.range(1.35, 1.75), lx = ((i + 0.5) / n - 0.5) * w, m = Math.ceil(h / (len * 0.78)) + 2, cyc = m * len * 0.78, off = r() * cyc, sp = speed * r.range(0.88, 1.14), z = (o.z ?? 1.2) + (i % 3) * 0.13 + i * 0.002; for (let j = 0; j < m; j++) { const v = (i * 2 + j) % 4, base = tones[i % tones.length], tone = j % 2 ? clamp(base + (i % 2 ? 1 : -1), 0, 4) : base, res = fitRes(lw, len, o.res ?? 95), key = `strip:${lw.toFixed(1)}:${len}:${tone}:${v}`, e = this.el('strip', [x + lx, y, lw, 0], { ...quiet, z, lift: 0.1, shadow: o.shadow ?? 0.42 }, { h: len, res });
          e.tex = () => ({ key, build: () => { const q = rng(key), W = Math.round(lw * res), H = Math.round(len * res); return tear(waterPaper(W, H, tone, key, { im: ims.length ? ims[v % ims.length] : null, down: true, colours: col, over: o.over, streaks: 1.6 }), { pad: 22, seed: key, amp: 0.05 * res, white: 0.085 * res, shape: stripShape(W, H, q), rim: PAL.white }); } });
          e.mods.push((p, k) => { const t = this.wet(k); if (k * S < T) { p.vis = false; return; } const d = (((off + j * len * 0.78 + sp * t) % cyc) + cyc) % cyc, below = d, open = clamp(below / len, 0.02, 1), end = G < 1e8 ? Math.max(0, k * S - G) * sp * 1.2 : 0, first = T > -1e8 ? (k * S - T) * sp * 1.3 : 1e9; if (below - len > h || below - len * 0.9 > first || (end && below - len < end - len)) { p.vis = false; return; } p.sy = open; p.z -= below * 0.002; p.y -= below - (open * len) / 2; const u = clamp((below - len / 2) / h, 0, 1.2); p.x += lx * fan * u * u + 0.05 * Math.sin(t * 7 + i * 2 + j); p.rot += 1.6 * Math.sin(i * 3.1 + j * 1.7); }); els.push(e); } }
      return { els };
    },
    // white torn paper that boils. pos: [x, y, width]
    foam(pos, o = {}) {
      const [x, y, w] = pos, n = o.n ?? Math.round(w * 1.5), r = rng(`${this.name}foam${o.seed ?? ''}${y}`), T = o.in == null ? -1e9 : this.when(o.in), G = o.out == null ? 1e9 : this.when(o.out), els = [];
      for (let i = 0; i < n; i++) { const s = r.range(0.7, 1.7) * (o.size ?? 1), v = i % 5, tone = r() < 0.12 ? 4 : 5, res = 90, key = `foam:${v}:${tone}`, e = this.el('foam', [x + ((i + 0.5) / n - 0.5) * w + r.range(-0.4, 0.4), y + r.range(-0.35, 0.35), s, r.range(-24, 24) + (r() < 0.5 ? 180 : 0)], { ...quiet, z: (o.z ?? 1.7) + r() * 0.3, lift: 0.14, shadow: 0.35 }, { h: s, res: 90 }), ph = r() * 9, hop = r.range(0.12, 0.5) * (o.hop ?? 1), sp = r.range(-26, 26);
        e.tex = () => ({ key, build: () => { const q = rng(key), W = 150; return tear(waterPaper(W, W, tone, key, { colours: col, streaks: 0.4 }), { pad: 18, seed: key, amp: 5, white: 13, shape: cloud(W, q), rim: PAL.white }); } });
        const k0 = s / (150 / 90); e.mods.push((p, k) => { const t = this.wet(k); if (k * S < T || k * S > G + 0.5) { p.vis = false; return; } const u = T > -1e8 ? ease.out(clamp((k * S - T) / 0.4)) : 1, g = G < 1e8 ? 1 - clamp((k * S - G) / 0.5) : 1; p.sx = p.sy = k0 * u * g; p.y += hop * Math.abs(Math.sin(t * 5.2 + ph)); p.x += 0.12 * Math.sin(t * 3.1 + ph * 2); p.rot += sp * 0.5 * Math.sin(t * 2.3 + ph); }); els.push(e); }
      return { els };
    },
    // the hit: a sheet of water as big as the frame breaks into shards that fly at the lens
    burst(when, o = {}) {
      const T = this.when(when), k0 = stepOf(T), r = rng(`${this.name}burst`), res = 62, bw = (o.w ?? FW * 1.12), bh = (o.h ?? FH * 1.12), W = bw * res, H = bh * res, nx = o.nx ?? (wide ? 6 : 4), ny = o.ny ?? (wide ? 4 : 6), C = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) C.push([((i + 0.5 + r.range(-0.38, 0.38)) / nx) * W, ((j + 0.5 + r.range(-0.38, 0.38)) / ny) * H]);
      C.forEach((c, i) => { let Q = [[0, 0], [W, 0], [W, H], [0, H]]; for (const [j, q] of C.entries()) { if (i === j) continue; const mx = (c[0] + q[0]) / 2, my = (c[1] + q[1]) / 2, nX = q[0] - c[0], nY = q[1] - c[1], side = (p) => (p[0] - mx) * nX + (p[1] - my) * nY, N = []; for (let a = 0; a < Q.length; a++) { const p = Q[a], b = Q[(a + 1) % Q.length], s1 = side(p), s2 = side(b); if (s1 <= 0) N.push(p); if (s1 * s2 < 0) { const u = s1 / (s1 - s2); N.push([lerp(p[0], b[0], u), lerp(p[1], b[1], u)]); } } Q = N; } if (Q.length < 3) return;
        const g = 12, xs = Q.map((p) => p[0]), ys = Q.map((p) => p[1]), x0 = Math.min(...xs) - g, y0 = Math.min(...ys) - g, x1 = Math.max(...xs) + g, y1 = Math.max(...ys) + g, tone = [1, 2, 3, 2, 0, 4, 2, 5][Math.floor(r() * 8)], key = `burst:${this.name}:${wide}:${i}`, e = this.el('burst', [((x0 + x1) / 2 - W / 2) / res, -((y0 + y1) / 2 - H / 2) / res, (x1 - x0) / res, 0], { ...quiet, z: (o.z ?? 2.1) + i * 0.012, lift: 0.3, shadow: 0.6 }, { h: (y1 - y0) / res, res }); e.from = T; e.to = T + 1.5;
        e.tex = () => ({ key, build: () => { const w = x1 - x0, h = y1 - y0; return tear(waterPaper(w, h, tone, key, { colours: col, streaks: 0.8 }), { pad: 24, seed: key, amp: 7, white: 11, shape: Q.map(([a, b]) => [a - x0, b - y0]), rim: PAL.white }); } });
        const a = Math.atan2(-(c[1] - H * 0.55), c[0] - W / 2) + r.range(-0.35, 0.35), f = r.range(0.7, 1.35) * (o.power ?? 13), vh = r.range(3, 13), sp = r.range(-260, 260), hold = o.hold ?? 1; e.mods.push((p, k) => { const d = (k - k0 - hold) * S; if (k < k0) { p.vis = false; return; } if (d <= 0) return; if (d > 1.25) { p.vis = false; return; } p.x += Math.cos(a) * f * d; p.y += Math.sin(a) * f * d - 7 * d * d; p.h += vh * d; p.rot += sp * d; p.rx += 1.1 * d * Math.sin(i); p.ry += 0.9 * d * Math.cos(i * 1.7); }); });
      this.ev(T, T + 0.8); return this;
    },
    // shreds of water thrown up from a spot, or (burst) in all directions and at the lens
    spray(when, pos, o = {}) {
      const T = this.when(when), [x, y, w = 2] = pos, n = o.n ?? 30, r = rng(`${this.name}spray${T}${x}`), g = o.gravity ?? 17; for (let i = 0; i < n; i++) { const s = r.range(0.22, 0.95) * (o.size ?? 1), v = i % 6, tone = o.tones ? o.tones[i % o.tones.length] : [2, 5, 3, 1, 4, 5, 2, 3][i % 8], key = `drop:${v}:${tone}`, t = T + r() * (o.over ?? 0.15), e = this.el('drop', [x + (r() - 0.5) * w, y, s, r.range(0, 360)], { ...quiet, z: (o.z ?? 1.9) + r() * 0.5, lift: 0.12, shadow: 0.4 }, { h: s, res: 90 }), a = o.burst ? r() * 6.283 : Math.PI / 2 + r.range(-0.75, 0.75) * (o.spread ?? 1), f = r.range(0.45, 1) * (o.power ?? 11), vx = Math.cos(a) * f, vy = Math.sin(a) * f, vh = o.burst ? r.range(2, 15) : r.range(0, 5), sp = r.range(-420, 420), k0 = stepOf(t), k1 = s / (120 / 90), life = o.life ?? 1.5; e.from = t; e.to = t + life + 0.2;
        e.tex = () => ({ key, build: () => { const q = rng(key), W = 120, flat = q.range(0.35, 0.9), m = 8; return tear(waterPaper(W, W, tone, key, { colours: col, streaks: 0.7 }), { pad: 16, seed: key, amp: 4, white: 9, shape: Array.from({ length: m }, (_, j) => { const b = (j / m) * 6.283, d = q.range(0.28, 0.47) * W; return [W / 2 + Math.cos(b) * d, W / 2 + Math.sin(b) * d * flat]; }), rim: PAL.white }); } });
        e.mods.push((p, k) => { const d = (k - k0 + 1) * S; if (d <= 0 || d > life) { p.vis = false; return; } p.sx = p.sy = k1; p.x += vx * d; p.y += vy * d - 0.5 * g * d * d; p.h += vh * d; p.rot += sp * d; p.rx += Math.sin(d * 8 + i); }); }
      this.ev(T, T + 0.5); if (o.sound !== false) this.cue(T, 'splash', o.db ?? -3, { big: o.burst ? 1 : 0.4 }); return this;
    },
  };
};
