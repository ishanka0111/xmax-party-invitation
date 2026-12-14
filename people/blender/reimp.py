import bpy
for o in list(bpy.data.objects):
    if o.name in ('UAL','Icosphere') or o.name.startswith('Mannequin'): bpy.data.objects.remove(o)
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
bpy.ops.import_scene.gltf(filepath=r"C:\Users\ishanka.senadeera\AppData\Local\Temp\claude\s\403188193739\scratchpad\dl-anim\Universal Animation Library[Standard]\Unreal-Godot\UAL1_Standard.glb")
for o in bpy.context.selected_objects:
    if o.type == 'ARMATURE': o.name = 'UAL'; o.location.x = -2
    else: o.hide_render = True; o.hide_set(True)
print(len(bpy.data.actions))
