import { Float32BufferAttribute, Mesh } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Joins every mesh that never moves or changes into one per material, so the graphics chip gets a few
// large jobs instead of hundreds of small ones. Mark a mesh with userData.live to leave it alone. Materials that
// only differ in color can be joined too: give them the same userData.tinted, a material that takes its colors from the parts.
export const bake = (root) => {
  root.updateMatrixWorld(true);
  const batches = new Map();
  const old = [];

  root.traverse((mesh) => {
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.userData.live) return;
    old.push(mesh);
    const flat = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    flat.applyMatrix4(mesh.matrixWorld);
    const materials = [mesh.material].flat();
    const parts = materials.length > 1 ? flat.groups : [{ start: 0, count: flat.attributes.position.count, materialIndex: 0 }];
    for (const { start, count, materialIndex } of parts) {
      const part = flat.clone();
      part.clearGroups();
      for (const name of Object.keys(part.attributes)) {
        const attribute = part.attributes[name];
        const size = attribute.itemSize;
        attribute.array = attribute.array.slice(start * size, (start + count) * size);
        attribute.count = count;
      }
      let material = materials[materialIndex];
      if (material.userData.tinted) {
        const { r, g, b } = material.color;
        part.setAttribute('color', new Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3));
        material = material.userData.tinted;
      }
      const key = `${material.uuid} ${mesh.castShadow} ${mesh.receiveShadow}`;
      if (!batches.has(key)) batches.set(key, { material, castShadow: mesh.castShadow, receiveShadow: mesh.receiveShadow, parts: [] });
      batches.get(key).parts.push(part);
    }
    flat.dispose();
  });

  for (const mesh of old) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }
  for (const { material, castShadow, receiveShadow, parts } of batches.values()) {
    const mesh = new Mesh(mergeGeometries(parts), material);
    Object.assign(mesh, { castShadow, receiveShadow });
    root.add(mesh);
  }
};
