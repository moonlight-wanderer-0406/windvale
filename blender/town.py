"""Rebuild the editable Blender collection library and web assets in one run."""
from pathlib import Path
import math, sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy
from mathutils import Vector, Matrix
from model import Model, setup, R, TAU, BASE, ASSETS
import architecture as arch
import botany
import water
import finishes
import wintergarden
import clouds

def market():
    m=Model('Tower_herb_market',(-2.27,0,-3.74))
    for x in [-1.67,1.67]:
        for z in [-.22,.64]:
            m.beam((x,.04,z),(x,2.44-.28*z,z),.062,arch.OAK)
    for row in range(2):
        m.box(0,.55+row*.45,.15,3.41,.13,.87,'906b48','Timber',.03)
    # Continuous canvas changes from brick-red near the ridge to sun-bleached linen.
    width=3.49
    def canopy(u,v):
        ripple=math.cos(u*11*TAU)
        return ((u-.5)*width,2.74-.42*v-.11*math.sin(v*math.pi)+.044*ripple*v,
                -.48+1.36*v)
    for panel in range(11):
        for q in range(4):
            u=(panel+q/4)/11
            end=u+1/44
            for k in range(8):
                v=k/8
                tone=['a85744','a95a48','aa5947'][panel%3] if k<3 else ['e3d4b6','decfb4','e5d7bd'][panel%3]
                m.add([canopy(u,v),canopy(u,(k+1)/8),canopy(end,(k+1)/8),canopy(end,v)],[(0,1,2,3)],tone,'Cloth',True)
            a,b=canopy(u,1),canopy(end,1)
            length=lambda i:.115+.16*math.sin(i*math.pi/4)
            m.add([a,b,(b[0],b[1]-length(q+1),b[2]+.01),(a[0],a[1]-length(q),a[2]+.01)],
                  [(0,1,2,3)],'d8c7a8','Cloth',True)
    for row in range(3):
        x=(row-1)*1.02
        m.box(x,1.10,.21,.93,.18,.52,'8a6847','Timber',.022)
        for j in range(6):
            px=x+(j-2.5)*.13
            m.lathe(px,.18,[(1.14,.05),(1.28,.066),(1.30,.072)],'9e6d4b','Stone',10)
            wintergarden.geranium(m,px,1.28,.18,.85)
    for x in [-1.14,.86]:
        m.lathe(x,.42,[(.09,.23),(.14,.24),(.47,.28),(.51,.27)],'a8784d','Timber',14)
        for y in [.17,.43]:
            m.lathe(x,.42,[(y,.252+(y-.17)*.10),(y+.027,.252+(y-.17)*.10)],'685a43','Metal',14)
    m.finish()

def canvas_awning(name,loc,width,depth,y,drop,yaw=0):
    m=Model(name,loc,yaw)
    panels=13 if width>4 else 7
    def fabric(x,v):
        u=x/width+.5
        fold=math.cos(u*panels*TAU)
        return (x,y-drop*v-.09*math.sin(math.pi*v)+.038*fold*(.25+.75*v),v*depth)
    for j in range(panels):
        tone=['a54340','ad4941','a64541','b24f44'][j%4]
        for q in range(4):
            u=-width/2+(j+q/4)*width/panels
            w=width/(panels*4)
            for r in range(6):
                a,b=r/6,(r+1)/6
                m.add([fabric(u,a),fabric(u,b),fabric(u+w,b),fabric(u+w,a)],[(0,1,2,3)],tone,'Cloth',True)
            a=fabric(u,1);b=fabric(u+w,1)
            fall=lambda k:.16+.11*math.sin(math.pi*k/4)
            m.add([a,b,(b[0],b[1]-fall(q+1),b[2]+.015),(a[0],a[1]-fall(q),a[2]+.015)],[(3,2,1,0)],tone,'Cloth')
    for x in [-width*.48,width*.48]:
        m.beam((x,y-.61,.005),(x,y-drop-.06,depth*.97),.026,'514e40','Metal')
    m.beam((-width*.5,y-drop-.04,depth-.085),(width*.5,y-drop-.04,depth-.085),.033,arch.OAK)
    m.finish()

def vines():
    specs=[('Baker_wisteria',-9.56,3+2.84+.13,3.0,5.4),('Wintergarden_rose',0,0,-2.01,4.93),('Dock_creeper',10.05,-14.01,1.28,2.9)]
    from mathutils import Vector
    for name,x,z,start,height in specs:
        m=Model(name,(x,0,z))
        if name=='Wintergarden_rose':
            m=Model(name,wintergarden.LOCATION,wintergarden.YAW).local(z=2.94)
        for s in range(5):
            a=start+R.uniform(-.26,.21)
            pts=[]
            for j in range(18):
                t=j/17
                pts.append(Vector((a+math.sin(t*8+s*.78)*(.11+.30*t)-t*t*(1.18+.34*s),.08+height*t,.045+.08*math.sin(t*7+s))))
            m.tube(pts,[.044*(1-j/19)+.008 for j in range(18)],'6a6950','Bark',6)
            for j in range(2,18):
                tip=pts[j]+Vector((R.uniform(-.34,.34),R.uniform(-.28,.20),R.uniform(.08,.21)))
                botany.spray(m,pts[j],tip,.57,R.choice(botany.GREENS))
                if j<8 or R.random()>.43:continue
                for k in range(6):
                    rad=.074*(1-k/8)
                    m.lathe(tip.x+math.sin(k*2.4)*rad,tip.z+math.cos(k*2.4)*rad,
                            [(tip.y-k*.046,rad),(tip.y+.052-k*.046,rad*.65)],R.choice(['aa84ab','c0a2c4','e0bdd1']),'Leaves',7)
        m.finish()

def distance_assets():
    # Two reusable plaster cottages and the clock house across the river.
    for i,pal in enumerate([arch.RED,arch.SLATE]):
        m=Model('HamletKit'+str(i))
        m.box(0,.44,0,1,1.05,1,'d8c29d')
        m.prism([(-.50,.95),(.50,.95),(0,1.46)],0,1,'d6c1a3')
        for sign in [-1,1]:
            arch.cap_tile(m,[(0,1.49,-.55),(0,1.49,.55),(sign*.56,.94,.55),(sign*.56,.94,-.55)],pal[1])
        for u in [-.28,.23]:arch.window(m,u,.68,.52,.16,.22)
        m.box(0,.23,.52,.185,.43,.049,'6f6756','Timber')
        m.finish()
    m=Model('ClockKit')
    m.box(0,2.87,0,1.70,5.95,1.70,'cbb59b')
    for h in [.56,3.2,5.65,5.88]:m.box(0,h,0,1.95,.14,1.96,arch.CREAM)
    arch.turret(m,0,0,5.88,.75,.36,2.08,arch.RED)
    for k in range(2):
        n=Model('ClockFace'+str(k),yaw=k*math.pi/2)
        outline=[(.52*math.cos(j*TAU/32),4.75+.52*math.sin(j*TAU/32)) for j in range(32)]
        n.prism(outline,.86,.085,'e1d8b7')
        for j in range(12):
            t=j*TAU/12
            n.beam((.37*math.cos(t),4.75+.37*math.sin(t),.922),(.455*math.cos(t),4.75+.455*math.sin(t),.922),.019,'484c46','Metal')
        n.beam((0,4.75,.924),(.19,5.03,.924),.026,'484c46','Metal')
        n.beam((0,4.75,.927),(-.20,4.83,.927),.032,'484c46','Metal')
        n.finish()
    m.finish()
    m=Model('Airmail')
    rings=[(-3.2,.025),(-2.99,.32),(-2.55,.60),(-1.65,.77),(-.35,.86),(1.15,.78),(2.1,.59),(2.83,.30),(3.13,.024)]
    n=24
    for i in range(n):
        pts=[(x,rad*math.cos(TAU*(i+k)/n),rad*math.sin(TAU*(i+k)/n)) for x,rad in rings for k in [0,1]]
        m.add(pts,[(2*j,2*j+1,2*j+3,2*j+2) for j in range(len(rings)-1)],['e5d6aa','ded1ad','dfce9e'][i%3],'Cloth',True)
    m.box(-.22,-.92,0,1.15,.30,.42,arch.CEDAR,'Timber',.08)
    for x in [-.62,.26]:
        m.beam((x,-.80,.18),(x-.05,-.52,.57),.021,arch.OAK)
    m.prism([(-2.98,.12),(-2.61,.23),(-2.87,.73),(-3.35,.76)],0,.079,'c5ae79','Cloth')
    m.finish()

setup()
arch.build()
market()
canvas_awning('Baker_Canvas',(-9.71,0,5.96),6.14,1.30,3.17,.48)
canvas_awning('Dock_Canvas',(10.05,0,-14.08),3.30,.88,2.49,.30,-.08)
vines()
finishes.bake_shelter()
botany.hero()
botany.prototypes()
distance_assets()
water.bake()
water.cascades()
sky_path=ASSETS/'summer-clouds.png'
clouds.bake(sky_path)
sky_image=bpy.data.images.load(str(sky_path))
sky_image.pack()
sky_image.use_fake_user=True
seat=bpy.data.objects.new('TerraceSeat',None)
bpy.context.scene.collection.objects.link(seat)
seat.location=(10.77,-7.42,.78)
seat.rotation_euler.z=math.pi/2
seat.empty_display_type='ARROWS'
seat.empty_display_size=.34
for obj in list(bpy.data.objects):
    if not obj.name.startswith('TreeKit'):continue
    species,part=obj.name.split('_')
    if part=='LeafTips':continue
    lod=obj.copy()
    lod.data=obj.data.copy()
    lod.name=species+'L_'+part
    coll=bpy.data.collections.get(species+'L') or bpy.data.collections.new(species+'L')
    if not coll.users: bpy.context.scene.collection.children.link(coll)
    coll.objects.link(lod)
    mod=lod.modifiers.new('Distant silhouette','DECIMATE')
    mod.ratio=.68 if species.endswith('3') else .20
    with bpy.context.temp_override(object=lod,active_object=lod):
        bpy.ops.object.modifier_apply(modifier=mod.name)
# Each building and its finishes share a movable parent in the editable file.
for coll in list(bpy.context.scene.collection.children):
    meshes=[o for o in coll.objects if o.type=='MESH']
    if not meshes or coll.name.startswith(('TreeKit','HamletKit','Clock','Airmail','River_')):continue
    coords=[Vector(p) for ob in meshes for p in ob.bound_box]
    floor=Vector(((min(p.x for p in coords)+max(p.x for p in coords))/2,
                  (min(p.y for p in coords)+max(p.y for p in coords))/2,min(p.z for p in coords)))
    parent=bpy.data.objects.new(coll.name+' Group',None)
    coll.objects.link(parent)
    parent.location=floor
    for ob in meshes:
        ob.data.transform(Matrix.Translation(-floor))
        ob.parent=parent
def root_for(name):
    if name.startswith('Keep_roof_'): return 'Highgarden_Castle'
    if name.startswith(('Tower_window_', 'Tower_herb_market')): return 'Millers_Tower'
    if name in ('Baker_Canvas', 'Baker_wisteria'): return 'Boulangerie'
    if name in ('Dock_Canvas', 'Dock_creeper'): return 'Landing_House'
    if name=='Wintergarden_rose': return 'Wintergarden'
    if name.endswith(('_rear','_west','_side')): return name.rsplit('_',1)[0]

for ob in list(bpy.data.objects):
    if ob.type!='EMPTY' or not ob.name.endswith(' Group'): continue
    root=root_for(ob.name.removesuffix(' Group'))
    if root:
        host=bpy.data.objects[root+' Group']
        ob.parent=host
        ob.location-=host.location
for coll in bpy.context.scene.collection.children:
    if coll.name.startswith(('TreeKit','HamletKit','Clock','Airmail')):
        for ob in coll.objects: ob.hide_set(True)
for obj in bpy.data.objects:
    if obj.type=='MESH' and not obj.data.polygons: raise RuntimeError(obj.name)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_distance=34
        area.spaces.active.region_3d.view_rotation=Vector((-.06,1,-.10)).to_track_quat('-Z','Y')
        area.spaces.active.region_3d.view_location=(-2,2,4)
        area.spaces.active.shading.color_type='VERTEX'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(BASE/'blender'/'Windvale.blend'),compress=True)
from export_web import export_assets
export_assets(ASSETS)
print("WINDVALE_READY", len(bpy.data.meshes), "meshes")
