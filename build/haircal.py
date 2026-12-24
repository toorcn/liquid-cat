"""Test card for the hair shader: patches of fur in even greys beside a matt card, to learn what shade each colour turns into.
blender -b --python build/haircal.py -- none   ->  build/haircal.json"""
import sys, os, json; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'blender'))
import hero; from hero import *
bpy.ops.wm.read_factory_settings(use_empty=True); S = studio(96, 800, 600); W = bpy.data.worlds.new('sky'); S.world = W; W.use_nodes = True; b = W.node_tree.nodes['Background']; b.inputs[0].default_value = (1, 1, 1, 1); b.inputs[1].default_value = .5
lv = [.0, .01, .025, .05, .09, .15, .23, .33, .45, .58, .72, .88]; rng = np.random.default_rng(1); w = .07; N = 52000; mat = hair_mat('fur', .30, pale=.72)
def quad(x, y, s, c, z=0.): me = bpy.data.meshes.new('q'); me.from_pydata([(x-s, y-s, z), (x+s, y-s, z), (x+s, y+s, z), (x-s, y+s, z)], [], [(0, 1, 2, 3)]); me.materials.append(pmat('m', (c, c, c), 1.)); me.materials[0].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0; S.collection.objects.link(bpy.data.objects.new('q', me))
at = []
for i, c in enumerate(lv):
    x, y = (i % 4)*w*1.3, -(i//4)*w*1.3; at.append((x, y)); quad(x, y, w*.5, max(c*.5, .01)); P = np.c_[x+(rng.random((N, 2))-.5)*w, np.zeros(N)]; P[:, 1] += y-x; P = np.c_[P[:, 0], y+(rng.random(N)-.5)*w, np.zeros(N)]; n = np.repeat([[0, 0, 1.]], N, 0); D = np.c_[np.full(N, .90), np.zeros(N), np.full(N, .42)]+rng.normal(0, .10, (N, 3)); D /= np.linalg.norm(D, axis=1)[:, None]
    u = rng.random(N); hairs(S.collection, 'h', P, D, n, .0115*(.62+.5*rng.random(N)), np.full((N, 3), c), np.where(u < .35, .000070, .000105), 5, .22, mat, .10)
card = (4*w*1.3, 0); quad(*card, w*.5, .5)
import mathutils
c = bpy.data.cameras.new('cam'); c.type = 'ORTHO'; c.ortho_scale = .52; o = bpy.data.objects.new('cam', c); S.collection.objects.link(o); mid = np.array((2*w*1.3, -w*1.3, 0.)); camera_at = Vector((mid[0], mid[1]-.6, 1.0)); o.location = camera_at; o.rotation_euler = (Vector(mid)-camera_at).to_track_quat('-Z', 'Y').to_euler(); S.camera = o
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 2.2; sun.angle = .25; so = bpy.data.objects.new('sun', sun); S.collection.objects.link(so); so.rotation_euler = (Vector((0, 0, 0))-Vector((.6, -.7, 1.1))).to_track_quat('-Z', 'Y').to_euler()
S.view_settings.view_transform = 'Raw'; S.view_settings.look = 'None'; S.view_settings.exposure = 0; S.render.image_settings.file_format = 'OPEN_EXR'; S.render.filepath = os.path.join(HERE, 'haircal.exr'); bpy.ops.render.render(write_still=True)
im = bpy.data.images.load(S.render.filepath); a = np.array(im.pixels[:]).reshape(im.size[1], im.size[0], -1)[:, :, :3]
from bpy_extras.object_utils import world_to_camera_view as wc
def read(x, y): v = [wc(S, o, Vector((x+dx, y+dy, 0))) for dx in (-.018, .018) for dy in (-.018, .018)]; X = sorted(int(q.x*im.size[0]) for q in v); Y = sorted(int(q.y*im.size[1]) for q in v); return float(a[Y[0]:Y[-1], X[0]:X[-1]].mean())
k = read(*card)/.5; out = [round(read(*p)/k, 4) for p in at]; print('CAL', list(zip(lv, out)), 'card', k); json.dump({'in': lv, 'out': out}, open(os.path.join(HERE, 'haircal.json'), 'w'))
