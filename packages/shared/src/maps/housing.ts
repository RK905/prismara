import { createEmptyMap, fillBox, fillFloor, setVoxel, type MapDef } from "./builder.js";

export function buildHousingTemplate(): MapDef {
  const map = createEmptyMap("housing", "Homestead", 32, 20, 32, { x: 16, y: 2, z: 16 }, true);

  fillFloor(map, 0, 3);
  fillFloor(map, 1, 1);

  // Starter platform
  fillBox(map, 8, 1, 8, 23, 1, 23, 9);

  // Small starter shed
  fillBox(map, 12, 2, 12, 18, 5, 18, 4);
  fillBox(map, 13, 2, 13, 17, 4, 17, 0);
  fillBox(map, 12, 6, 12, 18, 6, 18, 8);
  fillBox(map, 14, 2, 12, 15, 3, 12, 0);

  // Fence
  for (let x = 6; x <= 25; x++) {
    setVoxel(map, x, 2, 6, 18);
    setVoxel(map, x, 2, 25, 18);
  }
  for (let z = 6; z <= 25; z++) {
    setVoxel(map, 6, 2, z, 18);
    setVoxel(map, 25, 2, z, 18);
  }
  // Gate
  fillBox(map, 15, 2, 6, 16, 3, 6, 0);

  map.portals = [
    {
      id: "to_solhaven",
      from: "housing",
      to: "solhaven",
      position: { x: 16, y: 2, z: 5 },
      radius: 2,
      spawnOnArrival: { x: 14, y: 2, z: 32 },
      label: "Solhaven",
    },
  ];
  fillBox(map, 15, 2, 4, 16, 4, 4, 17);

  map.npcs = [];
  map.spawns = [];
  map.spawn = { x: 15.5, y: 2.1, z: 9.5 }; // on the deck in front of the shed, not boxed in inside it
  return map;
}

/** Apply saved blueprint overlays onto a fresh housing template. */
export function applyHousingBlueprint(
  template: MapDef,
  edits: { x: number; y: number; z: number; id: number }[]
): MapDef {
  const map: MapDef = {
    ...template,
    voxels: new Uint8Array(template.voxels),
    portals: [...template.portals],
    npcs: [],
    spawns: [],
  };
  for (const e of edits) {
    if (
      e.x >= 0 &&
      e.y >= 0 &&
      e.z >= 0 &&
      e.x < map.size.x &&
      e.y < map.size.y &&
      e.z < map.size.z
    ) {
      map.voxels[e.y * map.size.x * map.size.z + e.z * map.size.x + e.x] = e.id;
    }
  }
  return map;
}
