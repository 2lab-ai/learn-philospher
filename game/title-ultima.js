// Authentic Ultima II / Ultima III: Exodus (1982-83) inspired 320x200 2-bit Monochrome Animated Title Screen!
// Crisp 4-tone monochrome palette (#090b0d, #42484e, #9aa2aa, #eef3f7), battlement frame,
// flickering torches, cosmic vortex, temple silhouette, and bottom-strip animated detective parade!

const P0 = '#090b0d';
const P1 = '#42484e';
const P2 = '#9aa2aa';
const P3 = '#eef3f7';

export class UltimaTitleRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.canvas.width = 320;
    this.canvas.height = 200;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.running = false;
    this.rafId = null;
    this.t0 = performance.now();

    // Deterministic retro starfield
    this.stars = [];
    let s = 1983;
    for (let i = 0; i < 64; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const x = 14 + (s % 292);
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const y = 14 + (s % 88);
      this.stars.push({ x, y, phase: (i * 0.7) % 6.28 });
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = (now) => {
      if (!this.running) return;
      this.draw((now - this.t0) / 1000);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  draw(t) {
    const c = this.ctx;
    const W = 320;
    const H = 200;

    // 1. Deep 2-bit midnight void
    c.fillStyle = P0;
    c.fillRect(0, 0, W, H);

    // 2. Twinkling 2-bit starfield
    for (const st of this.stars) {
      const b = Math.sin(t * 2.8 + st.phase);
      c.fillStyle = b > 0.35 ? P3 : b > -0.25 ? P2 : P1;
      c.fillRect(st.x, st.y, 1, 1);
      if (b > 0.82) {
        c.fillStyle = P2;
        c.fillRect(st.x - 1, st.y, 3, 1);
        c.fillRect(st.x, st.y - 1, 1, 3);
      }
    }

    // 3. Swirling Ultima-style Cosmic Aporia Vortex behind the title banner
    const vx = 160;
    const vy = 62;
    for (let r = 10; r < 54; r += 6) {
      const ang = t * (r % 12 === 0 ? 0.9 : -0.7) + r * 0.3;
      for (let k = 0; k < 14; k++) {
        const a = ang + (k / 14) * Math.PI * 2;
        const px = Math.round(vx + Math.cos(a) * r * 1.45);
        const py = Math.round(vy + Math.sin(a) * r * 0.58);
        c.fillStyle = (k + Math.floor(t * 4)) % 3 === 0 ? P2 : P1;
        c.fillRect(px, py, 2, 1);
      }
    }

    // 4. Distant Ancient Temple Silhouette on Horizon (Ultima II/III castle mood)
    c.fillStyle = P1;
    // Rolling hills
    for (let x = 10; x < 310; x += 2) {
      const hh = Math.round(112 - Math.sin(x * 0.032) * 8 - Math.cos(x * 0.07) * 4);
      c.fillRect(x, hh, 2, 128 - hh);
    }
    // Greek temple silhouette center-right
    c.fillStyle = P2;
    c.fillRect(216, 94, 56, 3); // roof base
    for (let i = 0; i < 10; i++) {
      c.fillRect(218 + i * 2, 93 - Math.floor(i * 0.7), 52 - i * 4, 1);
    }
    for (let cx = 220; cx <= 264; cx += 11) {
      c.fillRect(cx, 97, 4, 20);
    }
    c.fillStyle = P1;
    c.fillRect(214, 117, 60, 4);

    // 5. Ornate Ultima II/III Chiseled Battlement Border Frame!
    c.fillStyle = P3;
    c.fillRect(4, 4, W - 8, 2);
    c.fillRect(4, H - 6, W - 8, 2);
    c.fillRect(4, 4, 2, H - 8);
    c.fillRect(W - 6, 4, 2, H - 8);
    c.fillStyle = P2;
    c.fillRect(8, 8, W - 16, 1);
    c.fillRect(8, H - 9, W - 16, 1);
    c.fillRect(8, 8, 1, H - 16);
    c.fillRect(W - 9, 8, 1, H - 16);
    // Battlement crenels along top bar
    for (let x = 14; x < W - 18; x += 12) {
      c.fillStyle = P2;
      c.fillRect(x, 6, 6, 2);
    }

    // 6. Flickering Ultima Pixel Torches flanking the title banner!
    this.drawTorch(c, 30, 56, t);
    this.drawTorch(c, 290, 56, t + 1.4);

    // 7. Engraved Classic Title Cartouche ("APORIA DETECTIVES / 아포리아 탐정단")
    c.fillStyle = P0;
    c.fillRect(52, 22, 216, 56);
    c.fillStyle = P2;
    c.fillRect(52, 22, 216, 2);
    c.fillRect(52, 76, 216, 2);
    c.fillRect(52, 22, 2, 56);
    c.fillRect(266, 22, 2, 56);
    // Dithered corner rivets
    c.fillStyle = P3;
    c.fillRect(56, 26, 3, 3);
    c.fillRect(261, 26, 3, 3);
    c.fillRect(56, 71, 3, 3);
    c.fillRect(261, 71, 3, 3);

    // Top small Latin/English crest like Ultima II/III
    c.font = 'bold 8px "Space Mono", monospace';
    c.textAlign = 'center';
    c.fillStyle = P2;
    c.fillText('CHRONICLES OF PHILOSOPHY', 160, 35);

    // Giant chiseled Korean title with 1px pixel shadow!
    c.font = '900 22px "Noto Serif KR", serif';
    c.fillStyle = P1;
    c.fillText('아포리아 탐정단', 162, 59);
    c.fillStyle = Math.sin(t * 3.5) > 0.6 ? P3 : '#dce4ec';
    c.fillText('아포리아 탐정단', 160, 57);

    // Engraved subtitle bar (ZERO spoilers about future eras!)
    c.font = 'bold 8px "Space Mono", monospace';
    c.fillStyle = P2;
    c.fillText('— THE CASE OF THE STOLEN ARCHE —', 160, 71);

    // 8. ICONIC ULTIMA III ANIMATED BOTTOM STAGE PARADE!
    // Stone road strip at y = 122..148
    c.fillStyle = P0;
    c.fillRect(10, 118, 300, 34);
    c.fillStyle = P2;
    c.fillRect(10, 118, 300, 1);
    c.fillRect(10, 151, 300, 1);

    // Checkered 2-bit pixel floor tiles scrolling subtly
    const scroll = Math.floor(t * 14) % 16;
    for (let x = 10 - scroll; x < 310; x += 16) {
      c.fillStyle = P1;
      c.fillRect(Math.max(10, x), 144, 8, 6);
    }

    // Marching pixel Gyeon-yu (hound detective) & hopping Apo (rabbit) chasing a glowing mystery pill!
    const cycleX = ((t * 28) % 340) - 20;
    const stepFrame = Math.floor(t * 7) % 2;
    this.drawPixelHound(c, Math.round(cycleX), 144, stepFrame);
    this.drawPixelRabbit(c, Math.round(cycleX - 24), 144, stepFrame, t);
    // Floating mystery Logos Pill bobbing ahead of them
    const pillX = Math.round(cycleX + 32);
    const pillY = 132 + Math.round(Math.sin(t * 5) * 3);
    if (pillX > 14 && pillX < 306) {
      c.fillStyle = P2;
      c.fillRect(pillX - 4, pillY - 2, 9, 5);
      c.fillStyle = P3;
      c.fillRect(pillX - 3, pillY - 1, 7, 3);
      if (Math.floor(t * 6) % 2 === 0) {
        c.fillRect(pillX, pillY - 5, 1, 2);
        c.fillRect(pillX, pillY + 4, 1, 2);
      }
    }

    // Subtle CRT scanline weave (2-bit vintage monitor texture)
    c.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < H; y += 2) {
      c.fillRect(0, y, W, 1);
    }
  }

  drawTorch(c, x, y, t) {
    // Iron sconce
    c.fillStyle = P2;
    c.fillRect(x - 2, y, 4, 14);
    c.fillRect(x - 5, y - 2, 10, 3);
    // Animated 2-bit pixel flame
    const f = Math.floor(t * 9) % 3;
    c.fillStyle = P1;
    c.fillRect(x - 4, y - 9 - f, 8, 7 + f);
    c.fillStyle = P2;
    c.fillRect(x - 3, y - 10 - (f % 2), 6, 8);
    c.fillStyle = P3;
    c.fillRect(x - 2, y - 8 - f, 4, 6);
    c.fillRect(x - 1, y - 12 - (f === 1 ? 2 : 0), 2, 3);
  }

  drawPixelHound(c, x, groundY, step) {
    if (x < 10 || x > 306) return;
    const bob = step ? -1 : 0;
    // Legs
    c.fillStyle = P2;
    c.fillRect(x - 3 + (step ? 2 : 0), groundY - 5, 2, 5);
    c.fillRect(x + 1 - (step ? 2 : 0), groundY - 5, 2, 5);
    // Trenchcoat
    c.fillStyle = P2;
    c.fillRect(x - 5, groundY - 15 + bob, 10, 10);
    c.fillStyle = P3;
    c.fillRect(x, groundY - 14 + bob, 2, 6); // tie
    // Hound head + snout + fedora
    c.fillStyle = P3;
    c.fillRect(x - 4, groundY - 21 + bob, 8, 6);
    c.fillRect(x + 3, groundY - 19 + bob, 4, 3); // snout
    c.fillStyle = P0;
    c.fillRect(x + 2, groundY - 20 + bob, 1, 1); // eye
    c.fillStyle = P1;
    c.fillRect(x - 5, groundY - 20 + bob, 2, 5); // floppy ear
    // Fedora
    c.fillStyle = P3;
    c.fillRect(x - 6, groundY - 23 + bob, 13, 2);
    c.fillRect(x - 4, groundY - 26 + bob, 8, 3);
  }

  drawPixelRabbit(c, x, groundY, step, t) {
    if (x < 10 || x > 306) return;
    const hop = Math.round(Math.abs(Math.sin(t * 7)) * 4);
    const y = groundY - hop;
    // Tall ears!
    c.fillStyle = P3;
    c.fillRect(x - 3, y - 22, 2, 8);
    c.fillRect(x + 1, y - 21, 2, 7);
    c.fillRect(x + 2, y - 21, 2, 2); // bent ear tip
    // Head + plump body
    c.fillRect(x - 4, y - 14, 8, 6);
    c.fillRect(x - 3, y - 8, 6, 6);
    c.fillStyle = P0;
    c.fillRect(x + 1, y - 12, 1, 1);
    c.fillStyle = P2;
    c.fillRect(x - 2 + (step ? 2 : 0), y - 2, 2, 2);
    c.fillRect(x + 1 - (step ? 2 : 0), y - 2, 2, 2);
  }
}
