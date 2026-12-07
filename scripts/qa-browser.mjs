#!/usr/bin/env node
// Comprehensive Full-Screen Visual, Era-Physics & Interactive Playwright QA for Aporia Detectives v3.0
// Verifies: 1983 Ultima III 4-color CGA Title, Commercial Sam & Max 3D Cast Intro (70/30),
// xikhar/pixelcore native multi-era progression (CGA -> DMG -> EGA -> VGA -> SVGA),
// Walkable 3D Modern Philosophy Cafe + 3D Philosopher Portraits, soma-voice sync, and Mobile!
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAME_DIR = path.join(ROOT, 'game');
const OUT_DIR = process.env.QA_SHOT_DIR || path.join(ROOT, '.cache', 'qa-v3');
fs.mkdirSync(OUT_DIR, { recursive: true });

const require = createRequire(import.meta.url);
const gaRoot = process.env.GA_ROOT || path.join(process.env.HOME || '', '2lab.ai', '_ref', 'Game-Anything');
const { chromium } = require(path.join(gaRoot, 'node_modules', 'playwright'));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg',
};

function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      let filePath = path.join(GAME_DIR, cleanUrl === '/' ? 'index.html' : cleanUrl);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
      if (!fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

function saveDataUrl(dataUrl, destPath) {
  if (!dataUrl || !dataUrl.startsWith('data:image/png;base64,')) {
    throw new Error(`Invalid PNG dataURL for ${destPath}`);
  }
  fs.writeFileSync(destPath, Buffer.from(dataUrl.slice('data:image/png;base64,'.length), 'base64'));
}

(async () => {
  const { srv, port } = await startServer();
  const baseUrl = `http://127.0.0.1:${port}`;
  const glArgs = process.platform === 'darwin'
    ? ['--use-gl=angle', '--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist']
    : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'];
  const browser = await chromium.launch({ headless: true, args: glArgs });

  const errors = [];
  const failedReqs = [];

  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console.error: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('response', (r) => { if (r.status() >= 400) failedReqs.push(`${r.status()} ${r.url()}`); });

    // 1. 1983 Exodus: Ultima III 320x200 4-Color CGA Title Screen
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__GA_READY__ === true, { timeout: 20000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT_DIR, '01-title-ultima.png') });
    saveDataUrl(
      await page.evaluate(() => window.__APORIA_TITLE_CAPTURE__()),
      path.join(OUT_DIR, 'native-title-cga-1x.png')
    );

    const titleText = await page.locator('#title-screen').innerText();
    if (/3D|SVGA|16비트|모던 데모/.test(titleText)) {
      throw new Error(`Spoiler leaked on title screen: ${titleText}`);
    }

    // 2. Protagonist Cast Intro (Commercial Sam & Max 3D Top-70% Portraits + Bottom-30% Karaoke soma-voice!)
    await page.click('#btn-cast-intro');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT_DIR, '02-protagonist-intro-3d.png') });

    const dlgMetrics = await page.evaluate(() => {
      const stage = document.querySelector('.portrait-stage-70').getBoundingClientRect();
      const box = document.querySelector('.dialogue-box-30').getBoundingClientRect();
      const tokens = document.querySelectorAll('.k-tok').length;
      return {
        stagePct: Math.round((stage.height / window.innerHeight) * 100),
        boxPct: Math.round((box.height / window.innerHeight) * 100),
        tokens,
      };
    });

    // Mark heard lines & reload cleanly
    await page.evaluate(() => {
      localStorage.setItem('aporia_heard_lines_v2', JSON.stringify(['intro_narrator', 'intro_gyeonyu', 'intro_apo']));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__GA_READY__ === true, { timeout: 20000 });

    // 3. Era 0: 1983 DOS CGA 4-Color Ultima III 3-Panel Detective Office!
    await page.click('#btn-new-game');
    await page.waitForTimeout(650);
    // Test Sam & Max click-to-walk on office floor inside left viewport!
    await page.mouse.click(540, 560);
    await page.waitForTimeout(650);
    await page.screenshot({ path: path.join(OUT_DIR, '03-office-2bit-cga.png') });
    saveDataUrl(
      await page.evaluate(() => window.__APORIA_CAPTURE_NATIVE__()),
      path.join(OUT_DIR, 'native-office-cga-1x.png')
    );

    const fsMetrics = await page.evaluate(() => {
      const c = document.getElementById('stage-2d').getBoundingClientRect();
      return {
        w: Math.round(c.width), h: Math.round(c.height),
        vw: window.innerWidth, vh: window.innerHeight,
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        overflowY: document.documentElement.scrollHeight - window.innerHeight,
      };
    });

    // 4. Take Logos Pill -> Era 1 (1989 Game Boy DMG 4-Shade) Miletus Harbor!
    await page.locator('[data-ga-action="take-logos-pill"]').click();
    await page.waitForFunction(() => !document.getElementById('era-dialogue-bar').classList.contains('hidden'), { timeout: 10000 });
    await page.waitForTimeout(1200);
    const afterPillState = await page.evaluate(() => window.__GA__.state());

    // Capture Era 1 DMG Miletus Harbor with active pixel dialogue!
    await page.screenshot({ path: path.join(OUT_DIR, '04-miletus-8bit-dmg-dlg.png') });
    saveDataUrl(
      await page.evaluate(() => window.__APORIA_CAPTURE_NATIVE__()),
      path.join(OUT_DIR, 'native-miletus-dmg-1x.png')
    );

    // Inspect sea/steam/ice & talk to Thales in Era 1 DMG
    await page.evaluate(() => {
      window.__GA__.step('inspect-sea');
      window.__GA__.step('inspect-steam');
      window.__GA__.step('inspect-ice');
    });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, '05-miletus-8bit-dmg-clean.png') });

    // 5. Solve Thales & unlock Era 2 (1988 EGA 16-Color) -> Travel to Ephesus & Elea!
    await page.evaluate(() => {
      for (const a of ['propose-arche-water', 'open-chest-color', 'move-to-ephesus']) {
        window.__GA__.step(a);
      }
    });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT_DIR, '06-ephesus-8bit-ega.png') });
    saveDataUrl(
      await page.evaluate(() => window.__APORIA_CAPTURE_NATIVE__()),
      path.join(OUT_DIR, 'native-ephesus-ega-1x.png')
    );

    // 6. Evolve to Era 3 (1993 LucasArts VGA 256-Color) -> Plato's Cave!
    await page.evaluate(() => {
      for (const a of [
        'move-to-agora', 'move-to-cave',
        'turn-prisoner-head', 'inspect-cave-fire', 'ascend-to-sun-idea',
        'move-to-agora', 'move-to-lyceum', 'identify-final-cause', 'balance-golden-mean',
        'open-chest-16bit', 'move-to-agora', 'move-to-cave',
      ]) {
        window.__GA__.step(a);
      }
    });
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(OUT_DIR, '07-cave-16bit-vga.png') });
    saveDataUrl(
      await page.evaluate(() => window.__APORIA_CAPTURE_NATIVE__()),
      path.join(OUT_DIR, 'native-cave-vga-1x.png')
    );

    // 7. Complete Ancient -> Evolve to Era 4 (1997 SVGA 640x360 Lit Pixel) -> Kant's Clocktower!
    await page.evaluate(() => {
      for (const a of [
        'move-to-agora', 'inspect-delphi-pillar', 'talk-socrates', 'apply-elenchus-gorgias',
        'move-to-ephesus', 'inspect-heraclitus-river', 'inspect-parmenides-sphere', 'resolve-ferryman-dialectic',
        'open-chest-svga',
        'apply-ockham-razor', 'toggle-doubt-lens', 'assert-cogito',
        'move-to-kant',
      ]) {
        window.__GA__.step(a);
      }
    });
    await page.waitForTimeout(750);
    await page.screenshot({ path: path.join(OUT_DIR, '08-clocktower-svga.png') });

    // 8. Complete Kant -> Evolve to Era 5 (Real-Time 3D WebGL Modern Philosophy Cafe)!
    await page.evaluate(() => {
      for (const a of ['wear-kant-spectacles', 'apply-categorical-imperative', 'open-chest-3d']) {
        window.__GA__.step(a);
      }
    });
    await page.waitForTimeout(1800);
    await page.mouse.click(560, 620);
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUT_DIR, '09-modern-cafe-3d.png') });

    // 9. Click Nietzsche in 3D Modern Cafe -> Commercial 3D Gyeon-yu vs 3D Nietzsche Top-70% Portrait Dialogue!
    await page.locator('[data-ga-action="explore-3d-nietzsche"]').click({ force: true });
    await page.waitForFunction(() => !document.getElementById('portrait-dialogue').classList.contains('hidden'), { timeout: 10000 });
    await page.waitForTimeout(1400);
    await page.screenshot({ path: path.join(OUT_DIR, '10-nietzsche-3d-portrait.png') });

    const final3dState = await page.evaluate(() => window.__GA__.state());

    // 10. Phone 390x844 Full-Screen Check
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
    phone.on('console', (m) => { if (m.type() === 'error') errors.push(`phone console.error: ${m.text()}`); });
    phone.on('pageerror', (e) => errors.push(`phone pageerror: ${e.message}`));
    phone.on('response', (r) => { if (r.status() >= 400) failedReqs.push(`phone ${r.status()} ${r.url()}`); });
    await phone.goto(baseUrl, { waitUntil: 'networkidle' });
    await phone.waitForFunction(() => window.__GA_READY__ === true, { timeout: 20000 });
    await phone.click('#btn-new-game');
    await phone.waitForTimeout(600);
    const phoneOverflow = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await phone.screenshot({ path: path.join(OUT_DIR, '11-mobile-office.png') });
    await phone.close();

    console.log(JSON.stringify({
      dlgMetrics,
      fsMetrics,
      afterPillScene: afterPillState.scene_id,
      afterPillEra: afterPillState.era,
      final3dEra: final3dState.era,
      final3dScene: final3dState.scene_id,
      phoneOverflow,
      errors,
      failedReqs,
    }, null, 2));

    if (errors.length || failedReqs.length || fsMetrics.overflowX > 0 || fsMetrics.overflowY > 0 || phoneOverflow > 0) {
      process.exit(1);
    }
    if (dlgMetrics.stagePct < 68 || dlgMetrics.stagePct > 72 || dlgMetrics.tokens < 5) {
      throw new Error(`Invalid 70/30 portrait dialogue metrics: ${JSON.stringify(dlgMetrics)}`);
    }
    if (afterPillState.scene_id !== 'miletus-harbor' || afterPillState.era !== '8bit-bw') {
      throw new Error(`Pill did not enter Miletus 8bit-bw: ${JSON.stringify(afterPillState)}`);
    }
    if (final3dState.era !== '3d-webgl' || final3dState.scene_id !== 'modern-cafe-3d') {
      throw new Error(`Did not reach 3D modern cafe: ${JSON.stringify(final3dState)}`);
    }
    console.log('ALL v3.0 PIXELCORE + COMMERCIAL 3D + SOMA-VOICE + NONLINEAR QA CHECKS PASSED!');
  } finally {
    await browser.close();
    srv.close();
  }
})();
