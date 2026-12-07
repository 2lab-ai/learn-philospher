// Full-Screen Sam & Max Click-to-Walk Panoramic 2D Adventure Renderer
// Composites Blender-rendered architectural dioramas + Blender walk-cycle character sprites
// + depth-scaled click-to-walk locomotion + Apo bouncy follow physics
// + live Rust-WASM apply_era_filter() shader (2-bit 320x200 -> 8-bit DMG -> 8-bit Color -> 16-bit VGA -> SVGA)!

const NPC_POSITIONS = {
  'office-prologue': null, // Apo stands in office via partner follow
  'miletus-harbor': { id: 'thales', x: 0.61, y: 0.72, scale: 0.96 },
  'ephesus-elea': [
    { id: 'heraclitus', x: 0.19, y: 0.74, scale: 0.94 },
    { id: 'parmenides', x: 0.81, y: 0.74, scale: 0.94 },
  ],
  'athens-agora': { id: 'socrates', x: 0.39, y: 0.75, scale: 0.96 },
  'plato-cave': { id: 'plato', x: 0.67, y: 0.75, scale: 0.96 },
  'aristotle-lyceum': { id: 'aristotle', x: 0.78, y: 0.75, scale: 0.96 },
  'ockham-descartes-study': { id: 'descartes', x: 0.72, y: 0.75, scale: 0.96 },
  'kant-clocktower': { id: 'kant', x: 0.52, y: 0.75, scale: 0.96 },
};

const ERA_BUFFER_SIZES = {
  '2bit-mono': [320, 200],
  '8bit-bw': [240, 136],
  '8bit-color': [340, 190],
  '16bit-scumm': [520, 290],
  'svga-painterly': null, // Full native crisp viewport resolution!
};

export class Stage2D {
  constructor(canvas, applyEraFilterFn) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.applyEraFilter = applyEraFilterFn;

    // Offscreen low-res pixel buffer for authentic Rust WASM retro era dithering!
    this.off = document.createElement('canvas');
    this.offCtx = this.off.getContext('2d', { willReadFrequently: true });

    this.images = new Map();
    this.sceneId = 'office-prologue';
    this.era = '2bit-mono';
    this.lensActive = false;

    // Live Sam & Max Locomotion State (in normalized room coordinates [0..1])
    this.gyeon = { x: 0.24, y: 0.82, tx: 0.24, ty: 0.82, facing: 1, walking: false, walkPhase: 0 };
    this.apo = { x: 0.16, y: 0.84, facing: 1, walking: false, walkPhase: 0, hop: 0 };
    this.pendingArrival = null;
    this.stepSoundTimer = 0;

    // Panoramic horizontal camera offset (0..1)
    this.camX = 0.5;

    // Current view transform for converting room (nx, ny) <-> screen (sx, sy)
    this.view = { drawX: 0, drawY: 0, drawW: 1280, drawH: 720 };

    this.preloadAssets();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  loadImg(key, src) {
    const img = new Image();
    img.src = src;
    this.images.set(key, img);
    return img;
  }

  preloadAssets() {
    const rooms = [
      'office-prologue', 'miletus-harbor', 'ephesus-elea', 'athens-agora',
      'plato-cave', 'aristotle-lyceum', 'ockham-descartes-study', 'kant-clocktower',
    ];
    rooms.forEach((r) => this.loadImg(`bg:${r}`, `assets/scenes/${r}.jpg`));

    this.loadImg('sp:gyeonyu', 'assets/sprites/gyeonyu_walk.png');
    this.loadImg('sp:apo', 'assets/sprites/apo_walk.png');
    ['thales', 'heraclitus', 'parmenides', 'socrates', 'plato', 'aristotle', 'descartes', 'kant'].forEach((n) => {
      this.loadImg(`npc:${n}`, `assets/sprites/${n}.png`);
    });
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(240, window.innerHeight);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.screenW = w;
    this.screenH = h;
    this.dpr = dpr;
  }

  syncRoom(sceneId, era, spawnX, spawnY, lensActive) {
    const changed = sceneId !== this.sceneId;
    this.sceneId = sceneId;
    this.era = era;
    this.lensActive = Boolean(lensActive);
    if (changed) {
      const sx = typeof spawnX === 'number' ? spawnX : 0.24;
      const sy = typeof spawnY === 'number' ? Math.max(0.68, Math.min(0.90, spawnY)) : 0.82;
      this.gyeon.x = sx;
      this.gyeon.y = sy;
      this.gyeon.tx = sx;
      this.gyeon.ty = sy;
      this.gyeon.walking = false;
      this.gyeon.facing = sx > 0.5 ? -1 : 1;
      this.apo.x = Math.max(0.06, Math.min(0.94, sx - 0.08 * this.gyeon.facing));
      this.apo.y = Math.min(0.91, sy + 0.02);
      this.apo.facing = this.gyeon.facing;
      this.pendingArrival = null;
      this.camX = sx;
    }
  }

  /** Walk Gyeon-yu smoothly to a target point in room space; optional callback when arrived! */
  walkTo(nx, ny, onArrive = null) {
    const tx = Math.max(0.05, Math.min(0.95, nx));
    const ty = Math.max(0.67, Math.min(0.92, ny));
    this.gyeon.tx = tx;
    this.gyeon.ty = ty;
    this.pendingArrival = onArrive;
    const dist = Math.hypot(tx - this.gyeon.x, (ty - this.gyeon.y) * 1.4);
    if (dist < 0.025) {
      this.gyeon.walking = false;
      if (onArrive) {
        const cb = onArrive;
        this.pendingArrival = null;
        cb();
      }
      return;
    }
    this.gyeon.facing = tx >= this.gyeon.x ? 1 : -1;
    this.gyeon.walking = true;
  }

  /** Compute full-bleed edge-to-edge panoramic cover projection (100% viewport filled, zero black bars!) */
  computeView(targetW, targetH) {
    const roomAspect = 2.0; // 1440 x 720 Blender panoramic room
    const viewAspect = targetW / Math.max(1, targetH);
    let drawW, drawH;
    if (viewAspect >= roomAspect) {
      // Ultrawide: match width & crop slightly vertically around playable floor
      drawW = targetW;
      drawH = targetW / roomAspect;
    } else {
      // Standard 16:9 / 16:10 / Portrait mobile: match height and pan smoothly horizontally!
      drawH = targetH;
      drawW = targetH * roomAspect;
    }
    const maxPan = Math.max(0, drawW - targetW);
    const camFrac = Math.max(0, Math.min(1, (this.camX - 0.12) / 0.76));
    const drawX = -maxPan * camFrac;
    const drawY = (targetH - drawH) * 0.55;
    return { drawX, drawY, drawW, drawH };
  }

  roomToScreen(nx, ny) {
    const v = this.computeView(this.screenW, this.screenH);
    return {
      x: v.drawX + nx * v.drawW,
      y: v.drawY + ny * v.drawH,
    };
  }

  screenToRoom(sx, sy) {
    const v = this.computeView(this.screenW, this.screenH);
    return {
      x: (sx - v.drawX) / v.drawW,
      y: (sy - v.drawY) / v.drawH,
    };
  }

  /** Screen anchor right above each character's head for diegetic in-world speech bubbles! */
  getSpeakerScreenAnchor(roleOrId) {
    if (roleOrId === 'rabbit' || roleOrId === 'apo') {
      const p = this.roomToScreen(this.apo.x, this.apo.y);
      return { x: p.x, y: p.y - this.screenH * 0.24 };
    }
    if (roleOrId === 'npc') {
      const npcs = NPC_POSITIONS[this.sceneId];
      const npc = Array.isArray(npcs) ? npcs[0] : npcs;
      if (npc) {
        const p = this.roomToScreen(npc.x, npc.y);
        return { x: p.x, y: p.y - this.screenH * 0.27 };
      }
    }
    const p = this.roomToScreen(this.gyeon.x, this.gyeon.y);
    return { x: p.x, y: p.y - this.screenH * 0.29 };
  }

  update(dt, audio) {
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));

    // 1. Move Gyeon-yu smoothly toward clicked destination
    if (this.gyeon.walking) {
      const dx = this.gyeon.tx - this.gyeon.x;
      const dy = this.gyeon.ty - this.gyeon.y;
      const dist = Math.hypot(dx, dy * 1.4);
      const speed = 0.36; // crisp responsive Sam & Max walking speed
      if (dist <= speed * clampedDt + 0.006) {
        this.gyeon.x = this.gyeon.tx;
        this.gyeon.y = this.gyeon.ty;
        this.gyeon.walking = false;
        this.gyeon.walkPhase = 0;
        if (this.pendingArrival) {
          const cb = this.pendingArrival;
          this.pendingArrival = null;
          cb();
        }
      } else {
        const step = speed * clampedDt;
        this.gyeon.x += (dx / dist) * step;
        this.gyeon.y += (dy / dist) * (step / 1.4);
        this.gyeon.facing = dx >= 0 ? 1 : -1;
        this.gyeon.walkPhase += clampedDt * 9.5;
        this.stepSoundTimer -= clampedDt;
        if (this.stepSoundTimer <= 0) {
          this.stepSoundTimer = 0.26;
          if (audio) audio.playFootstep();
        }
      }
    }

    // 2. Apo playfully trails ~0.075 room-widths behind Gyeon-yu with bunny hops!
    const followX = Math.max(0.05, Math.min(0.95, this.gyeon.x - 0.075 * this.gyeon.facing));
    const followY = Math.min(0.92, this.gyeon.y + 0.018);
    const adx = followX - this.apo.x;
    const ady = followY - this.apo.y;
    const adist = Math.hypot(adx, ady);
    if (adist > 0.012) {
      const aspeed = Math.min(0.32, Math.max(0.14, adist * 2.4));
      this.apo.x += (adx / adist) * aspeed * clampedDt;
      this.apo.y += (ady / adist) * aspeed * clampedDt;
      this.apo.facing = adx >= 0 ? 1 : -1;
      this.apo.walking = true;
      this.apo.walkPhase += clampedDt * 11.5;
      this.apo.hop = Math.abs(Math.sin(this.apo.walkPhase * 0.9)) * 0.022;
    } else {
      this.apo.walking = false;
      this.apo.walkPhase = 0;
      this.apo.hop *= 0.85;
      this.apo.facing = this.gyeon.facing;
    }

    // 3. Smooth panoramic horizontal camera follow!
    this.camX += (this.gyeon.x - this.camX) * Math.min(1, clampedDt * 4.5);
  }

  drawSprite(ctx, img, frameIdx, framesTotal, x, y, drawH, facing, shadowAlpha = 0.36) {
    if (!img || !img.complete || !img.naturalWidth) return;
    const fw = img.naturalWidth / framesTotal;
    const fh = img.naturalHeight;
    const drawW = drawH * (fw / fh);

    // Soft grounded contact shadow beneath feet!
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(x, y - drawH * 0.03, drawW * 0.34, drawH * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(x, y);
    if (facing < 0) ctx.scale(-1, 1);
    ctx.drawImage(
      img,
      frameIdx * fw, 0, fw, fh,
      -drawW * 0.5, -drawH, drawW, drawH
    );
    ctx.restore();
  }

  drawAtmosphere(ctx, v, t) {
    // Living subtle Steam-indie atmospheric effects per room!
    ctx.save();
    if (this.sceneId === 'office-prologue') {
      // Slanted noir rain streaks + desk pill glow pulse
      ctx.strokeStyle = 'rgba(220, 234, 248, 0.34)';
      ctx.lineWidth = Math.max(1, v.drawH * 0.002);
      for (let i = 0; i < 18; i++) {
        const rx = v.drawX + v.drawW * (0.14 + ((i * 0.017) % 0.16));
        const ry = v.drawY + v.drawH * (0.24 + (((t * 0.7 + i * 0.19) % 1) * 0.34));
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - v.drawW * 0.006, ry + v.drawH * 0.045);
        ctx.stroke();
      }
      const px = v.drawX + v.drawW * 0.556;
      const py = v.drawY + v.drawH * 0.535;
      const pr = v.drawH * (0.04 + Math.sin(t * 4) * 0.012);
      const gr = ctx.createRadialGradient(px, py, 0, px, py, pr);
      gr.addColorStop(0, 'rgba(255,255,255,0.65)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.sceneId === 'miletus-harbor') {
      // Rising subtle kettle steam wisps & water shimmer
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      for (let i = 0; i < 6; i++) {
        const p = (t * 0.45 + i * 0.17) % 1;
        const sx = v.drawX + v.drawW * (0.36 + Math.sin(t * 2 + i) * 0.012);
        const sy = v.drawY + v.drawH * (0.48 - p * 0.18);
        ctx.beginPath();
        ctx.arc(sx, sy, v.drawH * (0.012 + p * 0.016), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (this.sceneId === 'plato-cave' || this.sceneId === 'ephesus-elea' || this.sceneId === 'ockham-descartes-study') {
      // Warm floating fire embers!
      const fx = this.sceneId === 'plato-cave' ? 0.54 : this.sceneId === 'ephesus-elea' ? 0.18 : 0.16;
      const fy = 0.58;
      for (let i = 0; i < 10; i++) {
        const p = (t * 0.5 + i * 0.13) % 1;
        const ex = v.drawX + v.drawW * (fx + Math.sin(t * 3 + i * 2) * 0.03);
        const ey = v.drawY + v.drawH * (fy - p * 0.26);
        ctx.fillStyle = `rgba(255, 195, 92, ${(1 - p) * 0.7})`;
        ctx.fillRect(ex, ey, Math.max(2, v.drawH * 0.005), Math.max(2, v.drawH * 0.005));
      }
    }

    // Active optical lenses in Part 2 (Descartes Doubt X-ray / Kant Golden A Priori grid!)
    if (this.lensActive && this.sceneId === 'ockham-descartes-study') {
      ctx.fillStyle = 'rgba(42, 132, 224, 0.18)';
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    } else if (this.lensActive && this.sceneId === 'kant-clocktower') {
      ctx.strokeStyle = 'rgba(255, 220, 118, 0.16)';
      ctx.lineWidth = 1;
      const step = Math.max(24, Math.floor(v.drawW / 24));
      for (let gx = 0; gx < ctx.canvas.width; gx += step) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, ctx.canvas.height); ctx.stroke();
      }
      for (let gy = 0; gy < ctx.canvas.height; gy += step) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(ctx.canvas.width, gy); ctx.stroke();
      }
    }
    ctx.restore();
  }

  composeInto(ctx, targetW, targetH, t) {
    const v = this.computeView(targetW, targetH);
    ctx.fillStyle = '#07090d';
    ctx.fillRect(0, 0, targetW, targetH);

    const bg = this.images.get(`bg:${this.sceneId}`);
    if (bg && bg.complete && bg.naturalWidth) {
      ctx.drawImage(bg, v.drawX, v.drawY, v.drawW, v.drawH);
    }

    this.drawAtmosphere(ctx, v, t);

    // Depth-sorted entities (NPCs + Apo + Gyeon-yu) so closer characters cleanly overlap farther ones!
    const entities = [];
    const npcCfg = NPC_POSITIONS[this.sceneId];
    if (npcCfg) {
      const list = Array.isArray(npcCfg) ? npcCfg : [npcCfg];
      for (const n of list) {
        entities.push({
          y: n.y,
          draw: () => {
            const img = this.images.get(`npc:${n.id}`);
            const depth = 0.72 + (n.y - 0.65) * 1.15;
            const px = v.drawX + n.x * v.drawW;
            const py = v.drawY + n.y * v.drawH + Math.sin(t * 2.2) * (v.drawH * 0.003);
            this.drawSprite(ctx, img, 0, 1, px, py, v.drawH * 0.30 * depth * n.scale, 1, 0.32);
          },
        });
      }
    }

    entities.push({
      y: this.apo.y,
      draw: () => {
        const img = this.images.get('sp:apo');
        const depth = 0.72 + (this.apo.y - 0.65) * 1.15;
        const px = v.drawX + this.apo.x * v.drawW;
        const py = v.drawY + (this.apo.y - this.apo.hop) * v.drawH;
        const frame = this.apo.walking ? (Math.floor(this.apo.walkPhase) % 4) : 0;
        this.drawSprite(ctx, img, frame, 4, px, py, v.drawH * 0.255 * depth, this.apo.facing, 0.34);
      },
    });

    entities.push({
      y: this.gyeon.y,
      draw: () => {
        const img = this.images.get('sp:gyeonyu');
        const depth = 0.72 + (this.gyeon.y - 0.65) * 1.15;
        const px = v.drawX + this.gyeon.x * v.drawW;
        const py = v.drawY + this.gyeon.y * v.drawH;
        const frame = this.gyeon.walking ? (Math.floor(this.gyeon.walkPhase) % 4) : 0;
        this.drawSprite(ctx, img, frame, 4, px, py, v.drawH * 0.325 * depth, this.gyeon.facing, 0.38);
      },
    });

    entities.sort((a, b) => a.y - b.y);
    for (const e of entities) e.draw();
  }

  render(t) {
    const W = this.canvas.width;
    const H = this.canvas.height;
    const lowRes = ERA_BUFFER_SIZES[this.era];

    if (lowRes && this.applyEraFilter) {
      // Aspect-preserving crisp square retro pixels: exact 320x200 on 16:10 desktop, square pixels on portrait mobile!
      const [baseW] = lowRes;
      let bw, bh;
      if (W >= H) {
        bw = this.era === '2bit-mono' ? 320 : baseW;
        bh = Math.max(120, Math.round(bw * (H / W)));
      } else {
        bh = this.era === '2bit-mono' ? 320 : Math.round(baseW * 0.9);
        bw = Math.max(130, Math.round(bh * (W / H)));
      }
      if (this.off.width !== bw || this.off.height !== bh) {
        this.off.width = bw;
        this.off.height = bh;
      }
      this.offCtx.imageSmoothingEnabled = true;
      this.composeInto(this.offCtx, bw, bh, t);

      const imgData = this.offCtx.getImageData(0, 0, bw, bh);
      this.applyEraFilter(imgData.data, bw, bh, this.era);
      this.offCtx.putImageData(imgData, 0, 0);

      this.ctx.imageSmoothingEnabled = false;
      this.ctx.clearRect(0, 0, W, H);
      this.ctx.drawImage(this.off, 0, 0, bw, bh, 0, 0, W, H);
    } else {
      // Full native crisp SVGA Painterly resolution!
      this.ctx.imageSmoothingEnabled = true;
      this.composeInto(this.ctx, W, H, t);
    }
  }
}
