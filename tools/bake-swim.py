"""Blender 5: retarget Meshy Swim Forward (569) to Mirewild's rest pose.
Run in the game root with blender -b --factory-startup -P tools/bake-swim.py -- SOURCE.glb OUTPUT.blend
The animation is in place. Only the joint samples go in the client.
"""
import bpy
import json
import sys
import tempfile
from pathlib import Path
from math import pi
from mathutils import Quaternion

source, output = map(Path, sys.argv[sys.argv.index('--')+1:])
assert bpy.app.background and not bpy.data.filepath, 'Use a fresh background session'
scene = bpy.context.scene
scene.render.fps = 24
print('Starting scene:', [(ob.name, ob.type) for ob in scene.objects])
def load(path):
    bpy.ops.import_scene.gltf(filepath=str(path.resolve()))
    return next(ob for ob in bpy.context.selected_objects if ob.type == 'ARMATURE')

donor = load(source)
clip = donor.animation_data.action
assert clip.name.startswith('Swim_Forward') and clip.frame_range[:] == (0,108)
target = load(Path('ape/art/hero/ape.glb'))
# Record absolute segment orientations, preserving the donor's axial rotation
# but correcting for different bone rolls, rest angles and target proportions.
axes = Quaternion((1,0,0), -pi/2)
chest = Quaternion((1,0,0), 1.18)
tracks = {}
for side,label in [('l','Left'),('r','Right')]:
    for dst,src,end in [('upperarm','Arm','ForeArm'),('lowerarm','ForeArm','Hand'),
                        ('hand','Hand','HandMiddle1'),('thigh','UpLeg','Leg'),
                        ('calf','Leg','Foot'),('foot','Foot','ToeBase')]:
        name = dst+'_'+side
        following = {'upperarm':'lowerarm','lowerarm':'hand','hand':'middle_01',
                     'thigh':'calf','calf':'foot','foot':'ball'}[dst]+'_'+side
        v = target.data.bones[following].head_local - target.data.bones[name].head_local
        bone = donor.pose.bones['mixamorig:'+label+src]
        tip = donor.pose.bones['mixamorig:'+label+end]
        tracks[name] = (v.normalized(), bone, tip)

def capture(frame):
    scene.frame_set(frame)
    pose = {}
    for name,(v,b,tip) in tracks.items():
        q = b.matrix.to_quaternion() @ b.bone.matrix_local.to_quaternion().inverted()
        direction = (tip.head - b.head).normalized()
        pose[name] = (q @ v).rotation_difference(direction) @ q
    return pose

# Average the two takes and cross the end seam with the same cyclic tangents.
keys = []
for f in range(0,54,2):
    a,b = capture(f),capture(f+54)
    keys.append({name:q.slerp(b[name],.5) for name,q in a.items()})
# Keep an editable action on the actual ape. Remove the source from the file
# by saving only the target collection. The current Blender file stays open.
scene.frame_start = 1
scene.frame_end = len(keys)+1
collection = bpy.data.collections.new('Mirewild · Breaststroke')
scene.collection.children.link(collection)
for obj in [target,*target.children_recursive]:
    collection.objects.link(obj)
    for c in list(obj.users_collection):
        if c!=collection: c.objects.unlink(obj)
    if 'FishermansHat' in obj.name: obj.hide_render = obj.hide_viewport = True
for o in scene.objects:
    if collection not in o.users_collection[:]: o.hide_render = o.hide_viewport = True

def setkey(name,q,f):
    p = target.pose.bones[name]
    q = p.bone.matrix_local.to_quaternion().inverted() @ q @ p.bone.matrix_local.to_quaternion()
    if p.rotation_quaternion.dot(q)<0: q.negate()
    p.rotation_quaternion = q
    p.keyframe_insert(data_path='rotation_quaternion',frame=f,group=name)

data = []
for f,row in enumerate(keys+[keys[0]],1):
    for name,fraction in [('spine_01',.43),('spine_03',.36),('spine_05',.21),('neck_01',-.4),('head',-.44)]:
        setkey(name, Quaternion((1,0,0),fraction*1.18),f)
    packed = []
    for name,q in row.items():
        parent = target.data.bones[name].parent.name
        prev = row.get(parent, chest if parent.startswith('clavicle') else Quaternion())
        setkey(name, prev.inverted() @ q, f)
        # Runtime Rig.apply composes model-space rotations by premultiplying.
        d = axes @ q @ prev.inverted() @ axes.inverted()
        if d.w < 0: d.negate()
        packed.extend(round(x*32767) for x in (d.x,d.y,d.z,d.w))
    if f<=len(keys): data.append(packed)

target.animation_data.action.name = 'Mirewild · Swim in place'
scene.frame_set(10)
bpy.ops.object.select_all(action='DESELECT')
target.select_set(True)
bpy.context.view_layer.objects.active = target
# Reopen only the target in a clean document, without the donor's geometry or tracks.
with tempfile.TemporaryDirectory() as folder:
    path = str(Path(folder)/'target.blend')
    bpy.data.libraries.write(path, {collection})
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with bpy.data.libraries.load(path, link=False) as (src,dst):
        dst.collections = src.collections
    scene = bpy.context.scene
    scene.collection.children.link(dst.collections[0])
    scene.frame_end = len(keys)
    scene.render.fps = 24
    scene.frame_set(10)
    target = next(o for o in scene.objects if o.type=='ARMATURE')
    target.select_set(True)
    bpy.context.view_layer.objects.active = target
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view = area.spaces.active
            view.overlay.show_overlays = False
            view.region_3d.view_location = (0,0,1)
            view.region_3d.view_distance = 3.6
    bpy.ops.file.pack_all()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(output.resolve()),compress=True)
js = '// Generated by tools/bake-swim.py from Meshy Swim Forward. Signed XYZW samples.\n'
js += 'export const joints='+json.dumps(list(tracks))+'\n'
js += 'export const stroke=[\n'+',\n'.join(json.dumps(k,separators=(',',':')) for k in data)+'\n]\n'
Path('ape/swim-clip.js').write_text(js)
print(len(data),'keys for',len(tracks),'joints,',len(js),'bytes')
