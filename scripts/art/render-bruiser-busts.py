"""Scratch miniature studies. Render-only, no runtime dependencies."""
import bpy, math, os, sys
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
out = args[0] if args else '/tmp/bruiser.png'
style = 'cel'
design = args[1] if len(args)>1 else 'warden'
assert design in ('warden','marshal','bastion')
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
        levels= [(0,.36),(.46,.69),(.70,1.04),(.88,1.43)] if style=='cel' else [(0,.24),(.57,.82),(.83,1.52)]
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


# Bust studies: one visible solid surface per armor region; no larger opaque
# contour shells around the head. Outer ink is applied after rendering.
steel=mat('Warm pewter',(.36,.31,.29))
edge=mat('Cream steel highlight',(.67,.57,.45))
dark=mat('Armor seams',(.035,.029,.035))
blue=mat('Royal blue cloth',(.034,.14,.35))
skin=mat('Warm face',(.88,.40,.16))
gold=mat('Old brass',(.43,.24,.09))
stone=mat('Neutral slate pedestal',(.055,.062,.081))
red=mat('Oxblood mantle',(.31,.033,.044))
P={
 'warden':(.37,.66,True,True,0.06),
 'marshal':(.34,.69,True,False,.16),
 'bastion':(.34,.74,False,False,.10)
}
hr,sw,face,crest,turn=P[design]
def loft(name,rings,m,segments=16,smooth=False):
    # Each ring: height, x/y radius, x/y offset. CCW viewed from above.
    vertices=[(ox+rx*math.sin(i*math.tau/segments),oy-ry*math.cos(i*math.tau/segments),z)
              for z,rx,ry,ox,oy in rings for i in range(segments)]
    faces=[tuple(reversed(range(segments)))]
    for j in range(len(rings)-1):
        for i in range(segments):
            a=j*segments+i;b=j*segments+(i+1)%segments
            faces.append((a,b,b+segments,a+segments))
    faces.append(tuple(range((len(rings)-1)*segments,len(rings)*segments)))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(vertices,[],faces);mesh.update()
    o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o)
    for f in mesh.polygons:f.use_smooth=smooth and len(f.vertices)==4
    return finish(o,m,name)
def panel(name,points,m,depth=.025,bevel=.012):
    # A curved plate in actual 3-D coordinates, rather than a front-facing sticker.
    n=len(points)
    vs=list(points)+[(x,y+depth,z) for x,y,z in points]
    fs=[tuple(range(n)),tuple(reversed(range(n,2*n)))]
    fs += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(vs,[],fs);mesh.update()
    o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT');bpy.context.view_layer.objects.active=o;o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT');o.select_set(False)
    return finish(o,m,name,bevel)
def wrap(name,points,m,depth=.035):
    return panel(name,points,m,depth,.009)
# A short, neutral plinth; team ring remains renderer-owned if selected.
turned('Plinth',[(0,.64),(.025,.72),(.09,.72),(.13,.68),(.16,.65),(.20,.60),(.22,.52)],stone)
turned('Plinth upper rim',[(.145,.681),(.172,.66),(.185,.64)],edge)
turned('Mount',[(.20,.41),(.25,.43),(.34,.36),(.40,.35)],dark)
base=set(bpy.context.scene.objects)
# Continuous broad chest, tapered at waist; shoulder silhouette carries the mass.
loft('Mantle core',[(.28,.36,.24,0,.04),(.50,.46,.31,0,.06),(.82,sw*.98,.32,0,.05),(1.12,sw,.31,0,.03),(1.28,.39,.28,0,0)],blue if design=='warden' else red,20,True)
loft('Cuirass',[(.33,.32,.23,0,-.035),(.49,.38,.27,0,-.03),(.79,sw*.79,.34,0,-.045),(1.07,sw*.82,.32,0,-.035),(1.23,.38,.25,0,0)],steel,16,True)
# Clear chest ridge, two angled planes; no chest badge competing with the shield.
for sign in (-1,1):
    wrap('Breastplate ridge',[(0,-.40,1.12),(sign*.37,-.31,1.18),(sign*.44,-.25,1.03),(sign*.26,-.34,.80),(0,-.40,.73)],steel)
    wrap('Upper breastplate lip',[(0,-.408,1.15),(sign*.37,-.32,1.21),(sign*.41,-.30,1.15),(0,-.413,1.09)],edge)
for z,rx in [(.42,.34),(.54,.38)]:
    loft('Waist seam',[(z-.025,rx+.012,.273,0,-.03),(z+.013,rx+.012,.273,0,-.03)],dark,20,True)
# Connected shoulders from curved shell sectors, not balls or cubes.
def pauldron(sign):
    # ellipsoidal sector over the upper arm, lower edge flared outward.
    n=12
    rows=[(.58,.24,.25),(.78,.29,.30),(.97,.31,.32),(1.14,.26,.27),(1.24,.14,.15)]
    verts=[]
    for z,rx,ry in rows:
        cx=sign*(sw*.73+(1.0-z)*.12)
        for i in range(n):
            a=i*math.tau/n
            verts.append((cx+rx*math.cos(a),.025+ry*math.sin(a),z))
    fs=[tuple(reversed(range(n)))]
    for j in range(len(rows)-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n
            fs.append((a,b,b+n,a+n))
    fs.append(tuple(range((len(rows)-1)*n,len(rows)*n)))
    mesh=bpy.data.meshes.new('Shoulder shell');mesh.from_pydata(verts,[],fs);mesh.update()
    o=bpy.data.objects.new('Shoulder shell',mesh);bpy.context.collection.objects.link(o)
    for f in mesh.polygons:f.use_smooth=len(f.vertices)==4
    finish(o,steel,'Shoulder shell')
    x=sign*sw*.73
    wrap('Lower shoulder edge',[(x-sign*.24,-.205,.90),(x,-.309,.83),(x+sign*.25,-.205,.90),(x+sign*.22,-.22,.83),(x,-.31,.76),(x-sign*.21,-.22,.83)],dark)
    wrap('Shoulder bevel',[(x-sign*.20,-.24,1.07),(x,-.293,1.10),(x+sign*.22,-.22,1.05),(x+sign*.19,-.25,1.00),(x,-.321,1.04),(x-sign*.18,-.26,1.01)],edge)
for sign in (-1,1):pauldron(sign)
loft('Gorget',[(1.18,.32,.24,0,0),(1.23,.36,.27,0,0),(1.35,.28,.23,0,0)],dark,20,True)
# A single helmet shell. Its rounded crown is balanced by a tapering jaw and
# uninterrupted cheek guards. It is deliberately smaller than the old chibi head.
z0=1.27
if face:
    loft('Head',[(z0,.19,.21,0,-.03),(1.42,hr*.76,hr*.81,0,-.055),(1.65,hr*.87,hr*.90,0,-.055),(1.82,hr*.71,hr*.75,0,-.025)],skin,20,True)
    # Open helmet crown begins above the visible face; no solid black under-shell.
    loft('Crown',[(1.66,hr,hr*.94,0,0),(1.76,hr*1.04,hr,0,0),(1.91,hr*.82,hr*.85,0,.015),(2.02,hr*.42,hr*.53,0,.025),(2.045,.06,.08,0,.025)],steel,20,True)
    for sign in (-1,1):
        wrap('Cheek guard',[(sign*hr*.91,-hr*.37,1.74),(sign*hr*.89,-hr*.63,1.65),(sign*hr*.64,-hr*.82,1.48),(sign*hr*.47,-hr*.86,1.42),(sign*hr*.38,-hr*.91,1.52),(sign*hr*.66,-hr*.90,1.68)],steel,.07)
        wrap('Brow',[(0,-hr*1.01,1.72),(sign*hr*.59,-hr*.95,1.75),(sign*hr*.88,-hr*.65,1.72),(sign*hr*.83,-hr*.71,1.66),(sign*hr*.57,-hr*1.00,1.69),(0,-hr*1.04,1.66)],dark)
        x=sign*hr*.29
        # Eye geometry is small but intentionally high contrast.
        wrap('Eye',[(x-.034,-hr*.98-.043,1.646),(x+.034,-hr*.98-.043,1.629),(x+.029,-hr*.98-.043,1.552),(x-.029,-hr*.98-.043,1.568)],black,.014)
    wrap('Nasal bridge',[(-.035,-hr*1.04,1.72),(.035,-hr*1.04,1.72),(.030,-hr*1.12,1.55),(-.030,-hr*1.12,1.55)],steel,.025)
else:
    loft('Closed helm',[(1.31,hr*.66,hr*.76,0,-.025),(1.44,hr*.91,hr*.96,0,-.025),(1.72,hr,hr,0,0),(1.92,hr*.82,hr*.83,0,.02),(2.04,hr*.35,hr*.45,0,.04)],steel,16,True)
    for sign in (-1,1):
        wrap('Visor slit',[(0,-hr*1.07,1.68),(sign*hr*.58,-hr*.94,1.75),(sign*hr*.88,-hr*.58,1.71),(sign*hr*.86,-hr*.61,1.65),(sign*hr*.57,-hr*.99,1.67),(0,-hr*1.09,1.61)],black)
# A restrained ridge follows crown geometry.
wrap('Crown ridge',[(-.033,-hr*.97,1.76),(.032,-hr*.97,1.76),(.037,-hr*.64,1.94),(.023,-hr*.14,2.043),(-.021,-hr*.14,2.043),(-.037,-hr*.64,1.94)],edge)
if crest:
    # Crest is a continuous swept shape with only one silhouette.
    prism('Blue crest',[(-.13,2.01),(-.15,2.12),(-.04,2.23),(.11,2.24),(.26,2.19),(.41,2.08),(.52,2.08),(.45,1.99),(.27,2.00),(.10,2.10),(-.02,2.08)],.10,.15,blue,.035)
# Compact shield mounted against the torso, as a simple curved heraldic surface.
cx=-.57 if design!='bastion' else -.63
sz=.75
shape=[(-.30,.37),(0,.45),(.30,.37),(.27,-.10),(.13,-.28),(0,-.38),(-.13,-.28),(-.27,-.10)]
def shield(scale,y,m):
    pts=[(cx+x*scale,y+.18*abs(x),sz+z*scale) for x,z in shape]
    panel('Shield',pts,m,.08,.018)
shield(1.06,-.36,dark);shield(1,-.425,edge);shield(.82,-.49,blue)
panel('Shield emblem',[(cx+x,-.525,sz+z) for x,z in [(-.043,.23),(.043,.23),(.043,.08),(.15,.08),(.15,-.01),(.043,-.01),(.043,-.20),(-.043,-.20),(-.043,-.01),(-.15,-.01),(-.15,.08),(-.043,.08)]],edge,.018,.006)
bpy.context.view_layer.update()
T=Matrix.Rotation(turn,4,'Z')
for ob in set(bpy.context.scene.objects)-base:ob.matrix_world=T@ob.matrix_world
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.samples=20;scene.cycles.use_denoising=False
scene.render.resolution_x=192;scene.render.resolution_y=224;scene.render.resolution_percentage=200
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='Standard';scene.view_settings.look='None'
bpy.ops.object.camera_add()
cam=bpy.context.object;direction=Vector((2.3,-7,3.5)).normalized()
cam.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=2.90;scene.camera=cam
cam.location=direction*8+Vector((0,0,1.05))
bpy.context.view_layer.update()
uv=world_to_camera_view(scene,cam,Vector((0,0,0)));frame=cam.data.view_frame(scene=scene)
w=max(v.x for v in frame)-min(v.x for v in frame);h=max(v.y for v in frame)-min(v.y for v in frame)
cam.location+=cam.rotation_euler.to_quaternion()@Vector(((uv.x-.5)*w,(uv.y-1/7)*h,0))
scene.render.filepath=os.path.abspath(out)
bpy.ops.render.render(write_still=True)
