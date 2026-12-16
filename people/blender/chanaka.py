# Chanaka, the DJ: arm-cut denim T-shirt + a tattoo on the left forearm. Same MPFB recipe as the crew (extras.py `man`),
# then the sleeves come off the T-shirt, the arms under them show again, the top gets a denim picture and the tattoo
# is built as ink-shaped skin (a copy of the forearm skin, 1.8 mm above it, with the skin's own bone weights).
# Run in the Blender that has the crew open:  powershell -File bl.ps1 chanaka.py   (writes people/models/chanaka.glb)
import bpy, bmesh, math, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
HERE = r"D:\Xmes\xmax-party-invitation\people\blender"
def defs(f, stop):
    src = open(HERE + '\\' + f, encoding='utf-8').read(); return src[:src.index(stop)]
exec(defs('crew.py', 'import json'), globals())
exec(defs('extras.py', 'EXTRAS = ['), globals())
if 'Chanaka.rig' not in bpy.data.objects:
    man({'name':'Chanaka', 'build':'medium', 'age':'20-30', 'top':'tshirt', 'topColor':'#3A5F8F', 'fedora':True}, -12.0)
body = bpy.data.objects['Chanaka']; top = bpy.data.objects['Chanaka.male_casualsuit06']; rig = bpy.data.objects['Chanaka.rig']
names = {g.index: g.name for g in body.vertex_groups}
def dominant(o):
    names = {g.index:g.name for g in o.vertex_groups}; dom = {}
    for v in o.data.vertices:
        best = max(((g.weight, names[g.group]) for g in v.groups if names[g.group] not in ('body',) and not names[g.group].startswith('Delete')), default=(0,''))
        dom[v.index] = best[1]
    return dom
# 1) no sleeves: drop the T-shirt faces that follow an arm bone; show the arm skin again
dom = dominant(top)
bm = bmesh.new(); bm.from_mesh(top.data)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index == 1 and sum(dom[v.index].startswith(('upperarm','lowerarm')) for v in f.verts) >= 2], context='FACES')
bm.to_mesh(top.data); bm.free(); top.data.update()
g = body.vertex_groups['Delete.male_casualsuit06']; bd = dominant(body)
g.remove([i for i, n in bd.items() if n.startswith(('upperarm','lowerarm'))])
bm = bmesh.new(); bm.from_mesh(top.data); bm.transform(top.matrix_world); tree = BVHTree.FromBMesh(bm); bm.free()
gi = g.index; show = []
for v in body.data.vertices:   # the shoulders the shirt no longer covers
    if any(x.group == gi for x in v.groups):
        hit = tree.find_nearest(body.matrix_world @ v.co)
        if hit[0] is None or hit[3] > .02: show.append(v.index)
g.remove(show)
# 3) denim: a small woven twill picture, mid-blue with lighter diagonal threads and a little noise
N = 256; yy, xx = np.mgrid[0:N, 0:N]
tw = ((xx + yy) % 6 < 3).astype(np.float32) * .12 + np.random.RandomState(3).rand(N, N).astype(np.float32) * .1
base = np.array([.16, .27, .46], np.float32); hi = np.array([.42, .55, .74], np.float32)
rgb = base[None,None,:]*(1 - tw[...,None]) + hi[None,None,:]*tw[...,None]
img = bpy.data.images.get('Chanaka.denim') or bpy.data.images.new('Chanaka.denim', N, N)
px = np.concatenate([rgb, np.ones((N,N,1),np.float32)], 2).ravel(); img.pixels.foreach_set(px); img.update(); img.pack()
m = top.data.materials[1]; nt = m.node_tree
for n in [n for n in nt.nodes if n.type in ('HUE_SAT','MIX','RGB') and n.name not in ('diffuseIntensity','aoMix')]: nt.nodes.remove(n)
tex = nt.nodes['diffuseTexture']; tex.image = img
di = nt.nodes['diffuseIntensity']; tgt = [i for i in di.inputs if i.type == 'RGBA'][-1]
for l in list(tex.outputs['Color'].links): nt.links.remove(l)
nt.links.new(tex.outputs['Color'], tgt)
# 3) the tattoo ink (u = along the forearm, v = round its front): a tribal lens with a compass star
N = 512; yy, xx = (np.mgrid[0:N, 0:N] + .5) / N; u = xx - .5; v = yy - .5
def lens(L, W): a = np.clip(1 - np.abs(u)/L, 0, 1); return np.abs(v) < W*a**1.2
ink = lens(.44, .3) & ~lens(.34, .19)
r = np.hypot(u, v); ang = np.arctan2(v, u)
star = r < (.07 + .11*np.abs(np.cos(ang*2))**8 + .05*np.abs(np.cos(ang*2 + math.pi/2))**8)
ink = (ink & (r > .2)) | (star & ~(r < .035))
ink |= (np.hypot(np.abs(u) - .47, v) < .022)
for s in (-1, 1): ink |= (np.abs(v - s*.27*np.clip(1-np.abs(u)/.3, 0, 1)) < .025) & (np.abs(u) < .28) & (np.abs(u) > .12)
# 4) the skin's real shape = basis + its shape keys (MPFB's build / age / weight targets)
n = len(body.data.vertices); CO = np.empty(n*3, np.float32); body.data.vertices.foreach_get('co', CO); CO = CO.reshape(-1,3)
for k in body.data.shape_keys.key_blocks[1:]:
    if k.mute or k.value == 0: continue
    a = np.empty(n*3, np.float32); k.data.foreach_get('co', a); r = np.empty(n*3, np.float32); k.relative_key.data.foreach_get('co', r)
    CO += k.value*(a - r).reshape(-1,3)
def ink_mat():   # near-black ink, already glTF-ready (the name ends in .gl, so export.py leaves it alone)
    m = bpy.data.materials.get('Chanaka.tattoo.gl') or bpy.data.materials.new('Chanaka.tattoo.gl'); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.025, .03, .045, 1); b.inputs['Roughness'].default_value = .55
    return m
# 5) the tattoo: a copy of the forearm skin, cut fine, only the inked bits kept
def wt(vi, n): return sum(x.weight for x in body.data.vertices[vi].groups if names[x.group] == n)
pb = rig.data.bones['lowerarm_l']; h = rig.matrix_world @ pb.head_local; t = rig.matrix_world @ pb.tail_local
ax = (t - h); L = ax.length; ax.normalize()
mw = body.matrix_world; nm = mw.to_3x3().inverted().transposed()
ref = Vector((0, -1, .5)).normalized(); ref = (ref - ax*ref.dot(ax)).normalized(); side = ax.cross(ref)
def th_of(p): d = p - h; rr = d - ax*d.dot(ax); return math.atan2(rr.dot(side), rr.dot(ref))
A0, A1 = .12, .86
bm = bmesh.new(); bm.from_mesh(body.data)                    # keeps the skin's own bone weights (deform layer)
bm.verts.ensure_lookup_table()
for vv in bm.verts: vv.co = Vector(CO[vv.index].tolist())   # the shaped skin (shape keys mixed in), not the bare basis
for l in list(bm.verts.layers.shape.values()): bm.verts.layers.shape.remove(l)
keep = set()
for f in bm.faces:
    ok = True
    for vv in f.verts:
        p = mw @ vv.co; a = (p - h).dot(ax)/L
        if not (A0 < a < A1) or abs(th_of(p)) > math.pi*.6 or wt(vv.index, 'lowerarm_l') < .3: ok = False; break
    if ok: keep.add(f)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in keep], context='FACES')
for l in list(bm.loops.layers.uv.values())[1:]: bm.loops.layers.uv.remove(l)
uvl = bm.loops.layers.uv.verify()
for f in bm.faces:
    for lp in f.loops:
        p = mw @ lp.vert.co; a = (p - h).dot(ax)/L; lp[uvl].uv = ((a - A0)/(A1 - A0), .5 + th_of(p)/(math.pi*1.1))
bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=7, use_grid_fill=True)
kill = []
for f in bm.faces:
    u = sum(l[uvl].uv.x for l in f.loops)/len(f.loops); v = sum(l[uvl].uv.y for l in f.loops)/len(f.loops)
    if not (0 <= u < 1 and 0 <= v < 1) or not ink[int(v*512), int(u*512)]: kill.append(f)
bmesh.ops.delete(bm, geom=kill, context='FACES')
bm.normal_update()
for vv in bm.verts: vv.co = mw.inverted() @ ((mw @ vv.co) + (nm @ vv.normal).normalized()*.0018)
me = bpy.data.meshes.new('Chanaka.tattoo'); bm.to_mesh(me); bm.free()
o = bpy.data.objects.new('Chanaka.tattoo', me); bpy.context.scene.collection.objects.link(o)
for i in range(len(body.vertex_groups)): o.vertex_groups.new(name=names[i])   # same names, same order as the skin
o.parent = rig; o.matrix_world = mw.copy()
md = o.modifiers.new('Armature', 'ARMATURE'); md.object = rig
me.materials.append(ink_mat())
# 6) export (the tattoo material is already a plain glTF one)
exec(defs('export.py', 'for n, a in NAMES'), globals())
_conv = convert
def convert(m): return m if m.name.endswith('.gl') else _conv(m)
print('Chanaka', round(export('Chanaka', False)/1024), 'KB')
