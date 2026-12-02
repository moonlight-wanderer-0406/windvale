import { Reflector } from 'three/addons/objects/Reflector.js';
import { coast, shoreGLSL } from './terrain.js';

const level = -1.5;
const waves = [
  [.49, .26, .69, .043, .0],
  [-.31, .80, .93, .024, 1.8],
  [.98, .43, 1.28, .014, 3.1],
  [1.35, -.48, 1.68, .007, .7],
];

export function waterHeight(x,z,time) {
  let y=level;
  for (const [a,b,c,amp,p] of waves) y+=Math.sin(x*a+z*b+time*c+p)*amp;
  return y;
}

const waveText = waves.map(([a,b,c,amp,p])=>
  `sin(dot(p,vec2(${a.toFixed(3)},${b.toFixed(3)}))+time*${c.toFixed(3)}+${p.toFixed(3)})*${amp.toFixed(3)}`
).join('+');

const vertexShader = `
  uniform mat4 textureMatrix;
  uniform float time;
  varying vec3 vWorld;
  varying vec4 vReflection;
  float swell(vec2 p) { return ${waveText}; }
  void main() {
    vec4 pos = vec4(position,1.);
    vec4 world = modelMatrix * pos;
    vReflection = textureMatrix * pos;
    pos.z += swell(world.xz);
    vWorld = (modelMatrix * pos).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * pos;
  }`;

const fragmentShader = `
  uniform sampler2D tDiffuse;
  uniform float time;
  uniform vec3 sunDir;
  uniform vec3 shallow;
  uniform vec3 deep;
  uniform vec3 mist;
  uniform vec3 skytint;
  uniform vec3 highlights;
  uniform vec3 wakes[9];
  varying vec3 vWorld;
  varying vec4 vReflection;
  ${shoreGLSL}
  float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float noise(vec2 p) {
    vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  void main() {
    vec2 p=vWorld.xz;
    float shore=p.x-coast(p.y);
    if (shore < -.10) discard;
    vec3 viewDir=normalize(cameraPosition-vWorld);
    float dist=distance(cameraPosition,vWorld);
    float detail=1.-smoothstep(29.,128.,dist);
    float broad=dot(p,vec2(.83,.32))+time*.66;
    float medium=dot(p,vec2(-.8,1.13))+time*.91;
    float clear=dot(p,vec2(.32,2.83))+3.*noise(p*.21+time*.024)+time*1.16;
    float capillary=dot(p,vec2(2.3,-4.9))+time*1.83;
    vec2 bend=vec2(sin(broad)*.023+cos(medium)*.031,cos(broad)*.027+sin(medium)*.022);
    bend += detail*vec2(sin(clear)*.047+cos(capillary)*.016,cos(clear)*.055+sin(capillary)*.024);
    float wakeGlow=0.;
    for (int i=0;i<9;i++) {
      vec2 delta=p-wakes[i].xy;
      float radius=length(delta);
      float strength=(1.-smoothstep(wakes[i].z*.2, max(.001,wakes[i].z),radius))*step(.001,wakes[i].z);
      float pulse=sin(radius*11.-time*3.8+float(i)*1.7);
      bend += delta/(radius+.24)*pulse*strength*.089;
      wakeGlow += pow(max(0.,pulse),9.)*strength*.090;
    }
    vec3 n=normalize(vec3(bend.x,1.,bend.y));
    float fresnel=.17+.59*pow(1.-max(0.,dot(viewDir,n)),3.35);
    vec2 uv = vReflection.xy/vReflection.w + vec2(-bend.x,bend.y)*(.012+.041*detail);
    vec3 mirror=texture2D(tDiffuse,clamp(uv,vec2(.002),vec2(.998))).rgb*vec3(.85,1.0,1.04);
    vec3 water=mix(shallow,deep,1.-exp(-max(shore,0.)*.20));
    float pattern=noise(vec2(p.x*.85,p.y*1.75)+vec2(-time*.10,time*.32));
    water *= .89+.22*pattern + .10*sin(broad)*sin(medium);
    float brightEdge=pow(max(0.,sin(shore*11.-time*2.3+noise(p*.95)*4.)),10.)*exp(-max(0.,shore)*1.53);
    water += highlights*(.12*brightEdge + .07*brightEdge*pattern);
    vec3 color=mix(water,mix(mirror,skytint,.12),fresnel);
    float sunDot=max(0.,dot(n,normalize(viewDir+sunDir)));
    float paintedGlints=pow(max(0.,sin(clear)),12.)*smoothstep(.52,.79,noise(p*vec2(.72,4.1)+vec2(-time*.39,time*.16)));
    color += highlights*(.30*pow(sunDot,124.)+.21*paintedGlints*(.38+.62*detail)+wakeGlow);
    color = mix(color,mist,smoothstep(58.,172.,dist)*.42);
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function buildRiver({ THREE, scene, animate, sun }) {
  const compact=window.innerWidth<720;
  const river = new Reflector(new THREE.PlaneGeometry(101,206,96,136),{
    textureWidth:compact?420:704, textureHeight:compact?320:480, multisample:0, clipBias:.001,
    shader:{ name:'WindvaleRiver', vertexShader,fragmentShader,uniforms:{
      tDiffuse:{value:null},textureMatrix:{value:null},color:{value:null},time:{value:0},
      sunDir:{value:sun.clone().normalize()}, shallow:{value:new THREE.Color('#439a88')},
      deep:{value:new THREE.Color('#237e99')}, mist:{value:new THREE.Color('#9ebfc7')},
      skytint:{value:new THREE.Color('#7cbbd5')}, highlights:{value:new THREE.Color('#d1f2e8')},
      wakes:{value:Array.from({length:9},()=>new THREE.Vector3(999,999,0))},
    }},
  });
  river.name='Reflected and flowing river';
  river.rotation.x=-Math.PI/2;
  river.position.set(47,level,-46);
  scene.add(river);
  const drawReflection=river.onBeforeRender;
  const lastPosition=new THREE.Vector3(Infinity,Infinity,Infinity);
  const lastOrientation=new THREE.Quaternion();
  let time=0, lastReflection=-Infinity, nextWake=0, lastAspect=0;
  river.onBeforeRender=function(renderer,world,camera,...rest) {
    const moved=camera.position.distanceToSquared(lastPosition)>.001 || 1-Math.abs(camera.quaternion.dot(lastOrientation))>.00001;
    if(Math.abs(time-lastReflection)<.10 && !moved && lastAspect===camera.aspect) return;
    lastReflection=time;
    lastPosition.copy(camera.position);
    lastOrientation.copy(camera.quaternion);
    lastAspect=camera.aspect;
    drawReflection.call(this,renderer,world,camera,...rest);
  };
  animate(value=>{
    time=value;
    river.material.uniforms.time.value=value;
  });
  function addWake(x,z,radius) {
    const wake=river.material.uniforms.wakes.value[nextWake++] ?? new THREE.Vector3();
    return wake.set(x,z,radius);
  }
  addWake(coast(15.45)+2.7,15.45,2.95);
  addWake(24.8,-45.0,4.65);
  return {waterHeight,addWake};
}
