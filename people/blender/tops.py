import bpy
CH = {c['name']:c for c in __import__('json').loads(open(r"C:\Users\ishanka.senadeera\AppData\Local\Temp\claude\s\403188193739\scratchpad\bl\chars.json").read())}
def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x <= 0.04045 else ((x+0.055)/1.055)**2.4) for x in c)
for o in bpy.data.objects:
    if not o.name.endswith('male_casualsuit06') or len(o.data.materials) < 2: continue
    name = o.name.split('.')[0]; top = o.data.materials[1]; nt = top.node_tree
    tex = nt.nodes['diffuseTexture']
    for n in [n for n in nt.nodes if n.type in ('HUE_SAT','MIX') and n.name != 'diffuseIntensity' and n.name != 'aoMix']: nt.nodes.remove(n)
    rgb = nt.nodes.new('ShaderNodeRGB'); c = lin(CH[name]['topColor']); rgb.outputs[0].default_value = (c[0]*1.25, c[1]*1.25, c[2]*1.25, 1)
    for l in list(tex.outputs['Color'].links): nt.links.remove(l)
    di = nt.nodes['diffuseIntensity']; tgt = [i for i in di.inputs if i.type == 'RGBA'][-1]
    nt.links.new(rgb.outputs[0], tgt)
    uv = o.data.uv_layers.active.data
    for p in o.data.polygons:
        v = sum(uv[li].uv.y for li in p.loop_indices) / len(p.loop_indices)
        p.material_index = 1 if v > 0.57 else 0
    print(name, 'ok')
