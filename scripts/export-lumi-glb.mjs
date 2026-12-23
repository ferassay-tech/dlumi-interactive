/**
 * Exports the sculpted procedural Lumi 3D character rig to a genuine,
 * spec-compliant binary glTF 2.0 file at `public/models/lumi.glb`.
 *
 * Usage: pnpm export-model
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const tmpDir = path.join(__dirname, '.glb-build');
const outDir = path.join(rootDir, 'public', 'models');
const outFile = path.join(outDir, 'lumi.glb');

// Minimal FileReader polyfill for Three.js GLTFExporter running in Node.js
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class NodeFileReader {
    onload = null;
    onloadend = null;
    onerror = null;
    result = null;

    readAsArrayBuffer(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          this.result = buf;
          const ev = { target: this };
          if (this.onload) this.onload(ev);
          if (this.onloadend) this.onloadend(ev);
        })
        .catch((err) => {
          if (this.onerror) this.onerror(err);
        });
    }

    readAsDataURL(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          const b64 = Buffer.from(buf).toString('base64');
          const mime = blob.type || 'application/octet-stream';
          this.result = `data:${mime};base64,${b64}`;
          const ev = { target: this };
          if (this.onload) this.onload(ev);
          if (this.onloadend) this.onloadend(ev);
        })
        .catch((err) => {
          if (this.onerror) this.onerror(err);
        });
    }
  };
}

// Compile rig builder to temporary CommonJS output
fs.rmSync(tmpDir, { recursive: true, force: true });
execSync(
  `npx tsc --outDir "${tmpDir}" --module CommonJS --moduleResolution node --target ES2022 --skipLibCheck --esModuleInterop --noEmit false src/components/character/buildLumiRig.ts`,
  { cwd: rootDir, stdio: 'inherit' }
);
fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ type: 'commonjs' }));

const require = createRequire(import.meta.url);
const { buildLumiRig } = require(path.join(tmpDir, 'components', 'character', 'buildLumiRig.js'));
const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');

fs.mkdirSync(outDir, { recursive: true });
console.log('Building Lumi 3D rig (headless glTF mode)...');
const rig = buildLumiRig({ headless: true });
rig.root.updateMatrixWorld(true);

const exporter = new GLTFExporter();
const glbBuffer = await new Promise((resolve, reject) => {
  exporter.parse(
    rig.root,
    (result) => {
      if (result instanceof ArrayBuffer) {
        resolve(Buffer.from(result));
      } else {
        reject(new Error('Expected ArrayBuffer binary GLB output'));
      }
    },
    (err) => reject(err),
    {
      binary: true,
      onlyVisible: false,
      truncateDrawRange: true,
    }
  );
});

fs.writeFileSync(outFile, glbBuffer);

// Inspect glTF summary
let meshes = 0;
let triangles = 0;
const zones = new Set();
rig.root.traverse((obj) => {
  if (obj.userData?.touchZone) zones.add(obj.userData.touchZone);
  if (obj.isMesh && obj.geometry) {
    meshes++;
    const idx = obj.geometry.index;
    const pos = obj.geometry.attributes?.position;
    if (idx) triangles += idx.count / 3;
    else if (pos) triangles += pos.count / 3;
  }
});

rig.dispose();
fs.rmSync(tmpDir, { recursive: true, force: true });

console.log(
  `Exported genuine glTF 2.0 binary: ${outFile}\n` +
    `  Size: ${(glbBuffer.byteLength / 1024).toFixed(1)} KB\n` +
    `  Meshes: ${meshes}\n` +
    `  Triangles: ${Math.round(triangles).toLocaleString()}\n` +
    `  Touch zones: ${[...zones].join(', ')}`
);
