import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function rng(seed = 1) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function mat(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.87, ...options });
}

export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

export function bevelBox(w, h, d, bevel = 0.035) {
  const r = Math.min(bevel, w * .22, h * .22, d * .22);
  if (!(r > 0.001)) return new THREE.BoxGeometry(w, h, d);
  const outline = new THREE.Shape();
  outline.moveTo(-w / 2 + r, -h / 2 + r);
  outline.lineTo(w / 2 - r, -h / 2 + r);
  outline.lineTo(w / 2 - r, h / 2 - r);
  outline.lineTo(-w / 2 + r, h / 2 - r);
  return new THREE.ExtrudeGeometry(outline, { depth: d - 2 * r, bevelEnabled: true,
    bevelThickness: r, bevelSize: r, bevelSegments: 1, steps: 1, curveSegments: 1 }).translate(0, 0, r - d / 2);
}

export function box(parent, w, h, d, x, y, z, material, bevel = 0.035) {
  return mesh(parent, bevelBox(w, h, d, bevel), material, x, y, z);
}

function readVector(target, value, fallback) {
  if (typeof value === 'number') return target.setScalar(value);
  if (Array.isArray(value)) return target.fromArray(value);
  if (value) return target.copy(value);
  return target.setScalar(fallback);
}

export function batch(parent) {
  const buckets = new Map();
  const transform = new THREE.Matrix4();
  const location = new THREE.Vector3();
  const angle = new THREE.Euler();
  const orientation = new THREE.Quaternion();
  const dimensions = new THREE.Vector3();
  return {
    add(geometry, material, position, rotation, scale) {
      readVector(location, position, 0);
      readVector(dimensions, scale, 1);
      if (Array.isArray(rotation)) angle.set(...rotation);
      else if (rotation) angle.set(rotation.x, rotation.y, rotation.z, rotation.order);
      else angle.set(0, 0, 0);
      transform.compose(location, orientation.setFromEuler(angle), dimensions);
      const copy = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      copy.applyMatrix4(transform);
      if (!copy.hasAttribute('normal')) copy.computeVertexNormals();
      if (!copy.hasAttribute('uv')) copy.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(copy.attributes.position.count * 2), 2));
      for (const attribute of Object.keys(copy.attributes)) {
        if (attribute !== 'position' && attribute !== 'normal' && attribute !== 'uv' && attribute !== 'color') copy.deleteAttribute(attribute);
      }
      const key = `${material.uuid}:${copy.hasAttribute('color')}`;
      if (!buckets.has(key)) buckets.set(key, { material, geometries: [] });
      buckets.get(key).geometries.push(copy);
    },
    flush() {
      const meshes = [];
      for (const { material, geometries } of buckets.values()) {
        const combined = mergeGeometries(geometries);
        geometries.forEach(geometry => geometry.dispose());
        meshes.push(mesh(parent, combined, material));
      }
      buckets.clear();
      return meshes;
    },
  };
}
