"""Render four daylight cumulus studies from layered, sunlit ellipsoids."""
import math
import struct
import zlib
import numpy as np
from finishes import lattice


def bank(seed):
    rng=np.random.default_rng(seed)
    v,u=np.mgrid[:264,:448]/np.array([263,447])[:,None,None]
    x,y=(u-.5)*3.9,1.55-2.20*v
    large=lattice(u,v,9,7,rng)-.5
    small=lattice(u,v,46,31,rng)-.5
    grain=lattice(u,v,117,83,rng)-.5
    px=x+.078*large+.018*small
    py=y+.10*large+.033*small+.008*grain
    front=np.full_like(x,-4.)
    silhouette=np.full_like(x,-4.)
    centers=[]
    peak=rng.uniform(-.29,.34)
    for i in range(11):
        cx=-1.28+i*.253
        core=math.exp(-((cx-peak)/.52)**2)
        cy=.02+.20*core+rng.uniform(-.046,.064)
        r=.18+.123*core+rng.uniform(.035,.10)
        centers.append((cx,cy,rng.uniform(-.18,.15),r*1.22,r,r))
    for dx,cy,rx,ry in [(-.61,.26,.31,.25),(-.36,.45,.28,.29),(.30,.35,.31,.30),
                         (-.14,.62,.30,.31),(.13,.73,.25,.29),(.045,.96,.175,.19)]:
        centers.append((peak+dx,cy,rng.uniform(-.08,.15),rx,ry,rx*.94))
    height_factor={610:1.12,876:.57,322:1.0,719:.72}[seed]
    centers=[(cx,cy*height_factor,cz,rx,ry*height_factor,rz) for cx,cy,cz,rx,ry,rz in centers]
    shapes=list(centers)
    for cx,cy,cz,rx,ry,rz in centers:
        for i in range(11):
            angle=rng.uniform(0,math.tau)
            lift=rng.uniform(-.87,.95)
            span=math.sqrt(1-lift*lift)
            size=rng.uniform(.24,.49)
            shapes.append((cx+rx*.78*math.cos(angle)*span,cy+ry*.78*lift,cz+rz*.83*math.sin(angle)*span,
                           rx*size,ry*size*rng.uniform(.8,1.15),rz*size))
    for cx,cy,cz,rx,ry,rz in shapes:
        radial=1-((px-cx)/rx)**2-((py-cy)/ry)**2
        silhouette=np.maximum(silhouette,radial*min(rx,ry))
        surface=np.where(radial>0,cz+rz*np.sqrt(np.maximum(0,radial)),-4.)
        front=np.maximum(front,surface)
    alpha=np.clip((silhouette+.026)*23,0,1)
    alpha=alpha*alpha*(3-2*alpha)
    relief=np.where(alpha>.01,front,0)+large*.048+small*.013+grain*.003
    dzdy,dzdx=np.gradient(relief,-2.20/263,3.9/447)
    light=np.clip((.60*dzdx-.75*dzdy+.50)/np.sqrt(1+dzdx*dzdx+dzdy*dzdy),-1,1)
    shade=np.zeros_like(x)
    for d in (4,10,21,37):
        neighbour=np.roll(relief,(d,d),axis=(0,1))
        shade=np.maximum(shade,np.clip((neighbour-relief-d*.007)*2.5,0,1))
    brightness=np.clip(.36+.39*light+.23*np.clip(y+.16,0,1)+.075*large-.30*shade,0,1)
    brightness=brightness*brightness*(3-2*brightness)
    dark=np.array([139,155,174])
    light_color=np.array([255,245,216])
    rgb=dark+(light_color-dark)*brightness[:,:,None]
    # Sunlit rims lose density in little wisps around the edge.
    rim=np.exp(-np.maximum(0,silhouette)*32)*.18
    rgb+=(252-rgb)*rim[:,:,None]
    return np.dstack((np.clip(rgb,0,255),255*alpha)).astype(np.uint8)


def bake(path):
    atlas=np.vstack([np.hstack([bank(610),bank(876)]),np.hstack([bank(322),bank(719)])])
    h,w,_=atlas.shape
    def chunk(kind,data):
        return struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data)&0xffffffff)
    rows=b''.join(b'\0'+row.tobytes() for row in atlas)
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',w,h,8,6,0,0,0))+
                     chunk(b'IDAT',zlib.compress(rows,9))+chunk(b'IEND',b''))
