"""blender -b -P scripts/model.py (run from the repository root)"""
import bpy, math, os
import numpy as np
from mathutils import Vector
from math import sin, cos, exp, pi
from pathlib import Path
from array import array

ROOT = Path.cwd()
OUT = ROOT / "public/assets"
OUT.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def material(name,color,metal,rough,glow=0):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*color,1)
    m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF")
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    if glow:
        p.inputs['Emission Color'].default_value=(*color,1)
        p.inputs['Emission Strength'].default_value=glow
    return m

shell=[material("Basalt",(.021,.073,.081),.53,.36),material("Midnight",(.018,.090,.094),.5,.35),material("Malachite",(.017,.157,.143),.40,.34)]
rim=[material("Blue trace",(.07,.35,.41),.25,.35,.25),material("Green trace",(.08,.61,.49),.23,.35,.42),material("Mint trace",(.23,.91,.68),.23,.34,.58)]
seam=material("Brushed alloy",(.19,.32,.33),.7,.34)
def hill(x,y):
    x1=x+.17*sin(y*2.2)+.13*cos(y*3.7+x)
    y1=y+.12*sin(x*3.0)
    z=0
    for cx,cy,amp,wx,wy in [(-1.25,.35,.83,.95,.91),(-.20,.72,.78,.84,.65),(.65,.24,1.04,.84,.83),(1.45,-.48,.82,.82,.68),(-.73,-.72,.57,.77,.55),(-1.65,-.96,.32,.56,.5)]:
        z+=amp*exp(-((x1-cx)/wx)**2-((y1-cy)/wy)**2)
    return z+.035*cos(3.3*x+1.4*y)+.026*sin(y*4.2+.7*x)
def newmesh(name,verts,faces,mat):
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    data.update()
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj
def lines(name,paths,mat,width):
    c=bpy.data.curves.new(name,'CURVE')
    c.dimensions='3D'
    c.resolution_u=1
    c.bevel_resolution=0
    c.bevel_depth=width
    for path in paths:
        sp=c.splines.new('POLY')
        sp.points.add(len(path)-1)
        sp.points.foreach_set('co',array('f',(v for pt in path for v in (*pt,1))))
    obj=bpy.data.objects.new(name,c)
    scene.collection.objects.link(obj)
    c.materials.append(mat)
    return obj
# Smooth hill contours sampled on a rectangular map sheet.
from contourpy import contour_generator
def find_contours(h,t):
    return [xy[:, ::-1] for xy in contour_generator(z=h).lines(t)]
nx,ny=81,63
for level in range(3):
    parent=bpy.data.objects.new("Layer"+str(level+1),None)
    scene.collection.objects.link(parent)
    base=-.88+level*.64
    h=np.array([[hill((i/(nx-1)-.5)*4.8,(j/(ny-1)-.5)*3.5) for i in range(nx)] for j in range(ny)])
    amp=.36 if level<2 else .85
    verts=[((i/(nx-1)-.5)*4.8,(j/(ny-1)-.5)*3.5,base+amp*h[j,i]) for j in range(ny) for i in range(nx)]
    faces=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(ny-1) for i in range(nx-1)]
    perimeter=[*range(nx),*[j*nx+nx-1 for j in range(1,ny)],*range(nx*ny-2,(ny-1)*nx-1,-1),*[j*nx for j in range(ny-2,0,-1)]]
    bot=len(verts)
    verts += [(verts[p][0],verts[p][1],base-.135) for p in perimeter]
    for k,p in enumerate(perimeter):
        k2=(k+1)%len(perimeter)
        faces.append((perimeter[k2],p,bot+k,bot+k2))
    faces.append(tuple(reversed(range(bot,len(verts)))))
    ob=newmesh('Relief'+str(level+1),verts,faces,shell[level])
    ob.parent=parent
    uv=ob.data.uv_layers.new(name='BakeUV')
    for loop in ob.data.loops:
        v=ob.data.vertices[loop.vertex_index].co
        uv.data[loop.index].uv=(v.x/4.8+.5,v.y/3.5+.5)
    # Bake diffuse sky visibility from the surrounding horizon in eight directions.
    # Store the map in linear space; it is baked only for the fixed terrain.
    N=128
    grid=np.arange(N)/(N-1)
    H=np.array([[hill((x-.5)*4.8,(y-.5)*3.5)*amp for x in grid] for y in grid])
    Y,X=np.mgrid[:N,:N]
    visibility=np.zeros_like(H)
    for direction in range(8):
        dx,dy=cos(direction*pi/4),sin(direction*pi/4)
        horizon=np.zeros_like(H)
        for radius in [2,4,8,12,20,30,45]:
            ix=np.clip(np.rint(X+dx*radius).astype(int),0,N-1)
            iy=np.clip(np.rint(Y+dy*radius).astype(int),0,N-1)
            distance=np.maximum(.01,np.hypot((ix-X)*4.8/(N-1),(iy-Y)*3.5/(N-1)))
            horizon=np.maximum(horizon,np.arctan((H[iy,ix]-H)/distance))
        visibility+=np.cos(horizon)**2/8
    visibility=np.clip(visibility*(1 if level==2 else .81),0,1)
    image=bpy.data.images.new('Visibility'+str(level+1),width=N,height=N,alpha=True)
    image.colorspace_settings.name='Non-Color'
    image.pixels.foreach_set(np.stack([visibility,visibility,visibility,np.ones_like(H)],axis=2).astype('float32').ravel())
    image.filepath_raw=str(ROOT/'scripts'/('bake'+str(level+1)+'.png'))
    image.file_format='PNG'
    image.save()
    for pol in list(ob.data.polygons)[:(ny-1)*(nx-1)]:pol.use_smooth=True
    paths=[]
    for t in np.arange(.012,h.max(),.047 if level==2 else .082):
        for path in find_contours(h,t):
            if len(path)>2:paths.append([((i/(nx-1)-.5)*4.8,(j/(ny-1)-.5)*3.5,base+t*amp+.006) for j,i in path])
    paths.append([verts[p] for p in [*perimeter,perimeter[0]]])
    lines('Isolines'+str(level+1),paths,rim[level],.0064 if level==2 else .005).parent=parent
    for z,mat,w in [(base-.12,rim[level],.006),(base-.096,seam,.004)]:
        lines('Edge'+str(level+1),[[(-2.4,-1.75,z),(2.4,-1.75,z),(2.4,1.75,z),(-2.4,1.75,z),(-2.4,-1.75,z)]],mat,w).parent=parent
    # Calibration marks engraved into the edge.
    ticks=[[(-2.32+i*.08,-1.752,base-.084),(-2.32+i*.08,-1.752,base-(.035 if i%5==0 else .062))] for i in range(59)]
    lines('Scale'+str(level+1),ticks,seam,.006).parent=parent
bpy.ops.export_scene.gltf(filepath=str(ROOT/'scripts/relief-source.glb'),export_format='GLB',export_yup=True)

# Original studio panorama with softboxes for image-based lighting.
w,h=256,128
yy,xx=np.mgrid[:h,:w]
rgb=np.ones((h,w,3),dtype='float32')*np.array([.075,.11,.14])
for cx,cy,sx,sy,col in [(.21,.67,.08,.12,[4,6,5]),(.66,.6,.055,.2,[2,4,6]),(.9,.8,.12,.05,[5,5,4])]:
    rgb+=np.exp(-(((xx/w-cx)/sx)**4+((yy/h-cy)/sy)**4))[:,:,None]*col
img=bpy.data.images.new('Studio',width=w,height=h,float_buffer=True)
img.pixels.foreach_set(np.concatenate((rgb,np.ones((h,w,1))),axis=2).astype('float32').ravel())
img.filepath_raw=str(OUT/'studio.hdr')
img.file_format='HDR'
img.save()
world=bpy.data.worlds.new('Studio')
world.use_nodes=True
scene.world=world
env=world.node_tree.nodes.new('ShaderNodeTexEnvironment')
env.image=img
world.node_tree.links.new(env.outputs[0],world.node_tree.nodes['Background'].inputs[0])
def light(loc,power,size,color):
    bpy.ops.object.light_add(type='AREA',location=loc)
    o=bpy.context.object
    o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
    o.data.energy=power
    o.data.shape='DISK'
    o.data.size=size
    o.data.color=color
light((-4,-3,7),480,5,(.78,1,.92))
light((5,4,5),520,4,(.68,.88,1))
bpy.ops.object.camera_add(location=(6.2,-8.8,5.85))
cam=bpy.context.object
cam.rotation_euler=(Vector((0,0,.16))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'
cam.data.ortho_scale=6.65
scene.camera=cam
scene.render.engine='CYCLES'
scene.cycles.samples=10
scene.cycles.use_denoising=False
scene.render.film_transparent=True
scene.render.resolution_percentage=100
scene.render.resolution_x=920
scene.render.resolution_y=780
scene.render.image_settings.file_format='PNG'
scene.render.filepath=str(OUT/'relief.png')
bpy.ops.render.render(write_still=True)
