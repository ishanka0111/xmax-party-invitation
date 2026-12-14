import bpy
def hsnode(m): return [n for n in m.node_tree.nodes if n.type == "HUE_SAT"]
for o in bpy.data.objects:
    if not o.name.endswith('male_casualsuit06'): continue
    m0 = o.data.materials[0]
    if not hsnode(m0):
        nt = m0.node_tree; tex = nt.nodes['diffuseTexture']; hs = nt.nodes.new('ShaderNodeHueSaturation')
        hs.inputs['Value'].default_value = .62; hs.inputs['Saturation'].default_value = 1.15
        for l in list(tex.outputs['Color'].links): to = l.to_socket; nt.links.remove(l); nt.links.new(hs.outputs['Color'], to)
        nt.links.new(tex.outputs['Color'], hs.inputs['Color'])
    if len(o.data.materials) > 1:
        mw = o.matrix_world; zs = [(mw @ v.co).z for v in o.data.vertices]; z0, z1 = min(zs), max(zs); cut = z0 + (z1-z0)*.53
        for p in o.data.polygons: p.material_index = 1 if (mw @ p.center).z > cut else 0
