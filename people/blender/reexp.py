import bpy, os
for a in list(bpy.data.actions):
    if not a.name.startswith('MP_'): bpy.data.actions.remove(a)
for o in list(bpy.data.objects):
    if o.name == 'UAL' or o.name.startswith(('Mannequin','Icosphere')): bpy.data.objects.remove(o)
rig = bpy.data.objects['BOSS.rig']
bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True)
for o in rig.children: o.select_set(True)
bpy.context.view_layer.objects.active = rig
p = r"D:\Xmes\xmax-party-invitation\people\models\boss.glb"
bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=80,
    export_animations=True, export_animation_mode='ACTIONS', export_morph=False, export_tangents=False, export_lights=False, export_cameras=False, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=12, export_draco_generic_quantization=12)
print(round(os.path.getsize(p)/1024), 'KB', [a.name for a in bpy.data.actions])
