use crate::model::{ActionKind, Era, GameState, LegalAction};

/// Procedural Rust RGBA software renderer for Eras 0..3 (8-bit B&W → 8-bit Color → 16-bit VGA → SVGA Painterly).
pub struct Canvas2D {
    pub width: usize,
    pub height: usize,
    pub pixels: Vec<u8>,
}

impl Canvas2D {
    pub fn new(width: usize, height: usize) -> Self {
        Self {
            width,
            height,
            pixels: vec![0u8; width * height * 4],
        }
    }

    #[inline]
    pub fn set_px(&mut self, x: i32, y: i32, rgba: [u8; 4]) {
        if x < 0 || y < 0 || x >= self.width as i32 || y >= self.height as i32 {
            return;
        }
        let idx = ((y as usize) * self.width + (x as usize)) * 4;
        let a = rgba[3] as u32;
        if a == 255 {
            self.pixels[idx] = rgba[0];
            self.pixels[idx + 1] = rgba[1];
            self.pixels[idx + 2] = rgba[2];
            self.pixels[idx + 3] = 255;
        } else if a > 0 {
            let inv = 255 - a;
            self.pixels[idx] = ((rgba[0] as u32 * a + self.pixels[idx] as u32 * inv) / 255) as u8;
            self.pixels[idx + 1] =
                ((rgba[1] as u32 * a + self.pixels[idx + 1] as u32 * inv) / 255) as u8;
            self.pixels[idx + 2] =
                ((rgba[2] as u32 * a + self.pixels[idx + 2] as u32 * inv) / 255) as u8;
            self.pixels[idx + 3] = 255;
        }
    }

    pub fn fill_rect(&mut self, x: i32, y: i32, w: i32, h: i32, c: [u8; 4]) {
        let x0 = x.max(0);
        let y0 = y.max(0);
        let x1 = (x + w).min(self.width as i32);
        let y1 = (y + h).min(self.height as i32);
        for py in y0..y1 {
            for px in x0..x1 {
                self.set_px(px, py, c);
            }
        }
    }

    pub fn stroke_rect(&mut self, x: i32, y: i32, w: i32, h: i32, c: [u8; 4]) {
        for px in x..(x + w) {
            self.set_px(px, y, c);
            self.set_px(px, y + h - 1, c);
        }
        for py in y..(y + h) {
            self.set_px(x, py, c);
            self.set_px(x + w - 1, py, c);
        }
    }

    pub fn fill_circle(&mut self, cx: i32, cy: i32, r: i32, c: [u8; 4]) {
        let r2 = r * r;
        for dy in -r..=r {
            for dx in -r..=r {
                if dx * dx + dy * dy <= r2 {
                    self.set_px(cx + dx, cy + dy, c);
                }
            }
        }
    }

    pub fn draw_line(&mut self, mut x0: i32, mut y0: i32, x1: i32, y1: i32, c: [u8; 4]) {
        let dx = (x1 - x0).abs();
        let sx = if x0 < x1 { 1 } else { -1 };
        let dy = -(y1 - y0).abs();
        let sy = if y0 < y1 { 1 } else { -1 };
        let mut err = dx + dy;
        loop {
            self.set_px(x0, y0, c);
            if x0 == x1 && y0 == y1 {
                break;
            }
            let e2 = 2 * err;
            if e2 >= dy {
                err += dy;
                x0 += sx;
            }
            if e2 <= dx {
                err += dx;
                y0 += sy;
            }
        }
    }

    pub fn fill_gradient_v(&mut self, y0: i32, y1: i32, top: [u8; 3], bot: [u8; 3], dither: bool) {
        let span = (y1 - y0).max(1) as f32;
        for y in y0.max(0)..y1.min(self.height as i32) {
            let t = ((y - y0) as f32 / span).clamp(0.0, 1.0);
            for x in 0..self.width as i32 {
                let d = if dither {
                    bayer2(x, y) * 0.08 - 0.04
                } else {
                    0.0
                };
                let tt = (t + d).clamp(0.0, 1.0);
                let r = lerp_u8(top[0], bot[0], tt);
                let g = lerp_u8(top[1], bot[1], tt);
                let b = lerp_u8(top[2], bot[2], tt);
                self.set_px(x, y, [r, g, b, 255]);
            }
        }
    }

    pub fn radial_glow(&mut self, cx: i32, cy: i32, radius: i32, rgb: [u8; 3], max_alpha: f32) {
        let x0 = (cx - radius).max(0);
        let y0 = (cy - radius).max(0);
        let x1 = (cx + radius).min(self.width as i32);
        let y1 = (cy + radius).min(self.height as i32);
        let rf = radius.max(1) as f32;
        for py in y0..y1 {
            for px in x0..x1 {
                let dist = (((px - cx) * (px - cx) + (py - cy) * (py - cy)) as f32).sqrt();
                if dist < rf {
                    let k = (1.0 - dist / rf).powi(2) * max_alpha;
                    self.set_px(px, py, [rgb[0], rgb[1], rgb[2], (k * 255.0) as u8]);
                }
            }
        }
    }
}

#[inline]
fn lerp_u8(a: u8, b: u8, t: f32) -> u8 {
    (a as f32 + (b as f32 - a as f32) * t).clamp(0.0, 255.0) as u8
}

#[inline]
fn bayer2(x: i32, y: i32) -> f32 {
    match ((x & 1) << 1) | (y & 1) {
        0 => 0.0,
        1 => 0.5,
        2 => 0.75,
        _ => 0.25,
    }
}

pub fn dimensions_for_era(era: Era) -> (usize, usize) {
    match era {
        Era::Bit2Mono => (320, 200),
        Era::Bit8Bw => (160, 100),
        Era::Bit8Color => (240, 150),
        Era::Bit16Scumm => (320, 200),
        Era::SvgaPainterly => (480, 300),
        Era::WebGl3D => (320, 200),
    }
}

/// Render the current 2D scene directly into an RGBA buffer in Rust.
pub fn render_scene_2d(
    state: &GameState,
    legal: &[LegalAction],
    time_sec: f32,
    hovered_action: Option<&str>,
) -> Canvas2D {
    let (w, h) = dimensions_for_era(state.era);
    let mut c = Canvas2D::new(w, h);

    match state.scene_idx {
        0 | 1 => draw_scene0_miletus_bw(&mut c, state, time_sec),
        2 => draw_scene1_ephesus_elea_color(&mut c, state, time_sec),
        3 => draw_scene2_athens_agora_16bit(&mut c, state, time_sec),
        4 => draw_scene3_plato_cave_16bit(&mut c, state, time_sec),
        5 => draw_scene4_aristotle_lyceum_16bit(&mut c, state, time_sec),
        6 => draw_scene5_ockham_descartes_svga(&mut c, state, time_sec),
        _ => draw_scene6_kant_clocktower_svga(&mut c, state, time_sec),
    }

    // Draw Sam & Max style detective duo (견유 + 아포) in the era's visual fidelity!
    draw_detective_duo(&mut c, state, time_sec);

    // Draw Evoland chest if ready
    if state.chest_ready {
        let cx = (w as f32 * 0.50) as i32;
        let cy = (h as f32 * 0.68) as i32;
        draw_evolution_chest(&mut c, cx, cy, state.era, time_sec);
    }

    // Draw subtle interactive hotspot reticles / hover brackets (works even with text hidden!)
    draw_hotspot_markers(&mut c, state, legal, time_sec, hovered_action);

    // Era 0 LCD pixel grid scanline polish
    if state.era == Era::Bit8Bw {
        for y in (0..h as i32).step_by(2) {
            for x in 0..w as i32 {
                c.set_px(x, y, [15, 24, 18, 28]);
            }
        }
    }

    c
}

// ── Scene 0: Miletus Harbor (Era 0 — 8-Bit Monochrome DMG 4-Shade!) ──
fn draw_scene0_miletus_bw(c: &mut Canvas2D, state: &GameState, t: f32) {
    // Authentic 4-shade crisp Game Boy monochrome palette
    const P0: [u8; 4] = [18, 26, 22, 255]; // Darkest ink
    const P1: [u8; 4] = [62, 82, 70, 255]; // Shadow olive-slate
    const P2: [u8; 4] = [142, 168, 148, 255]; // Mid tone
    const P3: [u8; 4] = [216, 232, 212, 255]; // Brightest LCD cream

    let w = c.width as i32;
    let h = c.height as i32;

    // Sky with pixel dither clouds
    c.fill_rect(0, 0, w, 44, P3);
    for y in 0..16 {
        for x in 0..w {
            if ((x + y) & 1) == 0 && y < 10 {
                c.set_px(x, y, P2);
            }
        }
    }
    // Moving 8-bit clouds & sun
    let cx1 = ((t * 4.0) as i32 % (w + 30)) - 15;
    c.fill_rect(cx1, 10, 20, 6, P2);
    c.fill_rect(cx1 + 4, 7, 12, 4, P2);
    // Stars in sky (Thales stargazing motif)
    c.fill_rect(116, 8, 2, 2, P0);
    c.fill_rect(134, 14, 2, 2, P1);
    c.fill_rect(96, 12, 2, 2, P1);

    // Distant Greek hills
    for x in 0..w {
        let hill = 34 + (((x as f32 * 0.05).sin() * 5.0) as i32);
        c.fill_rect(x, hill, 1, 44 - hill, P2);
    }

    // Animated harbor sea (left side)
    c.fill_rect(0, 44, w, h - 44, P1);
    for y in (46..h).step_by(4) {
        let shift = ((t * 6.0) as i32 + y) % 12;
        for x in (0..w).step_by(12) {
            c.fill_rect(x + shift - 6, y, 5, 1, P3);
            c.fill_rect(x + shift - 4, y + 1, 3, 1, P2);
        }
    }

    // Trireme ship silhouette on horizon
    let ship_bob = ((t * 2.5).sin() * 1.5) as i32;
    c.fill_rect(12, 39 + ship_bob, 24, 5, P0);
    c.fill_rect(22, 24 + ship_bob, 2, 16, P0);
    c.fill_rect(16, 26 + ship_bob, 14, 10, P3);
    c.stroke_rect(16, 26 + ship_bob, 14, 10, P0);

    // Limestone pier (center-right)
    c.fill_rect(44, 54, w - 44, h - 54, P2);
    c.fill_rect(44, 54, w - 44, 3, P0);
    for px in (48..w).step_by(16) {
        c.draw_line(px, 57, px, h - 1, P1);
    }

    // Boiling Amphora Pot & animated pixel steam (middle)
    let pot_x = 68;
    let pot_y = 50;
    c.fill_rect(pot_x - 5, pot_y + 2, 10, 9, P0);
    c.fill_rect(pot_x - 3, pot_y + 4, 6, 5, P1);
    for i in 0..3 {
        let sy = pot_y - 3 - ((t * 9.0 + i as f32 * 4.0) as i32 % 14);
        let sx = pot_x + (((t * 3.0 + i as f32).sin() * 3.0) as i32);
        c.fill_rect(sx - 2, sy, 4, 3, P3);
        c.set_px(sx, sy, P1);
    }

    // Sailor's Ice Block on pier
    let ice_x = 52;
    let ice_y = 66;
    c.fill_rect(ice_x, ice_y, 12, 10, P3);
    c.stroke_rect(ice_x, ice_y, 12, 10, P0);
    c.draw_line(ice_x + 2, ice_y + 2, ice_x + 5, ice_y + 5, P2);

    // Stone Well & Thales peeking out!
    let wx = 108;
    let wy = 50;
    c.fill_rect(wx - 12, wy + 2, 24, 14, P1);
    c.stroke_rect(wx - 12, wy + 2, 24, 14, P0);
    c.fill_rect(wx - 9, wy + 4, 18, 4, P0);
    // Thales head & beard waving
    let bob = ((t * 3.0).sin() * 1.2) as i32;
    c.fill_rect(wx - 4, wy - 7 + bob, 8, 8, P3);
    c.stroke_rect(wx - 4, wy - 7 + bob, 8, 8, P0);
    c.fill_rect(wx - 3, wy - 1 + bob, 6, 4, P3); // beard
    c.set_px(wx - 2, wy - 4 + bob, P0);
    c.set_px(wx + 2, wy - 4 + bob, P0);

    // Poseidon Shrine (right side, Mythos trap!)
    c.fill_rect(134, 30, 18, 22, P2);
    c.stroke_rect(134, 30, 18, 22, P0);
    c.fill_rect(132, 27, 22, 4, P0);
    // Trident glyph
    c.draw_line(143, 35, 143, 47, P0);
    c.draw_line(139, 39, 147, 39, P0);
    c.draw_line(139, 35, 139, 39, P0);
    c.draw_line(147, 35, 147, 39, P0);

    // Highlight glow if all 3 clues discovered
    if state.discovered.len() >= 3 && !state.chest_ready {
        let pulse = if ((t * 4.0) as i32) % 2 == 0 { P3 } else { P0 };
        c.stroke_rect(wx - 14, wy - 10, 28, 28, pulse);
    }
}

// ── Scene 1: Ephesus River & Elea Gate (Era 1 — 8-Bit NES/EGA 16-Color!) ──
fn draw_scene1_ephesus_elea_color(c: &mut Canvas2D, _state: &GameState, t: f32) {
    let w = c.width as i32;
    let h = c.height as i32;

    // Vivid 8-bit sky & horizon
    c.fill_gradient_v(0, 62, [32, 68, 168], [96, 178, 232], true);

    // Left sun-fire sky tint (Heraclitus) vs Right calm azure (Parmenides)
    c.radial_glow(36, 46, 36, [255, 128, 40], 0.35);
    c.radial_glow(196, 42, 34, [210, 240, 255], 0.30);

    // Ground banks
    c.fill_rect(0, 62, 86, h - 62, [118, 84, 52, 255]); // Ephesus earth
    c.fill_rect(154, 62, w - 154, h - 62, [210, 214, 224, 255]); // Elea marble

    // Animated Ephesus River in the middle!
    c.fill_rect(82, 62, 76, h - 62, [24, 112, 198, 255]);
    for y in (65..h).step_by(5) {
        let flow = ((t * 24.0) as i32 + y * 2) % 20;
        let rx = 86 + ((y * 7) % 52);
        c.fill_rect(rx, y + (flow / 5), 14, 2, [120, 228, 255, 255]);
        c.fill_rect(88 + ((y * 13) % 50), y, 8, 1, [240, 250, 255, 255]);
    }

    // Heraclitus's Fire Brazier (left)
    c.fill_rect(32, 54, 22, 16, [74, 48, 36, 255]);
    c.stroke_rect(32, 54, 22, 16, [24, 16, 12, 255]);
    let flicker = ((t * 10.0).sin() * 3.0) as i32;
    c.fill_circle(43, 49 + flicker / 2, 9, [244, 92, 28, 255]);
    c.fill_circle(43, 47 - flicker / 2, 5, [255, 220, 64, 255]);
    // Heraclitus figure
    draw_pixel_philosopher(c, 58, 74, [200, 56, 48, 255], [235, 195, 155, 255], 1);

    // Parmenides's Elea Marble Arch & Levitating Perfect Sphere (right)
    c.fill_rect(168, 30, 12, 66, [238, 240, 248, 255]);
    c.fill_rect(210, 30, 12, 66, [238, 240, 248, 255]);
    c.fill_rect(162, 24, 66, 10, [224, 228, 240, 255]);
    c.stroke_rect(162, 24, 66, 10, [52, 64, 96, 255]);
    // Perfect Unchanging Sphere (stays motionless on purpose!)
    c.fill_circle(195, 58, 16, [248, 250, 255, 255]);
    c.fill_circle(190, 53, 5, [196, 220, 255, 255]);
    c.stroke_rect(178, 41, 34, 34, [96, 132, 200, 100]);
    draw_pixel_philosopher(c, 182, 96, [64, 92, 188, 255], [235, 195, 155, 255], 1);

    // Ferryman & Wooden Skiff in river center
    let bob = ((t * 3.2).sin() * 2.5) as i32;
    c.fill_rect(98, 86 + bob, 44, 10, [140, 82, 40, 255]);
    c.fill_rect(102, 96 + bob, 36, 4, [92, 52, 24, 255]);
    draw_pixel_philosopher(c, 118, 78 + bob, [68, 156, 98, 255], [235, 195, 155, 255], 1);
    c.draw_line(124, 80 + bob, 146, 102 + bob, [212, 168, 92, 255]); // oar
}

// ── Scene 2: Athenian Agora (Era 2 — 16-Bit LucasArts / Sam & Max VGA!) ──
fn draw_scene2_athens_agora_16bit(c: &mut Canvas2D, _state: &GameState, t: f32) {
    let w = c.width as i32;
    let h = c.height as i32;

    // Warm Mediterranean sky gradient
    c.fill_gradient_v(0, 96, [44, 116, 208], [184, 222, 248], true);

    // Distant Acropolis hill & Parthenon silhouette
    for x in 0..w {
        let y = 78 + (((x as f32 * 0.018).sin() * 12.0) as i32);
        c.fill_rect(x, y, 1, 98 - y, [132, 156, 178, 255]);
    }
    // Parthenon
    c.fill_rect(128, 48, 66, 6, [242, 232, 208, 255]);
    for col in (132..192).step_by(10) {
        c.fill_rect(col, 54, 4, 22, [248, 240, 222, 255]);
    }

    // Perspective travertine Agora plaza
    c.fill_gradient_v(96, h, [224, 198, 152], [182, 148, 104], true);
    for i in -6..=6 {
        c.draw_line(w / 2 + i * 24, 96, w / 2 + i * 70, h - 1, [164, 130, 88, 140]);
    }
    for y in [112, 132, 158, 186] {
        c.draw_line(0, y, w - 1, y, [164, 130, 88, 120]);
    }

    // Delphi Oracle Pillar (left)
    c.fill_rect(34, 46, 34, 102, [244, 236, 218, 255]);
    c.fill_rect(28, 40, 46, 8, [226, 214, 190, 255]);
    c.fill_rect(28, 148, 46, 10, [212, 198, 174, 255]);
    c.stroke_rect(34, 46, 34, 102, [118, 102, 82, 255]);
    // Carved golden motto stripes
    c.fill_rect(40, 72, 22, 3, [196, 142, 48, 255]);
    c.fill_rect(42, 80, 18, 3, [196, 142, 48, 255]);
    c.fill_rect(40, 88, 22, 3, [196, 142, 48, 255]);

    // Socrates in center-left (white himation, gesturing hand!)
    let gest = ((t * 3.5).sin() * 2.0) as i32;
    draw_pixel_philosopher(c, 134, 114, [238, 234, 224, 255], [238, 196, 158, 255], 2);
    c.fill_rect(146, 116 + gest, 8, 3, [238, 196, 158, 255]); // gesturing hand

    // Sophist Gorgias's Flashy Striped Tent Booth (right)
    c.fill_rect(200, 56, 98, 92, [104, 46, 56, 255]);
    // Red-and-gold awning stripes
    for s in 0..7 {
        let col = if s % 2 == 0 {
            [218, 52, 48, 255]
        } else {
            [246, 204, 76, 255]
        };
        c.fill_rect(196 + s * 15, 48, 15, 14, col);
    }
    // Tonic counter & glowing neon-like tonic bottles!
    c.fill_rect(204, 136, 90, 22, [146, 96, 52, 255]);
    c.stroke_rect(204, 136, 90, 22, [64, 38, 20, 255]);
    for b in 0..4 {
        let bx = 216 + b * 20;
        let glow = ((t * 5.0 + b as f32).sin() * 25.0) as i32;
        c.fill_rect(bx, 126, 8, 10, [84, (200 + glow).clamp(150, 255) as u8, 232, 255]);
        c.fill_rect(bx + 2, 123, 4, 3, [248, 228, 136, 255]);
    }
    draw_pixel_philosopher(c, 242, 106, [172, 42, 156, 255], [242, 204, 166, 255], 2);
}

// ── Scene 3: Plato's Cave (Era 2 — 16-Bit Dynamic Torchlight & Shadows!) ──
fn draw_scene3_plato_cave_16bit(c: &mut Canvas2D, state: &GameState, t: f32) {
    let w = c.width as i32;
    let h = c.height as i32;

    // Deep cavern background
    c.fill_gradient_v(0, h, [18, 14, 22], [38, 28, 36], true);

    // Left shadow wall (lit dynamically by campfire flicker!)
    let flick = (t * 8.0).sin() * 0.12 + (t * 13.7).cos() * 0.08;
    c.fill_rect(8, 28, 86, 128, [68, 50, 42, 255]);
    c.radial_glow(52, 92, 68, [238, 132, 44], (0.42 + flick).clamp(0.2, 0.7));

    // Animated Shadow Puppets dancing on the left cave wall!
    let sway = ((t * 2.2).sin() * 6.0) as i32;
    // Shadow horse silhouette
    c.fill_rect(26 + sway, 76, 26, 14, [16, 10, 18, 230]);
    c.fill_rect(44 + sway, 64, 10, 14, [16, 10, 18, 230]);
    c.fill_rect(28 + sway, 90, 4, 16, [16, 10, 18, 230]);
    c.fill_rect(46 + sway, 90, 4, 16, [16, 10, 18, 230]);
    // Shadow amphora
    c.fill_circle(68 - sway / 2, 104, 10, [16, 10, 18, 220]);
    c.fill_rect(64 - sway / 2, 88, 8, 8, [16, 10, 18, 220]);

    // Stone floor & raised walkway
    c.fill_rect(0, 152, w, h - 152, [46, 36, 40, 255]);
    c.fill_rect(144, 118, 92, 34, [62, 48, 48, 255]);

    // Chained Prisoner (turns around once clue discovered!)
    let turned = state.discovered.iter().any(|d| d == "cave-turn-prisoner");
    let px = 104;
    let py = 132;
    c.fill_rect(px - 10, py + 12, 20, 10, [86, 74, 70, 255]); // stone seat
    draw_pixel_philosopher(c, px, py, [142, 132, 118, 255], [224, 184, 146, 255], 2);
    if !turned {
        // Chains facing wall
        c.draw_line(px - 12, py + 14, px - 2, py + 14, [130, 138, 150, 255]);
    }

    // Dynamic Crackling Campfire behind the wall!
    let fx = 182;
    let fy = 114;
    c.radial_glow(fx, fy - 6, 62, [255, 148, 48], (0.55 + flick).clamp(0.3, 0.8));
    c.fill_circle(fx, fy - 2, 12 + (flick * 12.0) as i32, [242, 96, 24, 255]);
    c.fill_circle(fx, fy - 6, 7, [255, 226, 92, 255]);
    // Puppeteer holding wooden horse cutout
    c.fill_rect(fx - 26, fy - 24, 12, 10, [168, 112, 62, 255]);
    c.draw_line(fx - 20, fy - 14, fx - 20, fy + 4, [118, 76, 38, 255]);

    // Plato standing beside the path
    draw_pixel_philosopher(c, 220, 124, [168, 66, 96, 255], [238, 198, 158, 255], 2);

    // UPPER-RIGHT CAVE EXIT: Blazing Sun of the Form of the Good!
    c.fill_circle(282, 42, 30, [255, 248, 214, 255]);
    c.radial_glow(282, 42, 68, [255, 236, 148], 0.65);
    // Volumetric sunbeam shaft pouring diagonally into the cave!
    for step in 0..86 {
        let sx = 274 - step;
        let sy = 54 + step;
        c.fill_rect(sx - 18, sy, 36, 2, [255, 244, 186, 26]);
    }
}

// ── Scene 4: Aristotle's Lyceum (Era 2 — 16-Bit Part 1 Finale!) ──
fn draw_scene4_aristotle_lyceum_16bit(c: &mut Canvas2D, state: &GameState, t: f32) {
    let _w = c.width as i32;
    let h = c.height as i32;

    // Golden-hour Aegean sky
    c.fill_gradient_v(0, 104, [66, 126, 204], [244, 206, 156], true);

    // Olive grove cypress & hills
    for tx in [26, 92, 168, 256, 298] {
        c.fill_circle(tx, 86, 16, [72, 126, 78, 255]);
        c.fill_rect(tx - 3, 92, 6, 16, [104, 72, 44, 255]);
    }

    // Colonnade & marble floor
    c.fill_gradient_v(104, h, [232, 216, 186], [192, 170, 134], true);
    for cx in [18, 294] {
        c.fill_rect(cx, 24, 18, 134, [246, 240, 226, 255]);
        c.stroke_rect(cx, 24, 18, 134, [142, 128, 108, 255]);
    }

    // Unfinished Marble Statue on left plinth (K6: Four Causes / Telos)
    let telos_done = state.discovered.iter().any(|d| d == "aristotle-telos");
    c.fill_rect(54, 124, 40, 34, [212, 204, 190, 255]);
    c.stroke_rect(54, 124, 40, 34, [118, 108, 94, 255]);
    c.fill_rect(64, 72, 20, 52, [242, 240, 236, 255]);
    c.fill_circle(74, 62, 10, [246, 244, 240, 255]);
    if telos_done {
        c.radial_glow(74, 88, 34, [255, 224, 96], 0.45);
    }

    // Giant Animated Golden Mean Balance Scale (center, K5)
    let mean_done = state.discovered.iter().any(|d| d == "aristotle-mean");
    let sx = 166;
    let sy = 126;
    c.fill_rect(sx - 18, sy + 20, 36, 8, [196, 152, 48, 255]);
    c.fill_rect(sx - 3, sy - 42, 6, 64, [224, 180, 62, 255]);
    let tilt = if mean_done {
        0.0
    } else {
        (t * 2.2).sin() * 11.0
    };
    let lx = sx - 36;
    let ly = sy - 38 - tilt as i32;
    let rx = sx + 36;
    let ry = sy - 38 + tilt as i32;
    c.draw_line(lx, ly, rx, ry, [248, 212, 86, 255]);
    c.draw_line(lx, ly + 1, rx, ry + 1, [248, 212, 86, 255]);
    // Left pan (Cowardice) & Right pan (Recklessness)
    c.draw_line(lx, ly, lx, ly + 18, [220, 184, 74, 255]);
    c.fill_rect(lx - 12, ly + 18, 24, 5, [218, 172, 56, 255]);
    c.draw_line(rx, ry, rx, ry + 18, [220, 184, 74, 255]);
    c.fill_rect(rx - 12, ry + 18, 24, 5, [218, 172, 56, 255]);
    if mean_done {
        c.radial_glow(sx, sy - 36, 26, [120, 255, 176], 0.42);
    }

    // Aristotle strolling on right
    draw_pixel_philosopher(c, 248, 118, [196, 142, 56, 255], [238, 198, 158, 255], 2);
}

// ── Scene 5: Ockham & Descartes Study (Era 3 — SVGA Painterly 2.5D!) ──
fn draw_scene5_ockham_descartes_svga(c: &mut Canvas2D, state: &GameState, t: f32) {
    let w = c.width as i32;
    let h = c.height as i32;

    // Warm Rembrandt chiaroscuro study walls
    c.fill_gradient_v(0, 186, [34, 24, 28], [68, 44, 34], false);
    c.fill_gradient_v(186, h, [82, 54, 34], [44, 28, 18], false);

    // Perspective floorboards
    for i in -8..=8 {
        c.draw_line(w / 2 + i * 32, 186, w / 2 + i * 96, h - 1, [32, 18, 12, 110]);
    }

    // Arched Gothic/Enlightenment window in center-left
    c.fill_rect(196, 36, 86, 114, [24, 36, 68, 255]);
    c.fill_circle(239, 54, 24, [246, 242, 212, 200]); // moon
    c.stroke_rect(196, 36, 86, 114, [118, 86, 56, 255]);
    c.draw_line(239, 36, 239, 150, [94, 68, 44, 255]);
    c.draw_line(196, 92, 282, 92, [94, 68, 44, 255]);

    // Left: Ockham's Falling Apple Contraption + Orbiting Angel-Gear Clutter (vanishes when shaved!)
    let shaved = state.discovered.iter().any(|d| d == "ockham-shaved");
    c.fill_rect(64, 154, 84, 52, [98, 66, 42, 255]); // wooden desk
    c.fill_circle(106, 134, 10, [212, 46, 42, 255]); // crisp red apple
    c.fill_rect(105, 120, 3, 6, [84, 152, 58, 255]);
    if !shaved {
        // 12 absurd orbiting mini-angels & gears!
        for i in 0..12 {
            let ang = t * 1.8 + (i as f32) * 0.52;
            let ax = 106 + (ang.cos() * 34.0) as i32;
            let ay = 114 + (ang.sin() * 24.0) as i32;
            c.fill_circle(ax, ay, 5, [244, 224, 168, 210]);
            c.fill_rect(ax - 9, ay - 2, 18, 3, [255, 250, 236, 180]); // tiny wings
        }
    } else {
        // Clean simple gravity arrow!
        c.draw_line(106, 100, 106, 146, [120, 238, 192, 255]);
        c.radial_glow(106, 134, 30, [120, 238, 192], 0.35);
    }

    // Center: Melting Wax Candle & Ornate Oval Evil-Demon Mirror
    let cx = 240;
    let cy = 178;
    let flick = (t * 9.0).sin() * 0.1;
    c.radial_glow(cx, cy - 22, 86, [255, 168, 68], (0.50 + flick).clamp(0.25, 0.7));
    c.fill_rect(cx - 8, cy - 12, 16, 28, [242, 232, 206, 255]); // wax candle
    c.fill_circle(cx, cy - 20, 6, [255, 218, 84, 255]);
    // Ornate mirror above
    c.fill_circle(240, 88, 28, [56, 38, 86, 255]);
    c.radial_glow(240, 88, 34, [168, 86, 242], 0.38);

    // Right: Descartes at study desk
    draw_pixel_philosopher(c, 358, 164, [42, 46, 62, 255], [244, 210, 178, 255], 3);
    // White lace collar
    c.fill_rect(350, 168, 16, 6, [248, 248, 252, 255]);

    // Methodic Doubt Lens visual distortion & COGITO aura!
    if state.lens_active {
        for y in (0..h).step_by(6) {
            let alpha = (28.0 + ((t * 4.0 + y as f32 * 0.08).sin() * 14.0)) as u8;
            c.fill_rect(0, y, w, 2, [142, 98, 248, alpha]);
        }
        c.radial_glow(358, 152, 64, [255, 232, 128], 0.45);
    }
}

// ── Scene 6: Kant's Königsberg Clocktower (Era 3 — SVGA Painterly 2.5D!) ──
fn draw_scene6_kant_clocktower_svga(c: &mut Canvas2D, state: &GameState, t: f32) {
    let w = c.width as i32;
    let h = c.height as i32;

    // Prussian-blue twilight sky
    c.fill_gradient_v(0, 176, [18, 32, 66], [62, 92, 146], false);
    // Stars
    for (sx, sy) in [(44, 28), (112, 44), (186, 22), (272, 38), (412, 28), (446, 64)] {
        c.fill_rect(sx, sy, 3, 3, [255, 248, 214, 220]);
    }

    // Cobblestone Königsberg square
    c.fill_gradient_v(176, h, [82, 86, 102], [44, 48, 60], false);
    for y in (186..h).step_by(14) {
        c.draw_line(0, y, w - 1, y, [32, 36, 48, 120]);
    }

    // Left: Optician's A Priori Spectacles Display Stand
    c.fill_rect(76, 134, 78, 62, [104, 72, 48, 255]);
    c.stroke_rect(76, 134, 78, 62, [218, 184, 96, 255]);
    // Giant glowing spectacles emblem!
    c.fill_circle(100, 158, 13, [120, 216, 255, 210]);
    c.fill_circle(130, 158, 13, [255, 198, 112, 210]);
    c.draw_line(113, 158, 117, 158, [242, 212, 112, 255]);
    c.radial_glow(115, 158, 38, [168, 228, 255], 0.35);

    // Center: Lying Promise Merchant
    draw_pixel_philosopher(c, 248, 168, [146, 56, 48, 255], [242, 206, 172, 255], 3);
    c.fill_circle(248, 228, 12, [238, 194, 62, 255]); // coin sack

    // Right: Monumental Illuminated Königsberg Clocktower (3:30 PM!)
    c.fill_rect(318, 26, 78, 170, [142, 132, 122, 255]);
    c.stroke_rect(318, 26, 78, 170, [52, 46, 44, 255]);
    // Spire roof
    for row in 0..26 {
        c.fill_rect(357 - row * 2, row, row * 4, 2, [46, 62, 82, 255]);
    }
    // Glowing Clock Face (3:30!)
    c.radial_glow(357, 78, 44, [255, 224, 128], 0.50);
    c.fill_circle(357, 78, 24, [252, 246, 224, 255]);
    c.draw_line(357, 78, 372, 78, [28, 28, 36, 255]); // hour hand -> 3
    let min_x = 357 + ((t * 0.4).sin() * 2.0) as i32;
    c.draw_line(357, 78, min_x, 96, [28, 28, 36, 255]); // minute hand -> 6 (3:30!)

    // Immanuel Kant strolling with walking cane
    draw_pixel_philosopher(c, 360, 174, [52, 68, 96, 255], [246, 214, 184, 255], 3);
    c.fill_rect(352, 144, 16, 8, [242, 242, 246, 255]); // powdered wig

    // Kant's A Priori Space-Time Prism Grid when Spectacles are active!
    if state.lens_active {
        for x in (0..w).step_by(32) {
            c.draw_line(x, 0, x, h - 1, [120, 220, 255, 42]);
        }
        for y in (0..h).step_by(32) {
            c.draw_line(0, y, w - 1, y, [255, 212, 118, 42]);
        }
    }
}

/// Draw our Sam & Max inspired Detective Duo: 견유 (trenchcoat dog) & 아포 (chaotic white rabbit)!
fn draw_detective_duo(c: &mut Canvas2D, state: &GameState, t: f32) {
    let w = c.width as f32;
    let h = c.height as f32;
    let scale = match state.era {
        Era::Bit2Mono => 2,
        Era::Bit8Bw => 1,
        Era::Bit8Color => 1,
        Era::Bit16Scumm => 2,
        Era::SvgaPainterly => 3,
        Era::WebGl3D => 2,
    };

    let gx = (state.duo_x * w) as i32;
    let gy = (state.duo_y * h) as i32;
    let bob = ((t * 4.2).sin() * scale as f32) as i32;
    let ear_hop = ((t * 6.0).cos() * (scale as f32 * 1.4)) as i32;

    let (coat, fur, hat, rabbit, outline, tie) = if state.era == Era::Bit8Bw {
        (
            [62, 82, 70, 255],
            [142, 168, 148, 255],
            [18, 26, 22, 255],
            [216, 232, 212, 255],
            [18, 26, 22, 255],
            [216, 232, 212, 255],
        )
    } else {
        (
            [98, 114, 142, 255], // Classic detective slate-blue suit/coat
            [188, 142, 92, 255], // Hound dog fur
            [52, 62, 84, 255],   // Fedora hat
            [248, 246, 242, 255], // Crisp white Apo rabbit
            [22, 22, 30, 255],
            [216, 56, 56, 255],  // Red detective necktie
        )
    };

    // 1. 견유 (Tall Hound Detective in Suit & Fedora)
    c.fill_rect(gx - 5 * scale, gy - 12 * scale + bob, 10 * scale, 13 * scale, coat);
    c.stroke_rect(gx - 5 * scale, gy - 12 * scale + bob, 10 * scale, 13 * scale, outline);
    c.fill_rect(gx - 1 * scale, gy - 10 * scale + bob, 2 * scale, 7 * scale, tie); // necktie
    // Head + snout + floppy ear
    c.fill_rect(gx - 4 * scale, gy - 20 * scale + bob, 9 * scale, 8 * scale, fur);
    c.fill_rect(gx + 3 * scale, gy - 17 * scale + bob, 4 * scale, 4 * scale, fur); // snout
    c.fill_rect(gx - 5 * scale, gy - 18 * scale + bob, 2 * scale, 6 * scale, outline); // floppy dog ear
    // Fedora
    c.fill_rect(gx - 6 * scale, gy - 22 * scale + bob, 13 * scale, 2 * scale, hat);
    c.fill_rect(gx - 4 * scale, gy - 26 * scale + bob, 8 * scale, 4 * scale, hat);
    // Eye
    c.fill_rect(gx + 2 * scale, gy - 18 * scale + bob, scale, scale, outline);

    // 2. 아포 (Hyperactive White Rabbit Partner with Tall Ears!)
    let ax = gx + 14 * scale;
    let ay = gy + 2 * scale;
    // Tall bouncing rabbit ears!
    c.fill_rect(ax - 3 * scale, ay - 22 * scale + ear_hop, 2 * scale, 9 * scale, rabbit);
    c.fill_rect(ax + 1 * scale, ay - 23 * scale - ear_hop / 2, 2 * scale, 10 * scale, rabbit);
    c.stroke_rect(ax - 3 * scale, ay - 22 * scale + ear_hop, 2 * scale, 9 * scale, outline);
    c.stroke_rect(ax + 1 * scale, ay - 23 * scale - ear_hop / 2, 2 * scale, 10 * scale, outline);
    // Round head & energetic body
    c.fill_rect(ax - 4 * scale, ay - 13 * scale, 8 * scale, 7 * scale, rabbit);
    c.stroke_rect(ax - 4 * scale, ay - 13 * scale, 8 * scale, 7 * scale, outline);
    c.fill_rect(ax - 3 * scale, ay - 6 * scale, 6 * scale, 7 * scale, rabbit);
    c.stroke_rect(ax - 3 * scale, ay - 6 * scale, 6 * scale, 7 * scale, outline);
    // Mischievous wide grin & eyes
    c.fill_rect(ax - 2 * scale, ay - 11 * scale, scale, scale, outline);
    c.fill_rect(ax + 1 * scale, ay - 11 * scale, scale, scale, outline);
    c.fill_rect(ax - 2 * scale, ay - 8 * scale, 4 * scale, scale, outline);
}

fn draw_pixel_philosopher(
    c: &mut Canvas2D,
    x: i32,
    y: i32,
    robe: [u8; 4],
    skin: [u8; 4],
    scale: i32,
) {
    let ink = [24, 22, 30, 255];
    c.fill_rect(x - 5 * scale, y - 4 * scale, 10 * scale, 16 * scale, robe);
    c.stroke_rect(x - 5 * scale, y - 4 * scale, 10 * scale, 16 * scale, ink);
    c.fill_rect(x - 4 * scale, y - 12 * scale, 8 * scale, 8 * scale, skin);
    c.stroke_rect(x - 4 * scale, y - 12 * scale, 8 * scale, 8 * scale, ink);
    // Classical beard
    c.fill_rect(x - 3 * scale, y - 6 * scale, 6 * scale, 4 * scale, [232, 232, 236, 255]);
    c.fill_rect(x - 2 * scale, y - 9 * scale, scale, scale, ink);
    c.fill_rect(x + 1 * scale, y - 9 * scale, scale, scale, ink);
}

fn draw_evolution_chest(c: &mut Canvas2D, cx: i32, cy: i32, era: Era, t: f32) {
    let s = match era {
        Era::Bit2Mono => 2,
        Era::Bit8Bw => 1,
        Era::Bit8Color => 1,
        Era::Bit16Scumm => 2,
        _ => 3,
    };
    let bounce = ((t * 5.0).sin().abs() * (s as f32 * 2.5)) as i32;
    let (body, trim, glow) = if era == Era::Bit8Bw {
        ([62, 82, 70, 255], [216, 232, 212, 255], [216, 232, 212])
    } else {
        ([174, 102, 36, 255], [255, 218, 72, 255], [255, 228, 104])
    };
    c.radial_glow(cx, cy - bounce, 18 * s, glow, 0.55);
    c.fill_rect(cx - 9 * s, cy - 6 * s - bounce, 18 * s, 12 * s, body);
    c.stroke_rect(cx - 9 * s, cy - 6 * s - bounce, 18 * s, 12 * s, trim);
    c.fill_rect(cx - 9 * s, cy - 1 * s - bounce, 18 * s, 2 * s, trim);
    c.fill_rect(cx - 2 * s, cy - 2 * s - bounce, 4 * s, 4 * s, trim);
}

fn draw_hotspot_markers(
    c: &mut Canvas2D,
    state: &GameState,
    legal: &[LegalAction],
    t: f32,
    hovered: Option<&str>,
) {
    let w = c.width as f32;
    let h = c.height as f32;
    let pulse = ((t * 4.5).sin() * 0.5 + 0.5) as f32;

    for a in legal {
        if a.kind == ActionKind::Idle {
            continue;
        }
        let is_hovered = hovered == Some(a.id.as_str());
        let x0 = ((a.x - a.w * 0.5) * w) as i32;
        let y0 = ((a.y - a.h * 0.5) * h) as i32;
        let bw = (a.w * w) as i32;
        let bh = (a.h * h) as i32;

        let color = if state.era == Era::Bit8Bw {
            if is_hovered {
                [216, 232, 212, 240]
            } else {
                [216, 232, 212, (80.0 + pulse * 90.0) as u8]
            }
        } else {
            match a.kind {
                ActionKind::Chest => [255, 224, 72, 240],
                ActionKind::Solve => [116, 246, 178, if is_hovered { 245 } else { 150 }],
                ActionKind::Fallacy => [255, 118, 108, if is_hovered { 230 } else { 90 }],
                _ => [255, 240, 176, if is_hovered { 235 } else { (80.0 + pulse * 80.0) as u8 }],
            }
        };

        // Crisp LucasArts corner brackets around interactive objects!
        let len = (bw.min(bh) / 4).clamp(3, 12);
        // Top-left
        c.draw_line(x0, y0, x0 + len, y0, color);
        c.draw_line(x0, y0, x0, y0 + len, color);
        // Top-right
        c.draw_line(x0 + bw - len, y0, x0 + bw, y0, color);
        c.draw_line(x0 + bw, y0, x0 + bw, y0 + len, color);
        // Bottom-left
        c.draw_line(x0, y0 + bh, x0 + len, y0 + bh, color);
        c.draw_line(x0, y0 + bh - len, x0, y0 + bh, color);
        // Bottom-right
        c.draw_line(x0 + bw - len, y0 + bh, x0 + bw, y0 + bh, color);
        c.draw_line(x0 + bw, y0 + bh - len, x0 + bw, y0 + bh, color);

        if is_hovered {
            c.stroke_rect(x0, y0, bw, bh, [color[0], color[1], color[2], 140]);
        }
    }
}
