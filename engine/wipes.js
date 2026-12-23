// collage-reel wipes: ways from one scene to the next that are made of things. A scene picks one with next: 'tide' or
// next: ['roll', 'skin']. They are painted over the finished picture, so any scene can follow any other.
//   curtain  a waterfall of blue paper comes down in front of the lens          tide   waves rise, fill the frame and sink
//   erase    a blackboard eraser rubs the old picture away                      roll   a round thing rolls over it: ['roll', 'skin id']
//   iris     closes to a small circle on a spot, slides to another one and opens there: ['iris', [x, y], [x, y]]   flip  the picture is a card and turns over
//   snip     scissors cut the old picture in two: ['snip', 'blade a', 'blade b']         slam  a riveted steel plate drops and falls on
//   black    a plain cut without a sound, for a scene that starts in the dark
import { clamp, lerp, smooth, mk, rng, noise1, tear, wear, grain, cutout, PAL } from './paper.js';
import { waterPaper, waveShape, stripShape, WATER } from './water.js';
import { roundThing, widest, BARREL } from './round.js';
import { felt, pen } from './desk.js';

// seconds before and after the cut, the sound and when it starts
export const WIPES = {
  curtain: { before: 0.4, after: 0.4, sound: 'splash', at: -0.3 }, tide: { before: 0.5, after: 0.5, sound: 'wave', at: -0.5 }, erase: { before: 0, after: 0.66, sound: 'erase', at: 0 }, roll: { before: 0, after: 0.75, sound: 'roll', at: 0 },
  iris: { before: 0.42, after: 0.4, sound: 'whoosh', at: -0.38 }, flip: { before: 0.15, after: 0.17, sound: 'slide', at: -0.12 }, snip: { before: 0, after: 0.8, sound: 'scissors', at: 0 }, slam: { before: 0.12, after: 0.5, sound: 'clang', at: -0.01 }, black: { before: 0, after: 0, sound: null, at: 0 },
};

export function makeWipes({ W, H, wide, P, images, cuts }) {
  const K = new Map(), keep = (k, f) => { if (!K.has(k)) K.set(k, f()); return K.get(k); }, col = P.water ?? WATER, unit = W / (wide ? 16 : 9), a = mk(W, H), ax = a.getContext('2d'), dark = PAL.board, black = '#07090a';
  const shade = (x, blur, y = 0, k = 0.6) => { x.shadowColor = `rgba(4,7,10,${k})`; x.shadowBlur = blur; x.shadowOffsetY = y; };
  const D = {
    curtain(x, d) {
      const n = wide ? 9 : 6, v = 3.4 * H, len = 1.36 * H, r = rng('curtain'); for (let j = 0; j < 2; j++) for (let i = 0; i < n + j; i++) { const w = (W / n) * 1.5, q = (i * 3 + j) % 4, s = keep(`cur${j}${q}`, () => { const Q = rng(`cur${j}${q}`), sw = w * 0.5, sh = len * 0.5; return tear(waterPaper(sw, sh, [[2, 1, 3, 2], [3, 4, 2, 5]][j][q], `cur${j}${q}`, { down: true, colours: col, streaks: 1.4 }), { pad: 14, seed: `cur${j}${q}`, amp: 5, white: 8, shape: stripShape(sw, sh, Q) }); }), y = H / 2 + v * d + r.range(-0.15, 0.15) * H, X = ((i + (j ? 0 : 0.5)) / n) * W + r.range(-0.1, 0.1) * w; x.save(); shade(x, 26, 6, 0.55); x.translate(X, y); x.rotate(r.range(-0.012, 0.012)); x.drawImage(s, -s.width, -s.height, s.width * 2, s.height * 2); x.restore(); }
    },
    tide(x, d) {
      const n = wide ? 5 : 8, w = W * 1.36, h = (H / n) * 2.3; for (let j = 0; j < n; j++) { const s = keep('tide' + j, () => { const W2 = w * 0.6, H2 = h * 0.6, q = waveShape(W2, H2, { amp: H * 0.011, len: W2 / (wide ? 6 : 3.4) * (0.9 + 0.2 * (j % 3)), phase: j * 0.37 }); return tear(waterPaper(W2, H2, [2, 3, 1, 4, 2, 0, 3, 1][j], 'tide' + j, { colours: col }), { pad: 16, seed: 'tide' + j, amp: 5, white: 13, shape: q.shape, sides: q.sides }); }), full = (H * j) / n - H * 0.055; let y; if (d < 0) { const u = clamp((d + 0.5 - j * 0.018) / 0.36); y = lerp(H * 1.06, full, 1 - Math.pow(1 - u, 2.4)); } else { const u = clamp((d - 0.05 - (n - 1 - j) * 0.016) / 0.33); y = full + H * 1.2 * u * u; } if (y > H * 1.08) continue; const X = W / 2 + Math.sin(d * 5.2 + j * 1.8) * W * 0.05 * (j % 2 ? 1 : -1); x.save(); shade(x, 24, -4, 0.5); x.drawImage(s, X - w / 2 - 26, y - 26, s.width / 0.6, s.height / 0.6); x.restore(); }
    },
    erase(x, d, old) {
      const u = clamp(d / 0.58), rows = wide ? 4 : 6, L = Array.from({ length: rows + 1 }, (_, i) => [i % 2 ? W * 1.08 : -W * 0.08, lerp(-H * 0.01, H * 1.01, i / rows)]), lw = (H / rows) * 1.92; ax.globalCompositeOperation = 'source-over'; ax.clearRect(0, 0, W, H); ax.drawImage(old(), 0, 0); ax.globalCompositeOperation = 'destination-out'; ax.globalAlpha = 0.45; pen(ax, L, u, { colour: '#000', width: lw * 1.16 }); ax.globalAlpha = 1; const at = pen(ax, L, u, { colour: '#000', width: lw }); ax.globalCompositeOperation = 'source-over'; x.drawImage(a, 0, 0);
      if (u < 1) { const s = keep('felt', () => felt(unit * 3.4, unit * 1.45)), go = Math.floor(u * rows) % 2 ? -1 : 1; x.save(); shade(x, 40, 22, 0.65); x.translate(at[0], at[1]); x.rotate(go * 0.16 + Math.sin(d * 40) * 0.05); x.drawImage(s, -s.width / 2, -s.height / 2); x.restore(); }
    },
    roll(x, d, old, [, id, o = {}]) {
      const shape = P.shapes?.[id] ?? BARREL, u = clamp(d / 0.75), side = wide ? H : W, L = side * (o.size ?? 1.24), R = widest(shape) * L, far = (wide ? W : H) + R * 2.3, at = -R * 1.15 + far * (0.86 * u + 0.14 * u * u), turn = Math.round((-(at / R) * 180) / Math.PI / 4) * 4, im = images[id]; if (!im) throw new Error(`next: ['roll', '${id}'] needs a photo called "${id}" that goes around the thing`);
      x.save(); x.beginPath(); if (wide) x.rect(at, 0, W * 3, H); else x.rect(0, at, W, H * 3); x.clip(); x.drawImage(old(), 0, 0); x.restore(); const s = roundThing(im, id, L, { shape, turn, rim: unit * 0.07, pad: 40, screen: 8, seed: id }); x.save(); shade(x, 60, 0, 0.75); if (wide) { x.shadowOffsetX = 34; x.translate(at, H / 2); } else { x.shadowOffsetY = 34; x.translate(W / 2, at); x.rotate(Math.PI / 2); } x.drawImage(s, -s.width / 2, -s.height / 2); x.restore();
    },
    iris(x, d, old, [, p = [0, 0], q = [0, 0]]) {
      const big = Math.hypot(W, H) * 0.62, r0 = Math.sqrt(W * H) * 0.115, r = r0 + (big - r0) * Math.pow(clamp(d < 0 ? -d / 0.42 : (d - 0.1) / 0.3), 1.3), m = smooth(0, 0.13, d), cx = W / 2 + lerp(p[0], q[0], m) * unit, cy = H / 2 - lerp(p[1], q[1], m) * unit, nz = noise1('iris'), Q = []; if (d >= 0.4) return; for (let i = 0; i < 90; i++) { const g = (i / 90) * 2 * Math.PI, k = r + Math.min(r * 0.2, 13) * nz(i * 0.7) + Math.min(r * 0.12, 7) * nz(i * 2.3 + 40); Q.push([cx + Math.cos(g) * k, cy + Math.sin(g) * k]); }
      x.save(); shade(x, 34, 8, 0.7); x.fillStyle = black; x.beginPath(); x.rect(-60, -60, W + 120, H + 120); if (r > 2) { x.moveTo(...Q[0]); for (const z of Q.slice(1)) x.lineTo(...z); x.closePath(); } x.fill('evenodd'); x.restore(); if (r > 2) { x.save(); x.strokeStyle = PAL.white; x.lineJoin = 'round'; x.lineWidth = Math.min(9, 2 + r * 0.05); x.beginPath(); Q.forEach((z, i) => x[i ? 'lineTo' : 'moveTo'](z[0], z[1])); x.closePath(); x.stroke(); x.restore(); }
    },
    flip(x, d) {
      ax.globalCompositeOperation = 'source-over'; ax.drawImage(x.canvas, 0, 0); const s = Math.max(0.03, d < 0 ? Math.cos(((d + 0.15) / 0.15) * Math.PI * 0.5) : Math.sin(clamp(d / 0.17) * Math.PI * 0.5)); x.fillStyle = dark; x.fillRect(0, 0, W, H); x.save(); shade(x, 70, 30, 0.8); x.translate(W / 2, H / 2); x.rotate((d < 0 ? 1 : -1) * 0.05 * (1 - s)); x.scale(s, 1 - 0.07 * (1 - s)); x.drawImage(a, -W / 2, -H / 2); x.restore();
    },
    snip(x, d, old, [, ia, ib]) {
      const y1 = H * 0.44, y2 = H * 0.55, u = clamp(d / 0.36), v = clamp((d - 0.32) / 0.46), g = v * v, f = old(), line = (X) => lerp(y2, y1, X / W), tip = lerp(W * 1.02, -W * 0.05, u);
      for (const s of [-1, 1]) { x.save(); x.translate(W, H / 2); x.rotate(-s * (0.012 * u + 0.5 * g)); x.translate(-W, -H / 2); x.translate(0, s * (2.5 * u + H * 0.78 * g)); shade(x, 36, 12, 0.6); x.beginPath(); if (s < 0) { x.moveTo(-9, -9); x.lineTo(W + 9, -9); x.lineTo(W + 9, y1); x.lineTo(-9, y2); } else { x.moveTo(-9, y2); x.lineTo(W + 9, y1); x.lineTo(W + 9, H + 9); x.lineTo(-9, H + 9); } x.closePath(); x.fillStyle = PAL.white; x.fill(); x.shadowColor = 'transparent'; x.clip(); x.drawImage(f, 0, 0); x.restore(); }
      if (cuts[ia] && cuts[ib] && u < 1) { const L = wide ? W * 0.44 : W * 0.86, k = 0.62, open = 9 * Math.abs(Math.sin(d * 21)) + 1, T = [ia, ib].map((id) => keep('snip' + id, () => cutout(cuts[id], L, { pad: 20, rim: 5, id, seed: id, pitch: 6 }))); x.save(); x.translate(tip + L * (1 - k) * 0.2, line(tip)); x.rotate(Math.atan2(y1 - y2, W) * 1); x.scale(-1, 1); T.forEach((c, i) => { const im = cuts[[ia, ib][i]], px = 620 / 1410 * L, py = ((193 / 450) * L * im.height) / im.width; x.save(); shade(x, 26, 16, 0.6); x.rotate(((i ? 1 : -1) * (P.snip ?? 1) * open * Math.PI) / 180); x.drawImage(c, -px - 20, -py - 20); x.restore(); }); x.restore(); }
    },
    slam(x, d) {
      const s = keep('plate', () => { const w = W * 0.55, h = H * 0.56, c = mk(w, h), g = c.getContext('2d'), r = rng('plate'); g.fillStyle = '#868d90'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.strokeStyle = r() < 0.5 ? `rgba(255,255,255,${r.range(0.03, 0.12)})` : `rgba(14,18,20,${r.range(0.03, 0.14)})`; g.lineWidth = r.range(0.5, 1.6); const y = r() * h, l = r.range(0.1, 0.6) * w, q = r() * w; g.beginPath(); g.moveTo(q, y); g.lineTo(q + l, y + r.range(-1, 1)); g.stroke(); } const m = w * 0.035, row = (y) => { g.fillStyle = 'rgba(10,14,16,0.5)'; g.fillRect(0, y + m * 0.9, w, 2.4); for (let q = m; q < w; q += m * 1.7) { const z = g.createRadialGradient(q - 1.6, y - 2, 0, q, y, m * 0.42); z.addColorStop(0, '#dfe5e7'); z.addColorStop(0.7, '#737b7e'); z.addColorStop(1, 'rgba(20,24,26,0.8)'); g.fillStyle = z; g.beginPath(); g.arc(q, y, m * 0.42, 0, 7); g.fill(); } }; for (const v of [0.02, 0.33, 0.66, 0.975]) row(h * v); wear(g, w, h, 'plate', { folds: 0, stains: 4, dark: 0.3 }); grain(g, w, h, 1, 'plate'); return c; });
      const y = d < 0 ? -H * 1.08 * Math.pow(-d / 0.12, 1.4) : d < 0.12 ? Math.sin(d * 190) * 12 * (1 - d / 0.12) : H * 1.12 * Math.pow((d - 0.12) / 0.36, 1.9); x.save(); shade(x, 60, 16, 0.8); x.translate(0, y); x.drawImage(s, -W * 0.02, -H * 0.03, W * 1.04, H * 1.06); x.restore();
    },
    black() {},
  };
  return { paint(x, next, d, old) { const [k] = next; x.save(); D[k](x, d, old, next); x.restore(); } };
}
