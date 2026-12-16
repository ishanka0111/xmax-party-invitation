import bpy, os
OUT = r"D:\Xmes\xmax-party-invitation\people\models"
names = "BOSS Thilina Era Thusitha Chamod Varuna Sanjula Prasan Suraj Dineth Anurudda Duka Gayan Deshika Kalana Shamendra Eranga".split()
for o in bpy.data.objects: o.hide_render = False
res = []
for n in names:
    rig = bpy.data.objects[n+'.rig']
    if rig.animation_data: rig.animation_data.action = None
    bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True)
    for o in rig.children: o.select_set(True); o.hide_set(False)
    bpy.context.view_layer.objects.active = rig
    p = os.path.join(OUT, n.lower() + '.glb')
    bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=80,
        export_animations=(n == 'BOSS'), export_animation_mode='ACTIONS', export_morph=False, export_tangents=False, export_lights=False, export_cameras=False,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14,
        export_draco_normal_quantization=10, export_draco_texcoord_quantization=12, export_draco_generic_quantization=12)
    res.append(f"{n}:{round(os.path.getsize(p)/1024)}KB")
print(' '.join(res))
bpy.ops.wm.save_as_mainfile(filepath=r"C:\Users\ishanka.senadeera\AppData\Local\Temp\claude\s\403188193739\scratchpad\crew_final.blend", copy=True)
