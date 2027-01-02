"""What people drive: three cars, a wheel, a scooter and a helicopter.

    python src/models/vehicles.py

A car is one skin, drawn through a row of ribs from nose to tail, so that light runs along it the way it does on pressed
steel. Lamps, grille, plates and handles are laid on the skin afterwards. Wheels are models of their own, so they can turn.
Forward is +x, up is +z. Run `node src/models/smooth.js` and `node src/models/lod.js` afterwards.
"""
import json, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make
from make import Model, OUT
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

# surface numbers in site/ground.js: 20 paint, 21 glass, 22 headlamp, 23 tail lamp, 24 bare metal; negative keeps its own colour
PAINT, GLASS, LAMP, TAIL, CHROME, MATT = 20, -21, -22, -23, -24, -10
W, GL, BLK, DRK, STL = (1, 1, 1), (.035, .045, .055), (.035, .035, .04), (.07, .07, .075), (.72, .73, .75)
OUTM = {}


def curve(pts):
    """A smooth line through points (x, value) that never overshoots."""
    P = sorted(pts); X = [p[0] for p in P]; Y = [p[1] for p in P]; n = len(P); d = [(Y[i + 1] - Y[i]) / (X[i + 1] - X[i]) for i in range(n - 1)]
    m = [d[0]] + [0 if d[i - 1] * d[i] <= 0 else 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]) for i in range(1, n - 1)] + [d[-1]]
    def f(x):
        if x <= X[0]: return Y[0]
        if x >= X[-1]: return Y[-1]
        i = max(j for j in range(n - 1) if X[j] <= x); h = X[i + 1] - X[i]; t = (x - X[i]) / h
        return (1 + 2 * t) * (1 - t) ** 2 * Y[i] + t * (1 - t) ** 2 * h * m[i] + t * t * (3 - 2 * t) * Y[i + 1] + t * t * (t - 1) * h * m[i + 1]
    return f


def add(m, V, F, col, mat, shut=False):
    if shut and sum(Vector(V[f[0]]).dot(Vector(V[f[i]]).cross(Vector(V[f[i + 1]]))) for f in F for i in range(1, len(f) - 1)) < 0: F = [f[::-1] for f in F] # a closed shape is turned the right way out
    v = [m.bm.verts.new(p) for p in V]
    for i, f in enumerate(F):
        q = [v[k] for k in f]
        if len({tuple(round(c, 5) for c in k.co) for k in q}) < 3: continue
        try: b = m.bm.faces.new(q)
        except ValueError: continue
        b[m.col] = Vector(col[i] if isinstance(col, list) else col); b[m.mat] = mat[i] if isinstance(mat, list) else mat


def car(name, S):
    """S: curves for the half width, the sill, the belt line, the top and the half width of the roof, and where glass begins and ends."""
    m = Model(name, "angle"); R, zc, wx = S["r"] + .055, S["r"], S["wheels"]
    nose, tail = S["ends"]; xs = set(np.round(np.linspace(tail, nose, 34), 3))
    for x in wx: xs |= {round(x + R * math.cos(a), 3) for a in np.linspace(0, math.pi, 13)}
    for x in S["cuts"]: xs |= {round(x - .006, 3), round(x + .006, 3)}
    for x in S["edges"]: xs.add(round(x, 3))
    keep = {round(x + e, 3) for x in S["cuts"] for e in (-.006, .006)} | set(np.round(S["edges"], 3)) | {round(x + R * math.cos(a), 3) for x in wx for a in np.linspace(0, math.pi, 13)} | {nose, tail}
    X = []
    for x in sorted(xs):
        if X and x - X[-1] < .035:
            if x in keep and X[-1] in keep: pass
            elif x in keep: X.pop()
            else: continue
        X.append(x)
    hw, sill, belt, top, tw = (S[k] for k in ("hw", "sill", "belt", "top", "tw"))
    def rib(x):
        w, lo, b, t, r = hw(x), sill(x), belt(x), top(x), tw(x); t = max(t, b + .012); arch = max([0] + [math.sqrt(max(0, R * R - (x - q) ** 2)) + zc if abs(x - q) < R else 0 for q in wx]); near = max([0] + [1 - abs(abs(x - q) - R * .6) / (R * 1.1) for q in wx]); fl = .012 * max(0, near)
        H = b - lo; g = t - b; u = min(1, g / .30)
        P = [(0, lo), (.74 * w, lo), (.95 * w, lo + .015), (.985 * w + fl, lo + .10), (w + fl, lo + H * .36), (w + fl * .5, lo + H * .62), (.992 * w, lo + H * .80), (.965 * w, b - .02), (.93 * w - .01 * u, b + .006)]
        P = [(y, max(z, arch) if i < 7 else z) for i, (y, z) in enumerate(P)]
        y0 = P[-1][0]; rr = min(r, y0 - .012)
        for k in (.33, .66): P.append((y0 + (rr + .035 - y0) * (k + .10 * math.sin(k * math.pi)), b + .006 + (g - .06 * u) * k))
        P += [(rr + .012, t - .055 * u - .004), (rr - .035, t - .016 * u), (rr * .62, t + .002), (rr * .3, t + .010), (0, t + .012)]
        return P
    ribs = [rib(x) for x in X]; n = len(ribs[0]); full = [[(y, z) for y, z in r] + [(-y, z) for y, z in r[-2:0:-1]] for r in ribs]; N = len(full[0])
    V = [(x, y, z) for x, r in zip(X, full) for y, z in r]; F, C, M_ = [], [], []
    inr = lambda x, a: any(p < x < q for p, q in a)
    for j in range(len(X) - 1):
        xm, gap = (X[j] + X[j + 1]) / 2, X[j + 1] - X[j] < .0125 and any(abs((X[j] + X[j + 1]) / 2 - c) < .004 for c in S["cuts"])
        for i in range(N):
            k = i if i < n - 1 else N - 1 - i; F.append([j * N + i, j * N + (i + 1) % N, j * N + N + (i + 1) % N, j * N + N + i][::-1]); c, q = W, PAINT
            if k <= 1: c, q = BLK, MATT
            elif k == 2: c, q = DRK, MATT
            elif gap and 3 <= k <= 7: c, q = BLK, MATT
            elif k in (8, 9, 10) and inr(xm, S["side"]): c, q = GL, GLASS
            elif k >= 12 and inr(xm, S["screens"]): c, q = GL, GLASS
            elif k >= 11 and inr(xm, S.get("glassroof", [])): c, q = GL, GLASS
            C.append(c); M_.append(q)
    for j, rev in ((0, 1), (len(X) - 1, 0)):
        b = j * N; mid = len(V); V.append((X[j] + (.03 if rev == 0 else -.03), 0, sum(p[1] for p in full[j]) / N))
        for i in range(N): f = [b + i, b + (i + 1) % N, mid]; F.append(f if rev else f[::-1]); C.append(W); M_.append(PAINT)
    add(m, V, F, C, M_, True); skin = BVHTree.FromPolygons([Vector(v) for v in V], F)
    def lay(d, a, b, mat, col, at=None, off=.006, nx=8, nz=3, cut=None):
        """A patch that lies on the skin. d: the side it is seen from. a and b: its corners across and up; cut bends its edges."""
        D = Vector(d).normalized(); A = Vector((-D.y, D.x, 0)).normalized(); P, ok = [], []
        for iz in range(nz + 1):
            for ix in range(nx + 1):
                u, v = ix / nx, iz / nz; s, z = a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * v
                if cut: s, z = cut(u, v, s, z)
                o = (Vector(at) if at else Vector()) + D * 5 + A * s + Vector((0, 0, z)); h = skin.ray_cast(o, -D); ok.append(h[0] is not None); P.append(tuple(h[0] + h[1] * off * (1 if h[1].dot(D) > 0 else -1)) if h[0] else (0, 0, 0))
        add(m, P, [[i * (nx + 1) + j, i * (nx + 1) + j + 1, (i + 1) * (nx + 1) + j + 1, (i + 1) * (nx + 1) + j] for i in range(nz) for j in range(nx) if all(ok[q] for q in (i * (nx + 1) + j, i * (nx + 1) + j + 1, (i + 1) * (nx + 1) + j + 1, (i + 1) * (nx + 1) + j))], col, mat)
    S["trim"](m, lay, S)
    if name == "van": lay((-1, 0, 0), (-.66, 1.30), (.66, 1.78), GLASS, GL, nx=10, nz=5, off=.008)
    # the underside of the arches, and what you see between the spokes
    for x in wx: m.box((x, 0, zc + .13), (R * 1.7, 1.05, R * 1.1), BLK, MATT)
    for s in (1, -1):
        mx, mz = S["mirror"]; y = hw(mx) + .07; m.ball((mx, s * y, mz), (.055, .105, .07), W, PAINT, 2); m.box((mx + .01, s * (y - .09), mz - .05), (.05, .12, .025), DRK, MATT); m.box((mx - .05, s * y, mz), (.012, .15, .09), GL, GLASS)
    OUTM[name] = m.finish()


def trim(front, back, plate=.50):
    def f(m, lay, S):
        nose, tail = S["ends"]; z = S["lampz"]; zt = S["tailz"]; w = S["hw"](nose - .25); wt = S["hw"](tail + .2)
        for s in (1, -1):
            d = (1, s * .42, 0); k = s
            lay((1, 0, 0), (s * w * .52, z - .055), (s * w * .93, z + .055), MATT, BLK, off=.004, nx=7, cut=lambda u, v, a, b: (a, b + u * .035 - (1 - v) * u * .012))
            lay((1, 0, 0), (s * w * .56, z - .035), (s * w * .74, z + .04), LAMP, (1, .97, .88), off=.012, nx=4, cut=lambda u, v, a, b: (a, b + u * .012))
            lay((1, 0, 0), (s * w * .77, z - .022), (s * w * .91, z + .05), LAMP, (.95, .95, 1), off=.012, nx=4, cut=lambda u, v, a, b: (a, b + .014 + u * .014))
            lay((1, 0, 0), (s * w * .60, S["sill"](nose) + .05), (s * w * .84, S["sill"](nose) + .15), MATT, BLK, nx=5)
            lay((-1, 0, 0), (s * wt * .50, zt - .055), (s * wt * .90, zt + .055), TAIL, (.62, .03, .04), off=.008, nx=7, cut=lambda u, v, a, b: (a, b + u * .02))
            lay((-1, 0, 0), (s * wt * .56, zt - .012), (s * wt * .9, zt + .012), TAIL, (1, .10, .08), off=.014, nx=6, nz=1, cut=lambda u, v, a, b: (a, b + u * .02))
            for x in S["handles"]: lay((0, s, 0), (-s * x - .075, S["belt"](x) - .115), (-s * x + .075, S["belt"](x) - .085), CHROME, STL, off=.018, nx=4, nz=2)
            # a dark strip under the side windows, and along the sill
            for a, b in S["side"]: lay((0, s, 0), (-s * a, S["belt"](0) - .012), (-s * b, S["belt"](0) + .012), CHROME, STL, off=.005, nx=8, nz=1, cut=lambda u, v, p, q, s=s: (p, S["belt"](-s * p) - .006 + v * .016))
        lay((1, 0, 0), (-w * .46, z - front[0]), (w * .46, z + front[1]), MATT, BLK, nx=10, off=.004)
        for i in range(front[2]): h = z - front[0] + .02 + (front[0] + front[1] - .04) * i / max(1, front[2] - 1); lay((1, 0, 0), (-w * .44, h - .005), (w * .44, h + .005), CHROME, STL, nx=10, nz=1, off=.012)
        lay((1, 0, 0), (-w * .58, S["sill"](nose) + .04), (w * .58, S["sill"](nose) + .14), MATT, DRK, nx=10, off=.005)
        lay((-1, 0, 0), (-wt * .80, S["sill"](tail) + .03), (wt * .80, S["sill"](tail) + .15), MATT, DRK, nx=10, off=.006)
        for d, zz in ((1, z - front[0] - .055), (-1, back)): lay((d, 0, 0), (-.25, zz - .05), (.25, zz + .05), MATT, (.93, .92, .82), nx=3, nz=1, off=.016); lay((d, 0, 0), (-.19, zz - .022), (.19, zz + .022), MATT, (.12, .12, .14), nx=3, nz=1, off=.019)
        for s in (1, -1): m.cyl((tail + .02, s * .5, S["sill"](tail) + .0), .032, .032, .12, STL, CHROME, 10, (0, math.pi / 2, 0))
    return f


SEDAN = dict(r=.335, wheels=(1.38, -1.36), ends=(2.24, -2.25), cuts=(.86, -.16, -1.14), edges=(.80, .02, -1.02, -1.62, .64, -.13, -.21, -1.16),
    hw=curve([(-2.25, .66), (-2.18, .78), (-1.95, .86), (-1.36, .905), (0, .91), (1.38, .90), (1.85, .85), (2.10, .74), (2.20, .60), (2.24, .48)]),
    sill=curve([(-2.25, .46), (-2.12, .33), (-1.8, .24), (0, .21), (1.8, .22), (2.1, .25), (2.24, .34)]),
    belt=curve([(-2.25, .86), (-2.0, .945), (-1.2, .955), (0, .925), (.8, .88), (1.5, .80), (2.0, .70), (2.24, .58)]),
    top=curve([(-2.25, .90), (-2.05, 1.005), (-1.62, 1.03), (-1.02, 1.34), (-.5, 1.435), (-.1, 1.445), (.02, 1.43), (.80, .955), (1.5, .875), (2.0, .765), (2.24, .62)]),
    tw=curve([(-2.25, .5), (-1.7, .70), (-1.1, .565), (-.4, .585), (.1, .575), (.8, .70), (1.4, .66), (2.24, .40)]),
    side=[(-.13, .64), (-1.16, -.21)], screens=[(.02, .80), (-1.62, -1.02)], handles=(-.02, -.98), mirror=(.60, .98), lampz=.655, tailz=.80, trim=trim((.07, .03, 4), .66))
SUV = dict(r=.375, wheels=(1.36, -1.38), ends=(2.20, -2.20), cuts=(.92, -.12, -1.10), edges=(.86, .20, -1.86, -2.10, .74, -.09, -.17, -1.06, -1.16, -1.80),
    hw=curve([(-2.20, .74), (-2.12, .84), (-1.9, .90), (-1.38, .94), (0, .94), (1.36, .935), (1.85, .89), (2.08, .78), (2.20, .56)]),
    sill=curve([(-2.20, .52), (-2.05, .38), (-1.7, .30), (0, .27), (1.7, .28), (2.05, .33), (2.20, .44)]),
    belt=curve([(-2.20, 1.06), (-1.9, 1.10), (0, 1.07), (.86, 1.02), (1.5, .97), (1.95, .90), (2.20, .76)]),
    top=curve([(-2.20, 1.10), (-2.10, 1.24), (-1.86, 1.62), (-1.5, 1.70), (-.4, 1.745), (.05, 1.72), (.20, 1.67), (.86, 1.10), (1.5, 1.045), (1.95, .975), (2.20, .80)]),
    tw=curve([(-2.20, .62), (-1.9, .60), (-.5, .64), (.15, .62), (.86, .75), (1.5, .72), (2.20, .46)]),
    side=[(-.09, .74), (-1.06, -.17), (-1.80, -1.16)], screens=[(.20, .86), (-2.10, -1.86)], handles=(.02, -.94), mirror=(.70, 1.15), lampz=.83, tailz=.98, trim=trim((.13, .03, 5), .74))
VAN = dict(r=.345, wheels=(1.62, -1.50), ends=(2.42, -2.45), cuts=(1.28, .38, -.72), edges=(1.52, 1.86, .84, 1.34, .42, .34, -.68, -.76, -2.28, -2.44, .98),
    hw=curve([(-2.45, .86), (-2.38, .92), (-2.1, .95), (0, .96), (1.6, .95), (2.05, .90), (2.30, .78), (2.42, .58)]),
    sill=curve([(-2.45, .40), (-2.3, .29), (-1.8, .25), (0, .23), (2.0, .25), (2.42, .36)]),
    belt=curve([(-2.45, 1.10), (-1.9, 1.13), (.5, 1.12), (1.6, 1.06), (2.1, .95), (2.42, .74)]),
    top=curve([(-2.45, 1.62), (-2.40, 1.84), (-2.28, 1.94), (-1.6, 1.99), (.4, 1.985), (.84, 1.93), (.98, 1.88), (1.86, 1.12), (2.1, 1.01), (2.42, .78)]),
    tw=curve([(-2.45, .70), (-2.2, .74), (0, .76), (.9, .72), (1.86, .80), (2.42, .44)]),
    side=[(.42, 1.34), (-.68, .34), (-2.28, -.76)], screens=[(.98, 1.86)], handles=(.55, .20), mirror=(1.34, 1.22), lampz=.79, tailz=1.02, trim=trim((.11, .03, 3), .72))


def wheel():
    """Radius 1, turning on x. The page makes it the size it needs."""
    m = Model("wheel", "angle"); T, n = (.045, .045, .05), 28
    prof = [(.64, -.27), (.86, -.31), (.955, -.27), (1, -.20), (1, -.075), (.985, -.06), (.985, -.04), (1, -.025), (1, .025), (.985, .04), (.985, .06), (1, .075), (1, .20), (.955, .27), (.86, .31), (.64, .27)]
    def lathe(pr, col, mat, n=n):
        V = [(h, r * math.cos(a), r * math.sin(a)) for r, h in pr for a in [i / n * math.tau for i in range(n)]]; add(m, V, [[j * n + i, j * n + (i + 1) % n, j * n + n + (i + 1) % n, j * n + n + i][::-1] for j in range(len(pr) - 1) for i in range(n)], col, mat)
    lathe(prof, T, MATT)
    for s in (1, -1):
        lathe([(.64, .27 * s), (.69, .275 * s), (.68, .245 * s), (.60, .20 * s), (.60, .05 * s)][::s], STL, CHROME); lathe([(.60, .05 * s), (.0, .05 * s)][::s], BLK, MATT); lathe([(.45, .10 * s), (.43, .115 * s), (.14, .115 * s)][::s], (.42, .42, .43), CHROME, 20)
        for k in range(5):
            for e in (-.17, .17):
                a = k * math.tau / 5; o = Vector((.20 * s, math.cos(a) * .13 - math.sin(a) * e * .5, math.sin(a) * .13 + math.cos(a) * e * .5)); q = Vector((.225 * s, math.cos(a + e) * .635, math.sin(a + e) * .635)); d = q - o; t = Vector((1, 0, 0)).cross(d).normalized(); P = []
                for c, w, h in ((o, .052, .05), (q, .036, .035)): P += [tuple(c - t * w - Vector((h * s, 0, 0))), tuple(c - t * w * .7 + Vector((.012 * s, 0, 0))), tuple(c + t * w * .7 + Vector((.012 * s, 0, 0))), tuple(c + t * w - Vector((h * s, 0, 0)))]
                add(m, P, [[i, i + 1, i + 5, i + 4][::s] for i in range(3)], STL, CHROME)
        lathe([(.17, .12 * s), (.16, .215 * s), (.09, .235 * s), (0, .238 * s)][::s], STL, CHROME, 14); m.cyl((.24 * s, 0, 0), .06, .06, .012, DRK, MATT, 10, (0, math.pi / 2, 0))
    OUTM["wheel"] = m.finish(False)


def tube(m, pts, r, col, mat, n=8):
    P = [Vector(p) for p in pts]; V = []
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = d.cross(Vector((0, 1, 0)) if abs(d.y) < .9 else Vector((1, 0, 0))).normalized(); v = d.cross(u); k = r[i] if isinstance(r, (list, tuple)) else r
        V += [tuple(p + (u * math.cos(a) + v * math.sin(a)) * k) for a in [j / n * math.tau for j in range(n)]]
    add(m, V, [[j * n + i, j * n + (i + 1) % n, j * n + n + (i + 1) % n, j * n + n + i] for j in range(len(P) - 1) for i in range(n)] + [list(range(n))[::-1], [(len(P) - 1) * n + i for i in range(n)]], col, mat, True)


def loft(m, rows, col, mat, pick=None):
    """rows: (x, centre z, half width, half height up, half height down, squareness)."""
    n = 20; V = []
    for x, z, w, a, b, e in rows:
        for i in range(n):
            t = i / n * math.tau; c, s = math.cos(t), math.sin(t); y_, z_ = math.copysign(abs(c) ** e, c) * w, math.copysign(abs(s) ** e, s); V.append((x, y_, z + z_ * (a if s > 0 else b)))
    F = [[j * n + i, j * n + (i + 1) % n, j * n + n + (i + 1) % n, j * n + n + i] for j in range(len(rows) - 1) for i in range(n)]; C, M_ = [], []
    for j in range(len(rows) - 1):
        for i in range(n): q = pick and pick(j, i); C.append(q[0] if q else col); M_.append(q[1] if q else mat)
    F += [list(range(n))[::-1], [(len(rows) - 1) * n + i for i in range(n)]]; C += [col] * 2; M_ += [mat] * 2; add(m, V, F, C, M_, True)


def scooter():
    """Without its wheels: they stand at x .63 and -.60, radius .24."""
    m = Model("scooter", "angle"); S = CHROME
    loft(m, [(-.98, .62, .05, .05, .05, .8), (-.90, .60, .14, .12, .12, .8), (-.70, .56, .19, .17, .20, .75), (-.45, .52, .20, .18, .22, .7), (-.22, .50, .17, .17, .20, .7), (-.12, .48, .12, .14, .17, .7)], W, PAINT)
    loft(m, [(-.86, .745, .09, .05, .03, .8), (-.70, .765, .14, .06, .04, .8), (-.42, .765, .145, .045, .04, .8), (-.20, .745, .115, .04, .04, .8), (-.10, .72, .06, .03, .03, .8)], DRK, MATT)
    m.box((.08, 0, .285), (.56, .30, .055), W, PAINT, (0, 0, 0), .02); m.box((.08, 0, .318), (.50, .25, .012), DRK, MATT)
    # the leg shield is a bent sheet, not a box
    P = [(.34 + .10 * (1 - (v * 2 - 1) ** 2) * .3 - v * .13 - abs(u) ** 2 * .09 + (.03 if k else 0), u * (.20 - .05 * v), .29 + v * .60) for k in (0, 1) for v in np.linspace(0, 1, 7) for u in np.linspace(-1, 1, 9)]
    add(m, P, [[j * 9 + i, j * 9 + i + 1, j * 9 + i + 10, j * 9 + i + 9][::-1] for j in range(6) for i in range(8)] + [[63 + j * 9 + i, 63 + j * 9 + i + 1, 63 + j * 9 + i + 10, 63 + j * 9 + i + 9] for j in range(6) for i in range(8)], W, PAINT)
    loft(m, [(.36, .50, .03, .05, .03, .9), (.46, .535, .085, .035, .10, .9), (.63, .545, .095, .03, .12, .9), (.80, .50, .085, .03, .11, .9), (.90, .42, .04, .03, .06, .9)], W, PAINT)
    tube(m, [(.24, 0, .88), (.30, 0, .72), (.52, 0, .46)], .03, STL, S); tube(m, [(.20, -.30, 1.06), (.25, -.18, 1.03), (.27, 0, .99), (.25, .18, 1.03), (.20, .30, 1.06)], .013, STL, S)
    tube(m, [(.25, 0, .84), (.265, 0, 1.0)], .045, W, PAINT, 10); loft(m, [(.17, .99, .05, .04, .05, .9), (.25, 1.0, .10, .06, .08, .9), (.34, .985, .085, .055, .07, .9), (.385, .975, .05, .035, .045, .9)], W, PAINT); m.cyl((.388, 0, .975), .055, .05, .02, (1, .97, .88), LAMP, 14, (0, math.pi / 2, 0))
    for s in (1, -1):
        tube(m, [(.185, s * .235, 1.055), (.165, s * .335, 1.065)], .02, DRK, MATT); tube(m, [(.24, s * .16, 1.04), (.25, s * .24, 1.20)], .006, DRK, MATT, 5); m.ball((.25, s * .25, 1.23), (.014, .055, .036), DRK, MATT, 2); m.box((.236, s * .25, 1.23), (.004, .085, .05), GL, GLASS); tube(m, [(.60, s * .065, .24), (.50, s * .05, .44)], .016, STL, S, 6)
    m.ball((-.965, 0, .635), (.03, .075, .04), (.75, .05, .05), TAIL, 2); m.box((-.99, 0, .50), (.012, .17, .12), (.93, .92, .82), MATT, (0, .25, 0)); tube(m, [(-.30, -.13, .27), (-.55, -.17, .25), (-.88, -.18, .31)], [.022, .045, .05], STL, S, 10); m.box((-.46, .09, .27), (.42, .09, .11), (.25, .25, .27), MATT, (0, 0, 0), .03)
    tube(m, [(-.80, .12, .74), (-.97, .10, .78), (-.97, -.10, .78), (-.80, -.12, .74)], .010, STL, S, 6); OUTM["scooter"] = m.finish()


def heli():
    """Skids on the ground at z=0, the mast at x=0."""
    m = Model("heli", "angle"); rows = [(2.30, 1.02, .10, .08, .08, .95), (2.20, 1.04, .34, .30, .24, .92), (1.95, 1.10, .56, .56, .42, .88), (1.55, 1.18, .70, .82, .58, .82), (1.10, 1.24, .76, .96, .66, .76), (1.02, 1.245, .762, .967, .665, .76), (.94, 1.25, .765, .975, .67, .76), (.10, 1.26, .78, 1.0, .68, .72), (.02, 1.26, .78, 1.0, .68, .72), (-.06, 1.26, .78, 1.0, .68, .72), (-.70, 1.30, .74, .97, .68, .74), (-1.10, 1.42, .62, .82, .66, .80), (-1.60, 1.64, .38, .52, .50, .90), (-2.05, 1.78, .22, .28, .30, 1), (-3.2, 1.90, .155, .165, .17, 1), (-4.55, 2.04, .11, .12, .12, 1), (-4.95, 2.08, .06, .07, .07, 1)]
    def pick(j, i):
        x = (rows[j][0] + rows[j + 1][0]) / 2; up = math.sin((i + .5) / 20 * math.tau); nose = x > 1.1
        if nose and -.55 < up < .999 and x < 2.25: return (GL, GLASS) if i not in (4, 5) or x > 1.9 else None
        if .0 < up < .86 and (.13 < x < .9 or -.69 < x < -.07): return (GL, GLASS)
        if j in (5, 8) and up < .9 or j in (4,) and False: return (BLK, MATT)
        return ((.9, .9, .88), -PAINT) if up < -.15 or -4.0 < x < -3.4 else None
    loft(m, rows, W, PAINT, pick)
    # engine cover and mast
    loft(m, [(.85, 2.20, .10, .05, .1, .9), (.55, 2.26, .34, .17, .2, .85), (-.1, 2.28, .42, .27, .2, .85), (-.9, 2.20, .38, .24, .25, .85), (-1.5, 2.05, .2, .15, .2, .9)], W, PAINT); m.box((.56, 0, 2.30), (.06, .40, .13), BLK, MATT, (0, -.3, 0)); tube(m, [(-1.0, .22, 2.28), (-1.35, .30, 2.36)], .09, (.3, .29, .28), CHROME, 12); tube(m, [(-1.0, -.22, 2.28), (-1.35, -.30, 2.36)], .09, (.3, .29, .28), CHROME, 12); tube(m, [(0, 0, 2.45), (0, 0, 3.02)], [.09, .055], STL, CHROME, 12)
    for s in (1, -1):
        tube(m, [(1.75, s * 1.05, .24), (1.62, s * 1.05, .08), (1.3, s * 1.05, .035), (-1.25, s * 1.05, .035), (-1.4, s * 1.05, .07)], .035, (.16, .16, .17), MATT, 10)
        for x in (.85, -.75): tube(m, [(x, s * .35, .70), (x, s * .72, .52), (x, s * 1.05, .04)], .034, (.16, .16, .17), MATT, 8)
        m.box((.50, s * .80, 1.22), (.16, .03, .03), STL, CHROME); m.box((-.45, s * .80, 1.22), (.16, .03, .03), STL, CHROME)
        loft(m, [(-3.95, 1.98, .02, .02, .02, 1), (-4.0, 1.98, .02, .02, .02, 1)], W, PAINT)
    def fin(P, t, col=W): # a thin plate with a round edge
        n = len(P); c = Vector(np.mean(P, 0)); V = [Vector(p) for p in P]; T = Vector(t); add(m, [tuple(v) for v in V] + [tuple(c + (v - c) * .86 + T) for v in V] + [tuple(c + (v - c) * .86 - T) for v in V], [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)] + [[2 * n + i, 2 * n + (i + 1) % n, (i + 1) % n, i] for i in range(n)] + [list(range(n, 2 * n)), list(range(2 * n, 3 * n))[::-1]], col, PAINT, True)
    fin([(-4.45, 0, 2.0), (-4.95, 0, 3.02), (-5.28, 0, 3.02), (-5.05, 0, 2.0)], (0, .035, 0)); fin([(-4.6, 0, 2.08), (-5.05, 0, 2.08), (-5.15, 0, 1.42), (-4.95, 0, 1.42)], (0, .03, 0)); fin([(-3.75, -.85, 1.97), (-4.15, -.85, 1.97), (-4.15, .85, 1.97), (-3.75, .85, 1.97)], (0, 0, .025))
    m.ball((2.02, 0, .70), (.10, .10, .07), (1, .97, .88), LAMP, 2); m.ball((-5.12, 0, 3.05), (.05, .05, .05), (.9, .05, .05), TAIL, 2); m.ball((0, .0, .565), (.06, .06, .05), (.9, .05, .05), TAIL, 2)
    # seats you can see through the glass are left out: the glass is dark
    OUTM["heli"] = m.finish()


def rotor():
    """Three blades, 1 from hub to tip, flat on z=0."""
    m = Model("rotor", "angle"); m.cyl((0, 0, 0), .022, .016, .05, STL, CHROME, 12)
    for k in range(3):
        R_ = Matrix.Rotation(k * math.tau / 3, 4, "Z"); P = []
        for r, w in ((.015, .008), (.10, .008), (.15, .030), (.55, .030), (.97, .028), (1, .018)):
            for y, z in ((-w * .7, 0), (-w * .1, .004), (w * .8, .001), (-w * .1, -.003)): P.append(tuple(R_ @ Vector((r, y, z + .012 * r * r))))
        add(m, P, [[j * 4 + i, j * 4 + (i + 1) % 4, j * 4 + 4 + (i + 1) % 4, j * 4 + 4 + i] for j in range(5) for i in range(4)] + [[20, 21, 22, 23]], [(.14, .14, .15) if j < 4 else (.9, .75, .1) for j in range(5) for i in range(4)] + [(.9, .75, .1)], MATT)
    OUTM["rotor"] = m.finish(False)


def tailrotor():
    """Stands up, turning on y."""
    m = Model("tailrotor", "angle"); m.cyl((0, 0, 0), .09, .09, .12, STL, CHROME, 10, (math.pi / 2, 0, 0)); m.box((0, 0, 0), (1.9, .015, .12), (.14, .14, .15), MATT); m.box((0, 0, 0), (.12, .015, 1.9), (.14, .14, .15), MATT)
    OUTM["tailrotor"] = m.finish(False)


def pad():
    """Where a helicopter stands in a town."""
    m = Model("pad", "angle"); m.cyl((0, 0, .03), 4.2, 4.1, .1, (.30, .30, .32), MATT, 36); Y = (.95, .78, .2)
    add(m, [(r * math.cos(a), r * math.sin(a), .084) for r in (3.5, 3.75) for a in [i / 36 * math.tau for i in range(36)]], [[i, 36 + i, 36 + (i + 1) % 36, (i + 1) % 36][::1] for i in range(36)], Y, MATT)
    for at, sz in (((0, .85, .084), (2.6, .4, .004)), ((0, -.85, .084), (2.6, .4, .004)), ((0, 0, .084), (.4, 1.5, .004))): m.box(at, sz, (.95, .95, .92), MATT)
    OUTM["pad"] = m.finish(False)


if __name__ == "__main__":
    for f in (lambda: car("car", SEDAN), lambda: car("suv", SUV), lambda: car("van", VAN), wheel, scooter, heli, rotor, tailrotor, pad): f()
    p = os.path.join(OUT, "models.json"); J = json.load(open(p)); J.update(OUTM); json.dump(J, open(p, "w"), separators=(",", ":"))
    print(len(OUTM), "models", sum(q["n"] for q in OUTM.values()) // 3, "triangles", flush=True)
