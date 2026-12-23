// The sound of an export: the voice (cleaned up, even level), the effects of the picture (tools/sfx.mjs) and the piano
// (tools/music.mjs), which sits "musicUnder" LU under the voice (12 by default) and ducks a little more while someone
// speaks. The whole mix is set to -14 LUFS with its true peak under -1 dBTP.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path';
import { renderCues } from './sfx.mjs'; import { renderMusic } from './music.mjs';
const FFMPEG = process.env.FFMPEG || 'ffmpeg', ST = 'aresample=48000,aformat=channel_layouts=stereo,', VOICE = 'highpass=f=85,equalizer=f=270:t=q:w=1.1:g=-2,equalizer=f=3300:t=q:w=1.1:g=1.8,acompressor=threshold=0.1:ratio=2.5:attack=5:release=90:makeup=1.5';
export const lufsOf = (f, pre = '') => { const r = spawnSync(FFMPEG, ['-nostats', '-hide_banner', '-i', f, '-map', '0:a:0', '-af', `${pre}ebur128=peak=true:framelog=quiet`, '-f', 'null', '-'], { encoding: 'utf8' }), I = /I:\s+(-?[\d.]+) LUFS/.exec(r.stderr || ''), P = /Peak:\s+(-?[\d.]+) dBFS/.exec(r.stderr || ''); return { I: I ? +I[1] : NaN, tp: P ? +P[1] : NaN }; };
export function mixAudio({ DIR, PIECE, cues, dur, out }) {
  const R = path.join(DIR, 'renders'), D = Number(dur.toFixed(3)), voice = path.join(DIR, 'voice', 'voice.wav'), fx = path.join(R, 'sfx.wav'), mus = path.join(R, 'music.wav'), M = PIECE.music === 'none' || PIECE.music === false ? null : { tune: 'entertainer', ...(PIECE.music ?? {}) };
  const by = renderCues(cues.map((c) => ({ ...c, db: (c.db ?? 0) + (PIECE.sfxDb ?? 0) })), D, fx); console.log(`  effects: ${Object.entries(by).map(([k, v]) => `${k} x${v}`).join(', ')}`);
  // the effects are made from raw noise: the low-pass takes the digital edge off, so a slap sounds like paper
  const inputs = ['-i', voice, '-i', fx], parts = [`[0:a]${ST}${VOICE},apad${M ? ',asplit=2[v][k]' : '[v]'}`, `[1:a]${ST}lowpass=f=8200,lowpass=f=11000,volume=-0.5dB[fx]`], sum = ['[v]', '[fx]'];
  if (M) { const hush = cues.filter((c) => c.name === 'hush').map((c) => [c.t, c.t + (c.dur ?? 0.8), c.wind ?? 0]); console.log(`  music: ${renderMusic(M, D, mus, hush)}`); const g = +(lufsOf(voice, ST + VOICE + ',').I - lufsOf(mus, ST).I - (PIECE.musicUnder ?? 12)).toFixed(2); inputs.push('-i', mus); parts.push(`[2:a]${ST}volume=${g}dB[s];[s][k]sidechaincompress=threshold=0.05:ratio=2.4:attack=30:release=420[bed]`); sum.push('[bed]'); }
  // the limiter works at 192 kHz, so peaks between samples are caught too
  const mix = (gain) => spawnSync(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', ...inputs, '-filter_complex', `${parts.join(';')};${sum.join('')}amix=inputs=${sum.length}:normalize=0:duration=longest,atrim=0:${D},volume=${gain}dB,aresample=192000,alimiter=limit=0.8:attack=2:release=60:level=0,aresample=48000,afade=t=in:st=0:d=0.01,afade=t=out:st=${(D - 0.22).toFixed(3)}:d=0.22[o]`, '-map', '[o]', '-ar', '48000', '-t', String(D), out], { stdio: 'inherit', timeout: 180000 }).status;
  let gain = 4, m; for (let k = 0; k < 6; k++) { if (mix(gain.toFixed(2)) !== 0) { console.error('the sound mix failed'); return false; } m = lufsOf(out); if (Math.abs(m.I + 14) <= 0.25) break; gain += Math.max(-8, Math.min(8, (-14 - m.I) * 1.15)); } console.log(`  mix: ${m.I} LUFS, true peak ${m.tp} dBTP`); return Math.abs(m.I + 14) <= 1;
}
