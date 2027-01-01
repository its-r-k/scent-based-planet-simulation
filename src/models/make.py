"""Builds the models and surface textures for the street view with Blender.

    pip install bpy pillow
    python src/models/make.py            # writes site/data/models.json and site/data/surfaces.webp

Models are plain low-poly meshes. Blender works out how much light reaches each corner
(ambient occlusion) and that is stored in the vertex colours. Textures are rendered from
procedural materials that wrap round a torus, so they tile without a seam.
"""
import base64, json, math, os, random, sys, tempfile
import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector, noise

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../site/data")
# surface numbers, shared with site/ground.js. A negative number means: keep this colour, do not tint it
GRASS, EARTH, BRICK, PLASTER, WOOD, TILE, ROAD, CLOTH, LEAF = range(1, 10)
random.seed(11)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 24
scene.cycles.device = "CPU"
scene.view_settings.view_transform = "Standard"
scene.world = bpy.data.worlds.new("w")


class Model:
    """Collects parts, each with a colour and a surface."""
    def __init__(self, name, smooth=False):
        self.name, self.bm, self.smooth = name, bmesh.new(), smooth
        self.col = self.bm.faces.layers.float_vector.new("col")
        self.mat = self.bm.faces.layers.int.new("mat")

    def _tag(self, geom, col, mat, m):
        faces = {f for v in geom for f in v.link_faces}
        bmesh.ops.transform(self.bm, matrix=m, verts=geom)
        for f in faces:
            f[self.col], f[self.mat] = Vector(col), mat
        return geom

    def box(self, at, size, col=(1, 1, 1), mat=0, rot=(0, 0, 0), bevel=0, taper=1):
        g = bmesh.ops.create_cube(self.bm, size=1)["verts"]
        if taper != 1:
            for v in g:
                if v.co.z > 0:
                    v.co.x *= taper; v.co.y *= taper
        m = Matrix.Translation(at) @ rotation(rot) @ Matrix.Diagonal((*size, 1))
        self._tag(g, col, mat, m)
        if bevel:
            edges = {e for v in g for e in v.link_edges}
            r = bmesh.ops.bevel(self.bm, geom=list(edges), offset=bevel, segments=1, affect="EDGES")
            for f in r["faces"]:
                f[self.col], f[self.mat] = Vector(col), mat

    def cyl(self, at, r1, r2, h, col=(1, 1, 1), mat=0, n=8, rot=(0, 0, 0)):
        g = bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=True, segments=n, radius1=r1, radius2=r2, depth=h)["verts"]
        self._tag(g, col, mat, Matrix.Translation(at) @ rotation(rot))

    def ball(self, at, size, col=(1, 1, 1), mat=0, sub=1, rough=0, seed=0):
        g = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=1)["verts"]
        if rough:
            for v in g:
                v.co *= 1 + rough * noise.noise(v.co * 1.7 + Vector((seed * 3.1, seed, 0)))
        self._tag(g, col, mat, Matrix.Translation(at) @ Matrix.Diagonal((*size, 1)))

    def lathe(self, prof, col=(1, 1, 1), mat=0, n=12, at=(0, 0, 0), squash=1):
        rings = [[self.bm.verts.new((r * math.cos(a) + at[0], r * math.sin(a) * squash + at[1], z + at[2])) for a in [i / n * math.tau for i in range(n)]] for r, z in prof]
        for a, b in zip(rings, rings[1:]):
            for i in range(n):
                f = self.bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
                f[self.col], f[self.mat] = Vector(col), mat

    def finish(self, ground=True):
        me = bpy.data.meshes.new(self.name)
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts, dist=1e-4)
        bmesh.ops.dissolve_degenerate(self.bm, edges=self.bm.edges, dist=1e-4)
        bmesh.ops.triangulate(self.bm, faces=self.bm.faces)
        self.bm.to_mesh(me)
        ob = bpy.data.objects.new(self.name, me)
        scene.collection.objects.link(ob)
        me.color_attributes.new("ao", "BYTE_COLOR", "CORNER")
        me.color_attributes.active_color = me.color_attributes["ao"]
        me.materials.append(bpy.data.materials.new(self.name))
        floor = None
        if ground:
            bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -.01)); floor = bpy.context.object
        bpy.ops.object.select_all(action="DESELECT")
        ob.select_set(True); bpy.context.view_layer.objects.active = ob
        scene.render.bake.target = "VERTEX_COLORS"
        bpy.ops.object.bake(type="AO")
        ao = np.zeros(len(me.loops) * 4, "f"); me.color_attributes["ao"].data.foreach_get("color", ao); ao = ao.reshape(-1, 4)[:, 0]
        if self.smooth:
            for p in me.polygons: p.use_smooth = True
            if self.smooth == "angle": me.set_sharp_from_angle(angle=.9)
        P, N, C, M = [], [], [], []
        for p in me.polygons:
            c, m = me.attributes["col"].data[p.index].vector, me.attributes["mat"].data[p.index].value
            for li in p.loop_indices:
                v = me.vertices[me.loops[li].vertex_index]
                n = me.corner_normals[li].vector if self.smooth == "angle" else v.normal if self.smooth else p.normal
                k = .35 + .65 * min(1, ao[li] ** .8)
                # Blender is z up, the page is y up
                P.append((v.co.x, v.co.z, -v.co.y)); N.append((n.x, n.z, -n.y)); C.append([min(1, q * k) for q in c]); M.append(m)
        P = np.array(P, "f"); s = float(np.abs(P).max())
        out = {"s": round(s, 5), "n": len(P), "p": b64((P / s * 32767).astype("<i2")), "k": b64((np.array(N) * 127).astype("i1")), "c": b64((np.array(C) * 255).astype("u1")), "m": b64(np.array(M).astype("i1"))}
        bpy.data.objects.remove(ob)
        if floor: bpy.data.objects.remove(floor)
        print(f"{self.name}: {len(P) // 3} triangles", flush=True)
        return out


def rotation(r): return (Matrix.Rotation(r[2], 4, "Z") @ Matrix.Rotation(r[1], 4, "Y") @ Matrix.Rotation(r[0], 4, "X"))
def b64(a): return base64.b64encode(a.tobytes()).decode()


W = (1, 1, 1); DARK = (.13, .12, .15); STEEL = (.55, .57, .6); GLASS = (.30, .42, .5); BARK = (.36, .27, .21); LIT = (1, .9, .62); RED = (.78, .16, .2); CREAM = (.94, .88, .78)
MODELS = {}
def model(f): MODELS[f.__name__] = f; return f


@model
def oak():  # leaves are tinted by the page, the trunk is not
    m = Model("oak"); m.cyl((0, 0, .22), .055, .035, .46, BARK, -WOOD, 7)
    for a, t in ((.4, .7), (2.6, .8), (4.5, .6)):
        m.cyl((math.cos(a) * .09, math.sin(a) * .09, .46), .025, .014, .26, BARK, -WOOD, 5, (0, t, a))
    for x, y, z, s, q in ((0, 0, .72, .27, 1), (.2, .06, .58, .2, .92), (-.18, .12, .6, .21, .9), (.02, -.2, .56, .2, .86), (-.06, .04, .88, .16, 1.08)):
        m.ball((x, y, z), (s, s, s * .78), (q, q, q), LEAF, 2, .45, x * 9 + z)
    return m.finish()

@model
def pine():
    m = Model("pine"); m.cyl((0, 0, .15), .04, .025, .3, BARK, -WOOD, 6)
    for i in range(5):
        z, r = .22 + i * .15, .27 * (1 - i * .17)
        g = bmesh.ops.create_cone(m.bm, cap_ends=True, cap_tris=True, segments=11, radius1=r, radius2=.01, depth=.26)["verts"]
        for k, v in enumerate(g):
            if v.co.z < 0 and v.co.length > .14: v.co *= .82 if k % 2 else 1.08
        q = .8 + i * .07; m._tag(g, (q, q, q), LEAF, Matrix.Translation((0, 0, z + .1)) @ Matrix.Rotation(i * .7, 4, "Z"))
    return m.finish()

@model
def acacia():
    m = Model("acacia"); m.cyl((0, 0, .28), .035, .022, .58, BARK, -WOOD, 6, (0, .08, 0))
    for a in (0, 2.1, 4.2):
        m.cyl((math.cos(a) * .13, math.sin(a) * .13, .64), .02, .01, .34, BARK, -WOOD, 5, (0, .95, a)); m.ball((math.cos(a) * .24, math.sin(a) * .24, .78), (.27, .25, .085), (.95, .95, .95), LEAF, 2, .5, a)
    m.ball((0, 0, .84), (.3, .3, .1), W, LEAF, 2, .5, 7)
    return m.finish()

@model
def shrub():
    m = Model("shrub")
    for x, y, z, s in ((0, 0, .3, .34), (.26, .1, .22, .24), (-.22, .16, .2, .25), (.02, -.24, .2, .24)): m.ball((x, y, z), (s, s, s), (.9 + z * .3,) * 3, LEAF, 1, .5, x * 7)
    return m.finish()

@model
def flower():  # stems stay green, the petals take the scent's colour
    m = Model("flower")
    for i in range(7):
        a, r = i * 2.4, .1 + .055 * i; x, y, h = math.cos(a) * r, math.sin(a) * r, .55 + (i * 37 % 10) * .045
        m.box((x * .8, y * .8, h / 2), (.022, .022, h), (.25, .45, .22), -LEAF, (0, .12 * math.cos(a), 0))
        m.box((x * .7, y * .7, h * .4), (.17, .05, .012), (.28, .5, .24), -LEAF, (0, -.5, a))
        m.lathe([(.02, 0), (.085, .07), (.11, .16), (.06, .15), (.001, .08)], W, 0, 6, (x, y, h - .02))
    return m.finish()

@model
def grass():
    m = Model("grass")
    for i in range(11):
        a, r = i * 2.4, .05 + .022 * i; x, y = math.cos(a) * r, math.sin(a) * r; h, t = .5 + (i * 53 % 10) * .05, a + 1.2
        d, o = Vector((math.cos(t) * .035, math.sin(t) * .035, 0)), Vector((math.cos(a) * .2, math.sin(a) * .2, 0))
        v = [m.bm.verts.new(p) for p in (Vector((x, y, 0)) - d, Vector((x, y, 0)) + d, Vector((x, y, h)) + o)]
        f = m.bm.faces.new(v); f[m.col], f[m.mat] = Vector((.95, .95, .95)), 0
    return m.finish(False)

@model
def rock():
    m = Model("rock"); m.ball((0, 0, .26), (.5, .42, .36), W, PLASTER, 2, .55, 3); m.ball((.42, .2, .1), (.2, .18, .16), (.9,) * 3, PLASTER, 1, .5, 5)
    return m.finish()

@model
def car():  # 4.2 long, drives towards +x
    m = Model("car"); m.box((0, 0, .62), (4.1, 1.72, .52), W, 0, bevel=.13); m.box((-.15, 0, 1.12), (2.3, 1.5, .56), GLASS, -10, bevel=.12, taper=.8); m.box((-.15, 0, 1.4), (1.75, 1.2, .07), W, 0)
    for x in (-1.3, 1.3):
        for y in (-.82, .82): m.cyl((x, y, .36), .36, .36, .24, DARK, -10, 12, (math.pi / 2, 0, 0)); m.cyl((x, y * 1.16, .36), .17, .17, .04, STEEL, -10, 8, (math.pi / 2, 0, 0))
    for y in (-.58, .58): m.box((2.03, y, .68), (.08, .34, .16), LIT, -10); m.box((-2.03, y, .7), (.08, .3, .14), RED, -10)
    m.box((2.05, 0, .47), (.08, 1.0, .12), DARK, -10); m.cyl((-.9, 0, 1.55), .09, .12, .3, STEEL, -10, 8)
    return m.finish()

@model
def lamp():
    m = Model("lamp"); m.cyl((0, 0, .2), .16, .11, .4, DARK, -10, 8); m.cyl((0, 0, 2.6), .06, .045, 4.8, DARK, -10, 7); m.box((.45, 0, 5.02), (1.0, .06, .06), DARK, -10); m.ball((.86, 0, 4.82), (.2, .2, .17), LIT, -11, 1); m.lathe([(.26, 0), (.2, .13), (.05, .2)], DARK, -10, 8, (.86, 0, 4.86))
    return m.finish()

@model
def bench():
    m = Model("bench")
    for i in range(3): m.box((0, -.18 + i * .17, .46), (1.7, .13, .05), (.62, .42, .26), -WOOD)
    for i in range(2): m.box((0, .3, .66 + i * .17), (1.7, .05, .13), (.62, .42, .26), -WOOD, (-.15, 0, 0))
    for x in (-.7, .7): m.box((x, 0, .22), (.07, .5, .44), DARK, -10); m.box((x, .3, .6), (.07, .06, .6), DARK, -10, (-.15, 0, 0))
    return m.finish()

@model
def tent():  # a fair stall; the cloth takes a colour
    m = Model("tent")
    for x in (-1.3, 1.3):
        for y in (-.9, .9): m.cyl((x, y, 1.15), .045, .045, 2.3, (.6, .42, .28), -WOOD, 6)
    m.box((0, .35, .48), (2.5, .8, .9), (.62, .44, .3), -WOOD); m.box((0, .35, .96), (2.7, .95, .07), (.75, .56, .38), -WOOD)
    for i in range(6):
        c = W if i % 2 else CREAM; mt = CLOTH if i % 2 else -CLOTH; x = -1.25 + i * .5
        m.box((x, -.55, 2.5), (.5, 1.25, .03), c, mt, (.42, 0, 0)); m.box((x, .55, 2.5), (.5, 1.25, .03), c, mt, (-.42, 0, 0)); m.box((x, 1.1, 2.15), (.46, .03, .24), c, mt); m.box((x, -1.1, 2.15), (.46, .03, .24), c, mt)
    for i in range(8):
        x = -1.05 + i * .3; c = ((.86, .3, .46), (.4, .62, .5), (.92, .7, .3), (.45, .5, .75))[i % 4]; m.lathe([(.001, 0), (.09, .02), (.1, .16), (.035, .22), (.05, .28), (.001, .29)], c, -10, 7, (x, .3 + (i % 2) * .22, 1))
    return m.finish()

@model
def lantern():
    m = Model("lantern"); m.lathe([(.05, 0), (.17, .08), (.21, .2), (.17, .33), (.05, .4)], W, 11, 9); m.cyl((0, 0, .43), .06, .06, .06, DARK, -10, 6); m.box((0, 0, -.1), (.02, .02, .2), RED, -10)
    return m.finish(False)

@model
def turbine():
    m = Model("turbine"); m.cyl((0, 0, 17), .75, .36, 34, CREAM, -10, 10); m.box((0, -.2, 34.2), (1.0, 2.6, 1.0), CREAM, -10, bevel=.2)
    return m.finish()

@model
def blades():  # spins about the axis that points at the viewer
    m = Model("blades"); m.ball((0, 0, 0), (.6, .6, .6), CREAM, -10, 1)
    for i in range(3):
        a = i * math.tau / 3; d = Vector((math.sin(a), 0, math.cos(a))); m.box(d * 7.2, (.72, .1, 13.4), CREAM, -10, (0, a, 0), taper=.3)
    return m.finish(False)

@model
def censer():  # the bronze burner in every square
    m = Model("censer"); BR = (.68, .44, .22)
    m.lathe([(3.4, 0), (3.4, .4), (2.6, .4), (2.6, .8), (1.7, .8), (1.7, 1.2), (.001, 1.2)], (.68, .64, .6), -PLASTER, 16); m.lathe([(.7, 1.2), (.35, 1.6), (.28, 2.9), (.7, 3.3), (1.5, 3.7), (1.75, 4.5), (1.6, 4.55), (1.3, 3.9), (.001, 3.8)], BR, -10, 16)
    for i in range(6): a = i * math.tau / 6; m.ball((math.cos(a) * 1.66, math.sin(a) * 1.66, 4.3), (.2, .2, .26), (.85, .6, .3), -10, 1)
    return m.finish()

@model
def kiosk():  # a telephone that carries smells: you put your face in the horn
    m = Model("kiosk"); m.box((0, 0, .08), (1.1, 1.1, .16), DARK, -10)
    for x in (-.48, .48):
        for y in (-.48, .48): m.box((x, y, 1.2), (.08, .08, 2.2), W, 0)
    m.box((0, .47, 1.2), (.9, .04, 2.1), GLASS, -10); m.box((-.47, 0, 1.2), (.04, .9, 2.1), GLASS, -10); m.box((0, 0, 2.4), (1.16, 1.16, .24), W, 0, bevel=.05); m.box((0, -.56, 2.42), (.8, .03, .13), LIT, -11); m.box((.1, .34, 1.3), (.36, .18, .5), DARK, -10)
    m.cyl((.1, .13, 1.38), .06, .16, .28, (.8, .56, .28), -10, 9, (math.pi / 2, 0, 0))
    return m.finish()

@model
def boat():
    m = Model("boat"); L = [(-2.6, .25, .75), (-1.6, .85, .52), (0, 1.0, .45), (1.6, .75, .55), (2.8, .06, .95)]; R = []
    for x, w, z in L: R.append([m.bm.verts.new(p) for p in ((x, -w, z), (x * .9, -w * .5, 0), (x * .9, w * .5, 0), (x, w, z), (x * .95, w * .7, z - .14), (x * .95, -w * .7, z - .14))])
    for a, b in zip(R, R[1:]):
        for i in range(6): f = m.bm.faces.new((a[i], a[(i + 1) % 6], b[(i + 1) % 6], b[i])); f[m.col], f[m.mat] = Vector(W), WOOD
    for r in (R[0], R[-1]): f = m.bm.faces.new(r if r is R[0] else r[::-1]); f[m.col], f[m.mat] = Vector(W), WOOD
    m.cyl((0, 0, 1.9), .06, .04, 3.6, BARK, -WOOD, 6); f = m.bm.faces.new([m.bm.verts.new(p) for p in ((.1, 0, .9), (2.1, .25, 1.1), (.1, 0, 3.5))]); f[m.col], f[m.mat] = Vector(CREAM), -CLOTH; f = m.bm.faces.new([m.bm.verts.new(p) for p in ((.1, .01, 3.5), (2.1, .26, 1.1), (.1, .01, .9))]); f[m.col], f[m.mat] = Vector(CREAM), -CLOTH
    return m.finish(False)

@model
def window():  # unit 1 wide, 1.3 high, set flat against a wall facing +y in the page's z
    m = Model("window"); m.box((0, -.02, .65), (.86, .05, 1.16), W, 0)
    for x in (-.46, .46): m.box((x, -.05, .65), (.09, .12, 1.3), CREAM, -WOOD)
    for z in (.03, 1.27): m.box((0, -.05, z), (1.0, .12, .09), CREAM, -WOOD)
    m.box((0, -.06, .65), (.04, .06, 1.2), CREAM, -WOOD); m.box((0, -.05, .8), (.86, .06, .04), CREAM, -WOOD); m.box((0, -.12, -.03), (1.16, .26, .07), (.7, .66, .62), -PLASTER)
    return m.finish(False)

@model
def door():
    m = Model("door"); m.box((0, -.03, 1.05), (.96, .07, 2.1), W, WOOD)
    for x in (-.53, .53): m.box((x, -.05, 1.1), (.12, .14, 2.2), CREAM, -PLASTER)
    m.box((0, -.05, 2.2), (1.2, .16, .14), CREAM, -PLASTER); m.box((0, -.25, .06), (1.4, .6, .12), (.62, .6, .58), -PLASTER); m.ball((.34, -.1, 1.05), (.05, .05, .05), (.85, .62, .3), -10, 1)
    for z in (.6, 1.5): m.box((0, -.07, z), (.62, .03, .62), (.86, .86, .86), WOOD)
    return m.finish()

@model
def awning():
    m = Model("awning")
    for i in range(6): m.box((-1.25 + i * .5, -.55, 0), (.5, 1.3, .03), W if i % 2 else CREAM, CLOTH if i % 2 else -CLOTH, (.38, 0, 0)); m.box((-1.25 + i * .5, -1.13, -.36), (.48, .03, .26), W if i % 2 else CREAM, CLOTH if i % 2 else -CLOTH)
    return m.finish(False)

@model
def rooftop():  # a tank, a dish and an aerial
    m = Model("rooftop"); m.cyl((-.9, .3, .85), .6, .6, 1.1, (.62, .46, .34), -WOOD, 10); m.cyl((-.9, .3, 1.55), .66, .05, .35, (.5, .3, .26), -TILE, 10)
    for a in (.8, 2.4, 3.9, 5.5): m.box((-.9 + math.cos(a) * .42, .3 + math.sin(a) * .42, .15), (.07, .07, .34), DARK, -10)
    m.cyl((.7, -.2, .5), .04, .04, 1, STEEL, -10, 6); m.lathe([(.001, 0), (.3, .06), (.52, .2), (.55, .26), (.3, .12), (.001, .06)], CREAM, -10, 10, (.7, -.2, .95)); m.cyl((.2, .8, 1.2), .025, .02, 2.4, STEEL, -10, 5)
    for z in (1.6, 1.9, 2.2): m.box((.2, .8, z), (.7 - z * .12, .025, .025), STEEL, -10)
    return m.finish()

@model
def panel():
    m = Model("panel"); m.box((0, 0, .45), (1.9, 1.1, .06), (.12, .18, .34), -10, (.45, 0, 0)); m.box((0, .35, .3), (.06, .06, .6), STEEL, -10)
    for i in range(4): m.box((-.7 + i * .47, -.01, .49), (.02, 1.08, .02), STEEL, -10, (.45, 0, 0))
    return m.finish(False)

@model
def pot():
    m = Model("pot"); m.lathe([(.001, 0), (.26, 0), (.36, .3), (.34, .5), (.4, .52), (.4, .6), (.3, .58), (.001, .52)], (.76, .44, .32), -PLASTER, 10); m.ball((0, 0, .82), (.36, .36, .34), W, LEAF, 1, .5, 2)
    return m.finish()

@model
def bin():
    m = Model("bin"); m.cyl((0, 0, .45), .26, .32, .9, (.2, .36, .32), -10, 10); m.lathe([(.35, .9), (.3, 1.0), (.001, 1.06)], DARK, -10, 10)
    return m.finish()

@model
def bottle():  # the great perfume bottle they build for the fair
    m = Model("bottle"); m.lathe([(.001, 0), (2.0, 0), (2.4, .5), (2.4, 3.6), (1.5, 4.4), (.62, 4.7), (.62, 5.3), (.001, 5.3)], W, 11, 8); m.lathe([(.85, 5.3), (.95, 5.5), (.95, 6.4), (.5, 6.9), (.001, 7)], (.86, .64, .32), -10, 8); m.box((0, -2.24, 2.1), (2.0, .1, 1.5), CREAM, -PLASTER)
    return m.finish()

# people, in parts, one unit tall altogether. The page swings the arms and legs
@model
def head():
    m = Model("head", True); m.ball((0, 0, .12), (.088, .098, .118), W, 0, 2); m.ball((0, -.1, .105), (.017, .024, .026), (.97, .93, .91), 0, 1); m.ball((0, -.082, .062), (.032, .02, .009), (.8, .5, .48), 0, 1)
    for x in (-.089, .089): m.ball((x, .005, .115), (.013, .022, .03), (.96, .92, .9), 0, 1)
    for x in (-.036, .036): m.ball((x, -.088, .135), (.0155, .012, .012), (.95, .95, .95), -10, 1); m.ball((x, -.0985, .134), (.0075, .005, .0085), (.08, .05, .06), -10, 1); m.box((x, -.094, .161), (.034, .012, .007), (.2, .13, .1), -10)
    m.cyl((0, .01, -.01), .04, .043, .09, (.92, .92, .92), 0, 8)
    return m.finish(False)

@model
def hair():
    m = Model("hair", True); m.ball((0, .022, .15), (.1, .102, .104), W, 0, 2, .12, 1); m.ball((0, .07, .1), (.086, .055, .1), (.9,) * 3, 0, 1, .15, 2)
    return m.finish(False)

@model
def bun():
    m = Model("bun", True); m.ball((0, .022, .15), (.099, .1, .102), W, 0, 2, .08, 1); m.ball((0, .09, .24), (.05, .05, .048), (.92,) * 3, 0, 1, .2, 2)
    return m.finish(False)

@model
def cap():
    m = Model("cap", True); m.lathe([(.104, .15), (.106, .19), (.09, .235), (.05, .262), (.001, .27)], W, CLOTH, 12); m.ball((0, -.115, .156), (.07, .06, .009), (.8,) * 3, CLOTH, 1); m.ball((0, .06, .11), (.088, .055, .07), (.16, .11, .09), -10, 1)
    return m.finish(False)

@model
def jacket():
    m = Model("jacket", True); m.lathe([(.1, 0), (.125, .015), (.118, .12), (.135, .24), (.142, .31), (.11, .355), (.052, .375), (.045, .36)], W, CLOTH, 14, squash=.66); m.box((0, -.0885, .17), (.007, .012, .28), (.85, .85, .85), -10)
    return m.finish(False)

@model
def coat():
    m = Model("coat", True); m.lathe([(.19, -.3), (.18, -.29), (.15, -.12), (.118, .06), (.115, .13), (.134, .24), (.142, .31), (.11, .355), (.052, .375), (.045, .36)], W, CLOTH, 14, squash=.72)
    return m.finish(False)

@model
def arm():  # hangs from the shoulder at the origin
    m = Model("arm", True); m.cyl((0, 0, -.13), .032, .044, .28, W, CLOTH, 8); m.ball((0, 0, 0), (.046, .046, .046), W, CLOTH, 1)
    return m.finish(False)

@model
def hand():
    m = Model("hand", True); m.ball((0, 0, 0), (.026, .034, .046), W, 0, 1); m.ball((0, -.028, .01), (.011, .013, .024), W, 0, 1)
    return m.finish(False)

@model
def leg():  # hangs from the hip
    m = Model("leg", True); m.cyl((0, 0, -.22), .046, .066, .45, W, CLOTH, 8); m.ball((0, -.03, -.455), (.044, .085, .035), (.16, .13, .14), -10, 1)
    return m.finish(False)


# ---------- textures
def torus(nt, turns):
    """Coordinates that come back to where they started, so every texture tiles."""
    L, add = nt.links, nt.nodes.new
    uv, sep = add("ShaderNodeTexCoord"), add("ShaderNodeSeparateXYZ"); L.new(uv.outputs["UV"], sep.inputs[0])
    def f(axis, op):
        a = add("ShaderNodeMath"); a.operation = "MULTIPLY"; a.inputs[1].default_value = math.tau; L.new(sep.outputs[axis], a.inputs[0])
        b = add("ShaderNodeMath"); b.operation = op; L.new(a.outputs[0], b.inputs[0])
        c = add("ShaderNodeMath"); c.operation = "MULTIPLY"; c.inputs[1].default_value = turns / math.tau; L.new(b.outputs[0], c.inputs[0]); return c.outputs[0]
    v = add("ShaderNodeCombineXYZ"); L.new(f("X", "COSINE"), v.inputs[0]); L.new(f("X", "SINE"), v.inputs[1]); L.new(f("Y", "COSINE"), v.inputs[2]); return uv.outputs["UV"], v.outputs[0], f("Y", "SINE")

def surface(name, build, size=256):
    for o in list(scene.collection.objects): bpy.data.objects.remove(o)
    bpy.ops.mesh.primitive_plane_add(size=1); ob = bpy.context.object
    mt = bpy.data.materials.new(name); mt.use_nodes = True; nt = mt.node_tree; ob.data.materials.append(mt)
    bs = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"); bs.inputs["Roughness"].default_value = 1
    col, height, power = build(nt); nt.links.new(col, bs.inputs["Base Color"])
    b = nt.nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value = 1; b.inputs["Distance"].default_value = power; nt.links.new(height, b.inputs["Height"]); nt.links.new(b.outputs[0], bs.inputs["Normal"])
    s = bpy.data.objects.new("s", bpy.data.lights.new("s", "SUN")); s.data.energy = 3; s.data.angle = .3; s.rotation_euler = (.6, -.5, 0); scene.collection.objects.link(s)
    c = bpy.data.objects.new("c", bpy.data.cameras.new("c")); c.data.type = "ORTHO"; c.data.ortho_scale = 1; c.location = (0, 0, 2); scene.collection.objects.link(c); scene.camera = c
    scene.render.resolution_x = scene.render.resolution_y = size; scene.render.resolution_percentage = 100; scene.cycles.samples = 48
    f = os.path.join(tempfile.gettempdir(), f"mivang-{name}.png"); scene.render.filepath = f; bpy.ops.render.render(write_still=True)
    from PIL import Image
    a = np.asarray(Image.open(f).convert("RGB")).astype("f"); a = a / a.mean((0, 1)) * 128  # average grey, so it never changes a colour, only its detail
    return Image.fromarray(np.clip(a, 0, 255).astype("u1"))

def noise4(nt, turns, detail=6, rough=.6, warp=0):
    _, v, w = torus(nt, turns); n = nt.nodes.new("ShaderNodeTexNoise"); n.noise_dimensions = "4D"; nt.links.new(v, n.inputs["Vector"]); nt.links.new(w, n.inputs["W"])
    n.inputs["Scale"].default_value = 1; n.inputs["Detail"].default_value = detail; n.inputs["Roughness"].default_value = rough; n.inputs["Distortion"].default_value = warp; return n.outputs[0]
def cells4(nt, turns, kind="F1"):
    _, v, w = torus(nt, turns); n = nt.nodes.new("ShaderNodeTexVoronoi"); n.voronoi_dimensions = "4D"; n.feature = kind; nt.links.new(v, n.inputs["Vector"]); nt.links.new(w, n.inputs["W"]); n.inputs["Scale"].default_value = 1; return n
def ramp(nt, fac, stops):
    r = nt.nodes.new("ShaderNodeValToRGB"); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for q, (p, c) in zip(e, stops): q.position = p; q.color = (*c, 1) if len(c) == 3 else c
    nt.links.new(fac, r.inputs[0]); return r.outputs[0]
def math2(nt, op, a, b):
    m = nt.nodes.new("ShaderNodeMath"); m.operation = op
    for i, q in enumerate((a, b)):
        if isinstance(q, (int, float)): m.inputs[i].default_value = q
        else: nt.links.new(q, m.inputs[i])
    return m.outputs[0]
def bricks(nt, sx, w, h, mortar, off, cols, smooth=.1):
    uv = nt.nodes.new("ShaderNodeTexCoord").outputs["UV"]; b = nt.nodes.new("ShaderNodeTexBrick"); nt.links.new(uv, b.inputs["Vector"]); b.offset = off
    for k, v in (("Scale", sx), ("Brick Width", w), ("Row Height", h), ("Mortar Size", mortar), ("Mortar Smooth", smooth)): b.inputs[k].default_value = v
    for k, c in zip(("Color1", "Color2", "Mortar"), cols): b.inputs[k].default_value = (*c, 1)
    return b
g = lambda v: (v, v, v)

def t_grass(nt): n = noise4(nt, 34, 8, .75, 1.2); return ramp(nt, n, [(.25, (.32, .4, .26)), (.5, (.5, .52, .42)), (.75, (.72, .7, .5))]), n, .05
def t_earth(nt): n = noise4(nt, 14, 9, .68); c = cells4(nt, 26).outputs["Distance"]; h = math2(nt, "SUBTRACT", n, math2(nt, "MULTIPLY", c, .35)); return ramp(nt, n, [(.3, g(.38)), (.7, g(.66))]), h, .045
def t_brick(nt): b = bricks(nt, 8, 1, .5, .035, .5, (g(.42), g(.6), g(.78))); n = noise4(nt, 40, 5); return ramp(nt, math2(nt, "ADD", math2(nt, "MULTIPLY", n, .5), math2(nt, "MULTIPLY", b.outputs["Color"], .55)), [(.2, g(.2)), (.9, g(.9))]), math2(nt, "SUBTRACT", math2(nt, "MULTIPLY", n, .25), b.outputs["Fac"]), .012
def t_plaster(nt): n = noise4(nt, 7, 10, .7); m = noise4(nt, 60, 3); return ramp(nt, n, [(.3, g(.44)), (.7, g(.62))]), math2(nt, "ADD", n, math2(nt, "MULTIPLY", m, .3)), .02
def t_wood(nt):
    b = bricks(nt, 1, 1, .2, .008, .5, (g(.45), g(.6), g(.12))); _, v, w = torus(nt, 5); mp = nt.nodes.new("ShaderNodeVectorMath"); mp.operation = "MULTIPLY"; mp.inputs[1].default_value = (1, 1, 14); nt.links.new(v, mp.inputs[0])
    n = nt.nodes.new("ShaderNodeTexNoise"); n.noise_dimensions = "4D"; nt.links.new(mp.outputs[0], n.inputs["Vector"]); nt.links.new(math2(nt, "MULTIPLY", w, 14), n.inputs["W"]); n.inputs["Scale"].default_value = 1; n.inputs["Detail"].default_value = 5; n = n.outputs[0]
    return ramp(nt, math2(nt, "ADD", math2(nt, "MULTIPLY", n, .7), math2(nt, "MULTIPLY", b.outputs["Color"], .5)), [(.25, g(.2)), (.85, g(.85))]), math2(nt, "SUBTRACT", math2(nt, "MULTIPLY", n, .4), b.outputs["Fac"]), .012
def t_tile(nt):
    b = bricks(nt, 4, .5, .5, .02, .5, (g(.42), g(.62), g(.14)), 1); s = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(nt.nodes.new("ShaderNodeTexCoord").outputs["UV"], s.inputs[0]); r = math2(nt, "FRACT", math2(nt, "MULTIPLY", s.outputs[1], 8), 0)
    return ramp(nt, math2(nt, "ADD", math2(nt, "MULTIPLY", r, -.25), b.outputs["Color"]), [(0, g(.14)), (.7, g(.8))]), math2(nt, "SUBTRACT", math2(nt, "MULTIPLY", r, -.6), b.outputs["Fac"]), .03
def t_road(nt): n = noise4(nt, 70, 4, .8); m = noise4(nt, 5, 5); e = cells4(nt, 3, "DISTANCE_TO_EDGE").outputs["Distance"]; k = math2(nt, "LESS_THAN", e, .012); return ramp(nt, math2(nt, "SUBTRACT", math2(nt, "ADD", math2(nt, "MULTIPLY", n, .7), math2(nt, "MULTIPLY", m, .4)), math2(nt, "MULTIPLY", k, .25)), [(.3, g(.3)), (.75, g(.7))]), n, .02
def t_cloth(nt):
    s = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(nt.nodes.new("ShaderNodeTexCoord").outputs["UV"], s.inputs[0]); x, y = (math2(nt, "SINE", math2(nt, "MULTIPLY", s.outputs[i], math.tau * 32), 0) for i in (0, 1)); h = math2(nt, "MULTIPLY", x, y); n = noise4(nt, 6, 4)
    return ramp(nt, math2(nt, "ADD", math2(nt, "MULTIPLY", h, .18), n), [(.2, g(.36)), (.8, g(.68))]), h, .006
def t_leaf(nt): c = cells4(nt, 22); n = noise4(nt, 9, 4); return ramp(nt, math2(nt, "ADD", math2(nt, "MULTIPLY", c.outputs["Distance"], -.55), math2(nt, "ADD", n, .2)), [(.12, (.2, .24, .16)), (.5, (.5, .54, .4)), (.8, (.86, .84, .62))]), math2(nt, "MULTIPLY", c.outputs["Distance"], -1), .06

if __name__ == "__main__":
    only = sys.argv[1:]
    if not only or "models" in only:
        out = {k: f() for k, f in MODELS.items()}
        with open(os.path.join(OUT, "models.json"), "w") as f: json.dump(out, f, separators=(",", ":"))
        print("models.json", os.path.getsize(os.path.join(OUT, "models.json")) >> 10, "KB")
    if not only or "surfaces" in only:
        from PIL import Image
        T = [t_grass, t_earth, t_brick, t_plaster, t_wood, t_tile, t_road, t_cloth, t_leaf]; sheet = Image.new("RGB", (256, 256 * len(T)))
        for i, t in enumerate(T): sheet.paste(surface(t.__name__, t), (0, 256 * i)); print(t.__name__, flush=True)
        sheet.save(os.path.join(OUT, "surfaces.webp"), quality=82, method=6); print("surfaces.webp", os.path.getsize(os.path.join(OUT, "surfaces.webp")) >> 10, "KB")
