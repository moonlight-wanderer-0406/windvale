"""Windvale's limewashed village, curved tiled roofs, windows and hilltop keep."""
import math
from model import Model, R, TAU
from mathutils import Vector

OAK='674836'
CEDAR='936348'
CREAM='ead8ae'
PINE='385e50'
SAGE='678676'
DARK='383a33'
GOLD='c29a55'
STONE=['baa789','cabb9b','ad9e84','d3c0a0','b8ad90','bda988','c5b698']
RED=['b85338','bc5a3c','b96043','ae523e','cc7050','a9503a','ce7851']
TEAL=['486e64','51776d','68897b','58786e','668879','507467','5e8075']
SLATE=['637981','59747b','6b858a','68817e','738a8c']

def stonework(m,w,h,z,step=.36):
    for j in range(math.ceil(h/step)):
        x=-w/2
        while x<w/2-.05:
            length=min(w/2-x,R.uniform(.48,.99)*(.69 if x==-w/2 and j%2 else 1))
            if length>.065:
                m.box(x+length/2,j*step+step*.48,z+R.uniform(0,.024),length-.026,step-.031,.094,R.choice(STONE),chamfer=.04)
            x+=length

def arch(m,x,y,z,w,h,door=False):
    r=w/2
    spring=y+h-r
    if not door:
        sill=y+.045
        spring=y+h-r*1.56
        path=[(-r,sill),(-r,spring),(-r*.86,spring+r*.53),(-r*.48,spring+r*1.10),
              (0,y+h),(r*.48,spring+r*1.10),(r*.86,spring+r*.53),(r,spring),(r,sill)]
        lip=max(.035,w*.15)
        pane=[(x+u,v) for u,v in path]
        m.prism(pane,z+.018,.046,'485852','Glass')
        for j,((u,v),(u2,v2)) in enumerate(zip(path,path[1:])):
            def outer(px,py):
                return (x+px*(1+lip/r),py+lip*max(0,(py-spring)/(y+h-spring)))
            edge=[(x+u,v),(x+u2,v2),outer(u2,v2),outer(u,v)]
            m.prism(edge,z+.046,.13,'c5b79e')
        m.box(x,sill,z+.03,w+.17,.072,.21,'d2c4a8',chamfer=.013)
        m.box(x,y+h*.46,z+.058,.022,h*.81,.036,'9e9b82','Timber')
        m.box(x,y+h*.57,z+.059,w*.94,.029,.035,'7f8170','Timber')
        return
    face=[(x-r,y),(x+r,y)]+[(x+r*math.cos(i*math.pi/18),spring+r*math.sin(i*math.pi/18)) for i in range(19)]
    m.prism(face,z,.12,'49473c' if door else '405954','Timber')
    for i in range(11):
        a=i*math.pi/11+.013;b=(i+1)*math.pi/11-.013
        thick=.16+(.055 if i==5 else 0)
        rim=[(x+rad*math.cos(t),spring+rad*math.sin(t)) for rad,t in [(r,a),(r+thick,a),(r+thick,b),(r,b)]]
        m.prism(rim,z+.037,.205,R.choice(STONE))
    for s in [-1,1]:
        for j in range(5):
            ht=(h-r)/5
            m.box(x+s*(r+.082),y+(j+.5)*ht,z+.03,.17,ht-.012,.199,R.choice(STONE),chamfer=.012)
    for j in range(7):
        u=(j-3)*w/8
        top=spring+math.sqrt(max(.001,(r-.025)**2-u*u))-.04
        bottom=y+.04
        m.box(x+u,(top+bottom)/2,z+.076,w*.112,top-bottom,.034,R.choice(['6b5340','765c45','705943']) if door else PINE,'Timber')
    if door:
        for yy in [y+h*.23,y+h*.66]:m.box(x,yy,z+.105,w*.89,.075,.042,OAK,'Timber')
        m.lathe(x+w*.29,z+.155,[(y+.78,.034),(y+.84,.045)],GOLD,'Metal',12)

def window(m,x,y,z,w,h,shutters=False,box=False):
    detailed=w>.53 and m.name.startswith(('Boulangerie','Wintergarden','Tower_window','Landing_House'))
    m.box(x,y,z,w+.17,h+.18,.125,'635541','Timber')
    m.box(x,y,z+.073,w+.055,h+.06,.045,'5f6c5c' if detailed else SAGE,'Timber')
    for j in range(2):
        for k in range(2):
            tint=R.choice(['71978a','77968a','6c9289','668981','7d9d92'])
            u=x+(j-.5)*w*.49
            v=y+(k-.5)*h*.49
            if detailed:
                m.box(u,v,z+.104,w*.44,h*.46,.016,'777b67' if k else '4f584b','Timber')
                for stripe in range(3):
                    dx=(stripe*.051+.022)*w*(-1 if j else 1)
                    m.box(u+dx+(j-.5)*w*.28,v,z+.121+stripe%2*.006,w*.057,h*.455,.011,
                          ['b8ad90','cdc1a6','c7b799'][stripe],'Cloth')
                tint='a9c5b9'
            m.box(u,v,z+.145,w*.44,h*.45,.014,tint,'Windowpane' if detailed else 'Glass')
    for xx in [x-w*.5,x,x+w*.5]:m.box(xx,y,z+.163,.049,h+.04,.082,PINE,'Timber')
    m.box(x,y,z+.163,w+.05,.052,.075,PINE,'Timber')
    m.box(x,y-h*.51,z+.10,w+.28,.10,.38,R.choice(STONE),chamfer=.021)
    m.box(x,y+h*.52,z+.10,w+.19,.087,.24,CEDAR,'Timber')
    if shutters:
        for s in [-1,1]:
            u=x+s*w*.77
            m.box(u,y,z,w*.43,h+.04,.09,SAGE,'Timber')
            for j in range(8):
                m.box(u,y-h*.41+j*h*.116,z+.058,w*.36,h*.068,.095,PINE,'Timber')
            for yy in [y-h*.39,y+h*.39]:
                m.box(u,yy,z+.118,w*.42,.033,.027,'535348','Metal')
    if box: flowerbox(m,x,y-h*.53,z+.22,w+.13)

def flowerbox(m,x,y,z,w):
    m.box(x,y,z,w,.20,.31,CEDAR,'Timber',.022)
    m.box(x,y+.092,z,w+.065,.062,.37,OAK,'Timber')
    for _ in range(int(w*13)):
        a=x+R.uniform(-w*.46,w*.46);b=z+R.uniform(-.12,.12)
        h=R.uniform(.13,.37); end=(a+R.uniform(-.07,.07),y+h,b+.04)
        m.beam((a,y+.07,b),end,.012,'557147','Leaves',5)
        u,v,s=end
        ang=R.uniform(0,TAU)
        for side in [-1,1]:
            dx=.099*math.cos(ang+side*.88);dz=.099*math.sin(ang+side*.88)
            m.add([(u,v-.068,s),(u+.54*dx-.035,v+.024,s+.54*dz),
                   (u+dx,v+.045,s+dz),(u+.52*dx+.033,v-.01,s+.52*dz)],[(0,1,2,3)],
                  R.choice(['506a3e','6f8544','889759']),'Leaves')
        for k in range(4):
            t=k*TAU/4
            m.add([(u,v,s),(u+.063*math.cos(t+.45),v+.03,s+.063*math.sin(t+.45)),(u+.087*math.cos(t),v+.062,s+.087*math.sin(t)),(u+.053*math.cos(t-.5),v+.02,s+.053*math.sin(t-.5))],[(0,1,2,3)],R.choice(['d97978','f4c7ae','e8adbc','c494b2','eddbad']),'Leaves')

def rail(m,x,y,z,w):
    for s in [-1,1]:m.box(x+s*w*.49,y+.47,z,.155,.95,.155,CEDAR,'Timber',.024)
    for k in range(max(2,round(w/.29))):
        u=x-w*.45+k*w*.9/(max(2,round(w/.29))-1)
        m.lathe(u,z,[(y+.1,.047),(y+.2,.054),(y+.38,.031),(y+.53,.055),(y+.78,.037)],OAK,'Timber',8)
    for h in [.12,.84]:m.box(x,y+h,z,w+.10,.092,.14,CEDAR,'Timber',.019)

def chimney(m,x,y,z,h):
    m.box(x,y+h/2,z,.53,h,.56,'bda17d')
    for j in range(int(h/.19)):
        for i in range(2):
            m.box(x+(i-.5)*.262,y+j*.19+.085,z+.277,.24,.15,.07,R.choice(RED),chamfer=.018)
    for dy,w in [(0,.65),(.11,.75),(.21,.65)]:
        m.box(x,y+h+dy,z,w,.105,w,R.choice(STONE))
    for s in [-1,1]:
        m.lathe(x+s*.145,z,[(y+h+.22,.125),(y+h+.41,.10),(y+h+.50,.129),(y+h+.55,.132)],'ad684b','Roof',16)

def cap_tile(m,outline,tone,depth=.055):
    pts=[tuple(p) for p in outline]
    if (Vector(pts[1])-Vector(pts[0])).cross(Vector(pts[2])-Vector(pts[0])).y<0:pts.reverse()
    n=len(pts)
    v=[(x,y-depth,z) for x,y,z in pts]+pts
    f=[tuple(reversed(range(n))),tuple(range(n,n*2))]
    f += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    m.add(v,f,tone,'Roof')

def roof(m,w,d,eave,rise,palette,curved=False,small=False):
    half=w*.5+.38; length=d+.72
    def level(t,z):
        t=min(1,abs(t))
        bow=(1-t**1.72)**1.21 if curved else (1-t)**1.28
        return eave+rise*bow+.13*(2*z/length)**2-.08*math.cos(z/length*math.pi)
    profile=[(-half+i*half/12,level(-1+i/12,0)) for i in range(25)]
    # A thin structural shell leaves the gable windows open below the roof.
    for i in range(24):
        a,b=profile[i][0],profile[i+1][0]
        cap_tile(m,[(x,level(x/half,z)-.027,z) for x,z in
                    [(a,-length/2),(a,0),(b,0),(b,-length/2)]],palette[0],.108)
        cap_tile(m,[(x,level(x/half,z)-.027,z) for x,z in
                    [(a,0),(a,length/2),(b,length/2),(b,0)]],palette[0],.108)
    for zz in [-length*.5,length*.5]:
        outline=[(x,level(x/half,zz)) for x,_ in profile]
        m.prism(outline+[(x,y-.19) for x,y in reversed(outline)],zz,.125,OAK,'Timber')
        m.prism([(x,y+.019) for x,y in outline]+[(x,y-.045) for x,y in reversed(outline)],zz+math.copysign(.048,zz),.066,CREAM,'Timber')
    rows=6 if small else 11
    cols=max(6,round(length/(.61 if small else .395)))
    for side in [-1,1]:
        for row in range(rows):
            t0=row/rows;t1=(row+1)/rows
            for j in range(-1,cols):
                lo=max(-length/2,(j+row%2*.5)*length/cols-length/2)
                hi=min(length/2,(j+1+row%2*.5)*length/cols-length/2)
                if hi-lo<.05:continue
                lo+=.004;hi-=.004
                upper=max(0,t0-.024); lower=min(1,t1+.022)
                cham=min(.045,(hi-lo)*.16)
                outline=[(upper,lo),(lower-.013,lo),(lower,lo+cham),(lower+.006,(lo+hi)/2),(lower,hi-cham),(lower-.013,hi),(upper,hi)]
                pts=[(side*t*half,level(min(t,1),z)+.065+.052*(t-upper)/(lower-upper),z) for t,z in outline]
                cap_tile(m,pts,R.choice(palette),.047)
    for j in range(cols):
        z=(j+.5)*length/cols-length/2
        m.beam((0,level(0,z)+.088,z-length/cols*.49),(0,level(0,z)+.087,z+length/cols*.49),.112,R.choice(palette),'Roof',10)

def cottage(name,loc,w,d,h,rise,palette,yaw=0,baker=False,small=False):
    m=Model(name,loc,yaw)
    finish='e7cda3' if baker else R.choice(['ecd4aa','e7c99c','e8d7b6','dbcba4'])
    m.box(0,h/2,0,w,h,d,finish,'Limewash',.055)
    for s in [-1,1]:
        z=s*d/2
        outline=[(-w/2,h-.02),(w/2,h-.02)]
        for i in range(21):
            u=1-i/10
            shape=(1-abs(u))**1.28
            outline.append((u*w/2,h+.045+rise*shape))
        m.prism(outline,z,.12,finish,'Limewash')
    front=d*.5+.06
    for y in [.26,h*.55,h-.06]:
        m.box(0,y,0,w+.10,.15,d+.09,OAK if y>.3 else STONE[0],'Timber' if y>.3 else 'Stone')
    for x in [-w*.49,w*.49]:
        for z in [-d*.49,d*.49]:m.box(x,h*.50,z,.16,h,.16,CEDAR,'Timber',.016)
    if baker:
        for x in [-2.12,.12,2.05]:window(m,x,4.47,front,.90,1.12,True,True)
        m.box(-.48,3.68,front+.19,3.89,.12,.80,CEDAR,'Timber')
        rail(m,-.48,3.73,front+.57,3.79)
        for x in [-2.13,-1.28,.35,1.19]:
            m.beam((x,3.19,front+.02),(x,3.63,front+.53),.062,OAK,'Timber',6)
            m.box(x,3.49,front+.19,.12,.33,.26,CEDAR,'Timber',.024)
        for side in [-1,1]:
            for j in range(14):
                height=j*.375+.22
                m.box(side*(w/2-.12),height,front+.006,.27+(j%2)*.17,.34,.082,
                      R.choice(['c4b18e','d6c29d','cfbc97']),chamfer=.028)
        arch(m,-2.17,.04,front+.04,1.03,2.35,True)
    else:
        arch(m,-w*.21,.04,front,.86,min(2.0,h*.63),True)
        window(m,w*.22,h*.40,front,.72,.86,not small)
        for x in [-w*.25,w*.23]:
            window(m,x,h*.76,front,.74,.97,not small,not small)
        window(m,0,h+rise*.28,front,.69,.73)
    rear=Model(name+'_rear',loc,yaw+math.pi)
    window(rear,-w*.21,h*.71,front,.78,.99,True)
    arch(rear,w*.18,.04,front,.82,min(1.9,h*.64),True)
    rear.finish()
    left=Model(name+'_west',loc,yaw-math.pi/2)
    window(left,.12,h*.72,w*.5+.035,.78,1.05,True)
    left.finish()
    # Rear window faces north. Side elevations have full depth and trim.
    side=Model(name+'_side',loc,yaw+math.pi/2)
    for z in [-d*.24,d*.24]:
        window(side,z,h*.75,w/2+.04,.72,1.03,not small,not small)
    window(side,0,h*.36,w/2+.04,.76,.91,True)
    side.finish()
    chimney(m,-w*.29,h+rise*.26,-d*.17,rise*.71+.72)
    roof(m,w,d,h,rise,palette,False,small)
    m.finish()

def turret(m,x,z,base,r,h,spire,palette):
    arcade=h>9.5
    floor=base+h-1.29 if arcade else base+h
    m.lathe(x,z,[(base,r*1.10),(base+min(.31,h*.18),r*1.13),(base+min(.74,h*.37),r),(floor-.05,r*.97),(floor,r*1.02)],'d1c3a4','Limewash',40)
    if arcade:
        for j in range(8):
            angle=j*TAU/8
            face=m.local(x+r*math.sin(angle),floor,z+r*math.cos(angle),angle)
            span=2*r*math.tan(math.pi/8)+.012
            cut=span*.29
            arc=[(cut*math.cos(i*math.pi/12),.66+cut*math.sin(i*math.pi/12)) for i in range(13)]
            outline=[(-span/2,0),(-cut,0),*reversed(arc),(cut,0),(span/2,0),(span/2,1.29),(-span/2,1.29)]
            face.prism(outline,0,.19,'d4c7aa')
            for s in [-1,1]:
                face.box(s*(cut+.043),.35,.11,.077,.71,.082,'c8b99b',chamfer=.014)
                face.box(s*(cut+.04),.665,.11,.13,.072,.13,CREAM)
            for k in range(9):
                a=k*math.pi/9+.012
                b=(k+1)*math.pi/9-.012
                voussoir=[(rr*math.cos(t),.66+rr*math.sin(t)) for rr,t in [(cut,a),(cut+.077,a),(cut+.077,b),(cut,b)]]
                face.prism(voussoir,.09,.12,'e4d3b2')
            face.prism([(-.11,-.52),(.11,-.52),(.17,-.12),(-.17,-.12)],-.035,.24,'c7b99f')
            if j%2==0: arch(face,0,-h*.32,-.003,.20,.79)
        for offset,rr in [(-.23,1.04),(-.13,1.09),(-.014,1.11)]:
            m.lathe(x,z,[(floor+offset,r*rr),(floor+offset+.09,r*rr)],'c5b89c',n=40)
    if 3<h<=9.5:
        for j in range(6):
            angle=j*TAU/6
            face=m.local(x+r*math.sin(angle),base,z+r*math.cos(angle),angle)
            arch(face,0,h*.68,.008,.23,.71)
    for offset,rr in [(-.14,1.10),(.065,1.13)]:
        m.lathe(x,z,[(base+h+offset,r*rr),(base+h+offset+.12,r*rr)],CREAM,n=32)
    by=base+h+.19
    def rad(t):return r*(1.28*(1-t)**1.42+.014)
    profile=[(by+spire*j/12,rad(j/12)) for j in range(13)]
    m.lathe(x,z,profile,palette[0],'Roof',40)
    for j in range(8):
        t=j/8
        m.lathe(x,z,[(by+t*spire,rad(t)+.025),(by+t*spire+.10,rad(min(1,t+.10/spire)))],R.choice(palette),'Roof',40)
    m.beam((x,by+spire,z),(x,by+spire+.43,z),.027,GOLD,'Metal')

def round_tower():
    m=Model('Millers_Tower',(-2.25,0,-6.5))
    r=2.26
    m.lathe(0,0,[(0,r+.12),(.28,r+.18),(.4,r),(7.64,r*.96),(7.89,r*1.035)],'d8bd90','Limewash',80)
    # Local islands of exposed sandstone follow the taper underneath the lime render.
    for j in range(24):
        for n in range(34):
            a=(n+j%2*.48)*TAU/34
            y=.13+j*.315
            patch=math.sin(a*3+y*.74)+.57*math.cos(a*6-y*1.71)+.48*math.sin(a*4+y*1.02)
            if y>1.18 and patch<1.05+R.uniform(-.14,.29): continue
            wall=r*(1-.04*max(0,y-.40)/7.24)+.012
            f=m.local(wall*math.sin(a),y,wall*math.cos(a),a)
            w=R.uniform(.28,.393)
            outline=[(-w/2+.035,-.126),(w/2-.043,-.134),(w/2,-.086),(w/2-.008,.104),
                     (w/2-.058,.129),(-w/2+.018,.116),(-w/2,.058)]
            f.prism(outline,0,.026,R.choice(['c7af89','d0b891','d5bf9c','c6b396']))
    for h,rr in [(7.60,2.26),(7.69,2.33),(7.80,2.38)]:
        m.lathe(0,0,[(h,rr-.04),(h+.052,rr),(h+.095,rr)],'c6ac87',n=80)
    arch(m,0,.05,r+.06,1.06,2.07,True)
    for j in range(3):
        a=(j-1)*.98
        facade=Model('Tower_window_'+str(j),(-2.25+r*math.sin(a),0,-6.5+r*math.cos(a)),a)
        window(facade,0,4.48,.025,.66,1.05,True,True)
        # Eight lead divisions in the round clerestory lights.
        cx,cy=0,6.85
        for ring,rad,tone in [(0,.315,CREAM),(.035,.24,'528079')]:
            profile=[(cx+rad*math.cos(i*TAU/24),cy+rad*math.sin(i*TAU/24)) for i in range(24)]
            facade.prism(profile,ring,.08,tone)
        for k in range(4):
            t=k*math.pi/4;dx=.21*math.cos(t);dy=.21*math.sin(t)
            facade.beam((-dx,cy-dy,.09),(dx,cy+dy,.09),.014,GOLD,'Metal',6)
        facade.finish()
    for j in range(34):
        a=-1.29+2.58*j/34
        x,z=math.sin(a),math.cos(a)
        edge=a+2.58/34-.004
        deck=[(rad*math.sin(t),3.61,rad*math.cos(t)) for rad,t in [(2.15,a),(2.91,a),(2.91,edge),(2.15,edge)]]
        m.add(deck+[(u,v-.11,w) for u,v,w in deck],[(0,1,2,3),(7,6,5,4),(1,5,6,2)],R.choice(['886343','916a47','8b6447']),'Timber')
        if j%3==0:
            m.beam((x*2.79,3.57,z*2.79),(x*2.79,4.47,z*2.79),.058,OAK)
            m.beam((x*2.20,2.95,z*2.20),(x*2.80,3.48,z*2.80),.068,OAK)
    for h in [3.59,3.80,4.43]:
        pts=[(2.82*math.sin(a),h,2.82*math.cos(a)) for a in [-1.29+i*2.58/24 for i in range(25)]]
        m.tube(pts,[.07]*len(pts),CEDAR)
    by=7.95
    def silhouette(t):return 2.82*(1-t)**1.63+.045
    m.lathe(0,0,[(by+4.55*i/18,silhouette(i/18)) for i in range(19)],RED[0],'Roof',64)
    for row in range(14):
        t=row/14;b=(row+1)/14
        count=max(7,round(TAU*silhouette(t)/.43))
        for i in range(count):
            a=(i+row%2*.5)*TAU/count
            def pt(q,frac):
                rad=silhouette(q)+(.050 if q==t else .025)
                ang=a+TAU/count*frac
                return (rad*math.sin(ang),by+4.55*q,rad*math.cos(ang))
            pts=[pt(t+.012,-.49),pt(t,-.36),pt(t,.36),pt(t+.012,.49),pt(b,.49),pt(b,-.49)]
            inner=[(x-.052*math.sin(a),y,z-.052*math.cos(a)) for x,y,z in pts]
            edges=[(k,k+6,(k+1)%6+6,(k+1)%6) for k in range(6)]
            m.add(pts+inner,[tuple(range(6)),tuple(reversed(range(6,12)))]+edges,R.choice(RED),'Roof')
    m.lathe(0,0,[(12.47,.09),(12.62,.14),(12.73,.07),(13.0,.014)],GOLD,'Metal')
    m.finish()

def castle():
    from keep import hall, ward
    m=Model('Highgarden_Castle',(64,24.6,-76),.32)
    hall(m.local(.05,0,-1.84),5.56,5.46,11.18,'keep')
    hall(m.local(-3.74,0,.45),2.90,4.24,6.48,'wing')
    hall(m.local(3.22,0,1.20,-.12),3.26,5.23,8.12,'wing')
    hall(m.local(-.12,0,4.04),4.18,3.28,5.77,'chapel')
    for i,(x,z,r,h,s) in enumerate([(-3,-2.9,1.05,12.5,3.9),(2.7,-3.4,1.21,14.4,4.35),(-5.65,2.9,.90,9.4,3.12),(5.7,3.1,1.09,10.8,3.6),(-2.5,5.2,.80,6.5,2.56),(2.7,5.2,.79,6.35,2.35),(.28,-1.6,1.29,16.6,4.38)]):
        turret(m,x,z,-.12,r,h,s,SLATE)
    ward(m)
    gate=m.local(-2.8,.03,7.32)
    for s in [-1,1]:
        gate.box(s*1.12,1.72,0,1.08,3.44,2.1,'bdbaa0')
        turret(gate,s*1.50,.90,0,.45,3.67,1.42,SLATE)
    gate.box(0,3.29,0,3.30,1.42,2.1,'c9bea2')
    arch(gate,0,.34,-.76,1.06,2.25,True)
    for j in range(13):
        t=j*math.pi/13+.006;u=(j+1)*math.pi/13-.006
        arc=[(rr*math.cos(v),1.71+rr*math.sin(v)) for rr,v in [(.60,t),(.86,t),(.86,u),(.60,u)]]
        gate.prism(arc,1.05,.32,'d2c6a7')
    for j in range(5):
        gate.box((j-2)*.66,4.16,.98,.32,.47,.35,CREAM,chamfer=.022)
    for j in range(8):
        gate.box(0,.17-j*.13,1.23+j*.32,1.68,.26,.36,'afa98e',chamfer=.022)
    tower=m.local(-5.45,0,-.73)
    tower.box(0,5.12,0,2.63,10.7,2.58,'cfbfa1','Limewash')
    tower.box(0,10.36,0,2.96,.30,2.88,'c1b498')
    for j in range(4):
        wall=tower.local(0,0,0,j*math.pi/2)
        for u in [-.61,.61]:arch(wall,u,8.53,1.30,.52,1.41)
        for u in [-1,-.50,0,.50,1]:
            wall.box(u,10.02,1.30,.19,.42,.32,'bcac90',chamfer=.036)
        wall.box(0,10.84,1.34,2.75,.70,.18,'c6b99d')
        for u in [-1.12,-.55,0,.55,1.12]:wall.box(u,11.34,1.34,.27,.38,.21,CREAM)
    turret(tower,.12,-.12,10.51,.77,1.63,2.29,SLATE)
    m.finish()

def build():
    cottage('Boulangerie',(-9.55,0,3),6.8,5.68,5.68,2.5,RED,baker=True)
    import wintergarden
    wintergarden.build()
    cottage('Rose_Cottage',(-13.7,0,-7.9),4.65,4.7,4.8,2.1,SLATE,.21,small=True)
    cottage('Ochre_Cottage',(-8.2,0,-13.25),4.3,4.46,4.27,2.48,RED,-.38,small=True)
    cottage('Mill_Cottage',(2.2,0,-15.8),4.19,4.67,4.72,2.13,RED,.24,small=True)
    cottage('Landing_House',(10.05,.39,-15.8),2.83,3.3,2.25,1.45,RED,-.08,small=True)
    round_tower()
    castle()

