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

steel=mat('Painted warm steel',(.24,.28,.39),.35,.47)
edge=mat('Worn ivory steel',(.72,.68,.56),.32,.48)
dark=mat('Charcoal iron',(.025,.030,.047),.16,.75)
gold=mat('Antique bronze',(.65,.32,.037),.36,.48)
blue=mat('Slate blue enamel',(.018,.17,.48),.10,.56)
red=mat('Rust red wool',(.59,.035,.026),0,.78)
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
turned('Pedestal',[(0,.64),(.025,.72),(.075,.72),(.12,.69),(.16,.64),(.20,.59),(.24,.51),(.28,.49)],stone)
turned('Bronze pedestal band',[(.055,.721),(.085,.721),(.112,.70)],gold)
turned('Recessed upper disc',[(.17,.635),(.19,.617),(.205,.58)],dark)
def group_transform(objects,pivot,scale,tilt,shift):
    p=Vector(pivot)
    transform=Matrix.Translation(Vector(shift)+p) @ Matrix.Rotation(tilt,4,'Y') @ Matrix.Diagonal((*scale,1)) @ Matrix.Translation(-p)
    for ob in objects: ob.matrix_world=transform @ ob.matrix_world
body_start=set(bpy.context.scene.objects)

# Rounded cuirass emerging from the stand, red mantle and broad layered shoulders.
ell('Mantle',(0,.075,.94),(.73,.39,.58),red,32,20)
prism('Mantle front folds',[(-.54,1.33),(-.30,1.26),(-.39,.66),(-.52,.56),(-.69,.69)],-.24,.12,red,.055)
prism('Mantle front folds',[(.54,1.33),(.30,1.26),(.39,.66),(.52,.56),(.69,.69)],-.24,.12,red,.055)
ell('Tapered breastplate',(0,-.055,1.02),(.57,.38,.53),steel,40,24)
ell('Lower breastplate',(0,-.05,.67),(.40,.29,.22),dark)
ell('Chest inset dark seam',(0,-.33,.98),(.315,.13,.34),dark)
ell('Blue enamel chest',(0,-.39,.98),(.27,.10,.28),blue)
prism('Breastplate crest',[(-.055,1.22),(.055,1.22),(.055,1.08),(.14,1.08),(.14,1.00),(.055,1.00),(.055,.87),(-.055,.87),(-.055,1.00),(-.14,1.00),(-.14,1.08),(-.055,1.08)],-.439,.035,gold,.015)
for sign in (-1,1):
    x=sign*.56
    ell('Pauldron backing',(x,.005,1.17),(.35,.35,.29),dark)
    ell('Pauldron shell',(x,-.025,1.25),(.35,.33,.245),steel,32,16)
    # Sculpted armor plates with contrasting edges.
    poly=[(.28,1.39),(.47,1.53),(.72,1.49),(.91,1.32),(.83,1.14),(.62,1.10),(.36,1.21)]
    center=(.60,1.32)
    prism('Pauldron ink border',[(sign*(center[0]+(a-center[0])*1.10),center[1]+(b-center[1])*1.13) for a,b in poly],-.255,.15,dark,.035)
    prism('Pauldron raised edge',[(sign*a,b) for a,b in poly],-.329,.10,edge,.035)
    center=(.60,1.32)
    prism('Pauldron inset',[(sign*(center[0]+(a-center[0])*.79),center[1]+(b-center[1])*.73) for a,b in poly],-.393,.065,steel,.025)
    ell('Mantle clasp',(sign*.30,-.33,1.34),(.085,.055,.085),gold)
    ell('Armored upper arm',(sign*.64,.015,.94),(.23,.25,.30),dark)
bpy.context.view_layer.update()
group_transform(set(bpy.context.scene.objects)-body_start,(0,0,1.1),(1.0,1.0,.98),-.055,(-.035,0,-.235))
# Gorget and closed helmet, built as curved surface rather than separate blocks.
head_start=set(bpy.context.scene.objects)
ell('Gorget',(0,0,1.40),(.39,.30,.18),dark)
# A tapered, pointed medieval helm, with a continuous dark visor and angular face plate.
helm=turned('Helmet shell',[(1.43,.27),(1.48,.34),(1.62,.39),(1.82,.395),(1.96,.35),(2.08,.255),(2.18,.12),(2.22,.025)],steel)
helm.scale.y=.91
helm.location.y=-.02
prism('Face plate ink border',[(-.33,1.91),(0,2.065),(.33,1.91),(.32,1.60),(0,1.425),(-.32,1.60)],-.328,.145,dark,.035)
prism('Face plate rim',[(-.30,1.91),(0,2.03),(.30,1.91),(.29,1.62),(0,1.46),(-.29,1.62)],-.398,.10,edge,.028)
prism('Face plate',[(-.255,1.87),(0,1.97),(.255,1.87),(.24,1.65),(0,1.52),(-.24,1.65)],-.462,.065,steel,.024)
prism('Visor opening',[(-.255,1.85),(0,1.79),(.255,1.85),(.245,1.74),(.063,1.69),(.055,1.54),(-.055,1.54),(-.063,1.69),(-.245,1.74)],-.505,.042,black,.009)
prism('Brow crest',[(-.29,1.91),(0,1.84),(.29,1.91),(.28,1.95),(0,1.90),(-.28,1.95)],-.495,.065,edge,.014)
ell('Helmet ridge',(0,-.005,2.10),(.065,.25,.15),edge)
bpy.context.view_layer.update()
group_transform(set(bpy.context.scene.objects)-head_start,(0,0,1.43),(1.26,1.15,1.14),-.075,(-.045,-.015,-.205))
# Swept, stylized helmet plume: unmistakable silhouette, neutral deep red cloth.
plume=[(-.10,2.01),(-.12,2.15),(-.03,2.27),(.13,2.32),(.32,2.27),(.48,2.12),(.58,2.08),(.45,2.00),(.31,2.04),(.17,2.13),(.04,2.13),(-.01,2.02)]
prism('Plume dark outline',plume,.06,.15,dark,.022)
center=(.22,2.16)
prism('Swept crimson plume',[(center[0]+(a-center[0])*.87,center[1]+(b-center[1])*.78) for a,b in plume],-.025,.09,red,.025)
# Large shield is the Bruiser's identifier.
shield_start=set(bpy.context.scene.objects) # Rounded shield layers and sculpted boss.
cx=-.58
poly=[(-.43,1.32),(-.26,1.40),(0,1.48),(.26,1.40),(.43,1.32),(.39,.96),(.26,.70),(0,.48),(-.26,.70),(-.39,.96)]
def shield(scale):
    return [(cx+x*scale,.98+(z-.98)*scale) for x,z in poly]
prism('Shield dark perimeter',shield(1.08),-.43,.20,dark,.045)
prism('Shield rim',shield(1),-.535,.15,gold,.045)
prism('Shield enamel seam',shield(.84),-.61,.115,dark,.027)
prism('Shield enamel',shield(.75),-.675,.08,blue,.030)
prism('Shield heraldry',[(cx-.06,1.27),(cx+.06,1.27),(cx+.06,1.07),(cx+.22,1.07),(cx+.22,.96),(cx+.06,.96),(cx+.06,.73),(cx-.06,.73),(cx-.06,.96),(cx-.22,.96),(cx-.22,1.07),(cx-.06,1.07)],-.735,.045,edge,.012)
ell('Shield boss center',(cx,-.775,1.02),(.075,.055,.075),gold)
for x,z in [(cx-.24,1.18),(cx+.24,1.18),(cx,.66)]:
    ell('Shield rivet',(x,-.71,z),(.043,.04,.043),gold)
bpy.context.view_layer.update()
group_transform(set(bpy.context.scene.objects)-shield_start,(cx,-.5,.98),(1.04,1.0,1.04),.13,(-.025,-.025,-.20))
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
cam.data.type='ORTHO';cam.data.ortho_scale=2.95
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
