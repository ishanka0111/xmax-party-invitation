TARGET = "BOSS.rig"
import bpy, mathutils
from mathutils import Matrix, Quaternion, Vector
CLIPS = {'Idle':'Idle_Loop','Walk':'Walk_Loop','WalkFormal':'Walk_Formal_Loop','Dance':'Dance_Loop','Sit':'Sitting_Idle_Loop',
         'SitTalk':'Sitting_Talking_Loop','Talk':'Idle_Talking_Loop','Interact':'Interact','SitDown':'Sitting_Enter','StandUp':'Sitting_Exit'}
MAP = {'Root':'root','head':'Head'}
src = bpy.data.objects['UAL']; tgt = bpy.data.objects[TARGET]
sb, tb = src.data.bones, tgt.data.bones
pairs = [(b.name, MAP.get(b.name, b.name)) for b in tb if MAP.get(b.name, b.name) in sb]
order = [b.name for b in tb]  # parents come first in Blender's bone list
Ws, Wt = src.matrix_world.to_3x3(), tgt.matrix_world.to_3x3()
def rest_rot(arm, W, b): return (W @ arm.data.bones[b].matrix_local.to_3x3()).normalized()
ref = {}
for t, s in pairs:
    tr = rest_rot(tgt, Wt, t); sr = rest_rot(src, Ws, s)
    td = (tr @ Vector((0,1,0))).normalized(); sd = (sr @ Vector((0,1,0))).normalized()
    limb = any(k in t for k in ('clavicle','arm','hand','thumb','index','middle','ring','pinky','thigh','calf','foot','ball'))
    sw = td.rotation_difference(sd).to_matrix() if limb else Matrix.Identity(3)
    ref[t] = (sr.inverted() @ sw @ tr)          # target rest in source frame (T-pose)
src_pelvis_h = (src.matrix_world @ sb['pelvis'].head_local).z; tgt_pelvis_h = (tgt.matrix_world @ tb['pelvis'].head_local).z
k = tgt_pelvis_h / src_pelvis_h
src.animation_data_create(); tgt.animation_data_create()
mapped = dict(pairs); sc = bpy.context.scene
for o in sc.objects: 
    if o.type == 'ARMATURE' and o not in (src, tgt): o.data.pose_position = 'REST'
made = []
for n in CLIPS:
    if 'MP_'+n in bpy.data.actions: bpy.data.actions.remove(bpy.data.actions['MP_'+n])
for name, clip in CLIPS.items():
    act = bpy.data.actions[clip]; src.animation_data.action = act
    f0, f1 = int(act.frame_range[0]), int(act.frame_range[1])
    out = bpy.data.actions.new('MP_' + name); out.use_fake_user = True; tgt.animation_data.action = out
    for pb in tgt.pose.bones: pb.rotation_mode = 'QUATERNION'
    pelvis_rest = src.matrix_world @ sb['pelvis'].head_local
    for f in range(f0, f1+1):
        sc.frame_set(f)
        M = {}
        for bn in order:
            bone = tb[bn]; rest = bone.matrix_local
            if bone.parent:
                P = M[bone.parent.name]; prest = bone.parent.matrix_local
                base = P @ prest.inverted() @ rest
            else: base = rest.copy()
            if bn in mapped:
                spb = src.pose.bones[mapped[bn]]
                sw = (Ws @ spb.matrix.to_3x3()).normalized()
                desired = Wt.inverted() @ (sw @ ref[bn])
                Mb = desired.to_4x4(); Mb.translation = base.translation
                if bn == 'pelvis':
                    d = (src.matrix_world @ spb.head) - pelvis_rest
                    Mb.translation = base.translation + Wt.inverted() @ (d * k)
            else: Mb = base
            M[bn] = Mb
            basis = (base.inverted() @ Mb) if True else None
            pb = tgt.pose.bones[bn]
            loc, rot, _ = basis.decompose()
            pb.rotation_quaternion = rot; pb.keyframe_insert('rotation_quaternion', frame=f - f0 + 1, group=bn)
            if bn == 'pelvis': pb.location = loc; pb.keyframe_insert('location', frame=f - f0 + 1, group=bn)
    made.append((name, f1 - f0 + 1))
for o in sc.objects:
    if o.type == 'ARMATURE': o.data.pose_position = 'POSE'
src.animation_data.action = None
print(made)
