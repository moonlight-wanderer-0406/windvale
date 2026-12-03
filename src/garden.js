import * as THREE from 'three';

const tau = Math.PI * 2;
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const upward = v(0, 1, 0);
const pointed = new THREE.SphereGeometry(1, 18, 12);
const color = value => new THREE.Color(value);

function group(parent, x = 0, y = 0, z = 0) {
  const branch = new THREE.Group();
  branch.position.set(x, y, z);
  parent.add(branch);
  return branch;
}

function surface(parent, geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

function ellipsoid(parent, material, x, y, z, sx, sy, sz) {
  const object = surface(parent, pointed, material, x, y, z);
  object.scale.set(sx, sy, sz);
  return object;
}

function taperedTube(points, radii, rings = 12, radial = 10, tint) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(rings, false);
  const positions = [];
  const colors = [];
  const indices = [];
  for (let row = 0; row <= rings; row++) {
    const t = row / rings;
    const p = curve.getPointAt(t);
    const radiiIndex = t * (radii.length - 1);
    const r1 = radii[Math.floor(radiiIndex)];
    const r2 = radii[Math.min(Math.floor(radiiIndex) + 1, radii.length - 1)];
    const radius = THREE.MathUtils.lerp(r1, r2, radiiIndex % 1);
    for (let col = 0; col <= radial; col++) {
      const angle = col * tau / radial;
      const ridge = 1 + 0.11 * Math.cos(angle * 5 + t * 6) + 0.045 * Math.sin(angle * 3 - t * 8);
      const q = p.clone()
        .addScaledVector(frames.normals[row], Math.cos(angle) * radius * ridge)
        .addScaledVector(frames.binormals[row], Math.sin(angle) * radius * ridge);
      positions.push(q.x, q.y, q.z);
      if (tint) {
        const c = tint(t, angle, q);
        colors.push(c.r, c.g, c.b);
      }
      if (row === rings || col === radial) continue;
      const i = row * (radial + 1) + col;
      const j = i + radial + 1;
      indices.push(i, i + 1, j, i + 1, j + 1, j);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (colors.length) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function branch(parent, material, coords, radii, rings, sides) {
  return surface(parent, taperedTube(coords.map(coord => v(...coord)), radii, rings, sides), material);
}

function leafGeometry() {
  const geometry = new THREE.BufferGeometry();
  const positions = [0, 0, 0, -0.2, 0.019, 0.22, 0, 0.063, 0.23, 0.16, 0.013, 0.17,
    -0.318, 0.034, 0.45, 0.005, 0.096, 0.47, 0.297, 0.029, 0.41, -0.22, 0.043, 0.74,
    0.003, 0.089, 0.73, 0.189, 0.039, 0.788, -0.023, 0.064, 1];
  const tints = [0.47, 0.72, 0.86, 0.69, 0.8, 1, 0.82, 0.89, 0.96, 0.88, 0.94];
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tints.flatMap(tint => [tint, tint, tint]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 5, 2, 5, 3, 3, 5, 6, 4, 7, 5, 5, 7, 8, 5, 8, 6, 6, 8, 9, 7, 10, 8, 8, 10, 9]);
  geometry.computeVertexNormals();
  return geometry;
}

function windMaterial(ctx, strength) {
  const time = { value: 0 };
  ctx.animate(t => { time.value = t; });
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.83, side: THREE.DoubleSide, vertexColors: true });
  material.onBeforeCompile = shader => {
    shader.uniforms.gardenWindTime = time;
    shader.vertexShader = `uniform float gardenWindTime;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 stem = instanceMatrix[3].xyz;
        float wind = sin(gardenWindTime * 1.35 + stem.x * .69 + stem.z * .47);
        wind += .36 * sin(gardenWindTime * 2.27 + stem.z * 1.31 + stem.y);
        transformed.x += wind * ${strength.toFixed(3)} * (abs(position.z) + abs(position.y));
      #endif
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `
      #include <lights_fragment_end>
      if (!gl_FrontFacing) reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.13, .14, .066);
    `);
  };
  material.customProgramCacheKey = () => `gardenWind${strength}`;
  return material;
}

function instancer(parent, geometry, material, entries, shadows) {
  if (!entries.length) return;
  const mesh = new THREE.InstancedMesh(geometry, material, entries.length);
  const dummy = new THREE.Object3D();
  entries.forEach(({ position, rotation, scale, tint }, index) => {
    dummy.position.copy(position);
    dummy.quaternion.copy(rotation);
    dummy.scale.copy(scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
    mesh.setColorAt(index, tint);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = shadows;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  parent.add(mesh);
  return mesh;
}

function starFlower(petals, tipWidth, cup) {
  const positions = [];
  const colors = [];
  const indices = [];
  for (let i = 0; i < petals; i++) {
    const angle = i * tau / petals;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const outline = [[0.05, 0, 0.055], [tipWidth, cup * 0.64, 0.64], [0, cup * 0.84, 0.59], [-tipWidth, cup * 0.49, 0.63],
      [tipWidth * 0.56, cup * 0.98, 0.93], [0.015, cup * 0.82, 1], [-tipWidth * 0.62, cup * 0.96, 0.89]];
    const petalStart = i * 7;
    for (let j = 0; j < outline.length; j++) {
      const [u, height, w] = outline[j];
      const shine = [0.45, 0.89, 1, 0.81, 1, 1, 0.94][j];
      positions.push(u * cos + w * sin, height, w * cos - u * sin);
      colors.push(shine, shine * 0.99, shine * 0.96);
    }
    indices.push(...[0, 1, 2, 0, 2, 3, 1, 4, 2, 4, 5, 2, 2, 5, 6, 2, 6, 3].map(j => j + petalStart));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function plantings(ctx, rnd) {
  const root = group(ctx.scene);
  const mulch = ctx.mat('#564632', { roughness: 1 });
  const clay = [ctx.mat('#a85b3f', { roughness: 0.88 }), ctx.mat('#bc7953', { roughness: 0.9 }), ctx.mat('#806758', { roughness: 0.88 })];
  const leafMat = windMaterial(ctx, 0.15);
  const foliage = [];
  const stems = [];
  const bells = [];
  const flowers = [[], [], []];
  const centers = [];
  const greens = ['#536537', '#63743a', '#6c8142', '#7b8e48', '#8b9759', '#819052', '#506e4a'].map(color);
  const blossoms = ['#fff2cc', '#fff2cc', '#f5d078', '#e5a376', '#e28e87', '#ba6e83', '#e6a6a2', '#b3aadb', '#96a9e6', '#d38dba', '#7768bc'].map(color);
  const ochre = color('#bf8951');
  const stemGeometry = new THREE.CylinderGeometry(0.53, 1, 1, 5, 1, false);
  const pollenGeometry = new THREE.SphereGeometry(1, 7, 5);
  const bellGeometry = new THREE.LatheGeometry([new THREE.Vector2(0.06, -0.52), new THREE.Vector2(0.22, -0.43),
    new THREE.Vector2(0.28, -0.25), new THREE.Vector2(0.39, 0.13), new THREE.Vector2(0.5, 0.32),
    new THREE.Vector2(0.48, 0.37), new THREE.Vector2(0.39, 0.34)], 8);
  const stemMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93 });
  const bellMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.91, side: THREE.DoubleSide });

  function shoot(x, y, z, height, blossom, style, size) {
    const base = v(x, y, z);
    const top = v(x + (rnd() - 0.5) * height * 0.46, y + height, z + (rnd() - 0.5) * height * 0.5);
    const direction = top.clone().sub(base);
    const palette = greens[Math.floor(rnd() * greens.length)];
    const stalkRotation = new THREE.Quaternion().setFromUnitVectors(upward, direction.clone().normalize());
    stems.push({ position: base.clone().lerp(top, 0.5), rotation: stalkRotation, scale: v(0.011, direction.length(), 0.011), tint: palette });
    for (let i = 0; i < 3; i++) {
      const length = height * (0.22 + rnd() * 0.32);
      foliage.push({ position: base.clone().lerp(top, 0.12 + i * 0.19), rotation: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.46 - rnd() * 0.75, rnd() * tau, rnd() * 0.3)), scale: v(length * 0.74, length, length), tint: palette });
    }
    if (!blossom) return;
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.44) * 0.69, rnd() * tau, (rnd() - 0.38) * 0.5));
    flowers[style].push({ position: top, rotation, scale: v(size, size, size), tint: blossom });
    centers.push({ position: top.clone().add(v(0, size * 0.13, 0)), rotation, scale: v(size * 0.224, size * 0.135, size * 0.224), tint: ochre });
  }

  function bed(x, y, z, width, depth, count, swatch, heightScale = 1, flowerScale = 1) {
    for (let i = 0; i < count; i++) {
      const a = rnd() * tau;
      const r = Math.sqrt(rnd());
      const choose = i < count * 0.68;
      const tint = swatch[Math.floor(rnd() * swatch.length)];
      const size = (0.051 + rnd() * 0.069) * flowerScale;
      const plantX = x + Math.cos(a) * r * width;
      const plantZ = z + Math.sin(a) * r * depth;
      const h = (0.13 + rnd() * rnd() * 0.57) * heightScale;
      shoot(plantX, y, plantZ, h, choose ? blossoms[tint] : null, tint % 3, size);
      const length = 0.14 + rnd() * 0.23;
      for (let b = 0; b < 5; b++) {
        foliage.push({ position: v(plantX, y, plantZ), rotation: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.86 - rnd() * 0.59, rnd() * tau, rnd() * 0.46)), scale: v(length * 0.26, length, length * (0.55 + rnd())), tint: greens[(tint + b) % greens.length] });
      }
    }
  }

  function foxgloves(x, z, count, palette) {
    for (let i = 0; i < count; i++) {
      const stemX = x + (rnd() - 0.5) * 0.82;
      const stemZ = z + (rnd() - 0.5) * 0.59;
      const tall = 0.43 + rnd() * 0.56;
      shoot(stemX, 0.032, stemZ, tall, null, 0, 0);
      const stem = stems[stems.length - 1];
      const stemVector = upward.clone().applyQuaternion(stem.rotation).multiplyScalar(stem.scale.y);
      const startingAngle = rnd() * tau;
      for (let f = 0; f < 10; f++) {
        const angle = startingAngle + f * 2.35;
        const along = 0.1 + f / 24;
        const spread = 0.082 - f * 0.0048;
        const position = stem.position.clone().addScaledVector(stemVector, along).add(v(Math.sin(angle) * spread, 0, Math.cos(angle) * spread));
        const rotation = new THREE.Quaternion().setFromUnitVectors(upward, v(Math.sin(angle) * 0.85, -0.41, Math.cos(angle) * 0.85).normalize());
        const size = 0.173 - f * 0.0101;
        bells.push({ position, rotation, scale: v(size * 0.66, size, size * 0.68), tint: blossoms[palette[f % palette.length]] });
      }
    }
  }

  function raisedBed(x, z, width, depth, count, palette) {
    const positions = [];
    const tints = [];
    const indices = [];
    const topsoil = color('#706444');
    const edgeSoil = color('#8d8a54');
    const divisions = 26;
    const spread = [0.001, 0.47, 0.8, 1.09];
    const height = [0.052, 0.044, 0.03, -0.082];
    spread.forEach((radius, row) => {
      for (let i = 0; i <= divisions; i++) {
        const a = tau * i / divisions;
        const shape = radius * (1 + Math.sin(a * 5) * 0.075 + Math.sin(a * 3 + 0.9) * 0.058);
        positions.push(x + Math.cos(a) * width * shape, height[row], z + Math.sin(a) * depth * shape);
        const tint = topsoil.clone().lerp(edgeSoil, Math.min(1, radius * 0.7 + rnd() * 0.34));
        tints.push(tint.r, tint.g, tint.b);
        if (row === spread.length - 1 || i === divisions) continue;
        const index = row * (divisions + 1) + i;
        indices.push(index, index + 1, index + divisions + 1, index + 1, index + divisions + 2, index + divisions + 1);
      }
    });
    const soil = new THREE.BufferGeometry();
    soil.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    soil.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
    soil.setIndex(indices);
    soil.computeVertexNormals();
    surface(root, soil, ctx.mat('#ffffff', { vertexColors: true, roughness: 1 })).castShadow = false;
    bed(x, 0.027, z, width, depth, count, palette, 1.15, 1.2);
  }

  const beds = [
    [1.95,-1.78,.35,.83,31,[2,4,7]],
    [-.55,-2.99,.42,.36,24,[0,4,6]],
    [-15.7, 12.18, 1.45, 0.95, 76, [0, 2, 2, 4, 7]],
    [-13.65, 10.85, 1.24, 0.76, 67, [0, 0, 4, 5, 6]],
    [-12.0, 9.19, 0.58, 1.04, 44, [0, 2, 2, 3, 5]],
    [-11.5, 13.9, 0.7, 1.13, 38, [0, 5, 6, 7]],
    [-5.28, 6.82, 0.79, 0.49, 50, [0, 2, 3, 4, 7]],
    [4.9, 1.36, 0.74, 0.41, 42, [0, 4, 5, 6]],
    [5.81, 12.15, 1.10, 0.26, 52, [0, 2, 4, 6, 7]],
    [7.67, 12.3, 0.52, 0.28, 29, [0, 0, 4, 6]],
    [7.14, -8.87, 0.55, 0.75, 41, [2, 3, 7, 8]],
  ];
  for (const [x, z, width, depth, count, swatch] of beds) bed(x, -0.048, z, width, depth, count, swatch);
  raisedBed(-4.66, 11.65, 1.37, 0.88, 126, [0, 0, 2, 4, 4, 6, 7]);
  foxgloves(-4.52, 11.43, 10, [6, 6, 5, 7]);
  raisedBed(4.68, 12.03, 1.09, 0.91, 112, [0, 0, 2, 7, 8, 8, 10]);
  foxgloves(4.71, 11.86, 9, [7, 8, 10, 8]);

  function planter(x, y, z, size, shade, blooms) {
    const pot = new THREE.LatheGeometry([
      new THREE.Vector2(0, 0), new THREE.Vector2(0.69, 0), new THREE.Vector2(0.76, 0.06),
      new THREE.Vector2(0.88, 0.61), new THREE.Vector2(1.0, 0.65), new THREE.Vector2(1.025, 0.71),
      new THREE.Vector2(1.025, 0.82), new THREE.Vector2(0.98, 0.85), new THREE.Vector2(0.88, 0.85),
      new THREE.Vector2(0.87, 0.8), new THREE.Vector2(0.82, 0.53), new THREE.Vector2(0.0, 0.18),
    ], 22);
    const container = surface(root, pot, clay[shade], x, y, z);
    container.scale.setScalar(size);
    ellipsoid(root, mulch, x, y + size * 0.69, z, size * 0.83, size * 0.079, size * 0.83);
    bed(x, y + size * 0.74, z, size * 0.8, size * 0.8, Math.round(38 * size + 6), blooms, 0.91 + size, 1.13 + size * 0.61);
  }

  planter(-15.28, 0.03, 6.6, 0.53, 0, [0, 2, 5, 7]);
  planter(-14.55, 0.03, 6.88, 0.26, 1, [0, 4, 7]);
  planter(8.84, 0.045, 10.63, 0.47, 1, [0, 0, 5, 6, 7]);
  planter(9.38, 0.045, 10.85, 0.31, 0, [2, 2, 4, 6]);
  planter(6.32, 0.04, 3.98, 0.37, 2, [0, 2, 4]);
  planter(-6.75, 0.025, 14.96, 0.61, 0, [0, 0, 4, 5, 6, 7]);
  planter(6.49, 0.023, 14.86, 0.52, 1, [0, 2, 7, 8, 10]);

  instancer(root, leafGeometry(), leafMat, foliage, false);
  instancer(root, stemGeometry, stemMat, stems, false);
  instancer(root, bellGeometry, bellMat, bells, false);
  instancer(root, pollenGeometry, stemMat, centers, false);
  const petalTypes = [starFlower(8, 0.21, 0.1), starFlower(6, 0.26, 0.37), starFlower(5, 0.33, 0.22)];
  petalTypes.forEach((geometry, index) => instancer(root, geometry, leafMat, flowers[index], false));
}

function consolidate(ctx, parent) {
  const bin = ctx.batch(parent);
  const parts = parent.children.filter(object => object.isMesh);
  for (const part of parts) {
    bin.add(part.geometry, part.material, part.position, part.rotation, part.scale);
    parent.remove(part);
  }
  bin.flush();
}

function boat(ctx, settings) {
  const { x, z, length, width, yaw, accent, phase, mast, tied } = settings;
  const root = group(ctx.scene, x, -1.5, z);
  root.name = 'Moored wooden skiff';
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.77 });
  const insideMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.89 });
  const wood = ctx.mat('#8c5c42', { roughness: 0.87 });
  const boardMats = ['#a9794f', '#aa805b', '#966542', '#b18558'].map(tint => ctx.mat(tint, { roughness: 0.9 }));
  const cream = ctx.mat('#ddd0a6', { roughness: 0.87 });
  const iron = ctx.mat('#645e54', { metalness: 0.24, roughness: 0.78 });
  const line = ctx.mat('#9e8b66', { roughness: 0.93 });
  const outer = color(accent);
  const oak = color('#ac8051');
  const stepCount = 38;
  const bands = 16;

  function section(s) {
    const widening = Math.max(0.0001, Math.sin(Math.PI * s));
    const beam = width * Math.pow(widening, 0.62) * (1.06 - s * 0.17);
    const sheer = (0.24 + 0.25 * Math.pow(Math.abs(2 * s - 1), 3)) * (0.81 + 0.29 * s);
    const depth = 0.4 * Math.pow(widening, 0.62);
    return { beam, depth, sheer, z: (s - 0.5) * length };
  }

  function skin(inner) {
    const positions = [];
    const colors = [];
    const indices = [];
    for (let i = 0; i <= stepCount; i++) {
      const s = i / stepCount;
      const row = section(s);
      for (let j = 0; j <= bands; j++) {
        const a = Math.PI * (j / bands - 0.5);
        const part = Math.cos(a);
        const strakes = 1 + 0.016 * Math.cos(j * Math.PI) * Math.pow(part, 0.65);
        const innerBeam = inner ? Math.max(0.001, row.beam - 0.029) : row.beam;
        const depth = inner ? (row.sheer - 0.087) * Math.pow(Math.sin(Math.PI * s), 0.57) : row.depth;
        positions.push(innerBeam * Math.sin(a) * strakes, row.sheer - part * depth - (inner ? 0.016 : 0), row.z + (inner ? (0.5 - s) * 0.047 : 0));
        const worn = 0.94 + 0.04 * Math.sin(2.6 * i + j) + 0.072 * Math.sin(i * 0.53 + 0.7 * j);
        const plank = j % 2 === 0 ? 0.96 : 1.05;
        const tint = (inner ? oak : outer).clone().multiplyScalar(Math.max(0.32, worn * plank * (inner ? 1 : 1.02 - part * 0.45)));
        colors.push(tint.r, tint.g, tint.b);
        if (i === stepCount || j === bands) continue;
        const k = i * (bands + 1) + j;
        const k2 = k + bands + 1;
        if (inner) indices.push(k, k2, k + 1, k + 1, k2, k2 + 1);
        if (!inner) indices.push(k, k + 1, k2, k + 1, k2 + 1, k2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  surface(root, skin(false), hullMat);
  surface(root, skin(true), insideMat);
  for (const side of [-1, 1]) {
    const rail = [];
    const waterline = [];
    const strake = [];
    for (let i = 0; i <= 16; i++) {
      const row = section(i / 16);
      rail.push([side * row.beam, row.sheer - 0.002, row.z]);
      waterline.push([side * row.beam * 0.89, row.sheer - row.depth * 0.454, row.z]);
      strake.push([side * row.beam * 0.97, row.sheer - row.depth * 0.26 - 0.015, row.z]);
    }
    branch(root, wood, rail, [0.025, 0.044, 0.042, 0.022], 37, 8);
    branch(root, cream, strake, [0.01, 0.018, 0.017, 0.01], 37, 7);
    branch(root, wood, waterline, [0.009, 0.013, 0.014, 0.009], 37, 7);
    for (const s of [0.24, 0.38, 0.52, 0.66, 0.79]) {
      const { beam, sheer, z: boatZ } = section(s);
      branch(root, wood, [[side * beam * 0.42, 0.135, boatZ], [side * beam * 0.8, sheer * 0.73, boatZ], [side * (beam - 0.035), sheer - 0.018, boatZ]], [0.027, 0.026, 0.02], 7, 7);
    }
    for (const s of [0.43, 0.59]) {
      const { beam, sheer, z: boatZ } = section(s);
      ellipsoid(root, iron, side * beam, sheer + 0.021, boatZ, 0.026, 0.04, 0.042);
    }
  }

  for (let i = -2; i <= 2; i++) {
    const offset = width * 0.216 * i;
    ctx.box(root, width * 0.204, 0.036, length * (0.84 - 0.065 * Math.abs(i)), offset, 0.116, -0.027, boardMats[(i + 6) % 4], 0.008);
  }
  for (const s of [0.22, 0.52, 0.78]) {
    const row = section(s);
    ctx.box(root, row.beam * 1.85, 0.07, 0.195, 0, row.sheer - 0.049, row.z, boardMats[Math.floor(s * 4)], 0.012);
    ellipsoid(root, iron, row.beam * 0.76, row.sheer - 0.01, row.z, 0.012, 0.006, 0.012);
    ellipsoid(root, iron, -row.beam * 0.76, row.sheer - 0.01, row.z, 0.012, 0.006, 0.012);
  }

  branch(root, wood, [[-0.29, 0.18, -length * 0.37], [-0.176, 0.224, -0.16], [0.048, 0.32, length * 0.36]], [0.02, 0.016, 0.016], 12, 9);
  const paddle = ellipsoid(root, boardMats[1], -0.317, 0.184, -length * 0.36, 0.107, 0.024, 0.247);
  paddle.rotation.y = 0.24;

  const coil = [];
  for (let i = 0; i <= 46; i++) {
    const a = i * tau * 3.1 / 46;
    const radius = 0.072 + i * 0.0022;
    coil.push([Math.cos(a) * radius + 0.063, 0.157, Math.sin(a) * radius + 0.27 * length]);
  }
  branch(root, line, coil, [0.014, 0.014], 70, 6);

  if (mast) {
    branch(root, wood, [[0, 0.2, -0.089], [0, 1.13, -0.078], [0.012, 2.45, -0.035]], [0.033, 0.024, 0.017], 8, 8);
    branch(root, wood, [[0.01, 0.54, -0.081], [0.014, 0.54, -0.57], [0.033, 0.57, -1.38]], [0.026, 0.024, 0.016], 7, 8);
    branch(root, line, [[0.01, 2.39, -0.032], [0.017, 1.15, 0.33], [0.014, 0.46, length * 0.47]], [0.007, 0.006, 0.006], 7, 5);
    const sail = new THREE.PlaneGeometry(1, 1, 12, 16);
    const coords = sail.getAttribute('position');
    const canvas = [];
    const cloth = color('#fff0c9');
    for (let i = 0; i < coords.count; i++) {
      const u = coords.getX(i) + .5, h = coords.getY(i) + .5;
      const taper = .014 + 1.30 * (1 - h) ** .93;
      const swell = Math.sin(u * Math.PI) * (.034 + .26 * Math.sin(h * Math.PI)) * (1 - h);
      coords.setXYZ(i, swell + .012, .562 + h * 1.78 + .046 * u * (1 - h), -.04 - taper * u - .047 * (1 - h));
      const shade = .94 + Math.sin(h * 26) * .023 - (u < .075 || u > .95 ? .12 : .0);
      canvas.push(cloth.r * shade, cloth.g * shade, cloth.b * shade);
    }
    sail.computeVertexNormals();
    sail.setAttribute('color',new THREE.Float32BufferAttribute(canvas,3));
    surface(root, sail, ctx.mat('#ffffff', { side: THREE.DoubleSide, vertexColors: true, roughness: .96 }));
  }

  consolidate(ctx, root);
  const tie = tied ? v(12.67, -0.96, 16.18) : null;
  const knot = tied ? v(width * 0.65, 0.25, length * 0.27) : null;
  const links = [];
  if (tied) {
    const cord = new THREE.CylinderGeometry(0.009, 0.009, 1, 6);
    for (let i = 0; i < 2; i++) links.push(surface(ctx.scene, cord, line));
    ellipsoid(ctx.scene, line, tie.x, tie.y, tie.z, 0.121, 0.039, 0.12);
  }
  const bowWake = ctx.addWake(x, z, length * .61);
  const sternWake = ctx.addWake(x, z, length * .47);
  root.rotation.order='YXZ';
  ctx.animate(t => {
    const sway = t * 0.65 + phase;
    const slack = tied ? 0.68 : 1;
    root.position.x = x + Math.sin(sway) * 0.118 * slack;
    root.position.z = z + Math.cos(sway * 0.7) * 0.11 * slack;
    root.rotation.y = yaw + Math.sin(sway * 0.72) * 0.043;
    const sn=Math.sin(root.rotation.y), cs=Math.cos(root.rotation.y);
    bowWake.x=root.position.x+sn*length*.36;
    bowWake.y=root.position.z+cs*length*.36;
    sternWake.x=root.position.x-sn*length*.36;
    sternWake.y=root.position.z-cs*length*.36;
    const bow=ctx.waterHeight(bowWake.x,bowWake.y,t);
    const stern=ctx.waterHeight(sternWake.x,sternWake.y,t);
    const port=ctx.waterHeight(root.position.x-cs*width*.65,root.position.z+sn*width*.65,t);
    const starboard=ctx.waterHeight(root.position.x+cs*width*.65,root.position.z-sn*width*.65,t);
    root.position.y=(bow+stern+port+starboard)*.25;
    root.rotation.x=Math.atan2(stern-bow,length*.72);
    root.rotation.z=Math.atan2(starboard-port,width*1.3)*.64;
    bowWake.w=.36+Math.min(.51,Math.max(0,root.position.y-bow)*5);
    sternWake.w=.30+Math.min(.41,Math.max(0,root.position.y-stern)*4);
    if (tied) {
      root.updateMatrixWorld();
      const moving = knot.clone().applyMatrix4(root.matrixWorld);
      const belly = tie.clone().lerp(moving, 0.52).add(v(0, -0.11, 0));
      const path = [tie, belly, moving];
      links.forEach((segment, index) => {
        const start = path[index];
        const end = path[index + 1];
        const lengthwise = end.clone().sub(start);
        segment.position.lerpVectors(start, end, 0.5);
        segment.scale.y = lengthwise.length() + 0.012;
        segment.quaternion.setFromUnitVectors(upward, lengthwise.normalize());
      });
    }
  });
}

function wingShape(points, indices, shades) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades.flatMap(shade => color(shade).toArray()), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function birds(ctx) {
  const white = ctx.mat('#fff3d8', { roughness: 0.88 });
  const shadow = ctx.mat('#bab9ae', { roughness: 0.89 });
  const beak = ctx.mat('#bc985e', { roughness: 0.75 });
  const feathers = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.94, vertexColors: true });
  const primary = wingShape([[0, -0.018, 0.098], [0.17, 0.042, 0.118], [0.41, 0.026, 0.055], [0.39, -0.035, -0.097], [0.21, -0.043, -0.157], [0, -0.007, -0.105], [0.2, 0.029, -0.026]], [0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0, 6], ['#dedbd3', '#f9edd1', '#f5eee2', '#cececc', '#bbbcb8', '#d9d9ca', '#fff3df']);
  const outer = wingShape([[0, 0, 0.02], [0.16, -0.012, -0.007], [0.37, -0.035, -0.102], [0.51, -0.042, -0.22], [0.45, -0.042, -0.217], [0.34, -0.059, -0.193], [0.19, -0.042, -0.149], [0, -0.053, -0.13], [0.18, -0.005, -0.072]], [0, 1, 8, 1, 2, 8, 2, 3, 8, 3, 4, 8, 4, 5, 8, 5, 6, 8, 6, 7, 8, 7, 0, 8], ['#f9f0dd', '#f9f1df', '#cfced1', '#757d84', '#969a99', '#aaa9a9', '#c0c3bf', '#d4d4c8', '#ecece2']);
  for (let i = 0; i < 5; i++) {
    const flock = i < 3;
    const root = group(ctx.scene);
    root.scale.setScalar(flock ? 0.55 + i * 0.025 : 0.73);
    ellipsoid(root, white, 0, 0.015, 0.015, 0.086, 0.077, 0.27);
    ellipsoid(root, white, 0, 0.052, 0.25, 0.051, 0.056, 0.088);
    ellipsoid(root, beak, 0, 0.034, 0.33, 0.021, 0.016, 0.059);
    const tail = ellipsoid(root, shadow, 0, 0.029, -0.268, 0.076, 0.022, 0.131);
    tail.rotation.x = -0.14;
    consolidate(ctx, root);

    const wings = [];
    for (const side of [-1, 1]) {
      const anchor = group(root, side * 0.055, 0.028, 0.005);
      anchor.scale.x = side;
      const tip = group(anchor, 0.386, 0.008, 0.023);
      surface(anchor, primary, feathers).castShadow = false;
      surface(tip, outer, feathers).castShadow = false;
      wings.push({ anchor, tip });
    }
    ctx.animate(t => {
      const phase = t * (flock ? 0.134 : 0.178) + i * (flock ? 0.16 : 2.11) + 1.7;
      const r = flock ? 14.6 + i * 0.38 : 9.3;
      root.position.set(18.75 + Math.sin(phase) * (flock ? 6.9 : 6.1), 3.15 + i * 0.42 + Math.sin(phase * 2.03 + i) * 0.74, -9.3 + Math.cos(phase) * r - i * 0.73);
      root.rotation.y = Math.atan2(Math.cos(phase) * (flock ? 6.9 : 6.1), -Math.sin(phase) * r);
      root.rotation.z = 0.05 + Math.sin(phase) * 0.15;
      const glide = Math.pow(Math.max(0, Math.sin(t * 0.76 + i * 1.55)), 2);
      const flap = 0.16 + Math.sin(t * 12.6 + i * 1.5) * 0.48 * glide;
      wings.forEach(({ anchor, tip }, side) => {
        anchor.rotation.z = (side ? 1 : -1) * flap;
        tip.rotation.z = -0.16 + Math.sin(t * 12.6 + i * 1.5 - 0.72) * 0.34 * glide;
      });
    });
  }
}

function butterflies(ctx) {
  const velvet = ctx.mat('#52443a', { roughness: 0.83 });
  const patterns = [
    ['#574b3c', '#af805c', '#edc857', '#9d6e47', '#dec884', '#e7aa55', '#7f6047', '#7d5f40', '#d09345'],
    ['#493d4c', '#7b6b89', '#9ebcdf', '#728ab2', '#9eafd0', '#899ac6', '#85749a', '#554e69', '#a9c3df'],
    ['#614838', '#b77755', '#e6ac73', '#bc826d', '#efc18b', '#e9a278', '#af7a64', '#614d48', '#db8458'],
  ];
  const wingMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.78, vertexColors: true });
  const positions = [[-12.39, 11.58], [7.49, 11.55], [-5.56, 6.71]];
  for (let i = 0; i < positions.length; i++) {
    const root = group(ctx.scene);
    const wing = wingShape([[0, 0, -0.04], [0.035, 0, 0.094], [0.119, 0.005, 0.113], [0.148, -0.004, 0.067], [0.128, -0.007, 0.007], [0.112, 0.003, -0.021], [0.115, 0.011, -0.06], [0.072, 0.013, -0.081], [0.07, 0.014, 0.015]], [0, 1, 8, 1, 2, 8, 2, 3, 8, 3, 4, 8, 4, 5, 8, 5, 6, 8, 6, 7, 8, 7, 0, 8], patterns[i]);
    const left = surface(root, wing, wingMat);
    left.scale.x = -1;
    const right = surface(root, wing, wingMat);
    const body = ellipsoid(root, velvet, 0, 0, 0.023, 0.012, 0.016, 0.073);
    [left, right, body].forEach(part => { part.castShadow = false; });
    ctx.animate(t => {
      const phase = t * (0.8 + i * 0.09) + i * 2.17;
      root.position.set(positions[i][0] + Math.sin(phase) * (0.58 + i * 0.14) + Math.sin(phase * 2.35) * 0.125, 0.66 + Math.sin(phase * 1.55 + i) * 0.22 + Math.sin(t * 6.4) * 0.039, positions[i][1] + Math.cos(phase) * (0.75 + i * 0.1));
      root.rotation.y = Math.atan2(Math.cos(phase), -Math.sin(phase));
      root.rotation.x = 0.14 * Math.cos(phase * 1.55 + i);
      const flap = 0.28 + 0.81 * Math.sin(t * (27.2 + i * 1.17) + i * 1.8);
      left.rotation.z = -flap;
      right.rotation.z = flap;
    });
  }
}

function chimneySmoke(ctx) {
  const size = 48;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const s = x / (size - 1) * 2 - 1;
      const t = y / (size - 1) * 2 - 1;
      const swirl = 0.22 * Math.sin(s * 7 + 2.7 * t) + 0.13 * Math.cos(s * 9 - t * 6) + 0.08 * Math.sin(s * 11 + t * 9);
      const alpha = Math.pow(Math.max(0, 1 - s * s - t * t), 2.4) * (0.74 + swirl);
      const index = (x + size * y) * 4;
      pixels.set([255, 255, 255, Math.round(255 * alpha)], index);
    }
  }
  const cloud = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  cloud.minFilter = THREE.LinearFilter;
  cloud.magFilter = THREE.LinearFilter;
  cloud.needsUpdate = true;
  const chimneys = [[-11.52, 9.39, 2.04, 0.23], [2.72, 9.04, -4.83, 0.14]];
  chimneys.forEach(([x, y, z, opacity], chimney) => {
    for (let i = 0; i < 7; i++) {
      const material = new THREE.SpriteMaterial({ map: cloud, color: '#e6ded0', depthWrite: false, transparent: true });
      const puff = new THREE.Sprite(material);
      ctx.scene.add(puff);
      ctx.animate(t => {
        const age = (t * (0.115 + 0.018 * chimney) + i / 7) % 1;
        puff.position.set(x + age * age * 1.73, y + age * 2.56 + 0.11, z - age * 0.7 + age * Math.sin(age * 3.6 + i * 0.7 + chimney) * 0.23);
        const diameter = 0.24 + age * 1.47;
        puff.scale.set(diameter, diameter * 0.77, diameter);
        material.opacity = opacity * Math.sin(Math.PI * age) * (1.1 - age * 0.49);
        material.rotation = i * 1.8 + age * 0.54;
      });
    }
  });
}

export function buildGarden(ctx) {
  plantings(ctx, ctx.rng(21243));
  boat(ctx, { x: 21.1, z: -9.1, length: 3.2, width: 0.66, yaw: 0.78, accent: '#b5664c', phase: 1.07, mast: false });
  boat(ctx, { x: 16.7, z: -7.8, length: 3.52, width: 0.68, yaw: 0.38, accent: '#ac9d6f', phase: 2.77, mast: true });
  boat(ctx, { x: 12.74, z: 16.91, length: 2.57, width: 0.54, yaw: 1.53, accent: '#536c66', phase: 4.78, mast: false, tied: true });
  birds(ctx);
  butterflies(ctx);
  chimneySmoke(ctx);
}
