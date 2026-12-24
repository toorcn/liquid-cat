"""Poses the furry cat in the museum. blender -b --python blender/hero.py -- shot <name> [w h spp] | live
`live` writes build/live.blend, which an open Blender window (blender/live.py) picks up by itself."""
import bpy, sys, os, math, time
import numpy as np
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..'); BUILD = os.path.join(ROOT, 'build'); argv = sys.argv[sys.argv.index('--')+1:]
import json
C = json.load(open(os.path.join(ROOT, 'web/data/cat.json'))); BN, PA, JT = C['bones'], C['parent'], np.array(C['joints'])
Z = dict(np.load(os.path.join(BUILD, 'cat.npz'))); H = dict(np.load(os.path.join(BUILD, 'cat_dense.npz')))

def solve(pose, root=Matrix()):
    """pose: bone -> (x, y, z) turn in radians about the rest axes. Returns one 4x4 per bone."""
    M = []
    for i, b in enumerate(BN):
        x, y, z = pose.get(b, (0, 0, 0)); R = Matrix.Rotation(z, 4, 'Z')@Matrix.Rotation(y, 4, 'Y')@Matrix.Rotation(x, 4, 'X'); T = Matrix.Translation(JT[i]); m = T@R@T.inverted(); M.append((M[PA[i]] if PA[i] >= 0 else root)@m)
    return np.array(M)
def skin(M, P, idx, w, vec=False):
    A = (M[idx]*w[:, :, None, None]).sum(1); o = np.einsum('nij,nj->ni', A[:, :3, :3], P)
    return o/np.linalg.norm(o, axis=1)[:, None] if vec else o+A[:, :3, 3]

POSES = {
    'stand': dict(tail0=(0, .55, .0), tail1=(0, .42, .06), tail2=(0, .30, .06), tail3=(0, .10, .05), tail4=(0, -.22, 0), tail5=(0, -.42, -.05), tail6=(0, -.45, -.05), chest=(0, .02, -.05), neck=(0, -.06, -.20), head=(-.05, .10, -.26), armL=(0, -.20, 0), foreL=(0, .16, 0), handL=(0, .05, 0), armR=(0, .16, 0), foreR=(0, -.06, 0), handR=(0, -.10, 0), thighL=(0, .14, 0), shinL=(0, -.10, 0), footL=(0, -.04, 0), thighR=(0, -.12, 0), shinR=(0, .10, 0), footR=(0, .02, 0), earL=(0, 0, .12), earR=(0, 0, -.05)),
}
def pmat(name, col=(1, 1, 1), rough=.5, attr=False, coat=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; T = m.node_tree; b = next(x for x in T.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .02
    if attr: a = T.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; T.links.new(a.outputs[0], b.inputs['Base Color'])
    return m
def hair_mat(name, rough=.34, pale=0.):
    """pale: how far the roots sink into shade, which is what makes the tufts stand out."""
    m = bpy.data.materials.new(name); m.use_nodes = True; T = m.node_tree; T.nodes.clear(); L = T.links.new; h = T.nodes.new('ShaderNodeBsdfHairPrincipled'); h.parametrization = 'COLOR'; a = T.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; i = T.nodes.new('ShaderNodeHairInfo'); r = T.nodes.new('ShaderNodeMapRange'); r.inputs['From Max'].default_value = .55; r.inputs['To Min'].default_value = pale; r.inputs['To Max'].default_value = 0
    q = T.nodes.new('ShaderNodeMixRGB'); q.inputs[2].default_value = (.13, .038, .008, 1); L(next(o for o in i.outputs if o.name == 'Intercept'), r.inputs['Value']); L(r.outputs[0], q.inputs[0]); L(a.outputs['Color'], q.inputs[1]); L(q.outputs[0], h.inputs['Color'])
    h.inputs['Roughness'].default_value = rough; h.inputs['Radial Roughness'].default_value = .45; o = T.nodes.new('ShaderNodeOutputMaterial'); L(h.outputs[0], o.inputs[0]); return m
# What the hair shader makes of an even grey, measured with build/haircal.py: it lifts the darks and flattens the lights, which bends orange towards
# yellow. dye() turns a colour into the one to feed it, so that the coat comes out in the colours of cat.py.
CARD = (.0, .01, .025, .05, .09, .15, .23, .33, .45, .58, .72, .88), (.0149, .0299, .0496, .0786, .1217, .1782, .2453, .3116, .3767, .4193, .4538, .4714)
dye = lambda c, k=.68: np.interp(np.clip(c, 0, 1)*k, CARD[1], CARD[0])
def skin_mat():
    m = pmat('skin', rough=.50, attr=True); T = m.node_tree; b = next(x for x in T.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs['Subsurface Weight'].default_value = .30; b.inputs['Subsurface Radius'].default_value = (1, .42, .25); b.inputs['Subsurface Scale'].default_value = .0030; v = T.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 1500; c = T.nodes.new('ShaderNodeTexCoord'); u = T.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .22; u.inputs['Distance'].default_value = .0003; T.links.new(c.outputs['Object'], v.inputs['Vector']); T.links.new(v.outputs['Distance'], u.inputs['Height']); T.links.new(u.outputs[0], b.inputs['Normal']); return m
def spread(c, t):   # c: colours at the root, middle and tip of each hair -> one per point
    o = np.empty((len(c), len(t), 3), 'f4')
    for i, u in enumerate(t): k = min(u, .92)/.46; a = min(int(k), 1); o[:, i] = c[:, a]*(1-(k-a))+c[:, a+1]*(k-a)
    return o
def hairs(col, name, P, D, n, ln, c, rad, seg, bend, m, side=0.):
    N = len(P); h = bpy.data.hair_curves.new(name); h.add_curves([seg]*N); t = np.linspace(0, 1, seg); g = np.array((0, 0, -1.)); q = P[:, None]+D[:, None]*(ln[:, None]*t)[..., None]+((g-n*.55)*bend)[:, None]*(ln[:, None]*t**2)[..., None]
    if side: rng = np.random.default_rng(3); w = np.cross(D, n); q += w[:, None]*(rng.normal(0, side, N)[:, None]*ln[:, None]*t**2)[..., None]
    h.points.foreach_set('position', q.astype('f4').ravel()); rr = np.broadcast_to(np.asarray(rad), N)[:, None]*(1-.82*t**1.5); h.attributes.new('radius', 'FLOAT', 'POINT').data.foreach_set('value', rr.astype('f4').ravel())
    c = np.asarray(c, 'f4'); c = np.repeat(c[:, None], seg, 1) if c.ndim == 2 else spread(c, t); h.attributes.new('Col', 'BYTE_COLOR', 'POINT').data.foreach_set('color', np.concatenate([np.clip(c, 0, 1), np.ones((N, seg, 1), 'f4')], 2).astype('f4').ravel()); h.materials.append(m); o = bpy.data.objects.new(name, h); col.objects.link(o); return o

def iris(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; T = m.node_tree; b = next(x for x in T.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = .35; b.inputs['Coat Weight'].default_value = 1; b.inputs['Coat Roughness'].default_value = .008; b.inputs['Coat IOR'].default_value = 1.38; a = T.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; T.links.new(a.outputs[0], b.inputs['Base Color']); return m
def add_cat(S, pose, root, pupil=.34, keep=None, eyes=True, hairs_max=None):   # keep: only these bones' fur and skin
    col = bpy.data.collections.new('Liquid Cat'); S.collection.children.link(col); M = pose if isinstance(pose, np.ndarray) else solve(pose, root); hb = M[BN.index('head')]; mine = lambda i, w: np.ones(len(i), bool) if keep is None else (np.isin(i, [BN.index(b) for b in keep])*w).sum(1) > .5
    V, N = skin(M, Z['V'], Z['bi'], Z['bw']), skin(M, Z['N'], Z['bi'], Z['bw'], True); me = bpy.data.meshes.new('cat body'); me.from_pydata(V.tolist(), [], Z['F'][mine(Z['bi'], Z['bw'])[Z['F']].all(1)].tolist()); me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[Z['skin'], np.ones(len(V))].astype('f4').ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.materials.append(skin_mat()); col.objects.link(bpy.data.objects.new('cat body', me))
    k = slice(None, hairs_max); P, D, n = skin(M, H['P'][k], H['hi'][k], H['hw'][k]), skin(M, H['D'][k], H['hi'][k], H['hw'][k], True), skin(M, H['n'][k], H['hi'][k], H['hw'][k], True); f = H['head'][k]; fur = hair_mat('fur', .30, pale=.72); u = np.random.default_rng(5).random(len(P)); ln = H['ln'][k]*np.select([u < .35, u > .96], [.62, 1.22], 1.0); rad = np.where(u < .35, .000070, .000105)*(1-.34*f)*(1 if hairs_max is None else math.sqrt(len(H['P'])/len(P))); q = mine(H['hi'][k], H['hw'][k]); hairs(col, 'fur', P[q], D[q], n[q], ln[q], np.stack([dye(H[x][k][q]) for x in ('col', 'mid', 'tip')], 1), rad[q], 5, .22, fur, .10)
    if not eyes: return M
    wi = np.full((len(Z['wP']), 1), BN.index('head')); w1 = np.ones((len(wi), 1)); hairs(col, 'whiskers', skin(M, Z['wP'], wi, w1), skin(M, Z['wD'], wi, w1, True), skin(M, Z['wD'], wi, w1, True)*0, Z['wL'], np.full((len(wi), 3), .92), .00016, 10, .34, hair_mat('whisker', .25))
    add_eyes(col, hb, pupil); return M
def add_eyes(col, hb, pupil, grow=1., out=0.):   # gold with a green edge, a wet shine, and a pupil that opens in the dark
    r = float(Z['eyer'])*1.045*grow; im = iris('iris')
    for c, R, sg in zip(Z['eye'], Z['eyeR'], (1, -1)):
        nu, nv = 160, 110; th, ph = np.meshgrid(np.linspace(0, math.pi*.62, nv), np.linspace(0, 2*math.pi, nu, endpoint=False), indexing='ij'); L = np.stack([np.cos(th), np.sin(th)*np.cos(ph), np.sin(th)*np.sin(ph)], -1).reshape(-1, 3); y, z = L[:, 1]+.04*sg, L[:, 2]; ir = np.sqrt(y*y+z*z); a = np.arctan2(z, y)
        fib = .5+.5*np.sin(a*61+3*np.sin(a*7)+ir*4)*np.sin(a*23+1.3); gold = np.array((.66, .40, .060))*(.55+.65*fib)[:, None]; green = np.array((.36, .38, .085))*(.60+.60*fib)[:, None]; k2 = np.clip((ir-.30)/.34, 0, 1)[:, None]; c3 = gold*(1-k2)+green*k2; wt = np.clip((ir-.895)/.04, 0, 1)[:, None]; c3 = c3*(1-.85*np.clip(1-np.abs(ir-.89)/.06, 0, 1))[:, None]*(1-wt)+np.array((.42, .27, .22))*wt
        e = np.hypot(y/(.07+.43*pupil), z/(.40+.12*pupil)); c3 = c3*np.clip((e-.98)/.06, 0, 1)[:, None]+.0015; c3 *= (.55+.45*np.clip((.42-z)/.5, 0, 1))[:, None]   # the upper lid throws a little shade
        bulge = 1+.055*np.clip(1-(ir/.88)**2, 0, 1); X = c+R[:, 0]*out+(L*r*bulge[:, None])@R.T; X = X@hb[:3, :3].T+hb[:3, 3]; F = [(i*nu+j, i*nu+(j+1) % nu, (i+1)*nu+(j+1) % nu, (i+1)*nu+j) for i in range(nv-1) for j in range(nu)]
        me = bpy.data.meshes.new('eye'); me.from_pydata(X.tolist(), [], F); me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[c3, np.ones(len(X))].astype('f4').ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.materials.append(im); col.objects.link(bpy.data.objects.new('eye', me))

def camera(S, loc, at, fov, focus=None):
    c = bpy.data.cameras.new('cam'); c.angle = math.radians(fov); o = bpy.data.objects.new('cam', c); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(at)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); S.camera = o; c.clip_start = .01
    if focus: c.dof.use_dof = True; c.dof.focus_distance = (Vector(focus)-Vector(loc)).length; c.dof.aperture_fstop = 7.0
def lamp(S, loc, at, e, sz, col, name='cat light'):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = e; l.size = sz; l.color = col; o = bpy.data.objects.new(name, l); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(at)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

def studio(spp, w, h):
    S = bpy.context.scene; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
    for d in p.devices: d.use = d.type == 'METAL'
    S.render.engine = 'CYCLES'; S.cycles.device = 'GPU'; S.cycles.samples = spp; S.cycles.preview_samples = 160; S.cycles.use_denoising = True; S.cycles.use_preview_denoising = True; S.render.resolution_x, S.render.resolution_y = w, h; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = .85; return S

SHOTS = {'hero': (0, (1.02, -.62, .27), (.03, -.01, .225), 35), 'face': (0, (.74, -.40, .335), (.215, -.030, .318), 21), 'side': (0, (-.05, -1.35, .30), (-.06, 0, .225), 38), 'front': (0, (1.2, -.25, .24), (0, 0, .2), 30)}
def museum_cat(shot, spp=64, w=1280, h=800):
    bpy.ops.wm.open_mainfile(filepath=os.path.join(BUILD, 'museum.blend')); S = studio(spp, w, h); base = Vector((-5.3, .35, 0)); yaw = math.radians(196); root = Matrix.Translation(base)@Matrix.Rotation(yaw, 4, 'Z'); add_cat(S, POSES['stand'], root)
    _, l, a, f = SHOTS[shot]; l, a = root@Vector(l), root@Vector(a); camera(S, l, a, f, root@Vector((.262, -.038, .312))); lamp(S, root@Vector((.75, .75, 1.15)), root@Vector((.1, 0, .24)), 24, .9, (1, .93, .82)); lamp(S, root@Vector((.75, -1.35, .55)), root@Vector((.1, 0, .2)), 13, 1.1, (.93, .96, 1)); lamp(S, root@Vector((-.9, .5, .9)), root@Vector((0, 0, .25)), 7, .5, (.70, .84, 1)); return S
STUDIO = {'front': ((.95, 0, .315), (.235, 0, .317), 13.5), 'profile': ((.225, .95, .32), (.215, 0, .312), 14.5), 'quarter': ((.80, .52, .345), (.225, .0, .310), 15), 'body': ((-.02, 2.3, .30), (-.05, 0, .185), 20), 'three': ((1.35, 1.05, .52), (.0, 0, .190), 21), 'back': ((-1.35, .95, .62), (-.03, 0, .18), 21)}
def photo(view, w, h, spp, n=None):   # plain daylight, to hold him up against real photographs
    bpy.ops.wm.read_factory_settings(use_empty=True); S = studio(spp, w, h); S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = .15; W = bpy.data.worlds.new('sky'); S.world = W; W.use_nodes = True; b = W.node_tree.nodes['Background']; b.inputs[0].default_value = (.60, .70, .82, 1); b.inputs[1].default_value = .75
    me = bpy.data.meshes.new('ground'); me.from_pydata([(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [], [(0, 1, 2, 3)]); me.materials.append(pmat('ground', (.20, .23, .17), .9)); S.collection.objects.link(bpy.data.objects.new('ground', me))
    pose = {k: tuple(np.array(v)*(0 if k in ('neck', 'head', 'chest') and view in ('front', 'profile', 'quarter') else 1)) for k, v in POSES['stand'].items()}; add_cat(S, pose, Matrix(), pupil=.45, hairs_max=n); l, a, f = STUDIO[view]; camera(S, l, a, f, Vector((.255, 0, .315)) if view in ('front', 'quarter') else None)
    lamp(S, Vector((1.6, 1.3, 2.2)), Vector((.1, 0, .2)), 95, .9, (1, .95, .87)); lamp(S, Vector((-1.4, 1.2, 1.5)), Vector((0, 0, .2)), 34, .8, (.85, .92, 1)); return S
if argv[0] == 'shot':
    w, h, spp = (int(x) for x in (argv[2:5] or (1000, 640, 48))); S = museum_cat(argv[1], spp, w, h); S.render.filepath = os.path.join(BUILD, f'hero_{argv[1]}.png'); t = time.time(); bpy.ops.render.render(write_still=True); print('SHOT', argv[1], round(time.time()-t, 1), 's', flush=True)
if argv[0] == 'live':
    S = museum_cat('hero', 128, 1600, 1000); t = os.path.join(BUILD, 'live.tmp.blend'); bpy.ops.wm.save_as_mainfile(filepath=t, copy=True); os.replace(t, os.path.join(BUILD, 'live.blend')); print('LIVE updated', flush=True)

if argv[0] == 'photo':
    w, h, spp = (int(x) for x in (argv[2:5] or (900, 900, 40))); n = int(argv[5]) if len(argv) > 5 else None; S = photo(argv[1], w, h, spp, n); S.render.filepath = os.path.join(BUILD, f'photo_{argv[1]}.png'); t = time.time(); bpy.ops.render.render(write_still=True); print('PHOTO', argv[1], round(time.time()-t, 1), 's', flush=True)
