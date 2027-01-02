"""The people of the street, from a real human shape, and what they ride: a horse and a car.

    python src/models/people.py human_base_meshes_bundle.blend [picture.png]

The body comes from Blender's own Human Base Meshes, which are CC0:
https://download.blender.org/demo/asset-bundles/human-base-meshes/human-base-meshes-bundle-v1.4.1.zip
It is made lighter, stood up straight, cut at the hips, shoulders and neck, and dressed. A leg hangs from the hip
and an arm from the shoulder; the page bends them at the knee and the elbow.
Adds its models to site/data/models.json. Run `node src/models/smooth.js` and `node src/models/lod.js` afterwards.
"""
import json, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make
from make import Model, CLOTH, WOOD, OUT
import bpy, bmesh
from mathutils import Matrix, Vector, bvhtree, kdtree, noise

BLEND = sys.argv[1]
W = (1, 1, 1)
HEAD, LIPS, LIDS, EAR, CHEST, BELLY, PELVIS, UPPER, FORE, THIGH, SHIN = (17, 22), (7, 8), (2, 3), (4,), 1, 19, 18, 21, 12, 24, 15


def read(name):
    """One body: height 1, feet on the ground, facing -y, and which part each face belongs to. Only the half x > 0 has its limbs kept."""
    with bpy.data.libraries.load(BLEND) as (a, b): b.objects = [name, name + ".eye.L", name + ".eye.R"]
    o, *eyes = b.objects
    V = np.array([v.co[:] for v in o.data.vertices]); M = np.array(o.matrix_world); V = V @ M[:3, :3].T
    F = [list(p.vertices) for p in o.data.polygons]; S = np.zeros(len(F), int); o.data.attributes[".sculpt_face_set"].data.foreach_get("value", S)
    lo, H = V[:, 2].min(), np.ptp(V[:, 2]); V = (V - [(V[:, 0].max() + V[:, 0].min()) / 2, 0, lo]) / H
    return V, F, S


def part(V, F, keep):
    """The faces that keep() likes, as a mesh of their own."""
    idx, out = {}, []
    for i, f in enumerate(F):
        if keep(i, f): out.append([idx.setdefault(v, len(idx)) for v in f])
    return V[list(idx)], out


def cut(V, F, planes, fill=False):
    """Clean cuts: each plane is a point and the direction of the side that goes."""
    b = bmesh.new(); vs = [b.verts.new(tuple(v)) for v in V]; [b.faces.new([vs[i] for i in f]) for f in F if len(set(f)) == len(f)]
    for p, n in planes: bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], dist=1e-6, plane_co=p, plane_no=n, clear_outer=True)
    if fill: bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary and abs(e.verts[0].co.x) > .05 and e.verts[0].co.z > .62], sides=0); bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 4])
    b.verts.index_update(); return np.array([v.co[:] for v in b.verts]), [[v.index for v in f.verts] for f in b.faces]


def edge(V, F, n=8):
    """Evens out a ragged edge, and says how far each corner is from it."""
    V = V.copy(); ed = {}
    for f in F:
        for a, b in zip(f, f[1:] + f[:1]): k = (min(a, b), max(a, b)); ed[k] = ed.get(k, 0) + 1
    nb = {}
    for (a, b), c in ed.items():
        if c == 1: nb.setdefault(a, []).append(b); nb.setdefault(b, []).append(a)
    for _ in range(n): V.__setitem__(list(nb), np.array([V[i] * .4 + V[q].mean(0) * .6 for i, q in nb.items()]))
    R = V[list(nb)]; return V, np.array([np.linalg.norm(R - v, axis=1).min() for v in V])


def lighter(V, F, n):
    me = bpy.data.meshes.new("t"); me.from_pydata([tuple(v) for v in V], [], F); ob = bpy.data.objects.new("t", me); make.scene.collection.objects.link(ob)
    t = sum(len(f) - 2 for f in F); m = ob.modifiers.new("d", "DECIMATE"); m.ratio = min(1, n / t); m.use_symmetry = False
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; V, F = np.array([v.co[:] for v in e.vertices]), [list(p.vertices) for p in e.polygons]
    bpy.data.objects.remove(ob); return V, F


def grow(V, F, d, smooth=0):
    """Cloth: the skin, smoothed and then pushed outwards by d (a number, or one for each corner)."""
    V = V.copy(); nb = [set() for _ in V]; ed = {}
    for f in F:
        for a, b in zip(f, f[1:] + f[:1]): nb[a].add(b); nb[b].add(a); k = (min(a, b), max(a, b)); ed[k] = ed.get(k, 0) + 1
    rim = {v for k, c in ed.items() if c == 1 for v in k}
    for _ in range(smooth): V = np.array([V[i] if i in rim or not nb[i] else V[i] * .5 + V[list(nb[i])].mean(0) * .5 for i in range(len(V))])
    N = np.zeros_like(V)
    for f in F:
        p = V[f]; n = np.cross(p[1] - p[0], p[2] - p[0]); N[f] += n
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    return V + N * np.asarray(d).reshape(-1, 1)


def add(m, V, F, col=W, mat=0):
    """Puts a mesh into a model. col and mat may depend on the middle of each face."""
    vs = [m.bm.verts.new(tuple(v)) for v in V]
    for f in F:
        try: q = m.bm.faces.new([vs[i] for i in f])
        except ValueError: continue
        c = V[f].mean(0); q[m.col] = Vector(col(c) if callable(col) else col); q[m.mat] = mat(c) if callable(mat) else mat


def turn(a, b):
    """The turn that takes direction a to direction b."""
    return np.array(Vector(a).rotation_difference(Vector(b)).to_matrix())


def straight(V, joints, ends):
    """Moves a limb whose joints stand at `joints` so that they stand at `ends`. Each part turns; the skin blends between."""
    (a, b, c), (p, q, r) = np.array(joints), np.array(ends); k1, k2 = np.linalg.norm(q - p) / np.linalg.norm(b - a), np.linalg.norm(r - q) / np.linalg.norm(c - b)
    R1, R2 = turn(b - a, q - p) * k1, turn(c - b, r - q) * k2; ax = (c - a) / np.linalg.norm(c - a); t = (V - b) @ ax
    w = np.clip(.5 + t / .05, 0, 1)[:, None]; w = w * w * (3 - 2 * w)
    return ((V - a) @ R1.T + p) * (1 - w) + ((V - b) @ R2.T + q) * w


def ring(V, F, S, a, b):
    """Where part a meets part b."""
    va = {v for f, s in zip(F, S) if s == a for v in f}; vb = {v for f, s in zip(F, S) if s in (b if isinstance(b, tuple) else (b,)) for v in f}
    return np.array([V[i] for i in va & vb if V[i][0] > .02]).mean(0)


OUTM = {}
BODIES = {"": "GEO-body_male_realistic", "2": "GEO-body_female_realistic"}


def person(tag):
    V, F, S = read(BODIES[tag]); cen = np.array([V[f].mean(0) for f in F]); HANDS = [s for s in np.unique(S) if s == 9 or 64 <= s <= 83]; FEET = [s for s in np.unique(S) if s in (14, 25) or 46 <= s <= 63]
    right = lambda i: cen[i][0] > 0
    knee, ankle = ring(V, F, S, THIGH, SHIN), ring(V, F, S, SHIN, 14); elbow, wrist = ring(V, F, S, UPPER, FORE), ring(V, F, S, FORE, 9)
    hip = np.array([.052, .0, .5]); shoulder = np.array([.098 if not tag else .084, .012, .803])
    LEG, ARM = [hip, knee, ankle], [shoulder, elbow, wrist]
    legE, armE = [(0, 0, 0), (0, -.006, -.235), (0, .012, -.452)], [(0, 0, 0), (0, .006, -.152), (0, -.008, -.272)]

    # ---- the head: skin, lips, ears, eyes and brows. The neck goes down into the collar
    hv, hf = part(V, F, lambda i, f: S[i] in HEAD + LIPS + LIDS + EAR or S[i] == CHEST and V[f][:, 2].max() > .83 and abs(cen[i][0]) < .075); hv, hf = cut(hv, hf, [((0, 0, .836), (0, 0, -1)), ((.040, 0, .84), (1, 0, -.35)), ((-.040, 0, .84), (-1, 0, -.35)), ((0, .024, .84), (0, 1, -.5))])
    kd = kdtree.KDTree(len(cen)); [kd.insert(c, i) for i, c in enumerate(cen)]; kd.balance(); at = lambda c: S[kd.find(c)[1]]
    lv, lf = lighter(hv, hf, 1150); off = np.array([0, .028, -.865]); m = Model("head" + tag, True)
    def skin(c):
        s = at(c - off)
        return (.84, .56, .53) if s in LIPS and abs(c[0]) < .018 and .012 < c[2] + 0 < .05 else (1, .93, .91) if s in EAR else W
    add(m, lv + off, lf, skin, 0)
    for x in (-.0195, .0195):
        e = np.array([x, -.0705, .9345]) + off; r = .0082
        m.ball(tuple(e), (r, r, r), (.93, .92, .90), -10, 2)
        m.cyl(tuple(e + [0, -.0074, 0]), .0040, .0040, .0016, (.24, .14, .08), -10, 10, (math.pi / 2, 0, 0)); m.cyl(tuple(e + [0, -.0080, 0]), .0019, .0019, .0016, (.02, .02, .02), -10, 8, (math.pi / 2, 0, 0))
        # a brow: short strokes laid on the bone over the eye
        for q in np.linspace(-1, 1, 6):
            X = x * 1.09 + q * .0092; Z = .9488 + .0022 * (1 - q * q) - (.0016 if q * x > 0 else 0) * q * np.sign(x); near = hv[(abs(hv[:, 0] - X) < .004) & (abs(hv[:, 2] - Z) < .004)]
            if len(near): m.box((X, near[:, 1].min() + .028 - .0004, Z - .865), (.0045, .0022, .0026 if not tag else .0017), (.20, .14, .11), -10, (0, 0, .25 * q))
    OUTM["head" + tag] = m.finish(False)

    # ---- hair grows where hair grows: back of a line over the brow, in front of and behind the ear
    def scalp(i, f, low=.905):
        x, y, z = cen[i]; line = .962 - max(0, (y + .055)) * (1.25 if y < -.012 else .0) ; line = .962 if y < -.05 else .962 - (y + .05) * 1.15 if y < -.018 else low
        return S[i] in HEAD and z > line
    def hair(name, d, low=.9, extra=None, n=560):
        v, f = part(V, F, lambda i, f: scalp(i, f, low)); v, _ = edge(v, f, 14); v, f = lighter(v, f, n); v, e = edge(v, f, 3); v = grow(v, f, [.0016 + d * min(1, q / .030) ** .6 * (1 + .30 * noise.noise(Vector((p[0] * 70, p[1] * 22, p[2] * 22)))) for p, q in zip(v, e)], 1)
        m = Model(name + tag, True); add(m, v + off, f, lambda c: [.82 + .36 * abs(noise.noise(Vector((c[0] * 190, c[1] * 24, c[2] * 24))))] * 3, 0)
        if extra: extra(m)
        OUTM[name + tag] = m.finish(False)
    hair("hair", .0115)
    def bun(m): m.ball((0, .078, .104), (.026, .024, .025), (.9,) * 3, 0, 2, .12, 3); m.cyl((0, .056, .104), .016, .016, .014, (.7,) * 3, 0, 9, (math.pi / 2 + .5, 0, 0))
    hair("bun", .0100, .9, bun)
    def fall(m):  # down to the shoulders, drawn in towards the neck
        rows = []
        for j, z in enumerate(np.linspace(.090, -.060, 7)):
            t = j / 6; rows.append([((.0605 - .006 * t + .002 * math.sin(a * 9)) * math.cos(a), .012 + (.062 - .018 * t + .002 * math.sin(a * 11)) * math.sin(a), z + (.006 * math.sin(a * 7) if j == 6 else 0)) for a in np.linspace(-.15, math.pi + .15, 13)])
        v = np.array([p for r in rows for p in r]); f = [[j * 13 + i, j * 13 + i + 1, j * 13 + 14 + i, j * 13 + 13 + i] for j in range(6) for i in range(12)]; n = len(v)
        add(m, np.vstack([v, v * [.88, .88, 1] + [0, .002, 0]]), [q[::-1] for q in f] + [[b + n for b in q] for q in f] + [[6 * 13 + i, 6 * 13 + i + 1, 6 * 13 + i + 1 + n, 6 * 13 + i + n] for i in range(12)], lambda c: [.8 + .4 * abs(noise.noise(Vector((c[0] * 160, c[1] * 160, c[2] * 9))))] * 3, 0)
    hair("long", .0110, .9, fall)
    if not tag:
        v, f = part(V, F, lambda i, f: S[i] in HEAD); v, f = cut(v, f, [((0, -.05, .959), (0, .13, -1))]); v, f = lighter(v, f, 260); v = grow(v, f, .0115, 4); m = Model("cap", True); add(m, v + off, f, W, CLOTH)
        a = np.linspace(-1.15, 1.15, 11); rim = [(math.sin(t) * .062, -.046 - math.cos(t) * .018, .096) for t in a]; tip = [(math.sin(t) * .058, -.050 - math.cos(t) * .050, .084 + .010 * math.sin(t) ** 2 - .006) for t in a]; p = np.array(rim + tip); q = [[i, i + 1, i + 12, i + 11] for i in range(10)]
        add(m, np.vstack([p, p + [0, 0, .0045]]), [x[::-1] for x in q] + [[b + 22 for b in x] for x in q] + [[11 + i, 12 + i, 34 + i, 33 + i][::-1] for i in range(10)], (.8,) * 3, CLOTH); m.ball((0, .030, .1445), (.005, .005, .003), (.7,) * 3, CLOTH, 1)
        v, f = part(V, F, lambda i, f: S[i] in HEAD and scalp(i, f) and cen[i][2] < .968); v, _ = edge(v, f, 10); v, f = lighter(v, f, 150); add(m, grow(v, f, .0045, 1) + off, f, (.16, .11, .09), -10); OUTM["cap"] = m.finish(False)

    # ---- an arm in its sleeve, and the hand, both hanging from the shoulder
    av, af = part(V, F, lambda i, f: right(i) and S[i] in (UPPER, FORE)); av, af = lighter(av, af, 330); av = straight(av, ARM, armE); d = .0065 + .004 * np.clip(-av[:, 2] / .2, 0, 1)
    m = Model("arm" + tag, True); av = grow(av, af, d, 2); R = .0385 if not tag else .0335; o = np.array([-.012, .004, -.024]); q = av - o; far = np.linalg.norm(q, axis=1); top_ = np.clip((av[:, 2] + .045) / .02, 0, 1); k = np.where(far > R, R / far, 1); av = o + q * (1 + (k - 1) * top_)[:, None]  # a shoulder is round: nothing stands up from it
    add(m, av, af, lambda c: (.9,) * 3 if c[2] < -.262 else W, CLOTH); m.ball((-.012, .004, -.024), (.038 if not tag else .033, .040 if not tag else .035, .038 if not tag else .033), W, CLOTH, 2); m.cyl((0, -.008, -.2705), .0245 if not tag else .0215, .0262 if not tag else .0225, .012, (.8,) * 3, CLOTH, 12); OUTM["arm" + tag] = m.finish(False)
    gv, gf = part(V, F, lambda i, f: right(i) and (S[i] in HANDS or S[i] == FORE and cen[i][2] < wrist[2] + .02)); gv, gf = lighter(gv, gf, 380); gv = straight(gv, ARM, armE); R = np.array(Matrix.Rotation(-.55, 3, "Z")); gv = (gv - armE[2]) @ R.T + armE[2]
    m = Model("hand" + tag, True); add(m, gv, gf, W, 0); OUTM["hand" + tag] = m.finish(False)

    # ---- a leg: trousers that break over a shoe
    tv, tf = part(V, F, lambda i, f: right(i) and (S[i] in (THIGH, SHIN) or S[i] == PELVIS and cen[i][2] < .5 and cen[i][0] > .03)); tv, tf = lighter(tv, tf, 380); tv = straight(tv, LEG, legE); z = np.clip(-tv[:, 2] / .45, 0, 1)
    c = np.array([0, .004]); m = Model("leg" + tag, True); tv = grow(tv, tf, .005 + .012 * z ** 1.5, 3); tv[:, 2] = np.maximum(tv[:, 2], -.466); add(m, tv, tf, lambda c: (.86,) * 3 if c[2] < -.45 else W, CLOTH)
    fv, _ = part(V, F, lambda i, f: right(i) and S[i] in FEET); fv = straight(fv, LEG, legE); toe = fv[fv[:, 1].argmin()] - fv[fv[:, 1].argmax()]; R = np.array(Matrix.Rotation(-math.atan2(toe[0], -toe[1]) * .8, 3, "Z")); fv = (fv - legE[2]) @ R.T + legE[2]; fv[:, 2] += -.488 - fv[:, 2].min()
    b = bmesh.new(); [b.verts.new(tuple(p)) for p in fv]; h = bmesh.ops.convex_hull(b, input=b.verts); bmesh.ops.delete(b, geom=[g for g in h["geom_interior"] if isinstance(g, bmesh.types.BMVert)], context="VERTS"); b.verts.ensure_lookup_table(); b.verts.index_update()
    sv, sf = np.array([v.co[:] for v in b.verts]), [[v.index for v in f.verts] for f in b.faces]; sv, sf = lighter(sv, sf, 120); mid = sv.mean(0); sv = mid + (sv - mid) * [1.10, 1.05, 1.03]
    add(m, sv, sf, lambda c: (.62, .60, .57) if c[2] < -.4815 else (.17, .13, .12), -10); OUTM["leg" + tag] = m.finish(False)

    # ---- what they wear over it: a jacket to the hips, or a coat to the knee
    def top(name, hem, flare):
        v, f = part(V, F, lambda i, f: S[i] in (CHEST, BELLY, PELVIS)); v, f = cut(v, f, [((0, 0, .847), (0, 0, 1)), ((0, 0, .540), (0, 0, -1))]); v, _ = edge(v, f, 6); v, f = cut(v, f, [], True); v, f = lighter(v, f, 680); z = v[:, 2]
        v = grow(v, f, .0105 + .006 * np.clip((.62 - z) / .12, 0, 1), 7); v[:, 2] -= .49; m = Model(name + tag, True); ring_ = v[v[:, 2] < .075]; out = lambda a: max((ring_[:, :2] - [0, -.008]) @ np.array([math.cos(a), math.sin(a)])); add(m, v, f, W, CLOTH)
        # the skirt of it, from the belt down, with a slit of shade where it closes
        w, dp, y0 = (.098, .074, -.008) if not tag else (.101, .076, -.006); n = 18; rows = []
        for j in range(6):
            t = j / 5; zz = .062 + (hem - .062) * t; k = 1.012 + flare * t; rows += [(math.cos(a) * out(a) * k, -.008 + math.sin(a) * out(a) * k + .004 * t * math.sin(a * 6), zz) for a in np.arange(n) / n * math.tau]
        g = np.array(rows); q = [[j * n + i, j * n + (i + 1) % n, j * n + n + (i + 1) % n, j * n + n + i][::-1] for j in range(5) for i in range(n)]; add(m, g, q, lambda c: (.9,) * 3 if c[2] < hem + .012 else W, CLOTH); add(m, g * [.95, .95, 1], [x[::-1] for x in q], (.35,) * 3, CLOTH)
        # collar, closing, buttons, pockets
        r = .046 if not tag else .041; col = np.array([(math.cos(a) * r * (1 + .14 * k), -.010 + math.sin(a) * r * .98 * (1 + .14 * k), .343 + .026 * k - .012 * (math.sin(a) < 0) * (1 - k)) for k in (0, 1) for a in np.linspace(-1.25, math.pi + 1.25, 15)])
        add(m, np.vstack([col, col * [.9, .9, 1]]), [[i, i + 1, i + 16, i + 15] for i in range(14)] + [[i + 31, i + 30, i + 45, i + 46] for i in range(14)] + [[15 + i, 16 + i, 46 + i, 45 + i] for i in range(14)], (.86,) * 3, CLOTH)
        tree = bvhtree.BVHTree.FromPolygons([tuple(p) for p in v], f)
        for zz in np.arange(hem + .06, .31, .042):
            hit = tree.ray_cast(Vector((.008, -1, zz)), Vector((0, 1, 0)))[0]; y = hit[1] if hit and zz > .07 else -.008 - out(-math.pi / 2) * (1.02 + flare * (.062 - zz) / (.062 - hem))
            m.cyl((.008, y - .0012, zz), .0045, .0045, .003, (.25, .22, .2), -10, 8, (math.pi / 2, 0, 0))
        for x in (-.062, .062): m.box((x, -.008 - out(-math.pi / 2) * .84 - .004, .03), (.036, .004, .006), (.7,) * 3, CLOTH, (0, .12 if x > 0 else -.12, x * 9))
        OUTM[name + tag] = m.finish(False)
    top("jacket", -.035, .13); top("coat", -.235, .30)


def organic(name, pts, links, size=1, sub=1, col=W, extra=None, n=900, mat=0, fat=1):
    """A body grown round a line drawing: pts are {name: (x, y, z, thick, wide)}."""
    me = bpy.data.meshes.new("k"); K = list(pts); me.from_pydata([pts[k][:3] for k in K], [(K.index(a), K.index(b)) for a, b in links], []); ob = bpy.data.objects.new("k", me); make.scene.collection.objects.link(ob)
    sk = ob.modifiers.new("s", "SKIN"); sk.use_smooth_shade = True; sk.branch_smoothing = .6
    for i, k in enumerate(K): d = me.skin_vertices[0].data[i]; d.radius = [q * fat for q in pts[k][3:5]]; d.use_root = i == 0
    su = ob.modifiers.new("u", "SUBSURF"); su.levels = sub + 1; e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    V, F = np.array([v.co[:] for v in e.vertices]), [list(p.vertices) for p in e.polygons]; bpy.data.objects.remove(ob); V, F = lighter(V, F, n); m = Model(name, True); add(m, V, F, col, mat)
    if extra: extra(m, V)
    OUTM[name] = m.finish(False)


HOOF, MANE, LEATHER = (.13, .11, .10), (.16, .11, .09), (.30, .15, .08)


def horse():  # faces -y; 1.62 m at the withers; the page tints the coat
    P = {"rump": (0, .86, 1.36, .20, .22), "croup": (0, .62, 1.38, .30, .33), "belly": (0, .1, 1.24, .30, .36), "chest": (0, -.42, 1.28, .29, .34), "neck0": (0, -.66, 1.50, .15, .25), "neck1": (0, -.88, 1.82, .105, .175), "poll": (0, -1.04, 2.06, .095, .125), "cheek": (0, -1.19, 2.00, .098, .140), "nose": (0, -1.40, 1.80, .064, .080), "lip": (0, -1.49, 1.71, .056, .062)}
    L = [("rump", "croup"), ("croup", "belly"), ("belly", "chest"), ("chest", "neck0"), ("neck0", "neck1"), ("neck1", "poll"), ("poll", "cheek"), ("cheek", "nose"), ("nose", "lip")]
    def rest(m, V):
        for s in (-1, 1):
            m.cyl((s * .062, -1.035, 2.20), .036, .004, .17, W, 0, 7, (.15, s * .16, 0)); m.ball((s * .092, -1.20, 2.045), (.019, .026, .023), (.04, .03, .03), -10, 2); m.ball((s * .036, -1.475, 1.765), (.012, .016, .018), (.12, .08, .07), -10, 1)
            m.box((s * .088, -1.25, 1.95), (.012, .024, .22), LEATHER, -10, (.72, 0, 0)); m.cyl((s * .315, .03, .98), .07, .07, .03, (.55, .56, .6), -10, 12, (0, math.pi / 2, 0)); m.box((s * .315, .03, 1.19), (.014, .034, .40), LEATHER, -10)
            pts = [(s * .07, -1.42, 1.78), (s * .15, -.95, 1.72), (s * .10, -.42, 1.72), (s * .03, -.28, 1.74)]
            for a, b in zip(pts, pts[1:]): a, b = Vector(a), Vector(b); d = b - a; m.cyl(tuple((a + b) / 2), .008, .008, d.length, LEATHER, -10, 5, tuple(d.to_track_quat("Z", "Y").to_euler()))
        for z, y in ((1.86, -1.33), (1.99, -1.24)): m.cyl((0, y, z), .082, .086, .024, LEATHER, -10, 12, (.72 + 0, 0, 0))
        # mane, forelock, tail
        for i in range(17):
            t = i / 16; a = Vector((0, -.56, 1.74)).lerp(Vector((0, -.99, 2.16)), t); m.box((.045 + .016 * math.sin(i * 2.1), a.y + .035, a.z - .07), (.05, .075, .24 - .05 * t), tuple(c * (.8 + .5 * ((i * 7) % 5) / 5) for c in MANE), -10, (-.5 + .1 * math.sin(i), .30 + .1 * math.sin(i * 1.7), 0), 0, .55)
        m.box((0, -1.13, 2.13), (.06, .05, .16), MANE, -10, (-.75, 0, 0), 0, 1)
        # saddle and its cloth
        v = V[(V[:, 2] > 1.2) & (abs(V[:, 1] - .03) < .36)]
        for k in range(-7, 8):
            a = k / 7 * 1.5; m.box((math.sin(a) * .345, .06, 1.245 + math.cos(a) * .315), (.085, .66, .016), (.62, .16, .2) if abs(k) < 7 else (.9, .74, .3), -CLOTH, (0, a, 0))
            if abs(k) < 6: m.box((math.sin(a) * .365, .03, 1.245 + math.cos(a) * .340), (.085, .42, .03), LEATHER, -10, (0, a, 0))
        m.ball((0, .24, 1.63), (.17, .07, .09), LEATHER, -10, 2); m.ball((0, -.16, 1.62), (.07, .05, .10), LEATHER, -10, 2)
    organic("horse", P, L, extra=rest, n=1100, sub=1, fat=1.1)
    # legs hang from the shoulder or the hip and bend at the middle: -.5 down for the knee
    organic("hfore", {"a": (0, 0, .06, .135, .15), "b": (0, .02, -.22, .095, .12), "c": (0, -.01, -.50, .058, .062), "d": (0, 0, -.80, .036, .042), "e": (0, 0, -.94, .050, .055), "f": (0, -.04, -1.03, .044, .05)}, [("a", "b"), ("b", "c"), ("c", "d"), ("d", "e"), ("e", "f")], extra=lambda m, V: m.cyl((0, -.05, -1.075), .082, .062, .11, HOOF, -10, 12), n=260, fat=1.35, col=lambda c: (.45, .4, .38) if c[2] < -.62 else W)
    organic("hhind", {"a": (0, .0, .08, .17, .22), "b": (0, -.05, -.22, .115, .165), "c": (0, .10, -.52, .055, .075), "d": (0, .06, -.84, .038, .045), "e": (0, .04, -.96, .05, .055), "f": (0, -.0, -1.04, .044, .05)}, [("a", "b"), ("b", "c"), ("c", "d"), ("d", "e"), ("e", "f")], extra=lambda m, V: m.cyl((0, -.01, -1.085), .082, .062, .11, HOOF, -10, 12), n=280, fat=1.35, col=lambda c: (.45, .4, .38) if c[2] < -.66 else W)
    organic("htail", {"a": (0, 0, 0, .045, .045), "b": (0, .13, -.08, .06, .06), "c": (0, .20, -.38, .085, .07), "d": (0, .17, -.72, .065, .055), "e": (0, .15, -.90, .02, .02)}, [("a", "b"), ("b", "c"), ("c", "d"), ("d", "e")], n=170, fat=1.3, col=lambda c: tuple(q * (.75 + .6 * abs(noise.noise(Vector((c[0] * 30, c[1] * 30, 0))))) for q in MANE), mat=-10)


def hound():  # what comes out at night: long, thin, no nose to speak of. Faces -y, .86 m at the shoulder
    P = {"rump": (0, .46, .80, .10, .12), "waist": (0, .16, .80, .095, .11), "chest": (0, -.26, .76, .15, .20), "neck": (0, -.50, .94, .085, .11), "skull": (0, -.70, 1.03, .085, .085), "jaw": (0, -.90, .97, .045, .05), "tail0": (0, .62, .74, .035, .035), "tail1": (0, .92, .50, .018, .018)}
    def rest(m, V):
        for s in (-1, 1):
            m.ball((s * .050, -.775, 1.060), (.016, .012, .014), (1, .55, .15), -11, 2); m.cyl((s * .058, -.635, 1.13), .030, .003, .14, W, 0, 6, (.35, s * .25, 0))
            for k in range(3): m.cyl((s * (.030 - k * .006), -.86 - k * .035, .925), .007, .001, .05, (.9, .88, .8), -10, 5, (math.pi, 0, 0))
        for i in range(13): t = i / 12; m.cyl((.012 * math.sin(i * 2.3), .50 - t * 1.02, .895 + .10 * max(0, t - .7) / .3 * 1.6 + .015 * math.sin(i)), .020, .002, .13, (.6, .6, .6), 0, 5, (.7, 0, 0))
    organic("hound", P, [("rump", "waist"), ("waist", "chest"), ("chest", "neck"), ("neck", "skull"), ("skull", "jaw"), ("rump", "tail0"), ("tail0", "tail1")], extra=rest, n=620, fat=1.1)
    organic("hdleg", {"a": (0, 0, .04, .065, .09), "b": (0, .03, -.22, .038, .05), "c": (0, -.01, -.50, .024, .028), "d": (0, -.05, -.66, .036, .05)}, [("a", "b"), ("b", "c"), ("c", "d")], n=150, fat=1.15)


def car():  # 4.35 long, drives towards +x. Sections from nose to tail: x, half width, sill, belt, roof half width, roof
    m = Model("car", "angle"); DARK, STEEL, GL = (.05, .05, .06), (.62, .63, .66), (.07, .09, .11)
    X = [(2.17, .60, .36, .58, 0, 0), (2.10, .76, .26, .70, 0, 0), (1.85, .84, .22, .78, 0, 0), (1.40, .87, .21, .84, 0, 0), (.92, .88, .20, .90, 0, 0), (.20, .88, .20, .92, 0, 0), (-.60, .88, .20, .93, 0, 0), (-1.25, .88, .21, .95, 0, 0), (-1.72, .86, .23, .96, 0, 0), (-2.05, .80, .27, .92, 0, 0), (-2.16, .70, .36, .78, 0, 0)]
    def sec(x, w, lo, hi): return [(x, s * a, z) for s, L in ((1, [(w * .86, lo), (w * .985, lo + (hi - lo) * .22), (w, lo + (hi - lo) * .6), (w * .95, lo + (hi - lo) * .9), (w * .82, hi)]), (-1, [(w * .82, hi), (w * .95, lo + (hi - lo) * .9), (w, lo + (hi - lo) * .6), (w * .985, lo + (hi - lo) * .22), (w * .86, lo)])) for a, z in L]
    def loft(rows, col, mat, caps=True):
        n = len(rows[0]); v = np.array([p for r in rows for p in r]); f = [[j * n + i, j * n + (i + 1) % n, j * n + n + (i + 1) % n, j * n + n + i][::-1] for j in range(len(rows) - 1) for i in range(n)]
        if caps: f += [list(range(n)), [(len(rows) - 1) * n + i for i in range(n)][::-1]]
        add(m, v, f, col, mat)
    loft([sec(*x[:4]) for x in X], W, 0)
    # the glasshouse: dark glass under a painted roof, with painted posts
    roof = [(.98, .72, .885), (.30, .60, 1.36), (-.15, .605, 1.42), (-.85, .60, 1.41), (-1.35, .585, 1.33), (-1.90, .68, .945)]; low = [(.98, .74), (.45, .78), (0, .785), (-.8, .785), (-1.3, .775), (-1.90, .72)]
    v = np.array([(x, s * w, .885 + (i > 2) * .05) for i, (x, w) in enumerate(low) for s in (1, -1)] + [(x, s * w, z) for x, w, z in roof for s in (1, -1)]); f = []
    for i in range(5): a, b = i * 2, i * 2 + 2; f += [[a, b, b + 12, a + 12][::-1], [a + 1, b + 1, b + 13, a + 13]]
    add(m, v, f, GL, -10); g = lambda i, s: Vector(v[12 + i * 2 + s]); add(m, v, [[12 + i * 2, 12 + i * 2 + 1, 12 + i * 2 + 3, 12 + i * 2 + 2] for i in (0, 4)], GL, -10)
    top = np.array([(x, s * w * k, z + d) for x, w, z in roof[1:5] for s, k, d in ((1, 1.02, -.005), (1, .8, .035), (-1, .8, .035), (-1, 1.02, -.005))]); add(m, top, [[j * 4 + i, j * 4 + i + 1, j * 4 + i + 5, j * 4 + i + 4] for j in range(3) for i in range(3)], W, 0)
    def bar(a, b, t, c=W, mat=0): a, b = Vector(a), Vector(b); d = b - a; m.cyl(tuple((a + b) / 2), t, t, d.length, c, mat, 6, tuple(d.to_track_quat("Z", "Y").to_euler()))
    for s in (1, -1): bar((.98, s * .735, .88), (.30, s * .61, 1.37), .030); bar((-.42, s * .79, .9), (-.42, s * .612, 1.41), .034); bar((-1.35, s * .595, 1.33), (-1.88, s * .70, .95), .048); bar((.9, s * .80, .915), (-1.8, s * .80, .965), .012, STEEL, -10)
    for x in (-1.32, 1.36):
        for y in (-.80, .80):
            m.cyl((x, y * .99, .345), .395, .395, .17, DARK, -10, 18, (math.pi / 2, 0, 0)); m.cyl((x, y * .985, .33), .33, .33, .2, (.03, .03, .035), -10, 18, (math.pi / 2, 0, 0)); m.cyl((x, y * 1.10, .33), .215, .215, .03, STEEL, -10, 14, (math.pi / 2, 0, 0))
            for k in range(5): m.box((x + math.cos(k * 1.257) * .11, y * 1.118, .33 + math.sin(k * 1.257) * .11), (.16, .012, .035), (.35, .36, .38), -10, (0, -k * 1.257, 0))
    for s in (1, -1):
        m.box((2.07, s * .56, .63), (.14, .30, .11), (1, .96, .82), -10, (0, .25, -s * .28), .02); m.box((-2.09, s * .60, .78), (.10, .26, .12), (.75, .06, .06), -10, (0, 0, s * .2), .02); m.box((.72, s * .93, .97), (.10, .16, .10), W, 0, bevel=.02)
        for x in (.18, -.72): m.box((x - .1, s * .882, .78), (.14, .02, .022), STEEL, -10)
        for x in (.86, -.40, -1.22): m.box((x, s * .874, .60), (.008, .02, .56), (.25, .25, .27), 0)
    m.box((2.14, 0, .47), (.08, .94, .13), DARK, -10); m.box((2.13, 0, .30), (.08, 1.3, .07), DARK, -10); m.box((-2.14, 0, .40), (.08, 1.3, .12), DARK, -10)
    for x in (2.185, -2.185): m.box((x, 0, .46), (.012, .42, .10), (.95, .93, .80), -10)
    OUTM["car"] = m.finish()


def scooter():
    m = Model("scooter", "angle"); D, S = (.06, .06, .07), (.6, .61, .64)
    for x in (.62, -.60): m.cyl((x, 0, .24), .24, .24, .10, D, -10, 14, (math.pi / 2, 0, 0)); m.cyl((x, 0, .24), .13, .13, .115, S, -10, 10, (math.pi / 2, 0, 0))
    m.box((-.46, 0, .50), (.80, .32, .40), W, 0, (0, .06, 0), .09); m.box((.06, 0, .29), (.78, .28, .09), D, -10); m.box((.41, 0, .60), (.10, .36, .68), W, 0, (0, -.28, 0), .04); m.box((.62, 0, .47), (.34, .15, .09), W, 0, (0, .2, 0), .03)
    m.box((-.42, 0, .76), (.72, .28, .11), D, -10, (0, .05, 0), .04); m.cyl((.34, 0, .98), .03, .03, .26, S, -10, 7, (0, -.28, 0)); m.cyl((.30, 0, 1.08), .018, .018, .62, D, -10, 7, (math.pi / 2, 0, 0)); m.ball((.43, 0, .99), (.08, .10, .08), W, 0, 2); m.ball((.49, 0, .99), (.04, .06, .05), (1, .96, .8), -10, 1)
    for y in (-.24, .24): m.cyl((.31, y, 1.20), .008, .008, .2, D, -10, 5); m.ball((.31, y * 1.1, 1.31), (.015, .05, .035), S, -10, 1)
    m.box((-.90, 0, .60), (.05, .18, .07), (.8, .08, .08), -10); OUTM["scooter"] = m.finish()


def balcony():  # 2.4 wide, hangs off a wall that faces -y at y=0; floor at z=0
    m = Model("balcony", "angle"); m.box((0, -.5, -.06), (2.4, 1.0, .12), (.8, .78, .75), 0); D = (.16, .17, .18)
    for y, w, x in ((-.97, 2.36, 0),): m.box((x, y, .98), (w, .04, .04), D, -10); m.box((x, y, .1), (w, .03, .03), D, -10)
    for s in (-1, 1): m.box((s * 1.17, -.5, .98), (.04, .96, .04), D, -10)
    for i in range(13): m.box((-1.17 + i * .195, -.97, .52), (.018, .018, .92), D, -10)
    for s in (-1, 1):
        for i in range(5): m.box((s * 1.17, -.1 - i * .19, .52), (.018, .018, .92), D, -10)
    OUTM["balcony"] = m.finish(False)


def cooler():  # the box that hums under a window
    m = Model("cooler", "angle"); m.box((0, -.17, .3), (.85, .32, .58), (.86, .86, .84), -10, bevel=.02); m.cyl((.12, -.335, .3), .22, .22, .02, (.3, .31, .33), -10, 16, (math.pi / 2, 0, 0)); m.cyl((.12, -.348, .3), .05, .05, .02, (.6, .6, .6), -10, 8, (math.pi / 2, 0, 0)); m.box((0, -.17, -.02), (.7, .3, .04), (.4, .4, .42), -10); OUTM["cooler"] = m.finish(False)


def sign():  # which way the next town lies. The boards take a colour; they point along +x
    m = Model("sign", "angle"); m.cyl((0, 0, 1.6), .05, .045, 3.2, (.42, .43, .45), -10, 9); m.box((.62, 0, 2.95), (1.5, .05, .42), W, 0, bevel=.01); m.cyl((1.43, 0, 2.95), .21, .21, .05, W, 0, 3, (math.pi / 2, 0, 0))
    for z in (3.03, 2.87): m.box((.55, -.03, z), (1.0 if z > 3 else .7, .006, .05), (.97, .97, .95), -10); m.box((.55, .03, z), (1.0 if z > 3 else .7, .006, .05), (.97, .97, .95), -10)
    OUTM["sign"] = m.finish()


if __name__ == "__main__":
    only = os.environ.get("ONLY", "").split()
    for t in BODIES:
        if not only or "people" in only: person(t)
    for f in (horse, hound, car, scooter, balcony, cooler, sign):
        if not only or f.__name__ in only: f()
    p = os.path.join(OUT, "models.json"); J = json.load(open(p)); J.update(OUTM); json.dump(J, open(p, "w"), separators=(",", ":"))
    print(len(OUTM), "models", sum(q["n"] for q in OUTM.values()) // 3, "triangles", flush=True)
    import pickle; pickle.dump(OUTM, open(os.environ.get("KEEP", os.devnull), "wb"))
