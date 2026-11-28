"""Render an original tabletop Bruiser in Blender, offline. No runtime dependency."""
import bpy, math, os, sys
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
out = args[0] if args else '/tmp/bruiser.png'
style = args[1] if len(args)>1 else 'cel'
assert style in ('painted','cel','bold')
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
    if style != 'painted':
        # Analytic lighting with hard bands: a real cel material, independent of studio reflections.
        tree=m.node_tree; tree.nodes.clear()
        geo=tree.nodes.new('ShaderNodeNewGeometry')
        dot=tree.nodes.new('ShaderNodeVectorMath');dot.operation='DOT_PRODUCT'
        dot.inputs[1].default_value=Vector((-.48,-.68,.70)).normalized()
        tree.links.new(geo.outputs['Normal'],dot.inputs[0])
        remap=tree.nodes.new('ShaderNodeMath');remap.operation='MULTIPLY_ADD'
        remap.inputs[1].default_value=.5;remap.inputs[2].default_value=.5
        tree.links.new(dot.outputs['Value'],remap.inputs[0])
        ramp=tree.nodes.new('ShaderNodeValToRGB');ramp.color_ramp.interpolation='CONSTANT'
        tree.links.new(remap.outputs[0],ramp.inputs[0])
        levels= [(0,.32),(.49,.66),(.74,1.10),(.91,1.55)] if style=='cel' else [(0,.24),(.57,.82),(.83,1.52)]
        cr=ramp.color_ramp
        for e in list(cr.elements)[2:]:cr.elements.remove(e)
        for i,(at,factor) in enumerate(levels):
            e=cr.elements[i] if i<2 else cr.elements.new(at)
            e.position=at
            tint=(.86,.95,1.12) if i==0 else (1.05,1.0,.88) if i==len(levels)-1 else (1,1,1)
            e.color=tuple(min(1,c*factor*t) for c,t in zip(rgb,tint))+(1,)
        em=tree.nodes.new('ShaderNodeEmission')
        tree.links.new(ramp.outputs['Color'],em.inputs['Color'])
        output=tree.nodes.new('ShaderNodeOutputMaterial');tree.links.new(em.outputs[0],output.inputs['Surface'])
    return m

steel=mat('Painted warm steel',(.26,.29,.38),.35,.47)
edge=mat('Worn ivory steel',(.53,.56,.57),.32,.48)
dark=mat('Charcoal iron',(.013,.017,.031),.16,.75)
gold=mat('Antique bronze',(.49,.24,.055),.36,.48)
blue=mat('Slate blue enamel',(.025,.18,.46),.10,.56)
red=mat('Rust red wool',(.44,.025,.044),0,.78)
leather=mat('Leather',(.12,.065,.038),0,.82)
black=mat('Visor shadow',(.008,.013,.018),0,.82)
stone=mat('Dark slate pedestal',(.035,.044,.060),.08,.68)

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
turned('Pedestal',[(0,.69),(.025,.74),(.08,.74),(.12,.71),(.16,.67),(.19,.63),(.20,.60)],stone)
turned('Bronze pedestal band',[(.075,.741),(.10,.731),(.12,.711)],gold)
turned('Recessed upper disc',[(.175,.64),(.195,.62),(.205,.60)],dark)
turned('Bust collar mount',[(.18,.42),(.23,.44),(.29,.40),(.36,.34)],dark)
def group_transform(objects,pivot,scale,tilt,shift):
    p=Vector(pivot)
    transform=Matrix.Translation(Vector(shift)+p) @ Matrix.Rotation(tilt,4,'Y') @ Matrix.Diagonal((*scale,1)) @ Matrix.Translation(-p)
    for ob in objects: ob.matrix_world=transform @ ob.matrix_world
body_start=set(bpy.context.scene.objects)

# Tapered armor silhouette. Replace round toy-like body with structured plates and cloth.
prism('Mantle backing',[(-.65,1.35),(.65,1.35),(.64,.84),(.42,.48),(-.42,.48),(-.64,.84)],.13,.25,red,.055)
prism('Mantle silhouette',[(-.56,1.37),(-.29,1.32),(-.33,.67),(-.47,.49),(-.65,.62),(-.65,1.03)],-.18,.14,dark,.035)
prism('Mantle front folds',[(-.52,1.31),(-.34,1.25),(-.38,.68),(-.48,.55),(-.60,.66),(-.59,1.03)],-.27,.08,red,.025)
prism('Mantle silhouette',[(.56,1.37),(.29,1.32),(.33,.67),(.47,.49),(.65,.62),(.65,1.03)],-.18,.14,dark,.035)
prism('Mantle front folds',[(.52,1.31),(.34,1.25),(.38,.68),(.48,.55),(.60,.66),(.59,1.03)],-.27,.08,red,.025)
prism('Cuirass core',[(-.46,1.38),(0,1.48),(.46,1.38),(.40,.95),(.27,.70),(-.27,.70),(-.40,.95)],.015,.48,dark,.065)
prism('Cuirass dark perimeter',[(-.39,1.35),(0,1.45),(.39,1.35),(.42,1.13),(.30,.88),(.22,.76),(-.22,.76),(-.30,.88),(-.42,1.13)],-.25,.18,dark,.045)
prism('Chest plate',[(-.34,1.31),(0,1.40),(.34,1.31),(.37,1.13),(.26,.90),(.18,.83),(-.18,.83),(-.26,.90),(-.37,1.13)],-.36,.095,steel,.035)
prism('Chest upper bevel',[(-.34,1.31),(0,1.40),(.34,1.31),(.29,1.26),(0,1.33),(-.29,1.26)],-.42,.045,edge,.012)
prism('Blue tabard',[(-.16,1.26),(.16,1.26),(.15,.94),(.20,.83),(0,.71),(-.20,.83),(-.15,.94)],-.43,.045,blue,.018)
# Three compact overlapping waist lames integrate the torso with the base.
for z,wide in [(.79,.30),(.68,.27),(.58,.24)]:
    prism('Waist lame outline',[(-wide,z+.08),(0,z+.05),(wide,z+.08),(wide-.025,z-.055),(0,z-.08),(-wide+.025,z-.055)],-.20,.19,dark,.022)
    prism('Waist lame steel',[(-wide+.035,z+.045),(0,z+.02),(wide-.035,z+.045),(wide-.06,z-.022),(0,z-.045),(-wide+.06,z-.022)],-.31,.065,steel,.018)
for sign in (-1,1):
    # Angular shoulder shell with a clean rim, rather than spherical shoulder pads.
    poly=[(.27,1.38),(.44,1.53),(.66,1.52),(.91,1.34),(.84,1.19),(.61,1.14),(.36,1.22)]
    center=(.58,1.32)
    prism('Pauldron backing',[(sign*(center[0]+(a-center[0])*1.04),center[1]+(b-center[1])*1.06) for a,b in poly],-.05,.42,dark,.055)
    prism('Pauldron rim',[(sign*a,b) for a,b in poly],-.27,.10,edge,.018)
    prism('Pauldron inset',[(sign*(center[0]+(a-center[0])*.90),center[1]+(b-center[1])*.87) for a,b in poly],-.33,.07,steel,.020)
    # Clearly separated lower armor plate with a smaller outline.
    arm=[(.47,1.13),(.69,1.13),(.76,.99),(.68,.85),(.49,.88),(.43,1.00)]
    prism('Arm seam',[(sign*a,b) for a,b in arm],-.025,.30,dark,.035)
    prism('Arm plate',[(sign*(.59+(a-.59)*.78),1.0+(b-1.0)*.76) for a,b in arm],-.195,.09,steel,.025)
    ell('Mantle clasp',(sign*.28,-.405,1.29),(.065,.04,.065),gold,16,10)
bpy.context.view_layer.update()
group_transform(set(bpy.context.scene.objects)-body_start,(0,0,1.1),(1.0,1.0,.98),-.045,(-.015,0,-.235))
# Sleek greathelm: continuous faceted shell rather than sphere with a face attached.
head_start=set(bpy.context.scene.objects)
def loft(name,rings,section,m,bevel=.012):
    n=len(section)
    vertices=[(x*rx,y*ry+offset,z) for z,rx,ry,offset in rings for x,y in section]
    faces=[tuple(reversed(range(n)))]
    for j in range(len(rings)-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
    faces.append(tuple(range((len(rings)-1)*n,len(rings)*n)))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(vertices,[],faces);mesh.update()
    ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob)
    return finish(ob,m,name,bevel)
# The front of the helmet is a subtle V in plan; broad temples, narrow chin.
section=[(0,-1),(.68,-.87),(1,-.48),(1,.40),(.65,.86),(0,1),(-.65,.86),(-1,.40),(-1,-.48),(-.68,-.87)]
loft('Gorget',[(1.28,.29,.24,0),(1.39,.37,.28,0),(1.47,.32,.24,0)],section,dark)
loft('Greathelm shell',[(1.40,.23,.29,-.025),(1.49,.32,.35,-.015),(1.78,.38,.37,0),(1.96,.35,.34,.025),(2.10,.23,.25,.045),(2.17,.065,.095,.06)],section,steel)
# Visor built from two sloping cheek planes, flush to the front rather than a chunky surround.
def cheek(name,sign,points,m,depth=.018):
    # points are x,y,z triples on the angled shell; duplicate into the shell for thickness.
    n=len(points)
    v=[(sign*x,y,z) for x,y,z in points]+[(sign*x,y+depth,z) for x,y,z in points]
    f=[tuple(range(n)),tuple(reversed(range(n,2*n)))]
    f += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(v,[],f);mesh.update()
    o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT');bpy.context.view_layer.objects.active=o;o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT');o.select_set(False)
    return finish(o,m,name,.006)
for sign in (-1,1):
    cheek('Visor shadow',sign,[(0,-.402,1.79),(.25,-.36,1.85),(.32,-.27,1.82),(.31,-.27,1.73),(.055,-.407,1.70),(.05,-.392,1.58),(0,-.397,1.56)],black)
    cheek('Brow bevel',sign,[(0,-.408,1.81),(.25,-.368,1.87),(.33,-.27,1.84),(.32,-.27,1.80),(.25,-.368,1.83),(0,-.408,1.77)],edge)
    cheek('Lower cheek bevel',sign,[(.07,-.385,1.61),(.25,-.31,1.69),(.29,-.27,1.65),(.13,-.33,1.53),(.04,-.33,1.48)],steel)
# Narrow central ridge, with no bright picture-frame border around the visor.
cheek('Helm ridge highlight',1,[(0,-.385,1.88),(.04,-.372,1.90),(.035,-.26,2.065),(0,-.267,2.09)],edge)
bpy.context.view_layer.update()
group_transform(set(bpy.context.scene.objects)-head_start,(0,0,1.43),(1.12,1.03,1.19),-.10,(-.025,-.025,-.225))
# Low swept cloth crest, a single expressive shape rather than a balloon.
plume=[(-.13,2.00),(-.15,2.12),(-.04,2.24),(.12,2.27),(.31,2.22),(.47,2.12),(.58,2.12),(.50,2.04),(.35,2.04),(.16,2.13),(.03,2.12),(-.01,2.01)]
prism('Plume dark outline',plume,.07,.12,dark,.018)
center=(.20,2.14)
prism('Swept crimson plume',[(center[0]+(a-center[0])*.91,center[1]+(b-center[1])*.77) for a,b in plume],.005,.07,red,.016)
# Large shield is the Bruiser's identifier.
shield_start=set(bpy.context.scene.objects) # Rounded shield layers and sculpted boss.
cx=-.58
poly=[(-.43,1.32),(-.26,1.40),(0,1.48),(.26,1.40),(.43,1.32),(.39,.96),(.26,.70),(0,.48),(-.26,.70),(-.39,.96)]
def shield(scale):
    return [(cx+x*scale,.98+(z-.98)*scale) for x,z in poly]
prism('Shield dark perimeter',shield(1.08),-.43,.20,dark,.045)
prism('Shield rim',shield(1),-.535,.15,gold,.045)
prism('Shield enamel seam',shield(.88),-.61,.115,dark,.027)
prism('Shield enamel',shield(.81),-.675,.08,blue,.030)
prism('Shield heraldry',[(cx-.06,1.27),(cx+.06,1.27),(cx+.06,1.07),(cx+.22,1.07),(cx+.22,.96),(cx+.06,.96),(cx+.06,.73),(cx-.06,.73),(cx-.06,.96),(cx-.22,.96),(cx-.22,1.07),(cx-.06,1.07)],-.735,.045,edge,.012)
ell('Shield boss center',(cx,-.775,1.02),(.075,.055,.075),gold)
for x,z in [(cx-.24,1.18),(cx+.24,1.18),(cx,.66)]:
    ell('Shield rivet',(x,-.71,z),(.043,.04,.043),gold)
bpy.context.view_layer.update()
group_transform(set(bpy.context.scene.objects)-shield_start,(cx,-.5,.98),(.87,.84,1.06),.12,(-.04,.015,-.18))
# The miniature is presented as a complete collectible bust, not a cropped person.

# Studio lighting; transparent background and fixed foot anchor.
def area(name,loc,energy,color,size):
    bpy.ops.object.light_add(type='AREA',location=loc)
    o=bpy.context.object;o.name=name;o.data.energy=energy;o.data.color=color;o.data.shape='DISK';o.data.size=size
    o.rotation_euler=(Vector((0,0,1.05))-o.location).to_track_quat('-Z','Y').to_euler()
area('Key',(-3,-4,6),610,(1,.91,.78),2.6)
area('Fill',(4,-3,3),105,(.76,.85,1),3.2)
area('Rim',(0,3,5),480,(1,.87,.67),2.8)
scene=bpy.context.scene
scene.world.color=(.08,.08,.08)
scene.render.engine='CYCLES'
scene.cycles.samples=128 if style=='painted' else 16
scene.cycles.use_denoising=False
scene.render.resolution_x=192;scene.render.resolution_y=224;scene.render.resolution_percentage=100 if style=='painted' else 200
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
if style!='painted':
    scene.view_settings.view_transform='Standard'
    scene.view_settings.look='None'
bpy.ops.object.camera_add()
cam=bpy.context.object
direction=Vector((2.8,-7,3.0)).normalized()
cam.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=2.85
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
