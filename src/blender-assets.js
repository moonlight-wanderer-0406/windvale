import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';
import cloudImage from '../assets/summer-clouds.png';
import archive from '../assets/town.glb';
import currentImage from '../assets/current.png';
import impactImage from '../assets/ripples.png';

async function readAtlas(url) {
  const img=new Image();
  img.src=url;
  await img.decode();
  const canvas=document.createElement('canvas');
  canvas.width=img.width;
  canvas.height=img.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(img,0,0);
  const pixels=ctx.getImageData(0,0,img.width,img.height).data;
  const texture=new THREE.DataTexture(pixels,img.width,img.height,THREE.RGBAFormat);
  texture.minFilter=texture.magFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  return {texture,pixels,width:img.width};
}

export async function readAssets() {
  const [gltf,current,impact,clouds]=await Promise.all([
    new GLTFLoader().parseAsync(gunzipSync(archive).buffer,''),
    readAtlas(currentImage),readAtlas(impactImage),new THREE.TextureLoader().loadAsync(cloudImage),
  ]);
  clouds.colorSpace=THREE.SRGBColorSpace;
  const world=gltf.scene;
  world.updateMatrixWorld(true);
  const surface=world.getObjectByName('River_Surface_Water');
  const waterGeometry=surface.geometry.clone().applyMatrix4(surface.matrixWorld)
    .translate(0,1.50,0).rotateX(Math.PI/2);
  surface.removeFromParent();
  const streams=[];
  world.traverse(o=>{if(o.isMesh && o.userData.cascadeOpacity != null) streams.push(o);});
  const falls=streams.map(o=>{
    const geometry=o.geometry.clone().applyMatrix4(o.matrixWorld);
    o.removeFromParent();
    return {geometry,opacity:o.userData.cascadeOpacity};
  });
  return {world,waterGeometry,current,impact,falls,clouds,settings:JSON.parse(surface.userData.playback)};
}

// Keep the source file fully editable and submit nearby still surfaces in shared draw calls.
function batchBuildings(world) {
  const batches=new Map();
  const center=new THREE.Vector3();
  world.traverse(part=>{
    if(!part.isMesh || part.material.transparent || part.name.startsWith('Linden_')) return;
    if(!part.geometry.boundingSphere)part.geometry.computeBoundingSphere();
    center.copy(part.geometry.boundingSphere.center).applyMatrix4(part.matrixWorld);
    const key=[Math.floor(center.x/20),Math.floor(center.z/20),part.material.uuid].join('/');
    if(!batches.has(key))batches.set(key,[]);
    batches.get(key).push(part);
  });
  for(const parts of batches.values()) {
    if(parts.length<2)continue;
    const geometries=parts.map(p=>p.geometry.clone().applyMatrix4(p.matrixWorld));
    const geometry=mergeGeometries(geometries);
    for(const copy of geometries)copy.dispose();
    if(!geometry)continue;
    const combined=new THREE.Mesh(geometry,parts[0].material);
    combined.castShadow=combined.receiveShadow=true;
    world.add(combined);
    for(const part of parts)part.removeFromParent();
  }
}

export function placeAssets({scene,layout,animate},world) {
  const seat=world.getObjectByName('TerraceSeat');
  scene.attach(seat);
  const templates=new Map();
  const wind={value:0};
  function rustle(shader) {
    shader.uniforms.breeze=wind;
    shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n#ifndef USE_INSTANCING\nvec3 wp=(modelMatrix*vec4(position,1.)).xyz; transformed.x += .031*sin(breeze*1.16+wp.z*1.6+wp.x*.73); transformed.y += .018*cos(breeze*1.72+wp.x*1.38);\n#endif');
  }
  const leafDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});
  leafDepth.onBeforeCompile=rustle;
  const leaves=new Set();
  const glazing=new Set();
  world.traverse(object=>{
    if(!object.isMesh) return;
    const key=object.name.split('_')[0];
    if(/^(TreeKit|HamletKit|ClockKit|ClockFace)/.test(key)){
      if(!templates.has(key))templates.set(key,[]);
      templates.get(key).push(object);
      return;
    }
    object.castShadow=true;
    object.receiveShadow=true;
    if(object.name==='Linden_Leaves'){
      leaves.add(object.material);
      object.customDepthMaterial=leafDepth;
    }
    if(object.material.name==='Windowpane'){
      object.castShadow=false;
      object.material.transparent=true;
      object.material.opacity=.24;
      object.material.depthWrite=false;
    }
    if(['Glass','Windowpane'].includes(object.material.name))glazing.add(object.material);
  });
  for(const material of glazing) {
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 paneView=normalize(vViewPosition);
        vec3 reflected=inverseTransformDirection(reflect(-paneView,normal),viewMatrix);
        float horizon=smoothstep(-.19,.41,reflected.y);
        float cloud=smoothstep(.82,.97,sin(reflected.x*11.+reflected.y*14.)*.30+.64);
        vec3 glassSky=mix(vec3(.082,.155,.118),vec3(.35,.55,.59)+cloud*.09,horizon);
        float edge=pow(1.-abs(dot(paneView,normal)),2.);
        outgoingLight=mix(outgoingLight,glassSky,.18+.39*edge);
        #include <opaque_fragment>
      `);
    };
  }
  for(const material of leaves){
    material.onBeforeCompile=shader=>{
      rustle(shader);
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
        'if(!gl_FrontFacing)outgoingLight+=diffuseColor.rgb*vec3(.18,.17,.085);\n#include <opaque_fragment>');
    };
  }
  const transform=new THREE.Object3D();
  for(const [key,parts] of templates) {
    const placements=layout.filter(row=>row[0]===key);
    for(const part of parts){
      const source=part.matrixWorld.clone();
      part.removeFromParent();
      if(!placements.length)continue;
      const inst=new THREE.InstancedMesh(part.geometry,part.material,placements.length);
      placements.forEach(([,x,y,z,w,h,d,angle],i)=>{
        transform.position.set(x,y,z);
        transform.rotation.set(0,angle,0);
        transform.scale.set(w,h,d);
        transform.updateMatrix();
        inst.setMatrixAt(i,new THREE.Matrix4().multiplyMatrices(transform.matrix,source));
      });
      inst.name=part.name+'_instances';
      inst.castShadow=key.startsWith('TreeKit')&&!key.endsWith('L');
      inst.receiveShadow=true;
      inst.computeBoundingSphere();
      scene.add(inst);
    }
  }
  const airship=new THREE.Group();
  const parts=[];
  world.traverse(o=>{if(o.isMesh&&o.name.startsWith('Airmail_'))parts.push(o);});
  parts.forEach(o=>airship.attach(o));
  batchBuildings(world);
  scene.add(world,airship);
  animate(t=>{
    wind.value=t;
    airship.position.set(83+Math.sin(t*.023)*3.7,34.8+.22*Math.sin(t*.15),-92);
    airship.rotation.y=.26+.12*Math.sin(t*.047);
  });
  return seat;
}

