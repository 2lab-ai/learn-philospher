/**
 * xikhar/pixelcore Real-Time 2D Adventure Stage & Era-Native UI Renderer
 *
 * Replaces the old blurred-JPEG + Bayer-dither stage2d.js completely!
 * Features:
 *  - Runs xikhar/pixelcore's zero-dependency WebGL2 deferred-lighting engine natively!
 *  - Dedicated era-native resolution, palette, and UI frame rendered directly inside
 *    pixelcore's UiBatch using our 1-bit Zero-AA Korean Galmuri9 / Galmuri11-Bold bitmaps:
 *      * Era 0 (2bit-mono): 1983 DOS CGA 320x200 4-Color Ultima III 3-Panel Bordered UI
 *      * Era 1 (8bit-bw):   1989 Game Boy DMG 320x200 4-Shade Bordered Pixel HUD & Dialogue Box
 *      * Era 2 (8bit-color):1988 EGA/NES 320x200 16-Color Double-Border RPG/Adventure Frame
 *      * Era 3 (16bit-scumm):1993 LucasArts 480x270 256-Color VGA Deferred Lighting + SCUMM Bar
 *      * Era 4 (svga-painterly):1997 640x360 High-Res Lit Pixel Art (Clocktower Showcase!)
 *  - Smooth Sam & Max click-to-walk locomotion for Gyeon-yu & following Apo via pixelcore createBiped!
 *  - Era-native pixel portrait + glyph-level karaoke color sync for Era 0-3 important dialogues!
 */
import { createRenderer, loopSway, loopBlink, makeStyle, Z } from './pixelcore/pixelcore.js';
import { buildRoomScene, ERA_SPEC } from './pixelcore-rooms.js';
import {
  createGyeonyuFigure, createApoFigure, createPhilosopherFigure, drawEraPortrait,
} from './pixelcore-figures.js';
import {
  drawBitmapTextUi, measureBitmapText, wrapBitmapText,
} from './assets/fonts/galmuri-bitmaps.js';

const ROOM_NPCS = {
  'miletus-harbor': [{ id: 'thales', x: 0.60, y: 0.73, facing: -1 }],
  'ephesus-elea': [
    { id: 'heraclitus', x: 0.14, y: 0.73, facing: 1 },
    { id: 'parmenides', x: 0.81, y: 0.72, facing: -1 },
  ],
  'athens-agora': [{ id: 'socrates', x: 0.38, y: 0.73, facing: 1 }],
  'plato-cave': [{ id: 'plato', x: 0.68, y: 0.74, facing: -1 }],
  'aristotle-lyceum': [{ id: 'aristotle', x: 0.78, y: 0.74, facing: -1 }],
  'ockham-descartes-study': [{ id: 'descartes', x: 0.72, y: 0.73, facing: -1 }],
  'kant-clocktower': [{ id: 'kant', x: 0.52, y: 0.76, facing: -1 }],
};

const ROOM_SPAWN_X = {
  'ephesus-elea': 0.36,
};

export class PixelcoreStage2D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = null;
    this.sceneData = null;
    this.sceneCache = new Map();
    this.currentKey = '';
    this.currentEra = '2bit-mono';
    this.currentRoom = 'office-prologue';
    this.figures = { gyeonyu: null, apo: null, npcs: [] };
    this.isSoftwareGL = false;
    this.lastRenderMs = 0;
    this.lastRenderedSig = '';

    // Smooth Sam & Max click-to-walk state (normalized 0..1)
    this.gx = 0.30; this.gy = 0.76; this.gTargetX = 0.30; this.gTargetY = 0.76; this.gFacing = 1; this.gWalkPhase = 0; this.gWalking = false;
    this.ax = 0.19; this.ay = 0.78; this.aFacing = 1; this.aWalkPhase = 0;
    this.pendingArrival = null;

    // Live UI state drawn natively inside pixelcore's UiBatch for retro eras!
    this.hudState = {
      roomTitle: '견유의 탐정 사무소',
      roomSub: '비 내리는 밤 · 로고스 환약',
      lucidity: 5,
      maxLucidity: 5,
      verb: 'walk',
      hoveredLabel: '',
      logText: '',
      dialogue: null, // { speakerName, charId, text, karaokeProgress (0..1), choices, heard, talkAmp }
    };
  }

  ensureScene(roomId, eraId) {
    const safeEra = ERA_SPEC[eraId] ? eraId : '16bit-scumm';
    const key = `${roomId}:${safeEra}`;
    if (this.currentKey === key && this.renderer) return;

    const roomChanged = this.currentRoom !== roomId;
    this.currentKey = key;
    this.currentRoom = roomId;
    this.currentEra = safeEra;
    if (roomChanged && ROOM_SPAWN_X[roomId] !== undefined) {
      this.teleport(ROOM_SPAWN_X[roomId], 0.75);
    }

    let built = this.sceneCache.get(key);
    if (!built) {
      built = buildRoomScene(roomId, safeEra);
      this.sceneCache.set(key, built);
    }
    this.sceneData = built;

    // Recreate pixelcore WebGL2 renderer if internal resolution changed (e.g. 320x200 -> 480x270 -> 640x360!)
    if (!this.renderer || this.renderer.width !== built.W || this.renderer.height !== built.H) {
      if (this.renderer && typeof this.renderer.dispose === 'function') {
        try { this.renderer.dispose(); } catch {}
      }
      this.canvas.width = built.W;
      this.canvas.height = built.H;
      this.renderer = createRenderer(this.canvas, {
        width: built.W,
        height: built.H,
        depth: built.stack.depth,
        autoResize: false,
        skyMap: built.spec.lit,
        quality: built.spec.lit ? 'med' : 'low',
        nopasses: built.spec.lit ? false : ['sun', 'gi', 'shafts', 'bloom'],
      });
      try {
        const gl = this.canvas.getContext('webgl2');
        const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
        const gpuName = gl ? (dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER))) : '';
        this.isSoftwareGL = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpuName);
      } catch {}
      this.lastRenderMs = 0;
      this.lastRenderedSig = '';
    }

    this.renderer.setEnvironment(built.env);
    this.renderer.preloadPalette(built.R.palKey);
    this.renderer.setLayers(built.baked.layers);

    // Rebuild era-scaled pixelcore createBiped figures (taller, sharper SVGA jump over 16-bit VGA!)
    const hBase = Math.round(built.H * (safeEra === 'svga-painterly' ? 0.23 : 0.21));
    this.figures.gyeonyu = createGyeonyuFigure(safeEra, Math.max(30, hBase));
    this.figures.apo = createApoFigure(safeEra, Math.max(20, Math.round(hBase * 0.64)));
    this.figures.npcs = (ROOM_NPCS[roomId] || []).map((n) => ({
      ...n,
      fig: createPhilosopherFigure(safeEra, n.id, Math.max(30, hBase)),
    }));
  }

  get gyeon() {
    return { x: this.gx, y: this.gy };
  }

  get screenW() {
    return window.innerWidth;
  }

  get screenH() {
    return window.innerHeight;
  }

  syncRoom(roomId, eraId, duoX = 0.28, duoY = 0.76) {
    const roomChanged = roomId !== this.currentRoom;
    this.currentRoom = roomId;
    this.currentEra = ERA_SPEC[eraId] ? eraId : '16bit-scumm';
    if (roomChanged) {
      const startX = ROOM_SPAWN_X[roomId] ?? duoX ?? 0.28;
      this.teleport(Math.max(0.10, Math.min(0.86, startX)), Math.max(0.64, Math.min(0.80, duoY || 0.75)));
    }
  }

  /**
   * Compute the playable viewport rectangle in screen CSS pixels.
   * In Era 0 (Ultima III CGA), hotspots & click-to-walk map strictly into the left 220x152 viewport!
   */
  computeView(sw = window.innerWidth, sh = window.innerHeight) {
    let baseX = 0, baseY = 0, baseW = sw, baseH = sh;
    // On portrait mobile viewports, CSS places #stage-2d inside top 4dvh..50dvh with object-fit: contain!
    if (sw < sh && this.sceneData) {
      const targetAspect = this.sceneData.W / this.sceneData.H;
      const boxH = sh * 0.46;
      const boxY = sh * 0.04;
      if (sw / Math.max(1, boxH) < targetAspect) {
        baseW = sw;
        baseH = sw / targetAspect;
        baseX = 0;
        baseY = boxY + (boxH - baseH) * 0.5;
      } else {
        baseH = boxH;
        baseW = boxH * targetAspect;
        baseX = (sw - baseW) * 0.5;
        baseY = boxY;
      }
    }
    if (this.currentEra === '2bit-mono') {
      return {
        drawX: baseX + (4 / 320) * baseW,
        drawY: baseY + (4 / 200) * baseH,
        drawW: (216 / 320) * baseW,
        drawH: (146 / 200) * baseH,
      };
    }
    return { drawX: baseX, drawY: baseY, drawW: baseW, drawH: baseH };
  }

  screenToRoom(clientX, clientY) {
    const v = this.computeView(window.innerWidth, window.innerHeight);
    const nx = (clientX - v.drawX) / Math.max(1, v.drawW);
    const ny = (clientY - v.drawY) / Math.max(1, v.drawH);
    const maxX = this.currentEra === '2bit-mono' ? 0.88 : 0.94;
    return {
      x: Math.max(0.08, Math.min(maxX, nx)),
      y: Math.max(0.62, Math.min(0.82, ny)),
    };
  }

  getSpeakerScreenAnchor(role) {
    const actorId = role === 'rabbit' ? 'apo' : role === 'npc' ? (this.figures.npcs[0]?.id || 'npc') : 'gyeonyu';
    const a = this.getActorAnchor(actorId);
    const v = this.computeView(window.innerWidth, window.innerHeight);
    return {
      x: v.drawX + a.nx * v.drawW,
      y: v.drawY + a.ny * v.drawH,
    };
  }

  setHudState(partial) {
    Object.assign(this.hudState, partial);
  }

  teleport(nx, ny) {
    this.gx = this.gTargetX = nx;
    this.gy = this.gTargetY = ny;
    this.ax = Math.max(0.08, nx - 0.11);
    this.ay = Math.min(0.84, ny + 0.02);
    this.gWalking = false;
    this.pendingArrival = null;
  }

  walkTo(nx, ny, onArrive = null) {
    const minY = this.currentEra === '2bit-mono' ? 0.62 : 0.62;
    const maxY = this.currentEra === '2bit-mono' ? 0.78 : 0.84;
    const maxX = this.currentEra === '2bit-mono' ? 0.86 : 0.93;
    this.gTargetX = Math.max(0.08, Math.min(maxX, nx));
    this.gTargetY = Math.max(minY, Math.min(maxY, ny));
    this.pendingArrival = onArrive;
    this.gWalking = true;
  }

  getActorAnchor(actorId) {
    if (actorId === 'gyeonyu') return { nx: this.gx, ny: Math.max(0.14, this.gy - 0.24) };
    if (actorId === 'apo') return { nx: this.ax, ny: Math.max(0.14, this.ay - 0.18) };
    const npc = this.figures.npcs.find((n) => n.id === actorId) || this.figures.npcs[0];
    if (npc) return { nx: npc.x, ny: Math.max(0.14, npc.y - 0.24) };
    return { nx: 0.5, ny: 0.35 };
  }

  update(dt) {
    const dx = this.gTargetX - this.gx;
    const dy = this.gTargetY - this.gy;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.008) {
      const step = Math.min(dist, 0.36 * dt);
      this.gx += (dx / dist) * step;
      this.gy += (dy / dist) * step;
      if (Math.abs(dx) > 0.003) this.gFacing = dx >= 0 ? 1 : -1;
      this.gWalkPhase = (this.gWalkPhase + dt * 2.4) % 1;
      this.gWalking = true;
    } else if (this.gWalking) {
      this.gx = this.gTargetX;
      this.gy = this.gTargetY;
      this.gWalking = false;
      const cb = this.pendingArrival;
      this.pendingArrival = null;
      if (cb) cb();
    }

    // Apo enthusiastically follows behind Gyeon-yu!
    const followX = Math.max(0.06, Math.min(0.92, this.gx - this.gFacing * 0.105));
    const followY = Math.max(0.60, Math.min(0.84, this.gy + 0.015));
    const adx = followX - this.ax;
    const ady = followY - this.ay;
    const adist = Math.hypot(adx, ady);
    if (adist > 0.012) {
      const astep = Math.min(adist, 0.33 * dt);
      this.ax += (adx / adist) * astep;
      this.ay += (ady / adist) * astep;
      if (Math.abs(adx) > 0.003) this.aFacing = adx >= 0 ? 1 : -1;
      this.aWalkPhase = (this.aWalkPhase + dt * 3.0) % 1;
    }
  }

  /**
   * Draw dedicated era-authentic UI directly inside pixelcore's WebGL2 UiBatch!
   * ZERO browser fillText anti-aliasing, exact hardware color compliance!
   */
  drawEraUi(ui, W, H, eraId, t) {
    const hs = this.hudState;
    const dlg = hs.dialogue;

    if (eraId === '2bit-mono') {
      // === 1983 ULTIMA III 3-PANEL CGA BORDERED INTERFACE (EXACT 4 COLORS ONLY!) ===
      const BLK = 0x000000, CYN = 0x55ffff, MAG = 0xff55ff, WHT = 0xffffff;
      const vpW = 222, vpH = 154;
      // Right Party Status Panel (x=224..319, y=0..154)
      ui.rect(vpW, 0, W - vpW, vpH, BLK);
      // Bottom Command / Dialogue Panel (x=0..319, y=154..199)
      ui.rect(0, vpH, W, H - vpH, BLK);

      // Crisp 1px CGA double-line borders (Ultima III signature!)
      const box = (x, y, w, h, col) => {
        ui.rect(x, y, w, 1, col);
        ui.rect(x, y + h - 1, w, 1, col);
        ui.rect(x, y, 1, h, col);
        ui.rect(x + w - 1, y, 1, h, col);
      };
      box(0, 0, W, H, MAG);
      box(2, 2, vpW - 3, vpH - 3, CYN);
      box(vpW + 1, 2, W - vpW - 3, vpH - 3, CYN);
      box(2, vpH + 1, W - 4, H - vpH - 3, CYN);

      // Right Panel Content: Location + Party Status (견유 & 아포) + Lucidity
      drawBitmapTextUi(ui, 'APORIA III', vpW + 46, 7, { kind: 'g9', align: 'center', color: MAG });
      ui.rect(vpW + 5, 18, W - vpW - 10, 1, MAG);
      drawBitmapTextUi(ui, '견유', vpW + 8, 24, { kind: 'g9', color: WHT });
      drawBitmapTextUi(ui, '탐정', vpW + 88, 24, { kind: 'g9', align: 'right', color: CYN });
      drawBitmapTextUi(ui, '아포', vpW + 8, 37, { kind: 'g9', color: WHT });
      drawBitmapTextUi(ui, '조수', vpW + 88, 37, { kind: 'g9', align: 'right', color: CYN });
      ui.rect(vpW + 5, 50, W - vpW - 10, 1, MAG);
      drawBitmapTextUi(ui, '이성', vpW + 8, 55, { kind: 'g9', color: CYN });
      for (let i = 0; i < Math.min(5, hs.maxLucidity); i++) {
        ui.rect(vpW + 34 + i * 10, 57, 7, 6, i < hs.lucidity ? WHT : MAG);
      }
      ui.rect(vpW + 5, 69, W - vpW - 10, 1, MAG);

      // Show crisp pixel portrait of speaker (or Gyeon-yu) inside right panel!
      const pChar = dlg ? dlg.charId : 'gyeonyu';
      drawEraPortrait(ui, pChar, vpW + 22, 74, 48, '2bit-mono', dlg ? dlg.talkAmp : 0);
      drawBitmapTextUi(ui, dlg ? dlg.speakerName : '사무소', vpW + 46, 126, { kind: 'g9', align: 'center', color: WHT });
      drawBitmapTextUi(ui, hs.hoveredLabel || '클릭:이동', vpW + 46, 139, { kind: 'g9', align: 'center', color: CYN });

      // Bottom Command / Dialogue Strip (1-bit Zero-AA Korean + Glyph Karaoke!)
      if (dlg) {
        this.drawKaraokeBitmapBox(ui, dlg, 6, vpH + 5, W - 12, H - vpH - 10, {
          dimCol: CYN, litCol: WHT, accentCol: MAG, bgCol: BLK,
        });
      } else {
        drawBitmapTextUi(ui, `▶ ${hs.roomTitle}`, 8, vpH + 6, { kind: 'g9', color: WHT });
        const msg = hs.logText || '바닥을 클릭해 이동하고 책상 위 로고스 환약을 확인하자.';
        const lines = wrapBitmapText(msg, W - 18, 'g9', 1).slice(0, 2);
        lines.forEach((ln, idx) => {
          drawBitmapTextUi(ui, ln, 8, vpH + 18 + idx * 11, { kind: 'g9', color: CYN });
        });
      }
      return;
    }

    if (eraId === '8bit-bw') {
      // === 1989 GAME BOY DMG 4-SHADE PIXEL HUD (EXACT 4 DMG SHADES ONLY!) ===
      const D0 = 0x0f380f, D1 = 0x306230, D2 = 0x8bac0f, D3 = 0x9bbc0f;
      // Top compact Game Boy status bar (16px tall) with crisp labeled '이성' pips!
      ui.rect(0, 0, W, 16, D3);
      ui.rect(0, 15, W, 1, D0);
      drawBitmapTextUi(ui, hs.roomTitle, 6, 3, { kind: 'g9', color: D0 });
      drawBitmapTextUi(ui, '이성', W - 118, 3, { kind: 'g9', color: D0 });
      for (let i = 0; i < Math.min(5, hs.maxLucidity); i++) {
        ui.rect(W - 96 + i * 10, 4, 7, 7, D0);
        ui.rect(W - 95 + i * 10, 5, 5, 5, i < hs.lucidity ? D1 : D3);
      }
      if (hs.hoveredLabel && !dlg) {
        const shortH = hs.hoveredLabel.length > 10 ? hs.hoveredLabel.slice(0, 10) : hs.hoveredLabel;
        drawBitmapTextUi(ui, `[${shortH}]`, Math.floor(W * 0.44), 3, { kind: 'g9', align: 'center', color: D1 });
      }
      // Bottom Game Boy pixel dialogue box (high-contrast D0 lit / D1 dim, cleanly below characters!)
      if (dlg) {
        const bx = 6, by = H - 52, bw = W - 12, bh = 46;
        ui.rect(bx, by, bw, bh, D0);
        ui.rect(bx + 2, by + 2, bw - 4, bh - 4, D3);
        drawEraPortrait(ui, dlg.charId, bx + 6, by + 4, 38, '8bit-bw', dlg.talkAmp);
        drawBitmapTextUi(ui, dlg.speakerName, bx + 50, by + 4, { kind: 'g9', color: D0 });
        this.drawKaraokeBitmapBox(ui, dlg, bx + 50, by + 16, bw - 56, 26, {
          dimCol: D1, litCol: D0, accentCol: D0, bgCol: D3,
        });
      } else if (hs.logText) {
        // Native 4-shade DMG inspection caption strip so desktop players always see clue discoveries!
        const bx = 6, by = H - 32, bw = W - 12, bh = 28;
        ui.rect(bx, by, bw, bh, D0);
        ui.rect(bx + 2, by + 2, bw - 4, bh - 4, D3);
        const lines = wrapBitmapText(hs.logText, bw - 14, 'g9', 1).slice(0, 2);
        lines.forEach((ln, idx) => {
          drawBitmapTextUi(ui, ln, bx + 6, by + 4 + idx * 11, { kind: 'g9', color: D0 });
        });
      }
      return;
    }

    if (eraId === '8bit-color') {
      // === 1988 EGA / NES 16-COLOR DOUBLE-BORDER CLASSIC ADVENTURE HUD ===
      const INK = 0x0d0e15, BLU = 0x1d4e89, GLD = 0xf7df68, WHT = 0xf4f2e6, CYN = 0x88d4ec;
      ui.rect(0, 0, W, 17, BLU);
      ui.rect(0, 16, W, 1, GLD);
      drawBitmapTextUi(ui, hs.roomTitle, 6, 4, { kind: 'g9', color: GLD });
      drawBitmapTextUi(ui, '이성', W - 118, 4, { kind: 'g9', color: WHT });
      if (hs.hoveredLabel) {
        drawBitmapTextUi(ui, hs.hoveredLabel, Math.floor(W * 0.44), 4, { kind: 'g9', align: 'center', color: WHT });
      }
      for (let i = 0; i < Math.min(5, hs.maxLucidity); i++) {
        ui.rect(W - 96 + i * 10, 5, 7, 7, i < hs.lucidity ? GLD : INK);
      }
      if (dlg) {
        const bx = 6, by = H - 58, bw = W - 12, bh = 52;
        ui.rect(bx, by, bw, bh, GLD);
        ui.rect(bx + 2, by + 2, bw - 4, bh - 4, BLU);
        drawEraPortrait(ui, dlg.charId, bx + 6, by + 7, 38, '8bit-color', dlg.talkAmp);
        drawBitmapTextUi(ui, dlg.speakerName, bx + 50, by + 6, { kind: 'g9', color: GLD });
        this.drawKaraokeBitmapBox(ui, dlg, bx + 50, by + 18, bw - 56, 30, {
          dimCol: CYN, litCol: WHT, accentCol: GLD, bgCol: BLU,
        });
      } else if (hs.logText) {
        // Native 16-color EGA double-bordered inspection caption strip (clears bottom-right BAG button!)
        const bx = 6, by = H - 32, bw = W - 46, bh = 28;
        ui.rect(bx, by, bw, bh, GLD);
        ui.rect(bx + 2, by + 2, bw - 4, bh - 4, BLU);
        const lines = wrapBitmapText(hs.logText, bw - 14, 'g9', 1).slice(0, 2);
        lines.forEach((ln, idx) => {
          drawBitmapTextUi(ui, ln, bx + 6, by + 4 + idx * 11, { kind: 'g9', color: WHT });
        });
      }
      return;
    }

    // === ERA 3 (VGA 480x270) & ERA 4 (SVGA 640x360): LucasArts SCUMM / Illustrated Pixel Dialogue ===
    if (dlg) {
      const boxH = Math.round(H * 0.28);
      const bx = Math.round(W * 0.04), by = H - boxH - 8, bw = Math.round(W * 0.92), bh = boxH;
      const bg = 0x101420, frame = 0xe8c462;
      ui.rect(bx, by, bw, bh, frame);
      ui.rect(bx + 2, by + 2, bw - 4, bh - 4, bg);
      const pSz = Math.min(bh - 12, Math.round(H * 0.22));
      drawEraPortrait(ui, dlg.charId, bx + 8, by + 6, pSz, eraId, dlg.talkAmp);
      const tx = bx + 16 + pSz;
      drawBitmapTextUi(ui, dlg.speakerName, tx, by + 8, { kind: 'g11b', color: frame });
      this.drawKaraokeBitmapBox(ui, dlg, tx, by + 24, bw - (tx - bx) - 10, bh - 30, {
        dimCol: 0x8ea0ba, litCol: 0xf8f6ec, accentCol: frame, bgCol: bg, kind: eraId === 'svga-painterly' ? 'g11b' : 'g9',
      });
    }
  }

  /**
   * Glyph-by-glyph 1-bit Zero-AA karaoke subtitle highlight inside pixelcore UiBatch!
   * Unspoken glyphs = dimCol, spoken glyphs = litCol (solid color swap, ZERO AA / ZERO CSS blur!).
   */
  drawKaraokeBitmapBox(ui, dlg, x, y, maxW, maxH, cols) {
    const kind = cols.kind || 'g9';
    const lineH = kind === 'g11b' ? 14 : 11;
    const text = dlg.text || '';
    const lines = wrapBitmapText(text, maxW, kind, 1);
    const totalChars = Math.max(1, text.replace(/\s+/g, '').length);
    const litChars = Math.round((dlg.karaokeProgress ?? 1) * totalChars);
    let seen = 0;
    const maxLines = Math.max(1, Math.floor(maxH / lineH));
    for (let li = 0; li < Math.min(lines.length, maxLines); li++) {
      const ln = lines[li];
      let cx = x;
      for (const ch of ln) {
        const isLit = seen < litChars;
        if (!/\s/.test(ch)) seen++;
        cx = drawBitmapTextUi(ui, ch, cx, y + li * lineH, {
          kind,
          color: isLit ? cols.litCol : cols.dimCol,
        });
      }
    }
  }

  render(roomId, eraId, t, hoveredAction = null, legalActions = []) {
    this.ensureScene(roomId, eraId);
    const r = this.renderer;
    const sd = this.sceneData;
    if (!r || !sd) return;

    // On CPU software rasterizers (SwiftShader/llvmpipe), throttle redundant frames to ~8fps
    // while ALWAYS rendering immediately on room, era, hover, log, or dialogue changes!
    const nowMs = performance.now();
    const stateSig = `${roomId}|${eraId}|${hoveredAction || ''}|${this.hudState.logText || ''}|${this.hudState.dialogue ? this.hudState.dialogue.text : ''}|${this.gWalking ? 'w' : 's'}`;
    if (this.isSoftwareGL && stateSig === this.lastRenderedSig && nowMs - this.lastRenderMs < 140) {
      return;
    }
    this.lastRenderedSig = stateSig;
    this.lastRenderMs = nowMs;

    const W = sd.W, H = sd.H;
    // Viewport coordinate box (in Era 0 CGA, main play viewport sits inside the Ultima III left frame!)
    const vpW = eraId === '2bit-mono' ? 220 : W;
    const vpH = eraId === '2bit-mono' ? 152 : H;
    const toX = (nx) => Math.round(4 + nx * (vpW - 8));
    // Lift characters slightly above the bottom DMG/EGA dialogue box when dialogue is open so feet never clip!
    const dlgLift = (this.hudState.dialogue && (eraId === '8bit-bw' || eraId === '8bit-color')) ? -0.07 : 0;
    const toY = (ny) => Math.round(4 + (ny + dlgLift) * (vpH - 8));

    r.begin({ x: 0, y: 0 }, t);

    // 1. Dynamic lights (VGA 256 / SVGA)
    if (sd.spec.lit) {
      for (const l of sd.lamps) r.addLight(l);
    }

    // 2. Per-room live animated elements (flames, gears, waves, shadow puppets, pill sparkles)
    for (const hook of sd.animHooks) hook(r, t);

    // 3. Draw NPCs via pixelcore createBiped!
    for (const npc of this.figures.npcs) {
      const p = npc.fig.pose;
      p.legs = 'stand';
      p.turn = npc.facing;
      p.breath = loopSway(t, 4, 1);
      p.blink = loopBlink(t, 5, 2, 1);
      npc.fig.build();
      npc.fig.draw(r, toX(npc.x), toY(npc.y));
    }

    // 4. Draw Apo (following behind Gyeon-yu)
    const ap = this.figures.apo.pose;
    ap.legs = Math.hypot(this.gx - this.ax, this.gy - this.ay) > 0.13 ? 'walk' : 'stand';
    ap.stride = this.aWalkPhase;
    ap.turn = this.aFacing;
    ap.breath = loopSway(t, 2.4, 1);
    ap.bob = ap.legs === 'walk' ? Math.round(Math.abs(Math.sin(t * 14)) * 2) : 0;
    this.figures.apo.build();
    this.figures.apo.draw(r, toX(this.ax), toY(this.ay));

    // 5. Draw Gyeon-yu (player detective)
    const gp = this.figures.gyeonyu.pose;
    gp.legs = this.gWalking ? 'walk' : 'stand';
    gp.stride = this.gWalkPhase;
    gp.turn = this.gFacing;
    gp.breath = loopSway(t, 3.6, 1);
    gp.blink = loopBlink(t, 4.5, 2, 1);
    this.figures.gyeonyu.build();
    this.figures.gyeonyu.draw(r, toX(this.gx), toY(this.gy));

    // 6. Subtle interactive hotspot glint / hover indicator
    for (const act of legalActions) {
      if (act.id !== hoveredAction || act.x === undefined) continue;
      const hx = toX(act.x), hy = toY(act.y);
      const col = sd.R.hi;
      r.batch.style(makeStyle({ z: Z.FRONT, shade: 'flat' }));
      r.batch.rect(hx - 7, hy - 7, 14, 1, col);
      r.batch.rect(hx - 7, hy + 6, 14, 1, col);
      r.batch.rect(hx - 7, hy - 7, 1, 14, col);
      r.batch.rect(hx + 6, hy - 7, 1, 14, col);
    }

    // 7. Era-Native Hardware UI directly inside pixelcore UiBatch!
    this.drawEraUi(r.ui, W, H, eraId, t);

    r.end();
  }

  /**
   * Capture exact 1x native WxH PNG dataURL straight from pixelcore's WebGL2 framebuffer
   * (used by Gate 1 verify-era-physics.mjs!).
   */
  captureNativeDataUrl() {
    if (!this.renderer || typeof this.renderer.captureDataURL !== 'function') return null;
    return this.renderer.captureDataURL('final');
  }
}
