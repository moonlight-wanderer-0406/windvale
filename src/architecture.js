const tau = Math.PI * 2;

function limewash(THREE, random, type) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(128, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const mottling = Math.sin(x * .41 + Math.sin(y * .19) * 1.9) * 3
        + Math.cos(y * .33 + Math.sin(x * .13)) * 5;
      const wear = type === 'plaster' ? 19 * (y / 128) ** 5 : 0;
      const grain = type === 'wood' ? Math.sin(x * 2.2 + Math.sin(y * .09)) * 11 : 6;
      const tone = 233 + mottling + (random() - .5) * 17 + grain - wear;
      const index = (y * 128 + x) * 4;
      pixels.data[index] = tone + 5;
      pixels.data[index + 1] = tone + 2;
      pixels.data[index + 2] = tone - 5;
      pixels.data[index + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function surface(THREE, across, down, point) {
  const xyz = [];
  const uv = [];
  const triangles = [];
  for (let j = 0; j <= down; j++) {
    for (let i = 0; i <= across; i++) {
      xyz.push(...point(i / across, j / down));
      uv.push(i / across, 1 - j / down);
      if (i === across || j === down) continue;
      const a = j * (across + 1) + i;
      const b = a + across + 1;
      triangles.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
}

export function buildArchitecture(ctx) {
  const { THREE, scene, batch, mesh, mat, rng, animate } = ctx;
  const random = rng(65091);
  const stage = new THREE.Group();
  stage.name = 'Windvale town buildings';
  scene.add(stage);
  const baked = batch(stage);
  const cube = new THREE.BoxGeometry();
  const orb = new THREE.SphereGeometry(1, 10, 6);
  const foot = new THREE.CylinderGeometry(1, .74, 1, 12);
  const leaf = new THREE.SphereGeometry(1, 6, 4);
  const whitewash = limewash(THREE, random, 'plaster');
  const woodgrain = limewash(THREE, random, 'wood');
  const stucco = color => mat(color, { map: whitewash, roughness: .96 });
  const timber = color => mat(color, { map: woodgrain, roughness: .84 });
  const twoSided = { side: THREE.DoubleSide };
  const plaster = [0xf3d8ab, 0xeec59e, 0xf0dfb8, 0xf0bd9b, 0xced3ae, 0xe4cb99].map(stucco);
  const stone = [0xb7a282, 0xb6a58c, 0xc5b194, 0xaa967d, 0xc8bba0, 0xb39d80, 0xacaa8d].map(stucco);
  const mortar = stucco(0x8e816a);
  const cream = stucco(0xf2dfb7);
  const shadow = mat(0x3a312e, { roughness: 1 });
  const oak = timber(0x744a32);
  const cedar = timber(0xa16a42);
  const darkWood = timber(0x583e35);
  const paintedSage = timber(0x588477);
  const paintedPine = timber(0x34615a);
  const paintedRed = timber(0x804d41);
  const copper = mat(0x40675e, { roughness: .57, metalness: .12 });
  const iron = mat(0x483d32, { roughness: .7, metalness: .12 });
  const brass = mat(0xb38949, { roughness: .46, metalness: .2 });
  const clearGlass = [mat(0x738f84, { roughness: .26 }), mat(0x879b82, { roughness: .34 }), mat(0x667a71, { roughness: .27 })];
  const greenGlass = [mat(0x659c7e, { roughness: .27 }), mat(0x78a98a, { roughness: .3 }), mat(0x4f8472, { roughness: .27 })];
  const glint = mat(0xaec1a1, { roughness: .38 });
  const lamp = mat(0xf9cf7c, { roughness: .72, emissive: 0xc48643, emissiveIntensity: .3 });
  const displayLight = mat(0xf3ca87, { roughness: .8, emissive: 0xf3a753, emissiveIntensity: .27 });
  const displayBacking = mat(0x5e6556, { roughness: .91, emissive: 0xb67843, emissiveIntensity: .11 });
  const terracotta = stucco(0xc37b55);
  const soil = stucco(0x6e5438);
  const greenery = [0x748b49, 0x56743e, 0x93aa53, 0x73874b].map(color => mat(color, { roughness: .91 }));
  const blooms = [0xfae6ad, 0xc86d63, 0xefad9e, 0xd99a58, 0xe5d2a2].map(color => mat(color, { roughness: .84 }));
  const breads = [0xdca461, 0xb9753e, 0xe8b776].map(stucco);
  const tiles = [
    [0xab5d48, 0xb96951, 0xa35b49, 0xc0775a, 0xaf654e, 0x9a5744],
    [0x507e73, 0x588579, 0x638977, 0x527769, 0x71917e, 0x4a7468],
    [0x6f7e78, 0x788578, 0x657870, 0x82907e, 0x768782],
    [0x9d7252, 0xa37e5b, 0x98704e, 0xaa865e, 0x927557],
  ].map(palette => palette.map(color => mat(color, { map: whitewash, roughness: .86, ...twoSided })));
  const cloth = [0xa95048, 0xf1d9b1, 0xbac6ac, 0xcd8d73, 0xf0d8ac].map(color => mat(color, { roughness: .94, ...twoSided }));
  const fadedAwning = mat(0xb25a50, { roughness: .93, ...twoSided });
  const choice = values => values[Math.floor(random() * values.length)];

  function local(parent, x, y, z, turn = 0) {
    const sin = Math.sin(turn);
    const cos = Math.cos(turn);
    const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn);
    return {
      add(geo, material, position = [0, 0, 0], rotation = [0, 0, 0], scale) {
        const [px, py, pz] = position;
        const rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation));
        const angle = new THREE.Euler().setFromQuaternion(yaw.clone().multiply(rot));
        parent.add(geo, material, [x + px * cos + pz * sin, y + py, z - px * sin + pz * cos], [angle.x, angle.y, angle.z], scale);
      },
    };
  }

  const block = (target, w, h, d, x, y, z, material, rotation) => target.add(cube, material, [x, y, z], rotation, [w, h, d]);
  const ball = (target, w, h, d, x, y, z, material, rotation) => target.add(orb, material, [x, y, z], rotation, [w, h, d]);

  function beam(target, a, b, width, material, deep = width) {
    const start = new THREE.Vector3(...a);
    const end = new THREE.Vector3(...b);
    const axis = end.clone().sub(start);
    const angle = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize()));
    const center = start.clone().lerp(end, .5).toArray();
    target.add(cube, material, center, [angle.x, angle.y, angle.z], [width, axis.length(), deep]);
  }

  function pipe(target, values, r, material, segments = 12) {
    const points = values.map(value => new THREE.Vector3(...value));
    const curve = new THREE.CatmullRomCurve3(points);
    target.add(new THREE.TubeGeometry(curve, segments, r, 5, false), material);
  }

  function polygon(points, depth, bevel = 0) {
    const shape = new THREE.Shape();
    shape.moveTo(...points[0]);
    for (const point of points.slice(1)) shape.lineTo(...point);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, steps: 1, curveSegments: 8 }).translate(0, 0, -depth / 2);
  }

  function pitchedRoof(target, w, d, eaves, rise, palette, shoulder = .35) {
    const roofW = w + .74;
    const half = d / 2 + .48;
    const arc = (u, v) => {
      const distance = Math.abs(v);
      return eaves + rise * Math.max(0, 1 - distance) ** .88 + shoulder * Math.cos(u * Math.PI / 2) * (1 - .47 * distance) + .16 * distance ** 8;
    };
    const roofY = (x, z) => arc(x * 2 / roofW, z / half);
    const lining = surface(THREE, 18, 18, (u, v) => {
      const x = (u - .5) * roofW;
      const z = (v - .5) * half * 2;
      return [x, roofY(x, z) - .056, z];
    });
    target.add(lining, palette[0]);

    const rows = Math.ceil(half / .37);
    const cols = Math.ceil(roofW / .4);
    const dx = roofW / cols;
    for (const sign of [-1, 1]) {
      for (let row = 0; row < rows; row++) {
        const z0 = row * half / rows;
        const z1 = Math.min(half + .04, (row + 1.26) * half / rows);
        for (let col = -1; col < cols; col++) {
          const x0 = Math.max(-roofW / 2, -.5 * roofW + (col + row % 2 * .5) * dx);
          const x1 = Math.min(roofW / 2, -.5 * roofW + (col + 1 + row % 2 * .5) * dx - .014);
          if (x1 - x0 < .04) continue;
          const patch = surface(THREE, 3, 2, (u, v) => {
            const x = THREE.MathUtils.lerp(x0, x1, u);
            const z = sign * (THREE.MathUtils.lerp(z0, z1, v) - Math.sin(Math.PI * u) * .055 * v);
            const arch = Math.sin(Math.PI * u) * .041;
            return [x, roofY(x, z) + .038 + arch + .025 * v * v, z];
          });
          target.add(patch, choice(palette));
        }
      }
      const eave = Array.from({ length: 11 }, (_, i) => {
        const x = (i / 10 - .5) * roofW;
        return [x, roofY(x, sign * half) - .09, sign * half];
      });
      pipe(target, eave, .092, darkWood, 24);
      for (let x = -roofW / 2 + .27; x < roofW / 2; x += .48) {
        beam(target, [x, roofY(x, sign * half) - .22, sign * half], [x, roofY(x, sign * d / 2) - .2, sign * d / 2], .11, cedar);
      }
      const edge = Array.from({ length: 15 }, (_, i) => {
        const z = (i / 14 - .5) * half * 2;
        return [sign * (roofW / 2 + .025), roofY(sign * roofW / 2, z) - .045, z];
      });
      pipe(target, edge, .097, cedar, 26);
    }
    for (let x = -roofW / 2; x < roofW / 2; x += .34) {
      ball(target, .21, .094, .15, x + .16, roofY(x, 0) + .04, 0, choice(palette));
    }
  }

  function belt(target, w, d, y, material = darkWood, h = .14) {
    for (const sign of [-1, 1]) {
      block(target, w + .13, h, .16, 0, y, sign * d / 2, material);
      block(target, .16, h, d + .13, sign * w / 2, y, 0, material);
    }
  }

  function walls(target, w, d, h, rise, material, palette, frame = true) {
    block(target, w, h, d, 0, h / 2, 0, material);
    block(target, w + .16, .5, d + .16, 0, .25, 0, mortar);
    const gable = polygon([[-d / 2, 0], [d / 2, 0], [d * .26, rise * .51], [0, rise + .14], [-d * .26, rise * .51]], .23);
    for (const sign of [-1, 1]) {
      const end = local(target, sign * w / 2, h, 0, sign * Math.PI / 2);
      end.add(gable, material);
      for (let col = 0; col < w; col += .71) {
        block(target, Math.min(.68, w - col), .25, .18, -w / 2 + col + Math.min(.68, w - col) / 2, .21, sign * d / 2, choice(stone));
      }
      if (!frame) continue;
      for (const x of [-w / 2, w / 2]) {
        block(target, .14, h - .37, .17, x, h / 2 + .15, sign * d / 2, oak);
      }
      beam(end, [-d / 2, .03, .14], [0, rise + .06, .14], .16, darkWood);
      beam(end, [0, rise + .06, .14], [d / 2, .03, .14], .16, darkWood);
      beam(end, [0, .08, .14], [0, rise + .06, .14], .16, darkWood);
      beam(end, [-d * .3, .07, .14], [0, rise * .68, .14], .095, oak);
      beam(end, [d * .3, .07, .14], [0, rise * .68, .14], .095, oak);
    }
    belt(target, w, d, h - .02, oak, .2);
    pitchedRoof(target, w, d, h, rise, palette);
  }

  function panelWindow(target, x, y, z, w, h, options = {}) {
    const { trim = oak, pane = clearGlass, shutters = false, sash = true, flowers = false, turn = 0 } = options;
    const at = local(target, x, y, z, turn);
    block(at, w + .09, h + .09, .08, 0, 0, .035, shadow);
    block(at, w + .16, .16, .32, 0, -h / 2 - .06, .106, cream);
    const rows = sash ? 2 : 1;
    const columns = sash ? 2 : 1;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const vx = ((col + .5) / columns - .5) * w;
        const vy = ((row + .5) / rows - .5) * h;
        block(at, w / columns - .045, h / rows - .05, .028, vx, vy, .078, choice(pane));
        if (row === rows - 1) {
          block(at, Math.min(.19, w * .14), .017, .01, vx - w * .085, vy + h * .13, .097, glint, [0, 0, .49]);
        }
      }
    }
    for (const sign of [-1, 1]) {
      block(at, .098, h + .166, .14, sign * w / 2, 0, .131, trim);
      block(at, w + .105, .1, .14, 0, sign * h / 2, .131, trim);
      if (!shutters) continue;
      const sw = w * .31;
      const center = sign * (w / 2 + sw / 2 + .05);
      block(at, sw, h, .075, center, 0, .105, trim, [0, -sign * .09, 0]);
      for (let slat = -h / 2 + .12; slat < h / 2 - .055; slat += .103) {
        block(at, sw * .86, .042, .049, center, slat, .158, shutters, [.24, -sign * .09, 0]);
      }
      for (const row of [-1, 1]) {
        block(at, .09, .037, .028, sign * (w / 2 + .105), row * h * .33, .178, iron);
      }
    }
    if (sash) {
      block(at, .043, h, .11, 0, 0, .136, trim);
      block(at, w, .052, .11, 0, 0, .137, trim);
    }
    if (flowers) flowerBox(at, w + .1, -h / 2 - .13);
  }

  function flowerBox(target, width, height) {
    block(target, width, .2, .37, 0, height - .11, .31, cedar);
    block(target, width + .06, .06, .41, 0, height, .31, oak);
    block(target, width - .05, .06, .3, 0, height + .014, .31, soil);
    for (let x = -width / 2 + .11; x < width / 2 - .06; x += .125) {
      const stem = .13 + random() * .2;
      const z = .19 + random() * .23;
      target.add(leaf, choice(greenery), [x, height + stem * .35, z], [0, random() * tau, .52 - random() * 1.04], [.058, stem * .51, .041]);
      if (random() > .82) continue;
      petal(target, x, height + stem, z, .064 + random() * .024, choice(blooms));
    }
  }

  function petal(target, x, y, z, size, material) {
    for (let i = 0; i < 5; i++) {
      const angle = i / 5 * tau;
      const spread = size * .71;
      target.add(leaf, material, [x + Math.cos(angle) * spread, y, z + Math.sin(angle) * spread], [0, -angle, -.27], [size * .66, size * .16, size * .36]);
    }
    ball(target, size * .34, size * .28, size * .34, x, y + size * .023, z, blooms[3]);
  }

  function planter(target, x, y, z, scale = 1) {
    const at = local(target, x, y, z);
    at.add(foot, terracotta, [0, .23 * scale, 0], undefined, [.29 * scale, .46 * scale, .29 * scale]);
    at.add(foot, terracotta, [0, .448 * scale, 0], undefined, [.322 * scale, .095 * scale, .322 * scale]);
    at.add(foot, soil, [0, .48 * scale, 0], undefined, [.284 * scale, .018, .284 * scale]);
    for (let i = 0; i < 13; i++) {
      const angle = random() * tau;
      const r = random() * .26 * scale;
      const lx = Math.cos(angle) * r;
      const lz = Math.sin(angle) * r;
      const h = (.56 + random() * .3) * scale;
      target.add(leaf, choice(greenery), [x + lx, y + h * .91, z + lz], [0, -angle, -.6], [.063 * scale, .17 * scale, .038 * scale]);
      if (i % 3 !== 0) petal(at, lx, h + .06, lz, .065 * scale, choice(blooms));
    }
  }

  function door(target, x, z, w, h, paint, arched = true, turn = 0) {
    const at = local(target, x, .15, z, turn);
    const cap = arched ? .34 : .02;
    const outline = ([width, height, footY = 0]) => {
      const points = [[-width / 2, footY], [width / 2, footY]];
      for (let i = 0; i <= 8; i++) {
        const arc = i * Math.PI / 8;
        points.push([Math.cos(arc) * width / 2, height - cap + Math.sin(arc) * cap]);
      }
      return points;
    };
    at.add(polygon(outline([w + .24, h + .16]), .15, .027), darkWood, [0, 0, .075]);
    at.add(polygon(outline([w, h]), .057), paint, [0, 0, .174]);
    for (let lx = -w * .34; lx < w * .4; lx += w * .17) {
      block(at, .014, h - cap - .09, .009, lx, (h - cap) / 2 + .027, .209, darkWood);
    }
    block(at, w * .89, .095, .045, 0, h * .26, .217, paint);
    block(at, w * .89, .087, .045, 0, h * .72, .217, paint);
    ball(at, .046, .043, .048, w * .29, .87, .246, brass);
    block(at, w + .3, .14, .57, 0, -.095, .29, stone[4]);
    block(at, w + .19, .11, .42, 0, -.003, .196, stone[2]);
  }

  function ivy(target, x, y, z, height, lean, turn = 0) {
    const at = local(target, x, y, z, turn);
    const points = Array.from({ length: 11 }, (_, i) => [(i / 10) * lean + .21 * Math.sin(i * 1.25), i / 10 * height, .05 + Math.sin(i * .75) * .04]);
    pipe(at, points, .025, greenery[1], 24);
    for (let i = 0; i < 7; i++) {
      const [sx, sy, sz] = points[i + 2];
      const sign = i % 2 === 0 ? 1 : -1;
      const reach = (.28 + random() * .43) * sign;
      pipe(at, [[sx, sy, sz], [sx + reach * .62, sy + .15, sz + .065], [sx + reach, sy + .28, sz + .095]], .013, greenery[1], 6);
      for (let k = 0; k < 10; k++) {
        const spread = random();
        at.add(leaf, choice(greenery), [sx + reach * spread + (random() - .5) * .26, sy + .27 * spread + (random() - .5) * .4, sz + .12 + random() * .13], [random() * .75, .3 - random() * .75, (random() - .5) * 2.6], [.07 + random() * .083, .088 + random() * .12, .022]);
      }
    }
  }

  function chimney(target, x, y, z, h, palette) {
    block(target, .68, h, .62, x, y + h / 2, z, mortar);
    for (let j = 0; j < h; j += .17) {
      const level = y + j + .075;
      for (const sign of [-1, 1]) {
        const width = Math.min(.3, h - j + .19);
        block(target, width, .14, .068, x + sign * .158, level, z + .312, choice(palette));
        block(target, width, .14, .068, x + sign * .158, level, z - .312, choice(palette));
        block(target, .054, .14, width, x + .342, level, z + sign * .145, choice(palette));
        block(target, .054, .14, width, x - .342, level, z + sign * .145, choice(palette));
      }
    }
    block(target, .91, .145, .84, x, y + h, z, stone[3]);
    target.add(foot, terracotta, [x, y + h + .19, z], undefined, [.24, .3, .24]);
    target.add(foot, darkWood, [x, y + h + .349, z], undefined, [.2, .014, .2]);
  }

  function signMaterial(small) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = small ? 512 : 144;
    const p = canvas.getContext('2d');
    p.fillStyle = small ? '#405c53' : '#3f584a';
    p.fillRect(0, 0, canvas.width, canvas.height);
    for (let row = 2; row < canvas.height; row += 3) {
      p.fillStyle = random() > .52 ? 'rgba(255,225,167,.038)' : 'rgba(28,27,17,.05)';
      p.fillRect(0, row, canvas.width, 1);
    }
    p.strokeStyle = '#c9a76a';
    p.lineWidth = small ? 6 : 3;
    p.strokeRect(13, 13, canvas.width - 26, canvas.height - 26);
    p.textAlign = 'center';
    p.textBaseline = 'middle';
    p.fillStyle = '#f4e0ab';
    if (!small) {
      p.font = 'bold 41px Georgia, serif';
      p.fillText('LA MIE DU VENT', 256, 62);
      p.font = '15px Georgia, serif';
      p.fillText('B O U L A N G E R I E', 256, 101);
    }
    if (small) {
      p.save();
      p.translate(256, 209);
      p.rotate(-.72);
      p.fillStyle = '#d5a75f';
      p.beginPath();
      p.roundRect(-57, -117, 114, 234, 56);
      p.fill();
      p.lineWidth = 8;
      p.strokeStyle = '#f3dfa2';
      for (let y = -66; y < 80; y += 43) {
        p.beginPath();
        p.moveTo(-32, y + 10);
        p.quadraticCurveTo(0, y - 10, 43, y + 16);
        p.stroke();
      }
      p.restore();
      p.fillStyle = '#f4e0ab';
      p.font = 'bold 41px Georgia, serif';
      p.fillText('PAIN FRAIS', 256, 385);
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return mat(0xffffff, { map, roughness: .89 });
  }

  function bread(target, x, y, z, size, turn = 0) {
    const at = local(target, x, y, z, turn);
    ball(at, size * .61, size * .42, size * .36, 0, 0, 0, choice(breads), [0, 0, .07]);
    for (let n = -1; n <= 1; n++) {
      const px = n * size * .21;
      ball(at, size * .024, size * .036, size * .133, px, size * (.397 - Math.abs(n) * .022), 0, breads[2], [0, .47, 0]);
    }
  }

  function breadBasket(target, x, y, z, s, turn) {
    const at = local(target, x, y, z, turn);
    at.add(foot, cedar, [0, s * .133, 0], undefined, [s * .38, s * .27, s * .29]);
    for (let j = 0; j < 5; j++) {
      const y = s * (.04 + j * .051);
      const groove = new THREE.TorusGeometry(s * (.277 + .018 * j), s * .012, 5, 20);
      at.add(groove, j % 2 === 0 ? breads[1] : oak, [0, y, 0], [Math.PI / 2, 0, 0], [1.1, .84, 1]);
    }
    pipe(at, Array.from({ length: 9 }, (_, j) => {
      const a = j / 8 * Math.PI;
      return [Math.cos(a) * s * .35, (Math.sin(a) * .47 + .18) * s, 0];
    }), s * .025, cedar, 12);
    for (let i = 0; i < 5; i++) {
      bread(at, (random() - .5) * s * .39, s * (.29 + random() * .16), (random() - .5) * s * .27, s * (.24 + random() * .06), random() * tau);
    }
  }

  function awning(x, y, z, width) {
    const frame = new THREE.Group();
    frame.position.set(x, y, z);
    stage.add(frame);
    const sheets = batch(frame);
    const stripes = 14;
    const pitch = width / stripes;
    const canopy = (u, v) => {
      const ripple = Math.cos(u * stripes * tau) * .026 + Math.sin(u * 59) * .009;
      return [(u - .5) * width, -.52 * v - Math.sin(v * Math.PI) * .062 + ripple * Math.sin(v * 2.2), 1.22 * v];
    };
    for (let s = 0; s < stripes; s++) {
      const main = surface(THREE, 5, 8, (u, v) => canopy((s + u) / stripes, v));
      const hanging = surface(THREE, 8, 3, (u, v) => {
        const [x, y, z] = canopy((s + u) / stripes, 1);
        return [x, y - (.133 + Math.sin(u * Math.PI) * .105) * v, z + (1 - Math.cos(u * tau)) * .018 * v];
      });
      sheets.add(main, s % 2 ? fadedAwning : cloth[0]);
      sheets.add(hanging, s % 2 ? fadedAwning : cloth[0]);
      const at = local(baked, x, y, z);
      const along = (s - stripes / 2 + .5) * pitch;
      if (s === 0 || s === stripes - 1 || s === Math.round(stripes / 2)) {
        beam(at, [along, -.135, 0], [along, -.57, 1.22], .037, iron);
      }
    }
    beam(baked, [x - width / 2, y - .565, z + 1.206], [x + width / 2, y - .565, z + 1.206], .038, iron);
    sheets.flush();
    animate(time => {
      frame.rotation.x = .011 * Math.sin(time * 1.09) + .004 * Math.sin(time * 2.41 + 1.2);
    });
  }

  function lantern(target, x, y, z) {
    const at = local(target, x, y, z);
    pipe(at, [[0, .43, -.21], [0, .46, .08], [0, .42, .27], [0, .26, .31]], .026, iron, 12);
    block(at, .22, .29, .22, 0, 0, .3, lamp);
    block(at, .262, .05, .261, 0, -.169, .3, iron);
    at.add(foot, iron, [0, .185, .3], undefined, [.18, .09, .18]);
    ball(at, .05, .035, .05, 0, -.21, .3, brass);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        block(at, .026, .31, .026, sx * .12, 0, .3 + sz * .12, iron);
      }
    }
  }

  function bakery() {
    const at = local(baked, -11, 0, 3);
    const w = 6.6;
    const d = 5.7;
    walls(at, w, d, 5.33, 2.34, plaster[0], tiles[0]);
    belt(at, w, d, 3.33, oak, .14);
    belt(at, w, d, 3.4, cedar, .05);
    const front = d / 2;
    for (const x of [-2.15, .1, 2.1]) {
      panelWindow(at, x, 4.51, front, .91, 1.1, { trim: paintedPine, shutters: paintedSage, flowers: true });
      panelWindow(at, x, 4.15, -front, .79, .98, { trim: oak, shutters: cedar, turn: Math.PI });
    }
    for (const z of [-1.57, .35, 1.73]) {
      panelWindow(at, w / 2, 4.02, z, .81, 1.13, { trim: paintedPine, shutters: paintedSage, flowers: true, turn: Math.PI / 2 });
    }
    panelWindow(at, w / 2, 6.03, .07, .88, .85, { trim: oak, turn: Math.PI / 2 });
    panelWindow(at, w / 2, 1.96, -1.1, .99, 1.19, { trim: paintedPine, shutters: paintedSage, turn: Math.PI / 2 });
    panelWindow(at, -w / 2, 3.95, -.49, 1.01, 1.23, { trim: paintedPine, turn: -Math.PI / 2 });
    door(at, -2.12, front, 1.12, 2.32, paintedPine, true);
    door(at, .92, -front, 1.17, 2.26, cedar, true, Math.PI);
    const store = local(at, .69, 1.47, front);
    block(store, 3.62, 1.95, .125, 0, 0, .09, paintedPine);
    block(store, 3.34, 1.65, .091, 0, 0, .18, shadow);
    block(store, 3.18, 1.49, .055, 0, 0, .235, displayBacking);
    for (const y of [-.62, -.025, .46]) {
      block(store, 3.21, .068, .2, 0, y, .33, oak);
      for (let x = -1.38; x < 1.46; x += .26) {
        bread(store, x + (random() - .5) * .08, y + .125 + random() * .022, .39, .155 + random() * .072, random() * .5);
      }
    }
    for (const y of [-.064, .42, .785]) block(store, 2.98, .022, .036, 0, y, .321, displayLight);
    for (const x of [-1.659, -.588, .588, 1.659]) {
      block(store, .078, 1.73, .13, x, 0, .436, paintedPine);
    }
    for (const y of [-.82, .82]) {
      block(store, 3.54, .083, .18, 0, y, .427, cedar);
    }
    block(store, 3.77, .15, .42, 0, -.92, .23, stone[4]);
    for (const x of [-1.2, -.48, .36, 1.21]) {
      block(store, .31, .019, .008, x, .61, .48, glint, [0, 0, .56]);
      block(store, .17, .012, .008, x + .04, .57, .48, glint, [0, 0, .56]);
    }
    block(at, 3.51, .455, .08, .68, 3.365, front + .135, oak);
    at.add(new THREE.PlaneGeometry(3.42, .385), signMaterial(false), [.68, 3.365, front + .179]);
    awning(-11 - .16, 3.115, 3 + front + .115, 6.14);
    const hanging = local(at, w / 2 + .69, 2.8, 2.53, Math.PI / 2);
    block(hanging, .79, .79, .078, 0, 0, 0, oak, [0, 0, .024]);
    const enamel = signMaterial(true);
    hanging.add(new THREE.PlaneGeometry(.734, .734), enamel, [0, 0, .048], [0, 0, .024]);
    hanging.add(new THREE.PlaneGeometry(.734, .734), enamel, [0, 0, -.048], [0, Math.PI, -.024]);
    beam(hanging, [0, .58, -.69], [0, .58, .06], .068, iron);
    beam(hanging, [0, .58, 0], [0, .37, 0], .035, iron);
    lantern(at, -2.95, 2.26, front + .02);
    lantern(at, 2.78, 2.31, front + .02);
    planter(at, 3.07, .02, front + .47, .86);
    planter(at, -3.04, .02, front + .51, .73);
    planter(at, w / 2 + .36, .01, -1.99, 1.05);
    ivy(at, w / 2 + .11, .06, 2.11, 3.58, 1.27, Math.PI / 2);
    ivy(at, -3.14, .05, front + .12, 2.8, .44);
    breadBasket(at, 1.98, .036, front + 1.04, 1.02, .27);
    breadBasket(at, 2.75, .04, front + .88, .73, -.32);
    chimney(at, -1.8, 6.15, -.91, 2.1, tiles[0]);
  }

  function wedge(radius, inner, angle, height, bevel) {
    const points = [];
    for (let i = 0; i <= 4; i++) {
      const a = (-.5 + i / 4) * angle;
      points.push([radius * Math.cos(a), -radius * Math.sin(a)]);
    }
    for (let i = 4; i >= 0; i--) {
      const a = (-.5 + i / 4) * angle;
      points.push([inner * Math.cos(a), -inner * Math.sin(a)]);
    }
    return polygon(points, height, bevel).rotateX(-Math.PI / 2);
  }

  function tower() {
    const at = local(baked, -2, 0, -7);
    const rings = 21;
    const height = 8.4;
    const radius = 2.42;
    const narrowing = .19;
    at.add(new THREE.CylinderGeometry(radius - narrowing - .072, radius - .087, height, 48), mortar, [0, height / 2, 0]);
    for (let row = 0; row < rings; row++) {
      const r = radius - narrowing * (row / rings);
      const count = row < 12 ? 28 : 30;
      const sector = tau / count;
      const blocks = [.79, .92, 1].map((scale, i) => wedge(r + i * .018, r - .15, sector * scale - .015, height / rings - .053, .014));
      for (let i = 0; i < count; i++) {
        const angle = (i + row % 2 * .51) * sector + (random() - .5) * .016;
        const level = (row + .5) * height / rings + (random() - .5) * .024;
        at.add(choice(blocks), choice(stone), [0, level, 0], [0, angle, 0]);
      }
    }
    function ledge(y, r, deep, color) {
      at.add(new THREE.CylinderGeometry(r * .992, r, deep, 48), color, [0, y, 0]);
    }
    ledge(.21, 2.53, .28, stone[2]);
    ledge(.45, 2.47, .115, stone[4]);
    ledge(6.46, 2.34, .15, stone[2]);
    ledge(8.14, 2.41, .16, stone[4]);
    ledge(8.27, 2.49, .17, cedar);
    ledge(8.4, 2.57, .17, darkWood);
    for (let i = 0; i < 29; i++) {
      const theta = i / 29 * tau;
      const strut = local(at, Math.sin(theta) * 2.28, 7.9, Math.cos(theta) * 2.28, theta);
      block(strut, .14, .35, .19, 0, .03, 0, cedar, [.29, 0, 0]);
    }
    door(at, .12, radius + .02, 1.02, 2.45, paintedRed);
    lantern(at, .94, 2.54, radius - .09);
    planter(at, 1.03, .05, 2.53, .79);
    ivy(at, -1.21, .05, 2.087, 2.76, -.31, -.41);
    for (const [angle, level, width, paneH] of [[.32, 4.26, .52, 1.24], [1.47, 5.63, .62, 1.36], [2.8, 4.78, .53, 1.15], [4.48, 3.67, .51, 1.13], [-.67, 7.13, .65, .86], [.72, 7.14, .68, .92], [2.06, 7.12, .68, .92], [3.42, 7.12, .68, .92], [4.78, 7.12, .68, .92]]) {
      const r = radius - narrowing * (level / height);
      const x = Math.sin(angle) * r;
      const z = Math.cos(angle) * r;
      panelWindow(at, x, level, z, width, paneH, { trim: darkWood, turn: angle, sash: level > 6.8 });
      const lintel = local(at, x, level + paneH / 2, z, angle);
      for (let i = 0; i < 5; i++) {
        const arc = (.08 + .84 * i / 4) * Math.PI;
        block(lintel, .16, .18, .24, Math.cos(arc) * (width / 2 + .044), Math.sin(arc) * .19 + .02, .08, stone[4], [0, 0, arc - Math.PI / 2]);
      }
    }
    const galleryPoint = (theta, y, r) => [Math.sin(theta) * r, y, Math.cos(theta) * r];
    const galleryAngles = Array.from({ length: 19 }, (_, i) => -.97 + i * .123);
    for (let i = 0; i < galleryAngles.length; i++) {
      const arc = galleryAngles[i];
      const [x, y, z] = galleryPoint(arc, 3.67, 2.61);
      block(at, .35, .18, .66, x, y, z, i % 3 ? cedar : oak, [0, arc, 0]);
      if (i % 2) continue;
      beam(at, galleryPoint(arc, 3.73, 2.94), galleryPoint(arc, 4.54, 2.94), i % 4 === 0 ? .072 : .05, oak);
      if (i % 4) continue;
      beam(at, galleryPoint(arc, 3.14, 2.29), galleryPoint(arc, 3.66, 2.86), .105, darkWood);
    }
    pipe(at, galleryAngles.map(a => galleryPoint(a, 4.53, 2.95)), .066, oak, 24);
    pipe(at, galleryAngles.map(a => galleryPoint(a, 4.015, 2.95)), .036, cedar, 24);
    const palette = tiles[0];
    const roofPoint = (u, v, lift = 0) => {
      const a = u * tau;
      const r = .038 + v * (2.69 + Math.sin(a * 3) * .029);
      const cap = 4.17 * (1 - v ** .5) + .21 * (1 - v) + .08 * v ** 7;
      const curve = (1 - v) ** 2;
      return [Math.cos(a) * r - curve * .49, 8.43 + cap + lift + Math.sin(a) * .09 * v, Math.sin(a) * r + curve * .17];
    };
    at.add(surface(THREE, 76, 23, roofPoint), palette[5]);
    const ringsRoof = 13;
    for (let row = 0; row < ringsRoof; row++) {
      const start = (.19 + .81 * row / ringsRoof) ** 1.63;
      const end = Math.min(1.001, (.19 + .81 * (row + 1.19) / ringsRoof) ** 1.63);
      const count = Math.max(8, Math.ceil(tau * end * 2.72 / .37));
      for (let i = 0; i < count; i++) {
        const frac = (i + row % 2 * .5) / count;
        at.add(surface(THREE, 3, 2, (u, v) => roofPoint(frac + (.018 + u * .964) / count, THREE.MathUtils.lerp(start, end, v) - Math.sin(Math.PI * u) * .012 * v, Math.sin(u * Math.PI) * .045 + .034)), choice(palette));
      }
    }
    ledge(8.45, 2.715, .13, darkWood);
    ball(at, .16, .19, .16, -.49, 12.77, .17, brass);
    beam(at, [-.49, 12.67, .17], [-.49, 13.19, .17], .034, iron);
    beam(at, [-.72, 13.03, .17], [-.27, 13.03, .17], .026, iron);
    at.add(polygon([[-.2, 0], [.14, .09], [.06, 0], [.14, -.07]], .026), copper, [-.38, 13.02, .17]);
  }

  function balcony(target, wide, floor, z) {
    block(target, wide + .14, .215, .94, 0, floor, z + .42, stone[2]);
    block(target, wide + .28, .073, 1.01, 0, floor + .126, z + .45, stone[4]);
    for (const x of [-wide * .365, wide * .365]) {
      beam(target, [x, floor - .69, z + .08], [x, floor - .13, z + .66], .16, cedar);
      block(target, .21, .64, .19, x, floor - .432, z + .066, darkWood);
    }
    beam(target, [-wide / 2, floor + .89, z + .9], [wide / 2, floor + .89, z + .9], .078, paintedPine);
    beam(target, [-wide / 2, floor + .23, z + .9], [wide / 2, floor + .23, z + .9], .051, paintedPine);
    for (let x = -wide / 2; x < wide / 2 + .01; x += wide / 14) {
      pipe(target, [[x, floor + .23, z + .9], [x + .007, floor + .45, z + .93], [x, floor + .67, z + .875], [x, floor + .89, z + .9]], .024, iron, 8);
    }
    for (const x of [-wide / 2, wide / 2]) {
      pipe(target, [[x, floor + .88, z + .13], [x, floor + .91, z + .51], [x, floor + .89, z + .9]], .04, paintedPine, 6);
      pipe(target, [[x, floor + .24, z + .18], [x, floor + .24, z + .5], [x, floor + .24, z + .9]], .026, paintedPine, 6);
      for (const offset of [.18, .5, .89]) {
        beam(target, [x, floor + .15, z + offset], [x, floor + .92, z + offset], offset > .8 ? .065 : .04, paintedPine);
      }
      ball(target, .066, .077, .066, x, floor + .922, z + .9, brass);
    }
  }

  function masonryGroundFloor(target, w, d) {
    const veneer = polygon([[-.49, -.3], [-.39, -.48], [.36, -.47], [.48, -.22], [.43, .37], [.27, .48], [-.43, .42]], .052, .018);
    const height = 2.61;
    for (const rotation of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const straight = Math.abs(Math.cos(rotation)) > .5;
      const width = straight ? w : d;
      const depth = straight ? d : w;
      const facade = local(target, Math.sin(rotation) * depth / 2, 0, Math.cos(rotation) * depth / 2, rotation);
      for (let row = 0; row < 10; row++) {
        const cy = height * (row + .5) / 10;
        let left = -width / 2 + .042;
        while (left < width / 2 - .13) {
          const b = Math.min(.35 + random() * .49, width / 2 - left);
          const x = left + b * .5;
          left += b + .014;
          const frontDoor = rotation === 0 && Math.abs(x - .07) < .655 + b * .43 && cy < 2.29;
          const rearDoor = rotation === Math.PI && Math.abs(x - .92) < .675 + b * .43 && cy < 2.22;
          const frontWindow = rotation === 0 && Math.abs(Math.abs(x) - 1.62) < .51 + b * .43 && cy > .76 && cy < 2.13;
          const sideWindow = !straight && Math.abs(x + Math.sign(rotation) * .81) < .48 + b * .43 && cy > .93 && cy < 2.3;
          if (frontDoor || rearDoor || frontWindow || sideWindow) continue;
          facade.add(veneer, choice(stone), [x, cy + (random() - .5) * .035, .018], [0, (random() - .5) * .07, (random() - .5) * .085], [b, .23 + random() * .029, .8 + random() * .32]);
        }
      }
    }
    const arch = local(target, .07, 1.646, d / 2 + .1);
    for (let i = 0; i < 9; i++) {
      const a = (i + .04) / 9 * Math.PI;
      const b = (i + .96) / 9 * Math.PI;
      const outer = i === 4 ? .85 : .799;
      const inner = .627;
      const points = [[Math.cos(a) * outer, Math.sin(a) * outer], [Math.cos(b) * outer, Math.sin(b) * outer], [Math.cos(b) * inner, Math.sin(b) * inner], [Math.cos(a) * inner, Math.sin(a) * inner]];
      arch.add(polygon(points, .115, .016), choice(stone));
    }
    for (const sign of [-1, 1]) {
      for (let y = .225; y < 1.64; y += .215) {
        block(arch, .17 + random() * .055, .194, .133, sign * .715, y - 1.64, 0, choice(stone), [0, .01, (random() - .5) * .06]);
      }
    }
  }

  function glassHouse() {
    const at = local(baked, 3.7, 0, -3, -.065);
    const w = 5.3;
    const d = 5.6;
    const front = d / 2;
    walls(local(at, 0, 0, 0, Math.PI / 2), d, w, 5.28, 2.48, plaster[2], tiles[1]);
    masonryGroundFloor(at, w, d);
    belt(at, w, d, 2.68, cedar, .119);
    belt(at, w, d, 4.87, oak, .15);
    for (const sign of [-1, 1]) {
      for (const x of [-2.57, 2.57]) {
        block(at, .16, 2.13, .17, x, 3.79, sign * front, oak);
      }
      for (let x = -2.31; x <= 2.35; x += .47) {
        block(at, .098, .29, .16, x, 4.915, sign * front, cedar, [0, 0, .13]);
      }
    }
    const tall = { trim: paintedPine, pane: greenGlass };
    block(at, 3.63, 1.89, .14, 0, 3.84, front + .048, paintedPine);
    panelWindow(at, 0, 3.84, front + .067, 1.08, 1.71, tall);
    panelWindow(at, -1.17, 3.84, front + .067, 1.08, 1.71, tall);
    panelWindow(at, 1.17, 3.84, front + .067, 1.08, 1.71, tall);
    const gableBay = polygon([[-1.69, -.32], [1.69, -.32], [1.14, .22], [0, 1.56], [-1.11, .26]], .131, .024);
    at.add(gableBay, paintedPine, [0, 5.27, front + .169]);
    for (const [x, y, h] of [[-1.07, 5.43, .5], [-.61, 5.68, .96], [0, 5.93, 1.46], [.61, 5.68, .96], [1.07, 5.43, .5]]) {
      panelWindow(at, x, y, front + .231, x === 0 ? .515 : .386, h, { ...tall, sash: false });
    }
    block(at, 3.75, .113, .23, 0, 4.965, front + .19, paintedSage);
    panelWindow(at, -.01, 4.08, -front, 1.14, 1.51, { ...tall, shutters: paintedSage, turn: Math.PI });
    panelWindow(at, -.01, 5.86, -front - .125, .72, .81, { ...tall, turn: Math.PI });
    block(at, 3.01, .15, .207, 0, 4.79, front + .105, paintedPine);
    block(at, 3.19, .089, .25, 0, 4.91, front + .115, cream);
    balcony(at, 3.71, 2.63, front + .055);
    planter(at, -1.56, 2.81, front + .61, .73);
    planter(at, 1.56, 2.81, front + .61, .7);
    door(at, .07, front, 1.12, 2.11, paintedPine);
    door(at, -.92, -front, 1.09, 2.05, oak, true, Math.PI);
    for (const sign of [-1, 1]) {
      panelWindow(at, sign * 1.62, 1.52, front, .73, 1.07, { ...tall, shutters: paintedSage });
      lantern(at, sign * .85, 2.03, front + .03);
      panelWindow(at, sign * w / 2, 3.68, -.97, .96, 1.17, { ...tall, shutters: paintedSage, flowers: true, turn: sign * Math.PI / 2 });
      panelWindow(at, sign * w / 2, 3.78, 1.08, .96, 1.17, { ...tall, shutters: paintedSage, flowers: true, turn: sign * Math.PI / 2 });
      panelWindow(at, sign * w / 2, 1.66, .81, .89, 1.19, { ...tall, turn: sign * Math.PI / 2 });
    }
    planter(at, -1.07, .012, front + .6, 1.02);
    planter(at, 2.13, .02, front + .51, .86);
    ivy(at, w / 2 + .09, .11, 1.79, 4.29, 1.17, Math.PI / 2);
    chimney(at, -1.48, 6.14, -.97, 1.8, tiles[0]);
  }

  function cottage({ x, z, turn, w, d, h, roof, finish, facing, detail }) {
    const at = local(baked, x, 0, z, turn);
    const rise = w * (.38 + detail * .08);
    const front = d / 2;
    const display = { trim: detail === 1 ? paintedRed : oak, shutters: detail === 1 ? terracotta : cedar, flowers: detail === 2 };
    const structure = facing ? local(at, 0, 0, 0, Math.PI / 2) : at;
    walls(structure, facing ? d : w, facing ? w : d, h, rise, plaster[finish], tiles[roof], detail !== 0);
    if (detail) belt(at, w, d, h * .57, oak, .12);
    for (const sign of [-1, 1]) {
      panelWindow(at, sign * w * .252, h * .77, front, .73, h * .228, display);
      panelWindow(at, sign * w * .252, h * .77, -front, .71, h * .228, { ...display, turn: Math.PI });
      panelWindow(at, sign * w / 2, h * .73, .21, .77, h * .222, { ...display, turn: sign * Math.PI / 2 });
    }
    door(at, -w * .19, front, .95, 1.92, detail === 1 ? paintedRed : paintedSage);
    panelWindow(at, w * .22, h * .33, front, .89, h * .225, display);
    if (facing) panelWindow(at, 0, h + rise * .36, front + .12, .71, .73, { trim: display.trim });
    if (detail !== 0) planter(at, -w * .37, .04, front + .38, .74);
    chimney(at, w * .24, h + rise * .47, -.64, 1.37, detail === 0 ? stone : tiles[0]);
    return at;
  }

  function boathouse() {
    const x = 9.55;
    const z = -15.85;
    const outcrop = local(baked, x, 0, z, -.06);
    const rock = new THREE.IcosahedronGeometry(1, 2);
    const shape = rock.getAttribute('position');
    for (let i = 0; i < shape.count; i++) {
      const px = shape.getX(i);
      const py = shape.getY(i);
      const pz = shape.getZ(i);
      const factor = .98 + Math.sin(px * 7.1 + pz * 8.2) * Math.cos(py * 5.33) * .083;
      shape.setXYZ(i, px * factor, py * factor, pz * factor);
    }
    rock.computeVertexNormals();
    outcrop.add(rock, stone[6], [0, -.72, 0], [0, -.22, .09], [2.28, 1.47, 2.13]);
    outcrop.add(rock, stone[1], [1.47, -.83, .73], [.3, -.3, -.28], [1.07, .91, 1.24]);
    outcrop.add(rock, stone[5], [-1.41, -.79, .97], [0, 0, .41], [1.02, .83, 1.17]);
    outcrop.add(rock, stone[4], [-1.33, -.95, -1.04], [.3, .27, -.19], [.9, .7, .83]);
    block(outcrop, 2.52, .64, 2.31, -.05, .135, -.32, stone[6], [0, -.07, 0]);
    const at = local(outcrop, -.05, .45, -.32, -.07);
    walls(local(at,0,0,0,Math.PI/2), 2.22, 2.54, 1.79, .98, plaster[1], tiles[0]);
    belt(at, 2.54, 2.22, .56, cedar, .09);
    door(at, -.64, 1.11, .585, 1.48, paintedPine);
    panelWindow(at, .553, 1.115, 1.11, .65, .61, { trim: oak, shutters: cedar });
    panelWindow(at, 1.27, 1.095, .09, .57, .63, { trim: oak, shutters: cedar, turn: Math.PI / 2 });
    panelWindow(at, .03, 2.094, 1.23, .47, .42, { trim: paintedPine });
    const shade = surface(THREE, 17, 5, (u,v)=>[(u-.5)*2.91, 1.68-.36*v + .041*Math.sin(u*tau*9)*v, 1.16+.69*v]);
    at.add(shade, cloth[0]);
    const valance = surface(THREE, 53, 3, (u,v)=>[(u-.5)*2.91, 1.32+.041*Math.sin(u*tau*9)-v*(.10+.058*Math.sin(u*Math.PI*9)**2),1.85]);
    at.add(valance, fadedAwning);
    for (const side of [-1, 1]) beam(at, [side*1.36, 1.64, 1.12],[side*1.36, 1.29, 1.83],.042,cedar);
    for (let i = 0; i < 13; i++) {
      block(at, .229, .115, .91, (i - 6) * .234, .06, 1.49, i % 4 ? cedar : oak);
    }
    for (const px of [-1.23, 1.23]) {
      beam(at, [px, -.65, 1.08], [px, .02, 1.79], .11, oak);
      block(at, .09, .91, .09, px, -.413, 1.79, darkWood);
    }
    planter(at, 1.13, .118, 1.48, .55);
    for (let i = 0; i < 6; i++) {
      const px = 1.29 + i * .238;
      block(outcrop, .245, .137, .72, px, .34 - i * .23, 1.32, i % 2 ? cedar : oak);
    }
    for (let i = 0; i < 17; i++) {
      block(outcrop, .174, .115, .98, 2.63 + i * .174, -.97, 1.32, i % 3 ? cedar : oak);
    }
    for (const px of [2.65, 3.98, 5.47]) {
      for (const pz of [.872, 1.768]) {
        block(outcrop, .119, 1.18, .12, px, -1.48, pz, darkWood);
        block(outcrop, .144, .07, .15, px, -.875, pz, cedar);
      }
    }
    ctx.addWake?.(x + 2.8, z + .6, 3.3);
  }

  function passage() {
    const at = local(baked, -5.54, .015, -4.26, .025);
    const inside = 1.55;
    const outside = 1.92;
    const spring = 1.93;
    const depth = .73;
    for (let i = 0; i < 14; i++) {
      const a = (i + .051) * Math.PI / 14;
      const b = (i + .949) * Math.PI / 14;
      const outer = i === 7 ? outside + .063 : outside + (random() - .5) * .054;
      const points = [];
      for (let j = 0; j <= 3; j++) {
        const angle = THREE.MathUtils.lerp(a, b, j / 3);
        points.push([Math.cos(angle) * outer, spring + Math.sin(angle) * outer]);
      }
      for (let j = 3; j >= 0; j--) {
        const angle = THREE.MathUtils.lerp(a, b, j / 3);
        points.push([Math.cos(angle) * inside, spring + Math.sin(angle) * inside]);
      }
      at.add(polygon(points, depth + i % 3 * .055, .017), choice(stone));
    }
    for (const sign of [-1, 1]) {
      const x = sign * (inside + outside) / 2;
      for (let j = 0; j < 7; j++) {
        const y = (j + .5) * spring / 7;
        const w = j === 0 ? .65 : .41 + random() * .075;
        block(at, w, spring / 7 - .024, .78 + random() * .1, x + (random() - .5) * .036, y, 0, choice(stone), [0, (random() - .5) * .15, 0]);
      }
      block(at, .58, .13, .91, x, spring - .022, 0, stone[4]);
    }
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i < 4; i++) {
        block(at, .41 - random() * .075, .252, .57 + random() * .09, -2.05 - (i + row % 2 * .45) * .41, row * .278 + .13, 0, choice(stone));
      }
    }
    block(at, 1.62, .125, .82, -2.64, 1.42, 0, stone[4], [0, 0, .026]);
    ivy(at, -1.72, .19, .39, 2.98, 1.4);
    planter(at, 2.04, .076, .25, .79);
    lantern(at, 1.78, 1.83, .422);
  }

  function laundry() {
    const a = new THREE.Vector3(-9.35, 3.95, -.44);
    const b = new THREE.Vector3(-4.02, 4.6, -5.86);
    const cord = u => a.clone().lerp(b, u).add(new THREE.Vector3(0, -2.1 * u * (1 - u), 0));
    const posts = Array.from({ length: 15 }, (_, i) => cord(i / 14).toArray());
    pipe(baked, posts, .018, oak, 24);
    beam(baked, [a.x, .05, a.z], [a.x, a.y + .21, a.z], .14, oak);
    beam(baked, [a.x - .52, a.y - .63, a.z], [a.x, a.y - .12, a.z], .113, cedar);
    const direction = b.clone().sub(a);
    const angle = Math.atan2(-direction.z, direction.x);
    for (const [i, u, w, h, color] of [[0, .21, .59, .74, 3], [1, .321, .86, .91, 1], [2, .462, .91, .77, 2], [3, .592, .68, .54, 4], [4, .696, .53, .74, 1], [5, .805, .73, .72, 3]]) {
      const center = cord(u);
      const fabric = surface(THREE, 10, 7, (u, v) => {
        const x = (u - .5) * w * (1 - .07 * v);
        const y = -h * v + (Math.cos(u * Math.PI * 2) * .028 - x * .09) * v;
        return [x, y, Math.sin(u * Math.PI * 4) * v * .038];
      });
      const item = mesh(stage, fabric, cloth[color], center.x, center.y, center.z);
      item.rotation.y = angle;
      item.castShadow = false;
      const positions = fabric.getAttribute('position');
      const baseZ = Array.from({ length: positions.count }, (_, j) => positions.getZ(j));
      const pins = local(baked, center.x, center.y, center.z, angle);
      for (const sign of [-1, 1]) block(pins, .037, .085, .03, sign * w * .405, .009, 0, cedar, [0, 0, sign * .16]);
      animate(time => {
        const phase = time * (.76 + i * .095) + i * 1.58;
        for (let j = 0; j < positions.count; j++) {
          const v = Math.floor(j / 11) / 7;
          positions.setZ(j, baseZ[j] + .135 * v * v * Math.sin(phase + j % 11 * .3 - v) + .075 * v);
        }
        positions.needsUpdate = true;
        fabric.computeVertexNormals();
      });
    }
  }

  bakery();
  tower();
  glassHouse();
  cottage({ x: -13.76, z: -7.92, turn: .14, w: 4.52, d: 4.98, h: 4.96, roof: 2, finish: 3, facing: true, detail: 1 });
  cottage({ x: -8.04, z: -13.1, turn: -.22, w: 4.65, d: 4.33, h: 4.22, roof: 3, finish: 5, facing: false, detail: 0 });
  cottage({ x: 2.75, z: -15.4, turn: .24, w: 4.44, d: 4.65, h: 4.89, roof: 0, finish: 4, facing: true, detail: 2 });
  boathouse();
  passage();
  laundry();
  baked.flush();
  return stage;
}
