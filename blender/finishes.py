"""Seamless, metre-scale pigments and tangent normals for old building finishes."""
import bpy
import numpy as np
from math import cos, sin, sqrt
from mathutils.bvhtree import BVHTree
from mathutils import Vector


def lattice(u, v, columns, rows, rng):
    grid=rng.random((rows,columns))
    x,y=u*columns,v*rows
    i,j=np.floor(x).astype(int),np.floor(y).astype(int)
    a,b=x-i,y-j
    a=a*a*(3-2*a)
    b=b*b*(3-2*b)
    low=grid[j%rows,i%columns]*(1-a)+grid[j%rows,(i+1)%columns]*a
    high=grid[(j+1)%rows,i%columns]*(1-a)+grid[(j+1)%rows,(i+1)%columns]*a
    return low*(1-b)+high*b


def packed(name, rgb, data=False):
    size=rgb.shape[0]
    image=bpy.data.images.new(name,width=size,height=size,alpha=False,is_data=data)
    pixels=np.ones((size,size,4),dtype=np.float32)
    pixels[:,:,:3]=np.clip(rgb,0,1)
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    return image


def make(kind):
    rng=np.random.default_rng({'Limewash':81,'Stone':63,'Roof':29,'Timber':44}[kind])
    v,u=(np.mgrid[:512,:512]+.5)/512
    broad=lattice(u,v,4,4,rng)
    medium=lattice(u,v,13,12,rng)
    fine=lattice(u,v,79,71,rng)
    grain=rng.normal(0,.11,u.shape)
    depth=.43*broad+.33*medium+.24*fine+grain*.18
    if kind=='Timber':
        bent=u+.019*np.sin(v*2*np.pi)+.036*(medium-.5)
        fibres=lattice(bent,v,99,4,rng)
        rings=(.5+.5*np.cos(2*np.pi*(28*bent+.9*broad)))**8
        depth=.23*broad+.58*fibres-.19*rings+.13*fine
    if kind=='Roof':
        veins=lattice(u+.055*medium,v,57,10,rng)
        depth=.34*broad+.33*medium+.22*veins+.11*fine
    pits=np.clip((.48-fine)*2.2,0,.65)
    relief_contrast={'Limewash':.14,'Stone':.21,'Roof':.25,'Timber':.33}[kind]
    value=np.clip(.947+relief_contrast*(depth-.49)+grain*.026-pits*.023,.78,1)
    pigment=np.stack((value+.009*broad,value+.001*medium,value-.012*broad),axis=-1)
    dx=(np.roll(depth,1,1)-np.roll(depth,-1,1))*1.35
    dy=(np.roll(depth,1,0)-np.roll(depth,-1,0))*1.35
    normal=np.stack((dx,dy,np.ones_like(dx)),axis=-1)
    normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
    return packed(kind+' pigment',pigment),packed(kind+' relief',normal*.5+.5,True)


def bake_shelter():
    """Bake short-range occlusion into linear pigments before grouping the buildings."""
    meshes=[o.data for o in bpy.context.scene.objects if o.type=='MESH'
            and o.data.materials and o.data.materials[0].name in
            ('Roof','Stone','Limewash','Timber','Metal','Cloth')]
    vertices,faces=[],[]
    for mesh in meshes:
        start=len(vertices)
        vertices.extend(v.co.copy() for v in mesh.vertices)
        faces.extend(tuple(start+i for i in p.vertices) for p in mesh.polygons)
    tree=BVHTree.FromPolygons(vertices,faces)
    sunlight=Vector((-25,-31,31)).normalized()
    samples=[]
    for i in range(12):
        z=sqrt((i+.5)/12)
        r=sqrt(1-z*z)
        samples.append((cos(i*2.39996)*r,sin(i*2.39996)*r,z,.68+.38*(i%5)))
    for mesh in meshes:
        pigment=mesh.color_attributes['Pigment']
        values=np.empty((len(mesh.vertices),4),np.float32)
        pigment.data.foreach_get('color',values.ravel())
        for i,v in enumerate(mesh.vertices):
            n=v.normal
            if n.length_squared<.1: continue
            tangent=n.orthogonal().normalized()
            bitangent=n.cross(tangent)
            point=v.co+n*.022
            cover=0.
            for a,b,c,limit in samples:
                direction=tangent*a+bitangent*b+n*c
                distance=tree.ray_cast(point,direction,limit)[3]
                if distance is not None: cover+=1-min(1,distance/limit)**.7
            shade=1-.56*cover/len(samples)
            if mesh.name.startswith('Highgarden_Castle') and n.dot(sunlight)>.12:
                blocked=tree.ray_cast(point,sunlight,19)[3]
                if blocked is not None:shade*=.76
            values[i,:3]*=(shade,shade+.012*(1-shade),shade+.08*(1-shade))
        pigment.data.foreach_set('color',values.ravel())
