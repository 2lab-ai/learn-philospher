/**
 * Authentic 1983 IBM PC DOS CGA 320x200 4-Color Title Screen
 * Homage to "Exodus: Ultima III" (Origin Systems, 1983)
 *
 * STRICT HARDWARE PHYSICS:
 *  - Native framebuffer: 320 x 200 integer pixels
 *  - Exact 4-color CGA Palette 1 ONLY:
 *      0: #000000 (Black)
 *      1: #55FFFF (Bright Cyan)
 *      2: #FF55FF (Bright Magenta)
 *      3: #FFFFFF (White)
 *  - ZERO dithering on logo/text/sprites (0.00% checkerboard!)
 *  - ZERO anti-aliasing (no ctx.fillText — 100% 1-bit Galmuri & custom bitmap glyphs)
 */
import { drawBitmapTextRgba } from './assets/fonts/galmuri-bitmaps.js';

const W = 320;
const H = 200;

const C_BLK = [0x00, 0x00, 0x00];
const C_CYN = [0x55, 0xff, 0xff];
const C_MAG = [0xff, 0x55, 0xff];
const C_WHT = [0xff, 0xff, 0xff];

// Custom 10x12 giant retro block-serif uppercase bitmap glyphs for "APORIA"
// Designed specifically for Exodus: Ultima III giant Cyan-filled + White-outlined logo!
const BIG_FONT = {
  A: [
    '....####....',
    '...######...',
    '..###..###..',
    '..##....##..',
    '.###....###.',
    '.##########.',
    '.##########.',
    '###......###',
    '###......###',
    '###......###',
    '###......###',
    '###......###',
  ],
  P: [
    '##########..',
    '###########.',
    '###......###',
    '###......###',
    '###......###',
    '###########.',
    '##########..',
    '###.........',
    '###.........',
    '###.........',
    '###.........',
    '###.........',
  ],
  O: [
    '..########..',
    '.##########.',
    '###......###',
    '###......###',
    '###......###',
    '###......###',
    '###......###',
    '###......###',
    '###......###',
    '###......###',
    '.##########.',
    '..########..',
  ],
  R: [
    '##########..',
    '###########.',
    '###......###',
    '###......###',
    '###......###',
    '###########.',
    '#########...',
    '###...###...',
    '###....###..',
    '###.....###.',
    '###......###',
    '###......###',
  ],
  I: [
    '.##########.',
    '.##########.',
    '....####....',
    '....####....',
    '....####....',
    '....####....',
    '....####....',
    '....####....',
    '....####....',
    '....####....',
    '.##########.',
    '.##########.',
  ],
};

// Crisp 1-bit Exodus-style animated bottom-strip silhouettes (16x18 each)
const SPR_GYEONYU = [
  // Frame 0
  [
    '.....######.....',
    '....########....',
    '..############..',
    '....########....',
    '....##.##.###...',
    '....########....',
    '.....#####......',
    '....#######.....',
    '...#########....',
    '...##.###.##....',
    '..###.###.###...',
    '..##..###..##...',
    '.....#####......',
    '....##...##.....',
    '...##.....##....',
    '...##.....##....',
    '..###.....###...',
    '................',
  ],
  // Frame 1
  [
    '.....######.....',
    '....########....',
    '..############..',
    '....########....',
    '....##.##.###...',
    '....########....',
    '.....#####......',
    '....#######.....',
    '...#########....',
    '...##.###.##....',
    '...##.###.##....',
    '....#######.....',
    '.....#####......',
    '.....##.##......',
    '....##...##.....',
    '....##...##.....',
    '....###..###....',
    '................',
  ],
];

const SPR_APO = [
  // Frame 0 (hop low)
  [
    '....##...##.....',
    '....##...##.....',
    '....##...##.....',
    '....##...##.....',
    '....##...##.....',
    '...#########....',
    '..##.##.##.##...',
    '..###########...',
    '..##.#####.##...',
    '...#########....',
    '....#######.....',
    '...##.###.##....',
    '...#########....',
    '....#######.....',
    '....##...##.....',
    '...###...###....',
    '................',
    '................',
  ],
  // Frame 1 (hop high)
  [
    '...##.....##....',
    '...##.....##....',
    '....##...##.....',
    '....##...##.....',
    '...#########....',
    '..##.##.##.##...',
    '..###########...',
    '..##.#####.##...',
    '...#########....',
    '....#######.....',
    '..###.###.###...',
    '...#########....',
    '....#######.....',
    '...##.....##....',
    '..###.....###...',
    '................',
    '................',
    '................',
  ],
];

const SPR_PHILOSOPHER = [
  // Frame 0
  [
    '.....#####......',
    '....#######.....',
    '....##.#.##.....',
    '....#######.....',
    '....#######..#..',
    '.....#####...#..',
    '...#########.#..',
    '..##########.#..',
    '..##.#####.###..',
    '..##.#####...#..',
    '...#######...#..',
    '...#######...#..',
    '...#######...#..',
    '...###.###...#..',
    '..###...###..#..',
    '..##.....##..#..',
    '................',
    '................',
  ],
  // Frame 1
  [
    '.....#####......',
    '....#######.....',
    '....##.#.##.....',
    '....#######.....',
    '....#######..#..',
    '.....#####...#..',
    '...#########.#..',
    '..##########.#..',
    '..##.#####.###..',
    '..##.#####...#..',
    '...#######...#..',
    '...#######...#..',
    '...#######...#..',
    '....##.##....#..',
    '...##...##...#..',
    '...###.###...#..',
    '................',
    '................',
  ],
];

const SPR_OWL = [
  // Wings up
  [
    '.##..........##.',
    '####........####',
    '.####..##..####.',
    '..############..',
    '...##.####.##...',
    '....########....',
    '.....######.....',
    '......####......',
    '.....##..##.....',
    '................',
  ],
  // Wings down
  [
    '................',
    '......####......',
    '.....######.....',
    '...##.####.##...',
    '..############..',
    '.####.####.####.',
    '####..####..####',
    '.##....##....##.',
    '................',
    '................',
  ],
];

// Deterministic hill ridge silhouette for bottom Exodus cutout (strictly below frame line y=126!)
const RIDGE = new Int16Array(W);
for (let x = 0; x < W; x++) {
  const wave =
    Math.sin(x * 0.065) * 4.5 +
    Math.cos(x * 0.17) * 3.0 +
    Math.sin(x * 0.41) * 1.8;
  RIDGE[x] = Math.max(131, Math.round(137 + wave));
}

export class UltimaTitleRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.ctx.imageSmoothingEnabled = false;
    this.img = this.ctx.createImageData(W, H);
    this.rgba = this.img.data;
    this.raf = null;
    this.t = 0;
    this.running = false;
  }

  start() {
    if (this.running) return;
    this.running = true;
    let last = performance.now();
    const tick = (now) => {
      if (!this.running) return;
      const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
      last = now;
      this.t += dt;
      this.render(this.t);
      this.raf = requestAnimationFrame(tick);
    };
    this.render(0);
    this.raf = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
  }

  px(x, y, col) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || ix >= W || iy < 0 || iy >= H) return;
    const i = (iy * W + ix) * 4;
    this.rgba[i] = col[0];
    this.rgba[i + 1] = col[1];
    this.rgba[i + 2] = col[2];
    this.rgba[i + 3] = 255;
  }

  rect(x, y, w, h, col) {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(W, Math.floor(x + w));
    const y1 = Math.min(H, Math.floor(y + h));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const i = (py * W + px) * 4;
        this.rgba[i] = col[0];
        this.rgba[i + 1] = col[1];
        this.rgba[i + 2] = col[2];
        this.rgba[i + 3] = 255;
      }
    }
  }

  hline(x0, x1, y, col) {
    this.rect(x0, y, x1 - x0 + 1, 1, col);
  }

  vline(x, y0, y1, col) {
    this.rect(x, y0, 1, y1 - y0 + 1, col);
  }

  drawBigLogo(word, cx, topY, sx, sy) {
    const letters = word.split('');
    const gw = 12 * sx;
    const gap = 4;
    const totalW = letters.length * gw + (letters.length - 1) * gap;
    let ox = Math.floor(cx - totalW / 2);

    // 1. Crisp 2px pure WHITE outer border around every giant Cyan letter (ZERO dithering!)
    for (const ch of letters) {
      const grid = BIG_FONT[ch];
      if (grid) {
        for (let r = 0; r < grid.length; r++) {
          for (let c = 0; c < grid[r].length; c++) {
            if (grid[r][c] !== '#') continue;
            this.rect(ox + c * sx - 1, topY + r * sy - 1, sx + 2, sy + 2, C_WHT);
          }
        }
      }
      ox += gw + gap;
    }

    // 2. Crisp solid BRIGHT CYAN interior fill (exact Exodus: Ultima III palette!)
    ox = Math.floor(cx - totalW / 2);
    for (const ch of letters) {
      const grid = BIG_FONT[ch];
      if (grid) {
        for (let r = 0; r < grid.length; r++) {
          for (let c = 0; c < grid[r].length; c++) {
            if (grid[r][c] !== '#') continue;
            this.rect(ox + c * sx, topY + r * sy, sx, sy, C_CYN);
          }
        }
      }
      ox += gw + gap;
    }
  }

  drawSprite(grid, x, y, col, flip = false) {
    const h = grid.length;
    const w = grid[0].length;
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        if (grid[r][c] !== '#') continue;
        const dx = flip ? (w - 1 - c) : c;
        this.px(x + dx, y + r, col);
      }
    }
  }

  render(t) {
    // 1. Pure black base
    this.rect(0, 0, W, H, C_BLK);

    // 2. Iconic Exodus: Ultima III vertical MAGENTA / BLACK pinstripe frame!
    // Left, right, top, and bottom borders in pure 1px alternating magenta/black columns
    for (let x = 2; x < W - 2; x += 2) {
      // Top border stripe band
      this.vline(x, 2, 11, C_MAG);
      // Bottom floor stripe band
      this.vline(x, 126, H - 3, C_MAG);
      // Left & right vertical pillars
      if (x < 12 || x >= W - 12) {
        this.vline(x, 12, 125, C_MAG);
      }
    }

    // Crisp outer & inner double hairline frame (exact CGA white/cyan)
    this.hline(1, W - 2, 1, C_MAG);
    this.hline(1, W - 2, H - 2, C_MAG);
    this.vline(1, 1, H - 2, C_MAG);
    this.vline(W - 2, 1, H - 2, C_MAG);

    this.hline(12, W - 13, 12, C_CYN);
    this.hline(12, W - 13, 125, C_CYN);
    this.vline(12, 12, 125, C_CYN);
    this.vline(W - 13, 12, 125, C_CYN);

    // Corner pixel rivets
    for (const [rx, ry] of [[14, 14], [W - 17, 14], [14, 121], [W - 17, 121]]) {
      this.rect(rx, ry, 3, 3, C_WHT);
    }

    // 3. Giant Zero-Dither Cyan+White "APORIA" Logo (exact Exodus: Ultima III hero presence!)
    this.drawBigLogo('APORIA', W / 2, 21, 3, 4);

    // 4. Crisp 1-bit Gothic White Korean Title "아포리아 탐정단 III" (ZERO AA, ZERO dithering!)
    drawBitmapTextRgba(this.rgba, W, H, '아포리아 탐정단 III', W / 2, 74, {
      kind: 'g11b',
      scale: 2,
      align: 'center',
      rgb: C_WHT,
      shadowRgb: C_MAG,
    });

    // Crisp Magenta divider bar cleanly below subtitle + Cyan tagline
    this.hline(42, W - 43, 105, C_MAG);
    drawBitmapTextRgba(this.rgba, W, H, 'THE CASE OF THE STOLEN ARCHE', W / 2, 110, {
      kind: 'g9',
      scale: 1,
      align: 'center',
      rgb: C_CYN,
    });

    // 5. Exodus: Ultima III Black Cutout Parade Stage inside the bottom magenta pinstripe band!
    for (let x = 14; x < W - 14; x++) {
      const top = RIDGE[x];
      this.vline(x, top, 166, C_BLK);
    }
    // Crisp white ground line under the parade
    this.hline(14, W - 15, 166, C_CYN);

    // Animated crisp 1-bit pixel silhouettes marching across the black cutout
    const safeT = Math.max(0, Number.isFinite(t) ? t : 0);
    const frame = Math.abs(Math.floor(safeT * 4.5)) % 2;
    const march = Math.floor((safeT * 16) % 292);
    const wrapX = (base) => {
      const span = 292;
      const x = ((base + march) % span) + 14;
      return x;
    };

    const ax = wrapX(22);
    const gx = wrapX(48);
    const px1 = wrapX(118);
    const px2 = wrapX(160);
    const ox = wrapX(218);

    const drawClipped = (spr, x, y, col) => {
      if (x < 14 || x + spr[0].length > W - 14) return;
      this.drawSprite(spr, x, y, col);
    };

    drawClipped(SPR_APO[frame], ax, 148 - frame * 2, C_WHT);
    drawClipped(SPR_GYEONYU[frame], gx, 148, C_WHT);
    drawClipped(SPR_PHILOSOPHER[frame], px1, 148, C_CYN);
    drawClipped(SPR_PHILOSOPHER[1 - frame], px2, 148, C_WHT);
    drawClipped(SPR_OWL[frame], ox, 140 + (frame ? -2 : 2), C_CYN);

    // Clean black inset footer bar for menu strip
    this.rect(14, 170, W - 28, 25, C_BLK);
    this.hline(14, W - 15, 170, C_CYN);
    this.hline(14, W - 15, 194, C_CYN);
    this.vline(14, 170, 194, C_CYN);
    this.vline(W - 15, 170, 194, C_CYN);

    this.ctx.putImageData(this.img, 0, 0);
  }
}
