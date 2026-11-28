"""Render an original tabletop Bruiser in Blender, offline. No runtime dependency."""
import bpy, math, os, sys
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

out = sys.argv[sys.argv.index("--")+1] if "--" in sys.argv else "/tmp/bruiser.png"
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

def mat(name, rgb, metallic=0, rough=.5):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*rgb,1)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*rgb,1)
    p.inputs['Metallic'].default_value=metallic
    p.inputs['Roughness'].default_value=rough
    return m

steel=mat('Ivory steel',(.55,.60,.59),.55,.36)
edge=mat('Bright forged edges',(.78,.79,.70),.65,.30)
dark=mat('Dark forged steel',(.105,.13,.15),.35,.52)
gold=mat('Antique brass',(.61,.37,.105),.6,.34)
blue=mat('Slate blue enamel',(.065,.20,.29),.15,.50)
red=mat('Rust red wool',(.31,.067,.042),0,.83)
leather=mat('Leather',(.13,.07,.04),0,.77)
black=mat('Visor shadow',(.018,.025,.029),0,.7)

def finish(o,m,name,bevel=0):
    o.name=name
    o.data.materials.append(m)
    if bevel:
        b=o.modifiers.new('Hand finished edges','BEVEL'); b.width=bevel; b.segments=3
        if hasattr(o.data,'use_auto_smooth'): o.data.use_auto_smooth=True
        n=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return o

def box(name,loc,dim,m,bevel=.04,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    o=bpy.context.object; o.dimensions=dim
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler=rot
    return finish(o,m,name,bevel)

def ell(name,loc,scale,m,segments=20,rings=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,location=loc)
    o=bpy.context.object; o.scale=scale
    for p in o.data.polygons:p.use_smooth=True
    return finish(o,m,name)

def prism(name,poly,y,depth,m,bevel=.025):
    # Polygon is in the X/Z plane, with front at negative Y.
    n=len(poly)
    v=[(x,y+d,z) for d in (-depth/2,depth/2) for x,z in poly]
    f=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    f += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(v,[],f);mesh.update()
    o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active=o;o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT');o.select_set(False)
    return finish(o,m,name,bevel)

# Squat silhouette, broad boots, tapered cuirass, large closed helm.
for sign in (-1,1):
    x=.32*sign
    box('Sabaton',(x,-.07,.14),(.40,.55,.28),dark,.075)
    box('Toe armor',(x,-.23,.20),(.38,.30,.19),steel,.06)
    box('Greave',(x,.015,.43),(.32,.32,.39),steel,.065,rot=(0,sign*.07,0))
    ell('Knee plate',(x,-.19,.62),(.18,.10,.15),edge)
    box('Thigh',(x*.84,.035,.79),(.34,.34,.39),dark,.05)
box('Pelvis',(0,.03,.91),(.68,.43,.30),leather,.075)
prism('Wool tabard',[(-.22,1.13),(.22,1.13),(.17,.66),(0,.59),(-.17,.66)],-.26,.065,blue)
prism('Mantle',[(-.58,1.65),(.58,1.65),(.64,.77),(.35,.65),(0,.76),(-.35,.65),(-.64,.77)],.25,.12,red,.07)
ell('Padded torso',(0,.02,1.28),(.48,.31,.48),dark)
prism('Cuirass',[(-.44,1.60),(-.50,1.40),(-.30,1.02),(.30,1.02),(.50,1.40),(.44,1.60),(0,1.71)],-.21,.22,steel,.07)
prism('Blue chest inset',[(-.20,1.50),(.20,1.50),(.17,1.17),(0,1.09),(-.17,1.17)],-.36,.04,blue)
box('Belt',(0,-.04,1.00),(.73,.49,.13),leather,.035)
box('Buckle',(0,-.31,1.00),(.18,.06,.16),gold,.028)
for sign in (-1,1):
    x=sign*.55
    ell('Layered pauldron',(x,.02,1.55),(.32,.32,.26),dark)
    ell('Shoulder shell',(x,-.02,1.62),(.31,.32,.20),steel)
    ell('Shoulder trim',(x,-.17,1.65),(.25,.16,.12),edge)
    box('Upper arm',(sign*.64,.01,1.30),(.29,.32,.37),dark,.06)
    box('Gauntlet',(sign*.68,-.13,1.03),(.30,.34,.32),steel,.065,rot=(.3,0,0))
# Oversized helmet and a simple T-shaped dark visor.
ell('Helmet',(0,-.015,1.99),(.365,.335,.38),steel,32,16)
box('Helmet lower rim',(0,-.035,1.79),(.57,.52,.22),dark,.09)
prism('Face plate',[(-.27,2.07),(.27,2.07),(.26,1.82),(0,1.72),(-.26,1.82)],-.30,.13,steel,.045)
box('Eye slit',(0,-.382,2.045),(.48,.045,.075),black,.016)
box('Vertical visor',(0,-.383,1.94),(.080,.05,.19),black,.01)
box('Brow ridge',(0,-.39,2.12),(.49,.07,.055),edge,.02)
ell('Helm crest',(0,.02,2.24),(.12,.29,.10),gold)
# Shield, built as three concentric sculpted layers; no team color baked in.
cx=-.60
poly=[(-.39,1.41),(0,1.55),(.39,1.41),(.35,.93),(.19,.76),(0,.65),(-.19,.76),(-.35,.93)]
def shield(scale):
    return [(cx+x*scale,1.10+(z-1.10)*scale) for x,z in poly]
prism('Shield rim',shield(1),-.48,.16,gold,.045)
prism('Shield enamel',shield(.83),-.595,.10,blue,.025)
box('Shield emblem vertical',(cx,-.665,1.11),(.075,.045,.48),edge,.015)
box('Shield emblem horizontal',(cx,-.665,1.15),(.29,.045,.075),edge,.015)
ell('Shield boss',(cx,-.70,1.15),(.11,.075,.11),gold)
# Compact stylized fantasy prop, held at the opposite side.
box('Grip',(.72,-.19,.88),(.12,.12,.30),leather,.025,rot=(0,-.27,0))
box('Guard',(.76,-.19,.78),(.33,.12,.09),gold,.025,rot=(0,-.27,0))
prism('Blade',[(.72,.76),(.84,.80),(1.03,.25),(.98,.13),(.85,.23)],-.19,.085,edge,.02)

# Studio lighting; transparent background and fixed foot anchor.
def area(name,loc,energy,color,size):
    bpy.ops.object.light_add(type='AREA',location=loc)
    o=bpy.context.object;o.name=name;o.data.energy=energy;o.data.color=color;o.data.shape='DISK';o.data.size=size
    o.rotation_euler=(Vector((0,0,1.15))-o.location).to_track_quat('-Z','Y').to_euler()
area('Key',(-3,-4,6),650,(1,.87,.69),4)
area('Fill',(4,-3,3),400,(.70,.83,1),3)
area('Rim',(0,3,5),600,(1,.78,.52),3)
scene=bpy.context.scene
scene.world.color=(.22,.22,.22)
scene.render.engine='CYCLES'
scene.cycles.samples=128
scene.cycles.use_denoising=False
scene.render.resolution_x=192;scene.render.resolution_y=224;scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='Standard'
bpy.ops.object.camera_add()
cam=bpy.context.object
direction=Vector((3,-7,3.6)).normalized()
cam.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=3.0
scene.camera=cam
# Shift camera center to make ground origin map to (96,192) exactly.
cam.location=direction*8+Vector((0,0,1.05))
bpy.context.view_layer.update()
uv=world_to_camera_view(scene,cam,Vector((0,0,0)))
frame=cam.data.view_frame(scene=scene)
w=max(v.x for v in frame)-min(v.x for v in frame)
h=max(v.y for v in frame)-min(v.y for v in frame)
q=cam.rotation_euler.to_quaternion()
cam.location+=q@Vector(((uv.x-.5)*w,(uv.y-1/7)*h,0))
bpy.context.view_layer.update()
uv=world_to_camera_view(scene,cam,Vector((0,0,0)))
assert abs(uv.x-.5)<.002 and abs(uv.y-1/7)<.002, uv
scene.render.filepath=os.path.abspath(out)
bpy.ops.render.render(write_still=True)
