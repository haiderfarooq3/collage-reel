#!/usr/bin/env node
// find.mjs: search free picture archives, keep only what is free to use, download scans with their credit.
// No dependencies, no accounts, no API keys. Node 20+. ffmpeg on the PATH is used for contact sheets and resizing.
//
//   node tools/find.mjs find "marathon start" --from commons,loc --year 1900-1910 --n 24
//   node tools/find.mjs get 3 --as start --piece pieces/marathon-1904
//   node tools/find.mjs add scan.jpg --as car --title "..." --author "..." --year 1905 --source "..." --url "..." --licence "Public domain"
//   node tools/find.mjs credits --piece pieces/marathon-1904
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const UA = 'collage-reel/0.1 (https://github.com/haiderfarooq3/collage-reel)';
const CACHE = process.env.COLLAGE_REEL_CACHE || path.join(os.homedir(), '.cache', 'collage-reel');
const FIND = path.join(CACHE, 'find');
const SOURCES = ['commons', 'loc', 'met', 'aic', 'cleveland', 'wellcome'];
const LONG = 2400;

// ---------------------------------------------------------------- arguments
const [cmd, ...rest] = process.argv.slice(2);
const opt = {}, args = [];
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith('--')) { const k = rest[i].slice(2); opt[k] = rest[i + 1] !== undefined && !rest[i + 1].startsWith('--') ? rest[++i] : true; }
  else args.push(rest[i]);
}

// ---------------------------------------------------------------- polite requests
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lastAt = {};
class Refused extends Error {}

// One request a second per site. 403 and 429 mean "no": we stop asking that site and say so.
// A connection that drops before any answer is only a bad line, so it is opened again a few times.
async function ask(url, { json = true, gap = 1000, tries = 6 } = {}) {
  const host = new URL(url).host, site = host.split('.').slice(-2).join('.');
  for (let go = 1; ; go++) {
    const wait = (lastAt[site] || 0) + gap - Date.now();
    if (wait > 0) await sleep(wait);
    lastAt[site] = Date.now();
    let r;
    try {
      r = await fetch(url, { headers: { 'User-Agent': UA, 'AIC-User-Agent': UA, Accept: json ? 'application/json' : '*/*' }, signal: AbortSignal.timeout(json ? 30000 : 120000) });
      if (r.ok) return json ? await r.json() : Buffer.from(await r.arrayBuffer());
    } catch (e) {
      const code = e.cause?.code || e.name;
      if (go < tries && /ECONNRESET|UND_ERR_SOCKET|EAI_AGAIN|UND_ERR_CONNECT_TIMEOUT/.test(code)) { await sleep(300 * go); continue; }
      throw new Error(`${host}: no answer (${code})`);
    }
    if (r.status === 403 || r.status === 429) throw new Refused(`${host} said ${r.status}, so I stopped asking it`);
    throw new Error(`${host} said ${r.status}`);
  }
}

// ---------------------------------------------------------------- small helpers
const plain = (s) => String(s ?? '').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<(\w+)[^>]*display: ?none[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
const cut = (s, n) => (s.length > n ? s.slice(0, n - 3).trimEnd() + '...' : s);
const yearOf = (s) => { const m = String(s ?? '').match(/\b(1[0-9]{3}|20[0-2][0-9])\b/); return m ? Number(m[1]) : null; };
const [Y0, Y1] = opt.year ? String(opt.year).split('-').map(Number) : [null, null];
const inYears = (y) => (Y0 ? y !== null && y >= Y0 && y <= (Y1 || Y0) : true);

// What counts as free. Anything that doesn't match one of these on purpose is dropped.
function freeCommons(m) {
  const short = plain(m.LicenseShortName?.value), code = plain(m.License?.value).toLowerCase();
  if (/^cc0/i.test(short) || /^cc-?0/.test(code)) return { licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' };
  if (/^no restrictions$/i.test(short)) return { licence: 'No known copyright restrictions', licenceUrl: plain(m.LicenseUrl?.value) || 'https://www.flickr.com/commons/usage/' };
  if (/^public domain$/i.test(short) || /^pd(\b|-|$)/.test(code)) return { licence: 'Public domain', licenceUrl: plain(m.LicenseUrl?.value) }; // the reason stands on the file's own page
  return null;
}

// ---------------------------------------------------------------- the archives
// Every Wikipedia can answer questions about Commons files too, so if the Commons door doesn't open we use that one.
let wikiHost = 'commons.wikimedia.org';
async function wiki(params) {
  const q = '/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '330', ...params });
  try { return await ask('https://' + wikiHost + q, { tries: 2 }); }
  catch (e) { if (e instanceof Refused || wikiHost !== 'commons.wikimedia.org' || !/no answer/.test(e.message)) throw e; wikiHost = 'en.wikipedia.org'; return ask('https://' + wikiHost + q); }
}

const archives = {
  async commons(words, n) {
    const d = await wiki({ generator: 'search', gsrsearch: words + ' filetype:bitmap', gsrnamespace: '6', gsrlimit: String(Math.min(50, n * 2)) });
    return Object.values(d.query?.pages || {}).sort((a, b) => a.index - b.index).map(commonsItem).filter(Boolean);
  },
  async loc(words, n) {
    const out = [], d = await ask('https://www.loc.gov/photos/?' + new URLSearchParams({ q: words, fo: 'json', c: String(Math.min(50, n * 2)), ...(Y0 ? { dates: `${Y0}/${Y1 || Y0}` } : {}) }));
    for (const r of d.results || []) {
      if (out.length >= n) break;
      if (!/loc\.gov\/(item|pictures\/item)\//.test(r.id || '') || !(r.image_url || []).length) continue;
      const it = await locItem(r.id); if (it) out.push(it);
    }
    return out;
  },
  async met(words, n) {
    const out = [], d = await ask('https://collectionapi.metmuseum.org/public/collection/v1.1/search?' + new URLSearchParams({ hasImages: 'true', q: words, limit: String(Math.min(60, n * 2)), offset: '0', ...(Y0 ? { dateBegin: String(Y0), dateEnd: String(Y1 || Y0) } : {}) }));
    for (const id of (d.objectIDs || []).slice(0, n * 2)) { if (out.length >= n) break; const it = await metItem(id).catch((e) => { if (e instanceof Refused) throw e; return null; }); if (it) out.push(it); }
    return out;
  },
  async aic(words, n) {
    const d = await ask('https://api.artic.edu/api/v1/artworks/search?' + new URLSearchParams({ q: words, 'query[term][is_public_domain]': 'true', fields: AIC_FIELDS, limit: String(Math.min(100, n * 2)) }));
    return (d.data || []).map(aicItem).filter(Boolean);
  },
  async cleveland(words, n) {
    const d = await ask('https://openaccess-api.clevelandart.org/api/artworks/?' + new URLSearchParams({ q: words, cc0: '1', has_image: '1', limit: String(n * 2), ...(Y0 ? { created_after: String(Y0 - 1), created_before: String((Y1 || Y0) + 1) } : {}) }));
    return (d.data || []).map(cmaItem).filter(Boolean);
  },
  async wellcome(words, n) {
    const d = await ask('https://api.wellcomecollection.org/catalogue/v2/images?' + new URLSearchParams({ query: words, 'locations.license': 'pdm,cc-0', pageSize: String(Math.min(100, n * 2)), include: 'source.contributors', ...(Y0 ? { 'source.production.dates.from': `${Y0}-01-01`, 'source.production.dates.to': `${Y1 || Y0}-12-31` } : {}) }));
    return (d.results || []).map(wellcomeItem).filter(Boolean);
  },
};

// "Unknown author Unknown author" and "Museum URL: http://... Gallery: http://..." come out of Commons like that
const who = (s) => (s === '' || /^(unknown( author)?\s*)+$/i.test(s) ? 'Unknown' : s);
function from(s) {
  const gave = s.match(/contributed to Wikimedia Commons by (.+?) as part of/); if (gave) return gave[1] + ', via Wikimedia Commons';
  const site = s.match(/https?:\/\/(?:www\.)?([^/\s]+)/), t = s.replace(/\b(URL|Gallery|Image download|Original url)\s*:\s*(?=https?:)/gi, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/\[\d*\]/g, ' ').replace(/\s+/g, ' ').replace(/[\s:,;-]+$/, '').trim();
  return cut(t || (site ? site[1] : ''), 160) + (t || site ? ', via Wikimedia Commons' : 'Wikimedia Commons');
}
function commonsItem(p) {
  const i = p.imageinfo?.[0]; if (!i || !/commons\.wikimedia\.org/.test(i.descriptionurl || '')) return null; // files kept on one Wikipedia are often not free
  for (const k of ['url', 'thumburl']) if (i[k]) i[k] = i[k].split('?')[0];
  const m = i.extmetadata || {}, free = freeCommons(m); if (!free) return null;
  const name = p.title.replace(/^File:/, ''), date = plain(m.DateTimeOriginal?.value); // the other date field is only the day of the upload
  return { id: 'commons:' + name, title: cut(plain(m.ObjectName?.value) || name.replace(/\.\w+$/, ''), 200), author: cut(who(plain(m.Artist?.value)), 160), year: yearOf(date) ?? yearOf(name), date, source: from(plain(m.Credit?.value)), url: i.descriptionurl, ...free, licenceUrl: free.licenceUrl || i.descriptionurl + '#Licensing', width: i.width, height: i.height, thumb: i.thumburl || i.url, scan: i.url, bytes: i.size, about: cut(plain(m.ImageDescription?.value), 300) };
}

async function locItem(idUrl) {
  const d = await ask(String(idUrl).replace(/^http:/, 'https:').replace(/\/?$/, '/') + '?fo=json'), it = d.item || {};
  const rights = plain([].concat(it.rights_information || [], it.rights_advisory || [], it.rights || []).join(' '));
  if (!/no known restrictions/i.test(rights)) return null;
  const files = (d.resources || []).flatMap((r) => (r.files || []).flat()).filter((f) => f && f.url && /jpe?g|tiff?/.test(f.mimetype || ''));
  const jpgs = files.filter((f) => /jpe?g/.test(f.mimetype)).sort((a, b) => (b.width || 0) - (a.width || 0)), tif = files.filter((f) => /tiff?/.test(f.mimetype)).sort((a, b) => (a.size || 0) - (b.size || 0));
  const best = jpgs[0] && (jpgs[0].width || 0) >= 1000 ? jpgs[0] : tif[0] || jpgs[0]; if (!best) return null;
  const thumb = jpgs.filter((f) => (f.width || 0) >= 150).at(-1) || jpgs.at(-1) || best, idn = String(idUrl).replace(/\/$/, '').split('/').pop();
  return { id: 'loc:' + idn, title: cut(plain([].concat(it.title || d.title || '')[0]), 200), author: cut(plain([].concat(it.contributor_names || it.creator || 'Unknown')[0]), 160), year: yearOf(it.date || it.date_issued || it.created_published), date: plain(it.date), source: 'Library of Congress', url: `https://www.loc.gov/item/${idn}/`, licence: 'No known restrictions on publication (Library of Congress)', licenceUrl: 'https://www.loc.gov/legal/', width: best.width, height: best.height, thumb: thumb.url, scan: best.url, bytes: best.size, about: cut(plain([].concat(it.notes || []).join(' ')), 300) };
}

async function metItem(id) {
  const o = await ask('https://collectionapi.metmuseum.org/public/collection/v1/objects/' + id);
  if (!o.isPublicDomain || !o.primaryImage) return null;
  return { id: 'met:' + id, title: cut(plain(o.title), 200), author: plain(o.artistDisplayName) || plain(o.culture) || 'Unknown', year: o.objectEndDate || yearOf(o.objectDate), date: plain(o.objectDate), source: 'The Metropolitan Museum of Art, Open Access', url: o.objectURL, licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', thumb: o.primaryImageSmall || o.primaryImage, scan: o.primaryImage, about: cut(plain(o.medium), 200) };
}

const AIC_FIELDS = 'id,title,image_id,date_display,date_start,date_end,artist_title,is_public_domain,thumbnail,medium_display';
function aicItem(o) {
  if (!o.is_public_domain || !o.image_id) return null;
  const w = o.thumbnail?.width || 0;
  return { id: 'aic:' + o.id, title: cut(plain(o.title), 200), author: plain(o.artist_title) || 'Unknown', year: o.date_end || yearOf(o.date_display), date: plain(o.date_display), source: 'Art Institute of Chicago', url: 'https://www.artic.edu/artworks/' + o.id, licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', width: w || undefined, height: o.thumbnail?.height, thumb: `https://www.artic.edu/iiif/2/${o.image_id}/full/400,/0/default.jpg`, scan: `https://www.artic.edu/iiif/2/${o.image_id}/full/${w && w < 1686 ? 843 : 1686},/0/default.jpg`, about: cut(plain(o.medium_display), 200) };
}

function cmaItem(o) {
  const im = o.images || {}; if (o.share_license_status !== 'CC0' || !(im.print || im.web)) return null;
  const b = im.print || im.web;
  return { id: 'cleveland:' + o.id, title: cut(plain(o.title), 200), author: plain(o.creators?.[0]?.description) || 'Unknown', year: o.creation_date_latest || yearOf(o.creation_date), date: plain(o.creation_date), source: 'The Cleveland Museum of Art', url: o.url, licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', width: Number(b.width) || undefined, height: Number(b.height) || undefined, thumb: (im.web || b).url, scan: b.url, about: cut(plain(o.technique), 200) };
}

function wellcomeItem(o) {
  const loc = (o.locations || [])[0] || o.thumbnail || {}, lic = (loc.license || o.thumbnail?.license || {}).id, base = (loc.url || o.thumbnail?.url || '').replace(/\/info\.json$/, '');
  if (!['pdm', 'cc-0'].includes(lic) || !base) return null;
  return { id: 'wellcome:' + o.id, title: cut(plain(o.source?.title), 200), author: plain(o.source?.contributors?.[0]?.agent?.label) || 'Unknown', year: yearOf(o.source?.title), date: '', source: 'Wellcome Collection', url: `https://wellcomecollection.org/works/${o.source?.id}/images?id=${o.id}`, licence: lic === 'cc-0' ? 'CC0' : 'Public domain', licenceUrl: lic === 'cc-0' ? 'https://creativecommons.org/publicdomain/zero/1.0/' : 'https://creativecommons.org/publicdomain/mark/1.0/', thumb: base + '/full/!400,400/0/default.jpg', scan: base + `/full/!${LONG},${LONG}/0/default.jpg`, about: '' };
}

async function byId(id) {
  const [a, ...b] = id.split(':'), v = b.join(':');
  if (a === 'commons') { const d = await wiki({ titles: 'File:' + v }); const p = Object.values(d.query?.pages || {})[0]; const it = p && commonsItem(p); if (!it) throw new Error('not on Commons, or not clearly free: ' + v); return it; }
  if (a === 'loc') { const it = await locItem(`https://www.loc.gov/item/${v}/`); if (!it) throw new Error('the Library of Congress page does not say "no known restrictions": ' + v); return it; }
  if (a === 'met') { const it = await metItem(v); if (!it) throw new Error('not public domain at the Met: ' + v); return it; }
  if (a === 'aic') { const it = aicItem((await ask(`https://api.artic.edu/api/v1/artworks/${v}?fields=${AIC_FIELDS}`)).data); if (!it) throw new Error('not public domain at the AIC: ' + v); return it; }
  if (a === 'cleveland') { const it = cmaItem((await ask('https://openaccess-api.clevelandart.org/api/artworks/' + v)).data); if (!it) throw new Error('not CC0 at Cleveland: ' + v); return it; }
  if (a === 'wellcome') { const it = wellcomeItem(await ask(`https://api.wellcomecollection.org/catalogue/v2/images/${v}?include=source.contributors`)); if (!it) throw new Error('not free at Wellcome: ' + v); return it; }
  throw new Error('unknown archive: ' + a);
}

// ---------------------------------------------------------------- contact sheet
const ff = (a) => spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { encoding: 'utf8' });
const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
// A little number plate as a PPM picture, so no font is needed.
function plate(num, file) {
  const s = String(num), z = 5, w = (s.length * 4 + 1) * z, h = 7 * z, b = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const cx = Math.floor(x / z) - 1, cy = Math.floor(y / z) - 1, k = Math.floor(cx / 4), dx = cx - k * 4;
    const on = cx >= 0 && dx < 3 && cy >= 0 && cy < 5 && s[k] !== undefined && DIGITS[s[k]][cy * 3 + dx] === '1', o = (y * w + x) * 3;
    b[o] = on ? 0 : 255; b[o + 1] = on ? 0 : 214; b[o + 2] = on ? 0 : 0;
  }
  fs.writeFileSync(file, Buffer.concat([Buffer.from(`P6\n${w} ${h}\n255\n`), b]));
}
async function sheet(items, dir) {
  const have = [];
  for (const [i, it] of items.entries()) {
    const f = path.join(dir, `t${String(i + 1).padStart(2, '0')}.img`);
    try { fs.writeFileSync(f, await ask(it.thumb, { json: false, gap: /wikimedia/.test(it.thumb) ? 300 : 1000 })); have.push([i + 1, f]); }
    catch (e) { console.log(`   no small picture for ${i + 1}: ${e.message}`); if (e instanceof Refused) break; }
  }
  if (!have.length) return null;
  const inp = [], fl = [], C = 6, W = 300, H = 300;
  have.forEach(([num, f], k) => { const p = path.join(dir, `n${num}.ppm`); plate(num, p); inp.push('-i', f, '-i', p); fl.push(`[${k * 2}:v]scale=${W - 8}:${H - 8}:force_original_aspect_ratio=decrease,format=rgb24,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=0x222222[a${k}];[a${k}][${k * 2 + 1}:v]overlay=6:6[c${k}]`); });
  const out = path.join(dir, 'sheet.jpg'), lay = have.map((_, k) => `${(k % C) * W}_${Math.floor(k / C) * H}`).join('|');
  const join = have.length > 1 ? have.map((_, k) => `[c${k}]`).join('') + `xstack=inputs=${have.length}:layout=${lay}:fill=0x222222[o]` : '[c0]null[o]';
  const r = ff([...inp, '-filter_complex', fl.join(';') + ';' + join, '-map', '[o]', '-frames:v', '1', '-q:v', '3', out]);
  if (r.status !== 0) { console.log('   ffmpeg could not make the sheet: ' + cut(plain(r.stderr || r.error?.message), 200)); return null; }
  return out;
}

// ---------------------------------------------------------------- credits
const pieceDir = () => path.resolve(String(opt.piece || '.'));
function addCredit(c) {
  const f = path.join(pieceDir(), 'assets', 'credits.json'); fs.mkdirSync(path.dirname(f), { recursive: true });
  const list = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : [], i = list.findIndex((x) => x.id === c.id);
  if (i >= 0) list[i] = { ...c, note: c.note || list[i].note || '' }; else list.push(c);
  fs.writeFileSync(f, JSON.stringify(list, null, 2) + '\n');
}
const slug = (s) => plain(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').split('-').slice(0, 5).join('-') || 'photo';
function saveScan(raw, as) {
  const out = path.join(pieceDir(), 'assets', 'photos', as + '.jpg'); fs.mkdirSync(path.dirname(out), { recursive: true });
  const r = ff(['-i', raw, '-vf', `scale='min(iw,${LONG})':'min(ih,${LONG})':force_original_aspect_ratio=decrease:flags=lanczos,format=yuvj444p`, '-frames:v', '1', '-q:v', '2', out]);
  if (r.status !== 0) throw new Error('ffmpeg could not save the scan: ' + cut(plain(r.stderr || r.error?.message), 200));
  const s = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', out], { encoding: 'utf8' }).stdout.trim();
  return { out, size: s };
}

// ---------------------------------------------------------------- commands
async function cmdFind() {
  const words = args.join(' ').trim(), n = Number(opt.n || 24), from = String(opt.from || 'commons,loc').split(',').map((s) => s.trim()).filter(Boolean);
  if (!words) return usage();
  const bad = from.filter((s) => !SOURCES.includes(s)); if (bad.length) throw new Error('unknown archive: ' + bad.join(', ') + ' (use ' + SOURCES.join(', ') + ')');
  const seen = new Set(), per = [], notes = [];
  for (const s of from) {
    try { const all = await archives[s](words, n), ok = all.filter((x) => inYears(x.year) && !seen.has(x.id) && seen.add(x.id)); per.push(ok); notes.push(`${s} ${ok.length}`); }
    catch (e) { per.push([]); notes.push(`${s}: ${e.message}`); }
  }
  // take turns between the archives, so one big archive doesn't fill the list
  const items = []; for (let k = 0; items.length < n && per.some((l) => l[k]); k++) for (const l of per) if (l[k] && items.length < n) items.push(l[k]);
  const dir = path.join(FIND, slug(words) + (opt.year ? '-' + opt.year : '')); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const list = items.map((x, i) => ({ n: i + 1, ...x }));
  fs.writeFileSync(path.join(dir, 'list.json'), JSON.stringify(list, null, 2)); fs.writeFileSync(path.join(FIND, 'last.json'), JSON.stringify({ words, dir }));
  console.log(`"${words}": ${list.length} free pictures (${notes.join('; ')})`);
  for (const x of list) console.log(`${String(x.n).padStart(3)}  ${x.year ?? '?'}  ${x.width ? x.width + 'x' + x.height : ''}  ${x.licence.replace(/ \(.*/, '')}  ${cut(x.title, 90)}  [${x.id}]`);
  if (list.length && !opt['no-sheet']) { const s = await sheet(list, dir); if (s) console.log('sheet: ' + s.replaceAll('\\', '/')); }
  console.log('list:  ' + path.join(dir, 'list.json').replaceAll('\\', '/'));
}

async function cmdGet() {
  const key = args.join(' ').trim(); if (!key) return usage();
  let it;
  if (/^\d+$/.test(key)) { const last = JSON.parse(fs.readFileSync(path.join(FIND, 'last.json'), 'utf8')); it = JSON.parse(fs.readFileSync(path.join(last.dir, 'list.json'), 'utf8')).find((x) => x.n === Number(key)); if (!it) throw new Error(`no number ${key} in the last search ("${last.words}")`); }
  else it = await byId(key);
  const as = opt.as ? slug(String(opt.as)) : slug(it.title), raw = path.join(FIND, 'raw-' + process.pid);
  // very big files on Commons: take their own 3840 px copy instead of the original. Some TIFFs ffmpeg can't read at all: then
  // take the JPEG that Commons makes of them. It only comes in fixed widths
  const smaller = async () => { const d = await wiki({ titles: 'File:' + it.id.slice(8), iiurlwidth: String([3840, 1920, 1280, 960].find((w) => w <= it.width) ?? 500) }); return (Object.values(d.query.pages)[0].imageinfo[0].thumburl || it.scan).split('?')[0]; };
  const commons = it.id.startsWith('commons:'), big = (it.bytes > 12e6 || /\.tiff?$/i.test(it.scan)) && Math.max(it.width, it.height) > 3840, fetchTo = async (from) => { fs.mkdirSync(FIND, { recursive: true }); fs.writeFileSync(raw, await ask(from, { json: false })); return saveScan(raw, as); };
  const from = commons && big ? await smaller() : it.scan, { out, size } = await fetchTo(from).catch(async (e) => { const alt = commons ? await smaller() : from; if (alt === from) throw e; return fetchTo(alt); });
  if (opt['keep-scan']) { const big = path.join(pieceDir(), 'assets', 'scans', as + '.jpg'); fs.mkdirSync(path.dirname(big), { recursive: true }); ff(['-i', raw, '-frames:v', '1', '-q:v', '2', big]); }
  fs.rmSync(raw, { force: true });
  addCredit({ id: as, file: `assets/photos/${as}.jpg`, title: it.title, author: it.author, year: it.year, source: it.source, url: it.url, licence: it.licence, licenceUrl: it.licenceUrl || '', note: typeof opt.note === 'string' ? opt.note : '' });
  console.log(`${as}: ${size} ${out.replaceAll('\\', '/')}\n   ${it.title} (${it.author}, ${it.year ?? 'no date'}) ${it.licence}\n   ${it.url}`);
}

function cmdAdd() {
  const f = args[0]; if (!f || !opt.title || !opt.licence || !opt.url) { console.log('add needs: <file> --as <name> --title --author --year --source --url --licence [--licenceurl] [--note]'); process.exitCode = 1; return; }
  const as = slug(String(opt.as || path.parse(f).name)), { out, size } = saveScan(f, as), t = (k, d = '') => (typeof opt[k] === 'string' ? opt[k] : d);
  addCredit({ id: as, file: `assets/photos/${as}.jpg`, title: t('title'), author: t('author', 'Unknown'), year: Number(opt.year) || null, source: t('source'), url: t('url'), licence: t('licence'), licenceUrl: t('licenceurl'), note: t('note') });
  console.log(`${as}: ${size} ${out.replaceAll('\\', '/')}`);
}

function cmdCredits() {
  const f = path.join(pieceDir(), 'assets', 'credits.json'), list = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const c of list) console.log(`${c.title} (${[c.author !== 'Unknown' && c.author, c.year].filter(Boolean).join(', ')}). ${c.source}. ${c.licence}. ${c.url}`);
  const miss = list.filter((c) => !fs.existsSync(path.join(pieceDir(), c.file))); if (miss.length) { console.log('MISSING FILES: ' + miss.map((c) => c.file).join(', ')); process.exitCode = 1; }
}

function usage() {
  console.log(`find.mjs: free pictures for a collage, with their credits

  find "<words>" [--from ${SOURCES.join(',')}] [--year 1890-1930] [--n 24]
  get <number or id> [--as name] [--piece folder] [--note "..."]     downloads the scan and writes the credit
      --keep-scan also keeps the full-size original in assets/scans (better for cutting out small figures)
  add <file> --as name --title .. --author .. --year .. --source .. --url .. --licence ..   for a scan you got yourself
  credits [--piece folder]                                           prints the credit lines

Only public domain, CC0 and "no known restrictions" pictures are listed. Look at each one yourself before you use it.`);
}

try {
  if (cmd === 'find') await cmdFind(); else if (cmd === 'get') await cmdGet(); else if (cmd === 'add') cmdAdd(); else if (cmd === 'credits') cmdCredits(); else usage();
} catch (e) { console.error('find.mjs: ' + e.message); process.exitCode = 1; }
