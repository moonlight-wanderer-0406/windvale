"""Bake a periodic directional gravity-wave spectrum and impact ripples in Blender."""
import math, struct, zlib, json
import bpy
import numpy as np
from model import ASSETS, TAU, Model

SIZE, FRAMES, PERIOD, TILE = 128, 48, 8., 19.6

def png(path,rgb):
    h,w,_=rgb.shape
    def chunk(name,data):
        return struct.pack('>I',len(data))+name+data+struct.pack('>I',zlib.crc32(name+data)&0xffffffff)
    data=b''.join(b'\0'+row.tobytes() for row in rgb)
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(data,9))+chunk(b'IEND',b''))

def smooth(a,b,x):
    t=max(0,min(1,(x-a)/(b-a)))
    return t*t*(3-2*t)

def coast(z):
    x=7.8+.68*math.sin(z*.18)+.33*math.sin(z*.45+1.2)
    x+=(10.8-x)*smooth(2.5,3.4,z)*(1-smooth(11.5,12.7,z))
    return x+3.2*smooth(22,48,z)+4.4*(1-smooth(-43,-27,z))

def bake():
    rng=np.random.default_rng(330)
    modes=[]
    for band,count,amp in [(3,8,.033),(7,10,.011),(17,15,.0036),(37,20,.00135)]:
        for _ in range(count):
            theta=rng.normal(.97,.54)
            f=rng.uniform(band*.41,band)
            a,b=round(f*math.cos(theta)),round(f*math.sin(theta))
            if a==b==0:b=1
            k=TAU*math.hypot(a,b)/TILE
            freq=max(1,round(math.sqrt(9.81*k)*PERIOD/TAU))
            modes.append((a,b,amp*rng.uniform(.48,1.07),freq,rng.uniform(0,TAU)))
    yy,xx=(np.mgrid[:SIZE,:SIZE]+.5)/SIZE
    sea=np.zeros((6*SIZE,8*SIZE,3),np.uint8)
    ripples=np.zeros_like(sea)
    for frame in range(FRAMES):
        t=frame/FRAMES
        h=np.zeros_like(xx);dx=h.copy();dz=h.copy()
        for a,b,amp,f,phase in modes:
            arg=TAU*(a*xx+b*yy-f*t)+phase
            h+=amp*np.sin(arg);d=amp*TAU/TILE*np.cos(arg)
            dx+=a*d;dz+=b*d
        window=np.s_[(frame//8)*SIZE:(frame//8+1)*SIZE,(frame%8)*SIZE:(frame%8+1)*SIZE]
        sea[window]=(np.clip(np.stack((dx/.45,dz/.45,h/.34),axis=-1)*.5+.5,0,1)*255).round()
        # A short train of wavefronts disperses outward and dies out before the tile boundary.
        px=(xx-.5)*2;pz=(yy-.5)*2
        radius=np.sqrt(px*px+pz*pz)
        phi=TAU*(4.1*radius-2*t)+.26*np.sin(3*px+5*pz+TAU*t)
        env=np.minimum(1,radius*12)*(1-np.clip(radius,0,1))**1.28
        packet=.21+.79*(.5+.5*np.cos(TAU*(radius-t)))**1.8
        slope=np.cos(phi)*env*packet
        field=np.stack((slope*px/(radius+.001),slope*pz/(radius+.001),np.sin(phi)*env*packet),axis=-1)
        ripples[window]=((field*.5+.5)*255).round().clip(0,255)
    for name,image in [('current',sea),('ripples',ripples)]:
        path=ASSETS/(name+'.png')
        png(path,image)
        im=bpy.data.images.load(str(path))
        im.colorspace_settings.name='Non-Color';im.pack()
    m=Model('River_Surface')
    pts=[];faces=[]
    for row in range(217):
        z=-149+row*206/216
        shore=coast(z)-.38
        for col in range(113):
            x=shore+(98-shore)*(col/112)**1.24
            pts.append((x,-1.50,z))
            if row<216 and col<112:
                i=row*113+col
                faces.append((i,i+113,i+114,i+1))
    m.add(pts,faces,'398f9b','Water',True)
    m.finish()
    surface=bpy.data.objects['River_Surface_Water']
    cfg={'size':SIZE,'frames':FRAMES,'columns':8,'period':PERIOD,'tile':TILE,'slopeRange':.45,'heightRange':.34}
    surface['playback']=json.dumps(cfg)
    # The editable material previews the same baked wave cycle on Blender's timeline.
    water=surface.data.materials[0]
    nt=water.node_tree;nodes=nt.nodes
    bs=nodes.get('Principled BSDF')
    bs.inputs['Transmission Weight'].default_value=.20
    geom=nodes.new('ShaderNodeNewGeometry')
    scale=nodes.new('ShaderNodeVectorMath');scale.operation='MULTIPLY'
    scale.inputs[1].default_value=(1/TILE,-1/TILE,0)
    nt.links.new(geom.outputs['Position'],scale.inputs[0])
    fract=nodes.new('ShaderNodeVectorMath');fract.operation='FRACTION';nt.links.new(scale.outputs[0],fract.inputs[0])
    tile=nodes.new('ShaderNodeVectorMath');tile.operation='MULTIPLY';tile.inputs[1].default_value=(1/8,-1/6,0)
    nt.links.new(fract.outputs[0],tile.inputs[0])
    offset=nodes.new('ShaderNodeVectorMath');offset.operation='ADD';nt.links.new(tile.outputs[0],offset.inputs[0])
    for i,expr in enumerate(['(floor((frame-1)/4)%8)/8','1-(floor((frame-1)/32)%6)/6']):
        offset.inputs[1].driver_add('default_value',i).driver.expression=expr
    tex=nodes.new('ShaderNodeTexImage');tex.image=bpy.data.images['current.png'];nt.links.new(offset.outputs[0],tex.inputs[0])
    sep=nodes.new('ShaderNodeSeparateColor');nt.links.new(tex.outputs[0],sep.inputs[0])
    bump=nodes.new('ShaderNodeBump');bump.inputs['Distance'].default_value=.68
    nt.links.new(sep.outputs['Blue'],bump.inputs['Height']);nt.links.new(bump.outputs['Normal'],bs.inputs['Normal'])
    # Keep the contact-wave atlas with the native material for editing and rebaking.
    atlas=nodes.new('ShaderNodeTexImage');atlas.image=bpy.data.images['ripples.png'];atlas.label='Local impact waves'
    bpy.context.scene.frame_end=192


def cliff_noise(x, z):
    def sample(i, j):
        return (math.sin(i*127.1+j*311.7)*43758.5453) % 1
    ix, iz = math.floor(x), math.floor(z)
    u, v = smooth(0, 1, x-ix), smooth(0, 1, z-iz)
    a = (1-u)*sample(ix, iz) + u*sample(ix+1, iz)
    b = (1-u)*sample(ix, iz+1) + u*sample(ix+1, iz+1)
    return (1-v)*a + v*b


def cascades():
    # Follow the strata and ledges of the escarpment in landscape.js.
    streams = [(.20,3.02,1,.52,.95,.3), (-.68,.71,1,.69,.67,3),
               (1.28,.62,1,.64,.64,4.1), (3.26,.63,.59,.36,.51,3.3),
               (-2.71,.52,.66,.41,.58,6)]
    for index, (offset, width, height, depth, opacity, phase) in enumerate(streams):
        points, faces, coords = [], [], []
        for row in range(35):
            v = row/34
            span = width*(.78+.47*(1-v)**8+.05*math.sin(v*22+phase))
            center = 33.5+offset+math.sin(v*9+phase)*.12-v*v*1.78+.62*math.sin(v*5.3)
            for col in range(13):
                u = col/12
                x = center+(u-.5)*span
                relative = (x-33.5)/15
                relief = .72*cliff_noise(x*1.2,11.6)+1.34*cliff_noise(x*.36,79.8)
                top = 1+(11.28+relief)*max(0,1-abs(relative)**4.4)
                y = -1.47+v*height*(top+.015+1.47)
                t = min(1,max(0,(y+2.9)/(top+2.9)))
                folds = 1.6*(cliff_noise(x*.58+t*.35,t*6.6+5.7)-.5)
                folds += 1.02*(cliff_noise(x*1.19-t*.61,t*2.81+13.7)-.5)
                folds += .48*(cliff_noise(x*2.19+t*.87,t*9.9+6.7)-.52)
                folds += .21*math.sin(t*29+x*.76)+.12*math.sin(t*60-x*.31)
                z = -45.9-relative*relative*7.9-4.96*t**1.36
                z += folds*min(1,max(0,(abs(x-33.5)-1.58)*.62))+depth+.073*math.sin(u*27+v*7.1)
                points.append((x,y,z))
                coords.append((u,1-v))
                if row<34 and col<12:
                    i = row*13+col
                    faces.append((i,i+1,i+14,i+13))
        m = Model('Cascade'+str(index))
        m.add(points,faces,'c9e8e6','Falls',True)
        m.finish()
        ob = bpy.data.objects[m.name+'_Falls']
        ob['cascadeOpacity'] = opacity
        uv = ob.data.uv_layers.active.data
        for loop in ob.data.loops:
            uv[loop.index].uv = coords[loop.vertex_index]

