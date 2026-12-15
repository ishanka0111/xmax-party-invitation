# The anonymous extras (no names, no real faces): DJ, two sleepers, one person per washroom, the two Mic Tyson elves.
# Same MPFB recipe as crew.py (game_engine rig, so BOSS's clips drive them too), exported like export.py, no animations.
# Run in the Blender that has the crew open:  powershell -File bl.ps1 extras.py
import bpy, os
HERE = r"D:\Xmes\xmax-party-invitation\people\blender"
def defs(f, stop):   # the helper functions of crew.py / export.py, without their build / export loops
    src = open(os.path.join(HERE, f), encoding='utf-8').read(); return src[:src.index(stop)]
exec(defs('crew.py', 'import json'), globals())
exec(defs('export.py', 'for n, a in NAMES'), globals())

def woman(c, x):
    macro = {"gender":0.0, "age":AGE[c['age']], "muscle":.45, "weight":c.get('weight', .5), "proportions":.6, "height":c.get('height', .45),
             "cupsize":.5, "firmness":.5, "race":{"asian":.45, "african":.30, "caucasian":.25}}
    bm = HS.create_human(macro_detail_dict=macro, scale=0.1); bm.name = c['name']
    young = c['age'] == '20-30'
    HS.set_character_skin(J('skins', ('young' if young else 'middleage') + '_african_female', ('young' if young else 'middleage') + '_african_female.mhmat'), bm, skin_type='ENHANCED_SSS')
    HS.add_builtin_rig(bm, 'game_engine')
    def add(path, kind): return HS.add_mhclo_asset(path, bm, asset_type=kind, subdiv_levels=0, material_type='MAKESKIN')
    for p, k in ((J('eyes','low-poly','low-poly.mhclo'),'Eyes'), (J('eyebrows','eyebrow001','eyebrow001.mhclo'),'Eyebrows'),
                 (J('eyelashes','eyelashes01','eyelashes01.mhclo'),'Eyelashes'), (J('teeth','teeth_base','teeth_base.mhclo'),'Teeth')): add(p, k)
    h = add(J('hair', c['hair'], c['hair']+'.mhclo'), 'Hair'); h.data.materials[0] = tinted(h.active_material, c['name']+'.hair', .5, .14)
    # dress code for the ladies: red (or black) blouse, black skirt
    o = add(J('clothes','female_elegantsuit01','female_elegantsuit01.mhclo'), 'Clothes'); base = o.active_material
    split_top(o, .6, tinted(base, c['name']+'.top', 0, 1.3, lin(c['topColor'])), tinted(base, c['name']+'.skirt', 0, .3))
    add(J('clothes','shoes05','shoes05.mhclo'), 'Clothes')
    bm.parent.location.x = x
    return bm

def man(c, x):
    bm = make(c, x)
    if c.get('pants'):   # elves: red trousers under the green top
        o = [ch for ch in bm.parent.children if ch.name.endswith('male_casualsuit06')][0]
        o.data.materials[0] = tinted(o.data.materials[0], c['name']+'.pants', 0, 1.1, lin(c['pants']))
    if c.get('fedora'):
        def add(path, kind): return HS.add_mhclo_asset(path, bm, asset_type=kind, subdiv_levels=0, material_type='MAKESKIN')
        add(J('clothes','fedora01','fedora01.mhclo'), 'Clothes')
    return bm

EXTRAS = [
  ('man',   {'name':'X_DJ',     'build':'medium',     'age':'20-30', 'top':'tshirt', 'topColor':'#121216', 'fedora':True}),
  ('woman', {'name':'X_Sleep1', 'age':'20-30', 'hair':'ponytail01', 'topColor':'#B3122A'}),
  ('man',   {'name':'X_Sleep2', 'build':'medium-big', 'age':'30-40', 'top':'tshirt', 'topColor':'#1D4ED8'}),
  ('man',   {'name':'X_WashM',  'build':'tall-slim',  'age':'30-40', 'top':'shirt',  'topColor':'#101014', 'sleeves':'long'}),
  ('woman', {'name':'X_WashF',  'age':'30-40', 'hair':'bob02', 'topColor':'#141418'}),
  ('man',   {'name':'X_Elf1',   'build':'medium',     'age':'20-30', 'top':'tshirt', 'topColor':'#1F8A3A', 'pants':'#B3122A'}),
  ('man',   {'name':'X_Elf2',   'build':'short',      'age':'20-30', 'top':'tshirt', 'topColor':'#1F8A3A', 'pants':'#B3122A'}),
  # the Trio: three guys who do everything in sync, same navy T-shirt, different builds
  ('man',   {'name':'X_Trio1',  'build':'tall-slim',  'age':'20-30', 'top':'tshirt', 'topColor':'#1E2F6B'}),
  ('man',   {'name':'X_Trio2',  'build':'medium-big', 'age':'30-40', 'top':'tshirt', 'topColor':'#1E2F6B'}),
  ('man',   {'name':'X_Trio3',  'build':'short',      'age':'20-30', 'top':'tshirt', 'topColor':'#1E2F6B'}),
]
FILE = {'X_DJ':'extra-dj', 'X_Sleep1':'extra-sleep1', 'X_Sleep2':'extra-sleep2', 'X_WashM':'extra-washm', 'X_WashF':'extra-washf', 'X_Elf1':'extra-elf1', 'X_Elf2':'extra-elf2', 'X_Trio1':'extra-trio1', 'X_Trio2':'extra-trio2', 'X_Trio3':'extra-trio3'}
for i, (kind, c) in enumerate(EXTRAS):
    if c['name'] + '.rig' not in bpy.data.objects: (woman if kind == 'woman' else man)(c, -1.0 - 0.95*i)
out = []
for _, c in EXTRAS:   # only the ones not exported yet: exporting twice would lose the pictures (materials already converted)
    n = c['name']
    if os.path.exists(os.path.join(OUT, FILE[n] + '.glb')): continue
    size = export(n, False)
    os.replace(os.path.join(OUT, n.lower() + '.glb'), os.path.join(OUT, FILE[n] + '.glb'))
    out.append(f"{FILE[n]}:{round(size/1024)}KB")
print(' '.join(out))
