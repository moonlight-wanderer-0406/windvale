import { bevelBox } from './kit.js';

function fleckStone(shader) {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 stonePoint;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nstonePoint=(modelMatrix*vec4(position,1.)).xyz;');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 stonePoint;
    float grain(vec3 p) { return fract(sin(dot(p,vec3(32.154,217.62,73.513)))*38113.89); }
    float grit(vec3 p) {
      vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      vec2 a=mix(vec2(grain(i),grain(i+vec3(0,1,0))),vec2(grain(i+vec3(1,0,0)),grain(i+vec3(1,1,0))),f.x);
      vec2 b=mix(vec2(grain(i+vec3(0,0,1)),grain(i+vec3(0,1,1))),vec2(grain(i+vec3(1,0,1)),grain(i+vec3(1,1,1))),f.x);
      return mix(mix(a.x,a.y,f.y),mix(b.x,b.y,f.y),f.z);
    }`).replace('#include <color_fragment>', `#include <color_fragment>
      float weather=grit(stonePoint*4.7), sand=grit(stonePoint*29.);
      diffuseColor.rgb *= .885+weather*.18+sand*.06;
      diffuseColor.rgb = mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.86,.90,.77),smoothstep(.66,.85,weather)*.34);`);
}

export const shoreGLSL = `
  float coast(float z) {
    float bank = 7.8 + .68*sin(z*.18) + .33*sin(z*.45+1.2);
    float terrace = smoothstep(2.5,3.4,z)*(1.-smoothstep(11.5,12.7,z));
    bank = mix(bank,10.8,terrace);
    return bank + 3.2*smoothstep(22.,48.,z) + 4.4*(1.-smoothstep(-43.,-27.,z));
  }`;

function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x-a)/(b-a)));
  return t*t*(3-2*t);
}

export function coast(z) {
  const bank = 7.8 + .68*Math.sin(z*.18) + .33*Math.sin(z*.45+1.2);
  const terrace = smooth(2.5,3.4,z)*(1-smooth(11.5,12.7,z));
  return bank + (10.8-bank)*terrace + 3.2*smooth(22,48,z) + 4.4*(1-smooth(-43,-27,z));
}

function hillGroves(THREE, ground, mat, random, height) {
  const centers = [[-21,1,12],[-32,12,12],[-47,4,13],[-28,-17,19],[-48,-20,18],[-15,-24,14],[-34,27,13],[-23,29,8]];
  const bark=new THREE.CylinderGeometry(.32,.51,1,7).translate(0,.5,0);
  const foliage=new THREE.IcosahedronGeometry(1,2);
  const p=foliage.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    const d=1+.14*Math.sin(6*x+3*y)*Math.cos(6*z-4*y)+.075*Math.sin(9*y+5*x+8*z);
    p.setXYZ(i,x*d,y*d,z*d);
  }
  const woods=centers.flatMap(([cx,cz,count])=>Array.from({length:count},()=>{
    const angle=random()*Math.PI*2,d=Math.sqrt(random())*8.3;
    return [cx+Math.cos(angle)*d,cz+Math.sin(angle)*d,.79+.85*random()];
  })).filter(([x,z])=>x<-17.1 || z<-21.7);
  const stem=new THREE.InstancedMesh(bark,mat('#6e6450'),woods.length);
  const crown=new THREE.InstancedMesh(foliage,mat('#e4ebca'),woods.length*5);
  const shades=['#4a6c49','#557b4c','#72854c','#849459','#5c7e57','#6e884f'].map(c=>new THREE.Color(c));
  const sample=new THREE.Object3D();
  const hue=new THREE.Color();
  woods.forEach(([x,z,s],i)=>{
    const y=height(x,z), turn=random()*6.28;
    sample.position.set(x,y,z);
    sample.scale.set(s*.48,s*1.86,s*.44);
    sample.rotation.set(.06*Math.cos(turn),turn,.07*Math.sin(turn));
    sample.updateMatrix();
    stem.setMatrixAt(i,sample.matrix);
    for(let j=0;j<5;j++) {
      const a=turn+j*2.4, r=j===0?.05:.64+random()*.43;
      sample.position.set(x+Math.cos(a)*r*s,y+(j===0?2.71:1.86+random()*.58)*s,z+Math.sin(a)*r*s);
      sample.scale.set((1.04+random()*.27)*s,(.65+random()*.32)*s,(.87+random()*.29)*s);
      sample.rotation.set(.09*Math.sin(a),a,.15*Math.cos(a));
      sample.updateMatrix();
      const leaf=i*5+j;
      crown.setMatrixAt(leaf,sample.matrix);
      hue.copy(shades[i%shades.length]).lerp(shades[(i+j+1)%shades.length],random()*.47);
      crown.setColorAt(leaf,hue);
    }
  });
  for(const grove of [stem,crown]) {
    grove.name='Chestnut groves behind the lanes';
    grove.castShadow=true;
    grove.receiveShadow=true;
    grove.computeBoundingSphere();
    ground.add(grove);
  }
}

export function buildTerrain({ THREE, scene, rng, mat, mesh, batch }) {
  const ground = new THREE.Group();
  ground.name = 'Stone lanes and river terraces';
  scene.add(ground);
  const random = rng(314);
  const masonry = batch(ground);
  const bankDetails = batch(ground);
  const positions = [], colors = [], indices = [];
  const col = new THREE.Color();
  const meadow = new THREE.Color('#8a9a5a');
  const olive = new THREE.Color('#657d46');
  const grass = new THREE.Color('#b7ae6e');
  const nx = 74, nz = 124;
  function height(x,z) {
    const rising = smooth(19,54,-x) * (5 + 1.6*Math.sin(z*.12) + 1.9*Math.sin(x*.23+z*.18));
    return rising + .028*(Math.sin(x*.85+z*.19) + .65*Math.sin(z*1.1+x*.38)) - .062;
  }
  for (let j=0;j<=nz;j++) {
    const z = -41 + j / nz * 89;
    for (let i=0;i<=nx;i++) {
      const x = -65+(coast(z)+65)*i/nx;
      positions.push(x,height(x,z),z);
      col.copy(meadow).lerp(olive,.42+.3*Math.sin(x*.47+z*.33)*Math.sin(z*.49-x*.24));
      col.lerp(grass,.29+.21*Math.sin(x*.69-z*.82)*Math.cos(z*.39+x*.36)+random()*.10);
      colors.push(col.r,col.g,col.b);
      if (j===nz || i===nx) continue;
      const a=j*(nx+1)+i, b=a+nx+1;
      indices.push(a,b,a+1,a+1,b,b+1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  mesh(ground,geo,mat('#ffffff',{vertexColors:true})).castShadow=false;
  hillGroves(THREE,ground,mat,rng(5044),height);

  const fill = mat('#8b8062',{side:THREE.DoubleSide});
  const edge = [], edgeIx = [];
  for (let i=0;i<=200;i++) {
    const z = -41+i*.446;
    edge.push(coast(z)-.035, height(coast(z),z),z,coast(z)+.35,-2.35,z);
    if (i<200) edgeIx.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);
  }
  const edgeGeo = new THREE.BufferGeometry();
  edgeGeo.setAttribute('position',new THREE.Float32BufferAttribute(edge,3));
  edgeGeo.setIndex(edgeIx);
  edgeGeo.computeVertexNormals();
  mesh(ground,edgeGeo,fill).castShadow=false;

  const mortar = mat('#9a8a74',{side:THREE.DoubleSide});
  const paving = ['#b6a58c','#bda992','#9f9481','#c6b296','#aaa395','#b4a18b','#b09a80','#aca08a','#c6b69f','#b39d83','#958f7a'].map(c=>mat(c));
  const mosses = ['#8d9360','#7f8a53','#a19c66'].map(c=>mat(c));
  paving.forEach(material=>material.onBeforeCompile=fleckStone);
  const unitStone = bevelBox(1,1,1,.10);
  const choose = array => array[Math.floor(random()*array.length)];
  function stoneShape(x,z,w,d,pad,y) {
    const corners = [[-.5,-.32],[-.3,-.5],[.33,-.5],[.5,-.30],[.5,.28],[.31,.5],[-.3,.5],[-.5,.31]];
    const outline = new THREE.Shape();
    corners.forEach(([cx,cz],i)=>{
      const px = cx*w + (random()-.5)*Math.min(w*.12,.06);
      const pz = cz*d + (random()-.5)*Math.min(d*.13,.04);
      if (i===0) outline.moveTo(px,pz);
      else outline.lineTo(px,pz);
    });
    outline.closePath();
    const p = new THREE.ExtrudeGeometry(outline,{depth:.022,steps:1,bevelEnabled:true,bevelThickness:.009,bevelSize:.009,bevelSegments:1});
    p.rotateX(-Math.PI/2);
    masonry.add(p,choose(paving),[x,y,z],[0,pad,0]);
    p.dispose();
  }
  function paved(x,z) {
    const bend = -5.9 - .105*(z-3) - .65*Math.sin(z*.18);
    const street = Math.abs(x-bend) < (z>8 ? 2.75 : 2.15) && z>-26 && z<30;
    const square = ((x+8.4)/6.3)**2 + ((z-7.5)/4.45)**2<1;
    const plaza = ((x+.50)/6.7)**2 + ((z-12.4)/6.8)**2<1;
    const foreground = Math.abs(x-.28*Math.sin(z*.2)-.40)<2.90 && z>14 && z<48;
    const porch = ((x-2.55)/4.5)**2 + ((z-1.9)/3.0)**2<1;
    const borderGarden = ((x+4.2)/1.2)**2 + ((z-11.8)/1.25)**2<1 ||
      ((x-4.15)/1.20)**2 + ((z-12.15)/1.2)**2<1;
    const promenade = x>4.7 && x<coast(z)-.15 && z>-10 && z<17;
    const junction = Math.abs(z-4.4-.13*x)<1.45 && x>-8.1 && x<7.9;
    const landing = Math.abs(x-6.2)<1.8 && z>10 && z<17;
    return !borderGarden && (street || square || plaza || foreground || porch || promenade || junction || landing);
  }
  const mortarVertices = [], mortarIndices=[];
  for (let row=0;row<180;row++) {
    const z = -25.5+row*.409;
    let x = -16.5+random()*.37;
    while (x<11) {
      const w = .35+random()*.61;
      const xx=x+w*.5;
      if (paved(xx,z) && xx < coast(z)-w*.51) {
        const y = height(xx,z)+.033;
        const index = mortarVertices.length/3;
        mortarVertices.push(x,y-0.004,z-.208,x+w+.012,y-0.004,z-.208,x+w+.012,y-0.004,z+.208,x,y-0.004,z+.208);
        mortarIndices.push(index,index+2,index+1,index,index+3,index+2);
        stoneShape(xx,z,w-.043,.380,(random()-.5)*.095,y+random()*.012);
        if (random()<.115) masonry.add(unitStone,choose(mosses),[x+.02,y+.012,z-.12],[0,random()*.7,0],[.045+random()*.045,.019,.11+random()*.1]);
      }
      x+=w;
    }
  }
  const road = new THREE.BufferGeometry();
  road.setAttribute('position',new THREE.Float32BufferAttribute(mortarVertices,3));
  road.setIndex(mortarIndices);
  road.computeVertexNormals();
  mesh(ground,road,mortar).castShadow=false;
  masonry.flush().forEach(stone=>stone.castShadow=false);

  const ashlar = ['#817b69','#9c8e72','#a29478','#9b927f','#b0a082','#847c67','#7c806a'].map(c=>mat(c));
  const cap = mat('#c4b398');
  [...ashlar,cap].forEach(material=>material.onBeforeCompile=fleckStone);
  const sideWood = mat('#665442');
  const topWood = ['#a0835c','#ad8d66','#967b55','#9d7e55','#a39070'].map(c=>mat(c));
  const iron = mat('#4b5349',{metalness:.35});
  function block(material,x,y,z,w,h,d,angle=0) {
    bankDetails.add(unitStone,material,[x,y,z],[0,angle,0],[w,h,d]);
  }
  for(let row=0;row<5;row++) {
    let z = -33 + row*.29;
    while (z<31) {
      const length = .6+random()*.68;
      const mid = z+length*.5;
      const x = coast(mid) + .06 + row*.076;
      const angle = Math.atan2(coast(mid+.3)-coast(mid-.3),.6);
      block(choose(ashlar),x,-.21-row*.407,mid,.57+random()*.12,.425,length-.054,angle);
      z+=length;
    }
  }
  const balusterProfile = [[0,0],[.12,0],[.12,.05],[.08,.07],[.065,.12],[.10,.23],[.089,.31],[.052,.41],[.074,.47],[.11,.49],[.11,.53],[0,.53]];
  const baluster = new THREE.LatheGeometry(balusterProfile.map(p=>new THREE.Vector2(...p)),12);
  for(let z=3.48;z<11.42;z+=.68) {
    if(z>6.2 && z<9.3) {
      block(choose(ashlar),10.67,.16,z,.49,.35,.66);
      block(choose(ashlar),10.68,.48,z+.16,.51,.31,.65);
    } else {
      block(choose(ashlar),10.68,.055,z,.48,.14,.67);
      for(const dz of [-.15,.15]) bankDetails.add(baluster,cap,[10.68,.08,z+dz]);
    }
    block(cap,10.68,.686,z,.64,.188,.65);
  }
  for(const z of [3.48,11.5]) {
    block(cap,10.58,.42,z,.79,.84,.76);
    block(cap,10.58,.89,z,.92,.15,.90);
  }
  for(let z=-7.7;z<1.7;z+=.70) {
    const x = coast(z)-.19;
    block(choose(ashlar),x,.15,z,.5,.35,.68);
    block(cap,x,.36,z,.57,.10,.68);
  }

  for(let i=0;i<7;i++) {
    const t=i/6;
    const x=7.35+t*2.25;
    const y=-.05-t*1.14;
    block(cap,x,y-.12,15.45,.47,.24,1.60);
    for(let j=0;j<3;j++) block(choose(ashlar),x,y-.23,14.98+j*.48,.45,.16,.45);
  }
  for(let i=0;i<21;i++) {
    const x=9.45+i*.23;
    block(choose(topWood),x,-1.18,15.45,.214,.10,1.58);
    if(i%7===0) for (const z of [14.71,16.18]) block(sideWood,x,-1.6,z,.22,1.7,.21);
  }
  for(const z of [14.87,16.03]) block(sideWood,11.8,-1.27,z,4.87,.21,.13);
  for(let i=0;i<7;i++) block(choose(topWood),14.10,-1.18,14.17+i*.239,1.03,.09,.22);
  for(const z of [14.03,15.81]) block(sideWood,14.53,-1.57,z,.20,1.6,.20);
  for(const y of [.41,.88]) {
    for(let j=0;j<3;j++) block(choose(topWood),7.18+j*.14,y,5.0,.135,.10,1.70);
  }
  for(const z of [4.29,5.71]) {
    block(iron,7.23,.20,z,.065,.43,.070);
    block(iron,7.52,.49,z,.077,.99,.065);
    block(sideWood,7.49,.71,z,.09,.25,.10);
  }
  bankDetails.flush();
}
