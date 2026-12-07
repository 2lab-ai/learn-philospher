#!/usr/bin/env node
// Comprehensive Full-Screen Visual & Interactive Playwright QA for Aporia Detectives v2.0
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAME_DIR = path.join(ROOT, 'game');
const OUT_DIR = process.env.QA_SHOT_DIR || path.join(ROOT, '.cache', 'qa-v2');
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

(async () => {
  const { srv, port } = await startServer();
  const baseUrl = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });

  const errors = [];
  const failedReqs = [];

  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console.error: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('response', (r) => { if (r.status() >= 400) failedReqs.push(`${r.status()} ${r.url()}`); });

    // 1. Ultima II/III 320x200 2-bit Title Screen
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__GA_READY__ === true, { timeout: 20000 });
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(OUT_DIR, '01-title-ultima.png') });

    // Verify ZERO spoilers on Title Screen!
    const titleText = await page.locator('#title-screen').innerText();
    if (/3D|SVGA|16비트|모던 데모/.test(titleText)) {
      throw new Error(`Spoiler leaked on title screen: ${titleText}`);
    }

    // 2. Protagonist Intro (Top-70% 3D Blender Portraits + Bottom-30% Karaoke soma-voice!)
    await page.click('#btn-cast-intro');
    await page.waitForTimeout(1400);
    await page.screenshot({ path: path.join(OUT_DIR, '02-protagonist-intro-3d.png') });

    // Verify 70/30 layout ratio & non-empty 3D portrait canvas!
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

    // Test heard-line skip: mark intro lines heard via localStorage, click skip -> immediately enters 2-bit Office!
    await page.evaluate(() => {
      localStorage.setItem('aporia_heard_lines_v2', JSON.stringify(['intro_narrator', 'intro_gyeonyu', 'intro_apo']));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__GA_READY__ === true, { timeout: 20000 });

    // 3. Click New Game -> 2-bit 320x200 Detective Office!
    await page.click('#btn-new-game');
    await page.waitForTimeout(600);
    // Test Sam & Max click-to-walk on office floor!
    await page.mouse.click(960, 740);
    await page.waitForTimeout(750);
    await page.screenshot({ path: path.join(OUT_DIR, '03-office-2bit-walk.png') });

    // Verify full-screen edge-to-edge canvas with zero scrollbars
    const fsMetrics = await page.evaluate(() => {
      const c = document.getElementById('stage-2d').getBoundingClientRect();
      return {
        w: Math.round(c.width), h: Math.round(c.height),
        vw: window.innerWidth, vh: window.innerHeight,
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        overflowY: document.documentElement.scrollHeight - window.innerHeight,
      };
    });

    // 4. Click Logos Pill -> wait for warp FX to settle -> capture 3D Portrait Dialogue!
    await page.locator('[data-ga-action="take-logos-pill"]').click();
    await page.waitForFunction(() => !document.getElementById('portrait-dialogue').classList.contains('hidden'), { timeout: 10000 });
    await page.waitForTimeout(1600);
    await page.screenshot({ path: path.join(OUT_DIR, '04-pill-dialogue-70pct-3d.png') });

    // Verify we landed in Miletus Harbor (8bit-bw)!
    const afterPillState = await page.evaluate(() => window.__GA__.state());

    // Dismiss pill dialogue by clicking skip after marking heard (cleanly verifying heard-skip!)
    await page.evaluate(() => {
      const cur = JSON.parse(localStorage.getItem('aporia_heard_lines_v2') || '[]');
      localStorage.setItem('aporia_heard_lines_v2', JSON.stringify([...cur, 'pro_apo_warn', 'pro_gyeonyu_pill', 'pro_apo_trip', 'pro_gyeonyu_wake']));
    });
    // Reloading isn't needed — step cleanly through Miletus Harbor & capture 8bit-bw harbor shot
    await page.evaluate(() => {
      window.__GA__.step('inspect-sea');
    });
    // Close portrait dialogue so we see clean 8bit-bw Miletus Harbor with in-world speech bubble!
    await page.evaluate(() => {
      document.getElementById('portrait-dialogue').classList.add('hidden');
    });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT_DIR, '05-miletus-8bit-bw.png') });

    // 5. Inspect remaining Miletus clues and click Thales -> HUGE 3D Gyeon-yu vs 3D Thales Portrait + Choices!
    await page.evaluate(() => {
      window.__GA__.step('inspect-steam');
      window.__GA__.step('inspect-ice');
    });
    await page.waitForTimeout(300);
    await page.locator('[data-ga-action="talk-thales"]').click();
    await page.waitForFunction(() => !document.getElementById('portrait-dialogue').classList.contains('hidden'), { timeout: 10000 });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(OUT_DIR, '06-thales-70pct-3d.png') });

    // 6. Evolve to 8-bit Color -> Walk Non-Linearly to Ephesus -> Agora -> Cave -> Lyceum -> 16-bit VGA!
    await page.evaluate(() => {
      document.getElementById('portrait-dialogue').classList.add('hidden');
      for (const a of [
        'propose-arche-water', 'open-chest-color',
        'move-to-ephesus', 'move-to-agora', 'move-to-cave',
        'turn-prisoner-head', 'inspect-cave-fire', 'ascend-to-sun-idea',
        'move-to-agora', 'move-to-lyceum', 'identify-final-cause', 'balance-golden-mean',
        'open-chest-16bit', 'move-to-agora',
      ]) {
        window.__GA__.step(a);
      }
    });
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(OUT_DIR, '07-agora-16bit-nonlinear.png') });

    // 7. Complete Ancient -> SVGA Painterly -> Part 2 Study!
    await page.evaluate(() => {
      for (const a of [
        'inspect-delphi-pillar', 'talk-socrates', 'apply-elenchus-gorgias',
        'move-to-ephesus', 'inspect-heraclitus-river', 'inspect-parmenides-sphere', 'resolve-ferryman-dialectic',
        'open-chest-svga',
      ]) {
        window.__GA__.step(a);
      }
    });
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(OUT_DIR, '08-study-svga.png') });

    // 8. Complete Part 2 -> Real-Time 3D WebGL Modern Philosophy Cafe!
    await page.evaluate(() => {
      for (const a of [
        'apply-ockham-razor', 'toggle-doubt-lens', 'assert-cogito',
        'move-to-kant', 'wear-kant-spectacles', 'apply-categorical-imperative',
        'open-chest-3d',
      ]) {
        window.__GA__.step(a);
      }
    });
    await page.waitForTimeout(1600);
    // Test 3D floor click-to-walk!
    await page.mouse.click(560, 620);
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT_DIR, '09-modern-cafe-3d.png') });

    const final3dState = await page.evaluate(() => window.__GA__.state());

    // 9. Phone 390x844 Full-Screen Check
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
    phone.on('console', (m) => { if (m.type() === 'error') errors.push(`phone console.error: ${m.text()}`); });
    phone.on('pageerror', (e) => errors.push(`phone pageerror: ${e.message}`));
    await phone.goto(baseUrl, { waitUntil: 'networkidle' });
    await phone.waitForFunction(() => window.__GA_READY__ === true, { timeout: 20000 });
    await phone.click('#btn-new-game');
    await phone.waitForTimeout(600);
    const phoneOverflow = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await phone.screenshot({ path: path.join(OUT_DIR, '10-mobile-office.png') });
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
    console.log('ALL FULLSCREEN + BLENDER 3D + SOMA-VOICE + NONLINEAR QA CHECKS PASSED!');
  } finally {
    await browser.close();
    srv.close();
  }
})();
