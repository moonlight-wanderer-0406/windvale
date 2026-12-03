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

export function buildStreetDetails(ctx) {
  const { THREE, scene, batch, mesh, mat, rng, animate } = ctx;
  const random = rng(65091);
  const stage = new THREE.Group();
  stage.name = 'Shop displays, street arch and drying line';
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
  const stone = [0xb7a282, 0xb6a58c, 0xc5b194, 0xaa967d, 0xc8bba0, 0xb39d80, 0xacaa8d].map(stucco);
  const shadow = mat(0x3a312e, { roughness: 1 });
  const oak = timber(0x744a32);
  const cedar = timber(0xa16a42);
  const darkWood = timber(0x583e35);
  const paintedPine = timber(0x34615a);
  const iron = mat(0x483d32, { roughness: .7, metalness: .12 });
  const brass = mat(0xb38949, { roughness: .46, metalness: .2 });
  const glint = mat(0xaec1a1, { roughness: .38 });
  const lamp = mat(0xf9cf7c, { roughness: .72, emissive: 0xc48643, emissiveIntensity: .3 });
  const displayLight = mat(0xf3ca87, { roughness: .8, emissive: 0xf3a753, emissiveIntensity: .27 });
  const displayBacking = mat(0x5e6556, { roughness: .91, emissive: 0xb67843, emissiveIntensity: .11 });
  const terracotta = stucco(0xc37b55);
  const soil = stucco(0x6e5438);
  const greenery = [0x748b49, 0x56743e, 0x93aa53, 0x73874b].map(color => mat(color, { roughness: .91 }));
  const blooms = [0xfae6ad, 0xc86d63, 0xefad9e, 0xd99a58, 0xe5d2a2].map(color => mat(color, { roughness: .84 }));
  const breads = [0xdca461, 0xb9753e, 0xe8b776].map(stucco);
  const cloth = [0xa95048, 0xf1d9b1, 0xbac6ac, 0xcd8d73, 0xf0d8ac].map(color => mat(color, { roughness: .94, ...twoSided }));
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

  function chalkboard() {
    const board=local(baked,-6.47,.015,7.08,-.18);
    const canvas=document.createElement('canvas');
    canvas.width=256;canvas.height=384;
    const pen=canvas.getContext('2d');
    pen.fillStyle='#374039';pen.fillRect(0,0,256,384);
    pen.strokeStyle='#b1ad91';pen.lineWidth=2;pen.strokeRect(12,11,232,362);
    pen.textAlign='center';pen.fillStyle='#ede1c2';
    pen.font='italic 33px Georgia';pen.fillText('Du four',128,67);
    pen.font='21px Georgia';pen.fillText('PAIN AU LEVAIN',128,123);
    pen.fillText('Brioche au miel',128,206);
    pen.fillText('7 h  –  14 h',128,332);
    for(const [y,rx,ry] of [[153,34,12],[240,23,15]]){
      pen.beginPath();pen.ellipse(128,y,rx,ry,-.21,0,tau);pen.stroke();
      for(let n=-1;n<=1;n++){
        pen.beginPath();pen.moveTo(120+n*11,y-5);pen.lineTo(124+n*11,y+3);pen.stroke();
      }
    }
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
    const lean=-.105;
    block(board,.655,1.03,.071,0,.62,0,oak,[lean,0,0]);
    board.add(new THREE.PlaneGeometry(.57,.92),mat('#ffffff',{map}),[0,.62,.040],[lean,0,0]);
    for(const x of [-.28,.28]){
      beam(board,[x,.018,.11],[x,1.17,-.056],.057,cedar);
      beam(board,[x,.018,-.48],[x,1.17,-.048],.056,cedar);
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

  function bakeryDisplay() {
    const at = local(baked,-9.55,0,3);
    const front=2.84, w=6.8;
    const store = local(at, .69, 1.47, front);
    block(store, 3.62, 1.95, .125, 0, 0, .09, paintedPine);
    block(store, 3.34, 1.65, .091, 0, 0, .18, shadow);
    block(store, 3.18, 1.49, .055, 0, 0, .235, displayBacking);
    for (const [row,y] of [-.62,-.025,.46].entries()) {
      block(store, 3.21, .068, .2, 0, y, .33, oak);
      for (let x = -1.38; x < 1.46; x += row===1?.44:.31) {
        const size=.17+random()*.066;
        if(row===1) {
          ball(store,.216,.076,.072,x,y+.109,.39,choice(breads),[.05,-.20,-.08]);
          for(let mark=-1;mark<=1;mark++)ball(store,.013,.013,.052,x+mark*.084,y+.176,.392,breads[2],[.11,.55,.08]);
          continue;
        }
        bread(store,x+(random()-.5)*.064,y+size*.48+.038,.39,size,random()*.67);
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
    chalkboard();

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

  bakeryDisplay();
  boathouse();
  passage();
  laundry();
  baked.flush();
  return stage;
}
