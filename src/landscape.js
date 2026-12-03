import {
  BoxGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry,
  Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh,
  Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, Object3D, PlaneGeometry,
  Points, ShaderMaterial, Shape, SphereGeometry, Vector3
} from 'three';

const waterLevel = -1.5;
const crest = { x: 64, z: -76 };
const cascade = { x: 33.5, z: -46.3 };
const tau = Math.PI * 2;
const clamp = (x) => Math.max(0, Math.min(1, x));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (x) => x * x * (3 - 2 * x);
const fract = (x) => x - Math.floor(x);
const hash = (x, z) => fract(Math.sin(x * 127.1 + z * 311.7) * 43758.5453);

function noise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const u = ease(fract(x));
  const v = ease(fract(z));
  return mix(mix(hash(ix, iz), hash(ix + 1, iz), u),
    mix(hash(ix, iz + 1), hash(ix + 1, iz + 1), u), v);
}

function sky(scene, animate, sun, clouds) {
  const material = new ShaderMaterial({
    side: DoubleSide,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      time: { value: 0 },
      zenith: { value: new Color('#386fa4') },
      middle: { value: new Color('#719ec8') },
      horizon: { value: new Color('#e6ded2') },
      clouds: { value:clouds },
      sun: { value: (sun || new Vector3(-24, 35, 23)).clone().normalize() }
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z = gl_Position.w;
      }
    `,
    fragmentShader: `
      uniform vec3 zenith, middle, horizon, sun;
      uniform sampler2D clouds;
      uniform float time;
      varying vec3 direction;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      vec3 cloudBank(vec3 sky,vec2 p,vec2 centre,vec2 extent,vec2 cell){
        vec2 uv=(p-centre)/extent+.5;
        if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return sky;
        vec4 cloud=texture2D(clouds,(cell+uv)*.5);
        return mix(sky,cloud.rgb,cloud.a*.96);
      }
      void main() {
        vec3 d = normalize(direction);
        float y = d.y;
        vec3 color = mix(horizon, middle, smoothstep(-0.035, 0.21, y));
        color = mix(color, zenith, smoothstep(0.15, 0.65, y));
        color += vec3(.05, .021, .002) * pow(max(0., dot(d, sun)), 3.) *
          (1. - smoothstep(0.12, 0.66, y));
        vec2 p = vec2(atan(d.x, -d.z), y);
        float drift = time * .00035;
        p.x-=drift;
        color=cloudBank(color,p,vec2(-.73,.17),vec2(.46,.18),vec2(1,0));
        color=cloudBank(color,p,vec2(-.24,.222),vec2(.37,.19),vec2(0,1));
        color=cloudBank(color,p,vec2(.057,.259),vec2(.23,.19),vec2(1,1));
        color=cloudBank(color,p,vec2(.456,.274),vec2(.47,.255),vec2(0,0));
        color=cloudBank(color,p,vec2(.91,.245),vec2(.51,.244),vec2(1,0));
        color=cloudBank(color,p,vec2(2.37,.146),vec2(.71,.16),vec2(0,1));
        color=cloudBank(color,p,vec2(-2.20,.174),vec2(.68,.22),vec2(1,1));
        color += (hash(gl_FragCoord.xy) - .5) * .00135;
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `
  });
  const dome = new Mesh(new SphereGeometry(232, 40, 24), material);
  dome.name = 'Afternoon sky';
  dome.renderOrder = 1000;
  dome.frustumCulled = false;
  scene.add(dome);
  animate((time) => { material.uniforms.time.value = time; });
}

function mountain(scene, options) {
  const { x, z, rx, rz, peak, colors, seed, resolution = 62, fog = true, plateau, baseHeight = -5 } = options;
  const base = new Color(colors[0]);
  const grass = new Color(colors[1]);
  const stone = new Color(colors[2]);
  const soil = new Color(colors[3]);
  const width = rx * 2.40;
  const depth = rz * 2.40;

  function height(worldX, worldZ) {
    const u = (worldX - x) / rx;
    const v = (worldZ - z) / rz;
    const angle = Math.atan2(v, u);
    const warp = noise(u * 2.5 + seed, v * 2.5 - seed) - .5;
    const edge = 1 + Math.sin(angle * 3 + seed) * .103 +
      Math.sin(angle * 4 + seed * 2) * .081 + Math.sin(angle * 7 + seed * .9) * .039;
    const radius = Math.hypot(u * (1 + .11 * v), v * (1 + .12 * u)) / edge + warp * .12;
    const envelope = Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, radius), 1.52)), 1.22);
    const folds = noise(u * 4.8 + seed, v * 3.9 + seed) * .25 +
      (1 - Math.abs(noise(u * 9.8 - seed, v * 6.3 + seed) * 2 - 1)) * .15;
    const secondary = Math.exp(-Math.pow((u + .44) * 3.2, 2) - Math.pow((v - .09) * 1.6, 2));
    const result = baseHeight + peak * envelope * (.76 + folds + .18 * secondary) + warp * 6 * envelope;
    if (!plateau) return result;
    const center = Math.hypot((worldX - plateau.x) / plateau.rx, (worldZ - plateau.z) / plateau.rz);
    return mix(result, plateau.y, 1 - ease(clamp((center - .78) * 2.65)));
  }

  const geometry = new PlaneGeometry(width, depth, resolution, resolution);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(x, 0, z);
  const positions = geometry.getAttribute('position');
  const data = [];
  const color = new Color();
  const light = new Vector3(-.56, .78, .31).normalize();
  const normal = new Vector3();

  for (let i = 0; i < positions.count; i++) {
    const px = positions.getX(i);
    const pz = positions.getZ(i);
    const py = height(px, pz);
    const dx = (height(px + .46, pz) - height(px - .46, pz)) / .92;
    const dz = (height(px, pz + .46) - height(px, pz - .46)) / .92;
    const slope = Math.hypot(dx, dz);
    normal.set(-dx, 1, -dz).normalize();
    const shade = clamp(normal.dot(light));
    const broad = noise(px * .105 + seed, pz * .094 - seed);
    const small = noise(px * .53 + seed, pz * .39);
    const ridge = noise(px * .23 + pz * .09, pz * .07 + seed);
    color.copy(base).lerp(grass, clamp(.55 * broad + .57 * shade));
    color.lerp(stone, clamp((slope - .65) * 1.31 + (ridge - .65) * 1.48) * (.58 + shade * .36));
    color.lerp(soil, clamp((2.4 - py) / 7.4) * .88);
    const pockets = ease(clamp((noise(px*.19+seed,pz*.18)-.26)*2.35));
    color.multiplyScalar((.62+shade*.38+.18*small)*(1-(fog?.32:.09)*pockets));
    if(fog) color.lerp(base,.20*ridge);
    positions.setY(i, py);
    data.push(color.r, color.g, color.b);
  }

  geometry.setAttribute('color', new Float32BufferAttribute(data, 3));
  geometry.computeBoundingSphere();
  const Surface=plateau?MeshLambertMaterial:MeshBasicMaterial;
  if(plateau)geometry.computeVertexNormals();
  const hillPaint=new Surface({vertexColors:true,fog});
  hillPaint.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 hillside;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nhillside=position;');
    shader.fragmentShader=`
      varying vec3 hillside;
      float pigmentHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float pigment(vec2 p){
        vec2 a=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(pigmentHash(a),pigmentHash(a+vec2(1,0)),f.x),
                   mix(pigmentHash(a+vec2(0,1)),pigmentHash(a+1.),f.x),f.y);
      }
      float lane(vec2 p,vec2 a,vec2 b){
        vec2 segment=b-a;
        return length(p-a-segment*clamp(dot(p-a,segment)/dot(segment,segment),0.,1.));
      }
    `+shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 slope=hillside.xz+vec2(.3,.72)*hillside.y;
      float moss=pigment(slope*.34)*.51+pigment(slope*1.18)*.31+pigment(slope*3.9)*.18;
      float pencil=pigment(vec2(slope.x*1.47+hillside.y*.76,slope.y*.27));
      diffuseColor.rgb*=.76+.27*moss+.12*pencil;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.65,.79,.76),smoothstep(.48,.66,moss)*.65);
      ${plateau?`vec2 p=hillside.xz;
        float dist=min(lane(p,vec2(64.8,-66),vec2(64.4,-63.4)),lane(p,vec2(64.4,-63.4),vec2(61.0,-61.85)));
        dist=min(dist,lane(p,vec2(61.0,-61.85),vec2(54.8,-63.97)));
        dist=min(dist,lane(p,vec2(54.8,-63.97),vec2(50.1,-62.53)));
        dist=min(dist,lane(p,vec2(50.1,-62.53),vec2(46.4,-60.90)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.282,.18)*(.78+.29*moss),
          1.-smoothstep(.49,.93,dist+(moss-.5)*.47));`:''}
    `);
  };
  const mesh=new Mesh(geometry,hillPaint);
  mesh.name = 'Painted mountain ridgeline';
  mesh.receiveShadow=Boolean(plateau);
  scene.add(mesh);
  return { height, x, z, rx, rz, seed, width, depth, material:hillPaint };
}

function instances(group, geometry, material, points, name) {
  if (!points.length) return;
  const mesh = new InstancedMesh(geometry, material, points.length);
  const dummy = new Object3D();
  const color = new Color();
  for (let i = 0; i < points.length; i++) {
    const [x, y, z, sx, sy, sz, ry, tint, rz = 0] = points[i];
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, ry, rz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (tint) mesh.setColorAt(i, color.set(tint));
  }
  mesh.name = name;
  mesh.computeBoundingSphere();
  group.add(mesh);
}

function forestry(layout, ranges, rng) {
  for (const [hill, count, minX, maxX, minZ, maxZ] of ranges) {
    const shade=document.createElement('canvas');
    shade.width=shade.height=512;
    const paint=shade.getContext('2d');
    paint.fillStyle='white';
    paint.fillRect(0,0,512,512);
    for (let i = 0; i < count; i++) {
      const x = mix(minX, maxX, rng());
      const z = mix(minZ, maxZ, rng());
      const y = hill.height(x, z);
      const patch = noise(x * .19 + hill.seed, z * .18);
      const undergrowth = noise(x * .46 + hill.seed, z * .49) * .35 + patch * .65;
      const court=Math.hypot((x-crest.x)/13.1,(z-crest.z-2.1)/12.7);
      if (y < -1.48 || court<1) continue;
      if (Math.hypot(x - cascade.x, z - cascade.z + 3) < 5 || Math.abs(hill.height(x + .8, z) - y) > 1.24) continue;
      const spin = rng() * tau;
      if (y < .46 || patch < .29 || undergrowth < .30) continue;
      const species=rng()<.38?3:Math.floor(rng()*3);
      const h=.88+rng()*2.05;
      const full=court<1.66 && species!==3 && i%4===0;
      layout.push(['TreeKit'+species+(full?'':'L'),x,y-.10,z,h*(.86+rng()*.22),h,h,spin]);
      // Lay the diffuse canopy shadow on the actual sloping surface.
      paint.save();
      paint.translate(512*(.5+(x+.46*h-hill.x)/hill.width),512*(.5+(z-.53*h-hill.z)/hill.depth));
      paint.rotate(-.88);
      paint.scale(512*h*1.31/hill.width,512*h*.62/hill.depth);
      const penumbra=paint.createRadialGradient(0,0,.10,0,0,1);
      penumbra.addColorStop(0,'rgba(28,40,37,.63)');
      penumbra.addColorStop(.53,'rgba(53,63,51,.42)');
      penumbra.addColorStop(1,'rgba(76,83,67,0)');
      paint.fillStyle=penumbra;
      paint.fillRect(-1,-1,2,2);
      paint.restore();
    }
    hill.material.map=new CanvasTexture(shade);
    hill.material.needsUpdate=true;
  }
}

function viaduct(scene, rng) {
  const bridge = new Group();
  bridge.name = 'Stone railway viaduct';
  bridge.position.set(26.2, 0, -61.7);
  bridge.scale.y=1.62;
  bridge.rotation.y = .217;
  scene.add(bridge);
  const span = 7.0;
  const cells = 10;
  const opening = 2.72;
  const spring = 5.01;
  const bottom = -2.9;
  const top = 9.49;
  const thick = 2.85;
  const shell = new Shape();
  shell.moveTo(-span / 2, bottom);
  shell.lineTo(-opening, bottom);
  shell.lineTo(-opening, spring);
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI - Math.PI * i / 24;
    shell.lineTo(Math.cos(a) * opening, spring + Math.sin(a) * opening);
  }
  shell.lineTo(opening, bottom);
  shell.lineTo(span / 2, bottom);
  shell.lineTo(span / 2, top);
  shell.lineTo(-span / 2, top);
  shell.closePath();
  const shellGeo = new ExtrudeGeometry(shell, {
    depth: thick, bevelEnabled: true, bevelThickness: .042, bevelSize: .045, bevelSegments: 1
  });
  shellGeo.translate(0, 0, -thick / 2);
  const material = new MeshStandardMaterial({ roughness: .95 });
  const masonry = ['#9d9a89', '#ab9e8a', '#9f9a86', '#aaab9b', '#aca38d', '#b8ac96', '#948e80'];
  const arches = [];
  const stones = [];
  const piers = [];
  const curved = [];
  const detail = [];
  const track = [];
  const rangedColor = () => masonry[Math.floor(rng() * masonry.length)];

  for (let i = 0; i < cells; i++) {
    const x = (i - (cells - 1) / 2) * span;
    arches.push([x, 0, 0, 1, 1, 1, 0, '#978c7b']);
    for (const side of [-1, 1]) {
      const z = (thick * .5 + .042) * side;
      for (let course = 0; course < 19; course++) {
        const y = .12 + course * .49;
        for (let cell = 0; cell < 11; cell++) {
          const u = (cell - 5) * .647 + (course % 2 ? .30 : 0);
          if (u + .29 > span / 2) continue;
          const rim = Math.hypot(u, y - spring);
          if (y <= spring && Math.abs(u) < opening + .28) continue;
          if (y > spring && rim < opening + .35) continue;
          stones.push([x + u, y, z, .602 + rng() * .036, .438 + rng() * .025,
            .086 + rng() * .034, 0, rangedColor()]);
        }
      }
      for (let a = 0; a < 16; a++) {
        const theta = Math.PI * (a + .5) / 16;
        curved.push([x + (opening + .16) * Math.cos(theta), spring + (opening + .16) * Math.sin(theta),
          z + side * .06, .50, .32 + (a === 7 || a === 8 ? .15 : 0), .16,
          0, rangedColor(), theta - Math.PI / 2]);
      }
      for (let sideSign = -1; sideSign <= 1; sideSign += 2) {
        for (let a = 0; a < 12; a++) {
          curved.push([x + sideSign * (opening + .16), spring - .28 - a * .48,
            z + side * .065, .32, .445, .16, 0, rangedColor()]);
        }
      }
      detail.push([x, top - .01, z, span, .26, .38, 0, '#c3b6a0']);
      detail.push([x, top + .40, z, span, .56, .27, 0, '#b5a993']);
      detail.push([x, top + .71, z, span, .15, .42, 0, '#cbbca3']);
    }
    for (let a = 0; a < 15; a++) {
      track.push([x - 3.27 + a * .47, top + .19, 0, .183, .14, 1.48, 0, '#786a58']);
    }
  }
  for (let i = 0; i <= cells; i++) {
    const x = (i - cells / 2) * span;
    piers.push([x, .34, 0, 1.98, 1.9, thick + .65, 0, '#969482']);
    piers.push([x, 1.46, 0, 1.78, .34, thick + .46, 0, '#b0a591']);
    for (const sign of [-1, 1]) {
      detail.push([x, 4.18, sign * (thick / 2 + .105), 1.66, .20, .39, 0, '#b2a491']);
      detail.push([x, top + .48, sign * thick / 2, .52, .82, .54, 0, '#b1a38c']);
      detail.push([x, top + .96, sign * thick / 2, .67, .17, .64, 0, '#c3b49a']);
    }
  }
  for (const z of [-.47, .47]) track.push([0, top + .34, z, cells * span, .105, .079, 0, '#534d48']);
  const cube = new BoxGeometry(1, 1, 1);
  instances(bridge, shellGeo, material, arches, 'Thick masonry arches');
  instances(bridge, cube, material, stones, 'Stone viaduct bond');
  instances(bridge, cube, material, curved, 'Arch voussoirs');
  instances(bridge, cube, material, detail, 'Stone cornices and parapets');
  instances(bridge, cube, material, piers, 'Viaduct foundations');
  instances(bridge, cube, material, track, 'Railway tracks');
}

function riversideHamlet(scene, rng, layout) {
  const land = mountain(scene, {
    x: 51.2, z: -63.4, rx: 19.8, rz: 12.7, peak: 5.6, seed: 9.3,
    resolution: 38, baseHeight: -3.35,
    colors: ['#718064', '#919d6e', '#9e9b83', '#8f936e']
  });
  const houses=[[40.7,-61.9,2.7,2.4,3.2],[43.3,-61.5,2.2,2.7,2.8],[48.6,-59.3,2.58,2.4,2.7],[51.3,-60.5,2.4,3.1,3.5],[54,-61,2.2,2.5,3.3],[56,-63,2.4,2.24,4],[47.3,-65,3.0,3.5,3.7],[51,-67,3.2,2.83,3.5],[55,-68,2.4,2.9,3.3]];
  houses.forEach(([x,z,w,h,d],i)=>layout.push(['HamletKit'+(i%4===0?1:0),x,land.height(x,z),z,w,h,d,rng()*.4-.2]));
  for(const name of ['ClockKit','ClockFace0','ClockFace1'])layout.push([name,45.8,land.height(45.8,-56.85),-56.85,1,1,1,0]);
}

function cliffAndFalls(scene, animate, rng, falls) {
  const place = cascade;
  const rocks = [];
  const green = [];
  const stoneColors = ['#767a68', '#878577', '#5d6e5d', '#82806d', '#8f8a77', '#69766b'];
  const greens = ['#576e45', '#637847', '#6c8353', '#819253', '#607248'];
  const basalt = new Color('#586554');
  const limestone = new Color('#929482');
  const moss = new Color('#657e4f');
  const shadow = new Color('#526260');
  const color = new Color();
  const cliffWidth = 30;

  function top(x) {
    const u = (x - place.x) / (cliffWidth / 2);
    const t = Math.max(0, 1 - Math.pow(Math.abs(u), 4.4));
    const folds = .72 * noise(x * 1.2, 11.6) + 1.34 * noise(x * .36, 79.8);
    return 1 + (11.28 + folds) * t;
  }

  function rockFront(x, v) {
    const u = (x - place.x) / (cliffWidth / 2);
    const dry = clamp((Math.abs(x - place.x) - 1.58) * .62);
    const bedding = noise(x * .58 + v * .35, v * 6.6 + 5.7);
    const gouge = noise(x * 1.19 - v * .61, v * 2.81 + 13.7);
    const seam = noise(x * 2.19 + v * .87, v * 9.9 + 6.7);
    const strata = .21 * Math.sin(v * 29 + x * .76) + .12 * Math.sin(v * 60 - x * .31);
    const shoulders = 1.6 * (bedding - .5) + 1.02 * (gouge - .5) + .48 * (seam - .52) + strata;
    return place.z + .4 - u * u * 7.9 - 4.96 * Math.pow(v, 1.36) + shoulders * dry;
  }

  const material = new MeshStandardMaterial({ roughness: .96 });
  const rockMat = new MeshStandardMaterial({ vertexColors: true, roughness: .99, side: DoubleSide });

  function escarpment(crown) {
    const geo = new PlaneGeometry(1, 1, 126, crown ? 22 : 40);
    const uv = geo.getAttribute('uv');
    const positions = geo.getAttribute('position');
    const colors = [];
    for (let i = 0; i < positions.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      const x = place.x + (u - .5) * cliffWidth;
      const fine = noise(x * 2.5 - v * .82, v * 16 + 7);
      const strata = noise(x * .95 + v * .7, v * 6.05 - 9);
      const weather = noise(x * .31, v * 6.6 + x * .13);
      let y = mix(-2.9, top(x), v);
      let z = rockFront(x, v);
      if (crown) {
        z = mix(rockFront(x, 1), -68.5 + 2.1 * Math.cos(u * 8), v);
        y = mix(top(x), -2.4, v) + Math.sin(v * Math.PI) * (4.4 + weather * 4.8);
      }
      color.copy(basalt).lerp(limestone, clamp(.37 + strata * .44 + fine * .17));
      const patch = crown ? clamp(.58 + weather * .56) :
        clamp((weather - .59) * 1.6 + ease(clamp((v - .70) * 3.55)) * .64);
      color.lerp(moss, patch * .83);
      color.lerp(shadow, clamp((.31 - fine) * 1.42 + (.27 - strata) * .74));
      color.multiplyScalar(.83 + fine * .25 + .078 * Math.sin(x * 2.1 + v * 13));
      if (y < -.32) color.multiplyScalar(mix(.70, 1, clamp((y + 2.9) / 2.6)));
      positions.setXYZ(i, x, y, z);
      colors.push(color.r, color.g, color.b);
    }
    geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const stone = new Mesh(geo, rockMat);
    stone.name = crown ? 'Grassy cap of the waterfall ridge' : 'Stratified waterfall escarpment';
    scene.add(stone);
  }
  escarpment(false);
  escarpment(true);

  for (let i = 0; i < 152; i++) {
    const x = place.x + (rng() - .5) * cliffWidth;
    const v = .23 + rng() * .77;
    if (Math.abs(x - place.x) < 3.15 || noise(x * .43, v * 19) > .57) continue;
    const size = .2 + rng() * .86;
    const y = mix(-2.9, top(x), v);
    const z = rockFront(x, v);
    if (rng() < .47) {
      rocks.push([x, y, z - size * .05, size * (1.1 + rng() * .39), size * .4,
        size * .58, rng() * tau, stoneColors[Math.floor(rng() * stoneColors.length)], rng() * .23]);
    }
    green.push([x, y + size * .17, z - size*.33, size * .88, size * .21, size * .56, rng() * tau,
      greens[Math.floor(rng() * greens.length)], (.5 - rng()) * .72]);
  }
  for (let i = 0; i < 66; i++) {
    const x = place.x + (rng() - .5) * cliffWidth;
    const z = rockFront(x, 0) + (rng() - .37) * 3.05;
    if (Math.abs(x - place.x) < 2.36) continue;
    const s = .20 + rng() * .99;
    rocks.push([x, -1.65 + rng() * .39, z, s * 1.34, s * .68, s * 1.5, rng() * tau,
      stoneColors[Math.floor(rng() * stoneColors.length)], rng() * .4]);
  }
  const lumps = new IcosahedronGeometry(1, 1);
  instances(scene, lumps, material, rocks, 'Weathered waterfall escarpment');
  instances(scene, lumps, material, green, 'Moss and grass ledges');

  const fallMaterial = new ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      pale: { value: new Color('#e7f4e5') },
      blue: { value: new Color('#8fbcb9') },
      opacity: { value: .85 }
    },
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    fog: true,
    vertexShader: `
      #include <fog_pars_vertex>
      uniform float time;
      varying vec2 flow;
      void main() {
        flow = uv;
        vec3 p = position;
        p.z += sin(p.y * .93 + uv.x * 9. + time * 1.9) * .033;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 flow;
      uniform vec3 pale, blue;
      uniform float time, opacity;

      float seed(vec2 p) {
        vec3 h=fract(vec3(p.xyx)*.1031);
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      float eddy(vec2 p) {
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(seed(i),seed(i+vec2(1,0)),f.x),
                   mix(seed(i+vec2(0,1)),seed(i+1.),f.x),f.y);
      }
      void main() {
        float travelled=flow.y+time*.34;
        float bend=eddy(vec2(flow.x*3.,flow.y*3.8+time*.22))-.5;
        float u=flow.x+.12*bend+.021*sin(flow.y*13.+time*.55);
        float sheets=eddy(vec2(u*8.3,travelled*2.2));
        float lace=eddy(vec2(u*29.+sheets*1.8,travelled*4.9));
        float bubbles=eddy(vec2(u*63.+lace,travelled*14.));
        float tone=smoothstep(.22,.79,.57*sheets+.31*lace+.12*bubbles);
        tone=mix(tone,.74+.26*bubbles,.32*pow(1.-flow.y,3.));
        vec3 color=mix(blue,pale,.16+.84*tone);
        float edge = min(flow.x, 1. - flow.x);
        float alpha = opacity * smoothstep(0., .14 + (1.-lace) * .035, edge);
        alpha *= .38 + .62 * tone;
        alpha *= smoothstep(0., .08, flow.y);
        gl_FragColor = vec4(color, alpha);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `
  });
  // ShaderMaterial needs the same uniforms as built-in materials to receive scene fog.
  fallMaterial.uniforms.fogColor = { value: new Color() };
  fallMaterial.uniforms.fogNear = { value: 1 };
  fallMaterial.uniforms.fogFar = { value: 190 };
  fallMaterial.uniforms.fogDensity = { value: .008 };

  for (const {geometry,opacity} of falls) {
    const material = fallMaterial.clone();
    material.uniforms.time = fallMaterial.uniforms.time;
    material.uniforms.opacity.value = opacity;
    const stream = new Mesh(geometry, material);
    stream.name = 'Flowing waterfall ribbon';
    scene.add(stream);
  }

  const motes = [];
  for (let i = 0; i < 32; i++) {
    motes.push({ start: rng(), x: (rng() - .5) * 3.3, z: rng() * 1.4,
      dx: (rng() - .5) * 3.9, dz: rng() * 3.2, speed: .22 + rng() * .41, size: .84 + rng() * 2.8 });
  }
  const splashGeo = new PlaneGeometry();
  splashGeo.deleteAttribute('normal');
  splashGeo.deleteAttribute('uv');
  splashGeo.setIndex(null);
  splashGeo.setAttribute('position', new Float32BufferAttribute(new Float32Array(motes.length * 3), 3));
  splashGeo.setAttribute('pointInfo', new Float32BufferAttribute(new Float32Array(motes.length * 2), 2));
  const splash = new Points(splashGeo, new ShaderMaterial({
    uniforms: { tint: { value: new Color('#e2efdf') } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec2 pointInfo;
      varying float opacity;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = pointInfo.x * 265. / max(2., -mv.z);
        opacity = pointInfo.y;
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      varying float opacity;
      void main() {
        float r = length(gl_PointCoord - .5) * 2.;
        gl_FragColor = vec4(tint, opacity * pow(max(0., 1. - r * r), 2.4));
        #include <colorspace_fragment>
      }
    `
  }));
  splash.name = 'Waterfall pool spray';
  splash.frustumCulled = false;
  scene.add(splash);

  animate((time) => {
    fallMaterial.uniforms.time.value = time;
    const positions = splashGeo.getAttribute('position');
    const info = splashGeo.getAttribute('pointInfo');
    for (let i = 0; i < motes.length; i++) {
      const point = motes[i];
      const age = fract(point.start + time * point.speed);
      positions.setXYZ(i, place.x + point.x + point.dx * age,
        waterLevel + .10 + Math.sin(age * Math.PI * .81) * (1.02 + .26 * point.size),
        place.z + .56 + point.z + point.dz * age);
      info.setXY(i, point.size * (.44 + age), Math.sin(age * Math.PI) * (.38 - age * .12));
    }
    positions.needsUpdate = true;
    info.needsUpdate = true;
  });
}

export function buildLandscape({ scene, animate, rng, sun, layout }, falls, clouds) {
  sky(scene, animate, sun, clouds);
  const far = [
    [-123, -147, 67, 32, 32, 4.9], [-71, -156, 59, 38, 37, 2.3],
    [-16, -164, 62, 37, 39, 9.5], [36, -158, 62, 32, 41, 8.6],
    [95, -148, 67, 37, 36, 2.7], [147, -120, 64, 41, 45, 4.6],
    [-125, -55, 49, 38, 29, 11.9], [112, 18, 43, 43, 29, 12.6],
    [-94, 72, 55, 37, 23, 5.3], [64, 111, 64, 43, 30, 13.8],
    [-13, 137, 70, 54, 31, 14.4], [-70, 115, 62, 50, 28, 13.4]
  ];
  for (const [x, z, rx, rz, peak, seed] of far) {
    mountain(scene, {
      x, z, rx, rz, peak:peak*.84, seed, resolution: 45, fog: false, baseHeight: -2.2,
      colors: ['#7594aa', '#91acb4', '#a4b8bf', '#a5bbbe']
    });
  }

  const middle = [
    [-83, -88, 57, 33, 24, 8.9], [-47, -97, 53, 36, 28, 12.4],
    [65, -102, 55, 35, 31, 5.8], [81, -79, 43, 35, 24, 7.6],
    [108, -53, 49, 34, 26, 4.6], [-63, -46, 40, 25, 16, 2.3]
  ];
  for (const [x, z, rx, rz, peak, seed] of middle) {
    mountain(scene, {
      x, z, rx, rz, peak:peak*.81, seed, resolution: 56, fog: false, baseHeight: -3.4,
      colors: ['#608583', '#85a08b', '#9aaca1', '#849f90']
    });
  }
  const near = mountain(scene, {
    x: 57.1, z: -78, rx: 37, rz: 35, peak: 31.5, seed: 8.7, resolution: 96,
    plateau: { x:crest.x,z:crest.z+1.80,y:24.58,rx:16.3,rz:15.8 },
    colors: ['#435e46', '#779163', '#898e78', '#75875c']
  });
  const spur = mountain(scene, {
    x: 28.3, z: -56.4, rx: 21.5, rz: 17, peak: 21, seed: 3.6, resolution: 64,
    colors: ['#4b6746', '#809761', '#898e75', '#74875a']
  });
  const abutment=mountain(scene,{
    x:-12.5,z:-56.8,rx:17.8,rz:18.4,peak:24.6,seed:16.4,resolution:58,
    colors:['#476549','#71855d','#8b9479','#677955']
  });
  const bank = mountain(scene, {
    x: 72, z: -67, rx: 23, rz: 40, peak: 23, seed: 7.4, resolution: 72,
    colors: ['#67856b', '#98a77d', '#a5a28d', '#9e9b7d']
  });
  const midbank = mountain(scene, {
    x: 81, z: -32, rx: 17.5, rz: 31, peak: 11.4, seed: 10.7, resolution: 54,
    colors: ['#77957e', '#a0ae88', '#a9a893', '#a6a388']
  });
  const rand = rng(5027);
  forestry(layout, [
    [abutment,370,-28,2,-71,-42],
    [near, 1970, 21, 96, -102, -45],
    [spur, 1080, 7, 48, -71, -40],
    [bank, 870, 53, 94, -94, -36],
    [midbank, 330, 62, 93, -48, -11]
  ], rand);
  viaduct(scene, rand);
  cliffAndFalls(scene, animate, rand, falls);
  riversideHamlet(scene, rand, layout);
}
