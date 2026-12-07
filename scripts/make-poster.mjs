#!/usr/bin/env node
// Composes a crisp 1920x1080 16:9 gallery poster.jpg from real captured era screenshots
// showing the Evoland progression: 8-bit B&W → 16-bit Cave → Real-Time 3D Modern Demo!
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const shotsDir = process.argv[2];
const outFile = process.argv[3];
if (!shotsDir || !outFile) {
  console.error('Usage: node scripts/make-poster.mjs <shots-dir> <out-poster.jpg>');
  process.exit(1);
}

const require = createRequire(import.meta.url);
const home = process.env.HOME || '';
const playwright = require(process.env.PLAYWRIGHT_PATH || path.join(home, '2lab.ai/_ref/Game-Anything/node_modules/playwright'));

const toDataUri = (file) => `data:image/png;base64,${readFileSync(path.join(shotsDir, file)).toString('base64')}`;
const img8bw = toDataUri('01-era0-8bit-bw.png');
const img16 = toDataUri('05-era2-16bit-plato-cave.png');
const img3d = toDataUri('08-era4-3d-modern-demo.png');

mkdirSync(path.dirname(outFile), { recursive: true });

const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1920px;
    height: 1080px;
    background: #090c14;
    color: #f4f7ff;
    font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard", sans-serif;
    overflow: hidden;
    display: grid;
    grid-template-rows: 1fr auto;
    padding: 56px 64px 48px;
    gap: 32px;
  }
  .triptych {
    display: grid;
    grid-template-columns: 1fr 1fr 1.15fr;
    gap: 24px;
    align-items: stretch;
  }
  .panel {
    position: relative;
    border-radius: 12px;
    overflow: hidden;
    border: 2px solid rgba(255,255,255,0.14);
    background: #0d111a;
    display: flex;
    flex-direction: column;
  }
  .panel.era0 { border-color: #8ea894; }
  .panel.era2 { border-color: #f3c14b; }
  .panel.era4 { border-color: #5cd8ff; box-shadow: 0 0 48px rgba(92,216,255,0.22); }
  .panel img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center top;
    flex: 1;
  }
  .tag {
    position: absolute;
    left: 18px;
    bottom: 18px;
    padding: 8px 16px;
    border-radius: 6px;
    font-size: 22px;
    font-weight: 800;
    background: rgba(8, 12, 20, 0.88);
    border: 1.5px solid currentColor;
  }
  .era0 .tag { color: #d8e8d4; }
  .era2 .tag { color: #f3c14b; }
  .era4 .tag { color: #5cd8ff; }
  .footer {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    border-top: 2px solid rgba(255,255,255,0.14);
    padding-top: 24px;
  }
  .kicker {
    font-size: 22px;
    letter-spacing: 0.14em;
    color: #5cd8ff;
    font-weight: 700;
    margin-bottom: 10px;
  }
  h1 {
    font-size: 62px;
    font-weight: 800;
    letter-spacing: -0.02em;
    line-height: 1.05;
  }
  .sub {
    margin-top: 10px;
    font-size: 26px;
    color: #a9b9d6;
  }
  .badges {
    display: flex;
    gap: 12px;
  }
  .badge {
    padding: 10px 18px;
    border: 1.5px solid rgba(255,255,255,0.24);
    border-radius: 999px;
    font-size: 21px;
    font-weight: 700;
    color: #e4ecfa;
  }
</style>
</head>
<body>
  <div class="triptych">
    <div class="panel era0">
      <img src="${img8bw}" />
      <div class="tag">ERA 0 · 8비트 흑백 (탈레스)</div>
    </div>
    <div class="panel era2">
      <img src="${img16}" />
      <div class="tag">ERA 2 · 16비트 포인트앤클릭 (플라톤)</div>
    </div>
    <div class="panel era4">
      <img src="${img3d}" />
      <div class="tag">ERA 4 · 실시간 3D WebGL2 (모던 데모)</div>
    </div>
  </div>
  <div class="footer">
    <div>
      <div class="kicker">2LAB.AI / LEARN · 01 · PHILOSOPHY ADVENTURE</div>
      <h1>아포리아 탐정단: 철학의 진화</h1>
      <div class="sub">8비트 흑백 고대 철학에서 실시간 3D 모던 철학까지 — 포인트 앤 클릭 어드벤처</div>
    </div>
    <div class="badges">
      <div class="badge">Rust → WASM</div>
      <div class="badge">WebGL2 3D</div>
      <div class="badge">Game-Anything</div>
    </div>
  </div>
</body>
</html>`;

const browser = await playwright.chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.setContent(html, { waitUntil: 'load' });
  await page.screenshot({ path: outFile, type: 'jpeg', quality: 90 });
  console.log(`Generated poster: ${outFile}`);
} finally {
  await browser.close();
}
