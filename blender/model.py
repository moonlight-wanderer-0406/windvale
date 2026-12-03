"""Mesh construction in metres, using town coordinates (X east, Y up, Z south)."""
import math
import random
from collections import defaultdict
from functools import lru_cache
from pathlib import Path
import bpy
from mathutils import Vector
import numpy as np
import finishes

BASE = Path(__file__).resolve().parents[1]
ASSETS = BASE / 'assets'
ASSETS.mkdir(exist_ok=True)
R = random.Random(4726)
TAU = math.tau
MATERIALS = {}
PROJECT = bpy.context.scene.collection

@lru_cache(None)
def linear(color):
    channels = [int(color[i:i+2], 16)/255 for i in (0,2,4)]
    return tuple(c/12.92 if c < .04045 else ((c+.055)/1.055)**2.4 for c in channels)

def grain_image():
    rng = np.random.default_rng(22)
    size = 256
    y,x = np.mgrid[:size,:size] / size
    broad = np.zeros_like(x)
    for freq,amp in [(1,.045),(3,.029),(8,.024),(22,.014)]:
        for _ in range(4):
            a,b = rng.integers(-freq,freq+1,2)
            broad += amp*np.cos(TAU*(a*x+b*y)+rng.random()*TAU)
    grey=np.clip(.92+broad*.31+rng.normal(0,.022,x.shape),.73,1)
    pixels=np.ones((size,size,4),dtype=np.float32)
    pixels[:,:,:3]=grey[:,:,None]
    im=bpy.data.images.new('Lime and slate • hand-stippled grain',width=size,height=size)
    im.pixels.foreach_set(pixels.ravel())
    im.pack()
    return im

def setup():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    grain=grain_image()
    for key,rough in [('Stone',.89),('Limewash',.88),('Timber',.74),('Roof',.71),('Glass',.22),('Windowpane',.19),('Metal',.42),('Leaves',.85),('Bark',.92),('Cloth',.94),('Water',.19),('Falls',.31)]:
        m=bpy.data.materials.new(key)
        bs=m.node_tree.nodes.get('Principled BSDF')
        bs.inputs['Roughness'].default_value=rough
        bs.inputs['Metallic'].default_value=.46 if key=='Metal' else 0
        bs.inputs['IOR'].default_value=1.333 if key=='Water' else 1.46
        m.use_backface_culling=key not in ('Leaves','Cloth','Water')
        col=m.node_tree.nodes.new('ShaderNodeVertexColor')
        col.layer_name='Pigment'
        color=col.outputs['Color']
        if key=='Windowpane':
            bs.inputs['Alpha'].default_value=.23
            m.use_backface_culling=False
        if key in ('Stone','Limewash','Timber','Roof','Bark'):
            tex=m.node_tree.nodes.new('ShaderNodeTexImage')
            tex.image=grain
            if key!='Bark':
                tex.image,relief=finishes.make(key)
                height=m.node_tree.nodes.new('ShaderNodeTexImage')
                height.image=relief
                normal=m.node_tree.nodes.new('ShaderNodeNormalMap')
                normal.inputs['Strength'].default_value=.22 if key=='Limewash' else .32
                m.node_tree.links.new(height.outputs['Color'],normal.inputs['Color'])
                m.node_tree.links.new(normal.outputs['Normal'],bs.inputs['Normal'])
            mul=m.node_tree.nodes.new('ShaderNodeMixRGB')
            mul.blend_type='MULTIPLY'
            mul.inputs[0].default_value=1
            m.node_tree.links.new(color,mul.inputs[1])
            m.node_tree.links.new(tex.outputs['Color'],mul.inputs[2])
            color=mul.outputs[0]
        m.node_tree.links.new(color,bs.inputs['Base Color'])
        MATERIALS[key]=m

class Model:
    def __init__(self,name,offset=(0,0,0),yaw=0):
        self.name=name
        self.offset=offset
        self.yaw=yaw
        self.parts=defaultdict(lambda:[[],[],[],[]])

    def local(self,x=0,y=0,z=0,yaw=0):
        c,s=math.cos(self.yaw),math.sin(self.yaw)
        px,py,pz=self.offset
        frame=Model(self.name,(px+c*x+s*z,py+y,pz+c*z-s*x),self.yaw+yaw)
        frame.parts=self.parts
        return frame

    def add(self,points,faces,tone,kind='Stone',smooth=False):
        verts,polys,colors,shading=self.parts[kind]
        start=len(verts)
        rgba=linear(tone)
        for x,y,z in points:
            xx=x*math.cos(self.yaw)+z*math.sin(self.yaw)+self.offset[0]
            zz=z*math.cos(self.yaw)-x*math.sin(self.yaw)+self.offset[2]
            verts.append((xx,-zz,y+self.offset[1]))
            colors.append((*rgba,1))
        for face in faces:
            polys.append(tuple(i+start for i in face))
            shading.append(smooth)

    def prism(self,outline,z,d,tone,kind='Stone'):
        n=len(outline)
        area=sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(outline,outline[1:]+outline[:1]))
        if area<0: outline=list(reversed(outline))
        points=[(x,y,zz) for zz in (z-d/2,z+d/2) for x,y in outline]
        faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]
        faces.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
        self.add(points,faces,tone,kind)

    def box(self,x,y,z,w,h,d,tone,kind='Stone',chamfer=0):
        a,b=w/2,h/2
        e=min(a*.4,b*.4,chamfer)
        outline=[(-a,-b),(a,-b),(a,b),(-a,b)]
        if e: outline=[(-a+e,-b),(a-e,-b),(a,-b+e),(a,b-e),(a-e,b),(-a+e,b),(-a,b-e),(-a,-b+e)]
        self.prism([(x+u,y+v) for u,v in outline],z,d,tone,kind)

    def tube(self,points,radii,tone,kind='Timber',n=10):
        pp=list(map(Vector,points))
        vertices=[]
        normal=None
        for i,p in enumerate(pp):
            tangent=(pp[min(i+1,len(pp)-1)]-pp[max(0,i-1)]).normalized()
            if normal is None: normal=tangent.orthogonal().normalized()
            normal=(normal-tangent*normal.dot(tangent)).normalized()
            cross=tangent.cross(normal)
            for j in range(n):
                a=TAU*j/n
                vertices.append(p+(normal*math.cos(a)+cross*math.sin(a))*radii[i])
        faces=[tuple(reversed(range(n))),tuple(range(len(vertices)-n,len(vertices)))]
        for i in range(len(pp)-1):
            for j in range(n):
                k=i*n+j
                l=i*n+(j+1)%n
                faces.append((k,l,l+n,k+n))
        self.add(vertices,faces,tone,kind,True)

    def beam(self,a,b,r,tone,kind='Timber',sides=8):
        self.tube([a,b],[r,r],tone,kind,sides)

    def lathe(self,x,z,profile,tone,kind='Stone',n=36):
        pts=[(x+r*math.cos(TAU*j/n),y,z+r*math.sin(TAU*j/n)) for y,r in profile for j in range(n)]
        f=[tuple(range(n)),tuple(reversed(range(len(pts)-n,len(pts))))]
        for i in range(len(profile)-1):
            for j in range(n):
                a=i*n+j;b=i*n+(j+1)%n
                f.append((a,a+n,b+n,b))
        self.add(pts,f,tone,kind,True)

    def finish(self):
        coll=bpy.data.collections.new(self.name)
        PROJECT.children.link(coll)
        for kind,(points,faces,colors,smooth) in self.parts.items():
            name=self.name+'_'+kind
            data=bpy.data.meshes.new(name)
            data.from_pydata(points,[],faces)
            data.update()
            if data.validate(): raise ValueError('Invalid geometry '+name)
            obj=bpy.data.objects.new(name,data)
            coll.objects.link(obj)
            data.materials.append(MATERIALS[kind])
            attr=data.color_attributes.new(name='Pigment',type='BYTE_COLOR',domain='POINT')
            attr.data.foreach_set('color',np.asarray(colors,dtype='f').ravel())
            data.polygons.foreach_set('use_smooth',smooth)
            uv=data.uv_layers.new(name='Surface grain')
            # Box projection keeps joint and plaster grain at a consistent world scale.
            ids=np.empty(len(data.loops),np.int32)
            data.loops.foreach_get('vertex_index',ids)
            normals=np.empty(len(faces)*3,np.float32)
            data.polygons.foreach_get('normal',normals)
            axis=np.repeat(abs(normals.reshape(-1,3)).argmax(axis=1),[len(f) for f in faces])
            xyz=np.asarray(points)[ids]
            coords=np.stack((np.where(axis==0,xyz[:,1],xyz[:,0]),np.where(axis==2,xyz[:,1],xyz[:,2])),axis=1)
            uv.data.foreach_set('uv',(coords*.49).astype('f').ravel())
        return coll

