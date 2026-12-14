import bpy
for i in bpy.data.images:
    if i.name.startswith('beard') or i.name.endswith('.tint'):
        i.filepath_raw = ''; i.pack(); print('packed', i.name)
