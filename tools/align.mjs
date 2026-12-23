// Word times for voice.json from whisper.cpp (free, local), one voice line at a time.
// Aligning each line on its own keeps the times monotonic (a whole-track pass can squash the last words together).
// It listens to the line's own take, not to a piece cut out of the finished track: with short pauses that piece also held
// the first word of the next line, and whisper then put the last word of this line in the wrong place.
// usage: node tools/align.mjs <piece>     env: WHISPER_MODEL (ggml-base.en.bin), WHISPER_CLI (whisper-cli)
// Based on paper-reel's align.mjs (MIT, Haider Farooq).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';

const ROOT = path.resolve(process.argv[2]), VJ = path.join(ROOT, 'voice.json'), V = JSON.parse(fs.readFileSync(VJ, 'utf8'));
const HOME = os.homedir();
const MODEL = process.env.WHISPER_MODEL || path.join(HOME, '.cache', 'whisper', 'ggml-base.en.bin');
const CLI = process.env.WHISPER_CLI || 'whisper-cli';
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-align-'));
let DTW = /^(tiny|base|small|medium|large)/.test(path.basename(MODEL).replace(/^ggml-/, '')) ? path.basename(MODEL).replace(/^ggml-/, '').replace(/(-q\d\w*)?\.bin$/, '').replace(/^large-(v\d)(-turbo)?/, (m, v, t) => 'large.' + v + (t ? '.turbo' : '')) : null; // the alignment preset has the model's name
// a voice sped up with its pitch is hard to recognise, so whisper listens to it at its natural pitch (times scale back)
const SJ = path.join(ROOT, 'voice', 'script.json'), S = fs.existsSync(SJ) ? JSON.parse(fs.readFileSync(SJ, 'utf8')) : { lines: [] }, PITCH = Number(S.pitch) > 0.5 ? Number(S.pitch) : 1, SAY = new Map(S.lines.filter((l) => l.say).map((l) => [l.id, l.say]));
const VOICE = path.join(ROOT, 'voice', 'voice.wav');
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, '');
const numWords = { '0': 'zero', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine', '10': 'ten', '12': 'twelve', '20': 'twenty', '50': 'fifty' };
const same = (a, b) => a === b || numWords[a] === b || numWords[b] === a || (a.length > 3 && b.length > 3 && (a.startsWith(b) || b.startsWith(a)));
// Token times sit late inside a long word ("everybody"). After a pause there is something better: the word starts where the sound comes back.
function afterPause(raw, seg) {
  const b = fs.readFileSync(seg), at = b.indexOf('data') + 8, n = Math.floor((b.length - at) / 320), rms = Array.from({ length: n }, (_, i) => { let q = 0; for (let j = 0; j < 160; j++) q += b.readInt16LE(at + (i * 160 + j) * 2) ** 2; return Math.sqrt(q / 160); }); // 10 ms steps at 16 kHz
  const quiet = [...rms].sort((x, y) => x - y)[Math.floor(n * 0.9)] * 0.05;
  raw.forEach((h, k) => {
    if (k && !/[.,!?;:]$/.test(raw[k - 1].w)) return;
    let best = 0, back = 0, run = 0;
    for (let i = k ? Math.round(raw[k - 1].s * 100) : 0; i < Math.min(n, h.s * 100); i++) { run = rms[i] < quiet ? run + 1 : 0; if (run > best) { best = run; back = i + 1; } }
    if (best >= 6 && back / 100 < h.t0) h.t0 = back / 100 - 0.02;
  });
}
let matched = 0, total = 0; const heardAll = [];
for (const L of V.lines) {
  const W = L.words; total += W.length;
  const PAD = 0.25, take = L.take && path.join(ROOT, L.take), own = take && fs.existsSync(take), trim = 'silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.1'; // the same trim as voice.mjs, so 0 = L.t0
  const start = own ? L.t0 - PAD / PITCH : Math.max(0, L.t0 - 0.08), dur = L.t1 - L.t0 + 0.45, seg = path.join(TMP, `${L.id}.wav`), base = seg.replace(/\.wav$/, '');
  const slow = `asetrate=${(48000 / PITCH).toFixed(0)},aresample=16000`;
  spawnSync('ffmpeg', own ? ['-v', 'error', '-y', '-i', take, '-af', `${trim},areverse,${trim},areverse,aresample=48000,${slow},adelay=${PAD * 1000}:all=1,apad=pad_dur=0.6`, '-ar', '16000', '-ac', '1', seg] : ['-v', 'error', '-y', '-ss', String(start), '-t', String(dur), '-i', VOICE, '-af', `${slow},apad=pad_dur=0.5`, '-ar', '16000', '-ac', '1', seg]);
  // first try: token times from whisper's attention (-dtw), which are far closer to the sound than the plain segment times.
  // It only works with flash attention off (-nfa); a whisper-cli without these options falls back to one word per segment.
  let raw = null; if (DTW) { spawnSync(CLI, ['-m', MODEL, '-f', seg, '-dtw', DTW, '-nfa', '-ojf', '-of', base, '-np'], { maxBuffer: 1 << 26 }); if (fs.existsSync(base + '.json')) { const tk = JSON.parse(fs.readFileSync(base + '.json', 'utf8')).transcription.flatMap((s) => s.tokens ?? []).filter((k) => !/^\[_/.test(k.text)); if (tk.length && tk.every((k) => k.t_dtw >= 0)) { raw = []; for (const k of tk) { const s = k.t_dtw / 100; if (/^\s/.test(k.text) || !raw.length) { if (raw.length && raw.at(-1).t1 == null) raw.at(-1).t1 = s; raw.push({ w: k.text.trim(), s, t0: s - 0.1, t1: null }); } else { raw.at(-1).w += k.text; if (/^[.,!?;:]/.test(k.text)) raw.at(-1).t1 ??= s; } } for (const h of raw) h.t1 ??= h.t0 + 0.3; afterPause(raw, seg); } fs.rmSync(base + '.json', { force: true }); } if (!raw) DTW = null; }
  if (!raw) { const r = spawnSync(CLI, ['-m', MODEL, '-f', seg, '-ml', '1', '-sow', '-oj', '-of', base, '-np'], { maxBuffer: 1 << 26 });
    if (r.error || !fs.existsSync(base + '.json')) { console.error(`whisper failed on line ${L.id}: ${r.error ? r.error.message : r.stderr}`); process.exit(1); }
    raw = JSON.parse(fs.readFileSync(base + '.json', 'utf8')).transcription.map((s) => ({ w: s.text.trim(), t0: s.offsets.from / 1000, t1: s.offsets.to / 1000 })); }
  const H = raw.map((h) => ({ w: h.w, t0: start + h.t0 / PITCH, t1: start + h.t1 / PITCH })).filter((h) => h.w && h.t0 <= L.t1 + (own ? -0.04 : 0.3)); // a word that starts after its line ended was imagined
  heardAll.push(H.map((h) => h.w).join(' '));
  const a = W.map((w) => norm(w.w)), b = H.map((h) => norm(h.w)), n = a.length, m = b.length, sw = (SAY.get(L.id) ?? '').split(/\s+/).filter((w) => norm(w)).map(norm), alt = sw.length === n ? sw : null, hit = (i, j) => same(a[i], b[j]) || (alt && same(alt[i], b[j]));
  const D = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (hit(i - 1, j - 1) ? 0 : 1));
  W.forEach((w) => (w.est = true));
  for (let i = n, j = m; i > 0 && j > 0;) {
    if (D[i][j] === D[i - 1][j - 1] + (hit(i - 1, j - 1) ? 0 : 1)) { if (hit(i - 1, j - 1)) { Object.assign(W[i - 1], { t0: +H[j - 1].t0.toFixed(3), t1: +H[j - 1].t1.toFixed(3) }); delete W[i - 1].est; matched++; } i--; j--; }
    else if (D[i][j] === D[i - 1][j] + 1) i--; else j--;
  }
  // fill unheard words between their heard neighbours, by length
  for (let i = 0; i < W.length; i++) if (W[i].est) {
    let j = i; while (j < W.length && W[j].est) j++;
    const s = i > 0 ? W[i - 1].t1 : L.t0, e = j < W.length ? W[j].t0 : L.t1, ks = W.slice(i, j).map((w) => Math.max(2, w.w.length)), sum = ks.reduce((x, y) => x + y, 0);
    let acc = 0; for (let q = i; q < j; q++) { const a0 = s + ((e - s) * acc) / sum; acc += ks[q - i]; Object.assign(W[q], { t0: +a0.toFixed(3), t1: +(s + ((e - s) * acc) / sum).toFixed(3) }); }
    i = j - 1;
  }
  // monotonic, inside the line (the last words leave room for each other before the line ends)
  for (let i = 0; i < W.length; i++) { const prev = i ? W[i - 1].t0 + 0.04 : L.t0 - 0.1; if (W[i].t0 < prev) W[i].t0 = +prev.toFixed(3); const lim = L.t1 - 0.09 * (W.length - i); if (own && W[i].t0 > lim && lim > prev) W[i].t0 = +lim.toFixed(3); if (W[i].t1 < W[i].t0 + 0.05) W[i].t1 = +(W[i].t0 + 0.05).toFixed(3); }
}
V.heard = { words: matched, of: total, share: +(matched / Math.max(1, total)).toFixed(3) }; fs.writeFileSync(VJ, JSON.stringify(V, null, 1)); fs.rmSync(TMP, { recursive: true, force: true });
console.log(`align: ${matched}/${total} words heard by whisper.cpp (${Math.round((100 * matched) / Math.max(1, total))}%); heard: "${heardAll.join(' ')}"`);
