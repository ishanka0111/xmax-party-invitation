import bpy, bmesh, math, numpy as np
from mathutils import Vector, Matrix
BEARD = {'Era':'short','Thusitha':'short','Chamod':'full','Varuna':'short','Sanjula':'short','Prasan':'short','Suraj':'short',
         'Dineth':'short','Anurudda':'short','Duka':'trim','Deshika':'short','Kalana':'short','Eranga':'short'}
SPECS = ['BOSS','Thilina','Dineth','Deshika','Eranga']
def bbox(o):
    ws = np.array([tuple(o.matrix_world @ v.co) for v in o.data.vertices]); return ws.min(0), ws.max(0)
qb = bpy.data.objects['QB_Hair_Beard']; qe = bpy.data.objects['QM_Eyes']
qe0, qe1 = bbox(qe); qc = (qe0+qe1)/2; qw = qe1[0]-qe0[0]
qverts = [qb.matrix_world @ v.co for v in qb.data.vertices]
# shared beard material: Quaternius hair picture, made near-black
src = [n for n in qb.active_material.node_tree.nodes if n.type=='TEX_IMAGE' and 'Base' in n.image.name][0].image
if 'beard.gl' not in bpy.data.materials:
    img = src.copy(); img.name = 'beard.tint'; img.scale(512, 512)
    px = np.empty(512*512*4, np.float32); img.pixels.foreach_get(px); px = px.reshape(-1,4)
    lum = (px[:,:3] @ np.array([.2126,.7152,.0722],np.float32))[:,None]; px[:,:3] = np.clip(lum*.22, 0, 1) * np.array([1,.92,.85],np.float32)
    img.pixels.foreach_set(px.ravel()); img.update()
    m = bpy.data.materials.new('beard.gl'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.links.new(t.outputs['Color'], b.inputs['Base Color']); nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    b.inputs['Roughness'].default_value = .9
    s = bpy.data.materials.new('specs.gl'); s.use_nodes = True; sb = s.node_tree.nodes['Principled BSDF']
    sb.inputs['Base Color'].default_value = (.02,.02,.025,1); sb.inputs['Roughness'].default_value = .3
def bind(o, rig):
    o.parent = rig; o.matrix_parent_inverse = rig.matrix_world.inverted()
    vg = o.vertex_groups.new(name='head'); vg.add(range(len(o.data.vertices)), 1.0, 'REPLACE')
    md = o.modifiers.new('Armature', 'ARMATURE'); md.object = rig
def eyes_of(rig): return [o for o in rig.children if o.name.endswith('low-poly')][0]
def beard(name, kind):
    rig = bpy.data.objects[name+'.rig']; old = bpy.data.objects.get(name+'.beard')
    if old: bpy.data.objects.remove(old)
    e0, e1 = bbox(eyes_of(rig)); c = (e0+e1)/2; s = (e1[0]-e0[0]) / qw
    shrink = {'full':1.0, 'trim':.975, 'short':.962}[kind]
    pivot = Vector(qc) + Vector((0, .07, -.03))      # inside the head, behind the face
    me = bpy.data.meshes.new(name+'.beard'); bm = bmesh.new(); bm.from_mesh(qb.data)
    for v, w in zip(bm.verts, qverts):
        p = pivot + (w - pivot) * shrink
        v.co = Vector(c) + (p - Vector(qc)) * s
    bm.to_mesh(me); bm.free()
    for uv in []: pass
    o = bpy.data.objects.new(name+'.beard', me); bpy.context.scene.collection.objects.link(o)
    me.materials.clear(); me.materials.append(bpy.data.materials['beard.gl']); bind(o, rig)
def specs(name):
    rig = bpy.data.objects[name+'.rig']; old = bpy.data.objects.get(name+'.specs')
    if old: bpy.data.objects.remove(old)
    eo = eyes_of(rig); e0, e1 = bbox(eo); c = (e0+e1)/2
    ws = [eo.matrix_world @ v.co for v in eo.data.vertices]
    L = Vector(np.mean([tuple(w) for w in ws if w.x > c[0]], 0)); R = Vector(np.mean([tuple(w) for w in ws if w.x < c[0]], 0))
    ew = (e1[0]-e0[0]); r = ew*.27; y = e0[1] - .016; t = .0022
    bm = bmesh.new()
    def ring(cx, cz):
        n, m = 24, 6; grid = []
        for i in range(n):
            a = 2*math.pi*i/n; row = []
            for j in range(m):
                b = 2*math.pi*j/m; rr = r + t*math.cos(b)
                row.append(bm.verts.new((cx + rr*math.cos(a), y + t*math.sin(b), cz + rr*math.sin(a)*.78)))
            grid.append(row)
        for i in range(n):
            for j in range(m): bm.faces.new((grid[i][j], grid[(i+1)%n][j], grid[(i+1)%n][(j+1)%m], grid[i][(j+1)%m]))
    def box(p0, p1, th=.0025):
        p0, p1 = Vector(p0), Vector(p1); d = (p1-p0); mid = (p0+p1)/2
        res = bmesh.ops.create_cube(bm, size=1); vs = res['verts']
        rot = d.normalized().to_track_quat('Y','Z').to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=Matrix.Translation(mid) @ rot @ Matrix.Diagonal((th, d.length, th, 1)), verts=vs)
    ring(L.x, L.z); ring(R.x, R.z)
    box((R.x + r*.95, y, R.z+.004), (L.x - r*.95, y, L.z+.004))          # bridge
    for E, sg in ((L, 1), (R, -1)):
        hx = E.x + sg*r*1.02; box((hx, y, E.z+.006), (hx + sg*.012, y + .105, E.z+.004))   # arms back to the ears
    me = bpy.data.meshes.new(name+'.specs'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name+'.specs', me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(bpy.data.materials['specs.gl']); bind(o, rig)
for n, k in BEARD.items(): beard(n, k)
for n in SPECS: specs(n)
print('beards', len(BEARD), 'specs', len(SPECS))
