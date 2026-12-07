#!/usr/bin/env node
/**
 * Gate 1: Hard Physical Pixel, Palette, and Dither-Zero Forensic Verifier
 * Locked BEFORE art generation so no blurry anti-aliasing, Bayer post-processing,
 * or palette pollution can ever pass as authentic retro hardware art.
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

// Use pixelcore's zero-dep PNG decoder!
const PIXELCORE_PNG = path.resolve(path.dirname(new URL(import.meta.url).pathname), 'lib/png.mjs');
const { decodePNG } = await import(PIXELCORE_PNG);

const CGA_PALETTE_1 = new Set([
  0x000000, // Black
  0x55ffff, // Bright Cyan
  0xff55ff, // Bright Magenta
  0xffffff, // White
  // Allow subtle dark-navy/muted-cyan/magenta variants ONLY if strictMode=false; strict CGA = exact 4 above
]);

const DMG_PALETTE = new Set([
  0x0f380f,
  0x306230,
  0x8bac0f,
  0x9bbc0f,
]);

function rgbHex(r, g, b) {
  return ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff);
}

/**
 * Compute unique colors, exact palette compliance, and 2x2 checkerboard dither ratio
 * inside an optional bounding box [x0, y0, w, h] of a decoded RGBA PNG.
 */
export function analyzePng(pngPath, opts = {}) {
  const buf = readFileSync(pngPath);
  const { width, height, data } = decodePNG(buf);
  const x0 = opts.box ? Math.max(0, Math.floor(opts.box[0])) : 0;
  const y0 = opts.box ? Math.max(0, Math.floor(opts.box[1])) : 0;
  const x1 = opts.box ? Math.min(width, Math.floor(opts.box[0] + opts.box[2])) : width;
  const y1 = opts.box ? Math.min(height, Math.floor(opts.box[1] + opts.box[3])) : height;

  const colors = new Map();
  let offPalette = 0;
  let total = 0;

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * width + x) * 4;
      const c = rgbHex(data[i], data[i + 1], data[i + 2]);
      colors.set(c, (colors.get(c) || 0) + 1);
      if (opts.palette && !opts.palette.has(c)) offPalette++;
      total++;
    }
  }

  // Detect true 3x3 repeating checkerboard dithering (a b a / b a b / a b a where a !== b)
  // Unlike a single 2x2 diagonal letter corner, 3x3 alternating pixels ONLY happen in dithering!
  let checkerPixels = 0;
  let checkedCells = 0;
  const pxAt = (x, y) => {
    const i = (y * width + x) * 4;
    return rgbHex(data[i], data[i + 1], data[i + 2]);
  };
  for (let y = y0; y < y1 - 2; y++) {
    for (let x = x0; x < x1 - 2; x++) {
      const a = pxAt(x, y);
      const b = pxAt(x + 1, y);
      checkedCells++;
      if (
        a !== b &&
        pxAt(x + 2, y) === a &&
        pxAt(x, y + 1) === b &&
        pxAt(x + 1, y + 1) === a &&
        pxAt(x + 2, y + 1) === b &&
        pxAt(x, y + 2) === a &&
        pxAt(x + 1, y + 2) === b &&
        pxAt(x + 2, y + 2) === a
      ) {
        checkerPixels++;
      }
    }
  }
  const checkerRatio = checkedCells > 0 ? checkerPixels / checkedCells : 0;

  return {
    width,
    height,
    total,
    uniqueColors: colors.size,
    offPalette,
    checkerRatio,
    topColors: [...colors.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([c, n]) => `#${c.toString(16).padStart(6, '0')}(${((n / total) * 100).toFixed(1)}%)`),
  };
}

/**
 * Static code hygiene check: forbids Bayer/Floyd post-process dithering over scenes
 * and forbids primitive snowman character assembly in the codebase.
 */
export function checkCodeHygiene(repoRoot) {
  const failures = [];
  const rustWasm = path.join(repoRoot, 'crates/philosopher-wasm/src/lib.rs');
  if (existsSync(rustWasm)) {
    const src = readFileSync(rustWasm, 'utf8');
    if (/BAYER4|apply_era_filter/.test(src)) {
      failures.push('FORBIDDEN: Bayer post-process filter still exists in crates/philosopher-wasm/src/lib.rs');
    }
  }
  const stage2d = path.join(repoRoot, 'game/stage2d.js');
  if (existsSync(stage2d)) {
    const src = readFileSync(stage2d, 'utf8');
    if (/apply_era_filter/.test(src)) {
      failures.push('FORBIDDEN: stage2d.js still calls apply_era_filter dithering hack');
    }
  }
  return failures;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const mode = args[0] || 'all';
  const failures = [];

  if (mode === 'hygiene' || mode === 'all') {
    failures.push(...checkCodeHygiene(repoRoot));
  }

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--cga' && args[i + 1]) {
      const p = args[++i];
      const r = analyzePng(p, { palette: CGA_PALETTE_1 });
      console.log('[CGA]', path.basename(p), r);
      if (r.uniqueColors > 4) failures.push(`${p}: CGA uniqueColors=${r.uniqueColors} > 4`);
      if (r.offPalette > 0) failures.push(`${p}: CGA offPalette=${r.offPalette} (anti-aliasing detected!)`);
      if (r.checkerRatio > 0.005) failures.push(`${p}: CGA checkerRatio=${(r.checkerRatio * 100).toFixed(2)}% > 0.5% (dithering detected!)`);
    } else if (args[i] === '--cga-logo' && args[i + 1]) {
      const p = args[++i];
      // Top 58% holds the giant logo — strictly 0.00% checkerboard dithering allowed!
      const rFull = analyzePng(p, { palette: CGA_PALETTE_1 });
      const rLogo = analyzePng(p, { palette: CGA_PALETTE_1, box: [16, 12, rFull.width - 32, Math.floor(rFull.height * 0.58)] });
      console.log('[CGA-TITLE]', path.basename(p), { full: rFull, logo: rLogo });
      if (rFull.uniqueColors > 4) failures.push(`${p}: title uniqueColors=${rFull.uniqueColors} > 4`);
      if (rFull.offPalette > 0) failures.push(`${p}: title offPalette=${rFull.offPalette} (AA detected!)`);
      if (rLogo.checkerRatio > 0) failures.push(`${p}: title logo checkerRatio=${(rLogo.checkerRatio * 100).toFixed(2)}% != 0%`);
    } else if (args[i] === '--dmg' && args[i + 1]) {
      const p = args[++i];
      const r = analyzePng(p, { palette: DMG_PALETTE });
      console.log('[DMG]', path.basename(p), r);
      if (r.uniqueColors > 4) failures.push(`${p}: DMG uniqueColors=${r.uniqueColors} > 4`);
      if (r.offPalette > 0) failures.push(`${p}: DMG offPalette=${r.offPalette} (AA detected!)`);
      if (r.checkerRatio > 0.02) failures.push(`${p}: DMG checkerRatio=${(r.checkerRatio * 100).toFixed(2)}% > 2%`);
    } else if (args[i] === '--ega' && args[i + 1]) {
      const p = args[++i];
      const r = analyzePng(p);
      console.log('[EGA-16]', path.basename(p), r);
      if (r.uniqueColors > 16) failures.push(`${p}: EGA uniqueColors=${r.uniqueColors} > 16`);
      if (r.checkerRatio > 0.03) failures.push(`${p}: EGA checkerRatio=${(r.checkerRatio * 100).toFixed(2)}% > 3%`);
    } else if (args[i] === '--vga' && args[i + 1]) {
      const p = args[++i];
      const r = analyzePng(p);
      console.log('[VGA-256]', path.basename(p), r);
      if (r.uniqueColors > 256) failures.push(`${p}: VGA uniqueColors=${r.uniqueColors} > 256`);
    }
  }

  if (failures.length > 0) {
    console.error('\nGATE 1 (ERA PHYSICS) FAILED:');
    for (const f of failures) console.error('  ✗', f);
    process.exit(1);
  }
  console.log('\nGATE 1 (ERA PHYSICS) PASSED!');
}
