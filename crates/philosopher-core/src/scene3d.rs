use serde::Serialize;

use crate::model::GameState;

/// Pure-Rust 3D Math, Procedural Geometry, Raycasting & Screen Projection
/// for Era 4 (Real-Time WebGL2 3D Modern Philosophy Teaser Demo).

#[derive(Debug, Clone, Copy)]
pub struct Vec3(pub f32, pub f32, pub f32);

impl Vec3 {
    pub fn add(self, o: Vec3) -> Vec3 {
        Vec3(self.0 + o.0, self.1 + o.1, self.2 + o.2)
    }
    pub fn sub(self, o: Vec3) -> Vec3 {
        Vec3(self.0 - o.0, self.1 - o.1, self.2 - o.2)
    }
    pub fn scale(self, s: f32) -> Vec3 {
        Vec3(self.0 * s, self.1 * s, self.2 * s)
    }
    pub fn dot(self, o: Vec3) -> f32 {
        self.0 * o.0 + self.1 * o.1 + self.2 * o.2
    }
    pub fn cross(self, o: Vec3) -> Vec3 {
        Vec3(
            self.1 * o.2 - self.2 * o.1,
            self.2 * o.0 - self.0 * o.2,
            self.0 * o.1 - self.1 * o.0,
        )
    }
    pub fn norm(self) -> Vec3 {
        let len = self.dot(self).sqrt().max(1e-6);
        self.scale(1.0 / len)
    }
}

/// Column-major 4x4 matrix matching OpenGL / WebGL2 convention.
pub fn mat4_mul(a: &[f32; 16], b: &[f32; 16]) -> [f32; 16] {
    let mut out = [0.0f32; 16];
    for col in 0..4 {
        for row in 0..4 {
            out[col * 4 + row] = a[row] * b[col * 4]
                + a[4 + row] * b[col * 4 + 1]
                + a[8 + row] * b[col * 4 + 2]
                + a[12 + row] * b[col * 4 + 3];
        }
    }
    out
}

pub fn mat4_perspective(fov_y_rad: f32, aspect: f32, near: f32, far: f32) -> [f32; 16] {
    let f = 1.0 / (fov_y_rad * 0.5).tan();
    let nf = 1.0 / (near - far);
    [
        f / aspect.max(0.1),
        0.0,
        0.0,
        0.0,
        0.0,
        f,
        0.0,
        0.0,
        0.0,
        0.0,
        (far + near) * nf,
        -1.0,
        0.0,
        0.0,
        (2.0 * far * near) * nf,
        0.0,
    ]
}

pub fn mat4_look_at(eye: Vec3, center: Vec3, up: Vec3) -> [f32; 16] {
    let f = center.sub(eye).norm();
    let s = f.cross(up).norm();
    let u = s.cross(f);
    [
        s.0,
        u.0,
        -f.0,
        0.0,
        s.1,
        u.1,
        -f.1,
        0.0,
        s.2,
        u.2,
        -f.2,
        0.0,
        -s.dot(eye),
        -u.dot(eye),
        f.dot(eye),
        1.0,
    ]
}

pub fn camera_eye(yaw: f32, pitch: f32, dist: f32) -> Vec3 {
    let p = pitch.clamp(0.15, 1.15);
    let d = dist.clamp(4.5, 14.0);
    Vec3(
        d * p.cos() * yaw.sin(),
        1.2 + d * p.sin(),
        d * p.cos() * yaw.cos(),
    )
}

#[derive(Debug, Clone, Serialize)]
pub struct Monument3DTarget {
    pub action_id: String,
    pub label_ko: String,
    pub label_en: String,
    pub world_x: f32,
    pub world_y: f32,
    pub world_z: f32,
    pub radius: f32,
    pub screen_x: f32,
    pub screen_y: f32,
    pub visible: bool,
    pub explored: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct Scene3DFrame {
    /// Interleaved [x, y, z, nx, ny, nz, r, g, b] floats for WebGL2 TRIANGLES
    pub vertices: Vec<f32>,
    pub mvp: [f32; 16],
    pub eye: [f32; 3],
    pub targets: Vec<Monument3DTarget>,
}

fn push_tri(buf: &mut Vec<f32>, a: Vec3, b: Vec3, c: Vec3, rgb: [f32; 3]) {
    let n = b.sub(a).cross(c.sub(a)).norm();
    for p in [a, b, c] {
        buf.extend_from_slice(&[p.0, p.1, p.2, n.0, n.1, n.2, rgb[0], rgb[1], rgb[2]]);
    }
}

fn push_box(buf: &mut Vec<f32>, center: Vec3, half: Vec3, rgb: [f32; 3]) {
    let (cx, cy, cz) = (center.0, center.1, center.2);
    let (hx, hy, hz) = (half.0, half.1, half.2);
    let p = [
        Vec3(cx - hx, cy - hy, cz + hz),
        Vec3(cx + hx, cy - hy, cz + hz),
        Vec3(cx + hx, cy + hy, cz + hz),
        Vec3(cx - hx, cy + hy, cz + hz),
        Vec3(cx - hx, cy - hy, cz - hz),
        Vec3(cx + hx, cy - hy, cz - hz),
        Vec3(cx + hx, cy + hy, cz - hz),
        Vec3(cx - hx, cy + hy, cz - hz),
    ];
    let faces = [
        (0, 1, 2, 3), // front
        (5, 4, 7, 6), // back
        (4, 0, 3, 7), // left
        (1, 5, 6, 2), // right
        (3, 2, 6, 7), // top
        (4, 5, 1, 0), // bottom
    ];
    for (i0, i1, i2, i3) in faces {
        push_tri(buf, p[i0], p[i1], p[i2], rgb);
        push_tri(buf, p[i0], p[i2], p[i3], rgb);
    }
}

fn push_octahedron(buf: &mut Vec<f32>, center: Vec3, r: f32, rot_y: f32, rgb: [f32; 3]) {
    let top = Vec3(center.0, center.1 + r * 1.3, center.2);
    let bot = Vec3(center.0, center.1 - r * 1.3, center.2);
    let mut ring = [Vec3(0.0, 0.0, 0.0); 4];
    for i in 0..4 {
        let a = rot_y + (i as f32) * std::f32::consts::FRAC_PI_2;
        ring[i] = Vec3(center.0 + a.cos() * r, center.1, center.2 + a.sin() * r);
    }
    for i in 0..4 {
        let j = (i + 1) % 4;
        push_tri(buf, top, ring[j], ring[i], rgb);
        push_tri(buf, bot, ring[i], ring[j], [rgb[0] * 0.85, rgb[1] * 0.85, rgb[2] * 0.9]);
    }
}

fn push_cone(buf: &mut Vec<f32>, base_center: Vec3, apex: Vec3, radius: f32, segs: usize, rgb: [f32; 3]) {
    let step = std::f32::consts::TAU / (segs as f32);
    for i in 0..segs {
        let a0 = i as f32 * step;
        let a1 = (i + 1) as f32 * step;
        let p0 = Vec3(base_center.0 + a0.cos() * radius, base_center.1, base_center.2 + a0.sin() * radius);
        let p1 = Vec3(base_center.0 + a1.cos() * radius, base_center.1, base_center.2 + a1.sin() * radius);
        push_tri(buf, apex, p1, p0, rgb);
    }
}

pub fn project_point(mvp: &[f32; 16], p: Vec3) -> (f32, f32, bool) {
    let x = mvp[0] * p.0 + mvp[4] * p.1 + mvp[8] * p.2 + mvp[12];
    let y = mvp[1] * p.0 + mvp[5] * p.1 + mvp[9] * p.2 + mvp[13];
    let w = mvp[3] * p.0 + mvp[7] * p.1 + mvp[11] * p.2 + mvp[15];
    if w <= 0.1 {
        return (-1.0, -1.0, false);
    }
    let sx = (x / w) * 0.5 + 0.5;
    let sy = 0.5 - (y / w) * 0.5;
    (sx, sy, (0.0..=1.0).contains(&sx) && (0.0..=1.0).contains(&sy))
}

/// Build the complete live 3D scene for Modern Philosophy Teaser Demo (Era 4).
pub fn build_scene_3d(
    state: &GameState,
    time_sec: f32,
    yaw: f32,
    pitch: f32,
    dist: f32,
    aspect: f32,
    hovered_action: Option<&str>,
) -> Scene3DFrame {
    let mut verts: Vec<f32> = Vec::with_capacity(9 * 700);

    // 1. Checkered Existential Café Floor (8x8 luminous tiles)
    for gx in -4..4 {
        for gz in -4..4 {
            let light = ((gx + gz) & 1) == 0;
            let col = if light {
                [0.14, 0.17, 0.24]
            } else {
                [0.08, 0.09, 0.14]
            };
            let cx = gx as f32 * 1.2 + 0.6;
            let cz = gz as f32 * 1.2 + 0.6;
            push_box(&mut verts, Vec3(cx, -0.05, cz), Vec3(0.58, 0.05, 0.58), col);
        }
    }

    // 2. Monument 1 — NIETZSCHE: Eternal Recurrence Golden Hourglass & Hammer (-2.7, 0, -0.5)
    let n_done = state.modern_monuments.iter().any(|m| m == "nietzsche");
    let n_hov = hovered_action == Some("explore-3d-nietzsche");
    let n_col = if n_hov {
        [1.0, 0.88, 0.38]
    } else if n_done {
        [0.42, 0.94, 0.68]
    } else {
        [0.95, 0.72, 0.24]
    };
    push_box(&mut verts, Vec3(-2.7, 0.25, -0.5), Vec3(0.65, 0.25, 0.65), [0.22, 0.20, 0.28]);
    let flip = (time_sec * 1.3).sin() * 0.14;
    push_cone(&mut verts, Vec3(-2.7, 2.2 + flip, -0.5), Vec3(-2.7, 1.35 + flip, -0.5), 0.52, 8, n_col);
    push_cone(&mut verts, Vec3(-2.7, 0.55 + flip, -0.5), Vec3(-2.7, 1.35 + flip, -0.5), 0.52, 8, n_col);
    // Floating philosophical hammer
    push_box(&mut verts, Vec3(-1.95, 1.45 - flip, -0.2), Vec3(0.24, 0.12, 0.12), [0.88, 0.36, 0.26]);
    push_box(&mut verts, Vec3(-1.95, 1.05 - flip, -0.2), Vec3(0.05, 0.32, 0.05), [0.58, 0.38, 0.24]);

    // 3. Monument 2 — WITTGENSTEIN: Ascending 3D Ladder & Rotating Duck-Rabbit Cube (0.0, 0, -2.6)
    let w_done = state.modern_monuments.iter().any(|m| m == "wittgenstein");
    let w_hov = hovered_action == Some("explore-3d-wittgenstein");
    let w_col = if w_hov {
        [0.52, 0.92, 1.0]
    } else if w_done {
        [0.42, 0.94, 0.68]
    } else {
        [0.36, 0.76, 0.98]
    };
    push_box(&mut verts, Vec3(-0.34, 1.7, -2.6), Vec3(0.06, 1.7, 0.06), w_col);
    push_box(&mut verts, Vec3(0.34, 1.7, -2.6), Vec3(0.06, 1.7, 0.06), w_col);
    for rung in 0..7 {
        let ry = 0.35 + rung as f32 * 0.46;
        push_box(&mut verts, Vec3(0.0, ry, -2.6), Vec3(0.34, 0.045, 0.05), [0.92, 0.86, 0.72]);
    }
    // Floating ambiguous Duck-Rabbit rotating octahedron beside ladder
    push_octahedron(
        &mut verts,
        Vec3(0.0, 2.25 + (time_sec * 1.9).sin() * 0.16, -1.95),
        0.42,
        time_sec * 1.1,
        [0.98, 0.68, 0.42],
    );

    // 4. Monument 3 — SARTRE: Parisian Café Table, Empty Red Chair & Mirror (2.7, 0, -0.5)
    let s_done = state.modern_monuments.iter().any(|m| m == "sartre");
    let s_hov = hovered_action == Some("explore-3d-sartre");
    let chair_col = if s_hov {
        [1.0, 0.46, 0.48]
    } else if s_done {
        [0.42, 0.94, 0.68]
    } else {
        [0.86, 0.24, 0.30]
    };
    // Café table
    push_box(&mut verts, Vec3(2.4, 0.85, -0.5), Vec3(0.55, 0.05, 0.55), [0.84, 0.78, 0.68]);
    push_box(&mut verts, Vec3(2.4, 0.42, -0.5), Vec3(0.08, 0.42, 0.08), [0.28, 0.28, 0.34]);
    // Coffee cup
    push_box(&mut verts, Vec3(2.3, 0.98, -0.45), Vec3(0.10, 0.10, 0.10), [0.96, 0.95, 0.92]);
    // Empty Existential Chair
    push_box(&mut verts, Vec3(3.15, 0.52, -0.5), Vec3(0.30, 0.05, 0.30), chair_col);
    push_box(&mut verts, Vec3(3.40, 0.96, -0.5), Vec3(0.05, 0.44, 0.30), chair_col);
    push_box(&mut verts, Vec3(2.90, 0.26, -0.25), Vec3(0.04, 0.26, 0.04), [0.35, 0.28, 0.24]);
    push_box(&mut verts, Vec3(3.38, 0.26, -0.25), Vec3(0.04, 0.26, 0.04), [0.35, 0.28, 0.24]);
    push_box(&mut verts, Vec3(2.90, 0.26, -0.75), Vec3(0.04, 0.26, 0.04), [0.35, 0.28, 0.24]);
    push_box(&mut verts, Vec3(3.38, 0.26, -0.75), Vec3(0.04, 0.26, 0.04), [0.35, 0.28, 0.24]);
    // Existential Mirror behind
    push_box(&mut verts, Vec3(2.75, 1.45, -1.45), Vec3(0.56, 0.85, 0.06), [0.76, 0.64, 0.34]);
    push_box(&mut verts, Vec3(2.75, 1.45, -1.39), Vec3(0.46, 0.74, 0.03), [0.38, 0.56, 0.86]);

    // 5. Central Spark of Thought (Ignites when all 3 monuments are explored!)
    let spark_ready = state.modern_monuments.len() >= 3;
    let spark_col = if spark_ready {
        [1.0, 0.90, 0.36]
    } else {
        [0.58, 0.54, 0.88]
    };
    let spark_r = if spark_ready { 0.58 } else { 0.34 };
    push_octahedron(
        &mut verts,
        Vec3(0.0, 1.35 + (time_sec * 2.4).sin() * 0.14, 0.25),
        spark_r,
        -time_sec * 1.4,
        spark_col,
    );

    // 6. Low-Poly 3D Detective Duo (견유 + 아포) on the café floor!
    let bob = (time_sec * 3.8).sin() * 0.05;
    // 견유 (trenchcoat dog)
    push_box(&mut verts, Vec3(-0.45, 0.55 + bob, 2.2), Vec3(0.24, 0.45, 0.18), [0.38, 0.45, 0.58]);
    push_box(&mut verts, Vec3(-0.45, 1.15 + bob, 2.2), Vec3(0.20, 0.20, 0.22), [0.74, 0.56, 0.36]);
    push_box(&mut verts, Vec3(-0.45, 1.38 + bob, 2.2), Vec3(0.28, 0.05, 0.28), [0.22, 0.25, 0.35]);
    // 아포 (white bunny with tall ears!)
    push_box(&mut verts, Vec3(0.45, 0.36 + bob, 2.25), Vec3(0.18, 0.32, 0.16), [0.96, 0.95, 0.93]);
    push_box(&mut verts, Vec3(0.45, 0.82 + bob, 2.25), Vec3(0.17, 0.17, 0.17), [0.98, 0.97, 0.95]);
    push_box(&mut verts, Vec3(0.37, 1.24 + bob * 1.8, 2.25), Vec3(0.05, 0.26, 0.05), [0.98, 0.96, 0.95]);
    push_box(&mut verts, Vec3(0.53, 1.26 - bob, 2.25), Vec3(0.05, 0.28, 0.05), [0.98, 0.96, 0.95]);

    // Camera matrices
    let eye = camera_eye(yaw, pitch, dist);
    let view = mat4_look_at(eye, Vec3(0.0, 1.0, -0.4), Vec3(0.0, 1.0, 0.0));
    let proj = mat4_perspective(52.0_f32.to_radians(), aspect, 0.1, 80.0);
    let mvp = mat4_mul(&proj, &view);

    // Project interactive 3D targets to 2D screen coordinates
    let raw_targets = [
        (
            "explore-3d-nietzsche",
            "니체: 영원회귀 모래시계",
            "Nietzsche: Eternal Recurrence",
            Vec3(-2.7, 1.35, -0.5),
            0.95,
            n_done,
        ),
        (
            "explore-3d-wittgenstein",
            "비트겐슈타인: 사다리 & 오리-토끼",
            "Wittgenstein: Ladder & Duck-Rabbit",
            Vec3(0.0, 1.8, -2.4),
            1.10,
            w_done,
        ),
        (
            "explore-3d-sartre",
            "사르트르: 빈 카페 의자 & 거울",
            "Sartre: Café Chair & Mirror",
            Vec3(2.8, 1.05, -0.6),
            1.05,
            s_done,
        ),
        (
            "affirm-existential-choice",
            "실존 선언: 선택이 본질을 만든다!",
            "Existential Choice: Spark of Thought",
            Vec3(0.0, 1.35, 0.25),
            0.80,
            false,
        ),
    ];

    let mut targets = Vec::with_capacity(raw_targets.len());
    for (id, ko, en, pos, radius, explored) in raw_targets {
        if id == "affirm-existential-choice" && !spark_ready {
            continue;
        }
        let (sx, sy, vis) = project_point(&mvp, pos);
        targets.push(Monument3DTarget {
            action_id: id.to_string(),
            label_ko: ko.to_string(),
            label_en: en.to_string(),
            world_x: pos.0,
            world_y: pos.1,
            world_z: pos.2,
            radius,
            screen_x: sx,
            screen_y: sy,
            visible: vis,
            explored,
        });
    }

    Scene3DFrame {
        vertices: verts,
        mvp,
        eye: [eye.0, eye.1, eye.2],
        targets,
    }
}

/// Ray-cast / screen-space picking on the 3D Modern Philosophy monuments in Rust!
pub fn pick_3d_target(
    state: &GameState,
    nx: f32,
    ny: f32,
    yaw: f32,
    pitch: f32,
    dist: f32,
    aspect: f32,
) -> Option<String> {
    let frame = build_scene_3d(state, 0.0, yaw, pitch, dist, aspect, None);
    let mut best: Option<(f32, String)> = None;
    for t in frame.targets {
        if !t.visible {
            continue;
        }
        let dx = nx - t.screen_x;
        let dy = ny - t.screen_y;
        let d2 = dx * dx + dy * dy;
        if d2 < 0.016 {
            if best.as_ref().map(|(bd, _)| d2 < *bd).unwrap_or(true) {
                best = Some((d2, t.action_id));
            }
        }
    }
    best.map(|(_, id)| id)
}
