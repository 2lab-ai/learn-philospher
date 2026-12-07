/**
 * xikhar/pixelcore Multi-Era Room Composer (8 Museum-Grade Architectural Scenes)
 * Look Round 2 Art-Directed Pass:
 *   - CGA 320x200 4-Color (Ultima III): full viewport-fitted noir detective office, crisp blinds,
 *     corkboard with clue strings, unmistakable glowing Logos Pill bottle, 0% dither, 0% AA!
 *   - DMG 320x200 4-Shade (Link's Awakening): stepped Doric pediment temple, curved Greek trireme,
 *     tripod steam cauldron, faceted ice crystal on dark stone plinth, 0% dither, 0% AA!
 *   - EGA 320x200 16-Color: organic curving stone-banked Heraclitus river, classical Marble Shrine
 *     of Being, roaring bronze tripod brazier, Mediterranean cypress hills!
 *   - VGA 480x270 256-Color (LucasArts): full pixelcore deferred lighting, dramatic Plato's Cave
 *     sunlit exit with distant landscape + diagonal shafts + recognizable Platonic shadow puppets!
 *   - SVGA 640x360 Lit Pixel Art: heavy solid interlocking rotating brass gears, Roman-numeral
 *     clock face, hanging lanterns, dust motes, starry Prism Portal (clocktower-interior-dusk feel)!
 */
import {
  setFrame, layerStack, bakeScene, Z, OCC_CAST,
  rampFrom, buildPalette, registerPalette, hexToLinear,
  shapeRect, shapePoly, shapeEllipse, shapeBlob, shapeEdge, shapeOp,
  formFlat, formPlane, formRound, formRelief, formBevel, formFacet,
  patternOf, paintSurface, bakeOcclusion, makeStyle,
} from './pixelcore/pixelcore.js';
import { ERA_PALETTES, getFigurePaletteColors } from './pixelcore-figures.js';

export const ERA_SPEC = {
  '2bit-mono': { w: 320, h: 200, lit: false, dither: 0, label: '1983 CGA 4-COLOR' },
  '8bit-bw': { w: 320, h: 200, lit: false, dither: 0, label: '1989 DMG 4-SHADE' },
  '8bit-color': { w: 320, h: 200, lit: false, dither: 0, label: '1988 EGA 16-COLOR' },
  '16bit-scumm': { w: 480, h: 270, lit: true, dither: 0.012, label: '1993 VGA 256-COLOR' },
  'svga-painterly': { w: 640, h: 360, lit: true, dither: 0.015, label: '1997 SVGA LIT PIXEL' },
};

function eraRamps(eraId, roomId) {
  if (eraId === '2bit-mono') {
    const B = 0x000000, C = 0x55ffff, M = 0xff55ff, W = 0xffffff;
    return {
      palKey: 'cga4', palette: [B, C, M, W],
      sky: [B, B, B, C], far: [B, B, M, C], wall: [B, B, M, C], floor: [B, B, C, W],
      wood: [B, M, M, W], marble: [B, C, W, W], water: [B, C, C, W], foliage: [B, C, M, W],
      accent: [B, M, C, W], gold: [B, C, W, W], glow: [M, C, W, W],
      ink: B, hi: W, cyn: C, mag: M,
    };
  }
  if (eraId === '8bit-bw') {
    const D0 = 0x0f380f, D1 = 0x306230, D2 = 0x8bac0f, D3 = 0x9bbc0f;
    return {
      palKey: 'dmg4', palette: [D0, D1, D2, D3],
      sky: [D2, D3, D3, D3], far: [D1, D2, D2, D3], wall: [D0, D1, D2, D3], floor: [D0, D1, D2, D3],
      wood: [D0, D1, D1, D2], marble: [D1, D2, D3, D3], water: [D0, D1, D2, D3], foliage: [D0, D1, D2, D2],
      accent: [D0, D1, D3, D3], gold: [D1, D2, D3, D3], glow: [D2, D3, D3, D3],
      ink: D0, hi: D3, cyn: D2, mag: D1,
    };
  }
  if (eraId === '8bit-color') {
    const P = ERA_PALETTES['8bit-color'].colors;
    return {
      palKey: 'ega16', palette: P,
      sky: [0x1d4e89, 0x3d8ed0, 0x88d4ec, 0xf4f2e6],
      far: [0x252a40, 0x58627a, 0xa8b0bd, 0x88d4ec],
      wall: [0x252a40, 0x58627a, 0xa8b0bd, 0xf4f2e6],
      floor: [0x6b3a1e, 0xb67238, 0xe6b468, 0xf4f2e6],
      wood: [0x0d0e15, 0x6b3a1e, 0xb67238, 0xe6b468],
      marble: [0x252a40, 0x58627a, 0xa8b0bd, 0xf4f2e6],
      water: [0x1d4e89, 0x3d8ed0, 0x88d4ec, 0xf4f2e6],
      foliage: [0x0d0e15, 0x2b6a3c, 0x5fa64d, 0xf7df68],
      accent: [0x6b3a1e, 0xb82c2c, 0xe86c28, 0xf7df68],
      gold: [0x6b3a1e, 0xb67238, 0xe6b468, 0xf7df68],
      glow: [0xb82c2c, 0xe86c28, 0xf7df68, 0xf4f2e6],
      ink: 0x0d0e15, hi: 0xf4f2e6, cyn: 0x88d4ec, mag: 0xe86c28,
    };
  }

  const darkInterior = ['office-prologue', 'plato-cave', 'ockham-descartes-study', 'kant-clocktower'].includes(roomId);
  const sky = darkInterior
    ? rampFrom([0x0b0e1a, 0x182038, 0x2c3c60, 0x546e9a], 6)
    : rampFrom([0x1c4a82, 0x3b7ec0, 0x7cb8e4, 0xd8eef8], 6);
  const far = darkInterior
    ? rampFrom([0x101320, 0x222638, 0x3a4058, 0x5c6482], 5)
    : rampFrom([0x2d4868, 0x567494, 0x8ea8be, 0xc8d8e6], 5);
  const wall = roomId === 'plato-cave'
    ? rampFrom([0x181312, 0x382a22, 0x624a3a, 0x907058, 0xc09e7e], 6)
    : roomId === 'kant-clocktower'
      ? rampFrom([0x1a1522, 0x352c40, 0x5a4c64, 0x86748e, 0xb4a2b8], 6)
      : roomId === 'ockham-descartes-study'
        ? rampFrom([0x18110e, 0x38261c, 0x62422e, 0x906646, 0xc0946a], 6)
        : rampFrom([0x36302a, 0x6e6458, 0xa89c8a, 0xd6ccb8, 0xf2ece0], 6);
  const floor = darkInterior
    ? rampFrom([0x1a1414, 0x3a2a22, 0x644838, 0x926c52, 0xc09a76], 6)
    : rampFrom([0x3c342a, 0x726452, 0xa8967c, 0xd4c4a8, 0xefe6d2], 6);
  const wood = rampFrom([0x180e0a, 0x3e2416, 0x724428, 0xa86e42, 0xd4a06c], 6);
  const marble = rampFrom([0x303440, 0x686e7c, 0xa4aab8, 0xd8dce4, 0xf6f6f4], 6);
  const water = rampFrom([0x0e2848, 0x1c5286, 0x3a88bc, 0x7cc4e4, 0xd8f2fc], 6);
  const foliage = rampFrom([0x102414, 0x244c26, 0x467c3c, 0x78ac58, 0xb4d682], 5);
  const accent = rampFrom([0x380c12, 0x841e24, 0xcc3e2c, 0xf0843c, 0xfce078], 6);
  const gold = rampFrom([0x342008, 0x6e4814, 0xb27e24, 0xe4b84c, 0xfce898], 6);
  const glow = rampFrom([0x5a240e, 0xc25c1e, 0xf4a438, 0xfce488, 0xfffce0], 5);

  const palKey = `${eraId}:${roomId}`;
  const figCols = getFigurePaletteColors(eraId);
  const palette = buildPalette({
    ramps: [sky, far, wall, floor, wood, marble, water, foliage, accent, gold, glow],
    colors: figCols,
  });

  return {
    palKey, palette, sky, far, wall, floor, wood, marble, water, foliage, accent, gold, glow,
    ink: 0x0e0e14, hi: 0xf8f6ec, cyn: 0x7cc4e4, mag: 0xe87c54,
  };
}

function paintBox(pb, x, y, w, h, ramp, bodyIdx, z, opts = {}) {
  const ix = Math.round(x), iy = Math.round(y), iw = Math.max(1, Math.round(w)), ih = Math.max(1, Math.round(h));
  const unlit = opts.unlit ?? false;
  const mat = {
    ramp,
    body: Math.min(ramp.length - 1, Math.max(0, bodyIdx)),
    pattern: opts.pattern || null,
    wear: opts.wear ?? 0,
    occ: opts.occ ?? 0,
    emis: opts.emis ?? 0,
    light: unlit ? { unlit: true } : (opts.light || undefined),
    seed: opts.seed || 7,
  };
  const form = opts.form || formFlat({ origin: [ix, iy] });
  paintSurface(pb, shapeRect(ix, iy, iw, ih), form, mat, { z });
  if (opts.border !== undefined && opts.border !== null) {
    const bMat = { ramp: [opts.border, opts.border], body: 0, light: { unlit: true }, occ: 0 };
    const bz = Math.max(0.2, z - 0.004);
    paintSurface(pb, shapeRect(ix, iy, iw, 1), formFlat(), bMat, { z: bz });
    paintSurface(pb, shapeRect(ix, iy + ih - 1, iw, 1), formFlat(), bMat, { z: bz });
    paintSurface(pb, shapeRect(ix, iy, 1, ih), formFlat(), bMat, { z: bz });
    paintSurface(pb, shapeRect(ix + iw - 1, iy, 1, ih), formFlat(), bMat, { z: bz });
  }
}

function paintLine(pb, x0, y0, x1, y1, col, z) {
  const mat = { ramp: [col, col], body: 0, light: { unlit: true }, occ: 0 };
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps);
    const y = Math.round(y0 + ((y1 - y0) * i) / steps);
    paintSurface(pb, shapeRect(x, y, 1, 1), formFlat(), mat, { z });
  }
}

/** Paint a shaded two-tone beveled mechanical brass gear (rim + highlight ring + spokes + hub + teeth)! */
function paintSolidGear(pb, cx, cy, outerR, teeth, ramp, bodyIdx, z, unlit) {
  const innerR = Math.max(4, Math.round(outerR * 0.72));
  const midR = Math.max(5, Math.round(outerR * 0.86));
  const hubR = Math.max(4, Math.round(outerR * 0.24));
  const hiIdx = Math.min(ramp.length - 1, bodyIdx + 2);
  const rim = shapeOp(shapeEllipse(cx, cy, outerR, outerR), shapeEllipse(cx, cy, innerR, innerR), 'sub');
  const bevelRing = shapeOp(shapeEllipse(cx, cy, midR, midR), shapeEllipse(cx, cy, innerR + 1, innerR + 1), 'sub');
  const mat = { ramp, body: bodyIdx, light: unlit ? { unlit: true } : undefined, occ: 0 };
  const hiMat = { ramp, body: hiIdx, light: unlit ? { unlit: true } : undefined, occ: 0 };
  paintSurface(pb, rim, formFlat(), mat, { z });
  paintSurface(pb, bevelRing, formFlat(), hiMat, { z: z - 0.001 });
  // Gear teeth around perimeter
  const toothW = Math.max(3, Math.round((outerR * 2 * Math.PI) / (teeth * 2.2)));
  const toothH = Math.max(3, Math.round(outerR * 0.16));
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const tx = Math.round(cx + Math.cos(a) * (outerR + toothH * 0.35));
    const ty = Math.round(cy + Math.sin(a) * (outerR + toothH * 0.35));
    paintSurface(pb, shapeRect(tx - Math.floor(toothW / 2), ty - Math.floor(toothW / 2), toothW, toothW), formFlat(), i % 2 === 0 ? hiMat : mat, { z });
  }
  // 6 beveled brass spokes
  for (let s = 0; s < 6; s++) {
    const a = (s / 6) * Math.PI * 2;
    const x1 = cx + Math.cos(a) * innerR;
    const y1 = cy + Math.sin(a) * innerR;
    const dx = -Math.sin(a) * Math.max(1.8, outerR * 0.055);
    const dy = Math.cos(a) * Math.max(1.8, outerR * 0.055);
    paintSurface(pb, shapePoly([cx - dx, cy - dy, cx + dx, cy + dy, x1 + dx, y1 + dy, x1 - dx, y1 - dy]), formFlat(), s % 2 === 0 ? hiMat : mat, { z });
  }
  // Highlighted hub + dark axle bore
  paintSurface(pb, shapeEllipse(cx, cy, hubR, hubR), formFlat(), hiMat, { z: z - 0.002 });
  paintSurface(pb, shapeEllipse(cx, cy, Math.max(2, Math.round(hubR * 0.42)), Math.max(2, Math.round(hubR * 0.42))), formFlat(), { ramp: [0x0e0e14, 0x0e0e14], body: 0, light: { unlit: true } }, { z: z - 0.004 });
}

export function buildRoomScene(roomId, eraId) {
  const spec = ERA_SPEC[eraId] || ERA_SPEC['16bit-scumm'];
  const W = spec.w;
  const H = spec.h;
  setFrame(W, H);
  // In Era 0 (Ultima III CGA), ALL room architecture sits cleanly inside the left 222x154 viewport!
  const VW = eraId === '2bit-mono' ? 222 : W;
  const VH = eraId === '2bit-mono' ? 154 : H;
  const fx = (f) => Math.round(f * VW);
  const fy = (f) => Math.round(f * VH);
  const R = eraRamps(eraId, roomId);
  const unlit = !spec.lit;

  registerPalette(R.palKey, R.palette);

  const isDark = ['office-prologue', 'plato-cave', 'ockham-descartes-study', 'kant-clocktower'].includes(roomId);
  const stack = layerStack({
    planes: 2,
    near: 0,
    sky: true,
    haze: unlit
      ? { color: R.sky[0], from: 0, to: 0 }
      : isDark
        ? { color: R.far[0], from: 0.12, to: 0.42 }
        : { preset: 'day', color: R.sky[Math.min(3, R.sky.length - 1)] },
  });

  const lamps = [];
  const animHooks = [];

  const stages = [
    {
      name: 'sky',
      paint(ctx) {
        const sky = ctx.layers.sky;
        const bands = R.sky.length;
        const horizon = fy(0.56);
        for (let b = 0; b < bands; b++) {
          const y0 = Math.floor((b / bands) * horizon);
          const y1 = Math.ceil(((b + 1) / bands) * horizon);
          paintSurface(sky, shapeRect(0, y0, W, Math.max(1, y1 - y0)), formFlat(), { ramp: R.sky, body: b, light: { unlit: true } }, { z: 0.99 });
        }
        paintSurface(sky, shapeRect(0, horizon, W, H - horizon), formFlat(), { ramp: R.sky, body: 0, light: { unlit: true } }, { z: 0.99 });
        if (!isDark) {
          const sunX = fx(roomId === 'miletus-harbor' ? 0.80 : 0.20);
          const sunY = fy(0.19);
          const sr = Math.max(6, Math.round(VH * 0.06));
          paintSurface(sky, shapeEllipse(sunX, sunY, sr, sr), formFlat(), { ramp: R.glow, body: R.glow.length - 1, emis: unlit ? 0 : 120, light: { unlit: true } }, { z: 0.98 });
        }
      },
    },
    {
      name: `room-${roomId}`,
      paint(ctx) {
        const bg2 = ctx.layers.bg2;
        const bg1 = ctx.layers.bg1;
        const surf = ctx.layers.surface;
        const zBg2 = stack.planes[1].z;
        const zBg1 = stack.planes[0].z;
        const borderInk = unlit ? (eraId === '2bit-mono' ? R.cyn : R.ink) : null;

        if (roomId === 'office-prologue') {
          // === ACT 0: DETECTIVE GYEON-YU'S NOIR OFFICE (100% fitted inside Ultima III viewport!) ===
          const floorY = fy(0.66);
          paintBox(bg1, 0, 0, VW, floorY, R.wall, unlit ? 0 : 1, zBg1, {
            unlit,
            pattern: unlit ? null : patternOf('boards', { cell: [Math.max(10, fx(0.06)), Math.max(18, fy(0.18))], seed: 11 }),
          });
          // Ceiling pendant lamp wire + shade
          paintBox(bg1, fx(0.49), fy(0.02), 2, fy(0.10), R.gold, 2, zBg1 - 0.015, { unlit });
          paintSurface(bg1, shapePoly([fx(0.42), fy(0.15), fx(0.46), fy(0.10), fx(0.54), fy(0.10), fx(0.58), fy(0.15)]), formFlat(), { ramp: R.gold, body: 2, light: unlit ? { unlit: true } : undefined }, { z: zBg1 - 0.02 });
          // Wainscot molding
          paintBox(bg1, 0, floorY - fy(0.09), VW, fy(0.09), R.wood, 1, zBg1 - 0.01, { unlit, border: borderInk });
          // Floor
          paintBox(surf, 0, floorY, VW, VH - floorY, R.floor, unlit ? 0 : 1, Z.WALL, {
            unlit,
            form: unlit ? formFlat() : formPlane({ pitch: 66, horizon: fy(0.32) }),
            pattern: unlit ? null : patternOf('boards', { cell: [Math.max(10, fx(0.06)), Math.max(8, fy(0.05))], seed: 12 }),
          });
          if (unlit) {
            const lineCol = eraId === '2bit-mono' ? R.mag : R.ink;
            const lMat = { ramp: [lineCol, lineCol], body: 0, light: { unlit: true } };
            paintSurface(surf, shapeRect(0, floorY, VW, 1), formFlat(), lMat, { z: Z.WALL - 0.01 });
            for (let k = 1; k <= 3; k++) {
              const py = floorY + Math.round((VH - floorY) * (k / 4));
              paintSurface(surf, shapeRect(0, py, VW, 1), formFlat(), lMat, { z: Z.WALL - 0.01 });
            }
          }

          // Left Noir Venetian Blind Window
          const wx = fx(0.04), wy = fy(0.11), ww = fx(0.24), wh = fy(0.45);
          paintBox(bg1, wx, wy, ww, wh, R.sky, unlit ? 0 : 2, zBg1 - 0.02, { unlit, border: eraId === '2bit-mono' ? R.cyn : R.hi });
          for (let s = 0; s < 7; s++) {
            const sy = wy + 3 + Math.round((wh - 6) * (s / 7));
            const sh = Math.max(2, Math.round((wh - 12) / 14));
            paintBox(bg1, wx + 2, sy, ww - 4, sh, R.marble, unlit ? 2 : 3, zBg1 - 0.03, { unlit });
          }

          // Center-Back Evidence Corkboard with pinned clue cards & red/magenta connecting strings!
          const bx = fx(0.33), by = fy(0.19), bw = fx(0.30), bh = fy(0.32);
          paintBox(bg1, bx, by, bw, bh, R.wood, unlit ? 1 : 2, zBg1 - 0.02, { unlit, border: eraId === '2bit-mono' ? R.mag : R.ink });
          paintBox(bg1, bx + 2, by + 2, bw - 4, bh - 4, R.floor, unlit ? 0 : 1, zBg1 - 0.025, { unlit });
          const cPts = [
            [bx + Math.round(bw * 0.14), by + Math.round(bh * 0.16), Math.round(bw * 0.24), Math.round(bh * 0.26)],
            [bx + Math.round(bw * 0.56), by + Math.round(bh * 0.14), Math.round(bw * 0.28), Math.round(bh * 0.28)],
            [bx + Math.round(bw * 0.20), by + Math.round(bh * 0.56), Math.round(bw * 0.26), Math.round(bh * 0.26)],
            [bx + Math.round(bw * 0.58), by + Math.round(bh * 0.54), Math.round(bw * 0.24), Math.round(bh * 0.28)],
          ];
          // Red/magenta investigation yarn connecting clue cards!
          paintLine(bg1, cPts[0][0] + 6, cPts[0][1] + 5, cPts[1][0] + 6, cPts[1][1] + 5, eraId === '2bit-mono' ? R.mag : R.accent[2], zBg1 - 0.028);
          paintLine(bg1, cPts[1][0] + 6, cPts[1][1] + 5, cPts[2][0] + 6, cPts[2][1] + 5, eraId === '2bit-mono' ? R.cyn : R.accent[2], zBg1 - 0.028);
          paintLine(bg1, cPts[2][0] + 6, cPts[2][1] + 5, cPts[3][0] + 6, cPts[3][1] + 5, eraId === '2bit-mono' ? R.mag : R.accent[2], zBg1 - 0.028);
          for (const [cx, cy, cw, ch] of cPts) {
            paintBox(bg1, cx, cy, Math.max(4, cw), Math.max(4, ch), R.marble, R.marble.length - 1, zBg1 - 0.032, { unlit, border: R.ink });
          }

          // Detective Desk cleanly INSIDE viewport (x = 0.45..0.77)!
          const dx = fx(0.45), dy = fy(0.60), dw = fx(0.32), dh = fy(0.22);
          paintBox(surf, dx, dy, dw, dh, R.wood, unlit ? 1 : 2, Z.PROP, {
            unlit,
            form: unlit ? formFlat() : formBevel(shapeRect(dx, dy, dw, dh), { width: 3 }),
            border: eraId === '2bit-mono' ? R.cyn : R.ink,
            occ: unlit ? 0 : OCC_CAST,
          });
          paintBox(surf, dx - 2, dy, dw + 4, Math.max(3, fy(0.03)), R.gold, unlit ? 2 : 3, Z.PROP - 0.01, { unlit, border: R.ink });
          // Two desk drawers with crisp brass/white pulls
          paintBox(surf, dx + 4, dy + 6, Math.round(dw * 0.42), Math.round(dh * 0.34), R.floor, unlit ? 0 : 1, Z.PROP - 0.008, { unlit, border: eraId === '2bit-mono' ? R.cyn : R.ink });
          paintBox(surf, dx + dw - Math.round(dw * 0.42) - 4, dy + 6, Math.round(dw * 0.42), Math.round(dh * 0.34), R.floor, unlit ? 0 : 1, Z.PROP - 0.008, { unlit, border: eraId === '2bit-mono' ? R.cyn : R.ink });
          paintBox(surf, dx + Math.round(dw * 0.22), dy + Math.round(dh * 0.42), 5, 2, [R.hi, R.hi], 0, Z.PROP - 0.012, { unlit });
          paintBox(surf, dx + Math.round(dw * 0.72), dy + Math.round(dh * 0.42), 5, 2, [R.hi, R.hi], 0, Z.PROP - 0.012, { unlit });

          // Banker's Desk Lamp (right edge of desk so Logos Pill centers squarely on hitbox x=0.56!)
          const lx = dx + Math.round(dw * 0.80), ly = dy - fy(0.11);
          paintBox(surf, lx + 2, ly + 5, 2, fy(0.08), R.gold, 2, Z.PROP - 0.015, { unlit });
          paintBox(surf, lx - 4, ly, 14, 6, R.glow, R.glow.length - 1, Z.PROP - 0.02, { unlit, emis: unlit ? 0 : 120, border: R.ink });

          // GLOWING LOGOS PILL BOTTLE (right inside take-logos-pill hitbox x=0.56±0.07, clear of Gyeon-yu!)
          const px = fx(0.61), py = dy - fy(0.13);
          // Glass flask body (wide lower vessel + tapered shoulders + narrow neck + cork!)
          paintBox(surf, px - 6, py + 7, 13, 10, R.glow, R.glow.length - 1, Z.PROP - 0.03, {
            unlit, emis: unlit ? 0 : 140, border: eraId === '2bit-mono' ? R.cyn : R.ink,
          });
          paintBox(surf, px - 4, py + 4, 9, 4, R.glow, R.glow.length - 1, Z.PROP - 0.031, {
            unlit, border: eraId === '2bit-mono' ? R.cyn : R.ink,
          });
          paintBox(surf, px - 2, py + 1, 5, 4, R.accent, 1, Z.PROP - 0.033, { unlit, border: R.ink });
          // Pill label band inside bottle (horizontal dark label strip with crisp capsule stripe)
          paintBox(surf, px - 5, py + 10, 11, 4, [R.ink, R.ink], 0, Z.PROP - 0.034, { unlit });
          paintBox(surf, px - 3, py + 11, 7, 2, [eraId === '2bit-mono' ? R.mag : R.accent[2], eraId === '2bit-mono' ? R.mag : R.accent[2]], 0, Z.PROP - 0.036, { unlit });
          // Two unmistakable two-tone capsule pills resting on the desk right next to the bottle!
          paintBox(surf, px + 9, py + 14, 3, 3, [eraId === '2bit-mono' ? R.mag : R.accent[2], eraId === '2bit-mono' ? R.mag : R.accent[2]], 0, Z.PROP - 0.035, { unlit });
          paintBox(surf, px + 12, py + 14, 3, 3, [R.hi, R.hi], 0, Z.PROP - 0.035, { unlit });

          // Right Noir Filing Cabinet cleanly INSIDE viewport (x=0.81..0.96)
          const fx0 = fx(0.81), fy0 = fy(0.26), fw0 = fx(0.15), fh0 = fy(0.52);
          paintBox(surf, fx0, fy0, fw0, fh0, R.wall, unlit ? 1 : 2, Z.PROP + 0.02, { unlit, border: eraId === '2bit-mono' ? R.cyn : R.ink });
          for (let d = 0; d < 3; d++) {
            const dyi = fy0 + 4 + Math.round((fh0 - 8) * (d / 3));
            paintBox(surf, fx0 + 3, dyi, fw0 - 6, Math.round((fh0 - 16) / 3), R.far, unlit ? 0 : 1, Z.PROP + 0.01, { unlit, border: eraId === '2bit-mono' ? R.mag : R.ink });
            paintBox(surf, fx0 + Math.floor(fw0 / 2) - 3, dyi + 5, 6, 2, [R.hi, R.hi], 0, Z.PROP + 0.005, { unlit });
          }

          if (!unlit) {
            lamps.push({ name: 'desk-lamp', x: lx + 3, y: ly + 6, color: hexToLinear(0xffd278), intensity: 1.4, radius: Math.round(W * 0.36), kind: 'point', important: true });
            lamps.push({ name: 'pill-glow', x: px, y: py + 6, color: hexToLinear(0x74e8ff), intensity: 0.95, radius: Math.round(W * 0.18), kind: 'glow' });
          }

          animHooks.push((r, t) => {
            const pulse = Math.floor(t * 4) % 2;
            const sparkCol = eraId === '2bit-mono' ? (pulse ? R.hi : R.cyn) : (pulse ? R.hi : R.gold[R.gold.length - 1]);
            r.batch.style(makeStyle({ z: Z.HERO - 0.05, emis: unlit ? 0 : 160, shade: 'flat' }));
            const off = pulse ? 5 : 3;
            r.batch.rect(px - off, py - 4, 2, 2, sparkCol);
            r.batch.rect(px + off - 1, py - 3, 2, 2, sparkCol);
            r.batch.rect(px, py - 7 - pulse, 1, 3, sparkCol);
          });
        } else if (roomId === 'miletus-harbor') {
          // === SCENE 1: MILETUS HARBOR (Link's Awakening / Ionian Coastal Masterpiece!) ===
          const seaY = fy(0.46), pierY = fy(0.61);
          // Layered distant Aegean island cliffs + Ionian harbor lighthouse
          paintSurface(bg2, shapeEdge(shapePoly([0, seaY, fx(0.14), fy(0.28), fx(0.28), fy(0.37), fx(0.48), fy(0.25), fx(0.68), fy(0.35), fx(0.86), fy(0.27), VW, fy(0.32), VW, seaY]), { kind: 'step', amp: 2, cell: 5, seed: 21 }), formFlat(), { ramp: R.far, body: 1, light: unlit ? { unlit: true } : undefined }, { z: zBg2 });
          // Tapered Classical Harbor Lighthouse on headland (x=0.48) with stone footing, gallery rail & dome!
          const lhx = fx(0.475), lhy = fy(0.13);
          paintSurface(bg2, shapePoly([lhx - 5, fy(0.28), lhx - 3, lhy + 6, lhx + 4, lhy + 6, lhx + 6, fy(0.28)]), formFlat(), { ramp: R.marble, body: 2, light: unlit ? { unlit: true } : undefined }, { z: zBg2 - 0.01 });
          paintLine(bg2, lhx - 5, fy(0.28), lhx - 3, lhy + 6, R.ink, zBg2 - 0.012);
          paintLine(bg2, lhx + 6, fy(0.28), lhx + 4, lhy + 6, R.ink, zBg2 - 0.012);
          paintBox(bg2, lhx - 5, lhy + 5, 11, 2, [R.ink, R.ink], 0, zBg2 - 0.014, { unlit });
          paintBox(bg2, lhx - 3, lhy + 1, 7, 4, R.glow, R.glow.length - 1, zBg2 - 0.015, { unlit, emis: unlit ? 0 : 120, border: R.ink });
          paintSurface(bg2, shapePoly([lhx - 4, lhy + 1, lhx, lhy - 3, lhx + 5, lhy + 1]), formFlat(), { ramp: [R.ink, R.ink], body: 0, light: { unlit: true } }, { z: zBg2 - 0.018 });

          // Sparkling Aegean Sea
          paintBox(bg1, 0, seaY, VW, pierY - seaY, R.water, unlit ? 1 : 2, zBg1, {
            unlit,
            form: unlit ? formFlat() : formPlane({ pitch: 72, horizon: seaY }),
            light: unlit ? { unlit: true } : { reflect: 0.45, gloss: 0.6, receive: 0.8 },
          });
          // Detailed Curved Greek Trireme Ship with billowing striped sail!
          const sx = fx(0.24), sy = seaY + fy(0.03);
          paintSurface(bg1, shapePoly([sx - fx(0.09), sy + fy(0.05), sx - fx(0.06), sy + fy(0.09), sx + fx(0.06), sy + fy(0.09), sx + fx(0.10), sy + fy(0.04), sx + fx(0.07), sy + fy(0.06), sx - fx(0.06), sy + fy(0.06)]), formFlat(), { ramp: R.wood, body: 0, light: unlit ? { unlit: true } : undefined }, { z: zBg1 - 0.02 });
          paintBox(bg1, sx, sy - fy(0.09), 2, fy(0.15), R.wood, 0, zBg1 - 0.02, { unlit });
          // Curved billowing square sail with horizontal stripe
          paintSurface(bg1, shapePoly([sx - fx(0.05), sy - fy(0.08), sx + fx(0.06), sy - fy(0.07), sx + fx(0.075), sy + fy(0.02), sx - fx(0.045), sy + fy(0.03)]), formFlat(), { ramp: R.marble, body: R.marble.length - 1, light: unlit ? { unlit: true } : undefined }, { z: zBg1 - 0.025 });
          paintBox(bg1, sx - fx(0.045), sy - fy(0.035), fx(0.11), 2, R.accent, 1, zBg1 - 0.028, { unlit });

          // Ancient Ionian Stone Pier (crisp coursed ashlar masonry!)
          paintBox(surf, 0, pierY, VW, VH - pierY, R.marble, 2, Z.WALL, {
            unlit,
            form: unlit ? formFlat() : formPlane({ pitch: 62, horizon: seaY }),
            pattern: patternOf('courses', { cell: [Math.max(14, fx(0.06)), Math.max(7, fy(0.045))], seed: 22 }),
            border: unlit ? R.ink : null,
          });
          // Stone pier coping lip & bollards
          paintBox(surf, 0, pierY, VW, 3, R.marble, R.marble.length - 1, Z.WALL - 0.006, { unlit, border: R.ink });
          for (let i = 0; i < 4; i++) {
            const bx = fx(0.06 + i * 0.21);
            paintBox(surf, bx, pierY - fy(0.04), Math.max(5, fx(0.024)), fy(0.048), R.marble, 1, Z.PROP, { unlit, border: R.ink });
          }

          // Classical Doric Temple on the Right Quay (stepped pediment + fluted columns + stylobate!)
          const tx = fx(0.65), ty = fy(0.13), tw = fx(0.32), th = pierY - ty;
          // Triangular stepped pediment roof (with dark tympanum recessed inside!)
          paintSurface(bg1, shapePoly([tx - 5, ty + fy(0.10), tx + Math.floor(tw / 2), ty, tx + tw + 5, ty + fy(0.10)]), formFlat(), { ramp: R.ink ? [R.ink, R.ink] : R.marble, body: 0, light: { unlit: true } }, { z: zBg1 - 0.028 });
          paintSurface(bg1, shapePoly([tx - 2, ty + fy(0.09), tx + Math.floor(tw / 2), ty + 2, tx + tw + 2, ty + fy(0.09)]), formFlat(), { ramp: R.marble, body: R.marble.length - 1, light: unlit ? { unlit: true } : undefined }, { z: zBg1 - 0.030 });
          paintSurface(bg1, shapePoly([tx + 6, ty + fy(0.08), tx + Math.floor(tw / 2), ty + 5, tx + tw - 6, ty + fy(0.08)]), formFlat(), { ramp: R.marble, body: 1, light: unlit ? { unlit: true } : undefined }, { z: zBg1 - 0.032 });
          // Architrave + dark shadow cella behind columns
          paintBox(bg1, tx, ty + fy(0.095), tw, fy(0.04), R.marble, R.marble.length - 2, zBg1 - 0.033, { unlit, border: R.ink });
          paintBox(bg1, tx + 5, ty + fy(0.135), tw - 10, th - fy(0.165), R.far, 0, zBg1 - 0.024, { unlit });
          // 4 Fluted Doric marble columns with capitals & bases
          for (let c = 0; c < 4; c++) {
            const cx = tx + 4 + Math.round((tw - 14) * (c / 3));
            const cw = Math.max(7, fx(0.032));
            paintBox(bg1, cx - 1, ty + fy(0.135), cw + 2, 3, R.marble, R.marble.length - 1, zBg1 - 0.035, { unlit, border: R.ink });
            paintBox(bg1, cx, ty + fy(0.15), cw, th - fy(0.18), R.marble, R.marble.length - 1, zBg1 - 0.032, {
              unlit,
              form: unlit ? formFlat() : formRound({ of: 'cylinder', box: [cx, ty + fy(0.15), cw, th - fy(0.18)] }),
              border: R.ink,
            });
            // Vertical flute shadow line inside each column
            paintBox(bg1, cx + Math.floor(cw * 0.65), ty + fy(0.155), 1, th - fy(0.19), R.marble, 1, zBg1 - 0.034, { unlit });
          }
          // Stepped temple stylobate base
          paintBox(bg1, tx - 3, pierY - fy(0.035), tw + 6, fy(0.035), R.marble, 2, zBg1 - 0.035, { unlit, border: R.ink });

          // Clue 1: Ornate Bronze Tripod Steam Cauldron (aligned to inspect-steam hitbox x=0.36±0.07!)
          const cx0 = fx(0.39), cy0 = fy(0.66);
          // Tripod legs
          paintLine(surf, cx0 - 8, cy0 + 4, cx0 - 4, cy0 - 6, R.ink, Z.PROP - 0.005);
          paintLine(surf, cx0 + 8, cy0 + 4, cx0 + 4, cy0 - 6, R.ink, Z.PROP - 0.005);
          paintLine(surf, cx0, cy0 + 5, cx0, cy0 - 5, R.ink, Z.PROP - 0.005);
          // Rounded cauldron bowl with dark outline
          paintSurface(surf, shapeEllipse(cx0, cy0 - 7, 10, 7), formFlat(), { ramp: [R.ink, R.ink], body: 0, light: { unlit: true } }, { z: Z.PROP - 0.008 });
          paintSurface(surf, shapeEllipse(cx0, cy0 - 7, 8, 5), formFlat(), { ramp: R.wood, body: 1, light: unlit ? { unlit: true } : undefined }, { z: Z.PROP - 0.010 });
          paintBox(surf, cx0 - 9, cy0 - 12, 18, 3, R.marble, R.marble.length - 1, Z.PROP - 0.012, { unlit, border: R.ink });

          // Clue 2: 3-Spike Multifaceted Ice Crystal Cluster on Stepped Pedestal (aligned to inspect-ice hitbox x=0.24±0.07!)
          const ix0 = fx(0.27), iy0 = fy(0.69);
          paintBox(surf, ix0 - 11, iy0 - 3, 22, 6, R.wall, 0, Z.PROP - 0.006, { unlit, border: R.ink });
          // Left angled crystal shard
          paintSurface(surf, shapePoly([ix0 - 10, iy0 - 12, ix0 - 5, iy0 - 15, ix0 - 2, iy0 - 3, ix0 - 8, iy0 - 3]), formFlat(), { ramp: R.marble, body: 2, light: unlit ? { unlit: true } : undefined }, { z: Z.PROP - 0.009 });
          paintLine(surf, ix0 - 10, iy0 - 12, ix0 - 5, iy0 - 15, R.ink, Z.PROP - 0.010);
          paintLine(surf, ix0 - 10, iy0 - 12, ix0 - 8, iy0 - 3, R.ink, Z.PROP - 0.010);
          // Right angled crystal shard
          paintSurface(surf, shapePoly([ix0 + 10, iy0 - 11, ix0 + 5, iy0 - 14, ix0 + 2, iy0 - 3, ix0 + 8, iy0 - 3]), formFlat(), { ramp: R.marble, body: 2, light: unlit ? { unlit: true } : undefined }, { z: Z.PROP - 0.009 });
          paintLine(surf, ix0 + 10, iy0 - 11, ix0 + 5, iy0 - 14, R.ink, Z.PROP - 0.010);
          paintLine(surf, ix0 + 10, iy0 - 11, ix0 + 8, iy0 - 3, R.ink, Z.PROP - 0.010);
          // Tall central hexagonal crystal spire with crisp facet split!
          paintSurface(surf, shapePoly([ix0, iy0 - 22, ix0 + 5, iy0 - 15, ix0 + 4, iy0 - 3, ix0 - 4, iy0 - 3, ix0 - 5, iy0 - 15]), formFlat(), { ramp: [R.ink, R.ink], body: 0, light: { unlit: true } }, { z: Z.PROP - 0.011 });
          paintSurface(surf, shapePoly([ix0, iy0 - 20, ix0 + 4, iy0 - 14, ix0 + 3, iy0 - 4, ix0, iy0 - 4]), formFlat(), { ramp: R.marble, body: R.marble.length - 1, light: unlit ? { unlit: true } : undefined }, { z: Z.PROP - 0.013 });
          paintSurface(surf, shapePoly([ix0, iy0 - 20, ix0, iy0 - 4, ix0 - 3, iy0 - 4, ix0 - 4, iy0 - 14]), formFlat(), { ramp: R.marble, body: 2, light: unlit ? { unlit: true } : undefined }, { z: Z.PROP - 0.013 });

          animHooks.push((r, t) => {
            const f = Math.floor(t * 3) % 4;
            r.batch.style(makeStyle({ z: zBg1 - 0.01, shade: 'flat' }));
            for (let i = 0; i < 10; i++) {
              const wx = ((i * 33 + f * 5) % (VW - 20)) + 6;
              const wy = seaY + 3 + ((i * 7) % Math.max(8, pierY - seaY - 6));
              r.batch.rect(wx, wy, 5 + (i % 4), 1, R.hi);
            }
            // Swirling steam puffs rising from cauldron
            const st = Math.floor((t * 14) % 16);
            r.batch.style(makeStyle({ z: Z.PROP - 0.02, shade: 'flat' }));
            r.batch.rect(cx0 - 3 + (f % 2), cy0 - 15 - st, 4, 3, R.hi);
            r.batch.rect(cx0 + 1 - (f % 2), cy0 - 18 - ((st + 8) % 16), 3, 2, R.cyn);
          });
        } else if (roomId === 'ephesus-elea') {
          // === SCENE 2: EPHESUS RIVER & ELEA MARBLE SHRINE (16-Color Peak EGA Adventure Art!) ===
          const canalY = fy(0.50);
          const floorY = fy(0.63);
          // Crisp layered Mediterranean cumulus clouds in sky
          paintSurface(bg2, shapeEllipse(fx(0.36), fy(0.20), 18, 6), formFlat(), { ramp: R.marble, body: R.marble.length - 1, light: { unlit: true } }, { z: zBg2 + 0.01 });
          paintSurface(bg2, shapeEllipse(fx(0.42), fy(0.18), 14, 7), formFlat(), { ramp: R.marble, body: R.marble.length - 1, light: { unlit: true } }, { z: zBg2 + 0.01 });
          paintSurface(bg2, shapeEllipse(fx(0.76), fy(0.15), 16, 5), formFlat(), { ramp: R.marble, body: R.marble.length - 1, light: { unlit: true } }, { z: zBg2 + 0.01 });

          // Sculpted multi-peak Mediterranean hills (natural Ionian ridgelines, NOT flat trapezoids!)
          paintSurface(bg2, shapePoly([0, canalY, fx(0.08), fy(0.31), fx(0.16), fy(0.23), fx(0.24), fy(0.32), fx(0.33), fy(0.27), fx(0.47), canalY]), formFlat(), { ramp: R.wood, body: 1, light: unlit ? { unlit: true } : undefined }, { z: zBg2 });
          paintSurface(bg2, shapePoly([fx(0.16), fy(0.23), fx(0.24), fy(0.32), fx(0.20), canalY, fx(0.06), canalY]), formFlat(), { ramp: R.wood, body: 2, light: unlit ? { unlit: true } : undefined }, { z: zBg2 - 0.003 });
          paintSurface(bg2, shapePoly([fx(0.42), canalY, fx(0.60), fy(0.29), fx(0.76), fy(0.21), fx(0.88), fy(0.26), VW, fy(0.31), VW, canalY]), formFlat(), { ramp: R.far, body: 1, light: unlit ? { unlit: true } : undefined }, { z: zBg2 });
          paintSurface(bg2, shapePoly([fx(0.76), fy(0.21), fx(0.86), canalY, fx(0.66), canalY]), formFlat(), { ramp: R.far, body: 2, light: unlit ? { unlit: true } : undefined }, { z: zBg2 - 0.003 });

          // Organic varied Mediterranean cypress & olive trees with sunlit foliage highlights!
          for (const [cx, hFrac] of [[0.06, 0.19], [0.43, 0.15], [0.54, 0.18], [0.94, 0.21]]) {
            const tx = fx(cx), ty = canalY;
            paintBox(bg1, tx - 1, ty - 6, 3, 7, R.wood, 1, zBg1 - 0.008, { unlit });
            paintSurface(bg1, shapeEllipse(tx, ty - Math.round(fy(hFrac) * 0.58), 5, Math.round(fy(hFrac) * 0.52)), formFlat(), { ramp: R.foliage, body: 1, light: unlit ? { unlit: true } : undefined }, { z: zBg1 - 0.010 });
            paintSurface(bg1, shapeEllipse(tx - 1, ty - Math.round(fy(hFrac) * 0.62), 2, Math.round(fy(hFrac) * 0.36)), formFlat(), { ramp: R.foliage, body: 2, light: unlit ? { unlit: true } : undefined }, { z: zBg1 - 0.012 });
          }

          // Flowing Heraclitus River Canal strictly BEHIND the stone promenade embankment (characters NEVER walk on water!)
          paintBox(bg1, 0, canalY, VW, floorY - canalY, R.water, 2, zBg1 - 0.002, { unlit });
          paintBox(bg1, 0, canalY, VW, 2, R.water, 1, zBg1 - 0.005, { unlit });
          // Authentic Sculpted Classical Greek Stone Arch Bridge with arched crown, parapet balustrade, voussoir stones & open water archway!
          const brX = fx(0.39), brW = fx(0.20), brMid = brX + Math.floor(brW / 2);
          const brTop = canalY - 8;
          // Raised arched bridge spandrel masonry body
          const bridgeHull = shapePoly([
            brX - 4, floorY,
            brX, brTop + 5,
            brMid - Math.floor(brW * 0.24), brTop,
            brMid + Math.floor(brW * 0.24), brTop,
            brX + brW, brTop + 5,
            brX + brW + 4, floorY,
          ]);
          const bridgeArchCut = shapeEllipse(brMid, floorY + 2, Math.floor(brW * 0.36), Math.round((floorY - canalY) * 0.88));
          const bridgeSolid = shapeOp(bridgeHull, bridgeArchCut, 'sub');
          paintSurface(bg1, bridgeSolid, formFlat(), {
            ramp: R.marble, body: 2,
            pattern: patternOf('courses', { cell: [7, 4], seed: 39 }),
            light: unlit ? { unlit: true } : undefined,
          }, { z: zBg1 - 0.016 });
          // Crisp dark arch rim + bridge parapet coping + balustrade posts!
          paintLine(bg1, brX - 4, floorY, brX, brTop + 5, R.ink, zBg1 - 0.018);
          paintLine(bg1, brX, brTop + 5, brMid - Math.floor(brW * 0.24), brTop, R.ink, zBg1 - 0.018);
          paintLine(bg1, brMid - Math.floor(brW * 0.24), brTop, brMid + Math.floor(brW * 0.24), brTop, R.ink, zBg1 - 0.018);
          paintLine(bg1, brMid + Math.floor(brW * 0.24), brTop, brX + brW, brTop + 5, R.ink, zBg1 - 0.018);
          paintLine(bg1, brX + brW, brTop + 5, brX + brW + 4, floorY, R.ink, zBg1 - 0.018);
          for (let p = 0; p < 5; p++) {
            const pbx = brX + 2 + Math.round((brW - 5) * (p / 4));
            const pby = p === 0 || p === 4 ? brTop + 2 : brTop - 2;
            paintBox(bg1, pbx, pby, 3, 4, R.marble, R.marble.length - 1, zBg1 - 0.019, { unlit, border: R.ink });
          }

          // Wide Dry Sunlit Flagstone Promenade across the ENTIRE walkable foreground (y = 0.63..1.0)!
          paintBox(surf, 0, floorY, VW, VH - floorY, R.floor, 2, Z.WALL, {
            unlit,
            form: unlit ? formFlat() : formPlane({ pitch: 64, horizon: fy(0.36) }),
            pattern: patternOf('tiles', { cell: [Math.max(14, fx(0.055)), Math.max(8, fy(0.045))], seed: 31 }),
          });
          // Carved marble parapet coping lip along canal edge so water & dry stone terrace separate cleanly!
          paintBox(surf, 0, floorY - 3, VW, 4, R.marble, R.marble.length - 1, Z.WALL - 0.008, { unlit, border: R.ink });

          // Ornate Bronze Fire Brazier Tripod (aligned with Heraclitus hitbox x=0.18..0.24!)
          const bx = fx(0.24), by = fy(0.61);
          paintLine(surf, bx - 7, by + 11, bx - 3, by, R.ink, Z.PROP - 0.004);
          paintLine(surf, bx + 7, by + 11, bx + 3, by, R.ink, Z.PROP - 0.004);
          paintLine(surf, bx, by + 11, bx, by, R.ink, Z.PROP - 0.004);
          paintSurface(surf, shapeEllipse(bx, by - 1, 9, 4), formFlat(), { ramp: R.gold, body: 1, light: unlit ? { unlit: true } : undefined }, { z: Z.PROP - 0.008 });
          paintBox(surf, bx - 9, by - 4, 18, 3, R.gold, 2, Z.PROP - 0.010, { unlit, border: R.ink });

          // Classical Fluted-Column Marble Shrine of Being (Parmenides — pediment + 3 Doric columns + radiating ONE sun!)
          const mx = fx(0.64), my = fy(0.16), mw = fx(0.27), mh = floorY - my + 2;
          paintSurface(surf, shapePoly([mx - 5, my + fy(0.095), mx + Math.floor(mw / 2), my, mx + mw + 5, my + fy(0.095)]), formFlat(), { ramp: [R.ink, R.ink], body: 0, light: { unlit: true } }, { z: Z.PROP - 0.004 });
          paintSurface(surf, shapePoly([mx - 2, my + fy(0.09), mx + Math.floor(mw / 2), my + 2, mx + mw + 2, my + fy(0.09)]), formFlat(), { ramp: R.marble, body: R.marble.length - 1, light: unlit ? { unlit: true } : undefined }, { z: Z.PROP - 0.006 });
          paintBox(surf, mx, my + fy(0.09), mw, fy(0.03), R.marble, 2, Z.PROP - 0.008, { unlit, border: R.ink });
          // Recessed deep cobalt sanctuary interior
          paintBox(surf, mx + 3, my + fy(0.12), mw - 6, mh - fy(0.15), R.far, 0, Z.PROP - 0.006, { unlit, border: R.ink });
          // 4 Fluted marble columns framing the sanctuary
          for (let c = 0; c < 4; c++) {
            const colX = mx + 2 + Math.round((mw - 10) * (c / 3));
            paintBox(surf, colX, my + fy(0.12), 6, mh - fy(0.15), R.marble, R.marble.length - 1, Z.PROP - 0.010, { unlit, border: R.ink });
            paintBox(surf, colX + 3, my + fy(0.13), 1, mh - fy(0.17), R.marble, 1, Z.PROP - 0.011, { unlit });
          }
          // Radiant Golden "ONE" Emblem inside the central sanctuary bay
          const scx = mx + Math.floor(mw / 2), scy = my + Math.floor(mh * 0.50);
          paintSurface(surf, shapeEllipse(scx, scy, 9, 9), formFlat(), { ramp: R.gold, body: R.gold.length - 1, emis: unlit ? 0 : 100, light: { unlit: true } }, { z: Z.PROP - 0.014 });
          paintSurface(surf, shapeEllipse(scx, scy, 5, 5), formFlat(), { ramp: [R.hi, R.hi], body: 0, light: { unlit: true } }, { z: Z.PROP - 0.016 });
          paintBox(surf, mx - 4, my + mh - 4, mw + 8, 5, R.marble, 2, Z.PROP - 0.012, { unlit, border: R.ink });

          if (!unlit) {
            lamps.push({ name: 'heraclitus-fire', x: bx, y: by - 8, color: hexToLinear(0xff9238), intensity: 1.5, radius: Math.round(W * 0.34), kind: 'point', important: true });
          }
          animHooks.push((r, t) => {
            const f = Math.floor(t * 7) % 3;
            r.batch.style(makeStyle({ z: Z.PROP - 0.02, emis: unlit ? 0 : 140, shade: 'flat' }));
            // Multi-layered tapering flame tongues (no blocky rectangles!)
            r.batch.rect(bx - 6, by - 8 - f, 12, 5 + f, R.accent[1]);
            r.batch.rect(bx - 4 + (f - 1), by - 13 - (f % 2), 8, 7, R.accent[2]);
            r.batch.rect(bx - 2, by - 17 + (f % 2), 4, 6, R.glow[R.glow.length - 1]);
            r.batch.rect(bx - 1, by - 20 + f, 2, 3, R.hi);
            // Shimmering river current ripples across the canal!
            const shift = Math.floor((t * 28) % 36);
            r.batch.style(makeStyle({ z: zBg1 - 0.006, shade: 'flat' }));
            for (let k = 0; k < 8; k++) {
              const rx = ((k * 42 + shift) % (VW - 16)) + 4;
              const ry = canalY + 4 + (k % 3) * 6;
              r.batch.rect(rx, ry, 8, 1, R.hi);
            }
          });
        } else if (roomId === 'athens-agora') {
          // === SCENE 3: ATHENS AGORA (Socrates — Sunlit Classical Stoa & Acropolis!) ===
          const floorY = fy(0.62);
          paintSurface(bg2, shapePoly([fx(0.08), floorY, fx(0.30), fy(0.27), fx(0.70), fy(0.27), fx(0.94), floorY]), formFlat(), { ramp: R.far, body: 1, light: unlit ? { unlit: true } : undefined }, { z: zBg2 });
          // Parthenon silhouette on Acropolis hill
          paintSurface(bg2, shapePoly([fx(0.39), fy(0.20), fx(0.50), fy(0.15), fx(0.61), fy(0.20)]), formFlat(), { ramp: R.marble, body: R.marble.length - 1, light: unlit ? { unlit: true } : undefined }, { z: zBg2 - 0.01 });
          paintBox(bg2, fx(0.40), fy(0.20), fx(0.20), fy(0.08), R.marble, R.marble.length - 1, zBg2 - 0.01, { unlit, border: R.ink });
          // Grand Stoa Colonnade
          paintBox(bg1, fx(0.04), fy(0.26), fx(0.92), fy(0.055), R.marble, R.marble.length - 2, zBg1 - 0.02, { unlit, border: R.ink });
          for (let c = 0; c < 6; c++) {
            const cx = fx(0.08 + c * 0.16);
            paintBox(bg1, cx, fy(0.315), Math.max(8, fx(0.034)), floorY - fy(0.315), R.marble, R.marble.length - 1, zBg1 - 0.01, {
              unlit,
              form: unlit ? formFlat() : formRound({ of: 'cylinder', box: [cx, fy(0.315), Math.max(8, fx(0.034)), floorY - fy(0.315)] }),
              border: R.ink, occ: unlit ? 0 : OCC_CAST,
            });
          }
          for (const tx of [fx(0.05), fx(0.91)]) {
            paintBox(bg1, tx, fy(0.44), fx(0.022), fy(0.18), R.wood, 1, zBg1 - 0.02, { unlit });
            const treeShape = shapeBlob(tx + fx(0.01), fy(0.38), fx(0.06), fy(0.08), { lobes: 5, seed: tx });
            paintSurface(bg1, treeShape, unlit ? formFlat() : formRelief({ shape: treeShape, round: 6 }), { ramp: R.foliage, body: 2, light: unlit ? { unlit: true } : undefined }, { z: zBg1 - 0.025 });
          }
          paintBox(surf, 0, floorY, VW, VH - floorY, R.floor, 2, Z.WALL, {
            unlit,
            form: unlit ? formFlat() : formPlane({ pitch: 64, horizon: fy(0.34) }),
            pattern: patternOf('tiles', { cell: [Math.max(14, fx(0.055)), Math.max(9, fy(0.05))], seed: 41 }),
          });
          // Delphi Oracle Marble Stele (aligned to inspect-delphi-pillar hitbox x=0.16!)
          const dlx = fx(0.16), dly = fy(0.45);
          paintBox(surf, dlx - fx(0.032), dly, fx(0.064), fy(0.19), R.marble, 2, Z.PROP, { unlit, border: R.ink });
          paintBox(surf, dlx - fx(0.038), dly - 3, fx(0.076), 4, R.gold, 2, Z.PROP - 0.006, { unlit, border: R.ink });
          paintBox(surf, dlx - fx(0.020), dly + fy(0.04), fx(0.040), 2, R.ink ? [R.ink, R.ink] : R.marble, 0, Z.PROP - 0.01, { unlit });
          paintBox(surf, dlx - fx(0.016), dly + fy(0.08), fx(0.032), 2, R.ink ? [R.ink, R.ink] : R.marble, 0, Z.PROP - 0.01, { unlit });
          // Sophist Gorgias Gilded Podium & Rhetoric Vessel (aligned to sophist hitbox x=0.63!)
          const mx = fx(0.63), my = fy(0.50);
          paintBox(surf, mx - fx(0.028), my + fy(0.08), fx(0.056), fy(0.11), R.marble, 2, Z.PROP, { unlit, border: R.ink });
          paintSurface(surf, shapeEllipse(mx, my + fy(0.02), fx(0.032), fy(0.065)), unlit ? formFlat() : formRound({ of: 'dome', box: [mx - fx(0.032), my - fy(0.045), fx(0.064), fy(0.13)] }), { ramp: R.gold, body: R.gold.length - 1, light: unlit ? { unlit: true } : { gloss: 0.9 } }, { z: Z.PROP - 0.01 });
          if (!unlit) {
            lamps.push({ name: 'agora-sun-pool', x: fx(0.52), y: fy(0.44), color: hexToLinear(0xffe6a8), intensity: 0.75, radius: Math.round(W * 0.44), kind: 'point', soft: true });
          }
        } else if (roomId === 'plato-cave') {
          // === SCENE 4: PLATO'S CAVE (Dramatic pixelcore Firelight + Sunlit Exit World + Real Shadow Puppets!) ===
          const floorY = fy(0.67);
          // Outside sunlit Mediterranean world + CARVED SUNLIT STONE STAIRS ascending out of Plato's Cave!
          const ex = fx(0.84), ey = fy(0.40);
          paintBox(bg2, fx(0.66), fy(0.12), fx(0.34), fy(0.56), R.water, R.water.length - 1, zBg2, { unlit: true });
          paintSurface(bg2, shapePoly([fx(0.68), floorY, fx(0.78), fy(0.46), fx(0.92), fy(0.42), VW, fy(0.50), VW, floorY]), formFlat(), { ramp: R.foliage, body: 3, light: { unlit: true } }, { z: zBg2 - 0.01 });
          paintSurface(bg2, shapeEllipse(fx(0.88), fy(0.23), Math.max(8, fx(0.042)), Math.max(8, fx(0.042))), formFlat(), { ramp: R.glow, body: R.glow.length - 1, emis: unlit ? 0 : 90, light: { unlit: true } }, { z: zBg2 - 0.015 });
          // 6 Ascending Sunlit Stone Stairs leading directly from the cave floor up toward the Sun of the Idea!
          for (let st = 0; st < 6; st++) {
            const sx1 = fx(0.74) + st * fx(0.028);
            const sy1 = floorY - (st + 1) * fy(0.042);
            const sw1 = fx(0.22) - st * fx(0.022);
            paintBox(bg2, sx1, sy1, sw1, fy(0.046), R.marble, st >= 3 ? R.marble.length - 1 : 3, zBg2 - 0.018 - st * 0.001, { unlit: true, border: R.wall[1] });
          }

          // Stratified limestone cave wall WITH jagged rocky arched opening cut out around the sunlit cave mouth!
          const caveMouthPoly = shapePoly([
            ex - fx(0.10), floorY,
            ex - fx(0.12), fy(0.48),
            ex - fx(0.08), fy(0.26),
            ex + fx(0.02), fy(0.16),
            ex + fx(0.11), fy(0.24),
            ex + fx(0.13), fy(0.46),
            ex + fx(0.11), floorY,
          ]);
          const caveMouth = shapeEdge(caveMouthPoly, { kind: 'chip', amp: 6, cell: 7, seed: 54 });
          const caveWallShape = shapeOp(shapeRect(0, 0, VW, floorY), caveMouth, 'sub');
          paintSurface(bg1, caveWallShape, unlit ? formFlat() : formRelief({ shape: caveWallShape, bumps: [[0.03, 12], [0.07, 5]], seed: 51 }), {
            ramp: R.wall, body: 2,
            pattern: patternOf('courses', { cell: [Math.max(18, fx(0.07)), Math.max(10, fy(0.06))], seed: 51 }),
            light: unlit ? { unlit: true } : undefined,
          }, { z: zBg1 });

          // Jagged stalactite ceiling arch framing top
          const ceilingShape = shapeEdge(shapePoly([0, 0, VW, 0, VW, fy(0.15), fx(0.74), fy(0.09), fx(0.52), fy(0.19), fx(0.30), fy(0.11), fx(0.14), fy(0.20), 0, fy(0.22)]), { kind: 'chip', amp: 5, cell: 8, seed: 52 });
          paintSurface(surf, ceilingShape, unlit ? formFlat() : formRelief({ shape: ceilingShape, round: 8, bumps: [[0.05, 8]], seed: 52 }), { ramp: R.wall, body: 1, occ: unlit ? 0 : 255, light: unlit ? { unlit: true } : undefined }, { z: Z.SURFACE });

          // Clean warm firelit stone cavern floor (zero muddy blotches!)
          const floorShape = shapeRect(0, floorY, VW, VH - floorY);
          paintSurface(surf, floorShape, formFlat(), {
            ramp: R.floor, body: 2,
            pattern: patternOf('tiles', { cell: [Math.max(20, fx(0.065)), Math.max(9, fy(0.045))], seed: 53 }),
            wear: 0,
            light: unlit ? { unlit: true } : undefined,
          }, { z: Z.SURFACE });
          paintBox(surf, 0, floorY, VW, 3, R.floor, 3, Z.SURFACE - 0.004, { unlit });
          // Rocky fire pit ring with crossed logs (aligned to inspect-cave-fire hitbox x=0.54!)
          const fx0 = fx(0.54), fy0 = fy(0.67);
          paintSurface(surf, shapeEllipse(fx0, fy0 + 2, fx(0.06), fy(0.03)), formFlat(), { ramp: R.wall, body: 2, light: unlit ? { unlit: true } : undefined }, { z: Z.PROP });
          paintBox(surf, fx0 - fx(0.035), fy0 - 3, fx(0.07), 5, R.wood, 2, Z.PROP - 0.008, { unlit, border: R.ink });

          if (!unlit) {
            lamps.push({ name: 'cave-fire', x: fx0, y: fy0 - 10, color: hexToLinear(0xff9c44), intensity: 2.0, radius: Math.round(W * 0.56), kind: 'point', important: true });
            lamps.push({ name: 'cave-exit-sun', x: ex - 4, y: ey - 6, color: hexToLinear(0xd8f0ff), intensity: 1.15, radius: Math.round(W * 0.36), kind: 'point', soft: true });
          }

          // Detailed Platonic Shadow Puppets (Prancing Horse + Two-Handled Amphora + Soaring Bird!) + Fire!
          animHooks.push((r, t) => {
            const sway = Math.round(Math.sin(t * 2.1) * 3);
            const fl = Math.floor(t * 8) % 3;
            r.batch.style(makeStyle({ z: zBg1 - 0.03, shade: 'flat' }));
            const hx = fx(0.12) + sway, hy = fy(0.28);
            // Detailed Shadow Horse (arched neck, head + ears, flowing mane, contoured torso, prancing legs, flowing tail!)
            r.batch.rect(hx + 8, hy + 14, 24, 11, R.ink);
            r.batch.rect(hx + 27, hy + 6, 7, 12, R.ink);
            r.batch.rect(hx + 31, hy + 3, 9, 6, R.ink);
            r.batch.rect(hx + 31, hy, 2, 4, R.ink);
            r.batch.rect(hx + 34, hy + 1, 2, 3, R.ink);
            r.batch.rect(hx + 24, hy + 7, 3, 8, R.ink); // mane
            r.batch.rect(hx + 9, hy + 25, 3, 14, R.ink);
            r.batch.rect(hx + 14, hy + 25, 3, 12, R.ink);
            r.batch.rect(hx + 25, hy + 25, 3, 13, R.ink);
            r.batch.rect(hx + 30, hy + 22, 4, 9 + (fl % 2), R.ink); // raised foreleg
            r.batch.rect(hx + 2, hy + 15, 6, 4, R.ink); // sweeping tail
            r.batch.rect(hx, hy + 18, 4, 8, R.ink);
            // Detailed Two-Handled Greek Amphora silhouette!
            const gx = fx(0.31) - sway, gy = fy(0.31);
            r.batch.rect(gx + 5, gy, 8, 3, R.ink);
            r.batch.rect(gx + 6, gy + 3, 6, 5, R.ink);
            r.batch.rect(gx + 3, gy + 8, 12, 13, R.ink);
            r.batch.rect(gx + 5, gy + 21, 8, 5, R.ink);
            r.batch.rect(gx + 2, gy + 26, 14, 3, R.ink);
            // Twin amphora loop handles
            r.batch.rect(gx, gy + 5, 3, 8, R.ink);
            r.batch.rect(gx + 15, gy + 5, 3, 8, R.ink);
            r.batch.rect(gx + 1, gy + 4, 5, 2, R.ink);
            r.batch.rect(gx + 12, gy + 4, 5, 2, R.ink);
            // Crisp campfire flames + rising embers
            r.batch.style(makeStyle({ z: Z.PROP - 0.02, emis: unlit ? 0 : 120, shade: 'flat' }));
            r.batch.rect(fx0 - 9, fy0 - 11 - fl, 18, 11 + fl, R.accent[Math.min(2, R.accent.length - 1)]);
            r.batch.rect(fx0 - 5 + (fl - 1), fy0 - 18 - (fl % 2), 10, 13, R.glow[R.glow.length - 1]);
            r.batch.rect(fx0 - 2, fy0 - 23 - fl, 4, 6, R.hi);
            const embY = Math.floor((t * 20) % 24);
            r.batch.rect(fx0 - 4 + fl * 3, fy0 - 24 - embY, 2, 2, R.glow[R.glow.length - 1]);
          });
        } else if (roomId === 'aristotle-lyceum') {
          // === SCENE 5: ARISTOTLE'S LYCEUM (Sunlit Garden Library + Golden Mean Scales!) ===
          const floorY = fy(0.64);
          paintBox(bg1, 0, 0, VW, floorY, R.wall, 2, zBg1, {
            unlit,
            pattern: patternOf('courses', { cell: [Math.max(16, fx(0.06)), Math.max(9, fy(0.055))], seed: 61 }),
          });
          for (let a = 0; a < 3; a++) {
            const ax = fx(0.08 + a * 0.26), ay = fy(0.15), aw = fx(0.17), ah = fy(0.38);
            paintBox(bg1, ax, ay, aw, ah, R.sky, 2, zBg1 - 0.01, { unlit, border: R.ink });
            paintSurface(bg1, shapeBlob(ax + Math.floor(aw / 2), ay + ah - fy(0.06), Math.floor(aw * 0.45), fy(0.09), { lobes: 4, seed: 62 + a }), formFlat(), { ramp: R.foliage, body: 2, light: unlit ? { unlit: true } : undefined }, { z: zBg1 - 0.015 });
          }
          paintBox(surf, 0, floorY, VW, VH - floorY, R.floor, 2, Z.WALL, {
            unlit,
            form: unlit ? formFlat() : formPlane({ pitch: 64, horizon: fy(0.34) }),
            pattern: patternOf('tiles', { cell: [Math.max(14, fx(0.05)), Math.max(9, fy(0.05))], seed: 65 }),
          });
          // Classical Marble Statue on Pedestal (aligned to identify-final-cause statue hitbox x=0.20!)
          const stx = fx(0.20), sty = fy(0.42);
          paintBox(surf, stx - fx(0.035), sty + fy(0.12), fx(0.070), fy(0.12), R.marble, 2, Z.PROP, { unlit, border: R.ink });
          paintBox(surf, stx - fx(0.022), sty + fy(0.02), fx(0.044), fy(0.11), R.marble, R.marble.length - 1, Z.PROP - 0.008, { unlit, border: R.ink });
          paintSurface(surf, shapeEllipse(stx, sty, fx(0.018), fy(0.035)), formFlat(), { ramp: R.marble, body: R.marble.length - 1, light: unlit ? { unlit: true } : undefined }, { z: Z.PROP - 0.012 });
          // Golden Mean Brass Scales (aligned to balance-golden-mean hitbox x=0.54!)
          const sx = fx(0.54), sy = fy(0.42);
          paintBox(surf, sx - 2, sy, 4, fy(0.24), R.gold, 2, Z.PROP, { unlit, border: R.ink });
          paintBox(surf, sx - fx(0.05), sy + fy(0.22), fx(0.10), fy(0.03), R.gold, 3, Z.PROP, { unlit, border: R.ink });
          const gx = fx(0.80), gy = fy(0.22), gw = fx(0.15), gh = fy(0.44);
          paintBox(surf, gx, gy, gw, gh, R.gold, 2, Z.PROP, { unlit, border: R.ink, occ: unlit ? 0 : OCC_CAST });
          paintBox(surf, gx + 4, gy + 6, gw - 8, gh - 6, R.accent, 0, Z.PROP - 0.01, { unlit });
          if (!unlit) {
            lamps.push({ name: 'lyceum-sun', x: fx(0.48), y: fy(0.30), color: hexToLinear(0xffe8b0), intensity: 0.9, radius: Math.round(W * 0.48), kind: 'point', soft: true });
          }
          animHooks.push((r, t) => {
            const tilt = Math.round(Math.sin(t * 1.8) * 3);
            r.batch.style(makeStyle({ z: Z.PROP - 0.02, shade: 'flat' }));
            const arm = Math.max(14, fx(0.065));
            r.batch.rect(sx - arm, sy + 2, arm * 2, 2, R.gold[R.gold.length - 1]);
            r.batch.rect(sx - arm - 5, sy + 14 + tilt, 12, 3, R.gold[R.gold.length - 1]);
            r.batch.rect(sx + arm - 7, sy + 14 - tilt, 12, 3, R.gold[R.gold.length - 1]);
            r.batch.rect(sx - arm, sy + 4, 1, 10 + tilt, R.hi);
            r.batch.rect(sx + arm, sy + 4, 1, 10 - tilt, R.hi);
          });
        } else if (roomId === 'ockham-descartes-study') {
          // === SCENE 6: OCKHAM & DESCARTES' CANDLELIT STUDY ===
          const floorY = fy(0.65);
          paintBox(bg1, 0, 0, VW, floorY, R.wall, 1, zBg1, {
            unlit,
            pattern: patternOf('boards', { cell: [Math.max(14, fx(0.045)), Math.max(22, fy(0.14))], seed: 71 }),
          });
          // Stone Fireplace Hearth & Melting Wax on Left (aligned to toggle-doubt-lens hearth hitbox x=0.20!)
          const hx = fx(0.10), hy = fy(0.30), hw = fx(0.20), hh = floorY - hy;
          paintBox(bg1, hx, hy, hw, hh, R.marble, 1, zBg1 - 0.02, { unlit, border: R.ink });
          paintBox(bg1, hx + fx(0.04), hy + fy(0.14), hw - fx(0.08), hh - fy(0.14), [R.ink, R.ink], 0, zBg1 - 0.025, { unlit });
          // Tall Bookshelf on Right (behind Descartes at x=0.72..0.96)
          paintBox(bg1, fx(0.76), fy(0.10), fx(0.20), floorY - fy(0.10), R.wood, 1, zBg1 - 0.01, { unlit, border: R.ink });
          for (let sh = 0; sh < 4; sh++) {
            const sy = fy(0.16 + sh * 0.12);
            paintBox(bg1, fx(0.775), sy, fx(0.17), 3, R.wood, 2, zBg1 - 0.02, { unlit });
            for (let b = 0; b < 6; b++) {
              const bRamp = b % 3 === 0 ? R.accent : b % 3 === 1 ? R.gold : R.water;
              paintBox(bg1, fx(0.78 + b * 0.026), sy - fy(0.075), fx(0.020), fy(0.075), bRamp, 2, zBg1 - 0.02, { unlit });
            }
          }
          const wx = fx(0.34), wy = fy(0.12), ww = fx(0.18), wh = fy(0.36);
          paintBox(bg1, wx, wy, ww, wh, R.sky, 2, zBg1 - 0.015, { unlit, border: R.wood[1] });
          paintBox(bg1, wx + Math.floor(ww / 2) - 1, wy, 3, wh, R.wood, 1, zBg1 - 0.025, { unlit });
          paintBox(bg1, wx, wy + Math.floor(wh / 2) - 1, ww, 3, R.wood, 1, zBg1 - 0.025, { unlit });
          paintBox(surf, 0, floorY, VW, VH - floorY, R.floor, 2, Z.WALL, {
            unlit,
            form: unlit ? formFlat() : formPlane({ pitch: 66, horizon: fy(0.36) }),
            pattern: patternOf('boards', { cell: [Math.max(16, fx(0.05)), Math.max(8, fy(0.04))], seed: 74 }),
          });
          // Study Desk & Ockham's Razor (aligned to apply-ockham-razor hitbox x=0.56!)
          const dx = fx(0.42), dy = fy(0.58), dw = fx(0.26), dh = fy(0.14);
          paintBox(surf, dx, dy, dw, dh, R.wood, 2, Z.PROP, { unlit, border: R.ink, occ: unlit ? 0 : OCC_CAST });
          const cx = dx + Math.round(dw * 0.30), cy = dy - fy(0.06);
          paintBox(surf, cx - 2, cy, 5, fy(0.06), R.marble, R.marble.length - 1, Z.PROP - 0.01, { unlit });
          paintBox(bg1, fx(0.56), fy(0.18), fx(0.12), fy(0.26), R.gold, 2, zBg1 - 0.02, { unlit, border: R.ink });
          paintBox(bg1, fx(0.575), fy(0.20), fx(0.09), fy(0.22), R.water, 3, zBg1 - 0.025, { unlit, light: unlit ? { unlit: true } : { reflect: 0.7, gloss: 0.9 } });
          if (!unlit) {
            lamps.push({ name: 'wax-candle', x: cx, y: cy - 6, color: hexToLinear(0xffb858), intensity: 1.45, radius: Math.round(W * 0.34), kind: 'point', important: true });
            lamps.push({ name: 'hearth', x: hx + Math.floor(hw / 2), y: floorY - 12, color: hexToLinear(0xff7c30), intensity: 1.6, radius: Math.round(W * 0.36), kind: 'point' });
            lamps.push({ name: 'moon-window', x: wx + Math.floor(ww / 2), y: wy + Math.floor(wh / 2), color: hexToLinear(0x8cb8ff), intensity: 0.5, radius: Math.round(W * 0.30), kind: 'point', soft: true });
          }
          animHooks.push((r, t) => {
            const fl = Math.floor(t * 9) % 3;
            r.batch.style(makeStyle({ z: Z.PROP - 0.02, emis: unlit ? 0 : 150, shade: 'flat' }));
            r.batch.rect(cx - 1, cy - 5 - (fl % 2), 3, 5, R.glow[R.glow.length - 1]);
            const fx2 = hx + Math.floor(hw / 2);
            r.batch.rect(fx2 - 8, floorY - 10 - fl, 16, 10 + fl, R.accent[Math.min(2, R.accent.length - 1)]);
            r.batch.rect(fx2 - 4, floorY - 14 + (fl % 2), 8, 9, R.glow[R.glow.length - 1]);
          });
        } else {
          // === SCENE 7: KANT'S CLOCKTOWER (Inspired directly by pixelcore clocktower-interior-dusk@2x.png!!) ===
          const floorY = fy(0.76);
          const towerWallShape = shapeRect(0, 0, VW, floorY);
          paintBox(bg1, 0, 0, VW, floorY, R.wall, 2, zBg1, {
            unlit,
            form: unlit ? formFlat() : formRelief({ shape: towerWallShape, bumps: [[0.02, 10]], seed: 81 }),
            pattern: patternOf('courses', { cell: [Math.max(20, fx(0.055)), Math.max(11, fy(0.05))], seed: 81 }),
          });
          // Left arched twilight window opening + iron catwalk gallery
          paintSurface(bg1, shapeEllipse(fx(0.14), fy(0.24), fx(0.11), fy(0.15)), formFlat(), { ramp: R.sky, body: 2, light: { unlit: true } }, { z: zBg1 - 0.01 });
          paintBox(bg1, fx(0.02), fy(0.36), fx(0.24), 4, R.wood, 2, zBg1 - 0.015, { unlit, border: R.ink });
          // Wooden ladder descending from upper catwalk to main bridge!
          const ladX = fx(0.18);
          paintBox(bg1, ladX, fy(0.36), 2, floorY - fy(0.36), R.wood, 2, zBg1 - 0.02, { unlit });
          paintBox(bg1, ladX + 10, fy(0.36), 2, floorY - fy(0.36), R.wood, 2, zBg1 - 0.02, { unlit });
          for (let ry = fy(0.40); ry < floorY; ry += 9) {
            paintBox(bg1, ladX, ry, 12, 2, R.wood, 3, zBg1 - 0.022, { unlit });
          }

          // GIANT LUMINOUS ROMAN-NUMERAL CLOCK FACE (lifted slightly so Kant stands boldly against dark stone/brass!)
          const clX = fx(0.60), clY = fy(0.32), clR = Math.round(VH * 0.25);
          paintSurface(bg1, shapeEllipse(clX, clY, clR + 6, clR + 6), formFlat(), { ramp: R.marble, body: 2, light: unlit ? { unlit: true } : undefined }, { z: zBg1 - 0.012 });
          paintSurface(bg1, shapeEllipse(clX, clY, clR, clR), formFlat(), { ramp: R.glow, body: R.glow.length - 2, emis: unlit ? 0 : 72, light: unlit ? { unlit: true } : { transl: 0.7 } }, { z: zBg1 - 0.016 });
          // Concentric iron clock face ring + 12 radial mullion spokes!
          const innerRing = shapeOp(shapeEllipse(clX, clY, Math.round(clR * 0.68), Math.round(clR * 0.68)), shapeEllipse(clX, clY, Math.round(clR * 0.64), Math.round(clR * 0.64)), 'sub');
          paintSurface(bg1, innerRing, formFlat(), { ramp: [R.ink, R.ink], body: 0, light: { unlit: true } }, { z: zBg1 - 0.020 });
          for (let h = 0; h < 12; h++) {
            const ang = (h / 12) * Math.PI * 2;
            paintLine(bg1, clX + Math.cos(ang) * (clR * 0.66), clY + Math.sin(ang) * (clR * 0.66), clX + Math.cos(ang) * clR, clY + Math.sin(ang) * clR, R.ink, zBg1 - 0.020);
            const tx1 = Math.round(clX + Math.cos(ang) * (clR * 0.82));
            const ty1 = Math.round(clY + Math.sin(ang) * (clR * 0.82));
            paintBox(bg1, tx1 - 2, ty1 - 3, 4, 6, [R.ink, R.ink], 0, zBg1 - 0.022, { unlit });
          }

          // HEAVY SOLID INTERLOCKING BRASS GEARS (real solid toothed machinery — NOT dots!)
          paintSolidGear(bg1, fx(0.24), fy(0.49), Math.round(VH * 0.17), 18, R.gold, 1, zBg1 - 0.024, unlit);
          paintSolidGear(bg1, fx(0.44), fy(0.55), Math.round(VH * 0.13), 14, R.gold, 2, zBg1 - 0.026, unlit);
          paintSolidGear(bg1, fx(0.68), fy(0.51), Math.round(VH * 0.12), 14, R.gold, 1, zBg1 - 0.028, unlit);
          paintSolidGear(bg1, clX, clY, Math.round(clR * 0.44), 12, R.gold, 1, zBg1 - 0.028, unlit);

          // Heavy Stone Bridge Catwalk Floor + Timber Beam Lip!
          paintBox(surf, 0, floorY, VW, VH - floorY, R.floor, 2, Z.SURFACE, {
            unlit,
            pattern: patternOf('courses', { cell: [Math.max(18, fx(0.05)), Math.max(9, fy(0.04))], seed: 82 }),
            occ: unlit ? 0 : 255,
          });
          paintBox(surf, 0, floorY, VW, 4, R.wood, 3, Z.SURFACE - 0.005, { unlit, border: R.ink });

          // Ornate Gothic Stone & Brass Dimensional Rift Portal on Far Right (carved pillars + arched crown + swirling starry vortex!)
          const px0 = fx(0.83), py0 = fy(0.38), pw0 = fx(0.14), ph0 = floorY - py0;
          const pcx = px0 + Math.floor(pw0 / 2), pcy = py0 + Math.floor(ph0 * 0.50);
          // Carved outer stone pillars & gothic arch crown
          paintBox(surf, px0 - 6, py0 + 8, 9, ph0 - 8, R.marble, 2, Z.PROP, { unlit, border: R.ink, occ: unlit ? 0 : OCC_CAST });
          paintBox(surf, px0 + pw0 - 3, py0 + 8, 9, ph0 - 8, R.marble, 2, Z.PROP, { unlit, border: R.ink, occ: unlit ? 0 : OCC_CAST });
          paintSurface(surf, shapePoly([px0 - 8, py0 + 10, pcx, py0 - 14, px0 + pw0 + 8, py0 + 10]), formFlat(), { ramp: R.gold, body: 2, light: unlit ? { unlit: true } : undefined }, { z: Z.PROP - 0.002 });
          paintBox(surf, px0 - 3, py0 + 4, pw0 + 6, ph0 - 4, R.gold, 2, Z.PROP - 0.004, { unlit, border: R.ink });
          // Deep cosmic starry vortex interior (concentric swirling rings + starlight core!)
          paintBox(surf, px0 + 2, py0 + 8, pw0 - 4, ph0 - 8, [0x090b18, 0x090b18], 0, Z.PROP - 0.008, { unlit: true });
          paintSurface(surf, shapeEllipse(pcx, pcy, Math.floor(pw0 * 0.42), Math.floor(ph0 * 0.38)), formFlat(), { ramp: R.sky, body: 2, light: { unlit: true } }, { z: Z.PROP - 0.010 });
          paintSurface(surf, shapeEllipse(pcx, pcy, Math.floor(pw0 * 0.28), Math.floor(ph0 * 0.25)), formFlat(), { ramp: R.water, body: 3, emis: unlit ? 0 : 75, light: { unlit: true } }, { z: Z.PROP - 0.012 });
          paintSurface(surf, shapeEllipse(pcx, pcy, Math.floor(pw0 * 0.14), Math.floor(ph0 * 0.13)), formFlat(), { ramp: R.glow, body: R.glow.length - 1, emis: unlit ? 0 : 95, light: { unlit: true } }, { z: Z.PROP - 0.014 });

          if (!unlit) {
            lamps.push({ name: 'clock-backlight', x: clX, y: clY, color: hexToLinear(0xffcf78), intensity: 1.45, radius: Math.round(W * 0.44), kind: 'point', soft: true, important: true });
            lamps.push({ name: 'lantern-left', x: fx(0.32), y: fy(0.68), color: hexToLinear(0xffae4a), intensity: 1.5, radius: Math.round(W * 0.28), kind: 'point' });
            lamps.push({ name: 'lantern-right', x: fx(0.73), y: fy(0.66), color: hexToLinear(0xffae4a), intensity: 1.35, radius: Math.round(W * 0.26), kind: 'point' });
            lamps.push({ name: 'portal-cyan', x: px0 + Math.floor(pw0 / 2), y: py0 + Math.floor(ph0 / 2), color: hexToLinear(0x64dcff), intensity: 1.25, radius: Math.round(W * 0.24), kind: 'point' });
          }

          // Live rotating clock hands + swinging brass pendulum + warm lanterns + floating golden dust motes!
          animHooks.push((r, t) => {
            const gearHi = R.gold[R.gold.length - 1];
            // Heavy clock hands
            r.batch.style(makeStyle({ z: zBg1 - 0.032, shade: 'flat' }));
            for (let s = 0; s < clR * 0.72; s += 2) {
              r.batch.rect(Math.round(clX + Math.cos(t * 0.35 - 1.57) * s) - 1, Math.round(clY + Math.sin(t * 0.35 - 1.57) * s) - 1, 3, 3, R.ink);
            }
            for (let s = 0; s < clR * 0.48; s += 2) {
              r.batch.rect(Math.round(clX + Math.cos(t * 0.05 - 0.4) * s) - 2, Math.round(clY + Math.sin(t * 0.05 - 0.4) * s) - 2, 4, 4, R.ink);
            }
            // Swinging brass pendulum
            const pAng = Math.sin(t * 1.9) * 0.26;
            const pxTop = fx(0.78), pyTop = fy(0.42), pLen = fy(0.28);
            const bobX = Math.round(pxTop + Math.sin(pAng) * pLen);
            const bobY = Math.round(pyTop + Math.cos(pAng) * pLen);
            for (let s = 0; s < pLen; s += 2) {
              r.batch.rect(Math.round(pxTop + Math.sin(pAng) * s), Math.round(pyTop + Math.cos(pAng) * s), 2, 2, gearHi);
            }
            r.batch.rect(bobX - 6, bobY - 6, 12, 12, gearHi);
            // Warm hanging wrought-iron lanterns (with iron chain + top cap + glowing glass pane!)
            for (const [lx, ly] of [[fx(0.32), fy(0.67)], [fx(0.74), fy(0.65)]]) {
              r.batch.style(makeStyle({ z: Z.PROP - 0.015, shade: 'flat' }));
              r.batch.rect(lx - 1, ly - 24, 2, 16, R.ink);
              r.batch.rect(lx - 6, ly - 8, 12, 3, R.ink);
              r.batch.rect(lx - 5, ly + 5, 10, 3, R.ink);
              r.batch.rect(lx - 5, ly - 5, 1, 10, R.ink);
              r.batch.rect(lx + 4, ly - 5, 1, 10, R.ink);
              r.batch.style(makeStyle({ z: Z.PROP - 0.02, emis: unlit ? 0 : 155, shade: 'flat' }));
              r.batch.rect(lx - 4, ly - 5, 8, 10, R.glow[R.glow.length - 1]);
            }
            // Swirling pixel starlight orbiting inside the Gothic Dimensional Rift Portal!
            r.batch.style(makeStyle({ z: Z.PROP - 0.025, emis: unlit ? 0 : 110, shade: 'flat' }));
            for (let s = 0; s < 6; s++) {
              const ang = t * 1.4 + (s / 6) * Math.PI * 2;
              const sx = Math.round(pcx + Math.cos(ang) * (pw0 * 0.30));
              const sy = Math.round(pcy + Math.sin(ang) * (ph0 * 0.28));
              r.batch.rect(sx, sy, 2, 2, s % 2 === 0 ? R.hi : R.glow[R.glow.length - 1]);
            }
            // Crisp pixel-art hanging lanterns & drifting brass dust motes
            r.batch.style(makeStyle({ z: Z.PROP - 0.02, emis: unlit ? 0 : 110, shade: 'flat' }));
            for (let m = 0; m < 8; m++) {
              const mx = Math.round(clX - clR + ((m * 37 + t * 12) % (clR * 2)));
              const my = Math.round(clY - clR * 0.5 + ((m * 29 + Math.sin(t + m) * 14) % clR));
              r.batch.rect(mx, my, 2, 2, R.glow[R.glow.length - 1]);
            }
          });
        }

        if (!unlit) {
          bakeOcclusion(surf, { radius: 4, strength: 0.45 });
        }
      },
    },
  ];

  const baked = bakeScene({
    seed: 101 + roomId.length * 13,
    view: [W, H],
    layers: stack.layers,
    stages,
  });

  let env;
  if (unlit) {
    env = stack.apply({
      palette: R.palKey,
      ambient: { near: [1, 1, 1], far: [1, 1, 1] },
      sun: { dir: [0.3, 0.9], color: [0, 0, 0], intensity: 0 },
      gi: { sky: [0, 0, 0], far: 0, bgGain: 0, emissiveGain: 0 },
      bloom: { gain: 0, halo: 0, threshold: 99 },
      grade: { exposure: 1, contrast: 1, saturation: 1, dither: 0, ditherFar: 0 },
      lights: { dither: 0 },
      fog: { density: 0 },
    });
  } else {
    env = stack.apply({
      palette: R.palKey,
      ambient: isDark
        ? { near: [0.24, 0.22, 0.30], far: [0.18, 0.17, 0.25] }
        : { near: [0.38, 0.40, 0.46], far: [0.46, 0.50, 0.58] },
      sun: isDark
        ? { dir: [0.45, 0.85], color: hexToLinear(0x88a8dc), intensity: 0.60 }
        : { dir: [0.55, 0.82], color: hexToLinear(0xfff0cc), intensity: 1.28 },
      gi: {
        sky: isDark ? [0.06, 0.07, 0.13] : [0.24, 0.28, 0.36],
        far: isDark ? 0.34 : 0.65,
        emissiveGain: 2.3,
      },
      bloom: { gain: 0.16, threshold: 0.92, halo: 0.05, land: 0.88 },
      grade: { exposure: 1.06, contrast: 1.04, saturation: 1.08, dither: spec.dither, ditherFar: 0 },
      lights: { dither: 0.015 },
    });
  }

  return { W, H, VW, VH, spec, R, stack, baked, env, lamps, animHooks };
}
