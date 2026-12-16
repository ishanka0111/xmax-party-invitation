# Rebuild people from the people studio (people/studio.html -> people/blender/looks.json).
# looks.json = { built: {name: look}, want: {name: look} }; everyone whose `want` differs from `built` is rebuilt from
# scratch with MPFB, exported to people/models/<name>.glb, and `built` is set to `want`.
# Run in the Blender that has the crew open (one person per run, about a minute each):
#   powershell -File bl.ps1 looks.py            -> prints who needs a rebuild
#   with NAME = 'Varuna' below                  -> rebuilds that person
# A look the studio did not change keeps the person's old recipe (hair asset, beard kind, skin, face mix);
# the height is always measured and fitted to the wanted height.
import bpy, bmesh, os, json, math, numpy as np
from mathutils import Vector, Matrix
HERE = r"D:\Xmes\xmax-party-invitation\people\blender"
LOOKS = os.path.join(HERE, 'looks.json')
def defs(f, stop):
    src = open(os.path.join(HERE, f), encoding='utf-8').read(); return src[:src.index(stop)]
if not os.path.exists(LOOKS): raise SystemExit('no looks.json yet: open people/studio.html and press Save first')
data = json.load(open(LOOKS, encoding='utf-8'))
BOSS_CUT = .1   # how much of the beard's lower part BOSS loses (0 = all of it stays)
KEYS = ['height','body','skin','hair','beard','specs','watch','earbuds','cap','outfit','sleeves','color','skinColor','face']
look = lambda d, k: (d.get(k) or {}) if k == 'face' else d.get(k)
todo = [n for n in data['want'] if any(look(data['want'][n], k) != look(data['built'].get(n, {}), k) for k in KEYS)]
NAME = ''   # who to rebuild: set by the run (empty = list who needs it)
FORCE = False   # True = rebuild NAME even if it matches (looks.ps1 -Force)
if not NAME:
    print('to rebuild:', ' '.join(todo) or 'nobody')
elif NAME not in todo and not FORCE:
    print(NAME, 'matches the model already')
elif NAME == 'Chanaka':
    # Chanaka's arm-cut T-shirt + tattoo come from chanaka.py
    print(NAME, 'is built by hand (chanaka.py): not rebuilt here')
else:
    # ---- the old recipes (crew.py make, extras.py woman, beards.py beard/specs, team.py tables) ----
    _nm = NAME
    exec(defs('team.py', 'MEN = {'), globals()); NAME = _nm
    # face shape from the studio's photo match: {axis: -1..1} -> MPFB face targets, put on every new body right after it is made
    import importlib
    TS = importlib.import_module('bl_ext.blender_org.mpfb.services.targetservice').TargetService
    if not hasattr(HS, '_plain_create'): HS._plain_create = HS.create_human
    HS.create_human = HS._plain_create
    PAIRS = {'jaw':('head-square', 'head-invertedtriangular'), 'eyebrows-trans':('eyebrows-trans-up', 'eyebrows-trans-down')}
    def face_targets(face):
        out = []
        for k, v in (face or {}).items():
            if not v: continue
            up, down = PAIRS.get(k, (k + '-incr', k + '-decr'))
            t = up if v > 0 else down
            out += [(s + t, abs(v)) for s in ('l-', 'r-')] if k.startswith('eye-') else [(t, abs(v))]
        return out
    SPECS_OLD = ['BOSS','Thilina','Dineth','Deshika','Eranga'] + SPECS
    MEN = {c['name']: c for c in json.load(open(os.path.join(HERE, 'chars.json'), encoding='utf-8'))}
    LADIES = {c['name']: c for c in json.load(open(os.path.join(HERE, 'ladies.json'), encoding='utf-8'))}
    w, b = data['want'][NAME], data['built'].get(NAME, {})   # a new person has no built look yet
    woman_ = NAME in LADIES
    old = LADIES.get(NAME) or MEN.get(NAME) or {'name':NAME, 'age':'20-30', 'build':'medium', 'top':'tshirt', 'topColor':w['color']}
    age = old.get('age', '20-30')
    same = lambda k: not FORCE and w[k] == b.get(k)   # forced: everything from the saved look

    # ---- body: height in metres, size, skin + face mix ----
    FT = {"5'5\"":1.651, "5'8\"":1.727, "5'10\"":1.778, "6'":1.829}
    BODY = {'slim':dict(weight=.32, muscle=.4), 'mid':dict(weight=.5, muscle=.5), 'fat':dict(weight=.85, muscle=.5)}
    # Sri Lankan tones (the same names as characters.js): all on MPFB's asian skin picture, warmed and darkened per tone
    # (TONE: saturation, value, colour), except dark, which keeps the african picture its people were built with
    RACE = {'dark':{'african':.6, 'asian':.3, 'caucasian':.1}, 'brown':{'asian':.55, 'african':.3, 'caucasian':.15},
            'wheat':{'asian':.6, 'african':.2, 'caucasian':.2}, 'fair':{'asian':.6, 'caucasian':.25, 'african':.15}}
    SKINR = {'dark':'african', 'brown':'asian', 'wheat':'asian', 'fair':'asian'}
    # TONE: the skin's mean colour to reach (picture values). MPFB's pictures differ a lot (middleage asian male is dark and
    # orange, 0.38 / 0.19 / 0.09; young 0.53 / 0.34 / 0.22), so each channel is scaled to the same colour, whatever the age
    TONE = {'brown':(.38, .23, .14), 'wheat':(.48, .31, .2), 'fair':(.58, .4, .29)}
    def toned(src, rgb, name):
        c = small(src); c.name = name
        px = np.empty(c.size[0] * c.size[1] * 4, np.float32); c.pixels.foreach_get(px); px = px.reshape(-1, 4)
        lum = px[:, :3] @ np.array([.2126, .7152, .0722], np.float32); m = lum > .06   # the picture's black background left out
        if m.any(): px[:, :3] = np.clip(px[:, :3] * (np.array(rgb, np.float32) / np.maximum(px[m, :3].mean(0), 1e-3)), 0, 1)
        c.pixels.foreach_set(px.ravel()); c.update(); return c
    if same('body') and not woman_:
        bb = {k: v for k, v in BUILD.get(old.get('build', 'medium'), {}).items() if k != 'height'}
        body = dict(weight=bb.get('weight', .5), muscle=bb.get('muscle', .5))
    elif same('body'): body = dict(weight=old.get('weight', .5), muscle=.45)
    else: body = BODY[w['body']]
    race = {"asian":.45, "african":.30, "caucasian":.25} if same('skin') or w['skin'] == 'dark' else RACE[w['skin']]   # dark keeps the old faces
    sex = 'female' if woman_ else 'male'
    # the skin always follows the wanted tone; a person's own MPFB skin (chars.json) stays when it is that tone
    skin = '%s_%s_%s' % ('young' if age == '20-30' else 'middleage', SKINR[w['skin']], sex)
    if old.get('skin') and not woman_ and SKINR[w['skin']] in old['skin']: skin = old['skin']
    FT_ = face_targets(data['want'][NAME].get('face'))
    if FT_:
        def _with_face(*a, **kw):
            bm = HS._plain_create(*a, **kw)
            for t, v in FT_:
                p = TS.target_full_path(t)
                if p: TS.load_target(bm, p, weight=v)
                else: print('no face target', t)
            return bm
        HS.create_human = _with_face
    macro = {"gender":0.0 if woman_ else 1.0, "age":AGE[age], "proportions":.6 if woman_ else .5, "cupsize":.5, "firmness":.5,
             "race":race, **body}
    def tall(h):   # build the bare body at macro height h, measure it (metres, barefoot), take it away again
        bm = HS.create_human(macro_detail_dict={**macro, 'height':h}, scale=0.1)
        ev = bm.evaluated_get(bpy.context.evaluated_depsgraph_get()); zs = [(bm.matrix_world @ v.co).z for v in ev.data.vertices]
        me = bm.data; bpy.data.objects.remove(bm, do_unlink=True); bpy.data.meshes.remove(me)
        return max(zs) - min(zs)
    goal = FT[w['height']]; h0, h1 = .5, (.35 if goal < 1.7 else .6); t0, t1 = tall(h0), tall(h1)
    for _ in range(3):   # secant steps to the wanted height (MPFB's height is not linear)
        if abs(t1 - goal) < .004 or t1 == t0: break
        h0, t0, h1 = h1, t1, min(1, max(0, h1 + (goal - t1) * (h1 - h0) / (t1 - t0))); t1 = tall(h1)
    macro['height'] = h1

    # ---- hair ----
    HAIRS = {'full bald':None, 'short':'short02', 'mid short':'short04', 'curly mid short':'afro01', 'mid long':'bob01',
             'curly mid long':'afro01', 'long':'long01', 'curly long':'braid01', 'ponytail':'ponytail01'}
    hair = (old.get('hair') if woman_ else HAIR.get(NAME, 'short02')) if same('hair') else HAIRS[w['hair']]
    if w['cap'] == 'cap' and hair and hair not in ('short01', 'short02', 'short03', 'short04'): hair = 'short02'   # long hair would poke through

    # ---- take the old person out, build the new one ----
    # BOSS carries the shared clips (MP_*, retarget.py): keep them while his old rig goes, export them with him again
    for a in bpy.data.actions:
        if a.name.startswith('MP_'): a.use_fake_user = True
    rig0 = bpy.data.objects.get(NAME + '.rig')
    if rig0:
        for o in list(rig0.children_recursive) + [rig0]: bpy.data.objects.remove(o, do_unlink=True)
    for o in [o for o in bpy.data.objects if o.name == NAME or o.name.startswith(NAME + '.')]: bpy.data.objects.remove(o, do_unlink=True)
    X = 30.0 + list(data['want']).index(NAME)
    long_ = w['sleeves'] == 'long'
    if woman_:
        bm = woman({'name':NAME, 'age':age, 'hair':hair or 'short02', 'topColor':w['color'], 'height':macro['height'], 'weight':body['weight']}, X)
        HS.set_character_skin(J('skins', skin, skin + '.mhmat'), bm, skin_type='ENHANCED_SSS')
        if w['outfit'] == 'frock':   # one colour from the shoulders to the knees
            o = [o for o in bm.parent.children if o.name.endswith('female_elegantsuit01')][0]
            o.data.materials[0] = o.data.materials[-1]
    else:
        c = {'name':NAME, 'age':age, 'build':'medium', 'topColor':w['color'], 'skin':skin, 'pants':old.get('pants'),
             'top':'tshirt' if (w['outfit'] == 't-shirt' and not long_) else 'shirt', 'sleeves':'long' if long_ else 'short',
             'macro':{k: v for k, v in macro.items() if k != 'gender'}}
        HAIR[NAME] = hair
        bm = make(c, X)
        # jeans.py + tops.py for this one: darker denim, plain T-shirt colour (no logo)
        for o in bm.parent.children:
            if not o.name.endswith('male_casualsuit06'): continue
            m0 = o.data.materials[0]; nt = m0.node_tree; tex = nt.nodes['diffuseTexture']
            if not [n for n in nt.nodes if n.type == 'HUE_SAT']:
                hs = nt.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Value'].default_value = .62; hs.inputs['Saturation'].default_value = 1.15
                for l in list(tex.outputs['Color'].links): to = l.to_socket; nt.links.remove(l); nt.links.new(hs.outputs['Color'], to)
                nt.links.new(tex.outputs['Color'], hs.inputs['Color'])
            if len(o.data.materials) > 1 and c['top'] == 'tshirt':
                top = o.data.materials[1]; nt = top.node_tree; tex = nt.nodes['diffuseTexture']
                for n in [n for n in nt.nodes if n.type in ('HUE_SAT','MIX') and n.name not in ('diffuseIntensity','aoMix')]: nt.nodes.remove(n)
                rgb = nt.nodes.new('ShaderNodeRGB'); col = lin(w['color']); rgb.outputs[0].default_value = (col[0]*1.25, col[1]*1.25, col[2]*1.25, 1)
                for l in list(tex.outputs['Color'].links): nt.links.remove(l)
                di = nt.nodes['diffuseIntensity']; nt.links.new(rgb.outputs[0], [i for i in di.inputs if i.type == 'RGBA'][-1])
                uv = o.data.uv_layers.active.data
                for p in o.data.polygons: p.material_index = 1 if sum(uv[li].uv.y for li in p.loop_indices)/len(p.loop_indices) > .57 else 0
        if w['beard'] != 'no beard':
            beard(NAME, BEARD[NAME] if same('beard') and NAME in BEARD else {'full':'full', 'half':'short'}[w['beard']])
            if NAME == 'BOSS':   # his photo: a short, trimmed grey goatee (the shared beard hangs low and is near-black)
                bo = bpy.data.objects[NAME + '.beard']; zs = [v.co.z for v in bo.data.vertices]; z0, z1 = min(zs), max(zs)
                bm = bmesh.new(); bm.from_mesh(bo.data)
                if BOSS_CUT: bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < z0 + (z1 - z0) * BOSS_CUT], context='VERTS')
                bm.to_mesh(bo.data); bm.free()
                for old in [m for m in bpy.data.materials if m.name.startswith(NAME + '.beard.gl')]: bpy.data.materials.remove(old)   # from an earlier run
                for old in [i for i in bpy.data.images if i.name.startswith(NAME + '.beard.grey')]: bpy.data.images.remove(old)
                g = bo.data.materials[0].copy(); g.name = NAME + '.beard.gl'; tn = [n for n in g.node_tree.nodes if n.type == 'TEX_IMAGE'][0]
                src = tn.image; px = np.empty(len(src.pixels), np.float32); src.pixels.foreach_get(px); px = px.reshape(-1, 4)
                # a new picture (a copy keeps the file path, and the exporter would read the original file)
                im = bpy.data.images.new(NAME + '.beard.grey', src.size[0], src.size[1], alpha=True); tn.image = im
                mn = px[:, :3].mean(1); gy = np.clip(mn / max(float(mn[px[:, 3] > .1].mean()), 1e-3) * .45, 0, 1)   # a salt-and-pepper grey, whatever the picture's brightness; px[:, :3] = gy[:, None] * np.array([1, .99, .97], np.float32)
                px[:, 3] *= .85; im.pixels.foreach_set(px.ravel()); im.update(); bo.data.materials[0] = g
    rig = bpy.data.objects[NAME + '.rig']
    if w['specs'] == 'specs': specs(NAME)

    # ---- small things: watch, earbuds, cap / hat ----
    def mat(name, rgb, rough=.4, metal=0., glow=None):
        m = bpy.data.materials.get(name)
        if m: return m
        m = bpy.data.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']
        p.inputs['Base Color'].default_value = (*rgb, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
        if glow: p.inputs['Emission Color'].default_value = (*glow, 1); p.inputs['Emission Strength'].default_value = 1.5
        return m
    def bound(o, bone):
        o.parent = rig; o.matrix_parent_inverse = rig.matrix_world.inverted()
        vg = o.vertex_groups.new(name=bone); vg.add(range(len(o.data.vertices)), 1.0, 'REPLACE')
        md = o.modifiers.new('Armature', 'ARMATURE'); md.object = rig
    def thing(name, fill, mats, bone):
        me = bpy.data.meshes.new(name); bm2 = bmesh.new(); fill(bm2); bm2.to_mesh(me); bm2.free()
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
        for m in mats: me.materials.append(m)
        bound(o, bone); return o
    body_o = bpy.data.objects[NAME]
    ev = body_o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    V = np.array([tuple(body_o.matrix_world @ v.co) for v in ev.data.vertices])
    bone = lambda n: rig.matrix_world @ rig.data.bones[n].head_local
    if w['watch'] != 'no watch':
        hand, elbow = bone('hand_l'), bone('lowerarm_l'); ax = (hand - elbow).normalized(); c0 = hand - ax * .035
        d = V - np.array(c0); along = d @ np.array(ax); near = (np.abs(along) < .012) & (np.linalg.norm(d - np.outer(along, ax), axis=1) < .06)   # this wrist only
        rad = np.linalg.norm(d[near] - np.outer(along[near], ax), axis=1); r = (np.percentile(rad, 90) if near.any() else .03) + .003
        q = ax.to_track_quat('Z', 'Y'); M = Matrix.Translation(c0) @ q.to_matrix().to_4x4()
        smart = w['watch'] == 'smart watch'
        def fill(bm2):
            band = bmesh.ops.create_cone(bm2, cap_ends=False, segments=20, radius1=r, radius2=r, depth=.018)['verts']
            bmesh.ops.transform(bm2, matrix=M, verts=band)
            face = bmesh.ops.create_cube(bm2, size=1)['verts'] if smart else bmesh.ops.create_cone(bm2, cap_ends=True, segments=20, radius1=.017, radius2=.017, depth=.008)['verts']
            S = Matrix.Diagonal((.034, .011, .04, 1)) if smart else (Matrix.Rotation(math.pi/2, 4, 'X'))
            up = (q @ Vector((0, 1, 0))).normalized()   # the back of the wrist
            bmesh.ops.transform(bm2, matrix=Matrix.Translation(c0 + up * (r + .004)) @ q.to_matrix().to_4x4() @ S, verts=face)
            fs = set(face)
            for f in bm2.faces: f.material_index = 1 if f.verts[0] in fs else 0
        thing(NAME + '.watch', fill, [mat('watchband.gl', (.02, .02, .022), .6), mat('watchsmart.gl', (.01, .01, .015), .2, glow=(.05, .25, .35)) if smart
              else mat('watchface.gl', (.75, .62, .35), .25, 1.)], 'lowerarm_l')
    if w['earbuds'] == 'earbuds':
        H = bone('head'); band = V[(V[:, 2] > H.z + .02) & (V[:, 2] < H.z + .09) & (np.abs(V[:, 1] - H.y) < .035)]
        if len(band):
            def fill(bm2):
                for e in (band[band[:, 0].argmax()], band[band[:, 0].argmin()]):
                    sg = 1 if e[0] > H.x else -1; p = Vector(e) + Vector((sg * .004, -.006, 0))
                    bud = bmesh.ops.create_uvsphere(bm2, u_segments=10, v_segments=6, radius=.0085)['verts']; bmesh.ops.translate(bm2, vec=p, verts=bud)
                    stem = bmesh.ops.create_cone(bm2, cap_ends=True, segments=8, radius1=.003, radius2=.003, depth=.022)['verts']
                    bmesh.ops.translate(bm2, vec=p + Vector((0, -.002, -.014)), verts=stem)
            thing(NAME + '.earbuds', fill, [mat('earbuds.gl', (.92, .92, .93), .25)], 'head')
    if w['cap'] == 'cap':
        eyes = [o for o in rig.children if o.name.endswith('low-poly')][0]
        ez = max((eyes.matrix_world @ v.co).z for v in eyes.data.vertices)
        sk = V[V[:, 2] > ez + .01]; lo, hi = sk.min(0), sk.max(0); cx, cy = (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2
        base = ez + .03; rx, ry, rz = (hi[0] - lo[0]) / 2 * 1.08, (hi[1] - lo[1]) / 2 * 1.08, (hi[2] - base) * 1.1
        def fill(bm2):
            dome = bmesh.ops.create_uvsphere(bm2, u_segments=28, v_segments=14, radius=1)['verts']
            bmesh.ops.delete(bm2, geom=[v for v in dome if v.co.z < -.02], context='VERTS')
            bmesh.ops.transform(bm2, matrix=Matrix.Translation((cx, cy, base)) @ Matrix.Diagonal((rx, ry, rz, 1)), verts=list(bm2.verts))
            # the brim: a curved band out in front of the forehead (the face looks to -y), from the rim of the dome
            n = 14; ins, outs = [], []
            for i in range(n + 1):
                a = math.pi * (1.12 + .76 * i / n); ca, sa = math.cos(a), math.sin(a)
                ins.append(bm2.verts.new((cx + rx * ca, cy + ry * sa, base + .002)))
                outs.append(bm2.verts.new((cx + rx * 1.02 * ca, cy + ry * sa - ry * .75 * max(0, -sa), base - .012 * max(0, -sa))))
            for i in range(n): bm2.faces.new((ins[i], ins[i + 1], outs[i + 1], outs[i]))
            for f in bm2.faces: f.smooth = True
        thing(NAME + '.cap', fill, [mat('cap.gl', (.012, .014, .03), .75)], 'head')
    elif w['cap'] == 'hat':
        HS.add_mhclo_asset(J('clothes', 'fedora01', 'fedora01.mhclo'), bm, asset_type='Clothes', subdiv_levels=0, material_type='MAKESKIN')

    # ---- export, then remember what was built ----
    exec(defs('export.py', 'for n, a in NAMES'), globals())
    _conv = convert
    # the skin: MPFB's skin node group is shared by everyone, so its picture is not this person's: use the chosen skin's own picture
    _mh = J('skins', skin, skin + '.mhmat')
    _png = os.path.join(os.path.dirname(_mh), [l.split(None, 1)[1].strip() for l in open(_mh, encoding='utf-8') if l.startswith('diffuseTexture ')][0])
    def convert(m):
        if m.name.endswith('.gl'): return m
        if [n for n in m.node_tree.nodes if n.type == 'GROUP' and n.node_tree and any(x.type == 'TEX_IMAGE' for x in n.node_tree.nodes)]:
            src = bpy.data.images.load(_png, check_existing=True)
            sc = w.get('skinColor')   # the skin colour from their photo (people/studio.html), as a picture colour
            if sc:
                return pbr(m.name + '.gl', toned(src, tuple(int(sc[i:i + 2], 16) / 255 for i in (1, 3, 5)), NAME + '.skin.photo'), rough=.55)
            if w['skin'] in TONE:   # MPFB's asian skin is light: warm it to the Sri Lankan tone
                return pbr(m.name + '.gl', toned(src, TONE[w['skin']], NAME + '.skin.' + w['skin']), rough=.55)
            return pbr(m.name + '.gl', small(src), rough=.55)
        return _conv(m)
    if NAME == 'BOSS': bpy.data.objects[NAME + '.rig'].animation_data_create()   # the clips go out with him
    kb = round(export(NAME, NAME == 'BOSS') / 1024)
    HS.create_human = HS._plain_create   # back to MPFB's own, for any other script run in this Blender
    data['built'][NAME] = dict(w)
    open(LOOKS, 'w', encoding='utf-8').write(json.dumps(data, indent=1, ensure_ascii=False))
    print(NAME, kb, 'KB', 'height %.3f' % t1, 'goal %.3f' % goal)
