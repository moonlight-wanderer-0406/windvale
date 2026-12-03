import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { batch, box, mat, mesh, rng } from './kit.js';
import { buildTerrain } from './terrain.js';
import { buildRiver } from './river.js';
import { buildLandscape } from './landscape.js';
import { buildStreetDetails } from './architecture.js';
import { readAssets, placeAssets } from './blender-assets.js';
import { buildGarden } from './garden.js';

const canvas=document.querySelector('#town');
const loading=document.querySelector('#loading');
const notice=document.querySelector('#notice');
const doc=document.documentElement;
const query=new URLSearchParams(location.search);
const proof=query.has('proof') || query.has('film');
if(proof) doc.classList.add('proof');

async function boot() {
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.04;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.info.autoReset=false;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#a5c8ce');
  scene.fog=new THREE.Fog('#b6c7c1',48,212);
  const sun=new THREE.Vector3(-25,31,31);
  const sunlight=new THREE.DirectionalLight('#ffe1b3',2.52);
  sunlight.position.copy(sun);
  sunlight.target.position.set(-1,0,1);
  sunlight.castShadow=true;
  sunlight.shadow.camera.left=-31;
  sunlight.shadow.camera.right=30;
  sunlight.shadow.camera.top=34;
  sunlight.shadow.camera.bottom=-30;
  sunlight.shadow.camera.near=1;
  sunlight.shadow.camera.far=102;
  sunlight.shadow.normalBias=.023;
  sunlight.shadow.bias=-.00010;
  sunlight.shadow.radius=2.25;
  sunlight.shadow.mapSize.setScalar(innerWidth<720?1536:2048);
  const skyFill=new THREE.HemisphereLight('#d3e2ef','#9f896e',1.31);
  const bounce=new THREE.DirectionalLight('#eadaba',.26);
  bounce.position.set(19,8,-12);
  const bakeryLight=new THREE.PointLight('#ffcf89',7,4,2);
  bakeryLight.position.set(-8.80,2.18,6.93);
  scene.add(sunlight,sunlight.target,skyFill,bounce,bakeryLight);

  const camera=new THREE.PerspectiveCamera(47, 1, .16, 365);
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;
  controls.dampingFactor=.085;
  controls.minDistance=3.2;
  controls.maxDistance=115;
  controls.maxPolarAngle=Math.PI*.67;
  controls.rotateSpeed=.65;
  controls.zoomSpeed=.80;
  controls.panSpeed=.75;
  controls.maxTargetRadius=170;

  const views={
    home:[[-3.90,3.04,18.5],[1.56,3.80,-9.8]],
    bakery:[[-5.45,2.85,12.6],[-9.30,3.15,3.5]],
    landing:[[14.75,3.05,12.9],[6.1,1.9,5.35]],
    river:[[23.0,.62,14.3],[14.8,6.8,-46.0]],
    wintergarden:[[-.24,3.05,8.65],[4.05,3.66,-3.27]],
    castle:[[51.5,31.2,-43.4],[63.4,32.9,-76]],
    aerial:[[36,27,38],[-.5,10.1,-14]],
    reverse:[[-24,13,-25],[-2,4,1]],
    macro:[[-7.65,1.62,10.4],[-13.2,1.20,8.1]],
  };
  const vector=arr=>new THREE.Vector3(...arr);
  function setView(name) {
    if(!Object.hasOwn(views,name)) return;
    const [position,focus]=views[name];
    const portrait=camera.aspect<.93 && name==='home';
    const place=vector(position);
    if(portrait) place.addScaledVector(place.clone().sub(vector(focus)),.63);
    controls.enableDamping=false;
    controls.update();
    controls.target.fromArray(focus);
    camera.position.copy(place);
    controls.update();
    controls.enableDamping=true;
    currentView=name;
    tourElapsed=-1;
    tourButton.setAttribute('aria-pressed','false');
    tourButton.lastElementChild.textContent='漫游';
  }

  const updates=[];
  const assets=await readAssets();
  const ctx={THREE,scene,batch,box,mat,mesh,rng,sun,layout:[],animate:fn=>updates.push(fn)};
  buildTerrain(ctx);
  Object.assign(ctx,buildRiver(ctx,assets));
  buildLandscape(ctx,assets.falls,assets.clouds);
  const characterAnchor=placeAssets(ctx,assets.world);
  function characterShadows(object) {
    object.traverse(part=>{
      if(part.isMesh)part.castShadow=part.receiveShadow=true;
    });
    renderer.shadowMap.needsUpdate=true;
  }
  characterShadows(characterAnchor);
  characterAnchor.addEventListener('childadded',e=>characterShadows(e.child));
  characterAnchor.addEventListener('childremoved',()=>{renderer.shadowMap.needsUpdate=true;});
  buildStreetDetails(ctx);
  buildGarden(ctx);

  const homeButton=document.querySelector('#home');
  const viewButton=document.querySelector('#view');
  const tourButton=document.querySelector('#tour');
  const fullButton=document.querySelector('#full');
  const viewMenu=document.querySelector('#views');
  let currentView='home', tourElapsed=-1, tourOriginTime=0;
  let toastTimeout;
  function flash(text) {
    notice.textContent=text;
    clearTimeout(toastTimeout);
    toastTimeout=setTimeout(()=>notice.textContent='',3200);
  }
  function resize() {
    const w=window.innerWidth,h=window.innerHeight;
    const wasTall=camera.aspect<.93;
    camera.aspect=w/h;
    camera.fov=camera.aspect<.93?65:47;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio,w<720?1.25:1.5,Math.sqrt(2500000/(w*h))));
    renderer.setSize(w,h,false);
    if(wasTall!==(camera.aspect<.93) && currentView==='home') setView('home');
  }
  resize();
  setView(query.get('view') || 'home');
  window.addEventListener('resize',resize);
  renderer.shadowMap.needsUpdate=true;

  function menu(open) {
    viewMenu.hidden=!open;
    viewButton.setAttribute('aria-expanded',String(open));
  }
  homeButton.addEventListener('click',()=>{setView('home');menu(false);});
  viewButton.addEventListener('click',()=>menu(viewMenu.hidden));
  for(const button of viewMenu.querySelectorAll('button')) button.addEventListener('click',()=>{
    setView(button.dataset.camera);
    menu(false);
    viewButton.focus({preventScroll:true});
  });
  canvas.addEventListener('pointerdown',()=>menu(false));
  fullButton.addEventListener('click',async()=>{
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else if(doc.requestFullscreen) await doc.requestFullscreen();
      else flash('此浏览器可通过系统菜单进入全屏。');
    } catch {
      flash('可通过浏览器菜单进入全屏。');
    }
  });
  document.addEventListener('fullscreenchange',()=>{
    fullButton.setAttribute('aria-pressed',String(Boolean(document.fullscreenElement)));
    fullButton.lastElementChild.textContent=document.fullscreenElement?'退出全屏':'全屏';
  });
  window.addEventListener('keydown',event=>{
    if(event.key.toLowerCase()==='r') homeButton.click();
    if(event.key.toLowerCase()==='f') fullButton.click();
    if(event.key==='Escape') menu(false);
  });

  const tourPath=new THREE.CatmullRomCurve3([views.home[0],[-3.58,2.98,16.96],[-2.90,2.77,14.98],[-.88,2.61,13.33],[2.10,2.79,12.89],[4.71,3.08,12.38],[7.24,3.43,12.75],[10.76,3.58,13.46]].map(vector));
  const lookPath=new THREE.CatmullRomCurve3([views.home[1],[-.30,3.87,-8.3],[-1.58,3.73,-7.19],[.29,3.48,-6.74],[3.45,3.71,-6.17],[5.25,4.02,-7.84],[11.6,5.41,-18],[32.6,10.1,-46]].map(vector));
  const tourPortraitOffset=vector(views.home[0]).sub(vector(views.home[1])).multiplyScalar(.63);
  let elapsed=0;
  function stopTour() {
    tourElapsed=-1;
    tourButton.setAttribute('aria-pressed','false');
    tourButton.lastElementChild.textContent='漫游';
  }
  tourButton.addEventListener('click',()=>{
    if(tourElapsed>=0) {stopTour();return;}
    setView('home');
    tourElapsed=0;
    tourOriginTime=elapsed;
    tourButton.setAttribute('aria-pressed','true');
    tourButton.lastElementChild.textContent='停止';
    menu(false);
  });
  controls.addEventListener('start',()=>{currentView=null;stopTour();});

  let frameCount=0,lastShadowTime=-Infinity,overCastle=false;
  function draw(time,delta) {
    if(tourElapsed>=0) {
      tourElapsed=Math.max(0,time-tourOriginTime);
      const t=Math.min(1,tourElapsed/47), eased=t*t*(3-2*t);
      tourPath.getPoint(eased,camera.position);
      lookPath.getPoint(eased,controls.target);
      if(camera.aspect<.93) camera.position.addScaledVector(tourPortraitOffset,(1-t)**3);
      if(t===1) stopTour();
    }
    controls.update(delta);
    if(camera.position.y<.30) {
      camera.position.y=.30;
      camera.lookAt(controls.target);
    }
    for(const step of updates) step(time,delta);
    const castleView=camera.position.z < -28 && Math.hypot(camera.position.x-64,camera.position.z+76)<62;
    if(castleView!==overCastle){
      overCastle=castleView;
      if(castleView)sunlight.target.position.set(64,29,-76);
      else sunlight.target.position.set(-1,0,1);
      sunlight.position.copy(sunlight.target.position).add(sun);
      const extent=castleView?21:32;
      Object.assign(sunlight.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent});
      sunlight.shadow.camera.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate=true;
    }
    if(camera.position.lengthSq()<1700 && Math.abs(time-lastShadowTime)>.24){
      renderer.shadowMap.needsUpdate=true;
      lastShadowTime=time;
    }
    renderer.info.reset();
    renderer.render(scene,camera);
    frameCount++;
  }
  draw(0,0);
  loading.hidden=true;
  doc.dataset.ready='true';
  window.windvale={
    characterAnchor,
    view(name){setView(name);draw(elapsed,0);},
    seek(time){elapsed=Number(time)||0;draw(elapsed,0);},
    pose(position,focus){controls.target.fromArray(focus);camera.position.fromArray(position);draw(elapsed,0);},
    stats(){return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,frames:frameCount,position:camera.position.toArray(),focus:controls.target.toArray()};},
  };
  window.addEventListener('hf-seek',event=>window.windvale.seek(event.detail?.time));
  if(proof) return;
  let previous;
  renderer.setAnimationLoop(timestamp=>{
    const delta=previous===undefined?0:Math.min(.08,(timestamp-previous)/1000);
    previous=timestamp;
    elapsed+=delta;
    draw(elapsed,delta);
  });
}

requestAnimationFrame(async()=>{
  try {await boot();}
  catch(error) {
    console.error(error);
    loading.textContent='无法打开风眠镇。请使用启用 WebGL 2 的浏览器。';
  }
});
