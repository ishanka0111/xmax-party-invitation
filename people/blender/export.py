NAMES = [(n, False) for n in "Thilina Era Thusitha Chamod Varuna Sanjula Prasan Suraj Dineth Anurudda Duka Gayan Deshika Kalana Shamendra Eranga".split()]
import bpy, numpy as np, os
OUT = r"D:\Xmes\xmax-party-invitation\people\models"
os.makedirs(OUT, exist_ok=True)
def ov(o): return bpy.context.temp_override(object=o, active_object=o, selected_objects=[o], selected_editable_objects=[o])
def node(m, t): return [n for n in m.node_tree.nodes if n.type == t]
def small(img, size=1024):
    c = img.copy(); c.name = img.name + '.web'
    if max(c.size) > size: c.scale(size, size)
    return c
def baked(img, sat=1.0, val=1.0, mult=(1,1,1), name='x'):
    c = small(img); c.name = name
    px = np.empty(c.size[0]*c.size[1]*4, np.float32); c.pixels.foreach_get(px); px = px.reshape(-1,4)
    rgb = px[:,:3]; lum = (rgb @ np.array([.2126,.7152,.0722],np.float32))[:,None]
    rgb = lum + (rgb - lum) * sat; rgb = rgb * val * np.array(mult, np.float32)
    px[:,:3] = np.clip(rgb, 0, 1); c.pixels.foreach_set(px.ravel()); c.update(); return c
def pbr(name, img=None, color=(1,1,1), alpha=False, rough=.8):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rough; b.inputs['Base Color'].default_value = (*color, 1)
    if img:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if alpha: nt.links.new(t.outputs['Alpha'], b.inputs['Alpha']); m.blend_method = 'CLIP' if hasattr(m,'blend_method') else None
    return m
def convert(m):
    """MPFB material -> simple glTF material (tints baked into the picture)"""
    nt = m.node_tree
    g = [n for n in node(m,'GROUP') if n.node_tree and any(x.type=='TEX_IMAGE' for x in n.node_tree.nodes)]
    if g:   # skin
        img = [x for x in g[0].node_tree.nodes if x.type=='TEX_IMAGE' and x.name=='DiffuseTexture'][0].image
        return pbr(m.name+'.gl', small(img), rough=.55)
    tex = nt.nodes.get('diffuseTexture'); img = tex.image if tex else None
    rgb = node(m,'RGB'); hs = node(m,'HUE_SAT'); mx = [n for n in node(m,'MIX') if n.name not in ('diffuseIntensity','aoMix')]
    alpha = any(k in m.name for k in ('hair','eyebrow','eyelash','short0','low-poly'))
    if rgb: return pbr(m.name+'.gl', None, tuple(rgb[0].outputs[0].default_value)[:3], rough=.9)
    if hs:
        mult = tuple(mx[0].inputs['B'].default_value)[:3] if mx else (1,1,1)
        return pbr(m.name+'.gl', baked(img, hs[0].inputs['Saturation'].default_value, hs[0].inputs['Value'].default_value, mult, m.name+'.tint'), alpha=alpha)
    return pbr(m.name+'.gl', small(img) if img else None, alpha=alpha)
def export(name, anim):
    rig = bpy.data.objects[name + '.rig']; rig.location = (0,0,0)
    for o in list(rig.children):
        if 'teeth' in o.name: bpy.data.objects.remove(o); continue
        if o.data.shape_keys:
            with ov(o): bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
        for md in list(o.modifiers):
            if md.type == 'MASK':
                with ov(o): bpy.ops.object.modifier_apply(modifier=md.name)
        cache = {}
        for i, m in enumerate(o.data.materials):
            if m is None: continue
            if m.name not in cache: cache[m.name] = convert(m)
            o.data.materials[i] = cache[m.name]
    bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True)
    for o in rig.children: o.select_set(True)
    bpy.context.view_layer.objects.active = rig
    if anim:
        rig.animation_data.action = None
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name.lower() + '.glb'), export_format='GLB', use_selection=True,
        export_image_format='WEBP', export_image_quality=80, export_animations=anim, export_animation_mode='ACTIONS',
        export_apply=False, export_morph=False, export_skins=True, export_def_bones=True, export_texcoords=True, export_normals=True,
        export_tangents=False, export_extras=False, export_lights=False, export_cameras=False, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=12, export_draco_generic_quantization=12)
    return os.path.getsize(os.path.join(OUT, name.lower() + '.glb'))
for n, a in NAMES: print(n, round(export(n, a)/1024), 'KB')
