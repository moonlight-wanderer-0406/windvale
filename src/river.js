import { Reflector } from 'three/addons/objects/Reflector.js';
import { coast, shoreGLSL } from './terrain.js';

const level=-1.5;
const fract=x=>x-Math.floor(x);
const phaseOffset=.273;
// Texel-centred lookup agrees with the atlas sampling used by both WebGL shader stages.
function heightAt(atlas,cfg,u,v,t) {
  const temporal=fract(t/cfg.period)*cfg.frames;
  const x=fract(u)*(cfg.size-1), y=fract(v)*(cfg.size-1);
  function frame(index) {
    const baseX=index%cfg.columns*cfg.size+Math.floor(x);
    const baseY=Math.floor(index/cfg.columns)*cfg.size+Math.floor(y);
    const height=(dx,dy)=>atlas.pixels[((baseY+dy)*atlas.width+baseX+dx)*4+2]/255;
    const a=height(0,0)*(1-fract(x))+height(1,0)*fract(x);
    const b=height(0,1)*(1-fract(x))+height(1,1)*fract(x);
    return a*(1-fract(y))+b*fract(y);
  }
  const i=Math.floor(temporal);
  return (2*(frame(i)*(1-fract(temporal))+frame((i+1)%cfg.frames)*fract(temporal))-1)*cfg.heightRange;
}
const playback=`
  uniform sampler2D currentMap,impactMap;
  uniform float time,tile,period,frameCount,cols,texels,heightRange,slopeRange;
  vec3 atlas(sampler2D map,vec2 uv,float phase) {
    float clock=fract(phase)*frameCount, f=floor(clock), g=mod(f+1.,frameCount);
    vec2 local=(.5+fract(uv)*(texels-1.))/texels;
    vec2 grid=vec2(cols,frameCount/cols);
    vec2 a=(vec2(mod(f,cols),floor(f/cols))+local)/grid;
    vec2 b=(vec2(mod(g,cols),floor(g/cols))+local)/grid;
    return 2.*mix(texture2D(map,a).rgb,texture2D(map,b).rgb,fract(clock))-1.;
  }
  vec3 current(vec2 p,float phase) {
    vec3 large=atlas(currentMap,p/tile,phase);
    vec3 small=atlas(currentMap,vec2(-p.y,p.x)*1.87/tile+vec2(.18,.37),phase*1.5+.273);
    return vec3((large.xy+.42*vec2(small.y,-small.x))*slopeRange,(large.z+.225*small.z)*heightRange);
  }
`;
const vertexShader=`
  uniform mat4 textureMatrix;
  varying vec4 mirrorUv;
  varying vec3 posW;
  `+playback+`
  void main(){
    vec4 p=vec4(position,1.);
    mirrorUv=textureMatrix*p;
    vec3 world=(modelMatrix*p).xyz;
    p.z+=current(world.xz,time/period).z;
    posW=(modelMatrix*p).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*p;
  }`;
const fragmentShader=`
  uniform sampler2D tDiffuse;
  uniform vec4 wakes[WAKE_COUNT];
  uniform vec3 sunDir,shallow,deep,mist;
  varying vec4 mirrorUv;
  varying vec3 posW;
  `+playback+shoreGLSL+`
  void main(){
    vec2 p=posW.xz;
    float distanceToBank=p.x-coast(p.y);
    vec3 eye=normalize(cameraPosition-posW);
    float dist=distance(cameraPosition,posW);
    float phase=time/period;
    vec3 swell=current(p,phase);
    float nearDetail=1.-smoothstep(24.,104.,dist);
    vec3 fine=atlas(currentMap,vec2(p.x*.89+p.y*.4,-p.x*.4+p.y*.89)*4.45/tile,phase*1.75+.61);
    vec2 gradient=swell.xy+fine.xy*.068*nearDetail;
    float froth=0.;
    for(int i=0;i<WAKE_COUNT;i++){
      vec2 delta=p-wakes[i].xy;
      float radius=wakes[i].z;
      if(radius>.01 && dot(delta,delta)<radius*radius){
        vec3 pulse=atlas(impactMap,.5+.499*delta/radius,phase*1.85+.117*float(i));
        gradient+=.24*pulse.xy*wakes[i].w;
        froth+=max(0.,pulse.z)*.18*wakes[i].w;
      }
    }
    float lap=exp(-abs(distanceToBank)*1.67);
    vec3 bankWave=atlas(currentMap,p/tile*2.5+vec2(phase*.08,0.),phase*1.25);
    gradient.x+=bankWave.x*lap*.25;
    vec3 normal=normalize(vec3(-gradient.x,1.,-gradient.y));
    float angle=clamp(dot(eye,normal),0.,1.);
    float fresnel=.12+.67*pow(1.-angle,3.15);
    vec2 raw=mirrorUv.xy/mirrorUv.w;
    vec2 uv=clamp(raw+vec2(gradient.x,-gradient.y)*mix(.010,.033,nearDetail),.002,.998);
    vec2 spread=vec2(.0013,.0007)*(.5+nearDetail);
    vec3 reflection=.54*texture2D(tDiffuse,uv).rgb+.23*texture2D(tDiffuse,uv+spread).rgb
      +.23*texture2D(tDiffuse,uv-spread).rgb;
    vec3 water=mix(shallow,deep,1.-exp(-max(0.,distanceToBank)*.205));
    water*=.94+.26*swell.z+.14*fine.z*nearDetail;
    float ndh=max(0.,dot(normal,normalize(eye+sunDir)));
    float sun=.23*pow(ndh,58.)+1.20*pow(ndh,320.);
    vec3 color=mix(water,reflection*vec3(.84,.96,1.0),fresnel)+sun*vec3(1.,.90,.70);
    float crest=smoothstep(.095,.194,length(gradient))*(.20+.80*smoothstep(-.62,.52,fine.z));
    color+=vec3(.16,.24,.25)*(crest*.42+froth+lap*.13*smoothstep(.1,.57,bankWave.z));
    color=mix(color,mist,smoothstep(65.,180.,dist)*.45);
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function buildRiver({THREE,scene,animate,sun},assets){
  const {current,impact,settings:cfg,waterGeometry}=assets;
  const compact=innerWidth<720;
  const uniforms={
    tDiffuse:{value:null},color:{value:null},textureMatrix:{value:null},time:{value:0},
    currentMap:{value:current.texture},impactMap:{value:impact.texture},
    tile:{value:cfg.tile},period:{value:cfg.period},frameCount:{value:cfg.frames},cols:{value:cfg.columns},
    texels:{value:cfg.size},heightRange:{value:cfg.heightRange},slopeRange:{value:cfg.slopeRange},
    sunDir:{value:sun.clone().normalize()},shallow:{value:new THREE.Color('#478c7d')},
    deep:{value:new THREE.Color('#247288')},mist:{value:new THREE.Color('#aac4c8')},
    wakes:{value:[]},
  };
  const river=new Reflector(waterGeometry,{textureWidth:compact?448:832,textureHeight:compact?320:512,
    multisample:0,clipBias:.002,shader:{name:'BakedRiver',uniforms,vertexShader,fragmentShader}});
  river.rotation.x=-Math.PI/2;
  river.position.y=level;
  river.name='Blender river • spectral playback';
  scene.add(river);
  const live=river.material.uniforms;
  // Reflector clones the provided uniforms. Use the same GPU texture objects as the atlas reader.
  live.currentMap.value=current.texture;
  live.impactMap.value=impact.texture;
  const reflect=river.onBeforeRender;
  let lastTime=-Infinity,aspect=0;
  const previous=new THREE.Vector3(Infinity,Infinity,Infinity),rotation=new THREE.Quaternion();
  river.onBeforeRender=function(renderer,world,camera,...rest){
    const time=live.time.value;
    const moving=camera.position.distanceToSquared(previous)>.013||1-Math.abs(camera.quaternion.dot(rotation))>.00005;
    if(Math.abs(time-lastTime)<(moving?.035:.12)&&aspect===camera.aspect)return;
    lastTime=time;aspect=camera.aspect;previous.copy(camera.position);rotation.copy(camera.quaternion);
    reflect.call(this,renderer,world,camera,...rest);
  };
  animate(t=>live.time.value=t);
  function addWake(x,z,radius){
    const source=new THREE.Vector4(x,z,radius,1);
    river.material.defines.WAKE_COUNT=live.wakes.value.push(source);
    river.material.needsUpdate=true;
    return source;
  }
  addWake(coast(15.45)+2.7,15.45,3.15);
  addWake(33.5,-45,5.8);
  function waterHeight(x,z,t) {
    const u=x/cfg.tile,v=z/cfg.tile;
    return level+heightAt(current,cfg,u,v,t)+.225*heightAt(current,cfg,-v*1.87+.18,u*1.87+.37,t*1.5+cfg.period*phaseOffset);
  }
  return {waterHeight,addWake};
}

