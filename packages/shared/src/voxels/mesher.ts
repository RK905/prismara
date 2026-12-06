import { isSolid } from "./blocks.js";

export const CHUNK_SIZE = 16;

export interface MeshBuffers {
  positions: number[];
  normals: number[];
  colors: number[];
  uvs: number[];
  aos: number[];
  indices: number[];
}

const FACES: {
  dir: [number, number, number];
  corners: [number, number, number][];
  normal: [number, number, number];
}[] = [
  {
    dir: [0, 1, 0],
    normal: [0, 1, 0],
    corners: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
  },
  {
    dir: [0, -1, 0],
    normal: [0, -1, 0],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
  },
  {
    dir: [0, 0, 1],
    normal: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
  },
  {
    dir: [0, 0, -1],
    normal: [0, 0, -1],
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
  },
  {
    dir: [1, 0, 0],
    normal: [1, 0, 0],
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
  },
  {
    dir: [-1, 0, 0],
    normal: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
  },
];

export type VoxelGetter = (x: number, y: number, z: number) => number;

function vertexAO(
  side1: boolean,
  side2: boolean,
  corner: boolean
): number {
  if (side1 && side2) return 0;
  return 3 - (Number(side1) + Number(side2) + Number(corner));
}

/** Mesh a rectangular region with face culling + simple AO. */
export function meshRegion(
  get: VoxelGetter,
  originX: number,
  originY: number,
  originZ: number,
  sizeX: number,
  sizeY: number,
  sizeZ: number,
  colorFor: (id: number) => [number, number, number]
): MeshBuffers {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const aos: number[] = [];
  const indices: number[] = [];
  let vertexCount = 0;

  for (let y = 0; y < sizeY; y++) {
    for (let z = 0; z < sizeZ; z++) {
      for (let x = 0; x < sizeX; x++) {
        const wx = originX + x;
        const wy = originY + y;
        const wz = originZ + z;
        const id = get(wx, wy, wz);
        if (id === 0 || !isSolid(id)) continue;
        const [cr, cg, cb] = colorFor(id);

        for (const face of FACES) {
          const nx = wx + face.dir[0];
          const ny = wy + face.dir[1];
          const nz = wz + face.dir[2];
          const neighbor = get(nx, ny, nz);
          if (neighbor !== 0 && isSolid(neighbor)) continue;

          const uvBase = ((id % 8) / 8);
          const uvRow = Math.floor(id / 8) / 8;

          for (let i = 0; i < 4; i++) {
            const c = face.corners[i];
            positions.push(wx + c[0], wy + c[1], wz + c[2]);
            normals.push(face.normal[0], face.normal[1], face.normal[2]);
            colors.push(cr, cg, cb);
            const u = i === 0 || i === 3 ? 0 : 1;
            const v = i < 2 ? 0 : 1;
            uvs.push(uvBase + u / 8, uvRow + v / 8);

            // AO sample
            const ox = face.dir[0];
            const oy = face.dir[1];
            const oz = face.dir[2];
            const side1 = isSolid(
              get(
                wx + c[0] + (oy !== 0 ? (c[0] === 0 ? -1 : 0) : ox),
                wy + c[1] + (ox !== 0 || oz !== 0 ? (c[1] === 0 ? -1 : 0) : oy),
                wz + c[2] + (oy !== 0 ? (c[2] === 0 ? -1 : 0) : oz)
              )
            );
            // Simplified AO: darken bottom faces and near neighbors
            const ao =
              face.dir[1] < 0
                ? 0.55
                : face.dir[1] > 0
                  ? 1
                  : 0.75 + (side1 ? -0.15 : 0);
            aos.push(Math.max(0.4, Math.min(1, ao)));
          }

          indices.push(
            vertexCount,
            vertexCount + 1,
            vertexCount + 2,
            vertexCount,
            vertexCount + 2,
            vertexCount + 3
          );
          vertexCount += 4;
          void vertexAO;
        }
      }
    }
  }

  return { positions, normals, colors, uvs, aos, indices };
}
