# The rest of the team (added 15 Dec from the labeled team photo): 12 men from chars.json, 4 ladies from ladies.json.
# One person per run (each takes about a minute):  set NAME / X below, then  powershell -File bl.ps1 team.py
# Builds (crew.py make / extras.py woman), jeans + plain T-shirt colour, beard + specs (beards.py), exports <name>.glb.
import bpy, os, json
NAME = "Lakshan"; X = -15.0   # the person to build, and where to put them in the scene
HERE = r"D:\Xmes\xmax-party-invitation\people\blender"
def defs(f, stop):
    src = open(os.path.join(HERE, f), encoding='utf-8').read(); return src[:src.index(stop)]
exec(defs('crew.py', 'import json'), globals())
HAIR.update({'Ishanka':'short01', 'Nomina':'short01', 'Janak':'short04'})
exec(defs('extras.py', 'EXTRAS = ['), globals())
exec(defs('beards.py', 'for n, k in BEARD.items()'), globals())
BEARD.update({'Lakshan':'short', 'Lawan':'short', 'Janith':'short', 'Janak':'trim', 'Chanaka':'full', 'Ishanka':'trim',
              'Manjula':'full', 'Thisanga':'short', 'Payyagala':'full', 'Prabash':'short', 'Shanada':'short', 'Nomina':'short'})
SPECS = ['Payyagala', 'Shanada', 'Imandi']
# 15 Dec: 8 of the first crew got new looks from the team photo (rebuilt with this script; remove the old .rig + children first)
BEARD.update({'Varuna':'full', 'Sanjula':'trim', 'Suraj':'full', 'Anurudda':'full', 'Deshika':'full', 'Kalana':'full', 'Thusitha':'short', 'Dineth':'short'})
SPECS += ['Thusitha', 'Dineth', 'Deshika']
HAIR.update({'Sanjula':'short01', 'Suraj':'short01'})
MEN = {c['name']: c for c in json.load(open(os.path.join(HERE, 'chars.json'), encoding='utf-8'))}
LADIES = {c['name']: c for c in json.load(open(os.path.join(HERE, 'ladies.json'), encoding='utf-8'))}
def lin2(h):
    h = h.lstrip('#'); c = [int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x <= 0.04045 else ((x+0.055)/1.055)**2.4) for x in c)
if NAME + '.rig' not in bpy.data.objects:
    if NAME in LADIES: woman(LADIES[NAME], X)
    else:
        c = MEN[NAME]; make(c, X)
        # jeans.py + tops.py, for this one only: darker denim, plain T-shirt colour (no logo)
        for o in bpy.data.objects[NAME + '.rig'].children:
            if not o.name.endswith('male_casualsuit06'): continue
            m0 = o.data.materials[0]; nt = m0.node_tree; tex = nt.nodes['diffuseTexture']
            if not [n for n in nt.nodes if n.type == 'HUE_SAT']:
                hs = nt.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Value'].default_value = .62; hs.inputs['Saturation'].default_value = 1.15
                for l in list(tex.outputs['Color'].links): to = l.to_socket; nt.links.remove(l); nt.links.new(hs.outputs['Color'], to)
                nt.links.new(tex.outputs['Color'], hs.inputs['Color'])
            if len(o.data.materials) > 1 and c['top'] == 'tshirt':
                top = o.data.materials[1]; nt = top.node_tree; tex = nt.nodes['diffuseTexture']
                for n in [n for n in nt.nodes if n.type in ('HUE_SAT','MIX') and n.name not in ('diffuseIntensity','aoMix')]: nt.nodes.remove(n)
                rgb = nt.nodes.new('ShaderNodeRGB'); col = lin2(c['topColor']); rgb.outputs[0].default_value = (col[0]*1.25, col[1]*1.25, col[2]*1.25, 1)
                for l in list(tex.outputs['Color'].links): nt.links.remove(l)
                di = nt.nodes['diffuseIntensity']; nt.links.new(rgb.outputs[0], [i for i in di.inputs if i.type == 'RGBA'][-1])
                uv = o.data.uv_layers.active.data
                for p in o.data.polygons: p.material_index = 1 if sum(uv[li].uv.y for li in p.loop_indices)/len(p.loop_indices) > .57 else 0
    if NAME in BEARD: beard(NAME, BEARD[NAME])
    if NAME in SPECS: specs(NAME)
exec(defs('export.py', 'for n, a in NAMES'), globals())
_conv = convert
def convert(m): return m if m.name.endswith('.gl') else _conv(m)
print(NAME, round(export(NAME, False)/1024), 'KB')
