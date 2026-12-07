#!/usr/bin/env node
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = process.argv[2] || path.join(ROOT, '.qa-shots');
mkdirSync(OUT_DIR, { recursive: true });

// Load Playwright from Game-Anything harness or local node_modules
const require = createRequire(import.meta.url);
let playwright;
const home = process.env.HOME || '';
for (const candidate of [
  process.env.PLAYWRIGHT_PATH,
  path.join(home, '2lab.ai/_ref/Game-Anything/node_modules/playwright'),
  'playwright',
].filter(Boolean)) {
  try {
    playwright = require(candidate);
    break;
  } catch {}
}
if (!playwright) {
  throw new Error('Playwright not found');
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const gameRoot = path.join(ROOT, 'game');
const server = createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const full = path.join(gameRoot, rel);
  if (!full.startsWith(gameRoot) || !existsSync(full)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(full);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  res.end(readFileSync(full));
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}/`;

const browser = await playwright.chromium.launch({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
});

const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

  await page.goto(`${baseUrl}?seed=42`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__GA_READY__ === true, null, { timeout: 10000 });

  // Shot 0: Title Screen (Korean)
  await page.screenshot({ path: path.join(OUT_DIR, '00-title-ko.png') });

  // Click Start Full Investigation
  await page.click('#start-full');
  await page.waitForTimeout(350);

  // Verify live animation (time-axis pixel diff between t0 and t1!)
  const t0Hash = await page.evaluate(() => {
    const c = document.getElementById('stage-2d');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let h = 0;
    for (let i = 0; i < d.length; i += 17) h = ((h * 31) + d[i]) | 0;
    return h;
  });
  await page.waitForTimeout(600);
  const t1Hash = await page.evaluate(() => {
    const c = document.getElementById('stage-2d');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let h = 0;
    for (let i = 0; i < d.length; i += 17) h = ((h * 31) + d[i]) | 0;
    return h;
  });
  assert.notEqual(t0Hash, t1Hash, '2D canvas must animate over time (t0 != t1)');

  // Shot 1: Era 0 (8-bit B&W Miletus Harbor)
  await page.screenshot({ path: path.join(OUT_DIR, '01-era0-8bit-bw.png') });

  const clickAction = async (id) => {
    await page.click(`[data-ga-action="${id}"]`);
    await page.waitForTimeout(180);
  };

  // Solve Scene 0 -> Open Chest #1 -> Era 1 (8-bit Color!)
  await clickAction('inspect-sea');
  await clickAction('inspect-steam');
  await clickAction('inspect-ice');
  await clickAction('propose-arche-water');
  await clickAction('open-chest-color');
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, '02-ceremony-8bit-color.png') });
  await page.click('#ceremony-continue');
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, '03-era1-8bit-color.png') });

  // Solve Scene 1 -> Open Chest #2 -> Era 2 (16-bit Sam & Max VGA!)
  await clickAction('inspect-heraclitus-river');
  await clickAction('inspect-parmenides-sphere');
  await clickAction('resolve-ferryman-dialectic');
  await clickAction('open-chest-16bit');
  await page.click('#ceremony-continue');
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, '04-era2-16bit-agora.png') });

  // Solve Scene 2 (Socrates) -> Scene 3 (Plato's Cave dynamic torchlight!)
  await clickAction('inspect-delphi-pillar');
  await clickAction('talk-socrates');
  await clickAction('apply-elenchus-gorgias');
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, '05-era2-16bit-plato-cave.png') });

  // Solve Scene 3 -> Scene 4 (Aristotle Lyceum) -> Chest #3 -> Era 3 (SVGA Painterly!)
  await clickAction('turn-prisoner-head');
  await clickAction('inspect-cave-fire');
  await clickAction('ascend-to-sun-idea');
  await clickAction('identify-final-cause');
  await clickAction('balance-golden-mean');
  await clickAction('open-chest-svga');
  await page.click('#ceremony-continue');
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, '06-era3-svga-descartes.png') });

  // Solve Scene 5 (Ockham & Descartes) -> Scene 6 (Kant) -> Chest #4 -> Era 4 (Real-Time 3D WebGL2!)
  await clickAction('apply-ockham-razor');
  await clickAction('toggle-doubt-lens');
  await clickAction('assert-cogito');
  await clickAction('wear-kant-spectacles');
  await page.waitForTimeout(220);
  await page.screenshot({ path: path.join(OUT_DIR, '07-era3-svga-kant-lens.png') });
  await clickAction('apply-categorical-imperative');
  await clickAction('open-chest-3d');
  await page.click('#ceremony-continue');
  await page.waitForTimeout(450);

  // Verify real-time 3D WebGL2 canvas actually rendered non-blank pixels!
  const glPixels = await page.evaluate(() => {
    const c = document.getElementById('stage-3d');
    const gl = c.getContext('webgl2');
    if (!gl) return { ok: false, nonZero: 0 };
    const buf = new Uint8Array(4 * 40 * 40);
    gl.readPixels(Math.floor(c.width / 2) - 20, Math.floor(c.height / 2) - 20, 40, 40, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    let varied = 0;
    for (let i = 0; i < buf.length; i += 4) {
      if (buf[i] > 20 || buf[i + 1] > 20 || buf[i + 2] > 35) varied += 1;
    }
    return { ok: true, varied, width: c.width, height: c.height };
  });
  assert.ok(glPixels.ok && glPixels.varied > 50, `Expected real 3D WebGL2 pixels, got ${JSON.stringify(glPixels)}`);
  await page.screenshot({ path: path.join(OUT_DIR, '08-era4-3d-modern-demo.png') });

  // Explore all 3 modern 3D monuments & Win!
  await clickAction('explore-3d-nietzsche');
  await clickAction('explore-3d-wittgenstein');
  await clickAction('explore-3d-sartre');
  await clickAction('affirm-existential-choice');
  await page.waitForTimeout(250);
  const finalStatus = await page.evaluate(() => window.__GA__.status());
  assert.equal(finalStatus, 'won', 'Expected final status won');
  await page.screenshot({ path: path.join(OUT_DIR, '09-victory-ko.png') });

  // Live EN locale toggle check
  await page.click('#result-retry');
  await page.click('#btn-locale');
  await page.waitForTimeout(200);
  const langNow = await page.evaluate(() => document.documentElement.lang);
  assert.equal(langNow, 'en');

  // Mobile Phone 390x844 layout check
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
  phone.on('pageerror', (err) => errors.push(`phone pageerror: ${err.message}`));
  await phone.goto(`${baseUrl}?seed=42&scenario=full-evolution`, { waitUntil: 'networkidle' });
  await phone.waitForFunction(() => window.__GA_READY__ === true);
  await phone.waitForTimeout(300);
  const horizOverflow = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(horizOverflow <= 2, `Mobile horizontal overflow detected: ${horizOverflow}px`);
  await phone.screenshot({ path: path.join(OUT_DIR, '10-phone-390x844.png') });

  assert.deepEqual(errors, [], `Browser errors occurred: ${errors.join(' | ')}`);
  console.log(`BROWSER QA PASS: All 5 eras rendered & played to victory, WebGL2 varied=${glPixels.varied}, mobile overflow=${horizOverflow}px, errors=0. Shots in ${OUT_DIR}`);
} finally {
  await browser.close();
  server.close();
}
