"""Branched linden, orchard trees and ridgeline conifers for instanced placement."""
import math
from mathutils import Vector
from model import Model, R, TAU, MATERIALS

GREENS=['516f3f','657d40','80974b','8da353','9eaa57','789342','617d42','7e974e']
BARK=['6f5b43','7a6249','746048','81694b']

def leaf(m,origin,angle,tilt,size,tint,material='Leaves'):
    p=Vector(origin)
    ahead=Vector((math.cos(angle)*math.cos(tilt),math.sin(tilt),math.sin(angle)*math.cos(tilt)))
    across=Vector((-math.sin(angle),.30*math.cos(angle*2),math.cos(angle)))
    pts=[p,p+ahead*size*.33-across*size*.23,p+ahead*size*.63-across*size*.25,p+ahead*size,
         p+ahead*size*.64+across*size*.26,p+ahead*size*.30+across*size*.23,
         p+ahead*size*.53+Vector((0,.094*size,0))]
    m.add(pts,[(0,6,1),(1,6,2),(2,6,3),(3,6,4),(4,6,5),(5,6,0)],tint,material,True)

def spray(m,a,b,size,tone):
    direction=b-a
    phase=R.random()*TAU
    m.tube([a,a+direction*.56+Vector((0,.08,0)),b],[.034*size,.019*size,.005*size],R.choice(BARK),'Bark',6)
    for j in range(1,9):
        p=a+direction*(j/9)
        for s in [-1,1]:
            angle=phase+j*.34+s*1.0
            leaf(m,p,angle,R.uniform(-.82,.69),size*R.uniform(.25,.42),R.choice([tone,tone,R.choice(GREENS)]))

def hero():
    m=Model('Linden',(-13.65,-.10,10.05))
    base=Vector((0,0,0))
    m.tube([(-.25,-.03,.04),(.09,.52,-.07),(.18,2.36,.07),(.51,3.78,.16),(.35,4.54,.04)],[.87,.64,.56,.48,.27],BARK[0],'Bark',22)
    for i in range(12):
        a=TAU*i/12
        m.tube([(.1,.85,0),(.53*math.cos(a),.19,.51*math.sin(a)),(1.37*math.cos(a),.032,1.27*math.sin(a))],[.26,.24,.035],R.choice(BARK),'Bark',9)
    tips=[(9.4,8.85,.12),(6.8,9.07,2.62),(5.3,8.38,-2.72),(2.85,9.65,2.70),(-2.35,8.20,3.35),(-4.72,7.39,.35),(-3.2,9.04,-2.15),(.6,10.1,-2.70),(1.72,8.2,-4.46)]
    for i,tip in enumerate(tips):
        a=Vector((.27,3.58+i*.092,.08));b=Vector(tip)
        mid=a+(b-a)*.45+Vector((.20,-.51,.21))
        m.tube([a,mid,a+(b-a)*.77,b],[.31,.218,.114,.038],R.choice(BARK),'Bark',13)
        for j in range(11):
            t=.33+j*.062
            start=a+(b-a)*t+Vector((.08,-.24*math.sin(t*math.pi),.12))
            ang=TAU*(j*.381+i*.237)
            end=start+Vector((math.cos(ang)*R.uniform(.61,1.78),R.uniform(.25,1.13),math.sin(ang)*R.uniform(.83,1.83)))
            m.tube([start,start.lerp(end,.48)+Vector((0,-.14,0)),end],[.105*(1-t*.6),.047,.009],BARK[(i+j)%4],'Bark',8)
            tint=GREENS[(i*3+j)%len(GREENS)]
            for k in range(12):
                src=start.lerp(end,.63+.37*R.random())
                theta=R.random()*TAU
                e=src+Vector((math.cos(theta)*R.uniform(.34,1.30),R.uniform(-.57,.70),math.sin(theta)*R.uniform(.47,1.30)))
                spray(m,src,e,R.uniform(.82,1.19),tint)
    # A low scaffold limb frames the view on the approach from the bakery.
    limb=[(.31,3.72,.14),(1.85,4.93,-.48),(4.52,5.85,-1.93),
          (7.14,6.94,-3.10),(9.57,7.89,-3.85),(11.4,8.59,-4.26),(12.86,9.05,-4.69)]
    m.tube(limb,[.37,.30,.24,.185,.124,.065,.016],BARK[0],'Bark',16)
    for i in range(1,len(limb)-1):
        start=Vector(limb[i])
        for side in [-1,1]:
            end=start+Vector((1.43+.20*i,.78+.11*i,.89*side))
            m.tube([start,start.lerp(end,.49)+Vector((0,-.16,0)),end],
                   [.084,.054,.013],BARK[(i+1)%4],'Bark',9)
            for k in range(10):
                bud=start.lerp(end,R.uniform(.53,1.0))
                angle=R.random()*TAU
                tip=bud+Vector((math.cos(angle)*.79,R.uniform(.18,.74),math.sin(angle)*.75))
                spray(m,bud,tip,R.uniform(.69,1.06),GREENS[(i+k)%len(GREENS)])
    m.finish()

def crown(m,x,y,z,rx,ry,rz,shade):
    n=12
    verts=[(x,y-ry,z)]
    wobble=[R.uniform(.78,1.2) for _ in range(n)]
    for k in range(1,6):
        t=math.pi*k/6
        for j in range(n):
            a=TAU*(j+.28*(k%2))/n
            r=math.sin(t)*wobble[j]*R.uniform(.92,1.05)
            verts.append((x+rx*math.cos(a)*r,y-ry*math.cos(t)+ry*.06*math.sin(3*a),z+rz*math.sin(a)*r))
    verts.append((x+.08*rx,y+ry,z))
    faces=[(0,1+j,1+(j+1)%n) for j in range(n)]
    for k in range(4):
        for j in range(n):
            a=1+k*n+j;b=1+k*n+(j+1)%n
            faces.append((a,a+n,b+n,b))
    faces.extend((1+4*n+j,len(verts)-1,1+4*n+(j+1)%n) for j in range(n))
    m.add(verts,faces,shade,'Leaves',True)
    # Pigment changes along a spray even when broad clumps use the distant mesh.
    colors=m.parts['Leaves'][2]
    for i,(_,py,_) in enumerate(verts,len(colors)-len(verts)):
        height=(py-y)/ry
        gain=.87+.21*height+R.uniform(-.055,.055)
        r,g,b,_=colors[i]
        colors[i]=(r*gain,g*gain,b*(gain+.037),1)
    for k in range(23):
        a=k*2.39996+R.uniform(-.22,.22)
        lift=1-2*(k+.5)/23
        reach=math.sqrt(1-lift*lift)
        twig=Vector((x+rx*reach*math.cos(a),y+ry*lift,z+rz*reach*math.sin(a)))
        for angle in [a-.64,a+.14,a+.87]:
            leaf(m,twig,angle,.46*lift+R.uniform(-.32,.27),R.uniform(.065,.129),
                 R.choice([shade,shade,'879654','6c864f','91a263']),'LeafTips')

def prototypes():
    MATERIALS['LeafTips']=MATERIALS['Leaves']
    for species in range(4):
        m=Model('TreeKit'+str(species))
        m.tube([(0,-.04,0),(.035,.37,.02),(-.04,.70,.05)],[.074,.048,.023],BARK[species],'Bark',8)
        if species==3:
            for i in range(7):
                t=i/7
                radius=(1-t)*.36+.02
                y=.18+t*.94
                for j in range(7):
                    a=j*TAU/7+i*2.39
                    r=radius*R.uniform(.84,1.08)
                    tip=y+R.uniform(-.072,.045)
                    ridge=(.55*r*math.cos(a),y+.12,.55*r*math.sin(a))
                    pts=[(.012,y+.31,.016), (r*.77*math.cos(a-.51),y+.025,r*.77*math.sin(a-.51)),
                         (r*math.cos(a),tip,r*math.sin(a)), (r*.72*math.cos(a+.49),y+.013,r*.72*math.sin(a+.49)),ridge]
                    m.add(pts,[(0,4,1),(1,4,2),(2,4,3),(3,4,0)],['516e57','5b7961','66846b'][(i+j//3)%3],'Leaves',True)
        else:
            for j in range(9):
                a=TAU*(j*.382+species*.21);r=.11+.20*math.sin(j*2.21)**2
                width=[1.14,.78,.98][species]
                x,z=math.cos(a)*r*width,math.sin(a)*r*width
                y=.54+.3*(j/9)+.18*math.cos(j*2.56)
                y*=[.88,1.24,1.04][species]
                m.beam((0,.29,0),(x,y,z),.027,BARK[species],'Bark',6)
                crown(m,x,y,z,width*(.18+.10*R.random()),(.19+.10*R.random())/width,
                      width*(.18+.10*R.random()),GREENS[(species+j//2)%len(GREENS)])
        m.finish()

