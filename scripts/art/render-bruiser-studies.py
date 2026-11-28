"""Scratch miniature studies. Render-only, no runtime dependencies."""
import bpy, math, os, sys
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
out = args[0] if args else '/tmp/bruiser.png'
style = 'bold'
design = args[1] if len(args)>1 else 'squire'
assert design in ('squire','vanguard','sentinel','herald','bust')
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

# Reference direction: warm steel, bold black contours, human face, clean equipment
# silhouette and a shallow team-color coin. Five independent geometry studies.
steel=mat('Warm pewter',(.30,.245,.235))
edge=mat('Ivory steel',(.70,.60,.49))
dark=mat('Dark outline',(.012,.010,.015))
blue=mat('Royal blue',(.035,.18,.48))
leather=mat('Brown leather',(.105,.055,.025))
skin=mat('Warm skin',(.85,.36,.12))
gold=mat('Muted brass',(.47,.24,.075))
stone=mat('Charcoal base',(.034,.043,.070))
red=mat('Muted burgundy',(.38,.055,.055))
# Every model shares camera, ground anchor and scale.
params={
 'squire': dict(head=.41,shoulder=.43,height=1.0,legs=True,face=True,base=.66,shield='kite',crest='swept',pose=.11),
 'vanguard': dict(head=.34,shoulder=.57,height=1.04,legs=True,face=True,base=.72,shield='heater',crest='none',pose=.18),
 'sentinel': dict(head=.32,shoulder=.52,height=1.13,legs=True,face=False,base=.69,shield='tower',crest='none',pose=-.04),
 'herald': dict(head=.37,shoulder=.47,height=1.05,legs=True,face=True,base=.68,shield='round',crest='swept',pose=.22),
 'bust': dict(head=.35,shoulder=.56,height=1.03,legs=False,face=True,base=.68,shield='heater',crest='swept',pose=.10),
}
p=params[design]
def shape(name,points,y,depth,m,ink=.055,bevel=.018):
    # Nested silhouette on deliberately broad shapes, not a fine surface texture.
    cx=sum(x for x,z in points)/len(points);cz=sum(z for x,z in points)/len(points)
    outer=[(cx+(x-cx)*(1+ink),cz+(z-cz)*(1+ink)) for x,z in points]
    prism(name+' contour',outer,y+.025,depth+.035,dark,bevel)
    return prism(name,points,y-.035,depth,m,bevel)
def loft(name,rings,section,m,bevel=.018):
    n=len(section)
    v=[(x*rx+ox,y*ry+oy,z) for z,rx,ry,ox,oy in rings for x,y in section]
    f=[tuple(reversed(range(n)))]
    for j in range(len(rings)-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n;f.append((a,b,b+n,a+n))
    f.append(tuple(range((len(rings)-1)*n,len(rings)*n)))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(v,[],f);mesh.update()
    ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob)
    return finish(ob,m,name,bevel)
def rotate_group(objects,pivot,angle):
    pv=Vector(pivot); t=Matrix.Translation(pv)@Matrix.Rotation(angle,4,'Z')@Matrix.Translation(-pv)
    bpy.context.view_layer.update()
    for o in objects:o.matrix_world=t@o.matrix_world
sec=[(0,-1),(.72,-.78),(1,-.35),(1,.46),(.62,.86),(0,1),(-.62,.86),(-1,.46),(-1,-.35),(-.72,-.78)]
R=p['base']
turned('Coin outline',[(0,R-.03),(.035,R+.025),(.17,R+.025),(.20,R-.015)],dark)
turned('Coin side',[(.027,R),(.145,R),(.174,R-.025)],stone)
turned('Blue coin upper rim',[(.147,R+.002),(.185,R-.018),(.207,R-.07)],blue)
turned('Coin inset',[(.20,R-.095),(.211,R-.11)],stone)
body_objects=set(bpy.context.scene.objects)
w=p['shoulder']; hz=p['head']; zoff=0 if p['legs'] else -.30
# Stance and lower silhouette. Bust alternative retains no visible legs.
if p['legs']:
    for sign in (-1,1):
        x=sign*(.22 if design!='vanguard' else .29)
        y= -.07 if sign>0 else .06
        shape('Boot',[(x-.15,.24),(x+.15,.24),(x+.17,.36),(x+.11,.50),(x-.11,.49),(x-.16,.35)],y,.33,leather,.12,.028)
        shape('Greave',[(x-.11,.43),(x+.11,.43),(x+.10,.71),(x-.10,.71)],y-.045,.22,steel,.10,.018)
    shape('Hip armor',[(-.34,.59),(.34,.59),(.30,.86),(-.30,.86)],0,.35,steel,.08)
else:
    turned('Bust mount',[(.205,.43),(.27,.40),(.38,.33)],dark)
# Tapered chest and a clean segmented lower skirt. No spherical primitives.
def bodypoly(points):return [(x,z+zoff) for x,z in points]
shape('Torso',bodypoly([(-w*.83,1.36),(0,1.45),(w*.83,1.36),(w*.73,1.05),(.25,.78),(-.25,.78),(-w*.73,1.05)]),0,.47,steel,.09,.045)
shape('Cuirass upper',bodypoly([(-w*.72,1.34),(0,1.40),(w*.72,1.34),(w*.61,1.11),(0,1.04),(-w*.61,1.11)]),-.25,.09,edge,.045,.018)
shape('Belt',bodypoly([(-.30,.96),(.30,.96),(.29,.87),(-.29,.87)]),-.20,.21,leather,.09)
shape('Buckle',bodypoly([(-.07,.955),(.07,.955),(.07,.87),(-.07,.87)]),-.34,.05,gold,.09)
for sign in (-1,1):
    shape('Hip plate',bodypoly([(sign*.035,.85),(sign*.26,.90),(sign*.31,.67),(sign*.07,.65)]),-.19,.11,steel,.07)
    # Paudron plate and upper arm sit on a connected, angled silhouette.
    poly=[(sign*w*.57,1.32),(sign*w*.83,1.43),(sign*(w+.14),1.32),(sign*(w+.19),1.15),(sign*(w-.04),1.07),(sign*w*.65,1.17)]
    shape('Shoulder',bodypoly(poly),-.03,.35,steel,.10,.035)
    shape('Shoulder highlight',bodypoly([(sign*w*.83,1.39),(sign*(w+.09),1.30),(sign*(w+.12),1.22),(sign*w*.85,1.18),(sign*w*.70,1.28)]),-.24,.06,edge,.035,.014)
    x=sign*(w+.07)
    shape('Arm',bodypoly([(x-.10,1.15),(x+.10,1.15),(x+.13,.94),(x+.06,.85),(x-.11,.89)]),-.015,.25,leather,.12,.025)
    shape('Cuff',bodypoly([(x-.115,.99),(x+.12,1.00),(x+.14,.88),(x-.12,.86)]),-.10,.15,steel,.10)
# Distinctive head styles: open human expression, enclosed sentinel, and swept crest.
hbase=1.32+zoff; hc=hbase+.38*p['height']
head_start=set(bpy.context.scene.objects)
loft('Helmet silhouette',[(hbase,hz*.70,hz*.74,0,0),(hbase+.14,hz*1.05,hz*.95,0,0),(hc+.12,hz*1.09,hz,0,0),(hc+.30,hz*.68,hz*.70,0,.025),(hc+.36,hz*.18,hz*.25,0,.035)],sec,dark,.035)
loft('Helmet shell',[(hbase+.045,hz*.66,hz*.72,0,-.012),(hbase+.16,hz,hz*.95,0,-.012),(hc+.10,hz*1.025,hz*.99,0,-.012),(hc+.28,hz*.63,hz*.66,0,.015),(hc+.325,hz*.16,hz*.20,0,.027)],sec,steel,.027)
f=hz
if p['face']:
    # Broad warm face opening and one simple expressive brow mass.
    points=[(-f*.78,hc+.035),(f*.78,hc+.035),(f*.70,hbase+.15),(f*.37,hbase+.07),(-f*.37,hbase+.07),(-f*.70,hbase+.15)]
    shape('Face opening',points,-f*.95,.07,black,.10,.018)
    shape('Face',[(-f*.60,hc-.015),(f*.60,hc-.015),(f*.55,hbase+.17),(f*.25,hbase+.115),(-f*.25,hbase+.115),(-f*.55,hbase+.17)],-f*1.07,.035,skin,.035,.012)
    for sign in (-1,1):
        x=sign*f*.28
        shape('Eye',[(x-.04,hc-.018),(x+.04,hc-.035),(x+.04,hc-.12),(x-.04,hc-.105)],-f*1.14,.025,black,.015,.006)
    shape('Brow armor',[(-f*.91,hc+.09),(0,hc+.12),(f*.91,hc+.09),(f*.82,hc+.018),(0,hc+.05),(-f*.82,hc+.018)],-f*1.04,.065,steel,.06,.012)
    for sign in (-1,1):
        shape('Cheek guard',[(sign*f*.65,hc+.025),(sign*f*.89,hc+.09),(sign*f*.91,hbase+.16),(sign*f*.44,hbase+.015),(sign*f*.40,hbase+.12),(sign*f*.67,hbase+.18)],-f*.85,.10,steel,.07,.016)
else:
    shape('Closed face plate',[(-f*.84,hc+.11),(0,hc+.20),(f*.84,hc+.11),(f*.76,hbase+.16),(0,hbase+.015),(-f*.76,hbase+.16)],-f*.90,.12,steel,.09,.02)
    shape('Dark visor',[(-f*.72,hc+.06),(0,hc-.01),(f*.72,hc+.06),(f*.68,hc-.065),(0,hc-.09),(-f*.68,hc-.065)],-f*1.14,.035,black,.035,.01)
# Single crest line follows dome; not an excessive metal surround.
shape('Helm crest stripe',[(-f*.09,hc+.08),(f*.055,hc+.10),(f*.08,hc+.29),(-f*.015,hc+.32)],-f*.70,.035,edge,.025,.009)
if p['crest']=='swept':
    z=hc+.27
    shape('Swept blue crest',[(-.13,z),(-.15,z+.13),(-.08,z+.25),(.10,z+.27),(.28,z+.20),(.39,z+.10),(.55,z+.11),(.47,z-.01),(.31,z-.04),(.14,z+.07),(.035,z+.08),(-.035,z-.01)],.09,.13,blue,.13,.024)
rotate_group(set(bpy.context.scene.objects)-head_start,(0,0,hc),p['pose']*.7)
# Shield silhouettes vary substantially across concepts, with restrained decoration.
shield_group=set(bpy.context.scene.objects)
cx=-w-.04; sz=.99+zoff
polys={
 'kite':[(-.30,.40),(0,.49),(.30,.40),(.27,-.07),(.15,-.30),(0,-.43),(-.15,-.30),(-.27,-.07)],
 'heater':[(-.34,.38),(0,.41),(.34,.38),(.30,-.12),(0,-.39),(-.30,-.12)],
 'tower':[(-.28,.48),(.28,.48),(.28,-.34),(0,-.43),(-.28,-.34)],
 'round':[(.33*math.cos(i*math.tau/12),.36*math.sin(i*math.tau/12)) for i in range(12)],
}
poly=polys[p['shield']]
def sh(scale):return [(cx+x*scale,sz+z*scale) for x,z in poly]
shape('Shield frame',sh(1),-.39,.14,edge,.16,.027)
shape('Shield face',sh(.81),-.50,.08,blue,.075,.016)
shape('Shield emblem',[(cx+x,sz+z) for x,z in [(-.045,.25),(.045,.25),(.045,.09),(.16,.09),(.16,0),(.045,0),(.045,-.22),(-.045,-.22),(-.045,0),(-.16,0),(-.16,.09),(-.045,.09)]],-.57,.032,edge,.025,.006)
rotate_group(set(bpy.context.scene.objects)-shield_group,(cx,-.38,sz),-.18)
# The full figure studies use a single simple stylized equipment silhouette.
if p['legs']:
    x=w+.10
    shape('Gauntlet',[(x-.10,.94),(x+.12,.91),(x+.11,.76),(x-.11,.77)],-.17,.18,leather,.10,.025)
    shape('Equipment silhouette',[(x-.12,.80),(x+.10,.77),(x+.31,.34),(x+.22,.25),(x+.08,.33),(x-.08,.65)],-.15,.07,edge,.12,.012)
    shape('Equipment collar',[(x-.13,.80),(x+.15,.85),(x+.18,.77),(x-.10,.72)],-.23,.08,gold,.10,.014)
rotate_group(set(bpy.context.scene.objects)-body_objects,(0,0,0),p['pose'])
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.samples=16;scene.cycles.use_denoising=False
scene.render.resolution_x=192;scene.render.resolution_y=224;scene.render.resolution_percentage=200
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='Standard';scene.view_settings.look='None'
bpy.ops.object.camera_add()
cam=bpy.context.object
direction=Vector((2.6,-7,4.1)).normalized()
cam.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=3.20;scene.camera=cam
cam.location=direction*8+Vector((0,0,1.05))
bpy.context.view_layer.update()
uv=world_to_camera_view(scene,cam,Vector((0,0,0)));frame=cam.data.view_frame(scene=scene)
w=max(v.x for v in frame)-min(v.x for v in frame);h=max(v.y for v in frame)-min(v.y for v in frame)
cam.location+=cam.rotation_euler.to_quaternion()@Vector(((uv.x-.5)*w,(uv.y-1/7)*h,0))
scene.render.filepath=os.path.abspath(out)
bpy.ops.render.render(write_still=True)
