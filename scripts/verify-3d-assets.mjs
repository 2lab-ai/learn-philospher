#!/usr/bin/env node
/**
 * Gate 2: 3D Character GLB Manufacturing & 4-View Turntable Verifier
 * Inspects GLB binary chunks (triangle count, UV attributes, textures, file size)
 * and renders a 4-view turnaround (Front / 3-4 / Side / Back) via headless Chromium + Three.js
 * for blind visual inspection so ugly primitive snowmen or melted AI backsides NEVER ship.
 */
import { readFileSync, statSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';

function parseGlbMetrics(glbPath) {
  const buf = readFileSync(glbPath);
  const magic = buf.toString('ascii', 0, 4);
  if (magic !== 'glTF') throw new Error(`${glbPath}: invalid GLB magic`);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
  const accessors = json.accessors || [];
  let tris = 0;
  let verts = 0;
  let hasUv = false;
  let hasNormal = false;
  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      const posIdx = prim.attributes?.POSITION;
      if (posIdx !== undefined) verts += accessors[posIdx]?.count || 0;
      if (prim.attributes?.TEXCOORD_0 !== undefined) hasUv = true;
      if (prim.attributes?.NORMAL !== undefined) hasNormal = true;
      if (prim.indices !== undefined) {
        tris += Math.floor((accessors[prim.indices]?.count || 0) / 3);
      } else if (posIdx !== undefined) {
        tris += Math.floor((accessors[posIdx]?.count || 0) / 3);
      }
    }
  }
  const textures = (json.images || []).length;
  const bytes = statSync(glbPath).size;
  return {
    file: path.basename(glbPath),
    kb: Math.round(bytes / 1024),
    meshes: (json.meshes || []).length,
    verts,
    tris,
    hasUv,
    hasNormal,
    textures,
  };
}

async function renderTurntable(repoRoot, glbRelPaths, outPng) {
  const require = createRequire(import.meta.url);
  const playwright = require(path.join(process.env.HOME, '2lab.ai/_ref/Game-Anything/node_modules/playwright'));
  const gameDir = path.join(repoRoot, 'game');

  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.glb': 'model/gltf-binary',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
  };

  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    body{margin:0;background:#1a1e28;color:#fff;font-family:monospace;display:grid;grid-template-columns:repeat(4,1fr);gap:2px;}
    .cell{position:relative;width:360px;height:360px;background:#232836;}
    canvas{width:360px;height:360px;display:block;}
    .lbl{position:absolute;left:8px;top:6px;background:rgba(0,0,0,0.65);padding:2px 6px;font-size:12px;border-radius:3px;}
  </style></head><body><script type="module">
    import * as THREE from '/vendor/three.module.min.js';
    import { GLTFLoader } from '/vendor/GLTFLoader.js';
    const models = ${JSON.stringify(glbRelPaths)};
    const views = [
      { label: 'FRONT', yaw: 0 },
      { label: '3/4', yaw: 0.65 },
      { label: 'SIDE', yaw: Math.PI / 2 },
      { label: 'BACK', yaw: Math.PI },
    ];
    const loader = new GLTFLoader();
    // Reuse ONE single WebGLRenderer across all cells so Chromium's 16-context WebGL limit NEVER evicts row 1!
    const offCanvas = document.createElement('canvas');
    offCanvas.width = 360;
    offCanvas.height = 360;
    const renderer = new THREE.WebGLRenderer({ canvas: offCanvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
    renderer.setSize(360, 360, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    async function run() {
      for (const rel of models) {
        const gltf = await loader.loadAsync('/' + rel);
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const s = 1.56 / Math.max(size.x, size.y, size.z, 0.01);
        root.scale.setScalar(s);
        root.position.set(-center.x * s, -box.min.y * s, -center.z * s);
        const pivot = new THREE.Group();
        pivot.add(root);

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x232836);
        const cam = new THREE.PerspectiveCamera(32, 1, 0.05, 50);
        cam.position.set(0, 0.88, 3.35);
        cam.lookAt(0, 0.80, 0);
        scene.add(new THREE.HemisphereLight(0xf6f0e4, 0x303848, 1.05));
        const key = new THREE.DirectionalLight(0xfff4dd, 1.45);
        key.position.set(2.4, 3.5, 3.0);
        scene.add(key);
        const rim = new THREE.DirectionalLight(0x88ccff, 0.85);
        rim.position.set(-2.5, 2.2, -2.5);
        scene.add(rim);
        scene.add(pivot);

        for (const v of views) {
          pivot.rotation.y = v.yaw;
          renderer.render(scene, cam);
          const cell = document.createElement('div');
          cell.className = 'cell';
          const img = document.createElement('img');
          img.src = offCanvas.toDataURL('image/png');
          img.style.width = '360px';
          img.style.height = '360px';
          img.style.display = 'block';
          const lbl = document.createElement('div');
          lbl.className = 'lbl';
          lbl.textContent = rel.split('/').pop() + ' · ' + v.label;
          cell.append(img, lbl);
          document.body.append(cell);
        }
      }
      window.__DONE__ = true;
    }
    run().catch((e) => { console.error(e); window.__ERR__ = String(e); });
  </script></body></html>`;

  const server = http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    if (urlPath === '/turntable.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    const fp = path.join(gameDir, urlPath.replace(/^\/+/, ''));
    if (existsSync(fp)) {
      res.writeHead(200, { 'Content-Type': mime[path.extname(fp)] || 'application/octet-stream' });
      res.end(readFileSync(fp));
    } else {
      res.writeHead(404);
      res.end('not found');
    }
  });

  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const browser = await playwright.chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1446, height: Math.max(364, glbRelPaths.length * 362) } });
    await page.goto(`http://127.0.0.1:${port}/turntable.html`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__DONE__ || window.__ERR__, { timeout: 60_000 });
    const err = await page.evaluate(() => window.__ERR__);
    if (err) throw new Error(err);
    mkdirSync(path.dirname(outPng), { recursive: true });
    await page.screenshot({ path: outPng, fullPage: true });
    console.log('Saved 4-view turntable:', outPng);
  } finally {
    await browser.close();
    server.close();
  }
}

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const outPng = outIdx >= 0 ? args[outIdx + 1] : path.join(repoRoot, '.cache/turntable.png');
const files = args.filter((a, i) => a !== '--out' && i !== outIdx + 1);
const targets = files.length > 0
  ? files
  : ['assets/models/gyeonyu.glb', 'assets/models/apo.glb', 'assets/models/nietzsche.glb', 'assets/models/wittgenstein.glb', 'assets/models/sartre.glb'];

const failures = [];
for (const rel of targets) {
  const full = path.join(repoRoot, 'game', rel);
  if (!existsSync(full)) {
    failures.push(`MISSING: ${rel}`);
    continue;
  }
  const m = parseGlbMetrics(full);
  console.log('[GLB]', m);
  if (m.tris < 2500 || m.tris > 55000) failures.push(`${m.file}: tris=${m.tris} out of [2500, 55000]`);
  if (!m.hasUv) failures.push(`${m.file}: missing TEXCOORD_0 UV map`);
  if (m.textures < 1) failures.push(`${m.file}: missing painted/baked texture (solid primitive look forbidden!)`);
  if (m.kb > 3500) failures.push(`${m.file}: size=${m.kb}KB > 3500KB`);
}

await renderTurntable(repoRoot, targets.filter((r) => existsSync(path.join(repoRoot, 'game', r))), outPng);

if (failures.length > 0) {
  console.error('\nGATE 2 (3D ASSETS) FAILED:');
  for (const f of failures) console.error('  ✗', f);
  process.exit(1);
}
console.log('\nGATE 2 (3D ASSETS) PASSED!');
