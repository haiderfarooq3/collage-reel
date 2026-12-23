#!/usr/bin/env python3
"""cut.py: cut a person or a thing out of a photo, on this computer, for free.

    python tools/cut.py assets/photos/start.jpg assets/cut/runner.png --box 820,400,300,760
    python tools/cut.py photo.jpg out.png --box 820,400,300,760 --on 950,600 --off 1100,700
    python tools/cut.py photo.jpg out.png --poly points.json
    python tools/cut.py --jobs assets/cuts.json [--only runner,car]

Needs Python 3.10+ with onnxruntime, numpy and pillow. The model is MobileSAM (Apache-2.0 code, MIT weights,
45 MB), downloaded once into the cache folder and checked by size and SHA-256.
All numbers (box, points, polygons) are pixels in the photo you pass in.
"""
import argparse
import ctypes
import gc
import hashlib
import json
import os
import sys
import time
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageOps

CACHE = Path(os.environ.get("COLLAGE_REEL_CACHE") or Path.home() / ".cache" / "collage-reel")
BASE = "https://huggingface.co/Acly/MobileSAM/resolve/0d3b403339b4674a82493d5e97964dd78089ddc8/"
FILES = {
    "mobile_sam_image_encoder.onnx": (28157093, "580f5fb648ea1062c0aabc26217aed56921985f03f0cbbd852bba81d760cc749"),
    "sam_mask_decoder_multi.onnx": (16496559, "8976b90a87ba50a6a72217a5ff994f7d25ce16f2229fcc1ed259e1294c622ffe"),
}
LONG = 1600  # longest side of a finished cut-out
MARGIN = 0.02  # empty border around it


# ------------------------------------------------------------------ memory: be a good neighbour
def free_gb():
    if sys.platform == "win32":
        class Status(ctypes.Structure):
            _fields_ = [("size", ctypes.c_ulong), ("load", ctypes.c_ulong)] + [(n, ctypes.c_ulonglong) for n in ("total", "free", "a", "b", "c", "d", "e")]
        s = Status()
        s.size = ctypes.sizeof(Status)
        ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(s))
        return s.free / 2**30
    try:
        for line in open("/proc/meminfo"):
            if line.startswith("MemAvailable"):
                return int(line.split()[1]) / 2**20
    except OSError:
        pass
    return 99.0  # no simple way to ask on this system


def wait_for_memory(need, minutes=20):
    told = False
    for _ in range(int(minutes * 12)):
        if free_gb() >= need:
            return
        if not told:
            print(f"waiting for {need:g} GB of free memory (now {free_gb():.1f})", flush=True)
            told = True
        time.sleep(5)
    sys.exit(f"cut.py: still less than {need:g} GB free after {minutes} minutes. Close something and try again.")


# ------------------------------------------------------------------ the model
def model_file(name):
    size, sha = FILES[name]
    f = CACHE / "models" / name
    if f.exists() and f.stat().st_size == size:
        return f
    f.parent.mkdir(parents=True, exist_ok=True)
    part = f.with_suffix(".part")
    print(f"downloading {name} ({size / 1e6:.0f} MB, once)", flush=True)
    req = urllib.request.Request(BASE + name, headers={"User-Agent": "collage-reel/0.1 (https://github.com/haiderfarooq3/collage-reel)"})
    with urllib.request.urlopen(req, timeout=120) as r, open(part, "wb") as out:
        while chunk := r.read(1 << 20):
            out.write(chunk)
    got = hashlib.sha256(part.read_bytes()).hexdigest()
    if part.stat().st_size != size or got != sha:
        part.unlink()
        sys.exit(f"cut.py: {name} did not match its checksum, so I deleted it")
    part.replace(f)
    return f


class Model:
    def __init__(self, need):
        import onnxruntime as ort
        files = [model_file(n) for n in FILES]
        wait_for_memory(need)
        o = ort.SessionOptions()
        o.intra_op_num_threads = min(4, os.cpu_count() or 4)
        o.enable_cpu_mem_arena = False
        o.log_severity_level = 3
        self.enc, self.dec = (ort.InferenceSession(str(f), o, providers=["CPUExecutionProvider"]) for f in files)
        self.enc_in = self.enc.get_inputs()[0].name

    def look(self, img):
        """img: H x W x 3 uint8. Remembers the picture so it can be asked about."""
        h, w = img.shape[:2]
        k = 1024 / max(h, w)
        small = np.asarray(Image.fromarray(img).resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS), np.float32)
        self.k, self.shape = k, (h, w)
        self.small = small.shape[:2]
        self.emb = self.enc.run(None, {self.enc_in: small})[0]

    def ask(self, box=None, on=(), off=(), prior=None):
        """Four guesses (256-grid logits) for this box and these points, each with the model's own score."""
        pts, lab = [], []
        for p in on:
            pts.append(p), lab.append(1)
        for p in off:
            pts.append(p), lab.append(0)
        if box is not None:
            pts += [box[:2], box[2:]]
            lab += [2, 3]
        else:
            pts.append((0, 0)), lab.append(-1)
        feed = {
            "image_embeddings": self.emb,
            "point_coords": (np.array(pts, np.float32) * self.k)[None],
            "point_labels": np.array(lab, np.float32)[None],
            "mask_input": np.zeros((1, 1, 256, 256), np.float32) if prior is None else prior[None, None].astype(np.float32),
            "has_mask_input": np.array([0.0 if prior is None else 1.0], np.float32),
            "orig_im_size": np.array(self.shape, np.float32),
        }
        names = [i.name for i in self.dec.get_inputs()]
        _, iou, low = self.dec.run(None, {n: feed[n] for n in names})
        return low[0], iou[0]

    def best(self, box, on, off, prior=None):
        """The guess that fills the box you drew, holds your --on points and leaves out the --off points."""
        low, iou = self.ask(box, on, off, prior)
        k = self.k / 4  # picture pixels to the 256 grid
        want = [v * k for v in box]
        top = None
        for i in range(len(iou)):
            yy, xx = np.nonzero(low[i, :max(1, round(self.small[0] / 4)), :max(1, round(self.small[1] / 4))] > 0)
            if not len(yy):
                continue
            has = [xx.min(), yy.min(), xx.max() + 1, yy.max() + 1]
            iw, ih = min(want[2], has[2]) - max(want[0], has[0]), min(want[3], has[3]) - max(want[1], has[1])
            both = max(0, iw) * max(0, ih)
            fit = both / ((want[2] - want[0]) * (want[3] - want[1]) + (has[2] - has[0]) * (has[3] - has[1]) - both)
            at = lambda p: low[i, min(255, int(p[1] * k)), min(255, int(p[0] * k))] > 0
            right = np.mean([at(p) for p in on] + [not at(p) for p in off]) if len(on) + len(off) else 1
            v = float(iou[i]) * fit * (0.3 + 0.7 * right)
            if top is None or v > top[2]:
                top = (low[i], float(iou[i]), v)
        return top or (low[0], float(iou[0]), 0.0)

    def full(self, low):
        """256-grid logits to picture size."""
        h, w = self.shape
        gh, gw = self.small[0] / 4, self.small[1] / 4
        im = Image.fromarray(low.astype(np.float32), "F").resize((w, h), Image.BICUBIC, box=(0, 0, gw, gh))
        return np.asarray(im)


# ------------------------------------------------------------------ picture maths
def blur(a, r):
    """Box average with radius r, edges handled properly."""
    r = int(r)
    if r < 1:
        return a.astype(np.float32)
    out = a.astype(np.float64)
    for ax in (0, 1):
        n = out.shape[ax]
        c = np.concatenate([np.zeros_like(np.take(out, [0], ax)), np.cumsum(out, ax)], ax)
        i = np.arange(n)
        hi, lo = np.minimum(i + r + 1, n), np.maximum(i - r, 0)
        shape = [1] * out.ndim
        shape[ax] = n
        out = (np.take(c, hi, ax) - np.take(c, lo, ax)) / (hi - lo).reshape(shape)
    return out.astype(np.float32)


def follow_edges(mask, grey, r, eps):
    """Guided filter: lets a rough mask snap to the edges in the photo."""
    mg, mm = blur(grey, r), blur(mask, r)
    a = (blur(grey * mask, r) - mg * mm) / (blur(grey * grey, r) - mg * mg + eps)
    b = mm - a * mg
    return np.clip(blur(a, r) * grey + blur(b, r), 0, 1)


def label(m, diag=True):
    """Numbered blobs of a yes/no picture, without scipy."""
    h, w = m.shape
    parent, rows, prev = [], [], []
    d = 1 if diag else 0

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for y in range(h):
        e = np.flatnonzero(np.diff(np.concatenate(([0], m[y].astype(np.int8), [0]))))
        cur = []
        for s, t in zip(e[::2], e[1::2]):
            me = len(parent)
            parent.append(me)
            for ps, pt, pi in prev:
                if ps < t + d and pt + d > s:
                    parent[root(pi)] = root(me)
            cur.append((s, t, me))
        rows.append(cur)
        prev = cur
    out, names = np.zeros((h, w), np.int32), {}
    for y, cur in enumerate(rows):
        for s, t, i in cur:
            out[y, s:t] = names.setdefault(root(i), len(names) + 1)
    return out, len(names)


def shrink(a, long, how=Image.BOX):
    h, w = a.shape
    k = min(1, long / max(h, w))
    return np.asarray(Image.fromarray(a.astype(np.float32), "F").resize((max(1, round(w * k)), max(1, round(h * k))), how))


def grow_to(a, shape):
    return np.asarray(Image.fromarray(a.astype(np.float32), "F").resize((shape[1], shape[0]), Image.BILINEAR))


def tidy(alpha, keep, holes):
    """Keep blob number `keep` (1 = biggest, 0 = all of them) and close small holes."""
    s = shrink(alpha, 700)
    lab, n = label(s > 0.5)
    if n == 0:
        sys.exit("cut.py: nothing found there. Try a tighter --box, or put a point on it with --on x,y")
    size = np.bincount(lab.ravel(), minlength=n + 1)[1:]
    order = np.argsort(-size)
    if keep:
        if keep > n:
            sys.exit(f"cut.py: there are only {n} separate pieces, so --keep {keep} is too high")
        mine = lab == order[keep - 1] + 1
    else:
        mine = np.isin(lab, 1 + np.flatnonzero(size > size.max() * 0.002))
    near = blur(mine, 3) > 0.02  # the piece plus its soft edge
    alpha = alpha * np.clip(grow_to(near, alpha.shape) * 1.5, 0, 1)
    if holes > 0:
        gap, k = label(~mine, diag=False)
        area = np.bincount(gap.ravel(), minlength=k + 1)
        edge = set(np.unique(np.concatenate([gap[0], gap[-1], gap[:, 0], gap[:, -1]])))
        small = [i for i in range(1, k + 1) if i not in edge and area[i] < holes * mine.sum()]
        if small:
            alpha = np.maximum(alpha, np.clip(grow_to(blur(np.isin(gap, small), 1) > 0.05, alpha.shape) * 1.2, 0, 1))
    return alpha, n


def pull_colour_in(rgb, alpha):
    """Edge pixels are half background. Give them the colour of the thing itself, so no light line stays."""
    solid = (alpha > 0.97).astype(np.float32)
    out, left = rgb.astype(np.float32).copy(), alpha <= 0.97
    for r in (2, 5, 12, 30, 80):
        w = blur(solid, r)
        ok = left & (w > 0.02)
        if ok.any():
            c = np.stack([blur(rgb[..., i] * solid, r) for i in range(3)], -1) / np.maximum(w, 1e-4)[..., None]
            out[ok] = c[ok]
            left &= ~ok
    return out


# ------------------------------------------------------------------ polygons
def draw(polys, shape, at):
    im = Image.new("L", (shape[1] * 2, shape[0] * 2), 0)
    for p in polys:
        ImageDraw.Draw(im).polygon([((x - at[0]) * 2, (y - at[1]) * 2) for x, y in p], fill=255)
    return np.asarray(im.resize((shape[1], shape[0]), Image.BOX), np.float32) / 255


def read_poly(p):
    """A list of points = cut along this line, no model. {"within": .., "add": .., "remove": ..} = help the model:
    a lasso it must stay inside, parts it missed, parts it should drop."""
    d = json.loads(Path(p).read_text(encoding="utf-8")) if isinstance(p, (str, Path)) else p
    many = lambda v: [] if not v else ([v] if isinstance(v[0][0], (int, float)) else v)
    if isinstance(d, list):
        return many(d), [], [], []
    return tuple(many(d.get(k)) for k in ("cut", "within", "add", "remove"))


# ------------------------------------------------------------------ one cut
def cut(photo, out, get_model, box=None, on=(), off=(), poly=None, keep=1, holes=0.01, edge=1.0, fine=True, long=LONG, preview=None):
    im = ImageOps.exif_transpose(Image.open(photo)).convert("RGB")
    W, H = im.size
    line, within, add, remove = read_poly(poly) if poly else ([], [], [], [])
    if (line or within) and not box:
        xs, ys = [x for p in line + within for x, _ in p], [y for p in line + within for _, y in p]
        box = [min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)]
    x, y, w, h = box or [0, 0, W, H]
    pad = 0.12 * max(w, h) if box else 0
    x0, y0, x1, y1 = (int(max(0, x - pad)), int(max(0, y - pad)), int(min(W, x + w + pad)), int(min(H, y + h + pad)))
    rgb = np.asarray(im.crop((x0, y0, x1, y1)))
    grey = rgb.astype(np.float32) @ np.array([0.299, 0.587, 0.114], np.float32) / 255
    unit = max(rgb.shape[:2]) / 1024  # one "pixel" at the size the model sees
    score = 1.0
    if line:
        alpha = draw(line, rgb.shape[:2], (x0, y0))
        alpha = blur(alpha, max(1, round(unit)))
    else:
        m = get_model()
        m.look(rgb)
        b = (x - x0, y - y0, x + w - x0, y + h - y0)
        on, off = [(p[0] - x0, p[1] - y0) for p in on], [(p[0] - x0, p[1] - y0) for p in off]
        low, score, good = m.best(b, on, off)
        for _ in range(2):  # show the model its own answer: often cleaner, but only take it when it is
            low2, score2, good2 = m.best(b, on, off, prior=low)
            if good2 >= good:
                low, score, good = low2, score2, good2
        logit = m.full(low)
        if fine:  # the second look may move the edge, but not punch holes in the middle or jump to a neighbour
            near = blur(logit > 0, max(3, round(18 * unit)))
            logit = np.where(near > 0.985, np.maximum(logit, 4), np.where(near < 0.015, np.minimum(logit, -4), closer(m, rgb, logit, off)))
        # inside is solid, outside is empty, and only in a thin band along the edge does the photo decide
        r = max(2, round(4 * unit))
        solid = (logit > 0).astype(np.float32)
        snapped = follow_edges(1 / (1 + np.exp(-np.clip(logit * 1.5, -30, 30))), grey, r, 2e-3)
        near = blur(solid, r)
        band = np.clip(np.minimum(near, 1 - near) * 12, 0, 1)
        alpha = solid * (1 - band) + snapped * band
    if within:
        alpha = np.minimum(alpha, blur(draw(within, rgb.shape[:2], (x0, y0)), max(1, round(unit))))
    if add:
        alpha = np.maximum(alpha, blur(draw(add, rgb.shape[:2], (x0, y0)), max(1, round(unit))))
    if remove:
        alpha = np.minimum(alpha, 1 - blur(draw(remove, rgb.shape[:2], (x0, y0)), max(1, round(unit))))
    alpha, pieces = tidy(alpha, keep, holes)
    if not line and edge:  # step in a hair's breadth, so no background comes along
        r = max(1, round(edge * unit))
        alpha = np.clip((blur(alpha, r) - 0.5) * 2.2 + 0.28, 0, 1)
    alpha[alpha < 0.02] = 0
    ys, xs = np.flatnonzero((alpha > 0.1).any(1)), np.flatnonzero((alpha > 0.1).any(0))
    if not len(ys):
        sys.exit("cut.py: the cut came out empty")
    mg = round(MARGIN * max(ys[-1] - ys[0], xs[-1] - xs[0]))
    col = pull_colour_in(rgb, alpha)
    full = np.dstack([col, alpha * 255]).clip(0, 255).astype(np.uint8)
    # a border that hangs over the photo's own edge is simply empty
    t, l, bt, rt = ys[0] - mg, xs[0] - mg, ys[-1] + 1 + mg, xs[-1] + 1 + mg
    canvas = np.zeros((bt - t, rt - l, 4), np.uint8)
    sy, sx = max(0, t), max(0, l)
    part = full[sy:min(full.shape[0], bt), sx:min(full.shape[1], rt)]
    canvas[sy - t:sy - t + part.shape[0], sx - l:sx - l + part.shape[1]] = part
    res = Image.fromarray(canvas, "RGBA")
    k = min(1, long / max(res.size))
    if k < 1:
        # resize with the colour kept apart from the see-through part, otherwise a dark or light line appears
        rgb_s = res.convert("RGB").resize((round(res.width * k), round(res.height * k)), Image.LANCZOS)
        a_s = res.getchannel("A").resize(rgb_s.size, Image.LANCZOS)
        res = Image.merge("RGBA", (*rgb_s.split(), a_s))
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    res.save(out, optimize=True)
    if preview:
        look(res, preview)
    cover = float((alpha > 0.5).mean())
    print(f"{Path(out).name}: {res.width}x{res.height}, model score {score:.2f}, {pieces} piece{'s' if pieces != 1 else ''} found, covers {cover:.0%} of the box", flush=True)
    return res


def closer(m, rgb, logit, off):
    """Look again at four overlapping quarters, with the first answer as a hint. Twice the detail."""
    h, w = rgb.shape[:2]
    if max(h, w) < 900:
        return logit
    tall, wide = h > w * 1.6, w > h * 1.6
    ny, nx = (2 if not wide else 1), (2 if not tall else 1)
    th, tw = int(h * (0.62 if ny == 2 else 1)), int(w * (0.62 if nx == 2 else 1))
    tot, wt = np.zeros((h, w), np.float32), np.zeros((h, w), np.float32)
    for ty in ([0, h - th] if ny == 2 else [0]):
        for tx in ([0, w - tw] if nx == 2 else [0]):
            hint = logit[ty:ty + th, tx:tx + tw]
            yy, xx = np.nonzero(hint > 0)
            fy, fx = np.minimum(np.arange(th) + 1, th - np.arange(th)), np.minimum(np.arange(tw) + 1, tw - np.arange(tw))
            soft = np.minimum(np.outer(np.minimum(fy / (th * 0.15), 1), np.minimum(fx / (tw * 0.15), 1)), 1).astype(np.float32) + 1e-3
            new = hint
            if len(yy) > 0.01 * th * tw and len(yy) < 0.98 * th * tw:
                m.look(rgb[ty:ty + th, tx:tx + tw])
                k = 256 / max(th, tw)
                gh, gw = max(1, round(th * k)), max(1, round(tw * k))
                prior = np.full((256, 256), -8.0, np.float32)
                prior[:gh, :gw] = np.asarray(Image.fromarray(hint.astype(np.float32), "F").resize((gw, gh), Image.BILINEAR))
                b = (int(xx.min()), int(yy.min()), int(xx.max()) + 1, int(yy.max()) + 1)
                no = [(p[0] - tx, p[1] - ty) for p in off if tx <= p[0] < tx + tw and ty <= p[1] < ty + th]
                cand = m.full(m.best(b, (), no, prior=prior)[0])
                a, c = hint > 0, cand > 0
                agree = (a & c).sum() / max(1, (a | c).sum())
                if agree > 0.9:  # only trust the closer look when it is talking about the same thing
                    new = cand
            tot[ty:ty + th, tx:tx + tw] += new * soft
            wt[ty:ty + th, tx:tx + tw] += soft
    return tot / wt


def look(res, file):
    """The cut-out on a checkerboard, half light and half dark, so a bad edge shows."""
    k = min(1, 900 / max(res.size))
    r = res.resize((max(1, round(res.width * k)), max(1, round(res.height * k))), Image.LANCZOS)
    y, x = np.mgrid[0:r.height, 0:r.width]
    sq = ((x // 18 + y // 18) % 2).astype(np.uint8)
    pane = lambda a, b: Image.fromarray(np.dstack([np.where(sq, a[i], b[i]) for i in range(3)]).astype(np.uint8))
    both = Image.new("RGB", (r.width * 2 + 10, r.height), (120, 120, 120))
    for i, bg in enumerate([pane((225, 60, 150), (245, 110, 180)), pane((20, 60, 40), (30, 90, 60))]):
        bg.paste(r, (0, 0), r)
        both.paste(bg, (i * (r.width + 10), 0))
    Path(file).parent.mkdir(parents=True, exist_ok=True)
    both.save(file, quality=90)


# ------------------------------------------------------------------ command line
def nums(s, n):
    v = [float(p) for p in str(s).split(",")]
    if len(v) != n:
        raise argparse.ArgumentTypeError(f"needs {n} numbers with commas, like {','.join(['100'] * n)}")
    return v


def main():
    ap = argparse.ArgumentParser(description="Cut a person or a thing out of a photo, locally and free.")
    ap.add_argument("photo", nargs="?")
    ap.add_argument("out", nargs="?")
    ap.add_argument("--box", type=lambda s: nums(s, 4), help="x,y,w,h: only look inside this box")
    ap.add_argument("--on", type=lambda s: nums(s, 2), action="append", default=[], help="x,y: this spot belongs to it (can be repeated)")
    ap.add_argument("--off", type=lambda s: nums(s, 2), action="append", default=[], help="x,y: this spot does not (can be repeated)")
    ap.add_argument("--poly", help="JSON with points: cut along a line you draw, or add/remove parts")
    ap.add_argument("--keep", type=int, default=1, help="which piece to keep: 1 = biggest, 2 = second, 0 = all")
    ap.add_argument("--holes", type=float, default=0.01, help="close holes smaller than this share of the cut-out (0 = leave them)")
    ap.add_argument("--edge", type=float, default=1.0, help="how far to step inside the edge")
    ap.add_argument("--quick", action="store_true", help="skip the closer second look")
    ap.add_argument("--long", type=int, default=LONG, help="longest side of the result")
    ap.add_argument("--preview", help="where to write the checkerboard picture (default: a _look folder next to the cut-out)")
    ap.add_argument("--jobs", help="JSON list of cuts: [{id, photo, box, on, off, poly, keep, ...}]")
    ap.add_argument("--only", help="with --jobs: just these ids, with commas")
    ap.add_argument("--need", type=float, default=2.0, help="GB of free memory to wait for before loading the model")
    a = ap.parse_args()
    held = []

    def get_model():
        if not held:
            held.append(Model(a.need))
        return held[0]

    if a.jobs:
        jf = Path(a.jobs).resolve()
        jobs = json.loads(jf.read_text(encoding="utf-8"))
        only = set(a.only.split(",")) if a.only else None
        for j in jobs:
            if only and j["id"] not in only:
                continue
            kw = {k: j[k] for k in ("box", "on", "off", "poly", "keep", "holes", "edge", "fine", "long") if k in j}
            if isinstance(kw.get("poly"), str):
                kw["poly"] = jf.parent / kw["poly"]
            src = jf.parent / ("scans" if j.get("scan") else "photos") / (j.get("photo", j["id"]) + ".jpg")
            cut(src, jf.parent / "cut" / (j["id"] + ".png"), get_model, preview=jf.parent / "cut" / "_look" / (j["id"] + ".jpg"), **kw)
            gc.collect()
        return
    if not a.photo or not a.out:
        ap.error("give me a photo and a name for the cut-out, or --jobs")
    pv = a.preview or Path(a.out).parent / "_look" / (Path(a.out).stem + ".jpg")
    cut(a.photo, a.out, get_model, a.box, a.on, a.off, a.poly, a.keep, a.holes, a.edge, not a.quick, a.long, pv)


if __name__ == "__main__":
    main()
