import bpy, os, importlib
HS = importlib.import_module('bl_ext.blender_org.mpfb.services.humanservice').HumanService
D = r"C:\Users\ishanka.senadeera\AppData\Roaming\Blender Foundation\Blender\5.3\extensions\.user\blender_org\mpfb\data"
J = lambda *p: os.path.join(D, *p)
def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x <= 0.04045 else ((x+0.055)/1.055)**2.4) for x in c)
BUILD = {'medium':dict(), 'tall-slim':dict(height=.78, weight=.32, muscle=.4), 'tall-big':dict(height=.72, weight=.78, muscle=.55),
         'very-tall-gym':dict(height=.88, weight=.55, muscle=.95), 'medium-big':dict(weight=.78), 'short':dict(height=.22),
         'short-big':dict(height=.22, weight=.85)}
AGE = {'20-30':.52, '30-40':.6, '40-50':.66, '50-60':.73}
HAIR = {'BOSS':'short04', 'Chamod':'short01', 'Duka':'short03', 'Thilina':'short04', 'Kalana':'short04', 'Anurudda':'short01', 'Gayan':None}
def tinted(mat, name, sat, val, mult=None):
    m = mat.copy(); m.name = name; nt = m.node_tree
    tex = nt.nodes['diffuseTexture']; hs = nt.nodes.new('ShaderNodeHueSaturation')
    hs.inputs['Saturation'].default_value = sat; hs.inputs['Value'].default_value = val
    for l in list(tex.outputs['Color'].links): to = l.to_socket; nt.links.remove(l); nt.links.new(hs.outputs['Color'], to)
    nt.links.new(tex.outputs['Color'], hs.inputs['Color']); out = hs.outputs['Color']
    if mult:
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
        mx.inputs['B'].default_value = (*mult, 1)
        for l in list(out.links): to = l.to_socket; nt.links.remove(l); nt.links.new(mx.outputs['Result'], to)
        nt.links.new(out, mx.inputs['A'])
    return m
def split_top(o, frac, top_mat, bottom_mat=None, delete_top=False):
    mw = o.matrix_world; zs = [(mw @ v.co).z for v in o.data.vertices]; z0, z1 = min(zs), max(zs); cut = z0 + (z1-z0)*frac
    if delete_top:
        import bmesh
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if (mw @ f.calc_center_median()).z > cut], context='FACES')
        bm.to_mesh(o.data); bm.free(); return
    o.data.materials.append(top_mat); ti = len(o.data.materials)-1
    if bottom_mat: o.data.materials[0] = bottom_mat
    for p in o.data.polygons:
        if (mw @ p.center).z > cut: p.material_index = ti
def make(c, x):
    macro = {"gender":1.0,"age":AGE[c['age']],"muscle":.5,"weight":.5,"proportions":.5,"height":.5,"cupsize":.5,"firmness":.5,
             "race":{"asian":.45,"african":.30,"caucasian":.25}}
    macro.update(BUILD[c['build']]); macro.update(c.get('macro', {}))
    bm = HS.create_human(macro_detail_dict=macro, scale=0.1); bm.name = c['name']
    sk = c.get('skin') or ('young_african_male' if c['age']=='20-30' else 'middleage_african_male')   # 'skin': e.g. young_asian_male (fair)
    HS.set_character_skin(J('skins', sk, sk + '.mhmat'), bm, skin_type='ENHANCED_SSS')
    HS.add_builtin_rig(bm, 'game_engine')
    def add(path, kind): return HS.add_mhclo_asset(path, bm, asset_type=kind, subdiv_levels=0, material_type='MAKESKIN')
    for p, k in ((J('eyes','low-poly','low-poly.mhclo'),'Eyes'), (J('eyebrows','eyebrow001','eyebrow001.mhclo'),'Eyebrows'),
                 (J('eyelashes','eyelashes01','eyelashes01.mhclo'),'Eyelashes'), (J('teeth','teeth_base','teeth_base.mhclo'),'Teeth')): add(p, k)
    hair = HAIR.get(c['name'], 'short02')
    if hair:
        h = add(J('hair',hair,hair+'.mhclo'),'Hair'); h.data.materials[0] = tinted(h.active_material, c['name']+'.hair', *((.08, 1.25) if c['name']=='BOSS' else (.5, .16)))   # BOSS: ash grey (his photo)
    col = lin(c['topColor'])
    if c['top'] == 'tshirt':
        o = add(J('clothes','male_casualsuit06','male_casualsuit06.mhclo'),'Clothes')
        split_top(o, .56, tinted(o.active_material, c['name']+'.top', 0, 1.1, col))
    elif c.get('sleeves') == 'short':   # short-sleeve shirt: polo over the jeans
        o = add(J('clothes','male_casualsuit06','male_casualsuit06.mhclo'),'Clothes')   # its T-shirt stays under the polo, same colour: the polo is shorter and would leave a gap above the jeans
        split_top(o, .56, tinted(o.active_material, c['name']+'.under', 0, 1.1, col)); split_top(o, .6, None, delete_top=True)   # only a band at the waist
        p = add(J('clothes','namuhekam_male_polo_shirt','namuhekam_male_polo_shirt.mhclo'),'Clothes')
        p.data.materials[0] = tinted(p.active_material, c['name']+'.top', 0, 1.6, col)
    else:   # long-sleeve shirt
        o = add(J('clothes','male_casualsuit01','male_casualsuit01.mhclo'),'Clothes'); base = o.active_material
        black = c.get('pants') == 'black'
        split_top(o, .585, tinted(base, c['name']+'.top', 0, 3.4 if c['name']=='BOSS' else 1.4, col), tinted(base, c['name']+'.pants', 0, .35) if black else None)
    add(J('clothes','shoes02','shoes02.mhclo'),'Clothes')
    bm.parent.location.x = x
    return bm
import json
CH = json.loads(open(r"C:\Users\ishanka.senadeera\AppData\Local\Temp\claude\s\403188193739\scratchpad\bl\chars.json").read())
for i, c in enumerate(CH):
    if c['name'] in bpy.data.objects: continue
    make(c, 0.95*i); print('built', c['name'])
