#!/usr/bin/env node
// collage-reel: story videos made of torn paper, old photos and ransom letters, seen by a real 3D camera.
// Free and local (three.js + Canvas in Chromium, Phonon or Kokoro voice, whisper.cpp, ffmpeg).
//   collage-reel doctor                                     check every dependency
//   collage-reel new <piece-dir>                            start a new piece from the example
//   collage-reel find "some words" | get | add | credits     look for free pictures and fetch them (docs/assets.md)
//   collage-reel cut <photo> <out.png> --box x,y,w,h        cut people and things out of a picture (docs/assets.md)
//   collage-reel voice <piece> [--voice Preston] [--speed 1.15] [--only id1,id2] [--seed 1] [--engine kokoro]
//                                                           speak voice/script.json (Phonon) and time every word; voice --setup installs Phonon
//                                                           --scratch uses the voice of the computer, to try things out
//   collage-reel still <piece> <t1,t2|scenes> <out.jpg> [--format 16x9|9x16]
//   collage-reel sheet <piece> <out.jpg> [--format 16x9|9x16] [--every 0.5] [--from 0] [--to 10]   stills in time order
//   collage-reel check <piece> [--format 16x9|9x16|both]    ends in CHECK: PASS or CHECK: FAIL (exit code 0 or 1)
//   collage-reel export <piece> [outdir] [--format 16x9|9x16|both] [--name my-video]   mp4, subtitles, contact sheet, check
import { spawnSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
import { speak, setup, voiceDoctor } from '../tools/narrator.mjs';
const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), T = path.join(SKILL, 'tools'), HOME = os.homedir(), WIN = process.platform === 'win32', argv = process.argv.slice(2), cmd = argv[0] || 'help', rest = argv.slice(1), opt = (k, d) => { const i = rest.indexOf('--' + k); return i >= 0 ? rest[i + 1] : d; };
const exists = (p) => { try { return fs.existsSync(p); } catch { return false; } }, first = (...ps) => ps.find((p) => p && exists(p)), whisperDir = path.join(HOME, '.cache', 'whisper');
const WHISPER_CLI = process.env.WHISPER_CLI || first(path.join(whisperDir, WIN ? 'whisper-cli.exe' : 'whisper-cli')) || 'whisper-cli', WHISPER_MODEL = process.env.WHISPER_MODEL || path.join(whisperDir, 'ggml-base.en.bin'), KOKORO_DIR = process.env.KOKORO_DIR || first(path.join(HOME, '.cache', 'kokoro'), path.join(HOME, '.cache', 'hyperframes', 'tts')) || path.join(HOME, '.cache', 'kokoro');
// your own paths can live in local.json next to package.json (never committed): { "python": "...", "ffmpeg": "..." }
const LOCAL = exists(path.join(SKILL, 'local.json')) ? JSON.parse(fs.readFileSync(path.join(SKILL, 'local.json'), 'utf8')) : {}, VENV = first(path.join(HOME, '.cache', 'collage-reel', 'venv', WIN ? 'Scripts/python.exe' : 'bin/python')), PY = process.env.KOKORO_PY || LOCAL.python || VENV || (WIN ? 'python' : 'python3'), CUTPY = process.env.CUT_PY || LOCAL.cutPython || VENV || PY, FF = process.env.FFMPEG || LOCAL.ffmpeg || 'ffmpeg', env = { ...process.env, WHISPER_CLI, WHISPER_MODEL, KOKORO_DIR, PYTHONUTF8: '1', ...(FF !== 'ffmpeg' ? { FFMPEG: FF } : {}) }; delete env.PYTHONHOME;
const run = (bin, args) => { const r = spawnSync(bin, args, { stdio: 'inherit', env }); if (r.error) { console.error(`${bin}: ${r.error.message}`); return 1; } return r.status ?? 1; }, node = (s, a) => run(process.execPath, [path.join(T, s), ...a]);
switch (cmd) {
  case 'doctor': { let ok = true; const line = (g, what, fix) => { console.log(`  ${g ? 'ok     ' : 'MISSING'} ${what}${g ? '' : '  ->  ' + fix}`); if (!g) ok = false; }, runs = (b, a) => spawnSync(b, a, { stdio: 'ignore', env }).status === 0;
    line(+process.versions.node.split('.')[0] >= 20, `node ${process.versions.node}`, 'install Node 20 or newer'); line(runs(FF, ['-version']), 'ffmpeg', 'install ffmpeg, or set FFMPEG'); line(exists(path.join(SKILL, 'node_modules', 'playwright')), 'playwright', `cd "${SKILL}" && npm install && npx playwright install chromium`); line(exists(path.join(SKILL, 'node_modules', 'three', 'build', 'three.module.js')), 'three', `cd "${SKILL}" && npm install`);
    line(spawnSync(WHISPER_CLI, ['-h'], { stdio: 'ignore' }).status === 0, 'whisper-cli', 'put whisper-cli in ~/.cache/whisper (see README), or set WHISPER_CLI'); line(exists(WHISPER_MODEL), 'whisper model ggml-base.en.bin', 'download it into ~/.cache/whisper (link in the README)'); line(runs(CUTPY, ['-c', 'import PIL, numpy, onnxruntime']), 'python with pillow, numpy and onnxruntime (for cut)', 'pip install pillow numpy onnxruntime in ~/.cache/collage-reel/venv (see README), or set CUT_PY');
    if (!voiceDoctor({ cli: fileURLToPath(import.meta.url), kokoroPy: PY, kokoro: [
      [runs(PY, ['-c', 'import kokoro_onnx, soundfile']), 'python with kokoro-onnx and soundfile', 'pip install kokoro-onnx soundfile in ~/.cache/collage-reel/venv (see README), or set KOKORO_PY'],
      [exists(path.join(KOKORO_DIR, 'models', 'kokoro-v1.0.onnx')), 'kokoro model files', 'put kokoro-v1.0.onnx in ~/.cache/kokoro/models and voices-v1.0.bin in ~/.cache/kokoro/voices (links in the README)'],
    ] })) ok = false;
    console.log(ok ? 'all good' : 'fix the MISSING lines above'); process.exit(ok ? 0 : 1); }
  case 'new': { const dest = path.resolve(rest[0] || ''), ex = path.join(SKILL, 'examples'), from = opt('from', fs.readdirSync(ex).find((d) => exists(path.join(ex, d, 'story.js')))), src = path.join(ex, from ?? ''); if (!rest[0] || exists(dest) || !exists(path.join(src, 'story.js'))) { console.error('usage: collage-reel new <new-piece-dir>  (the folder must not exist yet)'); process.exit(2); } fs.cpSync(src, dest, { recursive: true, filter: (p) => !/renders|\.wav$|voice\.json$/.test(path.relative(src, p)) }); console.log(`created ${dest}\nnext: pictures into assets/, the text into voice/script.json, then story.js and sources.md`); process.exit(0); }
  case 'voice': { if (rest.includes('--setup')) process.exit(setup(PY)); const piece = path.resolve(rest[0] && !rest[0].startsWith('--') ? rest[0] : '.'); if (rest.includes('--scratch')) { const q = node('voice.mjs', [piece, '--scratch']); process.exit(q || node('align.mjs', [piece])); } let s = speak({ piece, opt, cli: fileURLToPath(import.meta.url), kokoroPy: PY, kokoroEnv: env, phonon: { voice: 'Preston', speed: 1.15 }, kokoro: { voice: 'am_michael', speed: 1.05 }, keepOwn: true }); if (s) process.exit(s); s = node('voice.mjs', [piece]); if (s) process.exit(s); process.exit(node('align.mjs', [piece])); }
  case 'find': process.exit(node('find.mjs', ['find', 'get', 'add', 'credits'].includes(rest[0]) ? rest : ['find', ...rest])); case 'cut': process.exit(run(CUTPY, [path.join(T, 'cut.py'), ...rest]));
  case 'still': case 'sheet': case 'check': case 'export': process.exit(node('render.mjs', [cmd, ...rest]));
  default: console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1).filter((l, i, L) => L.slice(0, i + 1).every((q) => q.startsWith('//'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
}
