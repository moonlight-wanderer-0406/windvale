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

function oldTree(ctx, rnd) {
  const root = group(ctx.scene, -14.05, -0.03, 10.15);
  const wood = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.97 });
  const barkBase = color('#735b40');
  const barkLight = color('#a38661');
  const barkDark = color('#4d4131');
  const moss = color('#82844b');
  const leafMaterial = windMaterial(ctx, 0.117);
  const leaves = [];
  const greenery = ['#546838', '#647a3d', '#7b8842', '#839750', '#9ba253', '#abb869', '#536c42', '#6b8652'].map(color);
  const barkBatch = ctx.batch(root);

  function grow(coords, radii, rings, sides) {
    const geometry = taperedTube(coords, radii, rings, sides, (t, angle, p) => {
      const vein = Math.sin(7 * angle + 4.5 * t) + 0.65 * Math.sin(13 * angle - t * 11);
      const facing = 0.5 + 0.5 * Math.sin(angle + 0.5);
      const shade = barkBase.clone().lerp(vein > 0 ? barkLight : barkDark, Math.abs(vein) * 0.27 + facing * 0.11);
      const mossCoverage = Math.max(0, 1 - p.y * 0.38) * (0.55 + 0.4 * Math.sin(p.x * 8 + angle * 3));
      return shade.lerp(moss, Math.max(0, mossCoverage) * 0.75);
    });
    barkBatch.add(geometry, wood);
  }

  grow([v(0, -0.22, 0), v(-0.23, 1.3, 0.03), v(-0.39, 2.78, -0.16), v(-0.16, 4.25, -0.24), v(0.11, 5.53, -0.3), v(0.26, 6.88, -0.52)], [0.73, 0.52, 0.46, 0.34, 0.24, 0.045], 24, 17);
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8 + rnd() * 0.3;
    const s = 1.02 + rnd() * 0.84;
    grow([v(Math.cos(a) * 0.06, 0.58 + rnd() * 0.16, Math.sin(a) * 0.06), v(Math.cos(a) * 0.53, 0.2, Math.sin(a) * 0.55), v(Math.cos(a) * s, -0.095, Math.sin(a) * s)], [0.23 + rnd() * 0.1, 0.16, 0.008], 8, 8);
  }

  const boughs = [
    [[-0.35, 2.65, -0.15], [-1.52, 4.1, 0.16], [-3.78, 5.37, 0.85], [-5.04, 6.26, 0.42]],
    [[-0.36, 3.26, -0.17], [-0.75, 4.4, 1.63], [-1.92, 5.67, 3], [-2.55, 6.86, 3.6]],
    [[-0.2, 3.89, -0.21], [0.65, 5.1, -1.33], [2.14, 6.5, -2.47], [3.7, 7.12, -2.68]],
    [[-0.05, 4.37, -0.28], [0.64, 5.69, 0.65], [1.84, 7.01, 1.56], [3.43, 7.82, 1.88]],
    [[0.11, 5.37, -0.35], [-1.18, 6.55, -1.34], [-2.25, 7.78, -2.16], [-3.58, 8.29, -2.39]],
    [[0.23, 5.8, -0.49], [0.41, 7.02, -0.54], [-0.35, 8.55, -0.15], [-0.03, 9.75, 0.02]],
    [[0.07, 5.31, -0.31], [0.91, 7.57, 0.65], [3.04, 9.17, 1.24], [5.46, 9.96, 2.46], [8.02, 10.72, 2.92], [10.72, 10.56, 2.23]],
  ];

  function cluster(center, width, depth, height, count) {
    const hue = Math.floor(rnd() * greenery.length);
    for (let i = 0; i < count; i++) {
      const azimuth = rnd() * tau;
      const latitude = 2 * rnd() - 1;
      const radius = Math.pow(rnd(), 0.49);
      const span = Math.sqrt(1 - latitude * latitude) * radius;
      const position = center.clone().add(v(Math.cos(azimuth) * width * span, latitude * height * radius, Math.sin(azimuth) * depth * span));
      const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.51) * 2.15, rnd() * tau, (rnd() - 0.5) * 1.62));
      const size = 0.15 + rnd() * 0.25;
      const summer = greenery[(hue + Math.floor(rnd() * 5)) % greenery.length].clone();
      summer.multiplyScalar(0.71 + 0.28 * rnd() + 0.17 * (latitude + 1));
      leaves.push({ position, rotation, scale: v(size * (0.85 + rnd() * 0.82), size, size), tint: summer });
    }
  }

  for (const coords of boughs) {
    const points = coords.map(coord => v(...coord));
    grow(points, [0.38, 0.27, 0.14, 0.014], 15, 12);
    const curve = new THREE.CatmullRomCurve3(points);
    for (let i = 0; i < 11; i++) {
      const phase = 0.34 + i / 16;
      const joint = curve.getPointAt(phase);
      const azimuth = (i * 2.39) % tau + rnd() * 0.5;
      const distance = 0.64 + 1.51 * rnd();
      const tip = joint.clone().add(v(Math.cos(azimuth) * distance, 0.34 + rnd() * 1.05, Math.sin(azimuth) * distance));
      const middle = joint.clone().lerp(tip, 0.54).add(v(0, 0.02 + rnd() * 0.22, 0));
      grow([joint, middle, tip], [0.09 * (1.14 - phase), 0.037, 0.005], 6, 7);
      cluster(tip, 0.83 + rnd() * 0.65, 0.72 + rnd() * 0.69, 0.47 + rnd() * 0.52, 85);
      cluster(middle, 0.55 + rnd() * 0.35, 0.56 + rnd() * 0.36, 0.38 + rnd() * 0.3, 25);
    }
  }
  barkBatch.flush();
  instancer(root, leafGeometry(), leafMaterial, leaves, true);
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

function dressSkirt() {
  const rings = [[0.17, 0.37, 0.11, -0.03], [0.2, 0.21, 0.17, 0.023], [0.251, 0.11, 0.24, 0.124], [0.298, -0.044, 0.19, 0.258]];
  const positions = [];
  const indices = [];
  const segments = 36;
  rings.forEach(([width, height, depth, forward], row) => {
    for (let i = 0; i <= segments; i++) {
      const a = i * tau / segments;
      const folds = (0.042 * Math.sin(a * 14 + height * 7) + 0.022 * Math.sin(a * 5)) * row / 3;
      positions.push(Math.cos(a) * (width + folds), height + folds * 0.39, Math.sin(a) * (depth + folds) + forward);
      if (row === rings.length - 1 || i === segments) continue;
      const j = row * (segments + 1) + i;
      indices.push(j, j + 1, j + segments + 1, j + 1, j + segments + 2, j + segments + 1);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function hairCap() {
  const positions = [];
  const indices = [];
  const colors = [];
  const dark = color('#47342c');
  const top = color('#725043');
  const rows = 17;
  const columns = 32;
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= columns; col++) {
      const a = col * tau / columns;
      const front = (Math.sin(a) + 1) * 0.5;
      const length = 1.01 + 1.53 * (1 - Math.pow(front, 1.68)) + 0.1 * Math.cos(a * 6);
      const t = length * Math.max(0.001, row / rows);
      const lock = 1 + 0.052 * Math.sin(13 * a + t * 5);
      const c = dark.clone().lerp(top, 0.38 + 0.24 * Math.cos(a - 0.56) + 0.17 * Math.cos(13 * a + t * 5));
      positions.push(0.192 * Math.sin(t) * Math.cos(a) * lock, 0.22 * Math.cos(t) + 0.024, 0.188 * Math.sin(t) * Math.sin(a) * lock - 0.017);
      colors.push(c.r, c.g, c.b);
      if (row === rows || col === columns) continue;
      const j = row * (columns + 1) + col;
      indices.push(j, j + 1, j + columns + 1, j + 1, j + columns + 2, j + columns + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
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

function girl(ctx) {
  const root = group(ctx.scene, 10.77, 0.803, 7.42);
  root.name = 'Girl on the river wall';
  root.rotation.y = 1.29;
  const skin = ctx.mat('#e4aa86', { roughness: 0.79 });
  const rosy = ctx.mat('#ca8876', { roughness: 0.9 });
  const sleeve = ctx.mat('#e0b269', { roughness: 0.94 });
  const dress = ctx.mat('#6e9393', { roughness: 0.87, side: THREE.DoubleSide });
  const trim = ctx.mat('#aec0ac', { roughness: 0.9 });
  const linen = ctx.mat('#f2e3c7', { roughness: 0.91 });
  const slipper = ctx.mat('#6e4638', { roughness: 0.79 });
  const ink = ctx.mat('#342827', { roughness: 0.51 });
  const hair = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.87 });
  const lockDark = ctx.mat('#4d342a', { roughness: 0.89 });
  const lockLight = ctx.mat('#67463a', { roughness: 0.87 });
  const ribbonRed = ctx.mat('#b05c4d', { roughness: 0.91 });

  ellipsoid(root, dress, 0, 0.26, -0.055, 0.193, 0.23, 0.141);
  ellipsoid(root, sleeve, 0, 0.445, -0.053, 0.194, 0.228, 0.117);
  ellipsoid(root, dress, 0, 0.402, 0.029, 0.132, 0.181, 0.073);
  ellipsoid(root, skin, 0, 0.69, -0.028, 0.06, 0.119, 0.059);
  for (const sign of [-1, 1]) {
    const collar = ellipsoid(root, linen, sign * 0.066, 0.616, 0.05, 0.076, 0.04, 0.053);
    collar.rotation.z = -0.38 * sign;
    branch(root, dress, [[sign * 0.129, 0.587, 0.012], [sign * 0.113, 0.47, 0.072], [sign * 0.12, 0.365, 0.098]], [0.027, 0.024, 0.023], 7, 8);
    for (const y of [0.42, 0.365]) ellipsoid(root, trim, sign * 0.086, y, 0.106, 0.014, 0.014, 0.009);

    branch(root, sleeve, [[sign * 0.162, 0.575, -0.042], [sign * 0.211, 0.406, 0.022], [sign * 0.193, 0.298, 0.137], [sign * 0.109, 0.256, 0.249]], [0.082, 0.062, 0.052, 0.037], 11, 10);
    ellipsoid(root, sleeve, sign * 0.158, 0.562, -0.047, 0.074, 0.082, 0.072);
    const cuff = ellipsoid(root, linen, sign * 0.108, 0.255, 0.244, 0.043, 0.039, 0.048);
    cuff.rotation.y = sign * -0.46;
    const hand = ellipsoid(root, skin, sign * 0.064, 0.248, 0.283, 0.049, 0.029, 0.073);
    hand.rotation.y = sign * -0.48;

    const extra = sign * 0.023;
    branch(root, linen, [[sign * 0.126, 0.055, 0.33], [sign * 0.128, -0.163, 0.414 + extra], [sign * 0.109, -0.499, 0.454 + extra]], [0.071, 0.059, 0.039], 12, 10);
    const shoe = ellipsoid(root, slipper, sign * 0.106, -0.536, 0.519 + extra, 0.072, 0.054, 0.123);
    shoe.rotation.x = 0.13;
    ellipsoid(root, slipper, sign * 0.105, -0.575, 0.523 + extra, 0.069, 0.021, 0.12);
    ellipsoid(root, linen, sign * 0.106, -0.501, 0.486 + extra, 0.045, 0.017, 0.049);
  }

  const skirt = group(root, 0, 0.033, 0.008);
  surface(skirt, dressSkirt(), dress);
  ellipsoid(skirt, dress, 0, 0.045, 0.06, 0.233, 0.08, 0.176);
  const hem = [];
  for (let i = 0; i <= 38; i++) {
    const a = i * tau / 38;
    const fold = 0.042 * Math.sin(a * 14 - 0.044 * 7) + 0.022 * Math.sin(a * 5);
    hem.push([Math.cos(a) * (0.3 + fold), -0.038 + fold * 0.39, 0.258 + Math.sin(a) * (0.195 + fold)]);
  }
  branch(skirt, trim, hem, [0.013, 0.013], 96, 6);
  consolidate(ctx, skirt);

  const head = group(root, 0.005, 0.875, 0.012);
  head.rotation.x = 0.07;
  ellipsoid(head, skin, 0, -0.002, 0.008, 0.167, 0.205, 0.154);
  ellipsoid(head, skin, 0, -0.086, 0.052, 0.145, 0.112, 0.113);
  ellipsoid(head, skin, 0, -0.043, 0.159, 0.025, 0.032, 0.031);
  ellipsoid(head, rosy, 0, -0.103, 0.165, 0.032, 0.008, 0.006);
  for (const side of [-1, 1]) {
    ellipsoid(head, skin, side * 0.165, -0.043, -0.001, 0.028, 0.045, 0.032);
    ellipsoid(head, rosy, side * 0.165, -0.047, 0.022, 0.016, 0.026, 0.011);
    const eye = group(head, side * 0.064, -0.011, 0.147);
    eye.rotation.y = side * 0.25;
    ellipsoid(eye, linen, 0, 0, 0, 0.034, 0.022, 0.011);
    ellipsoid(eye, ink, side * 0.009, -0.002, 0.008, 0.015, 0.021, 0.006);
    ellipsoid(eye, linen, side * 0.007 + 0.005, 0.007, 0.013, 0.006, 0.006, 0.003);
    branch(eye, lockDark, [[-0.032, 0.003, 0.001], [-0.014, 0.02, 0.007], [0.017, 0.018, 0.005], [0.032, 0.005, -0.001]], [0.003, 0.004, 0.004, 0.002], 7, 6);
    branch(eye, lockLight, [[-0.03, 0.043, -0.007], [-0.012, 0.05, -0.006], [0.018, 0.047, -0.006], [0.031, 0.04, -0.009]], [0.004, 0.005, 0.005, 0.001], 7, 6);
    consolidate(ctx, eye);
  }

  surface(head, hairCap(), hair);
  for (let i = 0; i < 5; i++) {
    const offset = i * 0.044;
    branch(head, i % 2 ? lockDark : lockLight, [[-0.04 + offset * 0.42, 0.198, 0.07], [-0.094 + offset, 0.161, 0.139], [-0.134 + offset, 0.101, 0.139], [-0.143 + offset, 0.068 + i * 0.012, 0.132]], [0.034, 0.036, 0.022, 0.001], 9, 8);
  }
  const hairEnds = [];
  for (const side of [-1, 1]) {
    const wisp = group(head, side * 0.15, 0.006, 0.038);
    branch(wisp, lockDark, [[0, 0.061, 0], [side * 0.02, -0.02, 0.015], [side * 0.002, -0.108, 0.032], [side * -0.028, -0.15, 0.061]], [0.029, 0.033, 0.019, 0.001], 10, 8);
    hairEnds.push(wisp);
  }

  const tie = group(head, -0.023, -0.099, -0.17);
  const leftBow = ellipsoid(tie, ribbonRed, -0.044, 0.01, 0, 0.059, 0.029, 0.017);
  leftBow.rotation.z = -0.42;
  const rightBow = ellipsoid(tie, ribbonRed, 0.042, 0.008, -0.006, 0.054, 0.03, 0.022);
  rightBow.rotation.z = 0.36;
  ellipsoid(tie, ribbonRed, 0, 0, -0.018, 0.022, 0.022, 0.017);
  branch(tie, ribbonRed, [[-0.02, -0.006, -0.011], [-0.054, -0.044, -0.012], [-0.074, -0.092, 0.008]], [0.019, 0.022, 0.015], 6, 7);
  branch(tie, ribbonRed, [[0.012, -0.009, -0.008], [0.037, -0.054, -0.012], [0.052, -0.088, 0.014]], [0.021, 0.02, 0.012], 6, 7);
  consolidate(ctx, tie);
  consolidate(ctx, head);
  consolidate(ctx, root);

  ctx.animate(t => {
    hairEnds[0].rotation.z = Math.sin(t * 1.43 + 0.4) * 0.071;
    hairEnds[1].rotation.z = Math.sin(t * 1.19 + 1.6) * 0.063;
    skirt.rotation.y = Math.sin(t * 1.77) * 0.012;
    tie.rotation.x = Math.sin(t * 1.44 + 0.8) * 0.15;
  });
}

function blackCat(ctx) {
  const root = group(ctx.scene, 10.79, 0.79, 8.53);
  root.name = 'Black cat';
  root.rotation.y = 1.18;
  const coat = ctx.mat('#252729', { roughness: 0.89 });
  const sunCoat = ctx.mat('#343438', { roughness: 0.86 });
  const nose = ctx.mat('#5b4447', { roughness: 0.52 });
  const earPink = ctx.mat('#625057', { roughness: 0.93 });
  const eyes = ctx.mat('#baa367', { roughness: 0.46 });
  const whisker = ctx.mat('#8b7d70', { roughness: 0.8 });
  ellipsoid(root, coat, 0, 0.151, -0.057, 0.13, 0.155, 0.223);
  ellipsoid(root, sunCoat, 0, 0.201, 0.055, 0.109, 0.141, 0.151);
  for (const side of [-1, 1]) {
    ellipsoid(root, coat, side * 0.073, 0.113, -0.104, 0.078, 0.101, 0.134);
    ellipsoid(root, coat, side * 0.074, 0.105, 0.145, 0.038, 0.086, 0.044);
    ellipsoid(root, sunCoat, side * 0.074, 0.038, 0.17, 0.047, 0.036, 0.063);
  }
  const head = group(root, 0, 0.303, 0.132);
  ellipsoid(head, coat, 0, 0.014, 0.004, 0.129, 0.112, 0.119);
  ellipsoid(head, sunCoat, 0, -0.035, 0.077, 0.086, 0.055, 0.075);
  ellipsoid(head, nose, 0, -0.027, 0.145, 0.029, 0.016, 0.018);
  for (const side of [-1, 1]) {
    const ear = branch(head, coat, [[side * 0.076, 0.058, -0.026], [side * 0.096, 0.109, -0.02], [side * 0.125, 0.182, -0.018]], [0.064, 0.045, 0.002], 9, 8);
    ear.scale.z = 0.76;
    const inner = branch(head, earPink, [[side * 0.088, 0.094, 0.009], [side * 0.104, 0.131, 0.013], [side * 0.122, 0.167, -0.002]], [0.024, 0.017, 0.001], 6, 7);
    inner.scale.z = 0.79;
    const eye = ellipsoid(head, eyes, side * 0.062, 0.009, 0.107, 0.031, 0.023, 0.011);
    eye.rotation.y = side * 0.46;
    ellipsoid(head, coat, side * 0.057, 0.009, 0.117, 0.007, 0.019, 0.009);
    for (let i = 0; i < 3; i++) {
      branch(head, whisker, [[side * 0.042, -0.04, 0.135], [side * 0.127, -0.042 - i * 0.01, 0.134], [side * (0.205 - i * 0.013), -0.027 - i * 0.027, 0.102]], [0.003, 0.002, 0.001], 6, 5);
    }
  }
  const tail = group(root, 0, 0.104, -0.223);
  const tailTip = group(tail, -0.117, 0.215, -0.206);
  branch(tail, coat, [[0, 0, 0.044], [-0.065, 0.062, -0.106], [-0.103, 0.142, -0.167], [-0.117, 0.221, -0.207]], [0.037, 0.035, 0.033, 0.032], 12, 9);
  branch(tailTip, coat, [[0, -0.009, 0.006], [-0.036, 0.079, -0.04], [-0.089, 0.114, -0.027], [-0.118, 0.103, 0.011]], [0.031, 0.028, 0.021, 0.003], 10, 9);
  consolidate(ctx, root);
  consolidate(ctx, head);

  ctx.animate(t => {
    const flick = Math.pow(Math.max(0, Math.sin(t * 0.5 + 1.1)), 9);
    tail.rotation.y = Math.sin(t * 1.3) * (0.046 + 0.24 * flick);
    tailTip.rotation.x = Math.sin(t * 2.8 + 0.7) * (0.08 + 0.29 * flick);
    head.rotation.x = -0.09 - 0.18 * Math.pow(Math.max(0, Math.sin(t * 0.41 + 1.8)), 8);
    head.rotation.y = Math.sin(t * 0.59) * 0.19;
  });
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
  const wake = ctx.addWake(x, z, length * 0.54);
  ctx.animate(t => {
    const sway = t * 0.65 + phase;
    const bow = ctx.waterHeight(x + Math.sin(yaw) * length * 0.36, z + Math.cos(yaw) * length * 0.36, t);
    const stern = ctx.waterHeight(x - Math.sin(yaw) * length * 0.36, z - Math.cos(yaw) * length * 0.36, t);
    const slack = tied ? 0.68 : 1;
    root.position.x = x + Math.sin(sway) * 0.118 * slack;
    root.position.z = z + Math.cos(sway * 0.7) * 0.11 * slack;
    root.position.y = (bow + stern) * 0.5 + Math.sin(sway * 1.43) * 0.026;
    root.rotation.y = yaw + Math.sin(sway * 0.72) * 0.043;
    root.rotation.x = Math.atan2(stern - bow, length * 0.72) + Math.cos(sway) * 0.019;
    root.rotation.z = Math.sin(sway * 1.17) * 0.046;
    wake.x = root.position.x;
    wake.y = root.position.z;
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
  const chimneys = [[-12.8, 8.63, 2.09, 0.26], [2.29, 8.29, -4.06, 0.14]];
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
  oldTree(ctx, ctx.rng(8187));
  plantings(ctx, ctx.rng(21243));
  girl(ctx);
  blackCat(ctx);
  boat(ctx, { x: 21.1, z: -9.1, length: 3.2, width: 0.66, yaw: 0.78, accent: '#b5664c', phase: 1.07, mast: false });
  boat(ctx, { x: 16.7, z: -7.8, length: 3.52, width: 0.68, yaw: 0.38, accent: '#ac9d6f', phase: 2.77, mast: true });
  boat(ctx, { x: 12.74, z: 16.91, length: 2.57, width: 0.54, yaw: 1.53, accent: '#536c66', phase: 4.78, mast: false, tied: true });
  birds(ctx);
  butterflies(ctx);
  chimneySmoke(ctx);
}
