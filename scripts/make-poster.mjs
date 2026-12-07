#!/usr/bin/env node
// Composes a crisp 1920x1080 16:9 gallery poster.jpg from real captured v2.0 screenshots:
// 2-bit 320x200 Prologue → Blender 3D Portrait + Korean Voice Karaoke → Walkable Real-Time 3D Café.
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
const imgPrologue = toDataUri('03-office-2bit-walk.png');
const imgPortrait = toDataUri('06-thales-70pct-3d.png');
const img3d = toDataUri('09-modern-cafe-3d.png');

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
    padding: 44px 56px 38px;
    gap: 26px;
  }
  .collage {
    display: grid;
    grid-template-columns: 1.84fr 1fr;
    gap: 22px;
    min-height: 0;
  }
  .right-stack {
    display: grid;
    grid-template-rows: 1fr 1fr;
    gap: 22px;
    min-height: 0;
  }
  .panel {
    position: relative;
    border-radius: 12px;
    overflow: hidden;
    border: 2px solid rgba(255,255,255,0.16);
    background: #0a0f19;
    min-height: 0;
  }
  .panel.era0 { border-color: #9cb5a0; }
  .panel.era2 { border-color: #f3c14b; box-shadow: 0 0 42px rgba(243,193,75,0.16); background: #0a0f19; }
  .panel.era4 { border-color: #5cd8ff; box-shadow: 0 0 36px rgba(92,216,255,0.20); }
  .panel img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center center;
    display: block;
  }
  .panel.era2 img {
    object-fit: contain;
  }
  .tag {
    position: absolute;
    left: 16px;
    top: 16px;
    padding: 7px 14px;
    border-radius: 6px;
    font-size: 19px;
    font-weight: 800;
    background: rgba(8, 12, 20, 0.86);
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
  <div class="collage">
    <div class="panel era2">
      <img src="${imgPortrait}" />
      <div class="tag">BLENDER 3D 초상화 · 한국어 풀보이스 노래방 자막</div>
    </div>
    <div class="right-stack">
      <div class="panel era0">
        <img src="${imgPrologue}" style="image-rendering: pixelated;" />
        <div class="tag">2-BIT 320×200 · 탐정 사무소 프롤로그</div>
      </div>
      <div class="panel era4">
        <img src="${img3d}" />
        <div class="tag">REAL-TIME 3D · 비선형 철학 탐험</div>
      </div>
    </div>
  </div>
  <div class="footer">
    <div>
      <div class="kicker">2LAB.AI / LEARN · 01 · PHILOSOPHY ADVENTURE</div>
      <h1>아포리아 탐정단: 철학의 진화</h1>
      <div class="sub">2비트 320×200 흑백 프롤로그에서 블렌더 3D·한국어 음성 동기화까지 — 샘 &amp; 맥스 스타일 포인트 앤 클릭</div>
    </div>
    <div class="badges">
      <div class="badge">Rust → WASM</div>
      <div class="badge">Blender 3D</div>
      <div class="badge">Korean Voice Sync</div>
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
