"""Packs free PBR textures into two sheets for the street view: site/data/surfaces.webp (colour, with the
hollows darkened) and site/data/relief2.webp (which way the surface leans, and how rough it is).

    pip install pillow numpy
    python src/textures/make.py

The first thirteen come from Poly Haven (https://polyhaven.com) and are CC0: free for any use, no credit needed.
The last two are made with Material Maker, from its own examples mosaic.ptex and stone_wall.ptex (MIT):

    material_maker --export-material -o FOLDER --size 512 mosaic.ptex stone_wall.ptex
    python src/textures/make.py CACHE FOLDER FACADES

FACADES holds four unpacked sets from ambientCG (https://ambientcg.com, CC0): Facade006, Facade018A, Facade019A and
Facade020A, each as 1K-JPG. They are the walls of the modern towns, windows and all.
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
# the floor of nine scents: every stone of the mosaic takes the colour of the scent it is closest to
if len(sys.argv) > 2:
    M = lambda f: np.asarray(Image.open(os.path.join(sys.argv[2], f)).convert("RGB").resize((N, N)), np.float32) / 255
    SCENTS = np.array([[int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)] for h in "f2b431 ffb9dd 74d886 ee3d86 b56a3f ff6b2c dffaf2 5bb4f5 b7a2fb".split()], np.float32)
    d, k = M("mosaic_albedo.png"), .62
    hue = (d - d.mean(2, keepdims=True)) / (np.linalg.norm(d - d.mean(2, keepdims=True), axis=2, keepdims=True) + 1e-4)
    near = SCENTS - SCENTS.mean(1, keepdims=True); near /= np.linalg.norm(near, axis=1, keepdims=True)
    pick = SCENTS[(hue[:, :, None] * near).sum(3).argmax(2)]
    grout = np.clip((d.min(2, keepdims=True) - .55) / .3, 0, 1)
    col.append(np.clip((pick * k + .1) * (1 - grout) + .42 * grout, 0, 1)); n, r = M("mosaic_normal.png"), M("mosaic_orm.png")
    rel.append(np.dstack([n[..., 0], n[..., 1], .35 + .5 * grout[..., 0]]))
    d = M("stone_wall_albedo.png"); d = d / d.mean() * .5; n, r = M("stone_wall_normal.png"), M("stone_wall_orm.png")
    col.append(np.clip(.5 + (d - .5) * .6, 0, 1)); rel.append(np.dstack([n[..., 0], n[..., 1], r[..., 1]]))
# whole walls. Their colour stays as it is, and the third number of the relief is low only where there is glass
if len(sys.argv) > 3:
    for k in ("006", "018A", "019A", "020A"):
        M = lambda f: np.asarray(Image.open(os.path.join(sys.argv[3], k, f"Facade{k}_1K-JPG_{f}.jpg")).convert("RGB").resize((N, N), Image.LANCZOS), np.float32) / 255
        n, r = M("NormalGL"), M("Roughness")
        col.append(np.clip(M("Color") ** .86 * 1.08, 0, 1)); rel.append(np.dstack([n[..., 0], n[..., 1], r[..., 0]]))
for f, rows, q in (("surfaces.webp", col, 74), ("relief2.webp", rel, 78)):
    p = os.path.join(OUT, f)
    Image.fromarray((np.concatenate(rows) * 255 + .5).astype(np.uint8)).save(p, quality=q, method=4)
    print(f, os.path.getsize(p) >> 10, "KB")
