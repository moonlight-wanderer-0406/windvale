import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { batch, box, mat, mesh, rng } from './kit.js';
import { buildTerrain } from './terrain.js';
import { buildRiver } from './river.js';
import { buildLandscape } from './landscape.js';
import { buildArchitecture } from './architecture.js';
import { buildGarden } from './garden.js';

const canvas=document.querySelector('#town');
const loading=document.querySelector('#loading');
const notice=document.querySelector('#notice');
const doc=document.documentElement;
const query=new URLSearchParams(location.search);
const proof=query.has('proof') || query.has('film');
if(proof) doc.classList.add('proof');

function boot() {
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
  scene.fog=new THREE.Fog('#a9c4c1',55,176);
  const sun=new THREE.Vector3(-27,36,21);
  const sunlight=new THREE.DirectionalLight('#ffdda6',2.05);
  sunlight.position.copy(sun);
  sunlight.target.position.set(-1,0,1);
  sunlight.castShadow=true;
  sunlight.shadow.camera.left=-31;
  sunlight.shadow.camera.right=30;
  sunlight.shadow.camera.top=34;
  sunlight.shadow.camera.bottom=-30;
  sunlight.shadow.camera.near=1;
  sunlight.shadow.camera.far=102;
  sunlight.shadow.normalBias=.042;
  sunlight.shadow.bias=-.00019;
  sunlight.shadow.mapSize.setScalar(innerWidth<720?1536:2048);
  const skyFill=new THREE.HemisphereLight('#dcecff','#887451',1.53);
  const bounce=new THREE.DirectionalLight('#e8ece0',.25);
  bounce.position.set(19,8,-12);
  scene.add(sunlight,sunlight.target,skyFill,bounce);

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
  controls.maxTargetRadius=60;

  const views={
    home:[[.65,4.38,26.4],[-.10,5.0,-9]],
    bakery:[[-6.3,2.85,12.6],[-10.25,3.15,3.5]],
    landing:[[14.75,3.05,12.9],[6.1,1.9,5.35]],
    river:[[23.0,.62,14.3],[14.8,6.8,-46.0]],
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
  const ctx={THREE,scene,batch,box,mat,mesh,rng,sun,animate:fn=>updates.push(fn)};
  buildTerrain(ctx);
  Object.assign(ctx,buildRiver(ctx));
  buildLandscape(ctx);
  buildArchitecture(ctx);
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

  const tourPath=new THREE.CatmullRomCurve3([views.home[0],[1.6,4.10,23.0],[5.0,3.9,19.0],[9.4,4.0,14.9],[15.0,4.8,9.0],[20.0,5.1,.2]].map(vector));
  const lookPath=new THREE.CatmullRomCurve3([views.home[1],[-1,4.98,-9.4],[2.3,4.3,-13.1],[8.4,5.5,-23],[15.8,8.5,-34],[26,12.0,-51]].map(vector));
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

  let frameCount=0;
  function draw(time,delta) {
    if(tourElapsed>=0) {
      tourElapsed=Math.max(0,time-tourOriginTime);
      const t=Math.min(1,tourElapsed/32), eased=t*t*(3-2*t);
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
    renderer.info.reset();
    renderer.render(scene,camera);
    frameCount++;
  }
  draw(0,0);
  loading.hidden=true;
  doc.dataset.ready='true';
  window.windvale={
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

requestAnimationFrame(()=>{
  try {boot();}
  catch(error) {
    console.error(error);
    loading.textContent='无法打开风眠镇。请使用启用 WebGL 2 的浏览器。';
  }
});
