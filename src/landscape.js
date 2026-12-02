import {
  BoxGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry,
  Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry,
  Points, ShaderMaterial, Shape, SphereGeometry, Vector3
} from 'three';

const waterLevel = -1.5;
const crest = { x: 19.3, z: -81 };
const cascade = { x: 24.8, z: -46.3 };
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

function sky(scene, animate, sun) {
  const material = new ShaderMaterial({
    side: DoubleSide,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      time: { value: 0 },
      zenith: { value: new Color('#599dc9') },
      middle: { value: new Color('#94c2dc') },
      horizon: { value: new Color('#eddccb') },
      cloud: { value: new Color('#fff2d8') },
      cloudShadow: { value: new Color('#c2cddd') },
      sun: { value: (sun || new Vector3(-24, 35, 23)).clone().normalize() }
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_Position.z = gl_Position.w;
      }
    `,
    fragmentShader: `
      uniform vec3 zenith, middle, horizon, cloud, cloudShadow, sun;
      uniform float time;
      varying vec3 direction;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1.,0.)), u.x),
          mix(hash(i + vec2(0.,1.)), hash(i + vec2(1.,1.)), u.x), u.y);
      }
      float puff(vec2 p) {
        return 0.54 * noise(p) + 0.27 * noise(p * 2.07 + 7.) +
          0.13 * noise(p * 4.03 - 9.3) + 0.06 * noise(p * 8.12 + 2.);
      }
      float lobe(vec2 p, vec2 center, vec2 radius) {
        return (1. - length((p - center) / radius)) * min(radius.x, radius.y);
      }
      vec2 bank(vec2 p, float phase) {
        if (abs(p.x) > 1.46 || p.y > 1.2 || p.y < -.8) return vec2(0.);
        float n = puff(p * vec2(3.1, 2.9) + vec2(14. + phase * 12., 30.));
        vec2 q = p + vec2(n - .5, noise(p * 3. + 2.) - .5) * .12;
        float mass = lobe(q, vec2(-.41,-.17), vec2(.73,.31));
        mass = max(mass, lobe(q, vec2(.39,-.10), vec2(.80,.31)));
        mass = max(mass, lobe(q, vec2(-.51,.14), vec2(.41,.40)));
        mass = max(mass, lobe(q, vec2(-.27 + phase*.31,.31), vec2(.32,.60 + phase*.08)));
        mass = max(mass, lobe(q, vec2(.02,.36 + phase*.16), vec2(.35,.42)));
        mass = max(mass, lobe(q, vec2(.29,.29 - phase*.12), vec2(.37,.42)));
        mass = max(mass, lobe(q, vec2(.62,.18), vec2(.28,.29)));
        mass += (n - .53) * .47;
        float mask = smoothstep(-.065, 0.075, mass);
        float light = smoothstep(-.31, .65, p.y + (n - .42) * 1.49 - p.x * .23)
          * (.83 + .17 * puff(q * 7.1 + 11.));
        return vec2(mask, light);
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
        vec2 a = bank((p - vec2(-.67 + drift,.185)) / vec2(.17,.067), .33);
        vec2 b = bank((p - vec2(-.25 + drift*.71,.251)) / vec2(.085,.059), .66);
        vec2 c = bank((p - vec2(.445 + drift*.51,.203)) / vec2(.111,.078), .38);
        vec2 d0 = bank((p - vec2(.075 + drift*.41,.227)) / vec2(.071,.044), .94);
        vec2 e = bank((p - vec2(2.52 + drift*.34,.162)) / vec2(.22,.064), .87);
        color = mix(color, mix(cloudShadow, cloud, a.y), a.x * .96);
        color = mix(color, mix(cloudShadow, cloud, b.y), b.x * .89);
        color = mix(color, mix(cloudShadow, cloud, c.y), c.x * .90);
        color = mix(color, mix(cloudShadow, cloud, d0.y), d0.x * .72);
        color = mix(color, mix(cloudShadow, cloud, e.y), e.x * .71);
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
    color.multiplyScalar(.69 + shade * .32 + .17 * small);
    positions.setY(i, py);
    data.push(color.r, color.g, color.b);
  }

  geometry.setAttribute('color', new Float32BufferAttribute(data, 3));
  geometry.computeBoundingSphere();
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, fog }));
  mesh.name = 'Painted mountain ridgeline';
  scene.add(mesh);
  return { height, x, z, rx, rz, seed };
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

function forestry(scene, ranges, rng) {
  const landPines = [];
  const landCrowns = [];
  const stems = [];
  const shoreStones = [];
  const colors = ['#3d5940', '#557649', '#638252', '#788750', '#829a56', '#557650', '#88a165'];
  const pineGeo = new ConeGeometry(1, 1, 9, 2);
  const leafGeo = new IcosahedronGeometry(1, 1);
  const leafPositions = leafGeo.getAttribute('position');
  const leafNormals = leafGeo.getAttribute('normal');
  const v = new Vector3();
  for (let i = 0; i < leafPositions.count; i++) {
    const x = leafPositions.getX(i);
    const y = leafPositions.getY(i);
    const z = leafPositions.getZ(i);
    const blot = .72 + noise(x * 4 + y * 2, z * 3 + y * 4) * .36 + noise(x * 5, z * 5) * .21;
    leafPositions.setXYZ(i, x * blot + .10 * y, y * blot, z * blot);
    v.set(x, y + .18, z).normalize();
    leafNormals.setXYZ(i, v.x, v.y, v.z);
  }
  for (const [hill, count, minX, maxX, minZ, maxZ] of ranges) {
    for (let i = 0; i < count; i++) {
      const x = mix(minX, maxX, rng());
      const z = mix(minZ, maxZ, rng());
      const y = hill.height(x, z);
      const patch = noise(x * .19 + hill.seed, z * .18);
      const undergrowth = noise(x * .46 + hill.seed, z * .49) * .35 + patch * .65;
      if (y < -1.48 || Math.hypot((x - crest.x) * .72, z - crest.z) < 7.6) continue;
      if (Math.hypot(x - cascade.x, z - cascade.z + 3) < 5 || Math.abs(hill.height(x + .8, z) - y) > 1.24) continue;
      const spin = rng() * tau;
      const tint = colors[Math.floor(rng() * colors.length)];
      if (y < 1.4 && undergrowth < .58) {
        const s = .20 + rng() * .73;
        shoreStones.push([x, y + .03, z, s * 1.14, s * .39, s * .76, spin,
          rng() > .46 ? '#8a8a70' : '#797862']);
        continue;
      }
      if (undergrowth > .58 && (y < 7 || rng() < .44)) {
        const spread = .46 + rng() * 1.25;
        landCrowns.push([x, y + spread * .19, z, spread, spread * .29, spread * .81, spin, tint, .18]);
        landCrowns.push([x + .30 * spread, y + spread * .27, z - .19 * spread, spread * .65,
          spread * .46, spread * .59, spin + 1.19, '#65834f', -.25]);
        continue;
      }
      if (y < .75 || patch < .28) continue;
      const h = .69 + rng() * 1.73 + patch * .54;
      const lean = (rng() - .5) * .39;
      if (rng() < .43) {
        landPines.push([x, y + h * .42, z, h * .28, h * .75, h * .28, spin, tint, lean]);
        landPines.push([x - h * lean * .42, y + h * .66, z, h * .21, h * .64, h * .21, spin + .5, tint, lean]);
        landPines.push([x - h * lean * .69, y + h * .93, z, h * .15, h * .55, h * .15, spin, tint, lean]);
        continue;
      }
      const lateral = Math.cos(spin) * h * .22;
      const depth = Math.sin(spin) * h * .28;
      landCrowns.push([x, y + h * .78, z, h * .41, h * .46, h * .42, spin, tint, lean]);
      landCrowns.push([x + lateral, y + h * .59, z + depth, h * .38, h * .31, h * .35, spin + .47, tint, -.22]);
      landCrowns.push([x - lateral, y + h * .63, z - depth, h * .34, h * .35, h * .38, spin - .27, tint, .24]);
      stems.push([x, y + h * .31, z, h * .036, h * .71, h * .036, spin, '#74604b', -.042]);
    }
  }
  const mat = new MeshStandardMaterial({ roughness: .97 });
  instances(scene, pineGeo, mat, landPines, 'Instanced ridge conifers');
  instances(scene, leafGeo, mat, landCrowns, 'Instanced ridge broadleaf forest');
  instances(scene, leafGeo, mat, shoreStones, 'Shore shingle over exposed land');
  instances(scene, new CylinderGeometry(1, 1, 1, 6), mat, stems, 'Instanced ridge trunks');
}

function viaduct(scene, rng) {
  const bridge = new Group();
  bridge.name = 'Stone railway viaduct';
  bridge.position.set(26.2, 0, -61.7);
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

function castle(scene, rng) {
  const keep = new Group();
  keep.name = 'Castle of the upper valley';
  keep.position.set(crest.x, 24.7, crest.z);
  keep.scale.setScalar(.91);
  keep.rotation.y = -.17;
  scene.add(keep);
  const cube = new BoxGeometry();
  const round = new CylinderGeometry(1, 1, 1, 16);
  const taper = new CylinderGeometry(.75, 1, 1, 16);
  const cap = new CylinderGeometry(.032, 1, 1, 24);
  const standard = new MeshStandardMaterial({ roughness: .87 });
  const walls = [];
  const rings = [];
  const roofs = [];
  const openings = [];
  const trim = [];
  const details = [];
  const roundWalls = [];
  const wallColors = ['#baab91', '#c9b496', '#cabda1', '#b5a991', '#d0bd9f', '#bcb297', '#ad9b82'];
  const weather = () => wallColors[Math.floor(rng() * wallColors.length)];
  const addBox = (array, x, y, z, w, h, d, tint, rot = 0) =>
    array.push([x, y, z, w, h, d, rot, tint]);

  function facade(x, z, w, d, h, color) {
    addBox(walls, x, h / 2 - .46, z, w, h + .9, d, color);
    for (const sign of [-1, 1]) {
      for (let j = 1; j < Math.floor(w / .94); j++) {
        const u = x - w / 2 + j * .96;
        for (let level = 1; level < Math.floor(h / 1.8); level++) {
          const y = level * 1.77;
          addBox(openings, u, y, z + sign * (d / 2 + .033), .285, .73, .074, '#616469');
          addBox(trim, u, y - .41, z + sign * (d / 2 + .104), .43, .14, .21, '#d9c7a8');
          addBox(trim, u, y + .41, z + sign * (d / 2 + .085), .36, .11, .19, '#d9c7a8');
        }
      }
      for (let j = 0; j < 15; j++) {
        const randomX = x + (rng() - .5) * (w - .50);
        addBox(details, randomX, .12 + rng() * (h - .68), z + sign * (d / 2 + .04),
          .30 + rng() * .37, .19, .091, weather());
      }
    }
  }

  function tower(x, z, radius, h, spire, roof, tint) {
    addBox(roundWalls, x, h / 2 - .64, z, radius, h + 1.28, radius, tint);
    addBox(rings, x, h - .44, z, radius * 1.12, .26, radius * 1.12, '#d4c3a4');
    addBox(rings, x, h - .17, z, radius * 1.18, .20, radius * 1.18, '#c7b79a');
    addBox(rings, x, h + .28, z, radius * 1.095, .7, radius * 1.095, '#d2bfa0');
    for (let j = 0; j < 11; j++) {
      const a = j * tau / 11;
      const line = radius * 1.047;
      addBox(trim, x + Math.sin(a) * line, h + .75, z + Math.cos(a) * line,
        .29, .48, .33, '#d3c1a3', a);
      if (j % 2) continue;
      for (const level of [.32, .56, .79]) {
        addBox(openings, x + Math.sin(a) * radius, h * level, z + Math.cos(a) * radius,
          .19, .62, .107, '#555c62', a);
      }
    }
    if (!spire) return;
    const by = h + .72;
    addBox(roofs, x, by + spire * .5, z, radius * 1.32, spire, radius * 1.32, roof);
    for (let i = 0; i < 7; i++) {
      const t = i / 7;
      const r = radius * 1.32 * (1 - t * .97);
      addBox(rings, x, by + t * spire, z, r + .04, .065, r + .04, '#6a7d82');
    }
    addBox(trim, x, by + spire + .29, z, .087, .72, .087, '#8a7759');
  }

  function ridgeRoof(x, y, z, width, height, depth, tint) {
    const profile = new Shape();
    profile.moveTo(-width / 2, 0);
    profile.lineTo(-width * .25, height * .54);
    profile.quadraticCurveTo(-width * .06, height * .88, 0, height);
    profile.quadraticCurveTo(width * .07, height * .85, width * .27, height * .53);
    profile.lineTo(width / 2, 0);
    profile.closePath();
    const roof = new ExtrudeGeometry(profile, {
      depth, steps: 1, bevelEnabled: true, bevelSegments: 2, bevelThickness: .07, bevelSize: .075
    });
    roof.translate(x, y, z - depth / 2);
    keep.add(new Mesh(roof, new MeshStandardMaterial({ color: tint, roughness: .91 })));
  }

  facade(-2.5, -.8, 5.5, 5.48, 10.05, '#c5b596');
  ridgeRoof(-2.5, 9.55, -.8, 6.04, 4.42, 6.08, '#718388');
  facade(3.1, .12, 5.15, 3.74, 7.35, '#cdbb9d');
  ridgeRoof(3.1, 6.90, .12, 5.64, 2.77, 4.12, '#758487');
  facade(-.7, -4.64, 4.15, 3.75, 7.2, '#bcac91');
  ridgeRoof(-.7, 6.74, -4.64, 4.5, 2.35, 4.2, '#798689');
  facade(-.6, 3.4, 14.3, 1.38, 3.92, '#c9ba9d');
  facade(-7.48, .35, 1.4, 6.2, 3.90, '#b9aa8e');
  facade(6.15, .35, 1.37, 6.2, 3.90, '#c5b598');
  addBox(openings, .75, .78, 4.13, 1.10, 1.87, .12, '#5a5d5d');
  addBox(trim, .75, 1.88, 4.14, 1.35, .17, .16, '#d9c7a8');
  for (let i = 0; i < 18; i++) {
    addBox(trim, -7.28 + i * .78, 3.76, 3.7, .415, .59, .63, '#cec1a7');
  }
  tower(-7.7, 3.62, 1.26, 5.60, 2.11, '#697f87', '#c3b298');
  tower(6.6, 3.32, 1.39, 6.76, 2.74, '#657d83', '#c9b596');
  tower(-5.08, -2.1, 1.47, 12.32, 3.90, '#637881', '#bdaf98');
  tower(-.1, -4.91, 1.21, 8.92, 3.26, '#73878d', '#bdad95');
  tower(4.42, -2.7, 1.35, 10.46, 3.46, '#637c85', '#c6b89c');
  tower(-7.57, -3, 1.19, 5.21, 0, null, '#c5b498');
  tower(6.41, -3, 1.09, 5.08, 1.8, '#71828b', '#c4b799');
  instances(keep, cube, standard, walls, 'Castle curtain walls');
  instances(keep, round, standard, roundWalls, 'Castle stone turrets');
  instances(keep, taper, standard, rings, 'Castle turret cornices');
  instances(keep, cap, standard, roofs, 'Castle slate spires');
  instances(keep, cube, standard, openings, 'Castle window and gate recesses');
  instances(keep, cube, standard, trim, 'Castle battlements and trim');
  instances(keep, cube, standard, details, 'Castle weathered masonry');
}

function riversideHamlet(scene, rng) {
  const land = mountain(scene, {
    x: 51.2, z: -63.4, rx: 19.8, rz: 12.7, peak: 5.6, seed: 9.3,
    resolution: 38, baseHeight: -3.35,
    colors: ['#718064', '#919d6e', '#9e9b83', '#8f936e']
  });
  const hamlet = new Group();
  hamlet.name = 'Red roofs beyond the river';
  scene.add(hamlet);

  const material = new MeshStandardMaterial({ roughness: .89 });
  const walls = [], roofs = [], details = [];
  const reds = ['#a0573d', '#bb6946', '#9f6451', '#a35238', '#ae7049'];
  const ochres = ['#dbc8a4', '#c4b48c', '#d2b39b', '#cbbea2', '#d5b68d'];
  const cube = new BoxGeometry();
  const roofSection = new Shape();
  roofSection.moveTo(-.50, 0);
  roofSection.lineTo(-.25, .48);
  roofSection.lineTo(-.018, .97);
  roofSection.quadraticCurveTo(0, 1.02, .024, .97);
  roofSection.lineTo(.29, .42);
  roofSection.lineTo(.50, 0);
  roofSection.closePath();
  const roofGeo = new ExtrudeGeometry(roofSection, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5);
  const hamletPlacements = [
    [40.7, -61.9, 2.7, 2.4, 3.2], [43.3, -61.5, 2.2, 2.7, 2.8],
    [48.6, -59.3, 2.58, 2.43, 2.7], [51.3, -60.5, 2.4, 3.1, 3.5],
    [53.8, -60.6, 2.1, 2.55, 3.3], [56, -62.8, 2.3, 2.24, 4],
    [47.3, -64.8, 3.04, 3.52, 3.78], [50.6, -67, 3.2, 2.83, 3.54],
    [55.1, -68.1, 2.4, 2.92, 3.31]
  ];
  for (const [i, [x, z, w, h, d]] of hamletPlacements.entries()) {
    const y = land.height(x, z);
    const roofY = y + h;
    const tone = ochres[i % ochres.length];
    walls.push([x, y + h / 2 - .28, z, w, h + .56, d, 0, tone]);
    details.push([x, y - .09, z, w + .16, .46, d + .18, 0, '#afa58b']);
    details.push([x, roofY - .08, z, w + .29, .14, d + .24, 0, '#83634c']);
    roofs.push([x, roofY, z, w + .31, h * (.40 + rng() * .19), d + .30, 0, reds[i % reds.length]]);
    const front = z + d / 2 + .036;
    for (const u of [-.28, .28]) {
      details.push([x + w * u, y + h * .65, front, .325, .58, .075, 0, '#6b7264']);
      details.push([x + w * u, y + h * .65 - .33, front, .49, .095, .13, 0, '#d4c5a8']);
      details.push([x + w / 2 + .035, y + h * .66, z + u * d, .37, .65, .079, Math.PI / 2, '#707d6e']);
    }
    details.push([x, y + .57, front, .49, 1.15, .09, 0, '#7a6a57']);
    details.push([x + w * .29, roofY + .59, z - d * .33, .32, .94, .34, 0, '#aa8a70']);
  }
  const towerX = 45.8;
  const towerZ = -56.85;
  const towerY = land.height(towerX, towerZ) - .1;
  const turret = 1.42;
  walls.push([towerX, towerY + 2.86, towerZ, turret, 5.97, turret, 0, '#cbbb98']);
  for (const step of [1.32, 3.62, 5.68]) {
    details.push([towerX, towerY + step, towerZ, turret + .26, .15, turret + .26, 0, '#ded1ac']);
  }
  details.push([towerX, towerY + .57, towerZ + .73, .52, 1.15, .11, 0, '#706657']);
  details.push([towerX, towerY + 2.5, towerZ + .74, .25, .77, .11, 0, '#655f57']);
  details.push([towerX, towerY + 8.04, towerZ, .065, .55, .065, 0, '#8d7751']);
  instances(hamlet, new ConeGeometry(1.34, 1, 4), material,
    [[towerX, towerY + 6.91, towerZ, .94, 2.46, .94, Math.PI / 4, '#a36049']],
    'Terra cotta clock spire');
  const clock = new Mesh(new CylinderGeometry(.435, .435, .065, 28),
    new MeshStandardMaterial({ color: '#d8ccb0', roughness: .83 }));
  clock.position.set(towerX, towerY + 4.86, towerZ + .735);
  clock.rotation.x = Math.PI / 2;
  hamlet.add(clock);
  for (let mark = 0; mark < 12; mark++) {
    const angle = mark * tau / 12;
    details.push([towerX + Math.sin(angle) * .334, towerY + 4.86 + Math.cos(angle) * .334,
      towerZ + .771, .033, .072, .017, 0, '#716a5b', -angle]);
  }
  details.push([towerX + .09, towerY + 4.92, towerZ + .782, .035, .217, .02, 0, '#716456', -1.02]);
  details.push([towerX, towerY + 4.97, towerZ + .784, .025, .242, .02, 0, '#716456', .07]);
  instances(hamlet, cube, material, walls, 'Plaster cottages and clock tower');
  instances(hamlet, roofGeo, material, roofs, 'Terra cotta hamlet roofs');
  instances(hamlet, cube, material, details, 'Hamlet trim, windows and clock hands');
}

function cliffAndFalls(scene, animate, rng) {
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
    green.push([x, y + size * .33, z + .14, size * 1.15, size * .36, size * .61, rng() * tau,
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

      float strands(vec2 p) {
        float n = sin(p.x * 43. + sin(p.y * 8.1 + p.x * 5.) * 1.15);
        n += 0.46 * sin(p.x * 91. + cos(p.y * 16.5 - p.x * 14.) * 1.5);
        n += 0.31 * sin(p.x * 157. + p.y * 6.1 - sin(p.x * 54.));
        return n * .27 + .48;
      }
      void main() {
        vec2 p = flow;
        p.y += time * .13;
        float lace = strands(p);
        float brighten = .5 + .5 * sin(p.x * 18.1 + p.y * 12.2 +
          sin(p.x * 56. + p.y * 33.) * .72);
        float tone = smoothstep(.24, .86, lace * .86 + brighten * .20 + (1. - flow.y) * .10);
        vec3 color = mix(blue, pale, .19 + tone * .81);
        float edge = min(flow.x, 1. - flow.x);
        float alpha = opacity * smoothstep(0., .14 + (1.-lace) * .035, edge);
        alpha *= .52 + .48 * tone;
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

  function ribbon(center, width, heightFraction, depthOffset, opacity, phase) {
    const geometry = new PlaneGeometry(1, 1, 12, 34);
    const pos = geometry.getAttribute('position');
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      const widthAt = width * (.78 + .47 * Math.pow(1 - v, 8) + .05 * Math.sin(v * 22 + phase));
      const x = center + (u - .5) * widthAt + Math.sin(v * 9 + phase) * .075 - v * v * .16;
      const start = mix(waterLevel + .03, top(x) + .015, heightFraction);
      const y = mix(waterLevel + .03, start, v);
      const z = rockFront(x, clamp((y + 2.9) / (top(x) + 2.9))) + depthOffset +
        .073 * Math.sin(u * 27 + v * 7.1);
      pos.setXYZ(i, x, y, z);
    }
    geometry.computeBoundingSphere();
    const material = fallMaterial.clone();
    material.uniforms.time = fallMaterial.uniforms.time;
    material.uniforms.opacity.value = opacity;
    const stream = new Mesh(geometry, material);
    stream.name = 'Flowing waterfall ribbon';
    scene.add(stream);
  }
  ribbon(place.x + .20, 3.02, 1, .52, .95, .3);
  ribbon(place.x - .68, .71, 1, .69, .67, 3);
  ribbon(place.x + 1.28, .62, 1, .64, .64, 4.1);
  ribbon(place.x + 3.26, .63, .59, .36, .51, 3.3);
  ribbon(place.x - 2.71, .52, .66, .41, .58, 6);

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

  const foamGeo = new PlaneGeometry(10, 6);
  foamGeo.rotateX(-Math.PI / 2);
  const foamMaterial = new ShaderMaterial({
    uniforms: { time: fallMaterial.uniforms.time, tint: { value: new Color('#d0eedc') } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 p;
      void main() {
        p = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      uniform float time;
      varying vec2 p;
      void main() {
        float r = length(p + vec2(0., .16));
        float phase = r * 25. - time * 3.1 + .63 * sin(p.x * 17. + p.y * 11.);
        float rings = pow(max(0., sin(phase)), 4.);
        float breakup = .6 + .4 * sin(p.x * 43. - p.y * 39. + sin(p.x * 14.) * 2.);
        float alpha = (.17 * (1.-smoothstep(.15,.45,r)) +
          rings * breakup * .40 * smoothstep(.09,.24,r)) * (1. - smoothstep(.32,.93,r));
        gl_FragColor = vec4(tint, alpha);
        #include <colorspace_fragment>
      }
    `
  });
  const foam = new Mesh(foamGeo, foamMaterial);
  foam.name = 'Waterfall impact rings';
  foam.position.set(place.x, waterLevel + .075, place.z + 1.75);
  scene.add(foam);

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

export function buildLandscape({ scene, animate, rng, sun }) {
  sky(scene, animate, sun);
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
      x, z, rx, rz, peak, seed, resolution: 45, fog: false, baseHeight: -2.2,
      colors: ['#8fabb9', '#acc4cb', '#b4c6c9', '#bfcccf']
    });
  }

  const middle = [
    [-83, -88, 57, 33, 24, 8.9], [-47, -97, 53, 36, 28, 12.4],
    [65, -102, 55, 35, 31, 5.8], [81, -79, 43, 35, 24, 7.6],
    [108, -53, 49, 34, 26, 4.6], [-63, -46, 40, 25, 16, 2.3]
  ];
  for (const [x, z, rx, rz, peak, seed] of middle) {
    mountain(scene, {
      x, z, rx, rz, peak, seed, resolution: 56, fog: false, baseHeight: -3.4,
      colors: ['#7fa09b', '#9fb4a6', '#a4b5ac', '#a8baac']
    });
  }
  const near = mountain(scene, {
    x: 12.9, z: -81, rx: 43, rz: 35, peak: 31.5, seed: 8.7, resolution: 96,
    plateau: { ...crest, y: 24.65, rx: 12.9, rz: 9.1 },
    colors: ['#435e46', '#779163', '#898e78', '#75875c']
  });
  const spur = mountain(scene, {
    x: 15.1, z: -56.4, rx: 21.5, rz: 17, peak: 21, seed: 3.6, resolution: 64,
    colors: ['#4b6746', '#809761', '#898e75', '#74875a']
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
  forestry(scene, [
    [near, 1650, -23, 42, -102, -52],
    [spur, 1080, -5, 33, -71, -40],
    [bank, 870, 53, 94, -94, -36],
    [midbank, 330, 62, 93, -48, -11]
  ], rand);
  viaduct(scene, rand);
  castle(scene, rand);
  cliffAndFalls(scene, animate, rand);
  riversideHamlet(scene, rand);
}
