"""Nine people with looks of their own: six you can play as and three who work in town.

    python src/models/heroes.py            # writes site/data/heroes.json
    python src/models/heroes.py look.png   # also draws them standing side by side

Each is cut into parts that move: body, arm, leg, hood, cape and what they carry. A part hangs from
its own joint. Measurements are in body heights, like the jacket and coat in make.py. The front is -y.
"""
import json, math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make
from make import Model, Matrix, Vector, noise, bmesh, bpy, CLOTH, PLASTER, WOOD, W, OUT

NAVY, NAVY2, TRIM, TAN = (.20, .25, .40), (.15, .18, .30), (.66, .54, .36), (.58, .49, .36)
LEATHER, LEATHER2, LEATHER3 = (.38, .235, .165), (.27, .165, .12), (.47, .30, .21)
BRASS, IRON, IRON2, MAIL = (.76, .58, .30), (.52, .53, .55), (.34, .35, .38), (.40, .41, .43)
FUR, CLOAK, HIDE, GREEN, GREEN2, ROPE = (.50, .43, .35), (.27, .25, .21), (.36, .30, .23), (.17, .32, .32), (.12, .24, .25), (.72, .62, .44)
GLOW, GREY = -11, -10
R = random.Random(4)
PARTS = {}
def part(f): PARTS[f.__name__] = f; return f
mix = lambda a, b, t: tuple(x + (y - x) * t for x, y in zip(a, b))
dim = lambda c, k: tuple(min(1, x * k) for x in c)


def face(m, vs, col, mat):
    try: f = m.bm.faces.new(vs)
    except ValueError: return
    f[m.col], f[m.mat] = Vector(col), mat

def sheet(m, fn, nu, nv, col, mat=-CLOTH, thick=.004, loop=False, flip=False):
    """Cloth: fn(u, v) gives a point, col is a colour or col(i, j, u, v) for each little square. Both sides are drawn."""
    g = [[Vector(fn(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
    def normal(i, j):
        a, b = g[min(nu, i + 1)][j] - g[max(0, i - 1)][j], g[i][min(nv, j + 1)] - g[i][max(0, j - 1)]
        n = a.cross(b)
        return n.normalized() if n.length > 1e-9 else Vector((0, 0, 1))
    s = -1 if flip else 1
    sides = [1] if thick == 0 else [1, -1]
    V = {k: [[m.bm.verts.new(g[i][j] + normal(i, j) * thick * .5 * k * s) for j in range(nv + 1)] for i in range(nu + 1)] for k in sides}
    for i in range(nu):
        for j in range(nv):
            c = col(i, j, (i + .5) / nu, (j + .5) / nv) if callable(col) else col
            for k in sides:
                v = V[k]; q = (v[i][j], v[i + 1][j], v[i + 1][j + 1], v[i][j + 1])
                face(m, q if k * s > 0 else q[::-1], c if k > 0 else dim(c, .7), mat)
    if thick:
        edge = [(i, 0) for i in range(nu)] + [(nu, j) for j in range(nv)] + [(i, nv) for i in range(nu, 0, -1)] + ([(0, j) for j in range(nv, 0, -1)])
        for a, b in zip(edge, edge[1:] + edge[:1]):
            if loop and a[0] == b[0]: continue
            c = col(min(a[0], nu - 1), min(a[1], nv - 1), a[0] / nu, a[1] / nv) if callable(col) else col
            q = (V[-1][a[0]][a[1]], V[-1][b[0]][b[1]], V[1][b[0]][b[1]], V[1][a[0]][a[1]])
            face(m, q if s > 0 else q[::-1], c, mat)

class Torso:
    """The shape everything is strapped to."""
    def __init__(self, prof, squash): self.prof, self.sq = prof, squash
    def r(self, z):
        p = self.prof
        if z <= p[0][1]: return p[0][0]
        for (a, x), (b, y) in zip(p, p[1:]):
            if x <= z <= y: return a + (b - a) * (z - x) / max(1e-6, y - x)
        return p[-1][0]
    def at(self, a, z, off=0): r = self.r(z); return Vector((math.sin(a) * (r + off), -math.cos(a) * (r * self.sq + off), z))
    def shell(self, m, col, n=28, steps=14, mat=-CLOTH, z0=None, z1=None):
        lo, hi = self.prof[0][1] if z0 is None else z0, self.prof[-1][1] if z1 is None else z1
        sheet(m, lambda u, v: self.at(u * math.tau - math.pi, lo + (hi - lo) * v), n, steps, col, mat, 0)
    def strap(self, m, path, width, col=LEATHER, off=.006, thick=.007, n=20, mat=-CLOTH, closed=False, stitch=None):
        pts = []
        for i in range(n + 1):
            t = i / n * (len(path) - 1); k = min(len(path) - 2, int(t)); t -= k; (a, z), (b, y) = path[k], path[k + 1]
            pts.append((a + (b - a) * t, z + (y - z) * t))
        C = [self.at(a, z, off) for a, z in pts]; rows = []
        for i, (a, z) in enumerate(pts):
            t = (C[min(n, i + 1)] - C[max(0, i - 1)]).normalized(); o = Vector((math.sin(a), -math.cos(a), 0)); s = o.cross(t).normalized() * width / 2
            rows.append([m.bm.verts.new(q) for q in (C[i] - s - o * .004, C[i] - s + o * thick, C[i] + s + o * thick, C[i] + s - o * .004)])
        for i, (a, b) in enumerate(zip(rows, rows[1:])):
            for k in range(3): face(m, (a[k], b[k], b[k + 1], a[k + 1]), (stitch if stitch and k == 1 and i % 2 else col) if k == 1 else dim(col, .72), mat)
    def buckle(self, m, a, z, s=.02, col=BRASS, roll=0):
        p, o = self.at(a, z, .016), Vector((math.sin(a), -math.cos(a), 0)); M = Matrix.Translation(p) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Rotation(roll, 4, "Y")
        for x, y, w, h in ((-1, 0, .35, 2.3), (1, 0, .35, 2.3), (0, -1, 2.3, .35), (0, 1, 2.3, .35), (.2, 0, 1.6, .25)):
            g = bmesh.ops.create_cube(m.bm, size=1)["verts"]; m._tag(g, col, GREY, M @ Matrix.Translation((x * s * .5, 0, y * s * .5)) @ Matrix.Diagonal((w * s * .5, .006, h * s * .5, 1)))

def tube(m, pts, r, col, mat=GREY, n=6):
    """A bent rod through pts. r may be a list."""
    P = [Vector(p) for p in pts]; rows = []; up = Vector((.13, .99, .07))
    for i, p in enumerate(P):
        t = (P[min(len(P) - 1, i + 1)] - P[max(0, i - 1)]).normalized(); a = t.cross(up).normalized(); b = t.cross(a); k = r[i] if isinstance(r, (list, tuple)) else r
        rows.append([m.bm.verts.new(p + (a * math.cos(q) + b * math.sin(q)) * k) for q in [j / n * math.tau for j in range(n)]])
    for i, (a, b) in enumerate(zip(rows, rows[1:])):
        for j in range(n): face(m, (a[j], a[(j + 1) % n], b[(j + 1) % n], b[j])[::-1], col(i) if callable(col) else col, mat)
    for a, f in ((rows[0], 1), (rows[-1], -1)): face(m, a[::f], col(0) if callable(col) else col, mat)

def ring(m, at, r, t, col=BRASS, n=12, turn=0, tall=1):
    c, s = math.cos(turn), math.sin(turn)
    tube(m, [(at[0] + math.cos(a) * r * c, at[1] + math.cos(a) * r * s, at[2] + math.sin(a) * r * tall) for a in [i / n * math.tau for i in range(n + 1)]], t, col, GREY, 5)

def flask(m, x, y, z, s, col, glow=True, round_=True):
    if round_:
        m.lathe([(.001, -s), (s * .6, -s * .8), (s, 0), (s * .62, s * .78), (s * .3, s), (s * .3, s * 1.6), (s * .42, s * 1.7)], col, GLOW if glow else GREY, 9, (x, y, z)); m.cyl((x, y, z + s * 1.9), s * .27, s * .33, s * .55, (.62, .44, .28), GREY, 6)
    else:
        m.cyl((x, y, z), s * .42, s * .42, s * 2.1, col, GLOW if glow else GREY, 7); m.cyl((x, y, z + s * 1.25), s * .36, s * .42, s * .5, (.62, .44, .28), GREY, 6)
    m.cyl((x, y, z + s * (1.15 if round_ else .85)), s * .5, s * .5, s * .18, LEATHER2, GREY, 7)

def pouch(m, x, y, z, sx, sy, sz, rot=0, col=LEATHER):
    m.box((x, y, z), (sx, sy, sz), col, -CLOTH, (0, 0, rot), .006); m.box((x + math.sin(rot) * sy * .12, y - math.cos(rot) * sy * .12, z + sz * .22), (sx * 1.06, sy, sz * .62), dim(col, .8), -CLOTH, (0, 0, rot), .005)
    m.box((x + math.sin(rot) * sy * .66, y - math.cos(rot) * sy * .66, z - sz * .05), (sx * .2, .008, sz * .24), BRASS, GREY, (0, 0, rot))

def fur(m, pts, size, col=FUR, n=1):
    for p, o in pts:
        for _ in range(n):
            d = (Vector(o) + Vector((R.uniform(-.5, .5), R.uniform(-.5, .5), R.uniform(-.6, .1)))).normalized(); k = size * R.uniform(.7, 1.3)
            g = bmesh.ops.create_cone(m.bm, cap_ends=False, segments=4, radius1=k * .42, radius2=.0008, depth=k)["verts"]
            m._tag(g, dim(col, R.uniform(.6, 1.2)), -CLOTH, Matrix.Translation(Vector(p) + d * k * .3) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4())

def hood(m, col, rim, wide=.78, peak=.05, inside=None):
    """A hood around the head joint, open at the face."""
    def at(u, v, off=0):
        z = -.05 + v * .345; w = wide * (1 - max(0, (v - .55) / .45) ** 2.2 * .96) * (1 if v > .18 else .55 + .45 * v / .18)
        a = w + u * (math.tau - 2 * w); r = (.148 - .03 * abs(v - .25)) if v < .6 else .142 * math.sqrt(max(0, 1 - ((v - .6) / .402) ** 2.3)); fold = 1 + .035 * math.sin(a * 5 + v * 4) * (1 - v)
        back = .5 - .5 * math.cos(a)
        return Vector((math.sin(a) * (r * .93 + off) * fold, -math.cos(a) * (r * 1.05 + off) * fold + .012 + back * .012 - (v ** 3) * peak * (1 - back), z + (1 - back) * .014 * v))
    sheet(m, at, 24, 13, (lambda i, j, u, v: rim(j) if i in (0, 23) else dim(col, .9 + .16 * ((i * 7 + j * 3) % 4) / 3)), -CLOTH, .007)
    for s in (0, 1): tube(m, [at(s, j / 13, .003) for j in range(14)], .0065, rim(1), -CLOTH, 5)

def wraps(m, T, z, col, n=3, grow=.03):
    """A scarf wound round the neck and shoulders."""
    for k in range(n):
        def at(u, v, k=k):
            a = u * math.tau; q = v * math.tau; r = .088 + k * .0215 + grow * (1 - math.cos(a)) * .12 * k; t = .021 + .005 * math.sin(a * 3 + k * 2)
            return Vector((math.sin(a) * (r + math.cos(q) * t) * 1.12, -math.cos(a) * (r + math.cos(q) * t) * .92, z - k * .0235 + math.sin(a * 2 + k * 1.9) * .007 - .016 * math.cos(a) * (k + .4) + math.sin(q) * t * .95))
        sheet(m, at, 24, 6, lambda i, j, u, v, k=k: dim(col, .78 + .36 * ((i + j * 2 + k) % 3) / 2), -CLOTH, 0, True, True)

def skirt(m, T, a0, a1, z1, col, flare=.1, rag=.03, top=0.0, folds=7, nu=26, nv=8, off=.006, trim=None, thick=.005, point=0):
    def at(u, v):
        a = a0 + (a1 - a0) * u; r = T.r(max(.0, top)) + off + flare * v ** 1.25 + math.sin(a * folds) * .014 * v; end = z1 + rag * (noise.noise(Vector((u * 13, a0, 3))) + (.5 if int(u * nu + .5) % 2 else -.3)) + point * abs(u - .5) * 2
        return Vector((math.sin(a) * r, -math.cos(a) * (r * (T.sq + (1 - T.sq) * .5 * v)), top + (end - top) * v))
    def c(i, j, u, v):
        if trim and (j == nv - 1 or i in (0, nu - 1)): return trim if (i + j) % 2 else dim(trim, .55)
        return dim(col, .84 + .22 * (.5 + .5 * math.sin((a0 + (a1 - a0) * u) * folds)) - .16 * v)
    sheet(m, at, nu, nv, c, -CLOTH, thick)

def sleeve(m, prof, col, n=10, mat=-CLOTH, squash=1):
    def at(u, v):
        t = v * (len(prof) - 1); k = min(len(prof) - 2, int(t + 1e-6)); t -= k; r = prof[k][0] + (prof[k + 1][0] - prof[k][0]) * t
        return Vector((math.sin(u * math.tau) * r, -math.cos(u * math.tau) * r * squash, prof[k][1] + (prof[k + 1][1] - prof[k][1]) * t))
    sheet(m, at, n, len(prof) - 1, col, mat, 0, True, True)

def band(m, z, r, h, col=LEATHER2, n=10, squash=1, t=.005, mat=-CLOTH): m.lathe([(r - .004, z - h / 2), (r + t, z - h / 2), (r + t, z + h / 2), (r - .004, z + h / 2)], col, mat, n, squash=squash)

def glove(m, col, z=-.292):
    m.ball((0, 0, z + .006), (.026, .031, .032), col, -CLOTH, 1)
    for i in range(4): m.cyl((.004 * (1 if i % 2 else -1), -.021 + i * .0135, z - .034), .0055, .0068, .036, W, 0, 5, (0, .18, 0))
    m.cyl((0, -.034, z - .008), .006, .0075, .032, W, 0, 5, (-.5, 0, 0))

def boot(m, top, col, straps, cuff=None, sole=LEATHER2, laces=False):
    sleeve(m, [(.056, top), (.05, top - .05), (.046, top - .12), (.047, -.44)], lambda i, j, u, v: dim(col, .85 + .25 * ((i * 3 + j) % 4) / 3), 11)
    m.ball((0, -.034, -.452), (.044, .083, .034), col, -CLOTH, 2); m.ball((0, .006, -.435), (.046, .05, .045), col, -CLOTH, 1); m.box((0, -.034, -.481), (.082, .165, .016), dim(sole, .7), GREY, (0, 0, 0), .006)
    for i, z in enumerate(straps): band(m, z, .0505 if z < top - .05 else .054, .014, dim(col, .68), 11); m.box((.0 if i % 2 else .02, -.0565, z), (.017, .006, .017), BRASS, GREY)
    if laces:
        for i in range(4): m.box((0, -.052 - i * .009, -.395 - i * .012), (.03, .006, .004), ROPE, GREY, (0, .25 if i % 2 else -.25, 0))
    if cuff: sheet(m, lambda u, v: Vector((math.sin(u * 5.9 + .19) * (.060 + .016 * v), -math.cos(u * 5.9 + .19) * (.060 + .016 * v), top + .012 - v * .07 - .006 * math.sin(u * 19))), 13, 2, lambda i, j, u, v: dim(cuff, 1 if j == 0 else .84), -CLOTH, .006, False, True)

def drape(w0, w1, length, rag, depth, seed, nu=14, nv=12, out=.1):
    """The outline of a cloak that hangs from the neck and ends in tatters."""
    def at(u, v):
        x = (u - .5) * 2; w = w0 + (w1 - w0) * v ** .8; tear = rag * (noise.noise(Vector((u * 9, seed, 1))) + (.55 if int(u * nu + .5) % 2 else -.45)) * v ** 6
        return Vector((x * w, depth * (1 - x * x * .85) + out * v + math.sin(x * 7.5 + seed) * .018 * v, -length * v + tear))
    return at


# ---------- the lantern keeper: indigo, brass and a belt of small bottles
TA = Torso([(.122, -.02), (.118, .06), (.128, .15), (.145, .26), (.142, .315), (.10, .36), (.05, .385)], .70)
@part
def a_body():
    m = Model("a_body", "angle"); T = TA
    def c(i, j, u, v):
        a = abs(u - .5) * math.tau
        return dim(TAN, .9 + .15 * (j % 2)) if a < .36 else (TRIM if (i + j) % 2 else dim(TRIM, .5)) if a < .62 else dim(NAVY, .88 + .18 * ((i * 5 + j * 3) % 4) / 3)
    T.shell(m, c, 36, 16)
    skirt(m, T, .5, math.tau - .5, -.33, NAVY, .12, .04, .02, 6, 40, 9, trim=TRIM)
    skirt(m, T, -.95, .95, -.29, TAN, .045, .01, .02, 5, 14, 6, .001)
    skirt(m, T, -.36, .36, -.30, NAVY2, .062, .004, .03, 3, 10, 9, .012, TRIM, .006, .07)
    skirt(m, T, -.2, .95, -.115, dim(NAVY, 1.25), .05, .03, .03, 9, 14, 4, .016, None, .004, .05)
    skirt(m, T, 1.0, 1.5, -.21, dim(TAN, .85), .1, .05, .03, 14, 8, 6, .02)
    for z, w, k in ((.055, .03, 1), (.028, .03, 1.15), (.085, .024, .9)): T.strap(m, [(-math.pi, z), (0, z + .004), (math.pi, z)], w, dim(NAVY, k), .007, .006, 30)
    T.strap(m, [(-math.pi, .03), (0, .034), (math.pi, .03)], .032, LEATHER, .015, .008, 30, stitch=dim(LEATHER, 1.15)); T.strap(m, [(-2.2, .03), (-.5, -.004), (.75, .0), (2.2, .03)], .022, LEATHER2, .022, .007, 22)
    T.strap(m, [(-1.15, .325), (-.5, .24), (.15, .13), (.6, .05)], .034, LEATHER, .007, .008, 18, stitch=dim(LEATHER, 1.15)); T.strap(m, [(1.15, .325), (.5, .24), (-.15, .13), (-.6, .05)], .026, LEATHER2, .004, .006, 18)
    T.buckle(m, .12, .036, .036); T.buckle(m, -.37, .222, .034, BRASS, .8); T.buckle(m, .36, .222, .024, BRASS, -.8)
    for a, z, k in ((-.62, .285, 1), (.62, .285, .9), (0, .225, .8)):
        p = T.at(a, z, .016); m.ball(p, (.017 * k, .006, .017 * k), BRASS, GREY, 1); ring(m, p, .019 * k, .0035, BRASS, 10, a)
        for q in range(3): m.ball(p + Vector((0, -.002, -.026 - q * .014)), (.0045, .004, .006), BRASS, GREY, 1)
    for i in range(7): a = (i - 3) * .17; m.ball(T.at(a, .262 - .03 * math.cos(a * 2.4), .01), (.006, .004, .006), BRASS, GREY, 1)
    # bottles, bright enough to see by
    for a, z, s, col, rd in ((-.62, .012, .0165, (.25, .85, .88), 0), (-.42, .008, .029, (1, .58, .16), 1), (-.12, .004, .026, (.2, .8, .86), 1), (.02, .014, .014, (.25, .85, .88), 0)):
        p = T.at(a, z, .046); flask(m, p.x, p.y, p.z, s, col, True, rd)
    for a, z, s, col, rd, gl in ((.74, .01, .022, (.45, .2, .2), 0, 0), (1.22, -.015, .032, (.78, .72, .2), 1, 1), (.72, -.07, .021, (.5, .18, .2), 0, 0), (.95, -.072, .024, (.2, .75, .8), 1, 1)):
        p = T.at(a, max(z, -.02), .05); flask(m, p.x, p.y, z, s, col, gl, rd)
    p = T.at(-1.05, 0, .045); pouch(m, p.x, p.y, -.035, .066, .042, .082, -1.0)
    p = T.at(-.48, 0, .07); ring(m, (p.x, p.y, -.085), .031, .0042, BRASS, 14, -.48); ring(m, (p.x, p.y, -.085), .019, .003, BRASS, 10, -.48); m.box((p.x, p.y, -.085), (.056, .005, .006), BRASS, GREY, (0, .6, -.48)); m.box((p.x, p.y, -.085), (.05, .005, .005), BRASS, GREY, (0, -.95, -.48)); m.cyl((p.x, p.y, -.035), .003, .003, .05, LEATHER2, GREY, 5)
    p = T.at(-.06, 0, .07); m.cyl((p.x, p.y, -.075), .0065, .009, .085, BRASS, GREY, 7); m.cyl((p.x, p.y, -.042), .011, .011, .052, BRASS, GREY, 8, (0, math.pi / 2, 0))
    p = T.at(-.95, 0, .085); m.ball((p.x, p.y, -.155), (.026, .026, .024), BRASS, GREY, 2); m.cyl((p.x + .012, p.y, -.122), .009, .013, .045, BRASS, GREY, 7, (0, .5, 0))
    wraps(m, T, .375, NAVY, 4)
    return m.finish(False)

@part
def a_arm():
    m = Model("a_arm", "angle")
    sleeve(m, [(.02, .052), (.05, .04), (.062, 0), (.062, -.05), (.068, -.105)], lambda i, j, u, v: (TRIM if i % 2 else dim(TRIM, .5)) if j == 3 else dim(NAVY, .9 + .15 * (i % 3) / 2), 12)
    sleeve(m, [(.02, .057), (.058, .047), (.071, .012), (.068, -.014)], lambda i, j, u, v: (TRIM if i % 2 else dim(TRIM, .5)) if j == 2 else NAVY2, 12)
    sleeve(m, [(.05, -.09), (.05, -.125), (.053, -.15), (.04, -.175)], lambda i, j, u, v: dim(TAN, .85 + .2 * ((i + j) % 2)), 10)
    sleeve(m, [(.046, -.155), (.043, -.2), (.037, -.25), (.039, -.272)], LEATHER, 10)
    for z, r in ((-.168, .046), (-.213, .0415), (-.255, .038)): band(m, z, r, .013, LEATHER2); m.box((0, -r - .006, z), (.016, .005, .016), BRASS, GREY)
    glove(m, LEATHER2); ring(m, (0, -.006, -.318), .0125, .003, BRASS, 8, 1.57)
    return m.finish(False)

@part
def a_leg():
    m = Model("a_leg", "angle"); sleeve(m, [(.064, .02), (.07, -.06), (.074, -.16), (.073, -.23), (.056, -.28)], lambda i, j, u, v: dim(NAVY2, .85 + .25 * ((i + j * 2) % 3) / 2), 12); boot(m, -.265, LEATHER, (-.33, -.385, -.415), LEATHER3); return m.finish(False)

@part
def a_hood():
    m = Model("a_hood", "angle"); features(m, (.12, .09, .09)); hood(m, NAVY, lambda j: TRIM if j % 2 else dim(TRIM, .55), .74, .035)
    sheet(m, lambda u, v: Vector((math.sin((u - .5) * 2.9) * .0965, -math.cos((u - .5) * 2.9) * (.109 + .014 * math.exp(-((u - .5) * 7) ** 2) * v) + .002, -.02 + v * .138 - .018 * abs(u - .5) * 2 * v)), 14, 8, lambda i, j, u, v: dim(TRIM, .8) if (i + j) % 4 == 0 or (i - j) % 4 == 0 else dim(NAVY, .95), -CLOTH, .004)
    sheet(m, lambda u, v: Vector((math.sin((u - .5) * 3.2) * .095, -math.cos((u - .5) * 3.2) * .104, .166 + v * .045)), 12, 2, lambda i, j, u, v: dim(NAVY2, .9 + .2 * j), -CLOTH, .004)
    m.ball((0, .02, .15), (.094, .09, .1), (.1, .08, .09), GREY, 2)
    return m.finish(False)

@part
def a_cape():  # long torn scarf ends that stream out behind
    m = Model("a_cape", "angle")
    for x, l, s, c in ((-.085, .44, 1, NAVY), (-.03, .58, 2, dim(NAVY, .85)), (.05, .5, 3, dim(TAN, .8)), (.1, .36, 4, NAVY)):
        f = drape(.032, .05, l, .07, .01, s, 6, 14, .16)
        sheet(m, lambda u, v, f=f, x=x, s=s: f(u, v) + Vector((x * (1 + v * .8) + math.sin(v * 4 + s) * .02, math.sin(v * 5 + s) * .02, 0)), 6, 14, lambda i, j, u, v, c=c: dim(TRIM, .75) if c[2] > .3 and (i + j) % 5 == 0 else dim(c, 1 - .25 * v), -CLOTH, .004)
    return m.finish(False)

@part
def a_item():  # a lantern on a crook
    m = Model("a_item", "angle")
    m.cyl((0, 0, -.3), .0085, .0105, .62, BRASS, GREY, 8); m.cyl((0, 0, -.625), .002, .013, .04, BRASS, GREY, 7); m.cyl((0, 0, .03), .0125, .0125, .14, LEATHER2, -CLOTH, 8)
    for z in (-.06, .105, .135, -.58): m.lathe([(.008, z - .012), (.0165, z - .004), (.0165, z + .004), (.008, z + .012)], BRASS, GREY, 8)
    arc = [(0, 0, .13), (-.004, 0, .2), (-.03, 0, .27), (-.045, 0, .34), (-.035, 0, .41), (-.002, 0, .465), (.045, 0, .49), (.083, 0, .475), (.095, 0, .44), (.078, 0, .418), (.062, 0, .43)]
    arc = [(-x, y, z) for x, y, z in arc]; tube(m, arc, [.013, .013, .014, .0135, .0125, .011, .0095, .008, .007, .006, .004], BRASS, GREY, 7)
    for p, q in (((.02, .25), (-.03, .225)), ((.044, .35), (.07, .37)), ((.0, .47), (.005, .505))): tube(m, [(p[0], 0, p[1]), ((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2 + .012), (q[0], 0, q[1])], [.007, .005, .002], BRASS, GREY, 5)
    x, z = -.078, .33; ring(m, (x, 0, .405), .011, .0028, BRASS, 8)
    m.lathe([(.001, .07), (.01, .062), (.02, .045), (.044, .03), (.044, .024), (.001, .024)], BRASS, GREY, 6, (x, 0, z)); m.lathe([(.001, -.075), (.008, -.065), (.03, -.05), (.04, -.04), (.04, -.033), (.001, -.033)], BRASS, GREY, 6, (x, 0, z))
    m.lathe([(.001, -.033), (.03, -.033), (.036, .024), (.001, .024)], (1, .78, .42), GLOW, 6, (x, 0, z))
    for i in range(6): a = i / 6 * math.tau; m.cyl((x + math.cos(a) * .036, math.sin(a) * .036, z - .004), .003, .003, .06, BRASS, GREY, 4)
    return m.finish(False)


# ---------- the old sword: iron shoulders, fur and a grey beard
TB = Torso([(.132, -.03), (.128, .05), (.138, .14), (.158, .25), (.155, .31), (.11, .36), (.055, .385)], .72)
@part
def b_body():
    m = Model("b_body", "angle"); T = TB
    T.shell(m, lambda i, j, u, v: (MAIL if (i + j) % 2 else IRON2) if j > 12 else dim(LEATHER2, .8) if i % 6 == 0 else dim(LEATHER, .92 + .2 * ((i * 3 + j * 5) % 5) / 4), 36, 16)
    skirt(m, T, .0, math.tau, -.235, HIDE, .045, .012, .0, 12, 40, 6, .002)
    skirt(m, T, .0, math.tau, -.185, MAIL, .05, .012, .0, 9, 40, 7, .008)
    for a, b in ((.2, 2.6), (-2.6, -.2)): skirt(m, T, a, b, -.155, LEATHER, .055, .006, .02, 10, 18, 5, .016, dim(LEATHER, .6), .008, .03)
    T.strap(m, [(-math.pi, .03), (0, .034), (math.pi, .03)], .036, LEATHER2, .02, .009, 30, stitch=LEATHER); T.strap(m, [(-2.2, .03), (-.5, -.008), (.75, -.01), (2.2, .03)], .024, LEATHER, .028, .008, 22)
    T.strap(m, [(-1.1, .33), (-.45, .24), (.2, .13), (.75, .05)], .034, LEATHER3, .008, .009, 18, stitch=LEATHER); T.strap(m, [(1.1, .33), (.45, .24), (-.2, .13), (-.75, .05)], .024, LEATHER2, .004, .007, 18)
    T.strap(m, [(-1.1, .33), (-2.0, .24), (-3.1, .14), (-4.2, .06)], .034, LEATHER3, .008, .009, 18)
    T.buckle(m, .08, .036, .042); T.buckle(m, -.36, .228, .036, BRASS, .8)
    for z in (.105, .15): T.strap(m, [(-.28, z), (.28, z)], .012, LEATHER2, .006, .007, 6); T.buckle(m, .05, z, .018, IRON)
    for a in (-.45, -.75, .5): p = T.at(a, .034, .03); m.box(p, (.018, .005, .018), BRASS, GREY, (0, .785, a))
    p = T.at(-1.0, 0, .05); pouch(m, p.x, p.y, -.035, .066, .044, .084, -.95)
    for a, z, c in ((-.62, -.1, (.84, .78, .62)), (-.4, -.09, (.45, .53, .6)), (-.2, -.08, (.5, .52, .54))): p = T.at(a, 0, .075); m.cyl((p.x, p.y, z + .045), .0025, .0025, .07, ROPE, GREY, 4); m.ball((p.x, p.y, z), (.017, .009, .023), c, -PLASTER, 1, .2, a); m.box((p.x, p.y - .009, z), (.022, .003, .003), LEATHER2, GREY, (0, .7, 0))
    p = T.at(.72, 0, .07); tube(m, [(p.x - .02, p.y, -.085), (p.x - .004, p.y - .005, -.1), (p.x + .025, p.y, -.09), (p.x + .04, p.y + .005, -.05)], [.005, .012, .018, .023], (.55, .45, .3), GREY, 8); ring(m, (p.x + .041, p.y + .005, -.046), .021, .004, BRASS, 9, 0, .5)
    p = T.at(.5, 0, .07); tube(m, [(p.x, p.y, -.03), (p.x, p.y, -.07), (p.x + .008, p.y, -.115)], [.009, .01, .002], (.3, .36, .3), GREY, 6)
    # fur over the shoulders
    P = []
    for k, (r, z) in enumerate(((.088, .37), (.112, .352), (.138, .33), (.16, .30), (.17, .272))):
        for i in range(20 + k * 5):
            a = i / (20 + k * 5) * math.tau + k * .2
            if k > 1 and abs(math.sin(a / 2)) < .30: continue
            P.append(((math.sin(a) * r, -math.cos(a) * r * .8, z), (math.sin(a), -math.cos(a), -.45 if k else .5)))
    fur(m, P, .046)
    tube(m, [(-.055, -.118, .305), (0, -.126, .295), (.055, -.118, .305)], .0035, LEATHER3, GREY, 5)
    for x in (-.06, .06): m.ball((x, -.116, .304), (.014, .007, .014), IRON, GREY, 1)
    return m.finish(False)

@part
def b_arm():
    m = Model("b_arm", "angle"); sleeve(m, [(.03, .03), (.058, .0), (.056, -.06), (.053, -.1)], lambda i, j, u, v: MAIL if (i + j) % 2 else IRON2, 12); sleeve(m, [(.054, -.085), (.056, -.13), (.05, -.165)], HIDE, 12)
    # four plates, each tucked under the one above
    for k in range(4):
        r, z = .082 - k * .0045, .05 - k * .037
        sheet(m, lambda u, v, k=k, r=r, z=z: Vector((math.sin((u - .5) * 4.3 + 0) * 0 + math.cos((u - .5) * 4.3) * 0 + math.sin(u * math.tau) * r * (math.sin(v * 1.5 + .1) if k == 0 else .93 + .07 * v), -math.cos(u * math.tau) * r * .98 * (math.sin(v * 1.5 + .1) if k == 0 else .93 + .07 * v), z + (.026 * math.cos(v * 1.5) - .01 - v * .03 if k == 0 else .012 - v * .042))), 14, 4 if k == 0 else 2, lambda i, j, u, v, k=k: dim(IRON, .78 + .34 * ((i * 5 + j * 3 + k) % 5) / 4) if j < (3 if k == 0 else 1) else IRON2, GREY, .005, True, True)
        for i in range(6): a = i / 6 * math.tau + .3; m.ball((math.sin(a) * (r + .003), -math.cos(a) * (r + .003), z - (.026 if k == 0 else .022)), (.0045, .0045, .0045), dim(IRON, 1.25), GREY, 1)
    fur(m, [((math.sin(a) * .052, -math.cos(a) * .052, -.16), (math.sin(a), -math.cos(a), .2)) for a in [i / 13 * math.tau for i in range(13)]], .034)
    sleeve(m, [(.049, -.165), (.046, -.21), (.039, -.262)], LEATHER, 10)
    sheet(m, lambda u, v: Vector((math.sin((u - .5) * 2.7 + .9) * (.056 - .010 * v), -math.cos((u - .5) * 2.7 + .9) * (.056 - .010 * v), -.165 - v * .09)), 7, 4, lambda i, j, u, v: dim(IRON, .75 + .3 * ((i + j) % 3) / 2), GREY, .005, False, True)
    for z in (-.19, -.238): band(m, z, .046 - (-.19 - z) * .1, .012, LEATHER2)
    glove(m, LEATHER2)
    return m.finish(False)

@part
def b_leg():
    m = Model("b_leg", "angle"); sleeve(m, [(.066, .02), (.072, -.07), (.07, -.16), (.066, -.23), (.056, -.28)], lambda i, j, u, v: dim(HIDE, .8 + .25 * ((i * 2 + j) % 4) / 3), 12); m.ball((0, -.042, -.19), (.045, .036, .05), LEATHER3, -CLOTH, 2); band(m, -.15, .070, .012, LEATHER2, 12); band(m, -.232, .067, .012, LEATHER2, 12); boot(m, -.265, LEATHER, (-.32, -.36, -.4), LEATHER3); return m.finish(False)

@part
def b_hood():  # no hood: hair, brows, a beard and an old cut across the nose
    m = Model("b_hood", "angle"); H = (.42, .36, .31); G = (.66, .62, .58)
    m.ball((0, .026, .156), (.1, .1, .1), H, GREY, 2, .1, 1); m.ball((0, .068, .09), (.088, .052, .1), dim(H, .9), GREY, 2, .2, 2)
    for i in range(15): x = (i - 7) / 7; tube(m, [(x * .068, -.07 + abs(x) * .028, .205 - abs(x) * .02), (x * .086, -.02, .262 - abs(x) * .05), (x * .096, .07, .225 - abs(x) * .05), (x * .09, .112, .1 - (i % 3) * .022)], [.006, .014, .014, .004], dim(mix(H, G, (i * 7 % 5) / 5), 1), GREY, 5)
    for i in range(34):  # long at the back
        a = (i % 17 / 16 - .5) * 3.0; k = i // 17; z = .235 - k * .075; c, d = math.sin(a), math.cos(a); tube(m, [(c * (.05 + k * .045), .035 + d * (.05 + k * .035), z), (c * .1, .035 + d * .098, z - .06), (c * .102, .04 + d * .104, z - .125), (c * .09, .05 + d * .11, z - .165 - (i * 5 % 4) * .008)], [.014, .019, .016, .003], mix(H, G, (i * 7 % 6) / 5), GREY, 5)
    sheet(m, lambda u, v: Vector((math.sin((u - .5) * 3.5) * (.0925 - .012 * v), -math.cos((u - .5) * 3.5) * (.1 + .006 * v) + .002, .092 - .035 * (1 - abs(u - .5) * 2) ** .6 - v * .085)), 14, 5, lambda i, j, u, v: mix(H, G, ((i * 5 + j * 3) % 5) / 4), GREY, .012)
    for i in range(26): a = (i / 25 - .5) * 2.9; d = 1 - abs(a) / 2; tube(m, [(math.sin(a) * .088, -math.cos(a) * .1, .052), (math.sin(a) * .08, -math.cos(a) * .116, .01), (math.sin(a) * .05, -math.cos(a) * .108, -.022 - .035 * d - (i % 3) * .006)], [.009, .010, .002], mix(H, G, (i * 3 % 7) / 6), GREY, 4)
    for s in (-1, 1): tube(m, [(s * .004, -.113, .088), (s * .022, -.109, .081), (s * .036, -.096, .062)], [.007, .008, .004], mix(H, G, .4), GREY, 5); m.box((s * .036, -.098, .163), (.042, .014, .011), H, GREY, (0, s * .2, 0))
    m.box((.03, -.102, .125), (.05, .004, .005), (.66, .30, .26), GREY, (0, .55, -.3)); m.box((-.05, -.094, .187), (.03, .004, .005), (.66, .32, .28), GREY, (0, -.8, .35))
    features(m, (.34,.28,.24)); return m.finish(False)

@part
def b_cape():
    m = Model("b_cape", "angle"); f = drape(.13, .25, .72, .09, .05, 5, 20, 14, .07); sheet(m, f, 20, 14, lambda i, j, u, v: dim(CLOAK, .8 + .4 * ((i * 3 + j) % 4) / 3 - .15 * v), -CLOTH, .006); return m.finish(False)

@part
def b_item():  # the sword; the grip is at the joint and the blade points up
    m = Model("b_item", "angle")
    m.cyl((0, 0, 0), .0105, .0125, .15, LEATHER2, -CLOTH, 8); m.lathe([(.001, -.118), (.016, -.112), (.021, -.095), (.012, -.078), (.011, -.07)], IRON2, GREY, 8)
    for z in (-.045, 0, .045): band(m, z, .0115, .008, IRON2, 8, mat=GREY)
    tube(m, [(-.085, 0, .105), (-.045, 0, .088), (0, 0, .084), (.045, 0, .088), (.085, 0, .105)], [.007, .009, .014, .009, .007], IRON2, GREY, 6)
    for s in (-1, 1): m.ball((s * .088, 0, .107), (.011, .011, .011), IRON2, GREY, 1)
    B = [(.027, .09), (.026, .3), (.024, .5), (.019, .6), (.0005, .66)]
    for (w, z), (q, y) in zip(B, B[1:]):
        v = [[m.bm.verts.new(p) for p in ((-a, 0, h), (0, -.006 * min(1, a * 60), h), (a, 0, h), (0, .006 * min(1, a * 60), h))] for a, h in ((w, z), (q, y))]
        for k in range(4): face(m, (v[0][k], v[0][(k + 1) % 4], v[1][(k + 1) % 4], v[1][k]), (.68, .70, .73) if k % 2 else (.52, .54, .58), GREY)
    for i in range(6): m.box((0, -.0065, .15 + i * .045), (.008, .002, .016), IRON2, GREY, (0, .5 if i % 2 else -.5, 0))
    return m.finish(False)


# ---------- the forager: green hood, rope and a bow
TC = Torso([(.116, -.03), (.11, .05), (.122, .15), (.139, .26), (.136, .315), (.098, .36), (.05, .385)], .68)
@part
def c_body():
    m = Model("c_body", "angle"); T = TC
    T.shell(m, lambda i, j, u, v: dim(GREEN, .9 + .2 * (i % 2)) if j < 4 else dim(LEATHER, .62) if i in (17, 18) or abs(abs(i - 17.5) - 9) < .6 else dim(LEATHER, .9 + .25 * ((i * 3 + j * 5) % 5) / 4), 36, 16)
    skirt(m, T, .25, math.tau - .25, -.15, GREEN, .05, .035, .03, 9, 36, 5, .003); skirt(m, T, -.5, .5, -.09, GREEN2, .03, .03, .03, 5, 12, 4, .001)
    T.strap(m, [(-math.pi, .02), (0, .026), (math.pi, .02)], .030, LEATHER2, .012, .008, 30, stitch=LEATHER); T.strap(m, [(-2.2, .02), (-.5, -.02), (.75, -.012), (2.2, .02)], .020, LEATHER, .02, .007, 22)
    T.strap(m, [(-1.1, .33), (-.45, .24), (.2, .14), (.95, .06)], .036, LEATHER3, .009, .009, 18, stitch=LEATHER); T.strap(m, [(-1.1, .33), (-2.1, .25), (-3.1, .16), (-4.3, .08), (-5.3, .06)], .03, LEATHER3, .007, .008, 20)
    for k in range(3): tube(m, [T.at(.62 - t * 2.0, .315 - t * .155 - k * .012 - .012 * math.sin(t * 3), .019) for t in [i / 12 for i in range(13)]], .0055, lambda i: ROPE if i % 2 else dim(ROPE, .75), GREY, 5)
    for k in range(3): p = T.at(.62, .318 - k * .012, .024); m.ball(p, (.013, .011, .008), dim(ROPE, 1 - k * .1), GREY, 1)
    tube(m, [T.at(.6, .30, .026), T.at(.57, .27, .03), T.at(.62, .235, .024)], [.006, .006, .007], ROPE, GREY, 5)
    for z in (.10, .155, .26): T.strap(m, [(-.24, z), (.24, z)], .012, LEATHER2, .006, .007, 6); T.buckle(m, .04, z, .018)
    T.buckle(m, .08, .028, .036); T.buckle(m, -.36, .228, .032, BRASS, .8)
    for a, s in ((-.95, 1), (1.25, .85)): p = T.at(a, 0, .045); pouch(m, p.x, p.y, -.02, .056 * s, .04, .072 * s, a)
    p = T.at(.72, 0, .05); m.ball((p.x, p.y, -.04), (.027, .025, .032), (.5, .39, .27), -CLOTH, 2, .15, 3); m.cyl((p.x, p.y, -.004), .016, .01, .018, (.5, .39, .27), -CLOTH, 7)
    for a, z in ((-.5, -.055), (-.52, -.11), (1.35, -.09), (1.3, -.14), (-1.5, -.1)): p = T.at(a, 0, .062); ring(m, (p.x, p.y, z), .0135, .0032, IRON, 10, a, 1.9)
    p = T.at(-1.45, 0, .07); tube(m, [(p.x, p.y, -.12), (p.x, p.y, -.19), (p.x - .012, p.y, -.215), (p.x - .022, p.y, -.195)], [.004, .004, .004, .001], IRON, GREY, 5)
    # a quiver on the back, arrows showing over the shoulder
    Q = Matrix.Translation((-.085, .125, .27)) @ Matrix.Rotation(-.42, 4, "Y"); g = bmesh.ops.create_cone(m.bm, cap_ends=True, cap_tris=True, segments=10, radius1=.03, radius2=.042, depth=.34)["verts"]; m._tag(g, LEATHER2, -CLOTH, Q)
    for z in (.15, -.02, -.14): g = bmesh.ops.create_cone(m.bm, cap_ends=True, cap_tris=True, segments=10, radius1=.045, radius2=.045, depth=.02)["verts"]; m._tag(g, LEATHER3, -CLOTH, Q @ Matrix.Translation((0, 0, z)))
    for i in range(7):
        a, h = i * 2.4, .25 + (i % 3) * .014; x, y = math.cos(a) * .024, math.sin(a) * .024; g = bmesh.ops.create_cone(m.bm, cap_ends=True, cap_tris=True, segments=5, radius1=.0028, radius2=.0028, depth=.16)["verts"]; m._tag(g, (.6, .46, .32), GREY, Q @ Matrix.Translation((x, y, h - .05)))
        for k in range(3): g = bmesh.ops.create_cube(m.bm, size=1)["verts"]; m._tag(g, (.72, .66, .58) if i % 2 else (.5, .43, .36), GREY, Q @ Matrix.Translation((x, y, h)) @ Matrix.Rotation(k * 2.1 + i, 4, "Z") @ Matrix.Translation((.0085, 0, 0)) @ Matrix.Diagonal((.017, .0016, .05, 1)))
    wraps(m, T, .375, GREEN, 3)
    sheet(m, lambda u, v: Vector((math.sin(u * math.tau) * (.11 + .055 * v), -math.cos(u * math.tau) * (.095 + .035 * v), .352 - .075 * v - .014 * (int(u * 30 + .5) % 2) * v)), 30, 3, lambda i, j, u, v: dim(GREEN, .85 + .2 * (i % 3) / 2), -CLOTH, .005, True, True)
    return m.finish(False)

@part
def c_arm():
    m = Model("c_arm", "angle"); sleeve(m, [(.03, .035), (.05, .01), (.048, -.06), (.052, -.11), (.043, -.14)], lambda i, j, u, v: dim(GREEN, .85 + .25 * ((i + j) % 3) / 2), 11)
    for k in range(3):
        r, z = .07 - k * .005, .044 - k * .034
        sheet(m, lambda u, v, k=k, r=r, z=z: Vector((math.sin(u * math.tau) * r * (math.sin(v * 1.5 + .1) if k == 0 else .93 + .07 * v), -math.cos(u * math.tau) * r * (math.sin(v * 1.5 + .1) if k == 0 else .93 + .07 * v), z + (.022 * math.cos(v * 1.5) - .01 - v * .028 if k == 0 else .012 - v * .038))), 13, 4 if k == 0 else 2, lambda i, j, u, v, k=k: dim(LEATHER3 if k == 0 else LEATHER, .85 + .25 * ((i * 3 + j) % 4) / 3), -CLOTH, .005, True, True)
        for i in range(5): a = i / 5 * math.tau + .4; m.ball((math.sin(a) * (r + .002), -math.cos(a) * (r + .002), z - .018), (.0035,) * 3, BRASS, GREY, 1)
    for i in range(7): band(m, -.14 - i * .018, .0435 - i * .0015, .016, dim((.52, .44, .33), 1 if i % 2 else .82), 9)
    sleeve(m, [(.046, -.165), (.044, -.2), (.039, -.25)], LEATHER, 10)
    for z in (-.18, -.235): band(m, z, .0455 - (-.18 - z) * .09, .012, LEATHER2); m.box((0, -.0515 + (-.18 - z) * .09, z), (.014, .005, .014), BRASS, GREY)
    glove(m, (.5, .42, .31))
    return m.finish(False)

@part
def c_leg():
    m = Model("c_leg", "angle"); sleeve(m, [(.062, .02), (.064, -.07), (.058, -.16), (.056, -.23), (.05, -.28)], lambda i, j, u, v: dim(LEATHER2, 1.05 + .3 * ((i * 2 + j) % 4) / 3), 12); m.ball((0, -.034, -.19), (.041, .034, .048), LEATHER3, -CLOTH, 2); band(m, -.15, .061, .010, LEATHER, 12); band(m, -.228, .0575, .010, LEATHER, 12); band(m, -.085, .0655, .012, LEATHER3, 12); pouch(m, .058, -.012, -.095, .026, .034, .05, 1.3)
    boot(m, -.265, LEATHER, (-.315,), LEATHER3, LEATHER2, True)
    for i in range(4): band(m, -.335 - i * .02, .049, .012, dim((.5, .40, .29), .8 + .1 * i), 10)
    return m.finish(False)

@part
def c_hood():
    m = Model("c_hood", "angle"); hood(m, GREEN, lambda j: dim(GREEN, 1.25 if j % 2 else .8), .80, .03); m.ball((0, .02, .155), (.095, .092, .1), (.16, .10, .08), GREY, 2)
    for i in range(9): x = (i - 4) / 4; tube(m, [(x * .05, -.055, .236), (x * .07 - .006, -.097 + abs(x) * .02, .208), (x * .08 - .018, -.103 + abs(x) * .034, .176 - (i % 3) * .008 - abs(x) * .035)], [.014, .012, .002], (.2, .13, .1) if i % 2 else (.26, .17, .13), GREY, 5)
    features(m, (.18,.12,.09)); return m.finish(False)

@part
def c_item():  # the bow, held at its middle
    m = Model("c_item", "angle"); N = 18; pts = []
    for i in range(N + 1): t = i / N * 2 - 1; pts.append((0, -.095 * (1 - t * t) + .07 * max(0, abs(t) - .78) * -3.2 + .05, t * .42))
    tube(m, pts, [.0055 + .008 * (1 - abs(i / N * 2 - 1)) for i in range(N + 1)], (.50, .29, .17), -WOOD, 7)
    o = pts[N // 2][1]; m.cyl((0, o, 0), .0165, .0165, .085, LEATHER2, -CLOTH, 8)
    for z in (-.06, .06, -.3, .3): i = round((z / .42 + 1) / 2 * N); m.ball(pts[i], (.0135, .0135, .012), ROPE, GREY, 1)
    tube(m, [pts[1], pts[-2]], .0016, (.85, .8, .68), GREY, 4)
    return m.finish(False)

@part
def arrow():  # flies towards +z on the page
    m = Model("arrow"); m.cyl((0, 0, 0), .0035, .0035, .42, (.6, .46, .32), make.GRASS * 0 + GREY, 5, (math.pi / 2, 0, 0)); m.cyl((0, -.225, 0), .0095, .0005, .04, IRON, GREY, 5, (math.pi / 2, 0, 0))
    for k in range(3): m.box((math.cos(k * 2.1) * .009, .18, math.sin(k * 2.1) * .009), (.018, .06, .0016), (.75, .7, .62), GREY, (0, -k * 2.1, 0))
    return m.finish(False)


# ---------- six from the modern streets
TEAL, CHAR, CHAR2, WEB, BLACK = (.17, .36, .40), (.30, .29, .29), (.24, .235, .24), (.33, .34, .36), (.15, .15, .165)
OLIVE, PURPLE, GOLD, DENIM, NAVY3 = (.39, .38, .27), (.24, .20, .38), (.90, .66, .28), (.20, .29, .42), (.20, .25, .38)

def skull(a, z, off=0):
    k = math.sqrt(max(0, 1 - ((z - .12) / .118) ** 2)); return Vector((math.sin(a) * (.088 * k + off), -math.cos(a) * (.098 * k + off), z))

def features(m, brow, beard=None, full=0, smile=False):
    """Lids and brows, then as much beard as asked for. Lids take the colour of the skin."""
    for s in (-1, 1):
        m.ball((s * .036, -.0865, .1445), (.0195, .0165, .0085), (.93, .9, .9), 0, 1); m.ball((s * .036, -.086, .1255), (.018, .0145, .005), (.9, .85, .84), 0, 1)
        tube(m, [(s * .016, -.1005, .158), (s * .036, -.1, .1645), (s * .055, -.086, .158)], [.0035, .0045, .002], brow, GREY, 5)
    if beard:
        sheet(m, lambda u, v: skull((u - .5) * 3.3, (.051 + .06 * (abs(u - .5) * 2) ** 2.2) * (1 - v) + (.008 - .012 * full) * v, .0025 + .013 * full * math.sin(v * 2.4 + .3)), 16, 5, lambda i, j, u, v: dim(beard, .85 + .3 * ((i * 5 + j * 3) % 4) / 3), GREY, .003)
        tube(m, [skull(-.42, .062, .006), skull(-.2, .079, .009), skull(0, .081, .011), skull(.2, .079, .009), skull(.42, .062, .006)], [.003, .005, .005, .005, .003], beard, GREY, 5)
    if smile: tube(m, [skull(-.33, .073, .008), skull(-.16, .062, .016), skull(0, .059, .019), skull(.16, .062, .016), skull(.33, .073, .008)], .0028, (.5, .25, .22), GREY, 5)

def crop(m, col, col2, length=.03, sweep=0, seed=1, back=.03):
    """Short hair: a cap with tufts on it."""
    q = random.Random(seed); m.ball((0, .02, .155), (.0935, .094, .0985), col, GREY, 2, .05, seed); m.ball((0, .05, .1), (.084, .056, .085), dim(col, .9), GREY, 2, .08, seed)
    for r, (el, n) in enumerate(((.15, 13), (.45, 12), (.8, 9), (1.15, 6), (1.5, 2))):
        for i in range(n):
            a = (i + (r % 2) * .5) / n * math.tau + q.uniform(-.1, .1); front = math.cos(a)
            if el < .5 and front > .35: continue
            c, s = math.cos(el), math.sin(el); p = Vector((math.sin(a) * c * .091, .018 - math.cos(a) * c * .093, .157 + s * .096)); d = Vector((math.sin(a) * c * .7 + sweep * .6 + q.uniform(-.25, .25), -math.cos(a) * c * .75 + q.uniform(-.25, .25), s * 1.0 + .15)).normalized(); L = length * q.uniform(.7, 1.25)
            tube(m, [p - d * .012, p + d * L * .45, p + d * L + Vector((sweep * .01, -.004 * front, -.006))], [.017, .014, .003], mix(col, col2, q.random()), GREY, 5)
    for i in range(9): x = (i - 4) / 4; tube(m, [(x * .062, -.05 + abs(x) * .018, .232 - abs(x) * .012), (x * .07 + sweep * .012, -.088 + abs(x) * .024, .222 - abs(x) * .012), (x * .076 + sweep * .03, -.099 + abs(x) * .032, .199 - abs(x) * .012 - (i % 3) * length * .25)], [.014, .013, .003], mix(col, col2, (i * 3 % 5) / 5), GREY, 5)

def bare(m, z0=-.10, r0=.041):  # a forearm in the colour of the skin
    sleeve(m, [(r0, z0), (r0 * 1.02, z0 - .05), (r0 * .84, -.235), (.029, -.275), (.027, -.30)], W, 10, 0)
def skinhand(m, z=-.298):
    m.ball((0, 0, z), (.021, .029, .03), W, 0, 1)
    for i in range(4): m.cyl((0, -.021 + i * .0135, z - .034), .0055, .0068, .038, W, 0, 5, (0, .18, 0))
    m.cyl((0, -.032, z - .01), .006, .0075, .034, W, 0, 5, (-.5, 0, 0))

def collar(m, r, z, h, col, gap=.5, flare=.03, fold=0):
    sheet(m, lambda u, v: Vector((math.sin(gap + u * (math.tau - 2 * gap)) * (r + flare * v) * 1.08, -math.cos(gap + u * (math.tau - 2 * gap)) * (r + flare * v) * .9, z + h * (math.sin(v * math.pi * .78) if fold else v))), 18, 4 if fold else 2, lambda i, j, u, v: dim(col, .9 + .1 * j), -CLOTH, .008)

def hood_down(m, col):  # a hood lying on the back and round the neck
    for k, (r, t, z) in enumerate(((.083, .025, .372), (.098, .02, .356))): sheet(m, lambda u, v, r=r, t=t, z=z: Vector((math.sin(u * math.tau) * (r + math.cos(v * math.tau) * t) * 1.05, -math.cos(u * math.tau) * (r + math.cos(v * math.tau) * t) * .9 + .008, z + (1 - math.cos(u * math.tau)) * .014 - .012 * math.cos(u * math.tau) + math.sin(v * math.tau) * t)), 22, 6, lambda i, j, u, v: dim(col, .85 + .2 * ((i + j) % 3) / 2), -CLOTH, 0, True, True)
    m.ball((0, .105, .335), (.085, .04, .055), dim(col, .9), -CLOTH, 2, .15, 3)

def stains(col, seed, k=.55):  # worn cloth: soft dark patches
    return lambda i, j, u, v: dim(col, 1 - k * max(0, noise.noise(Vector((u * 9 + seed, v * 7, seed))) - .05) + .06 * ((i + j) % 2))

def carabiner(m, p, s=.02, a=0, col=IRON): ring(m, p, s, s * .17, col, 12, a, 1.7)

def trousers(m, col, prof, seed=1, knee=None):
    sleeve(m, prof, stains(col, seed), 12)
    if knee: sheet(m, lambda u, v: Vector((math.sin((u - .5) * 2.2) * .0655, -math.cos((u - .5) * 2.2) * .0675, -.15 - v * .1)), 6, 3, lambda i, j, u, v: dim(knee, .8 if i in (0, 5) or j in (0, 2) else 1), -CLOTH, .004)
CARGO = [(.068, .02), (.072, -.06), (.07, -.15), (.066, -.22), (.063, -.29), (.068, -.335), (.058, -.37), (.05, -.385)]
STRAIGHT = [(.066, .02), (.07, -.06), (.066, -.16), (.062, -.24), (.06, -.32), (.062, -.39), (.060, -.42)]

def laced(m, top, col, sole, lace=ROPE, toe=None, high=True):
    boot(m, top, col, (), None, sole)
    if toe: m.ball((0, -.075, -.458), (.040, .043, .027), toe, -CLOTH, 2)
    n = 5 if high else 3
    for i in range(n): z = -.455 + .032 * 1.0 + i * .0175; y = -.072 + i * .009 if i < 3 else -.0535; m.box((0, y, z), (.036, .006, .0045), lace, GREY, (0, .3 if i % 2 else -.3, 0))
    for s in (-1, 1): tube(m, [(0, -.06, -.455 + .035 + n * .0165), (s * .018, -.072, -.455 + .036 + n * .0165), (s * .022, -.068, -.455 + .01 + n * .0165)], .0022, lace, GREY, 4)

TD = Torso([(.132, -.065), (.128, -.02), (.122, .06), (.13, .15), (.145, .26), (.141, .315), (.10, .36), (.05, .385)], .70)
@part
def d_body():  # the climber: teal jacket, pack, belt and rope
    m = Model("d_body", "angle"); T = TD
    def c(i, j, u, v): return CHAR2 if abs(u - .5) < .03 and v > .8 else dim(TEAL, .6) if i in (17, 18) and 0 else stains(TEAL, 2, .5)(i, j, u, v)
    T.shell(m, c, 36, 16); m.cyl((0, 0, -.05), .118, .118, .04, CHAR, -CLOTH, 14)
    T.strap(m, [(0, -.06), (0, .33)], .009, IRON2, .001, .005, 14); T.strap(m, [(-math.pi, -.055), (0, -.055), (math.pi, -.055)], .012, dim(TEAL, .7), .001, .005, 30)
    for s in (-1, 1): T.strap(m, [(s * .45, .035), (s * .62, .10)], .006, CHAR2, .001, .004, 4); T.strap(m, [(s * .5, .36), (s * .6, .28), (s * .72, .18), (s * 1.0, .08), (s * 1.9, .05)], .034, WEB, .006, .011, 18, stitch=dim(WEB, .8)); T.strap(m, [(s * .66, .15), (s * .7, .03)], .010, BLACK, .012, .004, 4); T.buckle(m, s * .7, .17, .026, BLACK)
    T.strap(m, [(-.62, .255), (0, .245), (.62, .255)], .014, BLACK, .012, .005, 10); T.buckle(m, .18, .247, .024, BLACK); T.strap(m, [(.2, .16), (.2, .225)], .006, CHAR2, .001, .004, 3)
    p = T.at(-.42, .25, .03); m.box(p, (.046, .026, .036), IRON2, GREY, (0, 0, -.35), .004); m.cyl(p + Vector((-.014, -.018, .003)), .012, .012, .012, BLACK, GREY, 10, (math.pi / 2, 0, -.35)); m.cyl(p + Vector((0, 0, -.026)), .005, .007, .018, BLACK, GREY, 6)
    m.box((0, .155, .19), (.2, .1, .30), (.36, .31, .25), -CLOTH, (0, 0, 0), .025, .92); m.box((0, .205, .14), (.15, .04, .15), (.30, .26, .21), -CLOTH, (0, 0, 0), .014); m.box((0, .15, .345), (.205, .11, .04), dim(WEB, .8), -CLOTH, (0, 0, 0), .015); tube(m, [(-.075, .2, .03), (.075, .2, .03)], .028, dim(TEAL, .8), -CLOTH, 9)
    for x in (-.06, .06): m.box((x, .209, .25), (.014, .006, .16), BLACK, GREY)
    hood_down(m, CHAR)
    for s in (-1, 1): tube(m, [(s * .03, -.09, .365), (s * .032, -.108, .32), (s * .028, -.113, .275 + s * .012)], .003, WEB, GREY, 5)
    T.strap(m, [(-math.pi, -.01), (0, -.006), (math.pi, -.01)], .032, LEATHER, .008, .009, 30, stitch=dim(LEATHER, 1.12)); T.buckle(m, 0, -.006, .034, IRON2)
    for a, s, k in ((-.62, 1, 1), (-1.15, .8, .9), (.6, .75, .85)): p = T.at(a, -.02, .036); pouch(m, p.x, p.y, -.018, .056 * s, .036, .074 * k, a)
    p = T.at(-.34, 0, .03); carabiner(m, (p.x, p.y, -.075), .0155, -.34); tube(m, [(p.x, p.y, -.045), (p.x - .03, p.y + .01, -.075), (p.x - .05, p.y + .02, -.105)], .006, WEB, GREY, 5)
    p = T.at(-1.1, 0, .055); m.box((p.x, p.y, -.12), (.036, .032, .1), CHAR2, GREY, (0, 0, -1.1), .006); m.box((p.x, p.y, -.105), (.04, .036, .03), (.4, .38, .3), -CLOTH, (0, 0, -1.1), .004)
    p = T.at(1.15, 0, .05); carabiner(m, (p.x, p.y, -.03), .013, 1.1)
    for k in range(4): q = (k - 1.5) * .007; tube(m, [(p.x + q + math.cos(t) * .017, p.y + q * .5 + math.cos(t) * .008, -.11 + math.sin(t) * .062) for t in [i / 14 * math.tau for i in range(15)]], .0052, lambda i: (.62, .58, .44) if i % 2 else (.5, .47, .36), GREY, 5)
    for k in range(5): m.lathe([(.014, -.004), (.019, 0), (.014, .004)], (.62, .58, .44), GREY, 8, (p.x, p.y, -.095 - k * .008))
    return m.finish(False)

@part
def d_arm():
    m = Model("d_arm", "angle"); sleeve(m, [(.001, .046), (.026, .042), (.043, .028), (.053, 0), (.049, -.07), (.045, -.12), (.047, -.15), (.041, -.20), (.041, -.245), (.036, -.262)], stains(TEAL, 5, .45), 12); band(m, -.248, .041, .022, dim(TEAL, .72)); m.box((.0, -.046, -.248), (.02, .006, .012), CHAR2, GREY); skinhand(m); return m.finish(False)

@part
def d_leg():
    m = Model("d_leg", "angle"); trousers(m, CHAR, CARGO, 2, dim(CHAR, .86)); pouch(m, .03, -.06, -.10, .044, .018, .06, .5, dim(CHAR, .9)); band(m, -.06, .0715, .013, WEB, 12); laced(m, -.35, (.28, .23, .19), LEATHER2, (.14, .12, .11)); return m.finish(False)

@part
def d_hood():
    m = Model("d_hood", "angle"); crop(m, (.20, .15, .12), (.34, .25, .19), .036, .4, 3); features(m, (.14, .1, .08)); m.box((.052, -.083, .1), (.018, .003, .004), (.62, .32, .28), GREY, (0, .4, .6)); return m.finish(False)

TE = Torso([(.138, -.06), (.132, -.02), (.130, .05), (.145, .15), (.162, .26), (.157, .315), (.112, .36), (.055, .385)], .72)
@part
def e_body():  # the old soldier: field jacket and plate carrier
    m = Model("e_body", "angle"); T = TE
    T.shell(m, lambda i, j, u, v: dim((.27, .27, .2), .95) if abs(u - .5) < .12 else stains(OLIVE, 4, .5)(i, j, u, v), 36, 16); m.cyl((0, 0, -.045), .122, .122, .04, CHAR2, -CLOTH, 14)
    skirt(m, T, .55, math.tau - .55, -.115, OLIVE, .018, .004, -.01, 8, 34, 4, .006); collar(m, .066, .35, .052, OLIVE, .62, .022, 0)
    for s in (-1, 1): T.strap(m, [(s * .5, .375), (s * .5, .31), (s * .5, .24)], .038, BLACK, .012, .012, 6); pouch(m, *T.at(s * .78, .235, .01), .055, .02, .06, s * .78, dim(OLIVE, .95)); m.box(T.at(s * 1.57, .345, .0) , (.05, .03, .008), dim(OLIVE, .8), -CLOTH, (0, s * .5, 0))
    # the carrier: a plate at the front and one behind, webbing across them
    for f, off in ((0, .016), (math.pi, .016)):
        sheet(m, lambda u, v, f=f: T.at(f + (u - .5) * (1.15 - .45 * max(0, v - .62)), .05 + v * .255, off), 12, 11, lambda i, j, u, v: dim(BLACK, 1.35) if j % 2 and 0 < i < 11 else BLACK, -CLOTH, .018)
    T.strap(m, [(-math.pi, .09), (0, .09), (math.pi, .09)], .06, BLACK, .008, .01, 30, stitch=dim(BLACK, 1.3))
    for k, a in enumerate((-.34, -.1, .14)): p = T.at(a, .1, .052); m.box(p, (.046, .03, .095), dim(BLACK, 1.15), -CLOTH, (0, 0, a), .006); m.box(p + Vector((0, .003, .058)), (.036, .019, .035), (.25, .25, .26), GREY, (0, .12, a), .003); [m.box(p + Vector((0, -.0165, z)), (.047, .004, .009), dim(BLACK, 1.6), GREY, (0, 0, a)) for z in (-.03, -.005, .02)]
    p = T.at(.4, .1, .05); m.box(p, (.046, .032, .1), BLACK, -CLOTH, (0, 0, .4), .006); m.box(p + Vector((.006, -.014, .01)), (.042, .012, .06), dim(BLACK, 1.4), -CLOTH, (0, 0, .4), .005)
    p = T.at(.68, .1, .04); m.box(p, (.036, .03, .09), dim(BLACK, 1.2), -CLOTH, (0, 0, .68), .005); m.box(p + Vector((0, 0, .06)), (.024, .02, .05), (.12, .12, .13), GREY, (0, 0, .68)); m.cyl(p + Vector((.006, 0, .12)), .0025, .003, .09, BLACK, GREY, 5)
    p = T.at(.52, .27, .035); m.box(p, (.022, .018, .034), (.13, .13, .14), GREY, (0, 0, .5), .004); tube(m, [p + Vector((math.cos(i * 1.3) * .004 + i * .0015, 0, -.015 - i * .006)) for i in range(18)], .0025, BLACK, GREY, 4)
    p = T.at(-.72, .09, .045); m.box(p, (.062, .045, .07), dim(BLACK, 1.1), -CLOTH, (0, 0, -.72), .008); m.box(p + Vector((-.012, -.018, .008)), (.03, .004, .014), (.6, .6, .55), GREY, (0, 0, -.72)); T.buckle(m, -.47, .09, .02, BLACK)
    carabiner(m, T.at(-.3, .215, .042), .015, -.3, (.7, .71, .73)); T.strap(m, [(-.62, .37), (-.2, .28), (.25, .2), (.7, .13), (1.6, .08)], .022, dim(BLACK, 1.5), .034, .006, 20); T.buckle(m, .02, .24, .03, BLACK)
    T.strap(m, [(-math.pi, -.03), (0, -.028), (math.pi, -.03)], .032, CHAR2, .012, .009, 30, stitch=dim(CHAR2, 1.2)); T.buckle(m, 0, -.028, .034, BLACK)
    for a in (.42, .66): p = T.at(a, -.03, .04); pouch(m, p.x, p.y, -.045, .034, .03, .06, a, BLACK)
    p = T.at(-1.2, 0, .055); m.box((p.x, p.y, -.145), (.034, .032, .105), BLACK, GREY, (0, 0, -1.2), .006); m.box((p.x + .01, p.y, -.13), (.012, .07, .085), dim(BLACK, 1.3), GREY, (0, 0, .1), .003); m.box((p.x, p.y, -.085), (.022, .024, .03), (.1, .1, .11), GREY, (0, 0, -1.2)); m.box((p.x + .012, p.y, -.06), (.016, .012, .06), BLACK, GREY)
    return m.finish(False)

@part
def e_arm():
    m = Model("e_arm", "angle"); sleeve(m, [(.001, .046), (.026, .042), (.043, .028), (.058, 0), (.056, -.06), (.054, -.11), (.057, -.14), (.05, -.15)], stains(OLIVE, 7, .45), 12); band(m, -.143, .052, .034, dim(OLIVE, 1.08), 12, t=.008); m.box((0, -.058, -.06), (.03, .006, .036), dim(OLIVE, .85), -CLOTH); bare(m, -.13, .043); band(m, -.243, .034, .012, BLACK, 10, t=.006); m.box((0, -.042, -.243), (.022, .009, .02), (.12, .12, .13), GREY, (0, 0, 0), .003)
    m.ball((0, 0, -.292), (.028, .034, .032), (.2, .2, .2), -CLOTH, 2); band(m, -.268, .029, .016, (.18, .18, .18)); skinhand(m); return m.finish(False)

@part
def e_leg():
    m = Model("e_leg", "angle"); trousers(m, CHAR2, CARGO, 6, dim(CHAR2, .85)); [band(m, z, .0725, .014, BLACK, 12) for z in (-.065, -.115)]; [m.box((0, -.0785, z), (.026, .007, .018), (.12, .12, .13), GREY) for z in (-.065, -.115)]; laced(m, -.34, (.20, .18, .165), BLACK, (.11, .1, .1)); return m.finish(False)

@part
def e_hood():
    m = Model("e_hood", "angle"); crop(m, (.40, .34, .29), (.66, .62, .58), .014, .15, 7); features(m, (.25, .2, .17), (.48, .43, .39), .25); m.box((.04, -.098, .106), (.032, .003, .004), (.68, .34, .3), GREY, (0, .6, .4)); m.box((-.012, -.09, .196), (.03, .004, .004), (.68, .36, .32), GREY, (0, -.5, 0)); return m.finish(False)

@part
def e_item():  # slung like the sword: the joint is at the grip, the barrel points up
    m = Model("e_item", "angle"); K, K2 = (.16, .165, .175), (.11, .115, .125); q = lambda x, z, sx, sz, c=K, sy=.026, r=0, b=.003: m.box((x, 0, z), (sx, sy, sz), c, GREY, (0, r, 0), b)
    q(0, 0, .038, .13); q(-.004, .13, .032, .15, K2, .03); q(0, -.12, .016, .12); q(.012, -.185, .05, .045, K2); q(.045, -.025, .055, .024, K2, .02, -.3); q(.058, .045, .085, .036, K2, .018, .22)
    for i in range(8): q(-.022, -.03 + i * .03, .006, .016, K2, .018, 0, 0)
    m.cyl((0, 0, .245), .006, .006, .1, K, GREY, 7); m.cyl((0, 0, .345), .0135, .0135, .13, K2, GREY, 9); m.cyl((-.038, 0, .015), .011, .011, .06, K2, GREY, 8); m.cyl((-.038, 0, .046), .0145, .012, .016, K2, GREY, 8); ring(m, (.03, 0, .005), .012, .0025, K, 8); return m.finish(False)

TF = Torso([(.122, -.05), (.118, .05), (.126, .15), (.141, .26), (.138, .315), (.10, .36), (.05, .385)], .70)
@part
def f_body():  # the drone pilot: long violet coat over a black hoodie
    m = Model("f_body", "angle"); T = TF; HOOD = (.18, .18, .19)
    T.shell(m, lambda i, j, u, v: dim(HOOD, .95 + .15 * ((i + j) % 2)), 30, 14); m.cyl((0, 0, -.045), .112, .112, .05, BLACK, -CLOTH, 14); T.strap(m, [(-math.pi, -.035), (0, -.035), (math.pi, -.035)], .026, CHAR2, .006, .007, 26); T.buckle(m, -.1, -.035, .028, BLACK)
    def coat(u, v):
        a = .42 + (math.tau - .84) * u; z = .345 - v * .63; return T.at(a, max(z, .0), .016 + max(0, v - .5) * .11 + .010 * math.sin(a * 6) * max(0, v - .5) * 2) + Vector((0, 0, min(0, z)))
    sheet(m, coat, 36, 18, lambda i, j, u, v: BRASS if i in (0, 35) and j % 2 == 0 else dim(PURPLE, .7) if j == 17 or i in (1, 34) else dim((.17, .16, .2), 1) if j < 4 and (i < 9 or i > 26) else dim(PURPLE, .9 + .22 * ((i * 5 + j * 3) % 4) / 3), -CLOTH, .010)
    for s in (-1, 1):
        for z, a, l in ((.285, .95, .3), (.215, .6, .32), (.05, 1.1, .22)): T.strap(m, [(s * a, z), (s * (a + l), z + .03)], .005, GOLD, .022, .004, 5)
        p = T.at(s * .95, 0, .055); m.box((p.x, p.y, -.10), (.085, .016, .11), dim(PURPLE, .85), -CLOTH, (0, 0, s * .95), .005); m.box((p.x + s * .004, p.y - .006, -.055), (.09, .018, .032), dim(PURPLE, 1.1), -CLOTH, (0, 0, s * .95), .004); m.box((p.x + s * .008, p.y - .016, -.07), (.014, .005, .016), GOLD, GREY, (0, 0, s * .95)); m.box(T.at(s * .62, .02, .03), (.014, .008, .07), BLACK, GREY, (0, 0, s * .6))
    collar(m, .078, .345, .06, PURPLE, .7, .035, 0); hood_down(m, HOOD); m.lathe([(.062, .36), (.066, .375), (.058, .395), (.064, .41), (.060, .43)], BLACK, -CLOTH, 14)
    for s in (-1, 1): tube(m, [(s * .028, -.09, .36), (s * .03, -.105, .31), (s * .028, -.103, .25)], .003, (.3, .3, .32), GREY, 5)
    T.strap(m, [(-.95, .34), (-.5, .29), (-.1, .22), (.25, .165), (.9, .12), (2, .2)], .024, BLACK, .028, .007, 20, stitch=dim(BLACK, 1.5)); T.buckle(m, -.5, .29, .03, IRON2)
    p = T.at(.2, .17, .05); R_ = (0, .45, .2); m.box(p, (.105, .032, .075), IRON2, GREY, R_, .008); m.box(p + Vector((-.004, -.0165, 0)), (.07, .004, .05), (.16, .32, .34), GLOW, R_)
    for dx, dz in ((-.042, .05), (.042, -.05), (-.05, -.022), (.05, .022)): m.box(p + Vector((dx, -.004, dz)), (.018, .034, .014), BLACK, GREY, R_, .003)
    for k in range(3): m.box(p + Vector((-.012 + k * .007, -.0195, .012 - k * .012)), (.03 - k * .006, .002, .003), (.5, .95, .9), GLOW, R_)
    tube(m, [p + Vector((.05, 0, -.02)), p + Vector((.06, -.005, -.06)), p + Vector((.03, 0, -.07)), p + Vector((.0, 0, -.045))], .003, BLACK, GREY, 5); carabiner(m, T.at(.55, .27, .034), .013, .5)
    for x in (-.11, .11): tube(m, [(x, -.03, -.11), (x * 1.05, -.035, -.2), (x, -.03, -.27)], .004, BLACK, GREY, 4)
    return m.finish(False)

@part
def f_arm():
    m = Model("f_arm", "angle"); sleeve(m, [(.001, .046), (.026, .042), (.043, .028), (.055, 0), (.052, -.06), (.048, -.12), (.051, -.15), (.045, -.19), (.046, -.235), (.04, -.25)], lambda i, j, u, v: dim((.17, .16, .2) if j < 3 else PURPLE, .9 + .25 * ((i * 3 + j) % 4) / 3), 12); m.box((.05, 0, -.055), (.014, .046, .055), (.2, .18, .28), -CLOTH, (0, 0, 0), .004); m.box((.058, -.01, -.075), (.004, .02, .006), GOLD, GREY); [band(m, z, r, .010, c, 12) for z, r, c in ((-.215, .046, dim(PURPLE, .7)), (-.203, .047, GOLD))]
    for s in (-1, 1): m.box((s * .0, -.052, -.1 + s * .008), (.03, .004, .004), GOLD, GREY, (0, s * .5, 0))
    m.ball((0, 0, -.292), (.027, .033, .032), BLACK, -CLOTH, 2); band(m, -.265, .029, .02, BLACK); skinhand(m); return m.finish(False)

@part
def f_leg():
    m = Model("f_leg", "angle"); trousers(m, (.18, .18, .19), [(.064, .02), (.068, -.06), (.064, -.15), (.06, -.22), (.055, -.29), (.058, -.33), (.048, -.36)], 8, (.15, .15, .16)); [band(m, z, r, .012, BLACK, 12) for z, r in ((-.07, .068), (-.235, .06))]; m.box((0, -.074, -.07), (.024, .006, .018), IRON2, GREY); band(m, -.365, .046, .03, BLACK, 12)
    boot(m, -.37, PURPLE, (), None, CHAR2); [band(m, z, .0505, .018, dim(PURPLE, k), 12) for z, k in ((-.385, .8), (-.42, 1.2))]; m.box((0, .048, -.385), (.016, .006, .04), GOLD, GREY); m.ball((0, -.082, -.462), (.038, .036, .022), BLACK, -CLOTH, 1); [m.box((s * .043, -.03, -.452), (.004, .05, .008), GOLD, GREY, (.35, 0, 0)) for s in (-1, 1)]; return m.finish(False)

@part
def f_hood():
    m = Model("f_hood", "angle"); crop(m, (.13, .11, .11), (.22, .18, .17), .040, -.1, 11); features(m, (.12, .1, .1))
    at = lambda u, v: Vector((math.sin((u - .5) * 3.0) * .118, -math.cos((u - .5) * 3.0) * .128 + .006, .178 + v * .048 - .010 * math.exp(-((u - .5) * 9) ** 2) * (1 - v)))
    sheet(m, at, 22, 5, lambda i, j, u, v: (1, .86, .5) if j in (0, 4) or i in (0, 21) else (1, .74, .3) if (i * 7 + j * 5) % 6 == 0 else (.62, .42, .16), GLOW, .004)
    for s in (-1, 1): m.box((s * .114, .002, .2), (.018, .04, .038), (.16, .34, .42), GREY, (0, 0, s * .1), .004); tube(m, [(s * .113, .02, .2), (s * .09, .085, .2), (0, .125, .2)], .009, BLACK, GREY, 6)
    return m.finish(False)

@part
def f_item():  # the drone; the blades are a part of their own so they can spin
    m = Model("f_item", "angle"); K = (.20, .205, .22); m.box((0, 0, 0), (.066, .125, .034), K, GREY, (0, 0, 0), .010); m.box((0, -.01, .018), (.046, .08, .014), dim(K, .8), GREY, (0, 0, 0), .005); m.box((0, -.068, -.012), (.026, .024, .024), BLACK, GREY, (0, 0, 0), .004); m.cyl((0, -.083, -.012), .009, .009, .01, (.3, .5, .6), GREY, 9, (math.pi / 2, 0, 0))
    for sx in (-1, 1):
        for sy in (-1, 1):
            tube(m, [(sx * .028, sy * .045, .004), (sx * .085, sy * .075, .008), (sx * .125, sy * .088, .008)], [.009, .007, .007], K, GREY, 6); m.cyl((sx * .125, sy * .088, .014), .011, .012, .03, (.5, .5, .52), GREY, 9); m.cyl((sx * .125, sy * .088, -.016), .003, .005, .032, K, GREY, 5); m.ball((sx * .125, sy * .088, -.002), (.0125, .0125, .004), (1, .5, .15), GLOW, 1)
    for s in (-1, 1): m.ball((s * .018, -.064, .01), (.005, .004, .004), (1, .62, .2), GLOW, 1)
    return m.finish(False)
@part
def blade():
    m = Model("blade"); [m.box((s * .03, 0, 0), (.06, .009, .0025), BLACK, GREY, (.15 * s, 0, 0)) for s in (-1, 1)]; m.cyl((0, 0, .002), .005, .005, .006, IRON, GREY, 6); return m.finish(False)


# ---------- three who work in town
TG = Torso([(.118, -.03), (.118, .03), (.132, .12), (.15, .24), (.146, .31), (.105, .355), (.052, .38)], .70)
@part
def g_body():  # the mechanic, overalls tied at the waist
    m = Model("g_body", "angle"); T = TG; T.shell(m, stains((.50, .49, .44), 9, .9), 36, 18); m.lathe([(.056, .372), (.062, .382), (.054, .388)], (.44, .43, .39), -CLOTH, 14, squash=.9); m.cyl((0, 0, -.02), .118, .122, .06, NAVY3, -CLOTH, 14)
    T.strap(m, [(-math.pi, .0), (0, .0), (math.pi, .0)], .026, LEATHER2, .012, .007, 28); T.buckle(m, 0, 0, .026, IRON2)
    for k, (z, t) in enumerate(((.045, .024), (.028, .02))): sheet(m, lambda u, v, z=z, t=t, k=k: T.at(u * math.tau, z, .012 + math.cos(v * math.tau) * t * .8) + Vector((0, 0, math.sin(v * math.tau) * t + .010 * math.sin(u * math.tau * 2 + k * 2))), 28, 6, lambda i, j, u, v: dim(NAVY3, .85 + .35 * ((i * 2 + j * 3) % 5) / 4), -CLOTH, 0, True, True)
    m.ball(T.at(.02, .03, .034), (.034, .022, .024), dim(NAVY3, 1.1), -CLOTH, 2, .2, 2)
    for s, a, l in ((-1, -.26, .15), (1, .3, .17)):
        p = T.at(a, .01, .035); sheet(m, lambda u, v, p=p, s=s, l=l: Vector((p.x * (1 + v * .35) + math.sin(u * math.tau) * (.024 + .012 * v), p.y - .004 - math.cos(u * math.tau) * (.011 + .004 * v), .03 - l * v)), 10, 7, lambda i, j, u, v: dim(NAVY3, .7 if j == 5 else .9 + .3 * ((i + j * 2) % 4) / 3), -CLOTH, 0, True, False)
    p = T.at(-.85, 0, .035); m.box((p.x, p.y, -.045), (.03, .03, .085), LEATHER3, -CLOTH, (0, 0, -.85), .005); [m.cyl((p.x + dx, p.y + dy, .018), .006, .006, .05, c, GREY, 6) for dx, dy, c in ((-.006, 0, IRON2), (.008, -.006, (.6, .2, .15)))]
    p = T.at(-.5, 0, .034); carabiner(m, (p.x, p.y, -.035), .008, -.5); [tube(m, [(p.x + k * .006, p.y - .002, -.05), (p.x + k * .009, p.y - .002, -.085)], .0035, (.72, .66, .45), GREY, 4) for k in (-1, 0, 1)]
    p = T.at(.95, 0, .04); sheet(m, lambda u, v: Vector((p.x + (u - .5) * (.03 + .05 * v) + .01 * v, p.y - .02 * math.sin(u * 9) * (.4 + v * .6) - .008 * v, .0 - v * (.17 - .05 * abs(u - .6)))), 9, 8, stains((.66, .22, .19), 3, .6), -CLOTH, .005); m.cyl((p.x + .005, p.y + .03, .01), .006, .006, .07, IRON, GREY, 6)
    return m.finish(False)
@part
def g_arm():
    m = Model("g_arm", "angle"); c = stains((.50, .49, .44), 12, .8); sleeve(m, [(.001, .046), (.026, .042), (.043, .028), (.053, 0), (.054, -.05), (.056, -.098), (.048, -.10)], c, 12); sleeve(m, [(.041, -.08), (.044, -.12), (.037, -.15)], W, 10, 0); bare(m, -.14, .038); skinhand(m); return m.finish(False)
@part
def g_leg():
    m = Model("g_leg", "angle"); sleeve(m, [(.066, .02), (.071, -.06), (.07, -.15), (.068, -.24), (.069, -.33), (.072, -.40), (.07, -.435)], lambda i, j, u, v: mix(stains(NAVY3, 3, .4)(i, j, u, v), (.17, .15, .14), .6 if j in (2, 3) and abs(u - .0) < .17 or j in (2, 3) and u > .85 else 0), 12); sheet(m, lambda u, v: Vector((.005 + (u - .5) * .07, -.0745 - .004 * math.sin(u * 3), -.05 - v * .07)), 3, 3, dim(NAVY3, .85), -CLOTH, .004); laced(m, -.38, (.36, .27, .2), LEATHER2, (.5, .42, .3), None, False); return m.finish(False)
@part
def g_hood():
    m = Model("g_hood", "angle"); crop(m, (.42, .36, .30), (.64, .59, .53), .017, .2, 15); features(m, (.26, .21, .18), (.52, .43, .37), .0); at = lambda u, v: Vector((math.sin((u - .5) * 2.5) * .108, -math.cos((u - .5) * 2.5) * .117 + .008, .183 + v * .045 - .016 * math.exp(-((u - .5) * 8) ** 2) * (1 - v)))
    sheet(m, at, 18, 4, lambda i, j, u, v: (.9, .87, .74) if j == 3 else (.74, .58, .32) if (i + j) % 3 else (.84, .70, .44), GREY, .005); tube(m, [(-.1, -.03, .205), (-.1, .05, .205), (0, .122, .2), (.1, .05, .205), (.1, -.03, .205)], .008, BLACK, GREY, 6); m.box((.048, -.086, .1), (.02, .003, .006), (.6, .33, .28), GREY, (0, .5, .5)); return m.finish(False)
@part
def g_item():  # a spanner; held near its top end
    m = Model("g_item", "angle"); K = (.50, .47, .42); m.box((0, 0, -.06), (.020, .010, .24), K, GREY, (0, 0, 0), .003); m.box((0, -.0045, -.06), (.010, .004, .2), dim(K, .75), GREY); ring(m, (0, 0, .075), .019, .0075, K, 12)
    for s in (-1, 1): tube(m, [(0, 0, -.178), (s * .026, 0, -.19), (s * .031, 0, -.215), (s * .018, 0, -.24)], [.012, .012, .0105, .007], K, GREY, 6)
    return m.finish(False)

TH = Torso([(.110, -.05), (.106, .05), (.114, .14), (.130, .25), (.128, .31), (.094, .358), (.046, .38)], .70)
@part
def h_body():  # the inspector: trench coat, suit, wine-red shirt, badge
    m = Model("h_body", "angle"); T = TH; COAT, SUIT, WINE = (.27, .275, .28), (.20, .205, .22), (.45, .12, .18)
    def c(i, j, u, v): a = abs(u - .5) * math.tau; return dim(WINE, .9 + .15 * (i % 2)) if a < .1 + max(0, v - .48) * 1.25 else dim(SUIT, .9 + .15 * ((i + j) % 2))
    T.shell(m, c, 44, 18); skirt(m, T, .12, math.tau - .12, -.10, SUIT, .012, .003, -.03, 4, 30, 3, .004); m.cyl((0, 0, -.05), .104, .108, .05, SUIT, -CLOTH, 14); T.strap(m, [(-.5, -.0), (0, 0), (.5, 0)], .018, LEATHER, .003, .006, 8); T.buckle(m, 0, 0, .018, IRON)
    for z in (.30, .26, .22): m.ball(T.at(0, z, .003), (.004, .003, .004), (.3, .07, .11), GREY, 1)
    for s in (-1, 1): T.strap(m, [(s * .5, .345), (s * .36, .27), (s * .1, .165)], .030, dim(SUIT, 1.25), .003, .006, 8); sheet(m, lambda u, v, s=s: T.at(s * (.06 + u * .5), .35 + .018 * u - v * (.035 + .02 * (1 - u)), .006 + .008 * u), 4, 2, WINE, -CLOTH, .005, False, s < 0)
    m.ball(T.at(-.05, .15, .01), (.006, .004, .006), BLACK, GREY, 1)
    def coat(u, v):
        a = .62 + (math.tau - 1.24) * u; z = .345 - v * .66; return T.at(a, max(z, 0), .018 + max(0, v - .5) * .12 + .011 * math.sin(a * 5) * max(0, v - .5) * 2) + Vector((0, 0, min(0, z)))
    sheet(m, coat, 34, 16, lambda i, j, u, v: dim(COAT, .75) if j == 15 or i in (0, 33) else dim(COAT, .92 + .14 * ((i * 5 + j * 3) % 4) / 3), -CLOTH, .010)
    for s in (-1, 1):
        sheet(m, lambda u, v, s=s: T.at(s * (.60 + u * (.55 - .4 * v)), .345 - v * .15, .034 + .006 * math.sin(u * 3)), 4, 5, lambda i, j, u, v: dim(COAT, 1.12), -CLOTH, .006, False, s < 0); [m.ball(T.at(s * .86, z, .034), (.007, .005, .007), BLACK, GREY, 1) for z in (.16, .10, .04)]; m.box(T.at(s * 1.57, .342, .012), (.055, .03, .008), dim(COAT, .85), -CLOTH, (0, s * .5, 0))
    T.strap(m, [(.75, .035), (math.pi, .035), (math.tau - .75, .035)], .022, dim(COAT, .8), .026, .006, 20); collar(m, .07, .345, .055, dim(COAT, 1.1), .62, .035, 1)
    p = T.at(.28, -.005, .018); m.box(p, (.034, .006, .04), (.72, .73, .74), GREY, (0, 0, .28), .008); m.ball(p + Vector((.001, -.004, .002)), (.010, .004, .011), (.5, .51, .54), GREY, 1); m.box(p + Vector((0, -.004, .014)), (.026, .003, .005), (.5, .51, .54), GREY, (0, 0, .28))
    return m.finish(False)
@part
def h_arm():
    m = Model("h_arm", "angle"); C_ = (.27, .275, .28); sleeve(m, [(.001, .046), (.026, .042), (.043, .028), (.049, 0), (.045, -.07), (.043, -.12), (.045, -.15), (.041, -.20), (.043, -.255), (.036, -.262)], lambda i, j, u, v: dim(C_, .9 + .2 * ((i * 3 + j) % 4) / 3), 12); band(m, -.222, .0415, .014, dim(C_, .7), 12); m.box((0, -.049, -.222), (.018, .006, .018), LEATHER2, GREY); band(m, -.262, .033, .014, (.45, .12, .18), 10, t=.003); skinhand(m); return m.finish(False)
@part
def h_leg():
    m = Model("h_leg", "angle"); sleeve(m, [(.06, .02), (.062, -.06), (.057, -.16), (.052, -.25), (.049, -.34), (.05, -.42)], lambda i, j, u, v: dim((.20, .205, .215), 1.25 if i in (0, 11) else .9 + .12 * ((i + j) % 2)), 12); laced(m, -.38, (.33, .24, .2), LEATHER2, LEATHER2, None, False); return m.finish(False)
@part
def h_hood():
    m = Model("h_hood", "angle"); H, H2 = (.40, .27, .20), (.58, .42, .31); m.ball((0, .022, .155), (.094, .094, .097), H, GREY, 2, .03, 2); m.ball((0, .06, .11), (.083, .05, .075), H, GREY, 2, .05, 3); m.ball((0, .118, .125), (.034, .032, .034), H2, GREY, 2, .2, 5)
    for i in range(17): x = (i - 8) / 8; tube(m, [(x * .066, -.066 + abs(x) * .03, .212 - abs(x) * .018), (x * .088, -.018, .25 - abs(x) * .05), (x * .096, .05, .216 - abs(x) * .055), (x * .05, .105, .14)], [.006, .012, .012, .006], mix(H, H2, (i * 3 % 5) / 5), GREY, 5)
    for s in (-1, 1): tube(m, [(s * .066, -.06, .206), (s * .088, -.066, .15), (s * .088, -.064, .09), (s * .08, -.068, .04)], [.006, .005, .004, .001], H2, GREY, 4)
    features(m, (.28, .19, .15)); return m.finish(False)
@part
def h_item():  # a notebook held shut with a band
    m = Model("h_item", "angle"); m.box((0, 0, 0), (.03, .09, .125), (.36, .22, .17), GREY, (0, 0, 0), .004); m.box((0, -.003, 0), (.022, .091, .117), (.86, .80, .66), GREY); m.box((0, -.02, 0), (.033, .006, .127), BLACK, GREY); m.cyl((0, .052, .01), .0035, .0035, .12, BLACK, GREY, 6); return m.finish(False)

TI = Torso([(.122, -.06), (.118, .03), (.126, .13), (.144, .25), (.14, .312), (.10, .357), (.05, .382)], .70)
def plaid(i, j, *_):
    c = mix((.24, .27, .40), (.44, .22, .25), (.5 if i % 5 in (1, 2) else 0) + (.5 if j % 5 in (1, 2) else 0)); return mix(c, (.72, .72, .74), .55) if i % 5 == 4 or j % 5 == 4 else c
@part
def i_body():  # the barista: plaid shirt and a waxed apron
    m = Model("i_body", "angle"); T = TI; AP = (.31, .31, .29)
    T.shell(m, lambda i, j, u, v: (.55, .49, .41) if abs(u - .5) < .05 * max(0, v - .72) / .28 else plaid(i, j), 60, 30); collar(m, .062, .355, .045, (.30, .27, .36), .55, .03, 1); m.cyl((0, 0, -.05), .112, .114, .05, DENIM, -CLOTH, 14)
    w = lambda z: 1.2 if z < .09 else 1.2 - (z - .09) / .165 * .66
    sheet(m, lambda u, v: T.at((u - .5) * 2 * w(.255 - v * .53), max(.255 - v * .53, 0), .010 + max(0, v - .48) * .045 + .006 * math.sin(u * 14) * max(0, v - .48) * 2) + Vector((0, 0, min(0, .255 - v * .53))), 22, 18, lambda i, j, u, v: dim(AP, .75) if i in (0, 21) or j in (0, 17) else stains(AP, 6, .45)(i, j, u, v), -CLOTH, .007)
    for s in (-1, 1): T.strap(m, [(s * .5, .25), (s * .55, .32), (s * .6, .375)], .018, LEATHER, .014, .006, 6); m.ball(T.at(s * .5, .25, .024), (.004, .003, .004), BRASS, GREY, 1); m.box(T.at(s * .62, .29, .004), (.044, .01, .035), (.27, .24, .33), -CLOTH, (0, 0, s * .62))
    sheet(m, lambda u, v: T.at((u - .5) * .7, .215 - v * .075, .021), 8, 4, lambda i, j, u, v: dim(AP, .72) if i in (0, 7) or j in (0, 3) else dim(AP, 1.08), -CLOTH, .005)
    for s in (-1, 1): sheet(m, lambda u, v, s=s: T.at(s * (.3 + u * .55), 0, .040 + .02 * v) + Vector((0, 0, -.015 - v * .1 - .012 * u * (1 - v))), 6, 4, lambda i, j, u, v: dim(AP, .72) if i in (0, 5) or j in (0, 3) else dim(AP, 1.06), -CLOTH, .005, False, s < 0)
    T.strap(m, [(-math.pi, .045), (0, .04), (math.pi, .045)], .013, LEATHER, .018, .005, 28)
    p = T.at(0, .04, .036)
    for s in (-1, 1): tube(m, [p, p + Vector((s * .025, -.004, .012)), p + Vector((s * .038, -.002, -.008)), p + Vector((s * .018, -.006, -.012)), p], .004, LEATHER, GREY, 5); tube(m, [p, p + Vector((s * .012, -.008, -.04)), p + Vector((s * .02, -.014, -.088))], .0045, LEATHER, GREY, 5)
    p = T.at(-1.15, 0, .05); sheet(m, lambda u, v: Vector((p.x + (u - .5) * .05 * (1 + v * .4) * .6, p.y + (u - .5) * -.05 - .012 * math.sin(u * 8) * v, .035 - v * (.13 - .03 * u))), 7, 7, stains((.62, .57, .49), 4, .7), -CLOTH, .005)
    return m.finish(False)
@part
def i_arm():
    m = Model("i_arm", "angle"); sleeve(m, [(.001, .046), (.026, .042), (.043, .028), ] + [(.053, -.0085 * k) for k in range(15)], plaid, 24); band(m, -.125, .05, .03, (.30, .25, .33), 12, t=.007); bare(m, -.11, .041)
    for z in (-.25, -.258): m.lathe([(.032, z - .004), (.036, z), (.032, z + .004)], LEATHER2, GREY, 10)
    skinhand(m); return m.finish(False)
@part
def i_leg():
    m = Model("i_leg", "angle"); sleeve(m, STRAIGHT, lambda i, j, u, v: mix(stains(DENIM, 2, .4)(i, j, u, v), (.5, .56, .62), .45 if j in (1, 2, 3) and (u < .14 or u > .86) else 0), 12); band(m, -.415, .06, .012, dim(DENIM, 1.3), 12); m.ball((0, -.034, -.455), (.043, .08, .03), (.40, .32, .27), -CLOTH, 2); m.ball((0, .008, -.44), (.044, .046, .04), (.40, .32, .27), -CLOTH, 1); m.box((0, -.034, -.480), (.083, .168, .02), (.82, .78, .70), GREY, (0, 0, 0), .007); m.ball((0, -.088, -.462), (.036, .03, .022), (.84, .80, .72), -CLOTH, 2); [m.box((0, -.072 + i * .012, -.428 + i * .006), (.034, .006, .004), (.86, .8, .7), GREY, (0, .25 if i % 2 else -.25, 0)) for i in range(4)]; return m.finish(False)
@part
def i_hood():
    m = Model("i_hood", "angle"); crop(m, (.38, .26, .18), (.56, .40, .28), .026, .7, 21); features(m, (.24, .16, .11), (.34, .23, .17), .45, True); return m.finish(False)
@part
def i_item():  # a mug
    m = Model("i_item", "angle"); m.lathe([(.001, -.035), (.026, -.035), (.03, -.03), (.0305, -.01)], (.62, .44, .33), GREY, 12); m.lathe([(.0305, -.01), (.031, .034), (.028, .036), (.027, .02), (.001, .02)], (.84, .81, .74), GREY, 12); m.lathe([(.001, .023), (.0265, .023)][::-1], (.28, .17, .1), GREY, 12); ring(m, (.036, 0, .002), .014, .004, (.84, .81, .74), 9); return m.finish(False)
@part
def i_item2():  # a coffee handle
    m = Model("i_item2", "angle"); m.cyl((0, 0, 0), .009, .007, .085, BLACK, GREY, 8, (math.pi / 2, 0, 0)); m.cyl((0, -.052, 0), .005, .005, .03, IRON, GREY, 6, (math.pi / 2, 0, 0)); m.lathe([(.001, -.014), (.02, -.014), (.027, -.008), (.028, .012), (.031, .014), (.025, .014), (.023, .002), (.001, .002)], (.7, .71, .73), GREY, 12, (0, -.09, 0)); m.cyl((0, -.09, -.022), .004, .006, .016, IRON, GREY, 6); return m.finish(False)


def slung(f, at, turn):  # the same thing, hanging across the back
    def go():
        real = Model.finish
        def fin(m, ground=True): bmesh.ops.transform(m.bm, matrix=Matrix.Translation(at) @ Matrix.Rotation(turn, 4, "Y"), verts=m.bm.verts); m.name = f.__name__[0] + "_back"; return real(m, ground)
        Model.finish = fin
        try: return f()
        finally: Model.finish = real
    return go
PARTS["b_back"] = slung(b_item, (-.1, .15, .84), math.pi - .62)
PARTS["e_back"] = slung(e_item, (-.1, .185, .78), -.55)

# skin, left arm, right arm, and where the carried thing goes: L or R hand, B on the back, H hovering
HEROES = {"a": ((.60, .42, .31), -.95, 0, "L"), "b": ((.80, .58, .47), 0, 0, "B"), "c": ((.88, .68, .58), -.28, 0, "L"), "d": ((.86, .65, .54), 0, 0, ""), "e": ((.78, .56, .45), 0, 0, "B"), "f": ((.86, .66, .55), -1.25, 0, "H"), "g": ((.76, .55, .44), 0, -.1, "R"), "h": ((.88, .69, .60), -.12, 0, "L"), "i": ((.86, .66, .55), -1.0, -.95, "LR")}
def look(out, parts, path):
    """Stand the three side by side and take their picture."""
    import base64, numpy as np
    dec = lambda q: (np.frombuffer(base64.b64decode(q["p"]), "<i2").reshape(-1, 3) / 32767 * q["s"], np.frombuffer(base64.b64decode(q["c"]), "u1").reshape(-1, 3) / 255, np.frombuffer(base64.b64decode(q["m"]), "i1"))
    base = json.load(open(os.path.join(OUT, "models.json")))
    mat = bpy.data.materials.new("show"); mat.use_nodes = True; nt = mat.node_tree; b = nt.nodes["Principled BSDF"]; a = nt.nodes.new("ShaderNodeVertexColor"); a.layer_name = "c"; nt.links.new(a.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .75
    for h, (k, (skin, hold, hr, where)) in enumerate(HEROES.items()):
        for turn in (0, 1, 2)[:2]:
            def put(q, at, tilt=0, mir=1, rot=None):
                P, C, Mt = dec(q); V = [Vector((x * mir, -z, y)) for x, y, z in P]; R_ = (rot or Matrix.Identity(4)) @ Matrix.Rotation(tilt, 4, "X"); G = Matrix.Translation(((h % 6) * .62, 0, -1.25 * (h // 6) * 2 - turn * 1.25)) @ Matrix.Rotation(turn * 2.5 + .12, 4, "Z") @ Matrix.Translation(at) @ R_
                me = bpy.data.meshes.new("s"); F = [(i, i + 1, i + 2) for i in range(0, len(V), 3)]; me.from_pydata([G @ v for v in V], [], F); ca = me.color_attributes.new("c", "FLOAT_COLOR", "CORNER"); vals = []
                for i in range(len(V)): c = C[i] * (np.array(skin) if Mt[i] >= 0 else 1); vals += [*(c ** 2.2), 1]
                ca.data.foreach_set("color", vals); me.materials.append(mat); ob = bpy.data.objects.new("s", me); bpy.context.scene.collection.objects.link(ob)
            g = lambda n: out[f"{k}_{n}"]
            put(g("body"), (0, 0, .49)); put(base["head"], (0, 0, .865)); put(g("hood"), (0, 0, .865)); put(g("leg"), (-.058, 0, .49)); put(g("leg"), (.058, 0, .49))
            put(g("arm"), (-.165, 0, .805), hr); put(g("arm"), (.165, 0, .805), hold)
            if k + "_cape" in out: put(g("cape"), (0, .07, .845), .1)
            at = lambda s, t, n="item": put(g(n), (s * .165, math.sin(t) * .3, .805 - math.cos(t) * .3))
            if k == "b": put(g("back"), (0, 0, 0))
            if k == "e": put(g("back"), (0, 0, 0))
            if k == "f": put(g("item"), (.2, -.34, .80)); [put(out["blade"], (.2 + x * .125, -.34 + y * .088, .833), 0, 1, Matrix.Rotation(x + y, 4, "Z")) for x in (-1, 1) for y in (-1, 1)]
            if "L" in where: at(1, hold)
            if "R" in where: at(-1, hr, "item2" if k == "i" else "item")
    sc = bpy.context.scene; sc.world.use_nodes = True; sc.world.node_tree.nodes["Background"].inputs[0].default_value = (.75, .77, .8, 1); sc.world.node_tree.nodes["Background"].inputs[1].default_value = .75
    l = bpy.data.lights.new("l", "SUN"); l.energy = 2.6; l.angle = .2; lo = bpy.data.objects.new("l", l); lo.rotation_euler = (.9, .1, -.5); sc.collection.objects.link(lo)
    c = bpy.data.cameras.new("c"); c.type = "ORTHO"; c.ortho_scale = 4.9; co = bpy.data.objects.new("c", c); co.location = (1.55, -6, -1.22); co.rotation_euler = (math.pi / 2, 0, 0); sc.collection.objects.link(co); sc.camera = co
    sc.render.resolution_x, sc.render.resolution_y = 1500, 1900; sc.cycles.samples = 10; sc.render.filepath = os.path.abspath(path); bpy.ops.render.render(write_still=True)

if __name__ == "__main__":
    out = {k: f() for k, f in PARTS.items()}
    with open(os.path.join(OUT, "heroes.json"), "w") as f: json.dump(out, f, separators=(",", ":"))
    print("heroes.json", os.path.getsize(os.path.join(OUT, "heroes.json")) >> 10, "KB", sum(q["n"] for q in out.values()) // 3, "triangles")
    if len(sys.argv) > 1: look(out, PARTS, sys.argv[1])
