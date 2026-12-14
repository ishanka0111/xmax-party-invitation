import bpy, bmesh, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
exec(open(r"C:\Users\ishanka.senadeera\AppData\Local\Temp\claude\s\403188193739\scratchpad\bl\beards.py").read().split('def beard(')[0])
def tree(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bm.transform(o.matrix_world); bm.normal_update()
    return BVHTree.FromBMesh(bm), bm
qt, qbm = tree(bpy.data.objects['QM_SuperHero_Male'])
qd = []
for w in qverts:
    loc, nor, idx, dist = qt.find_nearest(w); sgn = 1 if (w - loc).dot(nor) >= 0 else -1; qd.append(dist*sgn)
def beard(name, kind):
    rig = bpy.data.objects[name+'.rig']; old = bpy.data.objects.get(name+'.beard')
    if old: bpy.data.objects.remove(old)
    body = bpy.data.objects[name]; bt, bbm = tree(body)
    e0, e1 = bbox(eyes_of(rig)); c = Vector((e0+e1)/2); s = (e1[0]-e0[0]) / qw
    k = {'full':1.0, 'trim':.6, 'short':.4}[kind]
    me = bpy.data.meshes.new(name+'.beard'); bm = bmesh.new(); bm.from_mesh(qb.data)
    for v, w, d in zip(bm.verts, qverts, qd):
        guess = c + (w - Vector(qc)) * s
        loc, nor, idx, dist = bt.find_nearest(guess)
        v.co = loc + nor * (max(d, 0) * s * k + .0012)
    bm.to_mesh(me); bm.free(); bbm.free()
    o = bpy.data.objects.new(name+'.beard', me); bpy.context.scene.collection.objects.link(o)
    me.materials.clear(); me.materials.append(bpy.data.materials['beard.gl']); bind(o, rig)
for n, kk in BEARD.items(): beard(n, kk)
print('ok')
