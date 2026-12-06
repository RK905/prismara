import * as THREE from "three";
import { BLOCKS, meshRegion, type MapDef } from "@prismara/shared";

export function createVoxelMesh(map: MapDef): THREE.Mesh {
  const get = (x: number, y: number, z: number) => {
    if (x < 0 || y < 0 || z < 0 || x >= map.size.x || y >= map.size.y || z >= map.size.z) return 0;
    return map.voxels[y * map.size.x * map.size.z + z * map.size.x + x];
  };

  const buffers = meshRegion(get, 0, 0, 0, map.size.x, map.size.y, map.size.z, (id) => {
    const c = BLOCKS[id]?.color || [1, 0, 1];
    return c;
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(buffers.positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(buffers.normals, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(buffers.colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(buffers.uvs, 2));
  geometry.setAttribute("ao", new THREE.Float32BufferAttribute(buffers.aos, 1));
  geometry.setIndex(buffers.indices);
  geometry.computeBoundingSphere();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.05,
    flatShading: true,
  });

  // Apply AO via onBeforeCompile
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nattribute float ao;\nvarying float vAo;`
      )
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvAo = ao;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying float vAo;`)
      .replace(
        "#include <output_fragment>",
        `diffuseColor.rgb *= mix(0.45, 1.0, vAo);\n#include <output_fragment>`
      );
  };

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.name = "terrain";
  return mesh;
}

export function updateVoxelInMap(map: MapDef, x: number, y: number, z: number, id: number) {
  if (x < 0 || y < 0 || z < 0 || x >= map.size.x || y >= map.size.y || z >= map.size.z) return;
  map.voxels[y * map.size.x * map.size.z + z * map.size.x + x] = id;
}

export function rebuildTerrain(group: THREE.Group, map: MapDef) {
  const old = group.getObjectByName("terrain");
  if (old) {
    group.remove(old);
    (old as THREE.Mesh).geometry.dispose();
    ((old as THREE.Mesh).material as THREE.Material).dispose();
  }
  group.add(createVoxelMesh(map));
}
