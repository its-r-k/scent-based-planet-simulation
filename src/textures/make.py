"""Packs free PBR textures into two sheets for the street view: site/data/surfaces.webp (colour, with the
hollows darkened) and site/data/relief2.webp (which way the surface leans, and how rough it is).

    pip install pillow numpy
    python src/textures/make.py

Every texture comes from Poly Haven (https://polyhaven.com) and is CC0: free for any use, no credit needed.
"""
import json, os, sys, urllib.request
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../site/data")
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "cache")
N = 512
# in the order of the surface numbers in site/ground.js. The last number: how much of the texture's own colour to keep
SETS = [("grass", "aerial_grass_rock", .28), ("earth", "brown_mud_leaves_01", .6), ("brick", "red_brick_03", .25),
        ("plaster", "beige_wall_001", .3), ("wood", "wood_planks_grey", .5), ("tile", "clay_roof_tiles_02", .25),
        ("road", "asphalt_02", .5), ("cloth", "rough_linen", 0), ("leaf", "forest_leaves_02", .2),
        ("rock", "rock_face_03", .5), ("sand", "coast_sand_01", .4), ("snow", "snow_field_aerial", .2), ("pave", "concrete_pavers", .5)]
MAPS = {"d": ["Diffuse", "col_1"], "n": ["nor_gl"], "r": ["Rough"], "a": ["AO"]}


def get(name, asset, k):
    f = os.path.join(CACHE, f"{name}_{k}.jpg")
    if not os.path.exists(f):
        os.makedirs(CACHE, exist_ok=True)
        ask = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "texture-packer"}), timeout=60).read()
        files = json.loads(ask(f"https://api.polyhaven.com/files/{asset}"))
        url = next(files[m]["1k"]["jpg"]["url"] for m in MAPS[k] if m in files)
        open(f, "wb").write(ask(url))
    return np.asarray(Image.open(f).convert("RGB").resize((N, N), Image.LANCZOS), np.float32) / 255


col, rel = [], []
for name, asset, keep in SETS:
    d, n, r, a = (get(name, asset, k) for k in "dnra")
    g = d.mean(2, keepdims=True)
    d = (g + (d - g) * keep) * (.45 + .55 * a[..., :1])
    d = d / d.mean() * .5                       # a multiplier: one half means "leave the colour alone"
    s = d.std()
    d = .5 + (d - .5) * min(1.35, max(.55, .105 / max(s, 1e-3)))
    col.append(np.clip(d, 0, 1))
    rel.append(np.dstack([n[..., 0], n[..., 1], r[..., 0]]))
    print(name, asset, "contrast %.3f" % s, "rough %.2f" % r.mean())
for f, rows, q in (("surfaces.webp", col, 74), ("relief2.webp", rel, 78)):
    p = os.path.join(OUT, f)
    Image.fromarray((np.concatenate(rows) * 255 + .5).astype(np.uint8)).save(p, quality=q, method=4)
    print(f, os.path.getsize(p) >> 10, "KB")
