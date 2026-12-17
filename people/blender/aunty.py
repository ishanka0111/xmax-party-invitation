# T-Aunty, who brings the tea round (17 Dec): 5 feet, dark skin, hair in a bun, a blouse and a long skirt (made here: MPFB's
# suit stops at the knee). Not a guest: not in the name list. Same recipe as extras.py `woman`, exported to people/models/aunty.glb.
# Runs in a background Blender, no scene needed:  blender.exe -b --python people/blender/aunty.py [-- preview.png]
import bpy, bmesh, os, sys, math, numpy as np
from mathutils import Vector
HERE = r"D:\Xmes\xmax-party-invitation\people\blender"
def defs(f, stop):
    src = open(os.path.join(HERE, f), encoding='utf-8').read(); return src[:src.index(stop)]
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
exec(defs('extras.py', 'EXTRAS = ['), globals())
NAME, GOAL = 'Aunty', 1.524          # 5 feet
BLOUSE, SKIRT, SKIN = '#EFC9CF', '#4A2436', (.35, .22, .14)
WEIGHT = .62
SK = 'middleage_asian_female'
macro = {"gender":0.0, "age":AGE['50-60'], "muscle":.45, "weight":WEIGHT, "proportions":.6, "cupsize":.5, "firmness":.5,
         "race":{"asian":.5, "african":.15, "caucasian":.35}}
_create = HS.create_human                                                             # woman() has its own mix of faces: hers is this one
HS.create_human = lambda macro_detail_dict=None, **kw: _create(macro_detail_dict={**macro, 'height':macro_detail_dict['height']}, **kw)
def tall(h):
    bm = HS.create_human(macro_detail_dict={**macro, 'height':h}, scale=0.1)
    ev = bm.evaluated_get(bpy.context.evaluated_depsgraph_get()); zs = [(bm.matrix_world @ v.co).z for v in ev.data.vertices]
    me = bm.data; bpy.data.objects.remove(bm, do_unlink=True); bpy.data.meshes.remove(me); return max(zs) - min(zs)
h0, h1 = .4, .2; t0, t1 = tall(h0), tall(h1)
for _ in range(5):
    if abs(t1 - GOAL) < .004 or t1 == t0: break
    h0, t0, h1 = h1, t1, min(1, max(0, h1 + (GOAL - t1)*(h1 - h0)/(t1 - t0))); t1 = tall(h1)
body = woman({'name':NAME, 'age':'50-60', 'hair':'ponytail01', 'topColor':BLOUSE, 'height':h1, 'weight':WEIGHT}, 0)
rig = body.parent; print('RIG', rig.name, 'height %.3f' % t1, [o.name for o in rig.children])
bpy.context.view_layer.update()
def world(o):
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); return np.array([tuple(o.matrix_world @ v.co) for v in ev.data.vertices])
bone = lambda n: rig.matrix_world @ rig.data.bones[n].head_local
def plain(name, rgb, rough=.85):
    m = bpy.data.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*rgb, 1); p.inputs['Roughness'].default_value = rough; return m
def add_mesh(name, bm2, mat, weights):   # weights(co) -> {bone: weight}
    me = bpy.data.meshes.new(name); bm2.to_mesh(me); bm2.free(); me.materials.append(mat)
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    for v in me.vertices:
        for b, w in weights(v.co).items():
            if w > .001: (o.vertex_groups.get(b) or o.vertex_groups.new(name=b)).add([v.index], w, 'REPLACE')
    o.parent = rig; o.matrix_parent_inverse = rig.matrix_world.inverted(); md = o.modifiers.new('Armature', 'ARMATURE'); md.object = rig; return o

# --- the long skirt: rings round the hips and legs (a little outside the suit's own skirt), down to the ankles
suit = [o for o in rig.children if o.name.endswith('female_elegantsuit01')][0]
S, B = world(suit), world(body); pel, kn, ank = bone('thigh_l').z, bone('calf_l').z, bone('foot_l').z
top, hem = pel + .2, ank - .012; print('levels', round(pel,3), round(kn,3), round(ank,3), 'suit', S.min(0).round(3), S.max(0).round(3))
N, ROWS = 40, 22; bm2 = bmesh.new(); rings = []; prev = None
ANG = [2*math.pi*i/N for i in range(N)]
for r in range(ROWS + 1):
    z = top + (hem - top)*r/ROWS; A = np.concatenate([S, B]); pts = A[(np.abs(A[:,2]-z) < .03) & (np.abs(A[:,0]) < .23)]   # no arms
    if len(pts) > 5: cy = (pts[:,1].min() + pts[:,1].max())/2; rx = np.abs(pts[:,0]).max() + .012; ry = (pts[:,1].max() - pts[:,1].min())/2 + .014
    else: rx, ry, cy = prev                                                              # legs hidden under the suit: carry on down
    if prev is not None: rx, ry, cy = max(rx, prev[0] + .0022), max(ry, prev[1] + .0012), prev[2]*.7 + cy*.3   # never narrower further down: an A-line
    prev = (rx, ry, cy); f = r/ROWS
    ring = []
    for a in ANG:
        pl = 1 + .035*f*math.sin(a*10)                                                  # soft pleats, deeper toward the hem
        ring.append(bm2.verts.new((rx*pl*math.cos(a), cy + ry*pl*math.sin(a), z)))
    rings.append(ring)
for a, b in zip(rings, rings[1:]):
    for i in range(N): bm2.faces.new((a[i], b[i], b[(i+1)%N], a[(i+1)%N]))
bmesh.ops.recalc_face_normals(bm2, faces=bm2.faces[:])
def skirt_w(co):
    s = min(1, max(0, (pel + .07 - co.z)/.2)); k = min(1, max(0, (kn + .1 - co.z)/.2)); side = min(1, max(0, .5 + co.x/.2))
    out = {'pelvis':1 - s}
    for nm, w in (('l', side), ('r', 1 - side)): out['thigh_'+nm] = s*w*(1 - .55*k); out['calf_'+nm] = s*w*.55*k
    return out
sm = plain('skirtlong.gl', lin(SKIRT)); sm.use_backface_culling = False
add_mesh(NAME + '.skirtlong', bm2, sm, skirt_w)
# the suit's own skirt goes: only the blouse stays (its hem tucked into the long skirt)
bm3 = bmesh.new(); bm3.from_mesh(suit.data); mw = suit.matrix_world
idx = [v.index for v in suit.data.vertices]; low = {i for i in idx if S[i][2] < top - .03} if len(S) == len(idx) else set()
bm3.verts.ensure_lookup_table(); bmesh.ops.delete(bm3, geom=[f for f in bm3.faces if all(v.index in low for v in f.verts)], context='FACES'); bm3.to_mesh(suit.data); bm3.free()
for p in suit.data.polygons: p.material_index = len(suit.data.materials) - 1   # all that is left is blouse

# --- the bun: the ponytail's tail goes, a bun sits at the back of the head
hair = [o for o in rig.children if 'ponytail01' in o.name][0]; H = world(hair); head = bone('head')
print('hair', H.min(0).round(3), H.max(0).round(3), 'head', tuple(round(x,3) for x in head))
BACK = np.percentile(B[B[:,2] > head.z + .03][:,1], 99.5)
bm3 = bmesh.new(); bm3.from_mesh(hair.data); bm3.verts.ensure_lookup_table()
bmesh.ops.delete(bm3, geom=[f for f in bm3.faces if any(H[v.index][1] > BACK + .006 for v in f.verts) or all(H[v.index][2] < head.z - .02 for v in f.verts)], context='FACES'); bm3.to_mesh(hair.data); bm3.free()
bm2 = bmesh.new(); bmesh.ops.create_uvsphere(bm2, u_segments=22, v_segments=14, radius=1)
c = Vector((0, BACK + .03, head.z + .075))
for v in bm2.verts:
    a = math.atan2(v.co.z, v.co.x); tw = 1 + .05*math.sin(a*3 + v.co.y*7)                # a twisted roll of hair
    v.co = c + Vector((v.co.x*.046*tw, v.co.y*.032, v.co.z*.042*tw))
add_mesh(NAME + '.bun', bm2, plain('bun.gl', (.006, .005, .005), .75), lambda co: {'head':1})

# --- export (looks.py's way for the skin: its own picture, brought to her tone)
exec(defs('export.py', 'for n, a in NAMES'), globals())
_conv = convert
_mh = J('skins', SK, SK + '.mhmat'); _png = os.path.join(os.path.dirname(_mh), [l.split(None, 1)[1].strip() for l in open(_mh, encoding='utf-8') if l.startswith('diffuseTexture ')][0])
def toned(src, rgb, name):
    c = small(src); c.name = name; px = np.empty(c.size[0]*c.size[1]*4, np.float32); c.pixels.foreach_get(px); px = px.reshape(-1, 4)
    lum = px[:, :3] @ np.array([.2126, .7152, .0722], np.float32); m = lum > .06; print('skin mean', px[m, :3].mean(0).round(3))
    px[:, :3] = np.clip(px[:, :3]*(np.array(rgb, np.float32)/np.maximum(px[m, :3].mean(0), 1e-3)), 0, 1); c.pixels.foreach_set(px.ravel()); c.update(); return c
def convert(m):
    if m.name.endswith('.gl'): return m
    if [n for n in m.node_tree.nodes if n.type == 'GROUP' and n.node_tree and any(x.type == 'TEX_IMAGE' for x in n.node_tree.nodes)]:
        return pbr(m.name + '.gl', toned(bpy.data.images.load(_png, check_existing=True), SKIN, NAME + '.skin.web'), rough=.55)
    if m.name.startswith(NAME + '.top'):   # the blouse: her colour, the suit's stripes only faint
        c = small(m.node_tree.nodes['diffuseTexture'].image); c.name = NAME + '.blouse'; px = np.empty(c.size[0]*c.size[1]*4, np.float32); c.pixels.foreach_get(px); px = px.reshape(-1, 4)
        col = [int(BLOUSE[i:i+2], 16)/255 for i in (1, 3, 5)]; lum = px[:, :3].mean(1, keepdims=True); px[:, :3] = np.clip((.72 + .5*lum)*np.array(col, np.float32), 0, 1)
        c.pixels.foreach_set(px.ravel()); c.update(); return pbr(m.name + '.gl', c, rough=.85)
    if 'shoes' in m.name: return pbr(m.name + '.gl', None, (.035, .02, .015), rough=.7)      # plain dark shoes
    return _conv(m)
print('Aunty', round(export(NAME, False)/1024), 'KB')
if '--' in sys.argv:   # pictures to check her: front, side, back
    sc = bpy.context.scene; sc.render.resolution_x, sc.render.resolution_y = 420, 760
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5,.5,.52,1)
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 2; sun.rotation_euler = (.8, .2, -.4); sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.72
    for i, a in enumerate((0, 90, 180)):
        r = math.radians(a); p = Vector((math.sin(r)*4, -math.cos(r)*4, .78)); cam.location = p; cam.rotation_euler = (math.pi/2, 0, r)
        sc.render.filepath = sys.argv[sys.argv.index('--') + 1].replace('.png', '%d.png' % i); bpy.ops.render.render(write_still=True)
