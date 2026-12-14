import bpy, numpy as np
BEARD = {'Era':'short','Thusitha':'short','Chamod':'full','Varuna':'short','Sanjula':'short','Prasan':'short','Suraj':'short',
         'Dineth':'short','Anurudda':'short','Duka':'trim','Deshika':'short','Kalana':'short'}
base = bpy.data.materials['beard.gl']; bimg = bpy.data.images['beard.tint']
for kind, a in (('short', .62), ('trim', .8)):
    if 'beard_'+kind+'.gl' in bpy.data.materials: continue
    img = bimg.copy(); img.name = 'beard_'+kind+'.tint'
    px = np.empty(len(img.pixels), np.float32); img.pixels.foreach_get(px); px = px.reshape(-1,4); px[:,3] *= a
    img.pixels.foreach_set(px.ravel()); img.update()
    m = base.copy(); m.name = 'beard_'+kind+'.gl'; [n for n in m.node_tree.nodes if n.type=='TEX_IMAGE'][0].image = img
for n, k in BEARD.items():
    o = bpy.data.objects[n+'.beard']; o.data.materials[0] = bpy.data.materials['beard.gl' if k == 'full' else 'beard_'+k+'.gl']
for a in list(bpy.data.actions):
    if not a.name.startswith('MP_'): bpy.data.actions.remove(a)
print('actions', [a.name for a in bpy.data.actions])
