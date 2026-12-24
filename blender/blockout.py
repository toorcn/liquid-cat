"""Liquid Cat blockout. 1 unit = 10 cm, the cat faces +X.
Run: blender -b --python liquid-cat/blender/blockout.py -- [shot ...]
Every form is a smooth blend of simple shapes, so solid and liquid parts melt together."""
import bpy, sys, os, time, math
import numpy as np
try: import openvdb as vdb
except ImportError: import pyopenvdb as vdb
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'renders')
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

# ---------- shapes ----------
class Form:
    def __init__(self): self.prims, self.heads, self.paws = [], [], []
    def ball(self, c, r, k=.18, M=None):
        r = (r,) * 3 if np.isscalar(r) else r
        self.prims.append(('e', M or Matrix(), np.array(c, 'f'), np.array(r, 'f'), k)); return self
    def limb(self, pts, rad, k=.18, M=None):
        self.prims.append(('c', M or Matrix(), np.array(pts, 'f'), np.array(rad, 'f'), k)); return self
    def drum(self, c, R, half, rnd=.2, k=.3):
        self.prims.append(('d', Matrix(), np.array(c, 'f'), np.array([R, R, half], 'f'), k, rnd)); return self
    def paw(self, c, r=(.29, .19, .14), k=.1):
        self.paws.append((c, max(r)*1.35)); return self.ball(c, r, k)
    def curve(self, pts, rad, k=.12, n=6):
        P = [Vector(p) for p in pts]; P = [2*P[0]-P[1]] + P + [2*P[-1]-P[-2]]
        q, r = [], []
        for i in range(1, len(P) - 2):
            for j in range(n):
                t = j / n; a, b, c, d = P[i-1:i+3]
                q.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
                r.append(rad[i-1]*(1-t)+rad[i]*t)
        q.append(P[-2]); r.append(rad[-1]); return self.limb(q, r, k)
    def head(self, at, yaw=0, pitch=0, s=1.0):
        M = Matrix.Translation(at) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(pitch, 4, 'Y') @ Matrix.Scale(s, 4)
        self.heads.append(M)
        self.ball((0, 0, 0), (.56, .54, .48), M=M).ball((.47, 0, -.17), (.25, .23, .16), .16, M)
        self.ball((.38, 0, -.28), (.19, .17, .12), .1, M)
        for y in (-1, 1):
            self.ball((.16, .30*y, -.14), .27, .2, M)
            E = M @ Matrix.Translation((-.06, .30*y, .30)) @ Matrix.Rotation(-.22*y, 4, 'X') @ Matrix.Rotation(-.12, 4, 'Y') @ Matrix.Diagonal((.42, 1, 1, 1))
            self.limb([(0, 0, -.05), (0, .02*y, .56)], [.27, .02], .09, E)
        return self
    def field(self, P):
        d = np.full(len(P), 9., 'f')
        for p in self.prims:
            M = p[1]; s = min(M.to_scale())
            Q = P if M == Matrix() else P @ np.array(M.inverted().to_3x3(), 'f').T + np.array(M.inverted().translation, 'f')
            if p[0] == 'e':
                q = Q - p[2]; k0 = np.linalg.norm(q/p[3], axis=1); k1 = np.linalg.norm(q/p[3]**2, axis=1)
                e = k0*(k0-1)/np.maximum(k1, 1e-6); k = p[4]
            elif p[0] == 'd':
                q = Q-p[2]; k, w = p[4], p[5]; u = np.stack([np.linalg.norm(q[:, :2], axis=1)-p[3][0]+w, np.abs(q[:, 2])-p[3][2]+w], 1)
                e = np.linalg.norm(np.maximum(u, 0), axis=1)+np.minimum(u.max(1), 0)-w
            else:
                e = np.full(len(Q), 9., 'f'); k = p[4]
                for a, b, ra, rb in zip(p[2], p[2][1:], p[3], p[3][1:]):
                    ba = b-a; q = Q-a; h = np.clip(q@ba/max(float(ba@ba), 1e-9), 0, 1)
                    e = np.minimum(e, np.linalg.norm(q-h[:, None]*ba, axis=1) - (ra*(1-h)+rb*h))
            e = e*s; h = np.maximum(k-np.abs(d-e), 0)/k
            d = np.minimum(d, e) - h*h*k/4
        return d

ORANGE, DARK, CREAM = (np.array(c) for c in ((.80, .27, .045), (.36, .085, .012), (.90, .74, .55)))
def colours(V, heads, paws, solid):
    x, y, z = V.T
    s = np.where(x < -2.15, np.sin(z*7+x*3), np.sin(x*9.5 + 1.2*np.sin(z*2.3) + .7*np.sin(z*5+x*2))) if solid else np.sin(z*7.5 + 1.5*np.sin(x*1.9) + 1.3*np.sin(y*2.6))
    f = np.clip((s-.35)*3, 0, 1)[:, None]*.85
    soft = lambda v: np.clip(v, 0, 1)
    pale = np.zeros((len(V), 1))
    if solid: pale[:, 0] = soft((1.58-z)*5)*soft((x+.55)*4)*soft((1.0-x)*4)
    for c, r in paws: pale[:, 0] = np.maximum(pale[:, 0], soft((r-np.linalg.norm(V-np.array(c), axis=1))*7))
    for M in heads:
        I = np.array(M.inverted()); L = V@I[:3, :3].T+I[:3, 3]
        near = np.clip((.95-np.linalg.norm(L, axis=1))*6, 0, 1)
        m = np.clip((np.sin(L[:, 1]*17+1.57)-.2)*3, 0, 1)*soft((L[:, 2]-.2)*9)*soft((L[:, 0]+.3)*6)*.8
        f[:, 0] = f[:, 0]*(1-near)+m*near
        muz = np.clip((.36-np.linalg.norm((L-np.array([.52, 0, -.24]))*[1, .95, 1.1], axis=1))*9, 0, 1)
        pale[:, 0] = np.maximum(pale[:, 0]*(1-near), muz)
    c = ORANGE*(1-f)+DARK*f
    return c*(1-pale)+CREAM*pale

# ---------- materials ----------
def mat(name, col=(.5, .5, .5), rough=.5, metal=0, trans=0, coat=0, attr=False, alpha=1):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree
    b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); I = b.inputs
    I['Base Color'].default_value = (*col, 1); I['Roughness'].default_value = rough
    I['Metallic'].default_value = metal; I['Coat Weight'].default_value = coat; I['Coat Roughness'].default_value = .08
    I['Alpha'].default_value = alpha
    if alpha < 1: m.surface_render_method = 'BLENDED'
    if attr:
        a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; t.links.new(a.outputs[0], I['Base Color'])
    return m

def build(name, form, loc, solid=False, vox=.045):
    lo, hi = np.full(3, 1e9), np.full(3, -1e9)
    for p in form.prims:
        pts = list(zip(p[2], p[3])) if p[0] == 'c' else [(p[2], float(np.linalg.norm(p[3])) if p[0] == 'd' else max(p[3]))]
        for c, r in pts:
            w = np.array(p[1] @ Vector(c.tolist())); r = float(r)*max(p[1].to_scale())+.25
            lo, hi = np.minimum(lo, w-r), np.maximum(hi, w+r)
    n = np.ceil((hi-lo)/vox).astype(int); ax = [lo[i]+vox*np.arange(n[i]) for i in range(3)]
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3).astype('f')
    g = vdb.FloatGrid(9.); g.copyFromArray(form.field(G).reshape(n).astype('f'))
    V, T, Q = g.convertToPolygons(0.); V = V*vox+lo
    me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], T.tolist()+Q.tolist())
    c = np.c_[colours(V, form.heads, form.paws, solid), np.ones(len(V))].astype('f')
    me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', c.ravel())
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); ob.location = loc
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.shade_smooth(); ob.select_set(False)
    me.materials.append(FUR if solid else GOO)
    for M in form.heads: face(name, Matrix.Translation(loc)@M)
    print('BUILT', name, len(V), 'verts', 'size', np.round(V.max(0)-V.min(0), 2))
    return ob

def blob(name, M, c, r, m, rot=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16); o = bpy.context.object; o.name = name
    o.matrix_world = M@Matrix.Translation(c)@Matrix.Rotation(rot, 4, 'Z')@Matrix.Diagonal((*r, 1)); bpy.ops.object.shade_smooth(); o.data.materials.append(m)
def face(name, M):
    for y in (-1, 1):
        blob(name+'_eye', M, (.375, .235*y, .07), (.15, .15, .135), EYE, .3*y)
        blob(name+'_pupil', M, (.464, .262*y, .072), (.062, .042, .098), BLACK, .3*y)
    blob(name+'_nose', M, (.705, 0, -.10), (.045, .065, .04), NOSE)

def box(c, s, m, name='box'):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c); o = bpy.context.object; o.scale = s; o.name = name; o.data.materials.append(m); return o

# ---------- scene ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
FUR = mat('fur_placeholder', rough=.75, attr=True); GOO = mat('liquid_cat', rough=.22, coat=.7, attr=True)
EYE = mat('eye', (.55, .60, .06), .08, coat=1); BLACK = mat('pupil', (.005,)*3, .05); NOSE = mat('nose', (.75, .22, .2), .35)
FLOOR = mat('floor', (.23, .24, .26), .55); WALL = mat('wall', (.33, .35, .38), .8)
STEEL = mat('steel', (.55, .57, .6), .3, 1); GLASS = mat('glass', (.75, .9, .95), .03, alpha=.07, coat=1); HOLE = mat('hole', (.01,)*3, 1)

# 1. solid
f = Form()
f.ball((1.15, 0, 1.98), (.98, .56, .70)).ball((0, 0, 2.0), (1.25, .52, .56), .3).ball((-1.2, 0, 2.05), (.85, .54, .64), .3)
f.limb([(1.75, 0, 2.3), (2.4, 0, 2.95)], [.50, .40], .3).head((2.72, 0, 3.12), pitch=.08)
for y in (-1, 1):
    f.limb([(1.5, .33*y, 1.95), (1.32, .38*y, 1.25), (1.5, .34*y, .35), (1.55, .34*y, .2)], [.38, .22, .145, .15], .15)
    f.paw((1.68, .34*y, .14))
    f.limb([(-1.3, .32*y, 1.85), (-1.0, .42*y, 1.2), (-1.8, .38*y, .72), (-1.62, .38*y, .2)], [.50, .29, .155, .145], .15)
    f.paw((-1.45, .38*y, .14), (.31, .19, .14))
f.curve([(-1.85, 0, 2.3), (-2.6, 0, 2.45), (-3.15, 0, 3.1), (-3.2, 0, 3.9), (-2.75, 0, 4.35), (-2.4, 0, 4.1)], [.24, .19, .17, .17, .16, .11])
build('cat_solid', f, (0, 0, 0), True)

# 2. poured into a jar
X = 10; f = Form(); R = 1.3
f.drum((0, 0, 1.1), 1.225, 1.06)
f.limb([(.1, 0, 2.1), (.35, 0, 2.75)], [.75, .45], .4).head((.55, 0, 3.12), pitch=.12)
f.curve([(.7, -.55, 2.2), (1.15, -.6, 2.72), (1.5, -.6, 2.5), (1.55, -.6, 1.75)], [.26, .2, .17, .16]).paw((1.6, -.6, 1.58), (.17, .2, .25))
f.curve([(-.7, .2, 2.1), (-1.2, .3, 2.75), (-1.6, .35, 2.3), (-1.62, .35, 1.0), (-1.75, .35, .15)], [.26, .2, .17, .14, .16])
f.ball((-1.95, .35, 0), (.65, .5, .09), .25)
build('cat_jar', f, (X, 0, 0))
bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=R, depth=2.5, end_fill_type='NOTHING', location=(X, 0, 1.27)); j = bpy.context.object; j.name = 'jar'
bpy.ops.object.shade_smooth(); j.modifiers.new('t', 'SOLIDIFY').thickness = .07; j.data.materials.append(GLASS)
bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=.06, major_segments=96, location=(X, 0, 2.52)); bpy.context.object.data.materials.append(GLASS); bpy.ops.object.shade_smooth()

# 3. pouring out of a vent and re-forming
X = 21; box((X-1.6, 0, 4), (.3, 9, 8), WALL, 'wall'); box((X-1.44, 0, 5.3), (.06, 2.7, 1.5), HOLE, 'vent_hole')
for s in (-1, 1): box((X-1.38, 1.4*s, 5.3), (.14, .14, 1.75), STEEL, 'frame'); box((X-1.38, 0, 5.3+.82*s), (.14, 2.9, .14), STEEL, 'frame')
for i in range(5): o = box((X-1.36, 0, 4.75+i*.275), (.16, 2.7, .035), STEEL, 'slat'); o.rotation_euler.y = .5
f = Form()
for i in range(4):
    z = 4.89+i*.275
    for y in (-.75, -.25, .3, .8):
        f.curve([(-1.6, y, z), (-1.2+i*.07, y, z-.05), (-.98+i*.12, y*.72, z-.8), (-.78, y*.25, 3.35)], [.075, .075, .085, .16], .05, 4)
f.curve([(-.78, 0, 3.55), (-.72, .03, 2.8), (-.70, -.03, 1.6), (-.55, 0, .7), (-.1, 0, .35)], [.24, .25, .25, .42, .6], .3)
f.ball((.2, 0, 0), (2.0, 1.55, .13), .4).ball((1.5, .9, 0), (.75, .5, .09), .3).ball((-.3, -1.4, 0), (.7, .55, .09), .3)
f.ball((.75, 0, .75), (.7, .55, .85), .5).limb([(.95, 0, 1.4), (1.25, 0, 1.95)], [.5, .4], .3).head((1.5, 0, 2.22), pitch=.05)
for y in (-1, 1): f.limb([(1.05, .32*y, 1.1), (1.35, .38*y, .5), (1.5, .38*y, .22)], [.32, .18, .16], .2).paw((1.68, .38*y, .17))
build('cat_vent', f, (X, 0, 0))

# 4. puddle, watching you
X = 31; f = Form()
f.ball((0, 0, 0), (1.9, 1.5, .15), .3).ball((1.1, .9, 0), (.9, .6, .1), .4).ball((-1.2, -.8, 0), (1.0, .7, .1), .4).ball((-1.0, 1.1, 0), (.6, .45, .09), .3)
f.ball((.55, 0, .1), (.95, .85, .3), .4).head((.75, 0, .32), pitch=-.12)
f.curve([(-1.2, .1, .05), (-1.5, .1, .7), (-1.35, .1, 1.35), (-.95, .1, 1.5)], [.26, .17, .15, .1])
build('cat_puddle', f, (X, 0, 0))

box((15, 0, -.05), (120, 120, .1), FLOOR, 'floor')
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.42, .5, .62, 1); bg.inputs[1].default_value = .35
def light(loc, at, e, size, col):
    l = bpy.data.lights.new('key', 'AREA'); l.energy = e; l.size = size; l.color = col
    o = bpy.data.objects.new('key', l); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(at)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
for X in (0, 10, 21, 31):
    light((X+4, -5, 7), (X, 0, 1.5), 900, 3, (1, .93, .84)); light((X-1, 6, 5), (X, 0, 2), 500, 2, (.6, .78, 1))

SHOTS = {'solid_side': ((.0, -13, 2.5), (-.1, 0, 2.1), 55), 'solid_threequarter': ((9.6, -8.6, 3.9), (0, 0, 2.1), 55), 'solid_front': ((15, -.01, 2.9), (0, 0, 2.1), 62),
         'liquid_jar': ((18.4, -6.9, 4.3), (9.9, 0, 1.95), 55), 'liquid_vent': ((33.2, -8.0, 4.4), (20.9, 0, 2.75), 44), 'liquid_puddle': ((37.6, -4.2, 3.0), (31, 0, .55), 55)}
S.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items else 'BLENDER_EEVEE_NEXT'
S.eevee.taa_render_samples = 32; S.view_settings.view_transform = 'AgX'
S.render.resolution_x, S.render.resolution_y = 1280, 800
for n, (loc, at, lens) in SHOTS.items():
    c = bpy.data.cameras.new(n); c.lens = lens; o = bpy.data.objects.new(n, c); S.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(at)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
S.camera = bpy.data.objects['solid_threequarter']
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, '..', 'liquid-cat-blockout.blend'), compress=True)
print('SAVED blend', flush=True)
for n in SHOTS:
    if argv and n not in argv: continue
    X = {'solid': 0, 'jar': 10, 'vent': 21, 'puddle': 31}[n.split('_')[0] if n.startswith('solid') else n.split('_')[1]]
    for o in S.objects:
        if o.name != 'floor': o.hide_render = abs(o.matrix_world.translation.x-X) > 4.9
    t = time.time(); S.camera = bpy.data.objects[n]; S.render.filepath = os.path.join(OUT, n+'.png'); bpy.ops.render.render(write_still=True); print('SHOT', n, round(time.time()-t, 1), 's', flush=True)
