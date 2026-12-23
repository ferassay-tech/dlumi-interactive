/**
 * Extracts ONLY Cat #1 (the far-left front-facing kitten) from `public/models/lumi (2).glb`
 * into a clean standalone binary glTF 2.0 asset at `public/models/lumi-meshy-single.glb`.
 *
 * Strategy:
 * - Reads raw glTF 2.0 binary chunks directly (preserves original UVs, normals, PBR textures intact).
 * - Groups all triangles by spatial cluster along X (with Union-Find over shared vertex positions
 *   so disconnected fur/ear tufts belonging to Cat #1 stay attached and zero stray tris from Cat #2 leak in).
 * - Centers Cat #1 on X/Z = 0, grounds paws strictly at Y = 0, scales height to ~1.92 world units
 *   (matching Lumi v2.1's scene height), keeping +Y up and +Z front.
 * - Never modifies `public/models/lumi.glb` or `public/models/lumi (2).glb`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcPath = path.join(rootDir, 'public', 'models', 'lumi (2).glb');
const outPath = path.join(rootDir, 'public', 'models', 'lumi-meshy-single.glb');

const buf = fs.readFileSync(srcPath);
if (buf.toString('ascii', 0, 4) !== 'glTF' || buf.readUInt32LE(4) !== 2) {
  throw new Error('Source file is not a valid binary glTF 2.0 GLB.');
}

const chunk0Len = buf.readUInt32LE(12);
const chunk0Type = buf.toString('ascii', 16, 20);
if (chunk0Type !== 'JSON') throw new Error('Expected JSON chunk 0.');
const gltf = JSON.parse(buf.toString('utf8', 20, 20 + chunk0Len));

const chunk1HeaderOffset = 20 + chunk0Len;
const chunk1Len = buf.readUInt32LE(chunk1HeaderOffset);
const chunk1Type = buf.toString('ascii', chunk1HeaderOffset + 4, chunk1HeaderOffset + 8);
if (chunk1Type !== 'BIN\0') throw new Error('Expected BIN chunk 1.');
const bin = buf.subarray(chunk1HeaderOffset + 8, chunk1HeaderOffset + 8 + chunk1Len);

const prim = gltf.meshes[0].primitives[0];
const posAcc = gltf.accessors[prim.attributes.POSITION];
const normAcc = gltf.accessors[prim.attributes.NORMAL];
const uvAcc = gltf.accessors[prim.attributes.TEXCOORD_0];
const idxAcc = gltf.accessors[prim.indices];

function readFloatVec(acc, compCount) {
  const bv = gltf.bufferViews[acc.bufferView];
  const offset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const out = new Float32Array(acc.count * compCount);
  const stride = bv.byteStride || compCount * 4;
  for (let i = 0; i < acc.count; i++) {
    for (let c = 0; c < compCount; c++) {
      out[i * compCount + c] = bin.readFloatLE(offset + i * stride + c * 4);
    }
  }
  return out;
}

function readIndices(acc) {
  const bv = gltf.bufferViews[acc.bufferView];
  const offset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const out = new Uint32Array(acc.count);
  if (acc.componentType === 5125) {
    // UNSIGNED_INT
    for (let i = 0; i < acc.count; i++) out[i] = bin.readUInt32LE(offset + i * 4);
  } else if (acc.componentType === 5123) {
    // UNSIGNED_SHORT
    for (let i = 0; i < acc.count; i++) out[i] = bin.readUInt16LE(offset + i * 2);
  } else {
    throw new Error('Unsupported index componentType: ' + acc.componentType);
  }
  return out;
}

const positions = readFloatVec(posAcc, 3);
const normals = readFloatVec(normAcc, 3);
const uvs = readFloatVec(uvAcc, 2);
const indices = readIndices(idxAcc);
const vertCount = posAcc.count;
const triCount = indices.length / 3;

console.log(`Loaded source: ${vertCount} verts, ${triCount} tris`);

// Union-Find by vertex index AND quantized spatial position (merges UV-seam splits on same cat!)
const parent = new Int32Array(vertCount);
for (let i = 0; i < vertCount; i++) parent[i] = i;
const find = (x) => {
  while (parent[x] !== x) {
    parent[x] = parent[parent[x]];
    x = parent[x];
  }
  return x;
};
const union = (a, b) => {
  const ra = find(a);
  const rb = find(b);
  if (ra !== rb) parent[ra] = rb;
};

// Merge shared triangle edges
for (let t = 0; t < triCount; t++) {
  const a = indices[t * 3];
  const b = indices[t * 3 + 1];
  const c = indices[t * 3 + 2];
  union(a, b);
  union(b, c);
}

// Also merge identical quantized positions (across UV seams)
const posKeyMap = new Map();
for (let i = 0; i < vertCount; i++) {
  const qx = Math.round(positions[i * 3] * 10000);
  const qy = Math.round(positions[i * 3 + 1] * 10000);
  const qz = Math.round(positions[i * 3 + 2] * 10000);
  const key = `${qx},${qy},${qz}`;
  const prev = posKeyMap.get(key);
  if (prev !== undefined) union(i, prev);
  else posKeyMap.set(key, i);
}

// Gather stats per connected component
const comps = new Map();
for (let t = 0; t < triCount; t++) {
  const r = find(indices[t * 3]);
  let entry = comps.get(r);
  if (!entry) {
    entry = {
      root: r,
      tris: 0,
      minX: Infinity,
      maxX: -Infinity,
      minY: Infinity,
      maxY: -Infinity,
      minZ: Infinity,
      maxZ: -Infinity,
      sumX: 0,
    };
    comps.set(r, entry);
  }
  entry.tris++;
  for (let k = 0; k < 3; k++) {
    const vi = indices[t * 3 + k];
    const x = positions[vi * 3];
    const y = positions[vi * 3 + 1];
    const z = positions[vi * 3 + 2];
    if (x < entry.minX) entry.minX = x;
    if (x > entry.maxX) entry.maxX = x;
    if (y < entry.minY) entry.minY = y;
    if (y > entry.maxY) entry.maxY = y;
    if (z < entry.minZ) entry.minZ = z;
    if (z > entry.maxZ) entry.maxZ = z;
    entry.sumX += x;
  }
}

const sortedComps = [...comps.values()]
  .map((c) => ({ ...c, avgX: c.sumX / (c.tris * 3) }))
  .sort((a, b) => a.avgX - b.avgX);

console.log(`Found ${sortedComps.length} connected component(s). Top 10 by triangle count:`);
[...sortedComps]
  .sort((a, b) => b.tris - a.tris)
  .slice(0, 10)
  .forEach((c, i) => {
    console.log(
      `  #${i}: tris=${c.tris} avgX=${c.avgX.toFixed(4)} X=[${c.minX.toFixed(3)}, ${c.maxX.toFixed(3)}] Y=[${c.minY.toFixed(3)}, ${c.maxY.toFixed(3)}] Z=[${c.minZ.toFixed(3)}, ${c.maxZ.toFixed(3)}]`
    );
  });

// Select the main leftmost cat cluster (Cat #1, front-facing +Z)
const bigCats = sortedComps.filter((c) => c.tris > 5000).sort((a, b) => a.avgX - b.avgX);
if (bigCats.length < 1) {
  throw new Error('Could not find major cat components in source GLB.');
}
const cat1 = bigCats[0];
const nextCat = bigCats[1];
console.log(
  `\nSelected Cat #1: tris=${cat1.tris}, X=[${cat1.minX.toFixed(3)}, ${cat1.maxX.toFixed(3)}]` +
    (nextCat ? ` (gap to Cat #2: ${(nextCat.minX - cat1.maxX).toFixed(4)})` : '')
);

// Include Cat #1's main root plus any tiny detached islands clearly inside Cat #1's X-range
const xLimit = nextCat ? (cat1.maxX + nextCat.minX) * 0.5 : cat1.maxX + 0.05;
const selectedRoots = new Set([cat1.root]);
for (const c of sortedComps) {
  if (c.tris <= 5000 && c.maxX < xLimit && c.minX >= cat1.minX - 0.05) {
    selectedRoots.add(c.root);
  }
}

// Collect kept triangles & remap vertices cleanly
const keptIndices = [];
const oldToNew = new Int32Array(vertCount).fill(-1);
let newVertCount = 0;

for (let t = 0; t < triCount; t++) {
  const r = find(indices[t * 3]);
  if (!selectedRoots.has(r)) continue;
  for (let k = 0; k < 3; k++) {
    const ov = indices[t * 3 + k];
    let nv = oldToNew[ov];
    if (nv === -1) {
      nv = newVertCount++;
      oldToNew[ov] = nv;
    }
    keptIndices.push(nv);
  }
}

const newPositions = new Float32Array(newVertCount * 3);
const newNormals = new Float32Array(newVertCount * 3);
const newUvs = new Float32Array(newVertCount * 2);

// Compute raw bounds of extracted Cat #1
let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
for (let ov = 0; ov < vertCount; ov++) {
  const nv = oldToNew[ov];
  if (nv === -1) continue;
  const x = positions[ov * 3];
  const y = positions[ov * 3 + 1];
  const z = positions[ov * 3 + 2];
  if (x < minX) minX = x; if (x > maxX) maxX = x;
  if (y < minY) minY = y; if (y > maxY) maxY = y;
  if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
}

const rawH = maxY - minY;
const targetH = 1.92; // Matches procedural Lumi v2.1 height (~1.92 units)
const scale = targetH / rawH;
const centerX = (minX + maxX) * 0.5;
const centerZ = (minZ + maxZ) * 0.5;

let outMinX = Infinity, outMaxX = -Infinity;
let outMinY = Infinity, outMaxY = -Infinity;
let outMinZ = Infinity, outMaxZ = -Infinity;

for (let ov = 0; ov < vertCount; ov++) {
  const nv = oldToNew[ov];
  if (nv === -1) continue;

  const x = (positions[ov * 3] - centerX) * scale;
  const y = (positions[ov * 3 + 1] - minY) * scale; // Paws grounded strictly at Y = 0!
  const z = (positions[ov * 3 + 2] - centerZ) * scale;

  newPositions[nv * 3] = x;
  newPositions[nv * 3 + 1] = y;
  newPositions[nv * 3 + 2] = z;

  if (x < outMinX) outMinX = x; if (x > outMaxX) outMaxX = x;
  if (y < outMinY) outMinY = y; if (y > outMaxY) outMaxY = y;
  if (z < outMinZ) outMinZ = z; if (z > outMaxZ) outMaxZ = z;

  newNormals[nv * 3] = normals[ov * 3];
  newNormals[nv * 3 + 1] = normals[ov * 3 + 1];
  newNormals[nv * 3 + 2] = normals[ov * 3 + 2];

  newUvs[nv * 2] = uvs[ov * 2];
  newUvs[nv * 2 + 1] = uvs[ov * 2 + 1];
}

// Use UNSIGNED_SHORT if fits (<65536), else UNSIGNED_INT
const useU16 = newVertCount < 65535;
const indexArray = useU16 ? new Uint16Array(keptIndices) : new Uint32Array(keptIndices);

// Rebuild clean BIN buffer: geometry first, then original embedded images byte-for-byte
const binParts = [];
let cursor = 0;
const pushAligned = (bytes) => {
  const pad = (4 - (cursor % 4)) % 4;
  if (pad) {
    binParts.push(Buffer.alloc(pad));
    cursor += pad;
  }
  const offset = cursor;
  binParts.push(bytes);
  cursor += bytes.length;
  return { offset, length: bytes.length };
};

const posBuf = Buffer.from(newPositions.buffer, newPositions.byteOffset, newPositions.byteLength);
const normBuf = Buffer.from(newNormals.buffer, newNormals.byteOffset, newNormals.byteLength);
const uvBuf = Buffer.from(newUvs.buffer, newUvs.byteOffset, newUvs.byteLength);
const idxBuf = Buffer.from(indexArray.buffer, indexArray.byteOffset, indexArray.byteLength);

const posView = pushAligned(posBuf);
const normView = pushAligned(normBuf);
const uvView = pushAligned(uvBuf);
const idxView = pushAligned(idxBuf);

const bufferViews = [
  { buffer: 0, byteOffset: posView.offset, byteLength: posView.length, target: 34962 },
  { buffer: 0, byteOffset: normView.offset, byteLength: normView.length, target: 34962 },
  { buffer: 0, byteOffset: uvView.offset, byteLength: uvView.length, target: 34962 },
  { buffer: 0, byteOffset: idxView.offset, byteLength: idxView.length, target: 34963 },
];

const newImages = [];
for (const img of gltf.images || []) {
  const srcBv = gltf.bufferViews[img.bufferView];
  const imgBytes = bin.subarray(srcBv.byteOffset || 0, (srcBv.byteOffset || 0) + srcBv.byteLength);
  const view = pushAligned(Buffer.from(imgBytes));
  const bvIndex = bufferViews.length;
  bufferViews.push({ buffer: 0, byteOffset: view.offset, byteLength: view.length });
  newImages.push({ name: img.name, mimeType: img.mimeType, bufferView: bvIndex });
}

// Final 4-byte pad on BIN chunk
const finalBinPad = (4 - (cursor % 4)) % 4;
if (finalBinPad) {
  binParts.push(Buffer.alloc(finalBinPad));
  cursor += finalBinPad;
}
const outBin = Buffer.concat(binParts);

const outGltf = {
  asset: {
    version: '2.0',
    generator: 'LUMI Phase 3 Extractor (Cat #1 isolated from lumi (2).glb)',
  },
  scene: 0,
  scenes: [{ name: 'Scene', nodes: [0] }],
  nodes: [{ name: 'Lumi_Meshy_Single', mesh: 0 }],
  materials: gltf.materials.map((m) => ({
    ...m,
    name: 'Lumi_Meshy_Material',
    doubleSided: false, // Clean single-sided shading for properly watertight exterior mesh
  })),
  textures: gltf.textures,
  samplers: gltf.samplers || [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
  images: newImages,
  meshes: [
    {
      name: 'Lumi_Meshy_Cat1',
      primitives: [
        {
          attributes: {
            POSITION: 0,
            NORMAL: 1,
            TEXCOORD_0: 2,
          },
          indices: 3,
          material: 0,
        },
      ],
    },
  ],
  accessors: [
    {
      bufferView: 0,
      componentType: 5126,
      count: newVertCount,
      type: 'VEC3',
      min: [outMinX, outMinY, outMinZ],
      max: [outMaxX, outMaxY, outMaxZ],
    },
    {
      bufferView: 1,
      componentType: 5126,
      count: newVertCount,
      type: 'VEC3',
    },
    {
      bufferView: 2,
      componentType: 5126,
      count: newVertCount,
      type: 'VEC2',
    },
    {
      bufferView: 3,
      componentType: useU16 ? 5123 : 5125,
      count: indexArray.length,
      type: 'SCALAR',
    },
  ],
  bufferViews,
  buffers: [{ byteLength: outBin.length }],
};

// Pad JSON chunk with spaces to 4-byte boundary per glTF 2.0 spec
let jsonBuf = Buffer.from(JSON.stringify(outGltf), 'utf8');
const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
if (jsonPad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);

const totalLength = 12 + 8 + jsonBuf.length + 8 + outBin.length;
const header = Buffer.alloc(12);
header.write('glTF', 0, 'ascii');
header.writeUInt32LE(2, 4);
header.writeUInt32LE(totalLength, 8);

const chunk0Header = Buffer.alloc(8);
chunk0Header.writeUInt32LE(jsonBuf.length, 0);
chunk0Header.write('JSON', 4, 'ascii');

const chunk1Header = Buffer.alloc(8);
chunk1Header.writeUInt32LE(outBin.length, 0);
chunk1Header.write('BIN\0', 4, 'ascii');

const glbOut = Buffer.concat([header, chunk0Header, jsonBuf, chunk1Header, outBin]);
fs.writeFileSync(outPath, glbOut);

console.log(`\nExported standalone Cat #1: ${outPath}`);
console.log(`  File size: ${(glbOut.length / 1048576).toFixed(2)} MB (${glbOut.length.toLocaleString()} bytes)`);
console.log(`  Vertices: ${newVertCount.toLocaleString()} (${useU16 ? 'uint16' : 'uint32'} indices)`);
console.log(`  Triangles: ${Math.round(keptIndices.length / 3).toLocaleString()}`);
console.log(
  `  Normalized Bounds: X=[${outMinX.toFixed(3)}, ${outMaxX.toFixed(3)}] Y=[${outMinY.toFixed(3)}, ${outMaxY.toFixed(3)}] Z=[${outMinZ.toFixed(3)}, ${outMaxZ.toFixed(3)}]`
);
console.log(
  `  Normalized Size (W×H×D): ${(outMaxX - outMinX).toFixed(3)} × ${(outMaxY - outMinY).toFixed(3)} × ${(outMaxZ - outMinZ).toFixed(3)}`
);
console.log(`  Scale factor applied: ${scale.toFixed(4)}x`);
