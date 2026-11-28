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

steel=mat('Painted warm steel',(.29,.34,.35),.22,.62)
edge=mat('Worn ivory steel',(.52,.53,.47),.26,.57)
dark=mat('Charcoal iron',(.055,.075,.085),.16,.75)
gold=mat('Antique bronze',(.40,.23,.075),.30,.60)
blue=mat('Slate blue enamel',(.055,.15,.21),.04,.70)
red=mat('Rust red wool',(.29,.065,.04),0,.86)
leather=mat('Leather',(.12,.065,.038),0,.82)
black=mat('Visor shadow',(.008,.013,.018),0,.82)
stone=mat('Dark slate pedestal',(.085,.10,.105),.08,.76)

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

# Sculpted bust on a turned pedestal. No legs, no floating limbs.
def turned(name,profile,m,segments=64):
    verts=[(r*math.cos(2*math.pi*i/segments),r*math.sin(2*math.pi*i/segments),z)
           for z,r in profile for i in range(segments)]
    faces=[tuple(reversed(range(segments)))]
    for j in range(len(profile)-1):
        for i in range(segments):
            a=j*segments+i; b=j*segments+(i+1)%segments
            faces.append((a,b,b+segments,a+segments))
    faces.append(tuple(range((len(profile)-1)*segments,len(profile)*segments)))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
    o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o)
    for p in mesh.polygons:p.use_smooth=len(p.vertices)==4
    return finish(o,m,name)
turned('Pedestal',[(0,.60),(.035,.66),(.09,.66),(.13,.60),(.17,.54),(.22,.49),(.26,.47),(.38,.36),(.43,.36),(.47,.46),(.52,.46)],stone)
turned('Bronze pedestal band',[(.075,.661),(.10,.661),(.13,.617)],gold)
# Rounded cuirass emerging from the stand, red mantle and broad layered shoulders.
ell('Mantle',(0,.075,.94),(.69,.37,.55),red,32,20)
ell('Tapered breastplate',(0,-.055,1.02),(.57,.38,.53),steel,40,24)
ell('Lower breastplate',(0,-.05,.67),(.40,.29,.22),dark)
ell('Blue enamel chest',(0,-.335,.98),(.28,.105,.31),blue)
prism('Breastplate crest',[(-.055,1.22),(.055,1.22),(.055,1.08),(.14,1.08),(.14,1.00),(.055,1.00),(.055,.87),(-.055,.87),(-.055,1.00),(-.14,1.00),(-.14,1.08),(-.055,1.08)],-.439,.035,gold,.015)
for sign in (-1,1):
    x=sign*.56
    ell('Pauldron backing',(x,.005,1.17),(.35,.35,.29),dark)
    ell('Pauldron shell',(x,-.025,1.25),(.35,.33,.245),steel,32,16)
    ell('Pauldron lower band',(x,-.13,1.08),(.30,.26,.12),edge)
    ell('Mantle clasp',(sign*.30,-.33,1.34),(.085,.055,.085),gold)
    ell('Armored upper arm',(sign*.64,.015,.94),(.23,.25,.30),dark)
# Gorget and closed helmet, built as curved surface rather than separate blocks.
ell('Gorget',(0,0,1.40),(.39,.30,.18),dark)
ell('Helmet shell',(0,-.025,1.77),(.405,.365,.43),steel,48,28)
ell('Lower helm',(0,-.055,1.57),(.34,.32,.24),steel,32,20)
# Dark visor fitted to the ellipsoid, with gently angled eye slit.
prism('Visor opening',[(-.27,1.82),(-.13,1.78),(0,1.79),(.13,1.78),(.27,1.82),(.25,1.73),(.055,1.70),(.048,1.53),(-.048,1.53),(-.055,1.70),(-.25,1.73)],-.367,.075,black,.016)
ell('Brow left',(-.14,-.35,1.84),(.155,.075,.047),edge)
ell('Brow right',(.14,-.35,1.84),(.155,.075,.047),edge)
ell('Helmet ridge',(0,-.005,2.07),(.068,.32,.16),edge)
# Large shield is the Bruiser's identifier. Rounded shield layers and sculpted boss.
cx=-.53
poly=[(-.42,1.19),(-.28,1.34),(0,1.40),(.28,1.34),(.42,1.19),(.38,.91),(.27,.69),(0,.51),(-.27,.69),(-.38,.91)]
def shield(scale):
    return [(cx+x*scale,.98+(z-.98)*scale) for x,z in poly]
prism('Shield rim',shield(1),-.46,.17,gold,.055)
prism('Shield enamel',shield(.82),-.57,.12,blue,.040)
ell('Shield boss',(cx,-.66,.98),(.16,.105,.16),edge,32,20)
ell('Shield boss center',(cx,-.744,.98),(.078,.04,.078),gold)
for x,z in [(cx-.24,1.18),(cx+.24,1.18),(cx,.66)]:
    ell('Shield rivet',(x,-.65,z),(.043,.04,.043),gold)
# The miniature is presented as a complete collectible bust, not a cropped person.

# Studio lighting; transparent background and fixed foot anchor.
def area(name,loc,energy,color,size):
    bpy.ops.object.light_add(type='AREA',location=loc)
    o=bpy.context.object;o.name=name;o.data.energy=energy;o.data.color=color;o.data.shape='DISK';o.data.size=size
    o.rotation_euler=(Vector((0,0,1.05))-o.location).to_track_quat('-Z','Y').to_euler()
area('Key',(-3,-4,6),430,(1,.89,.73),3.2)
area('Fill',(4,-3,3),165,(.78,.88,1),4)
area('Rim',(0,3,5),300,(1,.84,.62),3)
scene=bpy.context.scene
scene.world.color=(.16,.16,.16)
scene.render.engine='CYCLES'
scene.cycles.samples=128
scene.cycles.use_denoising=False
scene.render.resolution_x=192;scene.render.resolution_y=224;scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='AgX'
bpy.ops.object.camera_add()
cam=bpy.context.object
direction=Vector((2.1,-7,2.8)).normalized()
cam.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=2.80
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
