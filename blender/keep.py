"""Masonry halls and chapel with through-cut lancets, tile dormers and lead hips."""
import math
from model import R
import architecture as a


def light(m,span,base,top,width,sill,window_height,chapel=False):
    r=width/2
    head=sill+window_height
    spring=head-1.64*r
    jamb=[(-r,sill),(-r,spring),(-r*.91,spring+.53*r),(-r*.54,spring+1.10*r),
          (0,head),(r*.54,spring+1.10*r),(r*.91,spring+.53*r),(r,spring),(r,sill)]
    shell=[(-span/2,sill),*jamb,(span/2,sill),(span/2,top),(-span/2,top)]
    m.prism(shell,-.16,.32,'d6c9ac','Limewash')
    m.box(0,(base+sill)/2,-.16,span,sill-base,.32,'d6c9ac','Limewash')
    m.prism(jamb,-.244,.036,'58695f','Glass')
    reveal=.12 if chapel else .064
    for (u,v),(u2,v2) in zip(jamb,jamb[1:]):
        def outside(x,y):
            return (x*(1+reveal/r),y+max(0,(y-spring)/(head-spring))*reveal)
        edge=[(u,v),(u2,v2),outside(u2,v2),outside(u,v)]
        m.prism(edge,-.026,.16,'c1b49a')
    m.box(0,sill-.028,.008,width+.19,.088,.26,'d1c2a3',chamfer=.017)
    m.box(0,(head+sill)/2-.07,-.18,.045,window_height-.19,.062,'978f76')
    m.box(0,sill+window_height*.42,-.18,width*.96,.037,.06,'8c8774','Metal')
    if chapel:
        for sign in [-1,1]:
            center=sign*width*.22
            m.box(center,(spring+sill)/2,-.13,.061,spring-sill,.10,'b6aa8c')
            arc=[(center+.21*width*math.cos(i*math.pi/14),
                  spring+.31*width*math.sin(i*math.pi/14),-.13) for i in range(15)]
            m.tube(arc,[.035]*len(arc),'b6aa8c','Stone',7)
        for dx,dy in [(-.19,0),(.19,0),(0,.27)]:
            pos=[(dx+.155*math.cos(i*math.tau/24),spring+.38+dy+.155*math.sin(i*math.tau/24),-.135) for i in range(25)]
            m.tube(pos,[.021]*len(pos),'c4b698','Stone',7)


def hip(m,w,d,y,rise):
    x,z=w/2+.26,d/2+.25
    ridge=max(.24,z-.67*x)
    corners=[(-x,y,-z),(x,y,-z),(x,y,z),(-x,y,z)]
    ridges=[(0,y+rise,-ridge),(0,y+rise,ridge)]
    pitch=[(corners[0],corners[1],ridges[0],ridges[0]),(corners[1],corners[2],ridges[1],ridges[0]),
           (corners[2],corners[3],ridges[1],ridges[1]),(corners[3],corners[0],ridges[0],ridges[1])]
    for left,right,upper,lower in pitch:
        def at(u,t):
            return tuple(((1-u)*left[k]+u*right[k])*(1-t)+((1-u)*lower[k]+u*upper[k])*t for k in range(3))
        for j in range(10):
            lo,hi=j/10,(j+1)/10
            count=max(2,round(math.dist(at(0,lo),at(1,lo))/.43))
            for i in range(count):
                u,v=i/count,(i+1)/count
                tile=[at(u,lo),at(v,lo),at(v,hi),at(u,hi)]
                if math.dist(tile[2],tile[3])<.001:tile.pop()
                a.cap_tile(m,tile,R.choice(['718284','718688','657b80','71878a','607980']),.038)
        m.beam(left,lower,.064,'96a7a1','Metal',8)
    m.beam(ridges[0],ridges[1],.091,'91a29b','Metal',10)


def hall(m,w,d,h,kind):
    chapel=kind=='chapel'
    for j in range(4):
        side=j%2
        span=d if side else w
        angle=j*math.pi/2
        radius=(w if side else d)/2
        face=m.local(math.sin(angle)*radius,0,math.cos(angle)*radius,angle)
        stories=[(0,h)] if chapel else [(0,h*.51),(h*.51,h)]
        for floor,(base,top) in enumerate(stories):
            bays=1 if chapel and not side else (3 if span>4 else 2)
            pitch=span/bays
            for i in range(bays):
                bay=face.local(-span/2+(i+.5)*pitch)
                tall=top-base
                width=min(pitch*.53,1.68 if chapel else .78)
                light(bay,pitch,base,top,width,base+tall*(.32 if floor else .25),
                      tall*(.57 if chapel else .48),chapel and bays==1)
        for u in [-span/2+.13,span/2-.13]:
            for top,wid,depth in [(h*.70,.28,.29),(h*.40,.36,.38),(h*.16,.45,.48)]:
                face.box(u,top/2,.018,wid,top,depth,'c3b698',chamfer=.03)
                face.box(u,top,.025,wid+.066,.085,depth+.07,'d7c8a8',chamfer=.021)
        if not chapel:
            face.box(0,h*.51+.02,.007,span+.07,.12,.26,'cbbd9e',chamfer=.021)
    for level,delta in [(h-.20,.17),(h-.07,.32),(h+.07,.40)]:
        m.box(0,level,0,w+delta,.11,d+delta,'c4b698',chamfer=.033)
    if kind=='keep':
        hip(m,w,d,h+.10,2.42)
        for x in [-1.23,1.23]:
            dorm=m.local(x,h+.13,d/2-.32)
            dorm.prism([(-.43,0),(.43,0),(.43,.63),(0,1.06),(-.43,.63)],0,.73,'c8b99b')
            a.arch(dorm,0,.075,.38,.34,.65)
            for s in [-1,1]:
                a.cap_tile(dorm,[(0,1.15,-.45),(0,1.15,.46),(s*.51,.61,.46),(s*.51,.61,-.45)],a.SLATE[2])
        return
    rise=2.89 if chapel else 2.17
    for end in [-1,1]:
        outline=[(-w/2,h-.04),(w/2,h-.04)]
        outline.extend((u*w/2,h+rise*(1-abs(u))**1.28) for u in (1-j/12 for j in range(25)))
        m.prism(outline,end*d/2,.17,'d2c2a3','Limewash')
    a.roof(m,w,d,h,rise,a.SLATE,False,True)
    if chapel:
        oculus=[(.29*math.cos(i*math.tau/24),h+.81+.29*math.sin(i*math.tau/24)) for i in range(24)]
        m.prism(oculus,d/2+.115,.07,'56706c','Glass')
        ring=[(u*1.15,h+.81+(v-h-.81)*1.15,d/2+.17) for u,v in oculus]
        m.tube(ring+[ring[0]],[.048]*25,'d3c4a9','Stone',8)


def cypress(m,x,y,z,h):
    m.beam((x,y,z),(x+.015,y+h*.56,z),h*.048,'736848','Bark',8)
    for branch in range(6):
        angle=branch*2.39996
        off=h*.077 if branch else 0
        height=h*(.90-.068*branch)
        cx=x+off*math.cos(angle)
        cz=z+off*math.sin(angle)
        profile=[(y+h*.16,h*.034),(y+h*.28,h*.087),(y+h*.43,h*.090),
                 (y+height*.78+h*.14,h*.045),(y+height+h*.14,.012)]
        m.lathe(cx,cz,profile,['506d52','607858','69805b','597854','75895c','647e59'][branch],'Leaves',11)


def ward(m):
    # A continuous stone enclosure follows the edge of the summit terrace.
    outline=[(-6.9,-3.9),(-3.5,-5.4),(3.5,-5.4),(6.65,-3.5),(7.18,2.9),(5.28,6.67),
             (1.55,7.49),(-1.36,8.17),(-4.24,8.17),(-6.89,5.38),(-7.22,1.24)]
    n=len(outline)
    m.add([(x,y,z) for y in [-3.6,.11] for x,z in outline],
          [tuple(reversed(range(n,2*n)))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],
          'b6ab8a','Stone')
    for i,((x,z),(u,v)) in enumerate(zip(outline,outline[1:]+outline[:1])):
        if i==7:continue
        dist=math.hypot(u-x,v-z)
        side=m.local((x+u)/2,0,(z+v)/2,-math.atan2(v-z,u-x))
        height=1.18 if i in (5,6,8) else 1.57
        side.box(0,(height-1.16)/2,0,dist+.12,height+1.16,.48,'bdb195')
        side.box(0,height,0,dist+.13,.13,.59,'d0c3a6',chamfer=.023)
        for j in range(max(2,round(dist/.75))):
            px=(j+.5)*dist/max(2,round(dist/.75))-dist/2
            side.box(px,height+.23,0,.34,.41,.43,'cabd9f',chamfer=.021)
        for j in range(2):
            side.box((j-.5)*dist*.58,height*.42,0,.28,height*.93,.65,'b4a98e',chamfer=.032)
    for x,z,h in [(-6.52,4.1,2.35),(-5.57,5.35,1.91),(4.88,4.5,2.58),
                  (3.56,5.87,1.73),(1.68,6.33,1.66),(-7.66,1.75,2.35),
                  (6.89,4.97,1.65),(4.53,8.0,2.74),(-5.26,8.24,2.08)]:
        cypress(m,x,.08,z,h)
