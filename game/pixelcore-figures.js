/**
 * xikhar/pixelcore Procedural Animated Character Figures (createBiped + custom drawHead)
 * Renders Gyeon-yu (Sam archetype hound detective), Apo (Max archetype hyperkinetic rabbit),
 * and every 2D-era Philosopher directly inside pixelcore's WebGL2 deferred/palette pipeline!
 *
 * Zero mismatched sprite sheets: every character shares the exact era pixel grid,
 * exact era hardware palette (CGA 4-color / DMG 4-shade / EGA 16-color / VGA 256 / SVGA),
 * live walk gait, idle breathing, blinking, and floor contact shadows.
 */
import { createBiped, rampFrom, loopSway, loopBlink, makeStyle, Z } from './pixelcore/pixelcore.js';

export const ERA_PALETTES = {
  '2bit-mono': {
    // Authentic 1983 IBM PC DOS CGA Mode 4 Palette 1 (exact 4 colors!)
    name: 'cga4',
    colors: [0x000000, 0x55ffff, 0xff55ff, 0xffffff],
    c: { blk: 0x000000, cyn: 0x55ffff, mag: 0xff55ff, wht: 0xffffff },
  },
  '8bit-bw': {
    // Authentic 1989 Game Boy DMG 4-shade olive palette (Evoland / Link's Awakening!)
    name: 'dmg4',
    colors: [0x0f380f, 0x306230, 0x8bac0f, 0x9bbc0f],
    c: { d0: 0x0f380f, d1: 0x306230, d2: 0x8bac0f, d3: 0x9bbc0f },
  },
  '8bit-color': {
    // Jewel 16-color EGA/NES adventure palette (strictly 16 colors!)
    name: 'ega16',
    colors: [
      0x0d0e15, // 0 ink black
      0x252a40, // 1 slate shadow
      0x58627a, // 2 mid stone
      0xa8b0bd, // 3 marble light
      0xf4f2e6, // 4 warm ivory white
      0x1d4e89, // 5 deep aegean blue
      0x3d8ed0, // 6 sky/sea cyan-blue
      0x88d4ec, // 7 sunlit sea foam
      0x2b6a3c, // 8 olive dark
      0x5fa64d, // 9 cypress green
      0x6b3a1e, // 10 walnut/leather brown
      0xb67238, // 11 ochre/trenchcoat
      0xe6b468, // 12 warm sand/skin
      0xb82c2c, // 13 crimson tie/ember
      0xe86c28, // 14 flame orange
      0xf7df68, // 15 gold/torch
    ],
  },
};

function charRamps(eraId, role) {
  if (eraId === '2bit-mono') {
    const BLK = 0x000000, CYN = 0x55ffff, MAG = 0xff55ff, WHT = 0xffffff;
    if (role === 'gyeonyu') {
      return {
        outline: BLK,
        skin: [BLK, MAG, WHT, WHT],
        top: [BLK, CYN, CYN, WHT],
        legs: [BLK, MAG, MAG, CYN],
        hair: [BLK, MAG, MAG, WHT],
        accent: [BLK, MAG, MAG, WHT],
        eye: BLK,
        white: WHT,
      };
    }
    if (role === 'apo') {
      return {
        outline: BLK,
        skin: [BLK, WHT, WHT, WHT],
        top: [BLK, WHT, WHT, WHT],
        legs: [BLK, CYN, WHT, WHT],
        hair: [BLK, WHT, WHT, WHT],
        accent: [BLK, MAG, MAG, WHT],
        eye: BLK,
        white: WHT,
      };
    }
    return {
      outline: BLK,
      skin: [BLK, CYN, WHT, WHT],
      top: [BLK, MAG, CYN, WHT],
      legs: [BLK, BLK, MAG, CYN],
      hair: [BLK, WHT, WHT, WHT],
      accent: [BLK, CYN, WHT, WHT],
      eye: BLK,
      white: WHT,
    };
  }

  if (eraId === '8bit-bw') {
    const D0 = 0x0f380f, D1 = 0x306230, D2 = 0x8bac0f, D3 = 0x9bbc0f;
    if (role === 'gyeonyu') {
      return {
        outline: D0,
        skin: [D0, D1, D2, D3],
        top: [D0, D1, D2, D3],
        legs: [D0, D0, D1, D2],
        hair: [D0, D1, D1, D2],
        accent: [D0, D0, D1, D3],
        eye: D0,
        white: D3,
      };
    }
    if (role === 'apo') {
      return {
        outline: D0,
        skin: [D0, D2, D3, D3],
        top: [D0, D2, D3, D3],
        legs: [D0, D1, D2, D3],
        hair: [D0, D2, D3, D3],
        accent: [D0, D1, D1, D2],
        eye: D0,
        white: D3,
      };
    }
    return {
      outline: D0,
      skin: [D0, D1, D2, D3],
      top: [D0, D2, D3, D3],
      legs: [D0, D1, D2, D2],
      hair: [D0, D2, D3, D3],
      accent: [D0, D1, D2, D3],
      eye: D0,
      white: D3,
    };
  }

  if (eraId === '8bit-color') {
    if (role === 'gyeonyu') {
      return {
        outline: 0x0d0e15,
        skin: [0x6b3a1e, 0xb67238, 0xe6b468, 0xf4f2e6],
        top: [0x6b3a1e, 0xb67238, 0xe6b468, 0xf4f2e6],
        legs: [0x0d0e15, 0x252a40, 0x58627a, 0xa8b0bd],
        hair: [0x0d0e15, 0x252a40, 0x58627a, 0xa8b0bd],
        accent: [0x0d0e15, 0xb82c2c, 0xe86c28, 0xf7df68],
        eye: 0x0d0e15,
        white: 0xf4f2e6,
      };
    }
    if (role === 'apo') {
      return {
        outline: 0x0d0e15,
        skin: [0x58627a, 0xa8b0bd, 0xf4f2e6, 0xf4f2e6],
        top: [0x58627a, 0xa8b0bd, 0xf4f2e6, 0xf4f2e6],
        legs: [0x58627a, 0xa8b0bd, 0xf4f2e6, 0xf4f2e6],
        hair: [0x58627a, 0xa8b0bd, 0xf4f2e6, 0xf4f2e6],
        accent: [0x0d0e15, 0xb82c2c, 0xe86c28, 0xf7df68],
        eye: 0x0d0e15,
        white: 0xf4f2e6,
      };
    }
    const robeMap = {
      thales: [0x1d4e89, 0x3d8ed0, 0x88d4ec, 0xf4f2e6],
      heraclitus: [0x6b3a1e, 0xb82c2c, 0xe86c28, 0xf7df68],
      parmenides: [0x252a40, 0x58627a, 0xa8b0bd, 0xf4f2e6],
      socrates: [0x58627a, 0xa8b0bd, 0xf4f2e6, 0xf4f2e6],
      plato: [0x1d4e89, 0x252a40, 0x3d8ed0, 0x88d4ec],
      aristotle: [0x2b6a3c, 0x5fa64d, 0xe6b468, 0xf7df68],
      descartes: [0x0d0e15, 0x252a40, 0x58627a, 0xf4f2e6],
      kant: [0x1d4e89, 0x252a40, 0x3d8ed0, 0xf7df68],
    };
    return {
      outline: 0x0d0e15,
      skin: [0x6b3a1e, 0xb67238, 0xe6b468, 0xf4f2e6],
      top: robeMap[role] || [0x58627a, 0xa8b0bd, 0xf4f2e6, 0xf4f2e6],
      legs: [0x0d0e15, 0x252a40, 0x58627a, 0xa8b0bd],
      hair: role === 'heraclitus' ? [0x6b3a1e, 0xb82c2c, 0xe86c28, 0xf7df68] : [0x58627a, 0xa8b0bd, 0xf4f2e6, 0xf4f2e6],
      accent: [0x6b3a1e, 0xb67238, 0xe6b468, 0xf7df68],
      eye: 0x0d0e15,
      white: 0xf4f2e6,
    };
  }

  // Rich VGA 256 / SVGA ramps (full color & lighting!)
  const SKIN = rampFrom([0x402214, 0x9c6444, 0xd8a67c, 0xf4d8b8], 5);
  const FUR_DOG = rampFrom([0x3b2210, 0x7c4c28, 0xb87c44, 0xdca86c], 5);
  const COAT = rampFrom([0x2d2418, 0x6c5a3c, 0xa68e62, 0xd4be90], 5);
  const FEDORA = rampFrom([0x181920, 0x3d3f4a, 0x6b6d7a, 0x9ca0ae], 5);
  const TIE = rampFrom([0x4a0c12, 0x9c1e26, 0xdc363c, 0xf8786e], 4);
  const RABBIT = rampFrom([0x4e5668, 0x9ca4b4, 0xdce2ec, 0xf8fafc], 5);
  const PINK = rampFrom([0x823648, 0xd87c94, 0xf6b8c6], 4);
  const DARK = rampFrom([0x12141c, 0x282d3c, 0x4a5266, 0x747e94], 4);

  if (role === 'gyeonyu') {
    return { outline: 0x0e0c10, skin: FUR_DOG, top: COAT, legs: DARK, hair: FEDORA, accent: TIE, eye: 0x0e0c10, white: 0xf8fafc };
  }
  if (role === 'apo') {
    return { outline: 0x141620, skin: RABBIT, top: RABBIT, legs: RABBIT, hair: PINK, accent: TIE, eye: 0x101218, white: 0xf8fafc };
  }
  const ROBES = {
    thales: rampFrom([0x1a345c, 0x366aa0, 0x6ca4d8, 0xbce0f6], 5),
    heraclitus: rampFrom([0x4c140e, 0xa42e1c, 0xe4642c, 0xf8c254], 5),
    parmenides: rampFrom([0x343844, 0x747a88, 0xbcc2ce, 0xf0f2f6], 5),
    socrates: rampFrom([0x4a4236, 0x8e8472, 0xc8beaa, 0xeee6d6], 5),
    plato: rampFrom([0x281844, 0x5c3688, 0x9664c4, 0xd4b4f0], 5),
    aristotle: rampFrom([0x243a24, 0x4a7440, 0x88a862, 0xd4d890], 5),
    descartes: rampFrom([0x161822, 0x343848, 0x5a6076, 0x929ab2], 5),
    kant: rampFrom([0x142240, 0x2a4878, 0x4c78b0, 0x94b8dc], 5),
  };
  const BEARD = role === 'heraclitus'
    ? rampFrom([0x5a180c, 0xb83a1c, 0xf08434], 4)
    : role === 'descartes'
      ? rampFrom([0x181414, 0x3a2c26, 0x624c3e], 4)
      : rampFrom([0x5a5e68, 0xa0a6b2, 0xe2e6ee, 0xf8fafc], 4);
  return {
    outline: 0x121016,
    skin: SKIN,
    top: ROBES[role] || ROBES.socrates,
    legs: DARK,
    hair: BEARD,
    accent: rampFrom([0x6c4814, 0xc08a28, 0xf4d262], 4),
    eye: 0x101016,
    white: 0xf8fafc,
  };
}

/**
 * Collects all figure palette colors so they can be registered in the scene's pixelcore palette!
 */
export function getFigurePaletteColors(eraId) {
  if (eraId === '2bit-mono') return ERA_PALETTES['2bit-mono'].colors;
  if (eraId === '8bit-bw') return ERA_PALETTES['8bit-bw'].colors;
  if (eraId === '8bit-color') return ERA_PALETTES['8bit-color'].colors;
  const cols = new Set();
  for (const role of ['gyeonyu', 'apo', 'thales', 'heraclitus', 'parmenides', 'socrates', 'plato', 'aristotle', 'descartes', 'kant']) {
    const r = charRamps(eraId, role);
    for (const arr of [r.skin, r.top, r.legs, r.hair, r.accent]) {
      for (const c of arr) cols.add(c);
    }
    cols.add(r.outline);
    cols.add(r.white);
  }
  return [...cols];
}

/**
 * Build a pixelcore createBiped actor for Gyeon-yu (Sam archetype noir detective hound).
 */
export function createGyeonyuFigure(eraId, H = 38) {
  const pal = charRamps(eraId, 'gyeonyu');
  const R = createBiped({
    H,
    head: 0.30,
    build: 1.05,
    hem: 0.24, // long noir trenchcoat!
    skin: pal.skin,
    top: pal.top,
    legs: pal.legs,
    hair: pal.hair,
    outline: pal.outline,
    belt: true,
    folds: 2,
    z: Z.HERO,
    name: 'gyeonyu',
    parts: {
      hat: { ramp: pal.hair, layer: 'head' },
      snout: { ramp: pal.skin, layer: 'head' },
      ear: { ramp: pal.legs, layer: 'head' },
      tie: { ramp: pal.accent, layer: 'body' },
      nose: { ramp: [pal.outline, pal.outline], layer: 'head' },
      eyeW: { ramp: [pal.white, pal.white], layer: 'head' },
    },
    drawHead(fig, J) {
      const u = J.headU, v = J.headV, r = J.headR;
      const f = J.facing || 1;
      // Floppy hound ear behind head
      fig.capsule(u - f * r * 0.72, v + r * 0.15, u - f * r * 0.95, v - r * 1.15, r * 0.38, r * 0.42, fig.part.ear);
      // Cranium
      fig.ellipse(u, v + r * 0.05, r * 0.92, r * 0.92, fig.part.snout);
      // Iconic long comic dog snout projecting forward!
      fig.ellipse(u + f * r * 0.82, v - r * 0.16, r * 0.78, r * 0.56, fig.part.snout);
      // Big dark shiny dog nose at tip of snout
      fig.ellipse(u + f * r * 1.38, v - r * 0.04, r * 0.32, r * 0.26, fig.part.nose);
      // Droopy cynical hound eye
      fig.ellipse(u + f * r * 0.36, v + r * 0.28, r * 0.28, r * 0.26, fig.part.eyeW);
      fig.ellipse(u + f * r * 0.44, v + r * 0.25, r * 0.14, r * 0.15, fig.part.nose);
      // Noir Fedora brim & crown (tilted forward!)
      fig.ellipse(u + f * r * 0.12, v + r * 0.85, r * 1.48, r * 0.28, fig.part.hat);
      fig.ellipse(u - f * r * 0.04, v + r * 1.24, r * 0.88, r * 0.46, fig.part.hat);
    },
    add(fig, J, layer) {
      if (layer !== 'body') return;
      const f = J.facing || 1;
      // Bold red detective necktie down front of trenchcoat
      fig.capsule(J.neckU + f * 1.5, J.neckV - 1, J.neckU + f * 2.2, J.hipV + 3, 1.4, 1.8, fig.part.tie);
    },
  });
  return R;
}

/**
 * Build a pixelcore createBiped actor for Apo (Max archetype hyperkinetic white rabbit).
 */
export function createApoFigure(eraId, H = 24) {
  const pal = charRamps(eraId, 'apo');
  const R = createBiped({
    H,
    head: 0.42, // huge comic Max head!
    build: 1.18, // solid stout Max torso (never hollowed out!)
    hem: 0.34,
    skin: pal.skin,
    top: pal.top,
    legs: pal.legs,
    hair: pal.hair,
    outline: pal.outline,
    belt: false,
    folds: 0,
    z: Z.HERO - 0.01,
    name: 'apo',
    parts: {
      ear: { ramp: pal.skin, layer: 'head' },
      earIn: { ramp: pal.hair, layer: 'head' },
      bow: { ramp: pal.accent, layer: 'body' },
      eye: { ramp: [pal.outline, pal.outline], layer: 'head' },
      grin: { ramp: [pal.outline, pal.white], layer: 'head' },
    },
    drawHead(fig, J) {
      const u = J.headU, v = J.headV, r = J.headR;
      const f = J.facing || 1;
      // Tall upright hyperkinetic rabbit ears!
      fig.capsule(u - r * 0.42, v + r * 0.72, u - r * 0.65, v + r * 2.35, r * 0.34, r * 0.26, fig.part.ear);
      fig.capsule(u + r * 0.38, v + r * 0.72, u + r * 0.56, v + r * 2.30, r * 0.34, r * 0.26, fig.part.ear);
      // Pink inner ear stripe
      fig.capsule(u - r * 0.40, v + r * 0.92, u - r * 0.58, v + r * 2.02, r * 0.14, r * 0.12, fig.part.earIn);
      fig.capsule(u + r * 0.36, v + r * 0.92, u + r * 0.50, v + r * 1.98, r * 0.14, r * 0.12, fig.part.earIn);
      // Wide pear-shaped lagomorph head
      fig.ellipse(u + f * r * 0.08, v, r * 1.15, r * 0.88, fig.part.ear);
      // Manic black bead eyes
      fig.ellipse(u + f * r * 0.48, v + r * 0.24, r * 0.18, r * 0.24, fig.part.eye);
      fig.ellipse(u - f * r * 0.06, v + r * 0.24, r * 0.18, r * 0.24, fig.part.eye);
      // Huge wide mischievous grin
      fig.ellipse(u + f * r * 0.32, v - r * 0.28, r * 0.68, r * 0.22, fig.part.eye);
      fig.ellipse(u + f * r * 0.32, v - r * 0.27, r * 0.54, r * 0.10, fig.part.ear);
    },
    add(fig, J, layer) {
      if (layer !== 'body') return;
      const f = J.facing || 1;
      // Oversized red bowtie right under chin!
      fig.ellipse(J.neckU + f * 0.8 - 2.2, J.neckV - 1.2, 2.2, 1.5, fig.part.bow);
      fig.ellipse(J.neckU + f * 0.8 + 2.2, J.neckV - 1.2, 2.2, 1.5, fig.part.bow);
    },
  });
  return R;
}

/**
 * Build a pixelcore createBiped actor for a specific 2D-era Philosopher NPC!
 */
export function createPhilosopherFigure(eraId, philId, H = 38) {
  const pal = charRamps(eraId, philId);
  const isBearded = ['thales', 'heraclitus', 'parmenides', 'socrates', 'plato', 'aristotle'].includes(philId);
  const isWig = philId === 'kant';
  const hasCollar = philId === 'descartes';
  const R = createBiped({
    H,
    head: 0.28,
    build: philId === 'socrates' ? 1.18 : 1.0,
    hem: 0.08, // long classical robe/toga or coat!
    skin: pal.skin,
    top: pal.top,
    legs: pal.legs,
    hair: pal.hair,
    outline: pal.outline,
    belt: true,
    folds: 3,
    z: Z.ACTOR,
    name: philId,
    parts: {
      skin: { ramp: pal.skin, layer: 'head' },
      beard: { ramp: pal.hair, layer: 'head' },
      prop: { ramp: pal.accent, layer: 'front' },
      collar: { ramp: [pal.white, pal.white], layer: 'body' },
      eye: { ramp: [pal.outline, pal.outline], layer: 'head' },
    },
    drawHead(fig, J) {
      const u = J.headU, v = J.headV, r = J.headR;
      const f = J.facing || 1;
      // Head
      fig.ellipse(u, v + r * 0.05, r * 0.92, r * 0.96, fig.part.skin);
      // Hair / Wig / Crown
      if (isWig) {
        fig.ellipse(u - f * r * 0.15, v + r * 0.55, r * 1.15, r * 0.65, fig.part.beard);
        fig.ellipse(u - f * r * 0.82, v + r * 0.05, r * 0.42, r * 0.72, fig.part.beard);
      } else if (philId === 'socrates') {
        fig.ellipse(u - f * r * 0.45, v + r * 0.2, r * 0.65, r * 0.55, fig.part.beard);
      } else {
        fig.ellipse(u - f * r * 0.12, v + r * 0.56, r * 1.04, r * 0.58, fig.part.beard);
      }
      // Expressive beard for Greek philosophers
      if (isBearded) {
        fig.ellipse(u + f * r * 0.35, v - r * 0.52, r * 0.72, r * 0.75, fig.part.beard);
      }
      // Eye
      fig.ellipse(u + f * r * 0.42, v + r * 0.18, r * 0.16, r * 0.18, fig.part.eye);
    },
    add(fig, J, layer) {
      if (layer === 'body' && hasCollar) {
        fig.ellipse(J.neckU, J.neckV - 1, 5.2, 2.2, fig.part.collar);
      }
      if (layer === 'front') {
        const f = J.facing || 1;
        // Signature staff / scroll / astrolabe
        if (['thales', 'parmenides', 'plato'].includes(philId)) {
          fig.capsule(J.handU[0] + f * 2, J.handV[0] + 10, J.handU[0] + f * 2, 0, 1.0, 1.0, fig.part.prop);
          if (philId === 'thales') {
            fig.ellipse(J.handU[0] + f * 2, J.handV[0] + 11, 2.6, 2.6, fig.part.prop);
          }
        }
      }
    },
  });
  return R;
}

/**
 * Hand-crafted 16x16 expressive pixel-art portraits for Era 0-4 UiBatch frames!
 * Legend: '.' bg, 'K' ink outline, 'S' skin/fur, 'T' coat/robe, 'H' hat/hair/beard,
 *         'A' accent (tie/bowtie/gold), 'W' white highlight/teeth/eye-white.
 */
const PORTRAIT_GRIDS = {
  // 3/4 Profile Noir Hound Detective (fedora + floppy ear + long projecting snout + shiny nose + red tie!)
  gyeonyu: [
    '...KKKKKKKK.....',
    '..KHHHHHHHHK....',
    '.KHHHHHHHHHHKK..',
    'KHHHHHHHHHHHHHHK',
    '.KKKSSSSSSKKKKK.',
    '.KHKSSSWKSSK....',
    '.KHKSSSKKSSKK...',
    '.KHKSSSSSSSSSSKK',
    '.KHKSSSSSSSSSSKK',
    '.KHKSSSSSSKKKKK.',
    '.KK.KSSSSSK.....',
    '....KKWWKK......',
    '..KKTTWAAWTTK...',
    '.KTTTTWAAWTTTTK.',
    '.KTTTTWAAWTTTTK.',
    '.KTTTTTWWTTTTTK.',
  ],
  apo: [
    '...KKK....KKK...',
    '..KWSWK..KWSWK..',
    '..KWHWK..KWHWK..',
    '..KWHWK..KWHWK..',
    '..KWHWK..KWHWK..',
    '...KWWKKKKWWK...',
    '..KWWWWWWWWWWK..',
    '.KWWWKWWWWKWWWK.',
    '.KWWWKWWWWKWWWK.',
    '.KWWWWWHHWWWWWK.',
    '.KWKKWWKKWWKKWK.',
    '.KWKWWKWWKWWKWK.',
    '..KKKWWWWWWKKK..',
    '...KKAAKKAAKK...',
    '..KWWAAAAAAWWK..',
    '..KWWWWWWWWWWK..',
  ],
  thales: [
    '...KKKKKKKKKK...',
    '..KHHHHHHHHHHK..',
    '.KHHSSSSSSSSHHK.',
    '.KHSSKKSSKKSSHK.',
    '.KHSSKSSSSKSSHK.',
    '.KHSSSSSSSSSSHK.',
    '.KHHSSWWWWSSHHK.',
    '..KHHWWKKWWHHK..',
    '..KHHHHHHHHHHK..',
    '...KHHHHHHHHK...',
    '....KHHHHHHK....',
    '..KKTTTHHTTTKK..',
    '.KTTTTTWWTTTTTK.',
    '.KTTTTTAATTTTTK.',
    '.KTTTTTAATTTTTK.',
    '.KTTTTTTTTTTTTK.',
  ],
  socrates: [
    '....KKKKKKKK....',
    '...KSSSSSSSSK...',
    '..KSSSSSSSSSSK..',
    '..KHSSKSSKSSHK..',
    '..KSSSSSSSSSSK..',
    '..KHSSKKKKSSHK..',
    '..KHHHHHHHHHHK..',
    '..KHHHHHHHHHHK..',
    '...KHHHHHHHHK...',
    '....KHHHHHHK....',
    '...KKTTTTTTKK...',
    '..KTTTTTTTTTTK..',
    '.KTTTTTWTTTTTTK.',
    '.KTTTTTWTTTTTTK.',
    '.KTTTTTTTTTTTTK.',
    '.KTTTTTTTTTTTTK.',
  ],
  kant: [
    '...KKKKKKKKKK...',
    '..KHHHHHHHHHHK..',
    '.KHHSSSSSSSSHHK.',
    '.KHHSSKSSKSSHHK.',
    '.KHHSSSSSSSSHHK.',
    '.KHHSSKKKKSSHHK.',
    '.KHHSSSSSSSSHHK.',
    '..KKKSSSSSSKKK..',
    '....KWWAAWWK....',
    '...KKWAAAAWKK...',
    '..KTTTWAAWTTTK..',
    '.KTTTTWAAWTTTTK.',
    '.KTTTTTWWTTTTTK.',
    '.KTTTTTTTTTTTTK.',
    '.KTTTTTTTTTTTTK.',
    '.KTTTTTTTTTTTTK.',
  ],
};

/**
 * Draw crisp hand-crafted 16x16 era-native pixel character portrait inside a pixelcore UiBatch frame!
 */
export function drawEraPortrait(ui, charId, x, y, size, eraId, talkAmp = 0) {
  const pal = charRamps(eraId, charId);
  const bg = eraId === '2bit-mono' ? 0x000000
    : eraId === '8bit-bw' ? 0x9bbc0f
    : eraId === '8bit-color' ? 0x1d4e89
    : 0x182034;
  const border = eraId === '2bit-mono' ? 0x55ffff
    : eraId === '8bit-bw' ? 0x0f380f
    : eraId === '8bit-color' ? 0xf7df68
    : 0xe6c068;

  ui.rect(x, y, size, size, border);
  ui.rect(x + 1, y + 1, size - 2, size - 2, bg);

  const grid = PORTRAIT_GRIDS[charId] || (charId === 'descartes' ? PORTRAIT_GRIDS.kant : PORTRAIT_GRIDS.thales);
  const scale = Math.max(1, Math.floor((size - 4) / 16));
  const ox = x + Math.floor((size - 16 * scale) / 2);
  const oy = y + Math.floor((size - 16 * scale) / 2);
  const talking = talkAmp > 0.20;

  const colMap = {
    K: pal.outline,
    S: pal.skin[Math.min(2, pal.skin.length - 1)],
    T: pal.top[Math.min(2, pal.top.length - 1)],
    H: pal.hair[Math.min(1, pal.hair.length - 1)],
    A: pal.accent[Math.min(2, pal.accent.length - 1)],
    W: pal.white,
  };

  for (let r = 0; r < 16; r++) {
    const row = grid[r];
    for (let c = 0; c < 16; c++) {
      const ch = row[c];
      if (ch === '.') continue;
      let col = colMap[ch] ?? pal.outline;
      // Subtle animated talking mouth on rows 10-11 center!
      if (talking && r === 11 && c >= 6 && c <= 9 && (charId === 'apo' || charId === 'gyeonyu')) {
        col = pal.outline;
      }
      ui.rect(ox + c * scale, oy + r * scale, scale, scale, col);
    }
  }
}
