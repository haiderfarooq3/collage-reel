// collage-reel paper shop: every scrap on the wall is drawn here, on a canvas, from a seed. Same seed, same paper.
// Sizes come in as pixels. Every function returns a canvas with a see-through margin of `pad` pixels on all sides, so
// the renderer can blur a piece or its shadow past its own edge.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, u) => a + (b - a) * u;
export const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a || 1e-9)); return u * u * (3 - 2 * u); };
export function hash(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(seed) { let a = typeof seed === 'number' ? seed >>> 0 : hash(seed); const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.range = (lo, hi) => lo + (hi - lo) * f(); f.pick = (l) => l[Math.floor(f() * l.length) % l.length]; f.sign = () => (f() < 0.5 ? -1 : 1); return f; }
export function noise1(seed) { const h = typeof seed === 'number' ? seed : hash(seed), v = (i) => { let t = Math.imul((i | 0) ^ h, 0x27d4eb2d); t = Math.imul(t ^ (t >>> 15), 0x85ebca6b); return ((t ^ (t >>> 13)) >>> 0) / 4294967296; }; return (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(v(i), v(i + 1), u) * 2 - 1; }; }
export const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(w)); c.height = Math.max(2, Math.round(h)); return c; };
const cx2 = (c, read) => c.getContext('2d', read ? { willReadFrequently: true } : undefined);
export const rgb = (hex) => { const n = parseInt(String(hex).replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const mixHex = (a, b, u) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(lerp(v, q[i], u)).toString(16).padStart(2, '0')).join(''); };

export const PAL = { board: '#191713', cream: '#ebe4d4', news: '#e2d9c4', white: '#faf6ea', ink: '#1b1713', accent: '#c4211d', accentDark: '#7d1210', tape: '#d8bf7c' };

// ---- paper grain: one tile of fine noise and one of fibres, used on everything
let GRAIN = null;
function grainTile() {
  if (GRAIN) return GRAIN; const r = rng('grain'), S = 512, c = mk(S, S), x = cx2(c, true), im = x.createImageData(S, S), d = im.data, n = new Float32Array(S * S);
  for (let i = 0; i < n.length; i++) n[i] = r() + r() - 1;
  const at = (a, b) => n[((b + S) % S) * S + ((a + S) % S)];
  for (let y = 0; y < S; y++) for (let q = 0; q < S; q++) { const s = (at(q, y) + at(q + 1, y) + at(q, y + 1) + at(q + 1, y + 1)) * 0.3 + at(q, y) * 0.45, v = clamp(232 + s * 30, 0, 255), i = (y * S + q) * 4; d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255; }
  x.putImageData(im, 0, 0);
  for (let i = 0; i < 420; i++) { const a = r() * 6.28, l = 6 + r() * 22, px = r() * S, py = r() * S; x.strokeStyle = r() < 0.55 ? `rgba(90,70,40,${0.05 + r() * 0.12})` : `rgba(255,255,255,${0.15 + r() * 0.3})`; x.lineWidth = 0.5 + r() * 0.7; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l * 0.5 + r() * 5, py + Math.sin(a) * l * 0.5 + r() * 5, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
  return (GRAIN = c);
}
export function grain(x, w, h, amount = 0.8, seed = 1) { const r = rng(seed), p = x.createPattern(grainTile(), 'repeat'); x.save(); x.globalCompositeOperation = 'multiply'; x.globalAlpha = amount; x.translate(-r() * 512, -r() * 512); x.fillStyle = p; x.fillRect(0, 0, w + 512, h + 512); x.restore(); }
// folds, stains and wear, so big sheets are never flat
export function wear(x, w, h, seed, { folds = 1, stains = 2, dark = 0.16 } = {}) {
  const r = rng(seed + ':wear'); x.save();
  for (let i = 0; i < stains; i++) { const px = r() * w, py = r() * h, R = Math.max(w, h) * r.range(0.25, 0.6), g = x.createRadialGradient(px, py, 0, px, py, R), a = dark * r.range(0.4, 1); g.addColorStop(0, `rgba(96,66,24,${a})`); g.addColorStop(1, 'rgba(96,66,24,0)'); x.globalCompositeOperation = 'multiply'; x.fillStyle = g; x.fillRect(0, 0, w, h); }
  for (let i = 0; i < folds; i++) { const v = r() < 0.5, p = r.range(0.2, 0.8) * (v ? w : h), wd = r.range(8, 22), k = r.range(-0.03, 0.03); x.save(); x.globalCompositeOperation = 'source-over'; if (v) { x.translate(p, 0); x.transform(1, 0, k, 1, 0, 0); } else { x.translate(0, p); x.transform(1, k, 0, 1, 0, 0); x.rotate(-Math.PI / 2); x.scale(-1, 1); } const L = (v ? h : w) * 1.2, g = x.createLinearGradient(-wd, 0, wd, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.46, 'rgba(40,28,10,0.16)'); g.addColorStop(0.5, 'rgba(255,248,226,0.4)'); g.addColorStop(0.56, 'rgba(255,248,226,0.12)'); g.addColorStop(1, 'rgba(255,248,226,0)'); x.fillStyle = g; x.fillRect(-wd, -L * 0.1, wd * 2, L); x.restore(); }
  x.restore();
}

// ---- photos: warm black and white with a dot screen you can see
export function drawCover(x, img, w, h, { focus = [0.5, 0.5], zoom = 1, flip = false } = {}) { const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, s = Math.max(w / iw, h / ih) * zoom, sw = w / s, sh = h / s, sx = clamp(focus[0] * iw - sw / 2, 0, Math.max(0, iw - sw)), sy = clamp(focus[1] * ih - sh / 2, 0, Math.max(0, ih - sh)); x.save(); x.imageSmoothingQuality = 'high'; if (flip) { x.translate(w, 0); x.scale(-1, 1); } x.drawImage(img, sx, sy, sw, sh, 0, 0, w, h); x.restore(); return { sx: sx / iw, sy: sy / ih, sw: sw / iw, sh: sh / ih }; }
export function halftone(c, { pitch = 7, dots = 0.6, angle = 0.62, contrast = 1.12, gamma = 1, lift = 0, ink = PAL.ink, paper = PAL.cream, seed = 1, colour = false } = {}) {
  const x = cx2(c, true), w = c.width, h = c.height, im = x.getImageData(0, 0, w, h), d = im.data, hist = new Uint32Array(256); let n = 0;
  for (let i = 0; i < d.length; i += 28) if (d[i + 3] > 128) { hist[(d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) | 0]++; n++; }
  let lo = 0, hi = 255, s = 0; for (let i = 0; i < 256; i++) { s += hist[i]; if (s > n * 0.012) { lo = i; break; } } s = 0; for (let i = 255; i >= 0; i--) { s += hist[i]; if (s > n * 0.012) { hi = i; break; } } if (hi - lo < 40) { lo = Math.max(0, lo - 20); hi = Math.min(255, hi + 20); }
  const I = rgb(ink), P = rgb(paper), ca = Math.cos(angle), sa = Math.sin(angle), f = (2 * Math.PI) / pitch, nz = noise1(seed), soft = 1.3 / pitch + 0.09;
  const cu = new Float32Array(w), row = new Float32Array(w); for (let q = 0; q < w; q++) cu[q] = nz(q / 90) * 0.06;
  for (let y = 0; y < h; y++) { const rv = nz(y / 70 + 500) * 0.06, ys = y * sa * f, yc = y * ca * f;
    for (let q = 0; q < w; q++) { const i = (y * w + q) * 4; if (!d[i + 3]) continue;
      let g = clamp(((d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) - lo) / (hi - lo)); g = clamp((Math.pow(g, gamma) - 0.5) * contrast + 0.5 + lift);
      const k = Math.cos(q * ca * f - ys) * Math.cos(q * sa * f + yc), th = 0.5 - 0.46 * k, dk = 1 - g, hard = smooth(-soft, soft, dk - th);
      let v = lerp(dk, hard, dots * (dk > 0.94 ? 0.35 : dk < 0.05 ? 0.4 : 1)) * (0.97 + cu[q] + rv);
      if (colour) { const e = 1 + (0.5 - hard) * 0.2, G = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; for (let j = 0; j < 3; j++) { const sat = G + (d[i + j] - G) * 1.22; d[i + j] = clamp(((sat - 118) * 1.1 + 126) * e, 0, 255); } }
      else { v = clamp(v); d[i] = lerp(P[0], I[0], v); d[i + 1] = lerp(P[1], I[1], v); d[i + 2] = lerp(P[2], I[2], v); } } }
  x.putImageData(im, 0, 0); return c;
}

// ---- edges. A shape is a closed list of points; `sides` says which ones are torn ('torn') or cut straight ('cut').
export const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
function walk(pts, sides, { amp = 9, white = 11, seed = 1, step = 3 } = {}) {
  const A = noise1(seed + ':a'), B = noise1(seed + ':b'), D = noise1(seed + ':c'), O = [], N = [], n = pts.length; let s = 0, area = 0;
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; } const o = area > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1e-6, nx = (dy / L) * o, ny = (-dx / L) * o, kind = sides ? sides[i % sides.length] : 'torn', m = Math.max(1, Math.round(L / step));
    for (let j = 0; j < m; j++) { const u = j / m, X = p[0] + dx * u, Y = p[1] + dy * u; s += L / m;
      if (kind === 'torn') { const e = amp * (0.62 * A(s / 74) + 0.34 * A(s / 21 + 40) + 0.2 * A(s / 6.5 + 90)), w = white * (0.16 + 0.84 * Math.pow(0.5 + 0.5 * B(s / 46), 1.5)) + 1.6 * D(s / 5) + 1.2; O.push([X + nx * e, Y + ny * e]); N.push([X + nx * (e - w), Y + ny * (e - w)]); }
      else { const e = 0.9 * A(s / 120); O.push([X + nx * e, Y + ny * e]); N.push([X + nx * (e - 0.6), Y + ny * (e - 0.6)]); } } }
  return { outer: O, inner: N, dir: o };
}
export const trace = (x, P) => { x.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) x.lineTo(P[i][0], P[i][1]); x.closePath(); };
function hairs(x, P, seed, k = 1) { const r = rng(seed + ':h'), n = P.length; x.lineCap = 'round'; for (let i = 0; i < n; i += 1) { if (r() > 0.5 * k) continue; const p = P[i], a = r() * 6.283, l = 1.5 + r() * r() * 9; x.strokeStyle = `rgba(250,243,226,${0.25 + r() * 0.5})`; x.lineWidth = 0.5 + r() * 0.8; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l); x.stroke(); } }
// content (an opaque canvas) becomes a torn or cut piece, with a torn hole in it if `holes` has shapes
export function tear(content, { pad = 40, sides = null, amp = 9, white = 11, seed = 1, shape = null, holes = [], rim = PAL.white } = {}) {
  const w = content.width, h = content.height, c = mk(w + pad * 2, h + pad * 2), x = cx2(c), S = (shape ?? rect(amp * 0.9, amp * 0.9, w - amp * 1.8, h - amp * 1.8)).map(([a, b]) => [a + pad, b + pad]), E = walk(S, sides, { amp, white, seed }), torn = !sides || sides.includes('torn');
  const H = holes.map((q, i) => walk(q.map(([a, b]) => [a + pad, b + pad]).reverse(), null, { amp: amp * 0.8, white: white * 1.15, seed: `${seed}:hole${i}` }));
  // the white core of the paper
  x.save(); x.beginPath(); trace(x, E.outer); for (const q of H) trace(x, q.inner.map((p, i) => [q.outer[i][0], q.outer[i][1]])); x.clip('evenodd'); x.fillStyle = rim; x.fillRect(0, 0, c.width, c.height); grain(x, c.width, c.height, 1, seed + 'rim'); x.globalCompositeOperation = 'multiply'; x.strokeStyle = 'rgba(120,98,60,0.32)'; x.lineWidth = 2.2; for (const P of [E.inner, ...H.map((q) => q.inner)]) { x.beginPath(); trace(x, P); x.stroke(); } x.restore();
  // the printed face, set back from the tear
  const f = mk(c.width, c.height), y = cx2(f); y.drawImage(content, pad, pad); y.globalCompositeOperation = 'destination-in'; y.beginPath(); trace(y, E.inner); for (const q of H) trace(y, holeInner(q)); y.fill('evenodd');
  x.save(); x.shadowColor = 'rgba(40,26,8,0.5)'; x.shadowBlur = 2; x.shadowOffsetY = 0.6; x.drawImage(f, 0, 0); x.restore();
  if (torn) hairs(x, E.outer, seed, 1); for (const [i, q] of H.entries()) hairs(x, q.outer, seed + 'q' + i, 1.1);
  return c;
}
// around a hole the white core shows on the paper side of the tear, so the printed face starts further out
const holeInner = (q) => q.outer.map((p, i) => [2 * p[0] - q.inner[i][0], 2 * p[1] - q.inner[i][1]]);

export function sheet(w, h, colour, seed, { dots = 0, folds = 1, stains = 2, dark = 0.16, lines = 0 } = {}) { const c = mk(w, h), x = cx2(c), r = rng(seed); x.fillStyle = colour; x.fillRect(0, 0, w, h); if (dots) { x.fillStyle = `rgba(20,16,10,${dots})`; const p = 9; for (let y = 0; y < h; y += p) for (let q = (y / p) % 2 ? p / 2 : 0; q < w; q += p) { x.beginPath(); x.arc(q, y, p * 0.22 * (0.7 + 0.6 * (y / h)), 0, 7); x.fill(); } } if (lines) { x.strokeStyle = `rgba(60,70,90,${lines})`; for (let y = 24; y < h; y += 26) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y + r.range(-1, 1)); x.stroke(); } } wear(x, w, h, seed, { folds, stains, dark }); grain(x, w, h, 0.9, seed); return c; }

// an old photo print: dots, a cream border, soft corners, a little wear
export function photo(img, w, h, o = {}) {
  const { border = 0.028, seed = 1, colour = false, dots = 0.6, pitch = 7, focus, zoom, flip, contrast = 1.16, lift = 0.02, tint = null, vignette = 0.22 } = o, b = Math.round(border * Math.min(w, h) * 1.2), iw = Math.round(w - 2 * b), ih = Math.round(h - 2 * b), p = mk(iw, ih), px = cx2(p, true); const crop = drawCover(px, img, iw, ih, { focus, zoom, flip });
  halftone(p, { pitch, dots: colour ? 0.5 : dots, contrast, lift, seed, colour, paper: tint ?? PAL.cream }); if (vignette) { const g = px.createRadialGradient(iw / 2, ih / 2, Math.min(iw, ih) * 0.35, iw / 2, ih / 2, Math.hypot(iw, ih) * 0.56); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(18,12,4,${vignette})`); px.fillStyle = g; px.fillRect(0, 0, iw, ih); }
  const c = mk(w, h), x = cx2(c); x.fillStyle = tint ?? '#ece0c4'; x.fillRect(0, 0, w, h); x.drawImage(p, b, b); wear(x, w, h, seed, { folds: o.folds ?? 1, stains: 2, dark: 0.12 }); grain(x, w, h, 0.62, seed);
  const r = rng(seed + ':scr'); x.lineCap = 'round'; for (let i = 0; i < 9; i++) { x.strokeStyle = `rgba(248,238,214,${r.range(0.12, 0.4)})`; x.lineWidth = r.range(0.4, 1.3); const a = r() * w, q = r() * h; x.beginPath(); x.moveTo(a, q); x.lineTo(a + r.range(-26, 26), q + r.range(-60, 60)); x.stroke(); }
  c.crop = { ...crop, b: b / w, bh: b / h, iw: iw / w, ih: ih / h }; return c;
}

// ---- cut-outs: the outline is traced, simplified into snips and pasted on a cream rim of uneven width
function contours(img, S = 190) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = S / Math.max(iw, ih), w = Math.max(4, Math.round(iw * k)) + 4, h = Math.max(4, Math.round(ih * k)) + 4, c = mk(w, h), x = cx2(c, true); x.imageSmoothingQuality = 'high'; x.drawImage(img, 2, 2, w - 4, h - 4);
  const d = x.getImageData(0, 0, w, h).data, on = (a, b) => a >= 0 && b >= 0 && a < w && b < h && d[(b * w + a) * 4 + 3] > 110, val = (a, b) => (a < 0 || b < 0 || a >= w || b >= h ? 0 : d[(b * w + a) * 4 + 3]);
  // marching squares, then joined into loops
  const seg = new Map(), key = (p) => p[0].toFixed(3) + ',' + p[1].toFixed(3), it = (a, b, a2, b2) => { const p = val(a, b), q = val(a2, b2), u = clamp((110 - p) / (q - p || 1e-6), 0.02, 0.98); return [lerp(a, a2, u), lerp(b, b2, u)]; };
  for (let b = -1; b < h; b++) for (let a = -1; a < w; a++) { const m = (on(a, b) ? 8 : 0) | (on(a + 1, b) ? 4 : 0) | (on(a + 1, b + 1) ? 2 : 0) | (on(a, b + 1) ? 1 : 0); if (!m || m === 15) continue; const T = () => it(a, b, a + 1, b), R = () => it(a + 1, b, a + 1, b + 1), B = () => it(a, b + 1, a + 1, b + 1), L = () => it(a, b, a, b + 1);
    const E = { 1: [[L, B]], 2: [[B, R]], 3: [[L, R]], 4: [[R, T]], 5: [[L, T], [R, B]], 6: [[B, T]], 7: [[L, T]], 8: [[T, L]], 9: [[T, B]], 10: [[T, R], [B, L]], 11: [[T, R]], 12: [[R, L]], 13: [[R, B]], 14: [[B, L]] }[m]; for (const [p, q] of E) { const s = p(), e = q(); seg.set(key(s), [s, e]); } }
  const loops = []; while (seg.size) { const [k0, [s0, e0]] = seg.entries().next().value; seg.delete(k0); const P = [s0]; let e = e0; for (;;) { const n = seg.get(key(e)); P.push(e); if (!n) break; seg.delete(key(e)); e = n[1]; } if (P.length > 10) loops.push(P.map(([a, b]) => [(a - 2 + 0.5) / (w - 4), (b - 2 + 0.5) / (h - 4)])); }
  const size = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; s += p[0] * q[1] - q[0] * p[1]; } return Math.abs(s / 2); }; loops.sort((a, b) => size(b) - size(a)); return loops.filter((P, i) => i === 0 || size(P) > 0.004).map((P) => ({ P, s: size(P) }));
}
function simplify(P, tol) { const f = (a, b) => { let m = 0, k = -1; const [x1, y1] = P[a], [x2, y2] = P[b], L = Math.hypot(x2 - x1, y2 - y1) || 1e-9; for (let i = a + 1; i < b; i++) { const e = Math.abs((x2 - x1) * (y1 - P[i][1]) - (x1 - P[i][0]) * (y2 - y1)) / L; if (e > m) { m = e; k = i; } } return m > tol ? [...f(a, k), ...f(k, b)] : [P[a]]; }; const h = P.length >> 1; return P.length < 8 ? P : [...f(0, h), ...f(h, P.length - 1)]; }
const OUT = new Map();
export function outline(img, id) { if (id && OUT.has(id)) return OUT.get(id); const L = contours(img); if (id) OUT.set(id, L); return L; }
export function cutout(img, w, { pad = 40, rim = 7, seed = 1, colour = false, dots = 0.55, pitch = 7, contrast = 1.14, lift = 0.03, id = null, flip = false, rimColour = PAL.white, snip = 0.0045 } = {}) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, h = Math.round((w * ih) / iw), p = mk(w, h), px = cx2(p, true); px.imageSmoothingQuality = 'high'; if (flip) { px.translate(w, 0); px.scale(-1, 1); } px.drawImage(img, 0, 0, w, h); px.setTransform(1, 0, 0, 1, 0, 0); halftone(p, { pitch, dots: colour ? 0.45 : dots, contrast, lift, seed, colour });
  grain(px, w, h, 0.5, seed); px.globalCompositeOperation = 'destination-in'; if (flip) { px.translate(w, 0); px.scale(-1, 1); } px.drawImage(img, 0, 0, w, h); px.setTransform(1, 0, 0, 1, 0, 0); px.globalCompositeOperation = 'source-over';
  const c = mk(w + pad * 2, h + pad * 2), x = cx2(c), r = rng(seed + ':rim'), nz = noise1(seed + ':rn'), loops = outline(img, id);
  // the rim: straight snips, a little wider here and there
  x.fillStyle = rimColour; x.lineJoin = 'bevel'; x.strokeStyle = rimColour; if (rim > 0) for (const { P } of loops) { const Q = simplify(P, snip).map(([a, b]) => [(flip ? 1 - a : a) * w + pad, b * h + pad]); if (Q.length < 3) continue; x.beginPath(); trace(x, Q); x.fill(); for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; x.lineWidth = rim * 2 * (0.72 + 0.42 * (0.5 + 0.5 * nz(i * 0.7))); x.lineCap = i % 3 ? 'round' : 'square'; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); } }
  if (rim > 0) { x.save(); x.globalCompositeOperation = 'source-atop'; const g = mk(c.width, c.height), gx = cx2(g); gx.fillStyle = '#fff'; gx.fillRect(0, 0, g.width, g.height); grain(gx, g.width, g.height, 0.8, seed + 'r'); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 0.55; x.drawImage(tint(g, rimColour), 0, 0); x.restore(); }
  x.drawImage(p, pad, pad); return c;
}
const tint = (g, col) => { const x = cx2(g); x.globalCompositeOperation = 'multiply'; x.fillStyle = col; x.fillRect(0, 0, g.width, g.height); x.globalCompositeOperation = 'source-over'; return g; };
// the biggest outline of a cut-out as a hole shape, in pixels inside a box of w x h at (x, y)
export const silhouette = (img, id, x, y, w, h, flip) => { const P = simplify(outline(img, id)[0].P, 0.004); return P.map(([a, b]) => [x + (flip ? 1 - a : a) * w, y + b * h]); };

// ---- type
export const RANSOM = [['Anton', 1], ['Abril Fatface', 0.94], ['Alfa Slab One', 0.84], ['Bowlby One', 0.8], ['Oswald', 0.98, 700], ['Limelight', 0.92], ['Bevan', 0.82], ['Ultra', 0.78], ['Old Standard TT', 1.04, 700]];
export function ransomCard(ch, px, { seed = 1, look = null, font = null, pad = 26, pal = PAL } = {}) {
  const r = rng(seed), f = font ?? r.pick(RANSOM), size = Math.round(px * f[1] * r.range(0.94, 1.08)), LOOK = look ?? r.pick(['cream', 'ink', 'accent', 'news', 'ink', 'cream', 'white']), m = cx2(mk(8, 8)); m.font = `${f[2] ?? 400} ${size}px "${f[0]}"`; const q = m.measureText(ch), gw = q.actualBoundingBoxLeft + q.actualBoundingBoxRight, asc = q.actualBoundingBoxAscent, des = q.actualBoundingBoxDescent;
  const mx = px * r.range(0.1, 0.17), my = px * r.range(0.09, 0.15), w = Math.max(gw + mx * 2, px * 0.42), h = asc + des + my * 2, c = mk(w + pad * 2, h + pad * 2), x = cx2(c), j = px * 0.045, P = [[0, 0], [w, 0], [w, h], [0, h]].map(([a, b]) => [a + pad + r.range(-j, j), b + pad + r.range(-j, j)]);
  const S = { cream: [pal.cream, pal.ink], white: ['#f3ead4', pal.ink], news: [pal.news, pal.ink], ink: [pal.ink, '#f1e7cf'], accent: [pal.accent, '#f6ecd6'], outline: ['#f3ead4', pal.accent] }[LOOK];
  const g = mk(c.width, c.height), y = cx2(g); y.fillStyle = S[0]; y.fillRect(0, 0, g.width, g.height); if (LOOK === 'news') { y.fillStyle = 'rgba(30,24,16,0.34)'; for (let k = 6; k < g.height; k += 7) y.fillRect(r.range(-8, 6), k, g.width * r.range(0.86, 1.1), 2.2); y.fillStyle = 'rgba(220,204,166,0.55)'; y.fillRect(0, 0, g.width, g.height); }
  y.font = m.font; y.fillStyle = S[1]; y.textAlign = 'left'; y.fillText(ch, pad + (w - gw) / 2 + q.actualBoundingBoxLeft, pad + my + asc); wear(y, g.width, g.height, seed, { folds: r() < 0.3 ? 1 : 0, stains: 1, dark: 0.12 }); grain(y, g.width, g.height, 0.85, seed);
  y.globalCompositeOperation = 'destination-in'; y.beginPath(); trace(y, P); y.fill(); x.drawImage(g, 0, 0); x.strokeStyle = LOOK === 'ink' ? 'rgba(240,226,196,0.35)' : 'rgba(255,250,236,0.75)'; x.lineWidth = 1.4; x.beginPath(); trace(x, P); x.stroke(); c.w0 = w; c.h0 = h; return c;
}
const fit = (x, text, font, size, max) => { let s = size; for (;;) { x.font = font(s); if (x.measureText(text).width <= max || s < 8) return s; s *= 0.96; } };
const wrap = (x, text, max) => { const out = []; let l = ''; for (const w of String(text).split(/\s+/)) { const t = l ? l + ' ' + w : w; if (x.measureText(t).width > max && l) { out.push(l); l = w; } else l = t; } if (l) out.push(l); return out; };
// a newspaper page set by us: made-up masthead, the story's own headline, columns filled with the story's own words
export function newspaper(w, h, { masthead = 'The Daily Paste', date = '', headline = '', sub = '', img = null, focus, body = '', seed = 1, pal = PAL, black = false } = {}) {
  const c = mk(w, h), x = cx2(c), r = rng(seed), m = w * 0.045, W = w - 2 * m; let y = m * 0.9; x.fillStyle = pal.news; x.fillRect(0, 0, w, h); x.fillStyle = pal.ink; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const ms = fit(x, masthead, (s) => (black ? `700 ${s}px "UnifrakturCook"` : `400 ${s}px "Abril Fatface"`), w * 0.135, W * 0.94); y += ms * 0.82; x.fillText(masthead, w / 2, y); y += ms * 0.26;
  const rule = (yy, k = 2) => { x.fillRect(m, yy, W, k); }; rule(y, 3); x.font = `italic 400 ${w * 0.021}px "Old Standard TT"`; y += w * 0.03; x.textAlign = 'left'; x.fillText(date, m + 4, y - w * 0.004); x.textAlign = 'right'; x.fillText('PRICE ONE CENT', w - m - 4, y - w * 0.004); x.textAlign = 'center'; rule(y + w * 0.006, 1.5); y += w * 0.02;
  if (headline) { const L = String(headline).toUpperCase().split('|'); for (const [i, l] of L.entries()) { const s = fit(x, l, (q) => `400 ${q}px "${i % 2 ? 'Bevan' : 'Anton'}"`, w * (L.length > 1 ? 0.15 : 0.2), W); y += s * (i % 2 ? 0.86 : 0.94); x.fillText(l, w / 2, y); y += s * 0.16; } }
  if (sub) { x.font = `700 ${w * 0.036}px "Old Standard TT"`; for (const l of wrap(x, sub, W * 0.94)) { y += w * 0.04; x.fillText(l, w / 2, y); } y += w * 0.022; } rule(y, 1.5); y += w * 0.018;
  let ph = 0; if (img) { ph = Math.min(h - y - m, W * 0.56); if (ph > h * 0.14) { const p = mk(W * 0.64, ph); drawCover(cx2(p, true), img, p.width, p.height, { focus }); halftone(p, { pitch: 6.4, dots: 0.66, contrast: 1.2, paper: pal.news, seed }); x.drawImage(p, m + W * 0.18, y); x.strokeStyle = pal.ink; x.lineWidth = 1.5; x.strokeRect(m + W * 0.18, y, p.width, p.height); } else ph = 0; }
  const cols = 4, gap = W * 0.022, cw = (W - gap * (cols - 1)) / cols, fs = Math.max(8, w * 0.0168); x.font = `400 ${fs}px "Old Standard TT"`; x.textAlign = 'left'; const words = String(body || headline).replace(/\|/g, ' ').split(/\s+/).filter(Boolean); let k = Math.floor(r() * words.length);
  if (words.length) for (let q = 0; q < cols; q++) { const X = m + q * (cw + gap); let yy = y + fs; const covered = ph && X + cw > m + W * 0.18 && X < m + W * 0.82; if (covered) yy = y + ph + fs * 1.4; if (q) { x.fillStyle = 'rgba(27,23,19,0.6)'; x.fillRect(X - gap / 2, covered ? yy - fs : y, 1, h); x.fillStyle = pal.ink; } while (yy < h + fs) { let l = ''; while (x.measureText(l + ' ' + words[k % words.length]).width < cw) { l = l ? l + ' ' + words[k % words.length] : words[k % words.length]; k++; } if (!l) { l = words[k++ % words.length]; } const free = cw - x.measureText(l).width, n = l.split(' ').length - 1; x.wordSpacing = n > 0 ? `${free / n}px` : '0px'; x.fillText(l, X, yy); x.wordSpacing = '0px'; yy += fs * 1.13; } }
  wear(x, w, h, seed, { folds: 2, stains: 3, dark: 0.22 }); grain(x, w, h, 0.9, seed); return c;
}
export function label(text, px, { seed = 1, pal = PAL, bg = '#efe4ca', fg = null, font = 'Special Elite', weight = 400, padX = 0.55, padY = 0.36, pad = 20, upto = null, torn = true } = {}) {
  const m = cx2(mk(8, 8)); m.font = `${weight} ${px}px "${font}"`; const lines = String(text).split('|'), tw = Math.max(...lines.map((l) => m.measureText(l).width)), lh = px * 1.18, w = tw + px * padX * 2, h = lh * lines.length + px * padY * 2 - px * 0.12, c = mk(w, h), x = cx2(c), r = rng(seed); x.fillStyle = bg; x.fillRect(0, 0, w, h); wear(x, w, h, seed, { folds: 0, stains: 1, dark: 0.1 }); x.font = m.font; x.fillStyle = fg ?? pal.ink; x.textBaseline = 'alphabetic'; let n = 0; const cut = upto == null ? 1e9 : upto;
  lines.forEach((l, i) => { let X = px * padX; for (const ch of l) { if (n++ >= cut) break; x.globalAlpha = r.range(0.78, 1); x.fillText(ch, X, px * padY + px * 0.86 + i * lh + r.range(-0.02, 0.02) * px); X += m.measureText(ch).width; } }); x.globalAlpha = 1; grain(x, w, h, 0.75, seed);
  const o = tear(c, { pad, sides: torn ? ['cut', 'torn', 'cut', 'torn'] : ['cut'], amp: px * 0.09, white: px * 0.1, seed, shape: rect(1, 1, w - 2, h - 2) }); o.w0 = w; o.h0 = h; return o;
}
export function stamp(text, px, { seed = 1, colour = PAL.accent, pad = 20, ring = true } = {}) {
  const m = cx2(mk(8, 8)); m.font = `400 ${px}px "Bowlby One"`; const lines = String(text).toUpperCase().split('|'), sp = px * 0.05; m.letterSpacing = sp + 'px'; const tw = Math.max(...lines.map((l) => m.measureText(l).width)), w = tw + px * 1.1, h = px * 1.12 * lines.length + px * 0.62, c = mk(w + 2 * pad, h + 2 * pad), x = cx2(c), r = rng(seed); x.translate(pad, pad); x.strokeStyle = colour; x.fillStyle = colour; x.lineJoin = 'round'; if (ring) { x.lineWidth = px * 0.1; x.strokeRect(px * 0.07, px * 0.07, w - px * 0.14, h - px * 0.14); x.lineWidth = px * 0.03; x.strokeRect(px * 0.2, px * 0.2, w - px * 0.4, h - px * 0.4); } x.font = m.font; x.letterSpacing = sp + 'px'; x.textAlign = 'center'; lines.forEach((l, i) => x.fillText(l, w / 2 + sp / 2, px * 0.36 + px * 0.8 + i * px * 1.12));
  x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < w * h * 0.004; i++) { x.globalAlpha = r.range(0.2, 0.9); const s = r() * r() * px * 0.05 + 0.5; x.beginPath(); x.arc(r() * w, r() * h, s, 0, 7); x.fill(); } const g = x.createLinearGradient(0, 0, w, h * 0.4); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(r.range(0.55, 0.75), 'rgba(0,0,0,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.42)'); x.globalAlpha = 1; x.fillStyle = g; x.fillRect(0, 0, w, h); c.w0 = w; c.h0 = h; return c;
}
export function tape(w, h, { seed = 1, colour = PAL.tape, pad = 14 } = {}) { const c = mk(w + 2 * pad, h + 2 * pad), x = cx2(c), r = rng(seed), P = [], z = h / 7; for (let i = 0; i <= 7; i++) P.push([pad + (i % 2 ? z * 0.55 : 0) + r.range(-1, 1), pad + i * z]); for (let i = 7; i >= 0; i--) P.push([pad + w - (i % 2 ? z * 0.55 : 0) + r.range(-1, 1), pad + i * z]); x.save(); x.beginPath(); trace(x, P); x.clip(); x.globalAlpha = 0.8; x.fillStyle = colour; x.fillRect(0, 0, c.width, c.height); x.globalAlpha = 1; for (let i = 0; i < 12; i++) { x.fillStyle = r() < 0.5 ? `rgba(255,246,214,${r.range(0.05, 0.22)})` : `rgba(110,80,20,${r.range(0.04, 0.14)})`; const a = pad + r() * w; x.fillRect(a, pad, r.range(2, w * 0.12), h); } const g = x.createLinearGradient(0, pad, 0, pad + h); g.addColorStop(0, 'rgba(255,250,230,0.35)'); g.addColorStop(0.2, 'rgba(255,250,230,0)'); g.addColorStop(0.85, 'rgba(80,56,10,0)'); g.addColorStop(1, 'rgba(80,56,10,0.24)'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); x.restore(); return c; }
export function pin(px, { colour = PAL.accent } = {}) { const s = px * 2.4, c = mk(s, s), x = cx2(c), m = s / 2, g = x.createRadialGradient(m - px * 0.28, m - px * 0.32, px * 0.05, m, m, px); g.addColorStop(0, '#fff3e0'); g.addColorStop(0.22, mixHex(colour, '#ffffff', 0.25)); g.addColorStop(0.7, colour); g.addColorStop(1, mixHex(colour, '#000000', 0.55)); x.fillStyle = g; x.beginPath(); x.arc(m, m, px * 0.86, 0, 7); x.fill(); return c; }
// a felt marker that draws itself: p goes from 0 to 1
export function markerPaint(x, w, h, shape, p, { seed = 1, colour = PAL.accent, width = 9 } = {}) {
  const r = rng(seed), n = noise1(seed), P = [], N = 90; if (shape === 'circle') { const a0 = r.range(-2.6, -2.1), turn = 6.283 * 1.1; for (let i = 0; i <= N; i++) { const u = i / N, a = a0 + u * turn, k = 0.92 - 0.05 * u + 0.025 * n(u * 5); P.push([w / 2 + Math.cos(a) * (w / 2 - width) * k, h / 2 + Math.sin(a) * (h / 2 - width) * (k + 0.03 * n(u * 3 + 9))]); } }
  else if (shape === 'cross') { for (let i = 0; i <= 44; i++) { const u = i / 44; P.push([lerp(width, w - width, u), lerp(width, h - width, u) + n(u * 3) * h * 0.03]); } P.push(null); for (let i = 0; i <= 44; i++) { const u = i / 44; P.push([lerp(w - width, width, u), lerp(width, h - width, u) + n(u * 3 + 7) * h * 0.03]); } }
  else if (shape === 'arrow') { for (let i = 0; i <= 60; i++) { const u = i / 60; P.push([lerp(width, w - width * 1.6, u), h * 0.5 + Math.sin(u * 3.1) * -h * 0.26 + h * 0.1 + n(u * 4) * h * 0.02]); } const e = P[60], a = Math.atan2(e[1] - P[52][1], e[0] - P[52][0]), l = Math.min(w, h) * 0.36; P.push(null); for (const s of [1, -1]) { for (let i = 0; i <= 10; i++) { const u = i / 10; P.push([e[0] - Math.cos(a + s * 0.6) * l * u, e[1] - Math.sin(a + s * 0.6) * l * u]); } P.push(null); } }
  else for (let i = 0; i <= N; i++) { const u = i / N; P.push([lerp(width, w - width, u), h * 0.5 + n(u * 4) * h * 0.16 + (shape === 'double' && u > 0.5 ? h * 0.2 : 0)]); }
  const m = Math.floor(P.length * clamp(p)); for (const [k, al] of [[1, 0.9], [0.55, 0.5]]) { x.strokeStyle = colour; x.globalAlpha = al; x.lineWidth = width * k; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); let up = true; for (let i = 0; i < m; i++) { const q = P[i]; if (!q) { up = true; continue; } if (up) x.moveTo(q[0] + (1 - k) * 2, q[1]); else x.lineTo(q[0] + (1 - k) * 2, q[1]); up = false; } x.stroke(); } x.globalAlpha = 1;
}
export function string(w, h, pts, { colour = '#b8221d', width = 4 } = {}) { const c = mk(w, h), x = cx2(c); x.lineCap = 'round'; x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); x.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + L * 0.05, b[0], b[1]); } x.strokeStyle = mixHex(colour, '#000000', 0.35); x.lineWidth = width; x.stroke(); x.strokeStyle = colour; x.lineWidth = width * 0.66; x.stroke(); x.setLineDash([3, 4]); x.strokeStyle = mixHex(colour, '#ffffff', 0.38); x.lineWidth = width * 0.3; x.stroke(); return c; }
export function board(S, { seed = 'board', pal = PAL } = {}) { const c = mk(S, S), x = cx2(c), r = rng(seed); x.fillStyle = pal.board; x.fillRect(0, 0, S, S); for (let i = 0; i < 26; i++) { const px = r() * S, py = r() * S, R = r.range(60, 240), a = r.range(0.02, 0.06); for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, R); g.addColorStop(0, r() < 0.6 ? `rgba(120,108,88,${a})` : `rgba(0,0,0,${a * 2})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S); } } for (let i = 0; i < 1500; i++) { x.strokeStyle = `rgba(190,176,146,${r.range(0.02, 0.09)})`; x.lineWidth = r.range(0.4, 1); const a = r() * 6.28, l = r.range(3, 16), q = r() * S, w = r() * S; x.beginPath(); x.moveTo(q, w); x.lineTo(q + Math.cos(a) * l, w + Math.sin(a) * l); x.stroke(); } return c; }
