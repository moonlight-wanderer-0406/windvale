"""Stone entry and glazed, canted oriel of the riverside winter garden."""
import math
from model import Model, R, TAU
import architecture as a

LOCATION=(4.25,0,-4.20)
YAW=.19
GREEN='386253'
TRIM='527764'
COPPER='59766b'
LIME='e2cc9e'
BLOCKS=['bbaa87','c7b491','c3b091','b9ab8b','c9b996','bfad90']


def geranium(m,x,y,z,scale=1):
    for j in range(8):
        t=j*2.39996
        r=scale*R.uniform(.055,.14)
        leaf=(x+r*math.cos(t),y+scale*R.uniform(.08,.22),z+r*math.sin(t))
        m.beam((x,y,z),leaf,.009*scale,'51693a','Leaves',5)
        u,v,w=leaf
        m.add([(u-.06*scale,v,w),(u,v+.047*scale,w-.05*scale),
               (u+.074*scale,v+.01*scale,w),(u,v-.02*scale,w+.061*scale)],
              [(0,1,2),(0,2,3)],R.choice(['46683c','638441','819451']),'Leaves')
        if j%3: continue
        for k in range(5):
            ang=k*TAU/5
            fx=u+.029*scale*math.cos(ang)
            fy=v+.052*scale+.022*scale*math.sin(ang)
            m.lathe(fx,w,[(fy,.025*scale),(fy+.03*scale,.038*scale),(fy+.052*scale,.012*scale)],
                    R.choice(['c47574','c98578','d9ac89']),'Leaves',6)


def recess(m,half,top,face):
    r,spring=.67,1.60
    arch=[(r*math.cos(i*math.pi/24),spring+r*math.sin(i*math.pi/24)) for i in range(25)]
    m.prism([(-half,0),(-r,0),*reversed(arch), (r,0),(half,0),
             (half,top),(-half,top)],face-.25,.50,'b5a68d','Stone')
    for row in range(8):
        y=row*.35+.17
        opening=r+.25
        if y>spring: opening=math.sqrt(max(0,(r+.25)**2-(y-spring)**2))
        for left,right in [(-half,-opening),(opening,half)]:
            x=left
            while x<right-.10:
                width=min(right-x,R.uniform(.43,.91))
                cut=min(width*.1,R.uniform(.023,.054))
                outline=[(x+.012,y-.148),(x+width-cut,y-.16),(x+width-.012,y-.116),
                         (x+width-.012,y+.12),(x+width-.056,y+.164),(x+cut,y+.155),(x+.013,y+.111)]
                m.prism(outline,face+.021+R.uniform(-.011,.011),.064,R.choice(BLOCKS))
                x+=width
    # The leaves sit deep inside real masonry returns. The hinge straps follow the split.
    a.arch(m,0,.018,face-.43,1.27,2.23,True)
    for s in [-1,1]:
        for j in range(6):
            m.box(s*(r+.115),(.5+j)*spring/6,face+.038,.225,spring/6-.014,.32,
                  BLOCKS[(j+(s+1))%len(BLOCKS)],chamfer=.026)
        for y in [.53,1.43]:
            m.box(s*.35,y,face-.296,.40,.044,.041,'564b37','Metal')
    for j in range(15):
        t=j*math.pi/15+.007
        u=(j+1)*math.pi/15-.007
        ext=.25+(.068 if j==7 else 0)
        block=[(rr*math.cos(k),spring+rr*math.sin(k)) for rr,k in [(r,t),(r+ext,t),(r+ext,u),(r,u)]]
        m.prism(block,face+.045,.34,R.choice(BLOCKS))
    for j in range(3):
        m.box(-.04,.065+j*.064,face+.83-j*.29,1.57+.13*(2-j),.13+j*.115,.37,
              BLOCKS[j],chamfer=.026)


def curtain(m,x,y,z,w,h):
    for i in range(14):
        def pt(s,t):
            fold=math.cos(s*math.pi*8)
            return (x+w*((s-.5)*(.66+.34*t)+.17*math.sin(t*math.pi)),y+t*h,
                    z+.043*fold+.045*math.sin(t*math.pi))
        lo=i/14
        hi=(i+1)/14
        for j in range(6):
            m.add([pt(lo,j/6),pt(hi,j/6),pt(hi,(j+1)/6),pt(lo,(j+1)/6)],[(0,1,2,3)],
                  ['caba94','ddccac','d6c4a1'][i%3],'Cloth',True)


def oriel(m,face):
    # Vertical section through the bay, from a dark interior wall to exterior glazing.
    m.box(0,3.99,face-.12,3.48,2.19,.084,'5d4e3a','Timber')
    for y in [3.14,4.26]:
        m.box(0,y,face+.32,3.24,.073,.56,'97774e','Timber',.012)
    for j in range(9):
        x=-1.36+j*.092
        h=R.uniform(.21,.41)
        m.box(x,3.18+h/2,face+.40,R.uniform(.061,.087),h,.19,
              R.choice(['845a3e','7b8059','ad8d63','6c6760']),'Timber',.012)
    for x,y in [(-1.29,4.31),(.65,3.19),(1.18,3.19),(-.13,4.31)]:
        m.lathe(x,face+.35,[(y,.09),(y+.17,.128),(y+.20,.14)],'ae7351','Stone',16)
        geranium(m,x,y+.18,face+.35,.92)
    for x in [-1.11,.93]:
        curtain(m,x,3.18,face+.34,.54,1.72)
    rim=[(-1.96,.08),(-1.68,.84),(1.68,.84),(1.96,.08)]
    for k,((x1,z1),(x2,z2)) in enumerate(zip(rim,rim[1:])):
        width=math.hypot(x2-x1,z2-z1)
        frame=m.local((x1+x2)/2,0,face+(z1+z2)/2,-math.atan2(z2-z1,x2-x1))
        count=6 if k==1 else 2
        for j in range(count):
            x=-width/2+(j+.5)*width/count
            frame.add([(x-width/count/2,3.09,.005),(x+width/count/2,3.09,.005),
                       (x+width/count/2,5.02,.005),(x-width/count/2,5.02,.005)],
                      [(0,1,2,3)],'a0baa6','Windowpane')
        for j in range(count+1):
            x=-width/2+j*width/count
            frame.box(x,4.05,.04,.056,2.06,.12,GREEN,'Timber',.01)
            frame.box(x,4.05,.106,.026,2,.018,'748b70','Timber')
        for y,h in [(3.06,.12),(4.55,.065),(4.86,.032),(5.06,.11)]:
            frame.box(0,y,.04,width+.027,h,.12,TRIM,'Timber',.012)
        frame.box(0,2.94,.015,width+.06,.14,.23,'455e48','Timber',.021)
    for x in [-1.53,-.80,.80,1.53]:
        m.prism([(x-.07,2.35),(x+.07,2.35),(x+.07,2.93),(x-.07,2.93)],face+.056,.18,a.OAK,'Timber')
        m.beam((x,2.32,face+.068),(x,2.92,face+.77),.080,a.OAK,'Timber')
    m.box(0,2.95,face+.37,3.61,.15,1.01,'79704e','Timber',.03)
    for i in range(13):
        xl=-2.04+i*4.08/13
        xr=xl+4.08/13
        a.cap_tile(m,[(xl,5.48,face-.08),(xr,5.48,face-.08),(xr,5.09,face+.99),(xl,5.09,face+.99)],
                   ['57796b','628574','557365','73907d'][i%4],.047)
        m.beam((xl,5.50,face-.08),(xl,5.11,face+.99),.020,'819785','Metal',6)
    m.beam((-2.09,5.072,face+1),(2.09,5.072,face+1),.058,COPPER,'Metal',12)
    for x in [-1.14,1.16]:
        m.box(x,3.06,face+1,.85,.18,.25,'77553b','Timber',.02)
        for j in range(5): geranium(m,x+(j-2)*.15,3.15,face+1.01,.80)


def build():
    m=Model('Wintergarden',LOCATION,YAW)
    w,d,h,rise=4.35,5.62,5.48,2.88
    face=d/2
    recess(m,w/2,2.81,face)
    for sign in [-1,1]:
        side=m.local(sign*w/2,0,0,sign*math.pi/2)
        side.box(0,2.76,-.10,d,5.52,.20,LIME,'Limewash')
        for row in range(3):
            x=-d/2
            while x<d/2-.03:
                width=min(d/2-x,R.uniform(.43,.82))
                side.box(x+width/2,row*.285+.134,.020,width-.017,.277,.082,
                         R.choice(BLOCKS),chamfer=.025)
                x+=width
        side.box(0,.875,.013,d+.032,.085,.135,'bda88a',chamfer=.016)
        for x in [-1.44,.77]:
            a.window(side,x,3.98,.015,.72,1.20,True)
        a.window(side,.9,1.32,.02,.63,.85,True)
        for j in range(7):
            side.box(d/2-.15,j*.43+.22,.04,.33+(j%2)*.16,.39,.12,BLOCKS[j%6],chamfer=.025)
    for x,z in [(-1.34,face+.46),(1.34,face+.32)]:
        m.lathe(x,z,[(.01,.17),(.07,.19),(.36,.25),(.39,.277),(.43,.266)],
                'a66f50','Stone',24)
        for j in range(7):
            geranium(m,x+.13*math.cos(j*2.39),.395,z+.13*math.sin(j*2.39),1.24)
    m.box(0,3.98,face-.33,w,2.38,.20,LIME,'Limewash')
    m.box(0,h/2,-face+.13,w,h,.25,LIME,'Limewash')
    rear=m.local(0,0,-face,math.pi)
    a.window(rear,-1,3.86,.025,.89,1.25,True)
    a.arch(rear,.67,.02,.025,.98,2.04,True)
    for side in [-1,1]:
        outline=[(-w/2,h-.52),(w/2,h-.52)]
        for i in range(33):
            u=1-i/16
            outline.append((u*w/2,h+rise*(1-abs(u)**1.72)**1.21))
        m.prism(outline,side*face,.22,LIME,'Limewash')
    for i in range(-3,4):
        x=i*.47
        length=max(.41,1.90-abs(i)*.34)
        m.box(x,5.39+length/2,face+.075,.069,length,.10,GREEN,'Timber',.012)
    a.window(m,0,6.69,face+.145,.86,1.09,True)
    for sign in [-1,1]:
        m.beam((sign*1.64,5.54,face+.12),(sign*.87,6.45,face+.12),.043,TRIM,'Timber',6)
    oriel(m,face)
    a.roof(m,w,d,h,rise,a.TEAL,True)
    for side in [-1,1]:
        x=side*(w/2+.36)
        m.beam((x,h+.025,-face-.39),(x,h+.025,face+.38),.064,COPPER,'Metal',12)
        m.tube([(x,h,-face+.71),(x,h-.36,-face+.71),(x-side*.27,h-.57,-face+.71),
                (x-side*.27,.32,-face+.71),(x-side*.18,.19,-face+.69)],[.051]*5,COPPER,'Metal',12)
        for j in range(11):
            z=-face+j*d/10
            m.beam((side*(w/2-.06),h-.25,z),(x,h+.015,z),.065,a.OAK,'Timber',6)
    a.chimney(m,-1.15,6.2,-1.22,2.16)
    m.finish()
