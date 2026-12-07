use crate::content::{d, evolution_ceremony, intro_dialogue, pchoice, pline, SCENES};
use crate::model::*;

/// Mulberry32 deterministic PRNG matching Game-Anything kernel semantics.
pub fn next_rand(rng_state: &mut u32) -> f64 {
    *rng_state = rng_state.wrapping_add(0x6d2b_79f5);
    let mut t = *rng_state;
    t = (t ^ (t >> 15)).wrapping_mul(t | 1);
    t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
    ((t ^ (t >> 14)) as f64) / 4294967296.0
}

pub struct PhilosopherEngine {
    pub state: GameState,
}

impl PhilosopherEngine {
    pub fn new(seed: u32, difficulty: u8, scenario: Scenario) -> Self {
        let mut engine = Self {
            state: Self::build_initial_state(seed, difficulty, scenario),
        };
        engine.record_content(&engine.state.scene_id.clone());
        engine
    }

    fn build_initial_state(seed: u32, difficulty: u8, scenario: Scenario) -> GameState {
        let safe_seed = if seed == 0 { 1 } else { seed };
        let mut rng_state = safe_seed.wrapping_mul(2_654_435_761);
        let mut variants = Vec::with_capacity(9);
        for _ in 0..9 {
            variants.push((next_rand(&mut rng_state) * 3.0).floor() as u8);
        }

        let diff = difficulty.min(2);
        let max_lucidity = match diff {
            0 => if scenario == Scenario::FullEvolution { 12 } else { 10 },
            1 => 5,
            _ => 3,
        };

        let (start_scene, start_era, max_unlocked, initial_inv) = match scenario {
            Scenario::FullEvolution | Scenario::AncientPart1 => {
                (0usize, Era::Bit2Mono, Era::Bit2Mono, vec![])
            }
            Scenario::ModernDemo => (
                8usize,
                Era::WebGl3D,
                Era::WebGl3D,
                vec![
                    "arche-water".to_string(),
                    "flux-and-being".to_string(),
                    "elenchus".to_string(),
                    "form-of-good".to_string(),
                    "telos-and-mean".to_string(),
                    "ockham-razor".to_string(),
                    "cogito".to_string(),
                    "categorical-imperative".to_string(),
                ],
            ),
        };

        let meta = &SCENES[start_scene];
        let intro = intro_dialogue(start_scene, variants[start_scene]);

        GameState {
            seed: safe_seed,
            rng_state,
            difficulty: diff,
            scenario,
            turn: 0,
            scene_idx: start_scene,
            scene_id: meta.id.to_string(),
            part: meta.part,
            era: start_era,
            max_unlocked_era: max_unlocked,
            lucidity: max_lucidity,
            max_lucidity,
            score: 0,
            status: GameStatus::Playing,
            active_verb: Verb::Walk,
            selected_concept: None,
            lens_active: false,
            chest_ready: false,
            evolved_count: start_era.index(),
            duo_x: 0.24,
            duo_y: 0.79,
            facing: 1,
            pose_rev: 1,
            last_action_id: "start".to_string(),
            last_outcome: "ready".to_string(),
            loss_cause: None,
            discovered: Vec::new(),
            inventory: initial_inv,
            solved_scenes: Vec::new(),
            dialogue: intro,
            important_dialogue: None,
            rule_note_ko: meta.goal_ko.to_string(),
            rule_note_en: meta.goal_en.to_string(),
            evolution_ceremony: None,
            rule_follows: 0,
            rule_violations: 0,
            content_visited: Vec::new(),
            events: vec![format!("scene:{}", meta.id)],
            scene_variants: variants,
            modern_monuments: Vec::new(),
        }
    }

    pub fn reset(&mut self, seed: u32, difficulty: u8, scenario: Scenario) {
        self.state = Self::build_initial_state(seed, difficulty, scenario);
        let id = self.state.scene_id.clone();
        self.record_content(&id);
    }

    pub fn set_verb(&mut self, verb: Verb) {
        self.state.active_verb = verb;
    }

    pub fn cycle_verb(&mut self) -> Verb {
        let next = if self.state.max_unlocked_era < Era::Bit16Scumm {
            match self.state.active_verb {
                Verb::Walk => Verb::Look,
                Verb::Look => Verb::Talk,
                _ => Verb::Walk,
            }
        } else {
            self.state.active_verb.next()
        };
        self.state.active_verb = next;
        next
    }

    pub fn select_concept(&mut self, concept: Option<String>) {
        self.state.selected_concept = concept;
        if self.state.selected_concept.is_some() {
            self.state.active_verb = Verb::Apply;
        }
    }

    pub fn dismiss_ceremony(&mut self) {
        self.state.evolution_ceremony = None;
    }

    pub fn dismiss_dialogue(&mut self) {
        self.state.important_dialogue = None;
    }

    /// Walk Gyeon-yu smoothly to a point on the walkable floor polygon (clamped).
    pub fn walk_to(&mut self, nx: f32, ny: f32) {
        let cx = nx.clamp(0.06, 0.94);
        let cy = ny.clamp(0.66, 0.91);
        if (cx - self.state.duo_x).abs() > 0.01 {
            self.state.facing = if cx >= self.state.duo_x { 1 } else { -1 };
        }
        self.state.duo_x = cx;
        self.state.duo_y = cy;
        self.state.pose_rev = self.state.pose_rev.wrapping_add(1);
    }

    /// Revisit any already-discovered room cleanly (used by non-spoiler discovered map).
    pub fn jump_to_scene(&mut self, target_scene: usize) -> bool {
        if target_scene >= SCENES.len() {
            return false;
        }
        let target_id = SCENES[target_scene].id;
        let visited = self.state.content_visited.iter().any(|c| c == target_id);
        let unlocked = self.is_room_unlocked(target_scene);
        if !visited && !unlocked {
            return false;
        }
        self.enter_scene(target_scene, 0.24);
        true
    }

    fn is_room_unlocked(&self, idx: usize) -> bool {
        match idx {
            0 => true,
            1 => self.state.max_unlocked_era >= Era::Bit8Bw,
            2 | 3 | 4 | 5 => self.state.max_unlocked_era >= Era::Bit8Color,
            6 | 7 => self.state.max_unlocked_era >= Era::SvgaPainterly,
            8 => self.state.max_unlocked_era >= Era::WebGl3D,
            _ => false,
        }
    }

    fn record_content(&mut self, id: &str) {
        if !self.state.content_visited.iter().any(|c| c == id) {
            self.state.content_visited.push(id.to_string());
        }
    }

    fn has_clue(&self, id: &str) -> bool {
        self.state.discovered.iter().any(|x| x == id)
    }

    fn add_clue(&mut self, id: &str) {
        if !self.has_clue(id) {
            self.state.discovered.push(id.to_string());
        }
    }

    fn has_concept(&self, id: &str) -> bool {
        self.state.inventory.iter().any(|x| x == id)
    }

    fn add_concept(&mut self, id: &str) {
        if !self.has_concept(id) {
            self.state.inventory.push(id.to_string());
        }
    }

    fn is_solved(&self, idx: usize) -> bool {
        self.state.solved_scenes.contains(&idx)
    }

    fn ancient_coast_solved_count(&self) -> usize {
        [2usize, 3, 4, 5].iter().filter(|i| self.is_solved(**i)).count()
    }

    fn mark_scene_solved(&mut self, idx: usize) {
        if !self.state.solved_scenes.contains(&idx) {
            self.state.solved_scenes.push(idx);
            if self.state.difficulty == 0 {
                let heal = if idx >= 4 { 5 } else { 4 };
                self.state.lucidity = (self.state.lucidity + heal).min(self.state.max_lucidity);
            }
        }
        self.refresh_chest_ready();
    }

    fn refresh_chest_ready(&mut self) {
        let ready = if self.state.scene_idx == 1 && self.is_solved(1) && self.state.max_unlocked_era < Era::Bit8Color {
            true
        } else if (2..=5).contains(&self.state.scene_idx)
            && self.ancient_coast_solved_count() >= 2
            && self.state.max_unlocked_era < Era::Bit16Scumm
        {
            true
        } else if (2..=5).contains(&self.state.scene_idx)
            && self.ancient_coast_solved_count() >= 4
            && self.state.scenario == Scenario::FullEvolution
            && self.state.max_unlocked_era < Era::SvgaPainterly
        {
            true
        } else if (6..=7).contains(&self.state.scene_idx)
            && self.is_solved(6)
            && self.is_solved(7)
            && self.state.max_unlocked_era < Era::WebGl3D
        {
            true
        } else {
            false
        };
        self.state.chest_ready = ready;
    }

    fn effective_era_for_scene(&self, scene_idx: usize) -> Era {
        if scene_idx == 0 {
            Era::Bit2Mono
        } else if scene_idx == 8 {
            Era::WebGl3D
        } else {
            // TRUE EVOLAND: Every revisited room stays upgraded to your highest unlocked 2D era!
            if self.state.max_unlocked_era >= Era::SvgaPainterly {
                Era::SvgaPainterly
            } else {
                self.state.max_unlocked_era.max(Era::Bit8Bw)
            }
        }
    }

    fn enter_scene(&mut self, next_idx: usize, spawn_x: f32) {
        let meta = &SCENES[next_idx];
        self.state.scene_idx = next_idx;
        self.state.scene_id = meta.id.to_string();
        self.state.part = meta.part;
        self.state.era = self.effective_era_for_scene(next_idx);
        self.state.duo_x = spawn_x;
        self.state.duo_y = 0.80;
        self.state.facing = if spawn_x > 0.5 { -1 } else { 1 };
        self.state.lens_active = false;
        self.state.important_dialogue = None;
        self.state.rule_note_ko = meta.goal_ko.to_string();
        self.state.rule_note_en = meta.goal_en.to_string();
        let variant = self.state.scene_variants.get(next_idx).copied().unwrap_or(0);
        self.state.dialogue = intro_dialogue(next_idx, variant);
        self.record_content(meta.id);
        self.refresh_chest_ready();
        self.state.events.push(format!("scene:{}", meta.id));
    }

    fn penalize(&mut self, cause_ko: &str, cause_en: &str, bubble_ko: &str, bubble_en: &str) {
        self.state.lucidity = (self.state.lucidity - 1).max(0);
        self.state.rule_violations += 1;
        self.state.last_outcome = "fallacy".to_string();
        self.state.important_dialogue = None;
        self.state.dialogue = vec![
            d("아포", "rabbit", "아야! 머리가 띵해! 그건 철학적 함정이었어!", "Ouch! My brain buzzed—that was a fallacy!"),
            d("견유", "detective", bubble_ko, bubble_en),
        ];
        self.state.events.push(format!("fallacy:{}", cause_en));
        if self.state.lucidity <= 0 {
            self.state.status = GameStatus::Lost;
            self.state.loss_cause = Some(format!("{} / {}", cause_ko, cause_en));
            self.state.events.push("status:lost".to_string());
        }
    }

    fn reward_solve(&mut self, points: i32, rule_id: &str) {
        self.state.score += points;
        self.state.rule_follows += 1;
        self.state.last_outcome = format!("solved:{}", rule_id);
        self.state.events.push(format!("rule:{}", rule_id));
    }

    /// Return spatial room exits for seamless click-to-walk room transitions!
    pub fn room_exits(&self) -> Vec<RoomExit> {
        let mut exits = Vec::new();
        let ancient_open = self.state.max_unlocked_era >= Era::Bit8Color;
        let bridge_open = self.state.max_unlocked_era >= Era::SvgaPainterly;
        let modern_open = self.state.max_unlocked_era >= Era::WebGl3D;

        match self.state.scene_idx {
            1 => {
                if ancient_open {
                    exits.push(RoomExit {
                        action_id: "move-to-ephesus".into(),
                        target_scene_id: "ephesus-elea".into(),
                        label_ko: "에페소스 강변 길 →".into(),
                        label_en: "Ephesus River Road →".into(),
                        edge: "right".into(),
                        x: 0.94,
                        y: 0.78,
                        unlocked: true,
                    });
                }
            }
            2 => {
                exits.push(RoomExit {
                    action_id: "move-to-miletus".into(),
                    target_scene_id: "miletus-harbor".into(),
                    label_ko: "← 밀레토스 항구".into(),
                    label_en: "← Miletus Harbor".into(),
                    edge: "left".into(),
                    x: 0.06,
                    y: 0.78,
                    unlocked: true,
                });
                exits.push(RoomExit {
                    action_id: "move-to-agora".into(),
                    target_scene_id: "athens-agora".into(),
                    label_ko: "아테네 아고라 →".into(),
                    label_en: "Athens Agora →".into(),
                    edge: "right".into(),
                    x: 0.94,
                    y: 0.78,
                    unlocked: true,
                });
            }
            3 => {
                exits.push(RoomExit {
                    action_id: "move-to-ephesus".into(),
                    target_scene_id: "ephesus-elea".into(),
                    label_ko: "← 에페소스 강변".into(),
                    label_en: "← Ephesus River".into(),
                    edge: "left".into(),
                    x: 0.05,
                    y: 0.78,
                    unlocked: true,
                });
                exits.push(RoomExit {
                    action_id: "move-to-cave".into(),
                    target_scene_id: "plato-cave".into(),
                    label_ko: "동굴 언덕길 ↑".into(),
                    label_en: "Cave Hillside ↑".into(),
                    edge: "up".into(),
                    x: 0.30,
                    y: 0.56,
                    unlocked: true,
                });
                exits.push(RoomExit {
                    action_id: "move-to-lyceum".into(),
                    target_scene_id: "aristotle-lyceum".into(),
                    label_ko: "리케이온 정원 →".into(),
                    label_en: "Lyceum Courtyard →".into(),
                    edge: "right".into(),
                    x: 0.77,
                    y: 0.80,
                    unlocked: true,
                });
                if bridge_open {
                    exits.push(RoomExit {
                        action_id: "move-to-study".into(),
                        target_scene_id: "ockham-descartes-study".into(),
                        label_ko: "사유의 문 너머 →".into(),
                        label_en: "Through Gate of Reason →".into(),
                        edge: "right".into(),
                        x: 0.91,
                        y: 0.56,
                        unlocked: true,
                    });
                }
            }
            4 => {
                exits.push(RoomExit {
                    action_id: "move-to-agora".into(),
                    target_scene_id: "athens-agora".into(),
                    label_ko: "← 아테네 아고라".into(),
                    label_en: "← Athens Agora".into(),
                    edge: "left".into(),
                    x: 0.06,
                    y: 0.80,
                    unlocked: true,
                });
            }
            5 => {
                exits.push(RoomExit {
                    action_id: "move-to-agora".into(),
                    target_scene_id: "athens-agora".into(),
                    label_ko: "← 아테네 아고라".into(),
                    label_en: "← Athens Agora".into(),
                    edge: "left".into(),
                    x: 0.06,
                    y: 0.78,
                    unlocked: true,
                });
            }
            6 => {
                exits.push(RoomExit {
                    action_id: "move-to-agora".into(),
                    target_scene_id: "athens-agora".into(),
                    label_ko: "← 아테네 아고라".into(),
                    label_en: "← Athens Agora".into(),
                    edge: "left".into(),
                    x: 0.06,
                    y: 0.78,
                    unlocked: true,
                });
                exits.push(RoomExit {
                    action_id: "move-to-kant".into(),
                    target_scene_id: "kant-clocktower".into(),
                    label_ko: "쾨니히스베르크 산책로 →".into(),
                    label_en: "Königsberg Walk →".into(),
                    edge: "right".into(),
                    x: 0.94,
                    y: 0.78,
                    unlocked: true,
                });
            }
            7 => {
                exits.push(RoomExit {
                    action_id: "move-to-study".into(),
                    target_scene_id: "ockham-descartes-study".into(),
                    label_ko: "← 데카르트의 서재".into(),
                    label_en: "← Descartes' Study".into(),
                    edge: "left".into(),
                    x: 0.06,
                    y: 0.78,
                    unlocked: true,
                });
                if modern_open {
                    exits.push(RoomExit {
                        action_id: "move-to-modern".into(),
                        target_scene_id: "modern-cafe-3d".into(),
                        label_ko: "존재의 문 너머 →".into(),
                        label_en: "Through Door of Existence →".into(),
                        edge: "right".into(),
                        x: 0.88,
                        y: 0.56,
                        unlocked: true,
                    });
                }
            }
            8 => {
                if self.state.scenario == Scenario::FullEvolution {
                    exits.push(RoomExit {
                        action_id: "move-to-kant".into(),
                        target_scene_id: "kant-clocktower".into(),
                        label_ko: "← 산책로로 돌아가기".into(),
                        label_en: "← Back to Promenade".into(),
                        edge: "left".into(),
                        x: 0.06,
                        y: 0.80,
                        unlocked: true,
                    });
                }
            }
            _ => {}
        }
        exits
    }

    pub fn legal_actions(&self) -> Vec<LegalAction> {
        if self.state.status != GameStatus::Playing {
            return Vec::new();
        }
        let mut out = Vec::new();
        let act = |id: &str, ko: &str, en: &str, kind: ActionKind, hs: &str, x: f32, y: f32, w: f32, h: f32, rule: Option<&str>, verb: Verb| LegalAction {
            id: id.into(),
            label_ko: ko.into(),
            label_en: en.into(),
            action_type: match kind {
                ActionKind::Inspect => "inspect",
                ActionKind::Talk => "talk",
                ActionKind::Solve => "solve",
                ActionKind::Fallacy => "fallacy",
                ActionKind::Chest => "chest",
                ActionKind::Lens => "lens",
                ActionKind::Travel => "travel",
                ActionKind::Idle => "idle",
            }.into(),
            kind,
            hotspot_id: hs.into(),
            x, y, w, h,
            idle: if kind == ActionKind::Idle { Some(true) } else { None },
            rule_id: rule.map(|r| r.into()),
            recommended_verb: verb,
        };

        // Global era evolution chests when ready in current room!
        if self.state.scene_idx == 1 && self.is_solved(1) && self.state.max_unlocked_era < Era::Bit8Color {
            out.push(act("open-chest-color", "빛나는 진화의 궤 열기", "Open Glowing Chest", ActionKind::Chest, "chest", 0.72, 0.72, 0.14, 0.16, None, Verb::Apply));
        } else if (2..=5).contains(&self.state.scene_idx) && self.ancient_coast_solved_count() >= 2 && self.state.max_unlocked_era < Era::Bit16Scumm {
            out.push(act("open-chest-16bit", "빛나는 진화의 궤 열기", "Open Glowing Chest", ActionKind::Chest, "chest", 0.50, 0.75, 0.14, 0.16, None, Verb::Apply));
        } else if (2..=5).contains(&self.state.scene_idx) && self.ancient_coast_solved_count() >= 4 && self.state.scenario == Scenario::FullEvolution && self.state.max_unlocked_era < Era::SvgaPainterly {
            out.push(act("open-chest-svga", "사유의 문 봉인 해제", "Unseal Gate of Reason", ActionKind::Chest, "chest", 0.88, 0.54, 0.14, 0.24, None, Verb::Apply));
        } else if (6..=7).contains(&self.state.scene_idx) && self.is_solved(6) && self.is_solved(7) && self.state.max_unlocked_era < Era::WebGl3D {
            out.push(act("open-chest-3d", "존재의 문 열기", "Open Door of Existence", ActionKind::Chest, "chest", 0.88, 0.54, 0.14, 0.28, None, Verb::Apply));
        }

        match self.state.scene_idx {
            // 0: 2-bit 320x200 Detective Office Prologue
            0 => {
                if !self.has_clue("office-window") {
                    out.push(act("inspect-office-window", "비 내리는 창문 살피기", "Inspect Rainy Window", ActionKind::Inspect, "window", 0.22, 0.44, 0.22, 0.30, None, Verb::Look));
                }
                if !self.has_clue("office-board") {
                    out.push(act("inspect-office-board", "사건 보드 살피기", "Inspect Caseboard", ActionKind::Inspect, "board", 0.51, 0.34, 0.22, 0.24, None, Verb::Look));
                }
                if !self.has_clue("office-apo") {
                    out.push(act("talk-office-apo", "아포와 대화", "Talk to Apo", ActionKind::Talk, "apo", 0.74, 0.72, 0.14, 0.22, None, Verb::Talk));
                }
                out.push(act("take-logos-pill", "책상 위 '로고스 환약' 먹기", "Take the Logos Pill", ActionKind::Solve, "logos-pill", 0.56, 0.54, 0.14, 0.18, None, Verb::Apply));
            }
            // 1: Miletus Harbor (Thales)
            1 => {
                if !self.is_solved(1) {
                    if !self.has_clue("sea") {
                        out.push(act("inspect-sea", "에게해 바다 살피기", "Inspect Aegean Sea", ActionKind::Inspect, "sea", 0.48, 0.62, 0.18, 0.14, Some("K1"), Verb::Look));
                    }
                    if !self.has_clue("ice") {
                        out.push(act("inspect-ice", "선원의 얼음 살피기", "Inspect Sailor's Ice", ActionKind::Inspect, "ice", 0.24, 0.64, 0.14, 0.16, Some("K1"), Verb::Look));
                    }
                    if !self.has_clue("steam") {
                        out.push(act("inspect-steam", "끓는 솥 증기 살피기", "Inspect Boiling Kettle", ActionKind::Inspect, "steam", 0.36, 0.54, 0.14, 0.22, Some("K1"), Verb::Look));
                    }
                    if self.state.turn < 80 {
                        out.push(act("talk-thales", "탈레스와 대화", "Talk to Thales", ActionKind::Talk, "thales", 0.60, 0.60, 0.15, 0.26, Some("K1"), Verb::Talk));
                    }
                    if self.has_clue("sea") && self.has_clue("steam") && self.has_clue("ice") {
                        out.push(act("propose-arche-water", "탈레스에게 '만물의 근원은 물(아르케)' 제시", "Propose Arche: Water", ActionKind::Solve, "thales", 0.60, 0.60, 0.15, 0.26, Some("K1"), Verb::Apply));
                    }
                    out.push(act("claim-poseidon-myth", "포세이돈 신화로 파도 설명", "Blame Poseidon Myth", ActionKind::Fallacy, "shrine", 0.84, 0.48, 0.18, 0.34, Some("K1"), Verb::Talk));
                    if self.state.difficulty >= 1 {
                        out.push(act("claim-random-magic", "원인 없는 우연이라 주장", "Claim Random Magic", ActionKind::Fallacy, "well", 0.52, 0.72, 0.12, 0.14, Some("K1"), Verb::Talk));
                    }
                }
            }
            // 2: Ephesus River & Eleatic Gate
            2 => {
                if !self.is_solved(2) {
                    if !self.has_clue("heraclitus") {
                        out.push(act("inspect-heraclitus-river", "헤라클레이토스 화로 & 강물 조사", "Inspect Heraclitus's Brazier", ActionKind::Inspect, "heraclitus", 0.18, 0.54, 0.18, 0.28, Some("K2"), Verb::Look));
                    }
                    if !self.has_clue("parmenides") {
                        out.push(act("inspect-parmenides-sphere", "파르메니데스 부동의 구 조사", "Inspect Parmenides's Sphere", ActionKind::Inspect, "parmenides", 0.82, 0.50, 0.20, 0.32, Some("K2"), Verb::Look));
                    }
                    if self.has_clue("heraclitus") && self.has_clue("parmenides") {
                        out.push(act("resolve-ferryman-dialectic", "뱃사공에게 변화·불변 종합 제시", "Resolve Flux & Being", ActionKind::Solve, "ferryman", 0.50, 0.58, 0.22, 0.22, Some("K2"), Verb::Talk));
                    } else if self.state.turn < 80 {
                        out.push(act("talk-ferryman", "다리 위 뱃사공과 대화", "Talk to Ferryman", ActionKind::Talk, "ferryman", 0.50, 0.58, 0.22, 0.22, Some("K2"), Verb::Talk));
                    }
                    out.push(act("fallacy-deny-motion", "움직임은 착시니 노를 젓지 말라", "Deny All Motion", ActionKind::Fallacy, "parmenides", 0.82, 0.50, 0.20, 0.32, Some("K2"), Verb::Talk));
                    if self.state.difficulty >= 1 {
                        out.push(act("fallacy-chaos-flux", "강도 배도 매초 남이니 계약 무효", "Claim Chaotic Flux", ActionKind::Fallacy, "heraclitus", 0.18, 0.54, 0.18, 0.28, Some("K2"), Verb::Talk));
                    }
                }
            }
            // 3: Athens Agora (Socrates + Central Hub)
            3 => {
                if !self.is_solved(3) {
                    if !self.has_clue("delphi") {
                        out.push(act("inspect-delphi-pillar", "델포이 신탁 석비 살피기", "Inspect Delphi Stele", ActionKind::Inspect, "delphi", 0.16, 0.52, 0.14, 0.28, Some("K3"), Verb::Look));
                    }
                    if !self.has_clue("socrates-talked") {
                        out.push(act("talk-socrates", "소크라테스와 대화", "Talk to Socrates", ActionKind::Talk, "socrates", 0.38, 0.66, 0.14, 0.24, Some("K3"), Verb::Talk));
                    }
                    if self.has_clue("delphi") && self.has_clue("socrates-talked") {
                        out.push(act("apply-elenchus-gorgias", "소피스트에게 산파술 반례 질문", "Apply Socratic Elenchus", ActionKind::Solve, "sophist", 0.63, 0.54, 0.20, 0.28, Some("K3"), Verb::Apply));
                    }
                    out.push(act("buy-sophist-tonic", "소피스트의 만병통치 궤변약 구매", "Buy Sophist Tonic", ActionKind::Fallacy, "sophist", 0.63, 0.54, 0.20, 0.28, Some("K3"), Verb::Apply));
                    if self.state.difficulty >= 1 {
                        out.push(act("shout-over-sophist", "목소리 크게 밀어붙이기", "Shout Over Sophist", ActionKind::Fallacy, "sophist", 0.63, 0.54, 0.20, 0.28, Some("K3"), Verb::Talk));
                    }
                }
            }
            // 4: Plato's Cave
            4 => {
                if !self.is_solved(4) {
                    if !self.has_clue("turned-head") {
                        out.push(act("turn-prisoner-head", "그림자 벽에서 고개 돌리기", "Turn From Shadow Wall", ActionKind::Inspect, "shadow-wall", 0.24, 0.52, 0.24, 0.30, Some("K4"), Verb::Look));
                    }
                    if !self.has_clue("cave-fire") {
                        out.push(act("inspect-cave-fire", "모닥불과 인형 막대 조사", "Inspect Cave Fire", ActionKind::Inspect, "cave-fire", 0.54, 0.62, 0.16, 0.24, Some("K4"), Verb::Look));
                    }
                    if self.has_clue("turned-head") && self.has_clue("cave-fire") {
                        out.push(act("ascend-to-sun-idea", "계단을 올라 태양(이데아) 직면", "Ascend to the Sun of Forms", ActionKind::Solve, "sun-stairs", 0.85, 0.52, 0.20, 0.36, Some("K4"), Verb::Walk));
                    } else if self.state.turn < 80 {
                        out.push(act("talk-plato", "플라톤과 대화", "Talk to Plato", ActionKind::Talk, "plato", 0.68, 0.66, 0.14, 0.24, Some("K4"), Verb::Talk));
                    }
                    out.push(act("worship-wall-shadows", "동굴 벽 그림자를 실재로 숭배", "Worship Wall Shadows", ActionKind::Fallacy, "shadow-wall", 0.24, 0.52, 0.24, 0.30, Some("K4"), Verb::Look));
                    if self.state.difficulty >= 1 {
                        out.push(act("claim-fire-is-sun", "모닥불이 진짜 태양이라 단정", "Claim Fire Is the Sun", ActionKind::Fallacy, "cave-fire", 0.54, 0.62, 0.16, 0.24, Some("K4"), Verb::Talk));
                    }
                }
            }
            // 5: Aristotle's Lyceum
            5 => {
                if !self.is_solved(5) {
                    if !self.has_clue("final-cause") {
                        out.push(act("identify-final-cause", "조각상의 목적인(4원인) 규명", "Identify Final Cause", ActionKind::Solve, "statue", 0.20, 0.50, 0.16, 0.34, Some("K5"), Verb::Look));
                        out.push(act("fallacy-only-marble", "조각상은 그냥 돌덩이일 뿐", "Only Raw Marble", ActionKind::Fallacy, "statue", 0.20, 0.50, 0.16, 0.34, Some("K5"), Verb::Talk));
                    } else {
                        out.push(act("balance-golden-mean", "황금 천칭을 중용(용기)에 맞추기", "Balance the Golden Mean", ActionKind::Solve, "scales", 0.54, 0.50, 0.20, 0.30, Some("K6"), Verb::Apply));
                        out.push(act("fallacy-recklessness", "무모함이 최고의 용기라 주장", "Claim Recklessness", ActionKind::Fallacy, "scales", 0.54, 0.50, 0.20, 0.30, Some("K6"), Verb::Talk));
                        if self.state.difficulty >= 1 {
                            out.push(act("fallacy-cowardice", "모든 위험 회피가 지혜라 주장", "Claim Cowardice", ActionKind::Fallacy, "scales", 0.54, 0.50, 0.20, 0.30, Some("K6"), Verb::Talk));
                        }
                    }
                    if self.state.turn < 80 {
                        out.push(act("talk-aristotle", "아리스토텔레스와 대화", "Talk to Aristotle", ActionKind::Talk, "aristotle", 0.78, 0.66, 0.14, 0.24, Some("K5"), Verb::Talk));
                    }
                }
            }
            // 6: Ockham & Descartes Study
            6 => {
                if !self.is_solved(6) {
                    if !self.has_clue("ockham-done") {
                        out.push(act("apply-ockham-razor", "오컴의 면도날로 잉여 가설 제거", "Apply Ockham's Razor", ActionKind::Solve, "razor", 0.56, 0.56, 0.16, 0.18, Some("K7"), Verb::Apply));
                        out.push(act("fallacy-add-angels", "보이지 않는 요정 7마리 추가", "Add 7 Invisible Angels", ActionKind::Fallacy, "razor", 0.56, 0.56, 0.16, 0.18, Some("K7"), Verb::Talk));
                    }
                    if !self.has_clue("doubt-lens") {
                        out.push(act("toggle-doubt-lens", "난로 앞 밀랍에 방법적 회의 렌즈 적용", "Activate Methodic Doubt Lens", ActionKind::Lens, "hearth", 0.20, 0.58, 0.20, 0.28, Some("K8"), Verb::Look));
                    }
                    if self.has_clue("ockham-done") && self.has_clue("doubt-lens") {
                        out.push(act("assert-cogito", "데카르트에게 '나는 생각한다, 고로 존재한다' 증명", "Assert Cogito Ergo Sum", ActionKind::Solve, "descartes", 0.72, 0.66, 0.15, 0.26, Some("K8"), Verb::Talk));
                    } else if self.state.turn < 80 {
                        out.push(act("talk-descartes", "데카르트와 대화", "Talk to Descartes", ActionKind::Talk, "descartes", 0.72, 0.66, 0.15, 0.26, Some("K8"), Verb::Talk));
                    }
                    out.push(act("fallacy-trust-melting-wax", "감각에 보이는 모양만 맹신", "Trust Raw Sensory Wax", ActionKind::Fallacy, "hearth", 0.20, 0.58, 0.20, 0.28, Some("K8"), Verb::Look));
                }
            }
            // 7: Kant's Königsberg Walk
            7 => {
                if !self.is_solved(7) {
                    if !self.has_clue("kant-spectacles") {
                        out.push(act("wear-kant-spectacles", "시계탑에서 선험적 인식 안경 살피기", "Inspect A Priori Spectacles", ActionKind::Lens, "clocktower", 0.25, 0.44, 0.20, 0.34, Some("K9"), Verb::Look));
                    }
                    if self.has_clue("kant-spectacles") {
                        out.push(act("apply-categorical-imperative", "칸트에게 정언명령(보편 도덕 법칙) 제시", "Uphold Categorical Imperative", ActionKind::Solve, "kant", 0.52, 0.66, 0.15, 0.26, Some("K9"), Verb::Talk));
                    } else if self.state.turn < 80 {
                        out.push(act("talk-kant", "칸트와 대화", "Talk to Kant", ActionKind::Talk, "kant", 0.52, 0.66, 0.15, 0.26, Some("K9"), Verb::Talk));
                    }
                    out.push(act("fallacy-lying-promise-profit", "이익을 위해 거짓 약속 허용", "Allow Lying Promises", ActionKind::Fallacy, "bench", 0.52, 0.66, 0.15, 0.26, Some("K9"), Verb::Talk));
                    if self.state.difficulty >= 1 {
                        out.push(act("fallacy-naive-realism", "물자체를 맨눈으로 직접 본다 주장", "Claim Direct Ding-an-sich", ActionKind::Fallacy, "clocktower", 0.25, 0.44, 0.20, 0.34, Some("K9"), Verb::Talk));
                    }
                }
            }
            // 8: Modern Philosophy 3D Teaser Demo
            _ => {
                if !self.state.modern_monuments.iter().any(|m| m == "nietzsche") {
                    out.push(act("explore-3d-nietzsche", "니체 & 영원회귀 모래시계", "Meet Nietzsche & Hourglass", ActionKind::Inspect, "nietzsche", 0.22, 0.55, 0.20, 0.30, Some("K10"), Verb::Talk));
                }
                if !self.state.modern_monuments.iter().any(|m| m == "wittgenstein") {
                    out.push(act("explore-3d-wittgenstein", "비트겐슈타인 & 사다리", "Meet Wittgenstein & Ladder", ActionKind::Inspect, "wittgenstein", 0.50, 0.50, 0.20, 0.30, Some("K10"), Verb::Talk));
                }
                if !self.state.modern_monuments.iter().any(|m| m == "sartre") {
                    out.push(act("explore-3d-sartre", "사르트르 & 존재의 거울", "Meet Sartre & Mirror", ActionKind::Inspect, "sartre", 0.78, 0.55, 0.20, 0.30, Some("K10"), Verb::Talk));
                }
                if self.state.modern_monuments.len() >= 3 {
                    out.push(act("affirm-existential-choice", "실존의 자유와 아모르 파티 선언", "Affirm Existential Freedom", ActionKind::Solve, "sartre", 0.78, 0.55, 0.20, 0.30, Some("K10"), Verb::Apply));
                }
                out.push(act("fallacy-bad-faith", "운명 탓으로 돌리며 선택 회피 (자기기만)", "Retreat into Bad Faith", ActionKind::Fallacy, "sartre", 0.78, 0.55, 0.20, 0.30, Some("K10"), Verb::Talk));
            }
        }

        // Seamless non-linear room travel exits!
        for ex in self.room_exits() {
            if ex.unlocked {
                out.push(act(&ex.action_id, &ex.label_ko, &ex.label_en, ActionKind::Travel, &ex.target_scene_id, ex.x, ex.y, 0.12, 0.22, None, Verb::Walk));
            }
        }

        out.push(act("ponder-wait", "잠시 사색하기", "Ponder Briefly", ActionKind::Idle, "duo", 0.50, 0.86, 0.12, 0.12, None, Verb::Look));
        out
    }

    pub fn step(&mut self, action_id: &str) -> bool {
        if self.state.status != GameStatus::Playing {
            return false;
        }
        let legal = self.legal_actions();
        let Some(chosen) = legal.iter().find(|a| a.id == action_id).cloned() else {
            return false;
        };

        self.state.turn += 1;
        self.state.pose_rev = self.state.pose_rev.wrapping_add(1);
        self.state.last_action_id = action_id.to_string();
        self.state.evolution_ceremony = None;
        self.state.important_dialogue = None;

        if chosen.kind != ActionKind::Idle && chosen.kind != ActionKind::Travel {
            let target_x = chosen.x.clamp(0.10, 0.90);
            self.state.facing = if target_x >= self.state.duo_x { 1 } else { -1 };
            self.state.duo_x = target_x;
            self.state.duo_y = 0.79;
        }

        match action_id {
            // --- Non-linear Seamless Room Travel ---
            "move-to-miletus" => {
                self.enter_scene(1, 0.86);
                self.state.last_outcome = "travel:miletus-harbor".into();
            }
            "move-to-ephesus" => {
                let spawn = if self.state.scene_idx == 1 { 0.14 } else { 0.86 };
                self.enter_scene(2, spawn);
                self.state.last_outcome = "travel:ephesus-elea".into();
            }
            "move-to-agora" => {
                let spawn = match self.state.scene_idx {
                    2 => 0.14,
                    4 => 0.30,
                    5 => 0.74,
                    6 => 0.84,
                    _ => 0.24,
                };
                self.enter_scene(3, spawn);
                self.state.last_outcome = "travel:athens-agora".into();
            }
            "move-to-cave" => {
                self.enter_scene(4, 0.14);
                self.state.last_outcome = "travel:plato-cave".into();
            }
            "move-to-lyceum" => {
                self.enter_scene(5, 0.14);
                self.state.last_outcome = "travel:aristotle-lyceum".into();
            }
            "move-to-study" => {
                let spawn = if self.state.scene_idx == 3 { 0.14 } else { 0.86 };
                self.enter_scene(6, spawn);
                self.state.last_outcome = "travel:ockham-descartes-study".into();
            }
            "move-to-kant" => {
                let spawn = if self.state.scene_idx == 6 { 0.14 } else { 0.84 };
                self.enter_scene(7, spawn);
                self.state.last_outcome = "travel:kant-clocktower".into();
            }
            "move-to-modern" => {
                self.enter_scene(8, 0.50);
                self.state.last_outcome = "travel:modern-cafe-3d".into();
            }

            // --- Scene 0: 2-bit 320x200 Detective Office Prologue ---
            "inspect-office-window" => {
                self.add_clue("office-window");
                self.state.score += 10;
                self.state.last_outcome = "clue:office-window".into();
                self.state.dialogue = vec![
                    d("견유", "detective", "블라인드 너머로 비만 쏟아지고 있어. 세상의 색깔이 통째로 증발한 밤이야.", "Rain pours past the blinds. A night when every color drained out of the world."),
                ];
            }
            "inspect-office-board" => {
                self.add_clue("office-board");
                self.state.score += 10;
                self.state.last_outcome = "clue:office-board".into();
                self.state.dialogue = vec![
                    d("견유", "detective", "'만물의 근원(아르케)이 도난당했다'는 익명 의뢰서뿐이군. 단서는 책상 위 알약뿐이야.", "An anonymous case note: 'The First Principle has been stolen.' Only clue is that pill on the desk."),
                ];
            }
            "talk-office-apo" => {
                self.add_clue("office-apo");
                self.state.score += 10;
                self.state.last_outcome = "clue:office-apo".into();
                self.state.dialogue = vec![
                    d("아포", "rabbit", "책상 위에서 혼자 반짝이는 저 알약, 분명 수상한데? 클릭해서 먹어볼래?", "That glowing pill on your desk looks super suspicious. Click it—dare you to eat it!"),
                ];
            }
            "take-logos-pill" => {
                self.add_clue("logos-pill");
                self.reward_solve(30, "K0");
                self.mark_scene_solved(0);
                if self.state.max_unlocked_era < Era::Bit8Bw {
                    self.state.max_unlocked_era = Era::Bit8Bw;
                    self.state.evolved_count = self.state.evolved_count.max(1);
                }
                self.enter_scene(1, 0.20);
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "prologue_pill".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "apo".into(),
                    lines: vec![
                        pline("pro_apo_warn", "apo", "아포", "Apo", "혼돈의 토끼 조수", "Chaotic Rabbit Partner", "right",
                              "잠깐, 견유! 책상 위에 굴러다니는 정체불명의 알약을 그냥 삼키겠다고?!",
                              "Wait, Gyeon-yu! You're actually swallowing a random glowing pill off your desk?!"),
                        pline("pro_gyeonyu_pill", "gyeonyu", "견유", "Gyeon-yu", "하운드 사설 탐정", "Noir Hound Detective", "left",
                              "로고스 환약이라 적혀 있군. 미스터리한 약은 직접 먹어봐야 단서가 풀리는 법이야.",
                              "Label says 'Logos Pill'. Mysterious clues only crack once you taste them."),
                        pline("pro_apo_trip", "apo", "아포", "Apo", "혼돈의 토끼 조수", "Chaotic Rabbit Partner", "right",
                              "으악, 화면이 일그러진다! 견유, 우리 지금 어디로 빨려 들어가는 거야?!",
                              "Whoa, the screen is warping! Gyeon-yu, where are we getting sucked into?!"),
                        pline("pro_gyeonyu_wake", "gyeonyu", "견유", "Gyeon-yu", "하운드 사설 탐정", "Noir Hound Detective", "left",
                              "바다 냄새가 나는데... 맙소사, 기원전 밀레토스 항구까지 날아온 모양이군.",
                              "Salt air... Good grief, we've landed in ancient Miletus Harbor."),
                    ],
                    choices: vec![],
                });
                self.state.events.push("evolve:8bit-bw".into());
            }

            // --- Scene 1: Miletus Harbor (Thales) ---
            "inspect-sea" => {
                self.add_clue("sea");
                self.state.score += 15;
                self.state.last_outcome = "clue:sea".into();
                self.state.dialogue = vec![
                    d("견유", "detective", "에게해 바닷물. 액체 상태의 물이 항구를 가득 채우고 있어.", "The Aegean Sea—liquid water filling the entire harbor."),
                ];
            }
            "inspect-steam" => {
                self.add_clue("steam");
                self.state.score += 15;
                self.state.last_outcome = "clue:steam".into();
                self.state.dialogue = vec![
                    d("아포", "rabbit", "뜨거운 솥에서 김이 모락모락! 끓는 물이 기체로 변해 하늘로 올라가네!", "Hot kettle! Liquid water turning right into rising steam!"),
                ];
            }
            "inspect-ice" => {
                self.add_clue("ice");
                self.state.score += 15;
                self.state.last_outcome = "clue:ice".into();
                self.state.dialogue = vec![
                    d("견유", "detective", "단단한 얼음 덩어리. 차가워지면 물이 돌처럼 굳는군.", "Solid ice blocks—water frozen hard as stone."),
                ];
            }
            "talk-thales" => {
                self.state.last_outcome = "talk:thales".into();
                let mut choices = Vec::new();
                if self.has_clue("sea") && self.has_clue("steam") && self.has_clue("ice") {
                    choices.push(pchoice("propose-arche-water", "바다·증기·얼음의 공통 근원은 '물(아르케)'입니다!", "Sea, steam, and ice share one principle: Water (Arche)!"));
                }
                choices.push(pchoice("claim-poseidon-myth", "포세이돈이 화가 나서 파도가 치는 겁니다!", "Poseidon's anger moves the waves!"));
                choices.push(pchoice("claim-random-magic", "세상은 원인 없는 우연과 마법뿐이죠.", "It's all just random causeless magic."));
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "miletus_thales".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "thales".into(),
                    lines: vec![
                        pline("s1_thales_open", "thales", "탈레스", "Thales", "밀레토스의 자연철학자", "Philosopher of Miletus", "right",
                              "신화 말고, 자연 안에서 답을 찾아보게! 바다와 증기와 얼음을 관통하는 근원이 무엇인가?",
                              "Look within nature, not myth! What single principle runs through sea, steam, and ice?"),
                        pline("s1_apo_banter", "apo", "아포", "Apo", "혼돈의 토끼 조수", "Chaotic Rabbit Partner", "left",
                              "포세이돈 삼지창으로 찌르면 파도가 치는 거 아니었어요? 아, 할아버지 눈빛이 무섭네!",
                              "Wait, isn't it Poseidon poking the sea with a trident? Yikes, tough crowd!"),
                    ],
                    choices,
                });
            }
            "propose-arche-water" => {
                self.add_concept("arche-water");
                self.reward_solve(100, "K1");
                self.mark_scene_solved(1);
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "miletus_solved".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "thales".into(),
                    lines: vec![
                        pline("s1_gyeonyu_solve", "gyeonyu", "견유", "Gyeon-yu", "하운드 사설 탐정", "Noir Hound Detective", "left",
                              "액체 바다, 기체 증기, 고체 얼음. 모습만 다를 뿐 전부 물이라는 하나의 자연 원리, 아르케로군.",
                              "Liquid sea, gaseous steam, solid ice—different forms of one immanent principle: water."),
                        pline("s1_thales_praise", "thales", "탈레스", "Thales", "밀레토스의 자연철학자", "Philosopher of Miletus", "right",
                              "훌륭하군, 탐정. 신화의 장막을 걷어낸 순간, 세계에 다시 색채가 돌아올 걸세!",
                              "Well reasoned, detective! Lifting the veil of myth restores color to the world!"),
                    ],
                    choices: vec![],
                });
            }
            "claim-poseidon-myth" => self.penalize("신화적 의인화 오류", "mythic-personification", "신들의 변덕이 아니라 자연 내부의 원리를 찾아야 해.", "Look for an immanent natural principle, not mythic gods."),
            "claim-random-magic" => self.penalize("반자연적 우연론", "causeless-magic", "관찰 가능한 변화 속에는 일관된 법칙이 숨어 있어.", "Consistent natural laws underlie observable change."),
            "open-chest-color" => {
                self.state.max_unlocked_era = self.state.max_unlocked_era.max(Era::Bit8Color);
                self.state.era = self.effective_era_for_scene(self.state.scene_idx);
                self.state.evolved_count = self.state.evolved_count.max(2);
                self.state.chest_ready = false;
                self.state.score += 50;
                if self.state.difficulty == 0 { self.state.lucidity = self.state.max_lucidity; }
                self.state.last_outcome = "evolve:8bit-color".into();
                self.state.evolution_ceremony = Some(evolution_ceremony(Era::Bit8Color));
                self.state.dialogue = vec![
                    d("아포", "rabbit", "우와, 세상에 색깔이 돌아왔어! 저쪽 오른쪽 부두 길로 에페소스랑 아테네까지 걸어갈 수 있대!", "Whoa, color is back! And the eastern coastal path to Ephesus and Athens just opened!"),
                ];
                self.state.events.push("evolve:8bit-color".into());
            }

            // --- Scene 2: Ephesus & Elea ---
            "inspect-heraclitus-river" => {
                self.add_clue("heraclitus");
                self.state.score += 20;
                self.state.last_outcome = "clue:heraclitus".into();
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "ephesus_heraclitus".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "heraclitus".into(),
                    lines: vec![
                        pline("s2_heraclitus", "heraclitus", "헤라클레이토스", "Heraclitus", "에페소스의 불꽃 철학자", "Philosopher of Flux", "right",
                              "같은 강물에 두 번 발을 담글 수는 없네. 불꽃처럼 만물은 끊임없이 흐르고 변하니까!",
                              "You can never step into the same river twice—all things flow like living fire!"),
                    ],
                    choices: vec![],
                });
            }
            "inspect-parmenides-sphere" => {
                self.add_clue("parmenides");
                self.state.score += 20;
                self.state.last_outcome = "clue:parmenides".into();
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "ephesus_parmenides".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "parmenides".into(),
                    lines: vec![
                        pline("s2_parmenides", "parmenides", "파르메니데스", "Parmenides", "엘레아의 존재 철학자", "Sage of Unchanging Being", "right",
                              "감각에 속지 말게. 참된 존재는 태어나지도 사라지지도 않는, 흔들림 없는 하나의 구일 뿐이야.",
                              "Distrust your senses. True Being is one timeless, unchanging sphere."),
                    ],
                    choices: vec![],
                });
            }
            "talk-ferryman" => {
                self.state.last_outcome = "talk:ferryman".into();
                self.state.dialogue = vec![
                    d("견유", "detective", "왼쪽 화로의 헤라클레이토스와 오른쪽 돌문의 파르메니데스를 모두 조사해야 뱃사공을 설득할 수 있군.", "Inspect both Heraclitus on the left and Parmenides on the right to settle the ferryman's paradox."),
                ];
            }
            "resolve-ferryman-dialectic" => {
                self.add_concept("flux-and-being");
                self.reward_solve(110, "K2");
                self.mark_scene_solved(2);
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "ephesus_solved".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "apo".into(),
                    lines: vec![
                        pline("s2_gyeonyu_solve", "gyeonyu", "견유", "Gyeon-yu", "하운드 사설 탐정", "Noir Hound Detective", "left",
                              "강물은 매 순간 변하지만, 강이라는 존재의 질서와 구조는 유지된다. 변화와 불변의 양면이군.",
                              "The water changes each second, yet the river's structure and logos endure."),
                        pline("s2_apo_cheer", "apo", "아포", "Apo", "혼돈의 토끼 조수", "Chaotic Rabbit Partner", "right",
                              "와, 파업하던 뱃사공이 다시 노를 젓기 시작했어! 역시 말싸움엔 탐정이 최고라니까!",
                              "Awesome, the ferryman is rowing again! Never bet against detective logic!"),
                    ],
                    choices: vec![],
                });
                self.check_ancient_part1_win();
            }
            "fallacy-deny-motion" => self.penalize("극단적 부동론", "extreme-immobility", "변화를 전면 부정하면 현실의 항해와 경험 자체가 설명되지 않아.", "Denying all motion leaves lived experience unexplained."),
            "fallacy-chaos-flux" => self.penalize("극단적 무질서 유전론", "chaotic-flux", "질서(로고스) 없는 순수 혼돈만 주장하면 정체성 자체가 무너져.", "Pure flux without logos destroys all identity."),

            // --- Scene 3: Athens Agora (Socrates) ---
            "inspect-delphi-pillar" => {
                self.add_clue("delphi");
                self.state.score += 20;
                self.state.last_outcome = "clue:delphi".into();
                self.state.dialogue = vec![
                    d("견유", "detective", "'너 자신을 알라.' 델포이의 신탁이로군. 스스로 모른다는 자각이 지혜의 시작이야.", "'Know thyself.' Recognizing one's own ignorance is the true start of wisdom."),
                ];
            }
            "talk-socrates" => {
                self.add_clue("socrates-talked");
                self.add_concept("socratic-ignorance");
                self.state.score += 20;
                self.state.last_outcome = "talk:socrates".into();
                let mut choices = Vec::new();
                if self.has_clue("delphi") {
                    choices.push(pchoice("apply-elenchus-gorgias", "반례 질문(산파술)으로 소피스트의 모순을 드러낸다", "Cross-examine the sophist with Socratic counterexamples"));
                }
                choices.push(pchoice("buy-sophist-tonic", "소피스트의 화려한 만병통치 궤변약을 산다", "Buy the sophist's flashy rhetoric tonic"));
                choices.push(pchoice("shout-over-sophist", "그냥 목소리를 크게 질러 제압한다", "Just shout louder than the sophist"));
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "agora_socrates".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "socrates".into(),
                    lines: vec![
                        pline("s3_socrates_open", "socrates", "소크라테스", "Socrates", "아테네의 등에", "Gadfly of Athens", "right",
                              "자네, 정말로 자기가 안다고 믿는가? 나는 내가 아무것도 모른다는 사실 하나만은 분명히 안다네.",
                              "Are you certain you truly know? One thing I know is that I know nothing."),
                    ],
                    choices,
                });
            }
            "apply-elenchus-gorgias" => {
                self.add_concept("elenchus");
                self.reward_solve(120, "K3");
                self.mark_scene_solved(3);
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "agora_solved".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "socrates".into(),
                    lines: vec![
                        pline("s3_gyeonyu_ask", "gyeonyu", "견유", "Gyeon-yu", "하운드 사설 탐정", "Noir Hound Detective", "left",
                              "화려한 궤변으로 진실을 파는 소피스트에게 반례를 던져, 스스로 모순을 깨닫게 만드는 산파술이군.",
                              "Asking pointed counterexamples until the sophist's own claim collapses—Socratic elenchus."),
                        pline("s3_socrates_praise", "socrates", "소크라테스", "Socrates", "아테네의 등에", "Gadfly of Athens", "right",
                              "바로 그것일세! 질문을 멈추지 않는 영혼만이 가짜 지혜를 꿰뚫어 볼 수 있지.",
                              "Precisely! Only an unceasing questioner pierces counterfeit wisdom."),
                        pline("s3_apo_quip", "apo", "아포", "Apo", "혼돈의 토끼 조수", "Chaotic Rabbit Partner", "left",
                              "질문에 질문으로 답하기... 나도 집세 독촉할 때 써먹어야겠다!",
                              "Answering questions with questions... totally using that on my landlord!"),
                    ],
                    choices: vec![],
                });
                self.check_ancient_part1_win();
            }
            "buy-sophist-tonic" => self.penalize("궤변 수용 오류", "sophist-rhetoric", "그럴듯한 수사에 속지 말고 정의의 일관성을 따져 물어야 해.", "Don't buy flashy rhetoric—test its logical consistency."),
            "shout-over-sophist" => self.penalize("위력 호소 오류", "ad-baculum", "목소리 크기가 아니라 반례와 논리로 모순을 밝혀야 해.", "Counterexamples expose falsehood, not volume."),

            // --- Scene 4: Plato's Cave ---
            "turn-prisoner-head" => {
                self.add_clue("turned-head");
                self.state.score += 20;
                self.state.last_outcome = "clue:turned-head".into();
                self.state.dialogue = vec![
                    d("견유", "detective", "벽에서 고개를 돌리니 비로소 뒤편의 모닥불과 인형 막대가 눈에 들어오는군.", "Turning away from the wall reveals the fire and puppet parapet behind."),
                ];
            }
            "inspect-cave-fire" => {
                self.add_clue("cave-fire");
                self.state.score += 20;
                self.state.last_outcome = "clue:cave-fire".into();
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "cave_fire_reveal".into(),
                    left_char: "apo".into(),
                    right_char: "plato".into(),
                    lines: vec![
                        pline("s4_apo_cave", "apo", "아포", "Apo", "혼돈의 토끼 조수", "Chaotic Rabbit Partner", "left",
                              "어, 진짜네! 벽에 비친 괴물이 알고 보니 횃불 앞 나무 인형 그림자였잖아!",
                              "Whoa, for real! The wall monsters were just wooden puppets in front of the fire!"),
                        pline("s4_plato_open", "plato", "플라톤", "Plato", "아카데미아의 철학자", "Philosopher of the Academy", "right",
                              "고개를 돌려보게. 평생 동굴 벽의 그림자만 본 자에겐, 그 어둠이 세상의 전부로 보인다네.",
                              "Turn your gaze. To those who know only wall shadows, darkness seems the entire world."),
                    ],
                    choices: if self.has_clue("turned-head") {
                        vec![
                            pchoice("ascend-to-sun-idea", "그림자를 넘어 동굴 밖 태양(이데아)으로 오른다", "Ascend past the fire to the Sun of Forms"),
                            pchoice("claim-fire-is-sun", "모닥불이 진짜 태양이라고 결론 내린다", "Conclude the campfire is the real Sun"),
                        ]
                    } else { vec![] },
                });
            }
            "talk-plato" => {
                self.state.last_outcome = "talk:plato".into();
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "cave_plato_talk".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "plato".into(),
                    lines: vec![
                        pline("s4_plato_open", "plato", "플라톤", "Plato", "아카데미아의 철학자", "Philosopher of the Academy", "right",
                              "고개를 돌려보게. 평생 동굴 벽의 그림자만 본 자에겐, 그 어둠이 세상의 전부로 보인다네.",
                              "Turn your gaze. To those who know only wall shadows, darkness seems the entire world."),
                    ],
                    choices: vec![
                        pchoice("worship-wall-shadows", "그림자야말로 유일한 현실입니다", "Wall shadows are the only reality"),
                        pchoice("claim-fire-is-sun", "동굴 안 모닥불이 진리의 태양입니다", "The cave fire itself is the true Sun"),
                    ],
                });
            }
            "ascend-to-sun-idea" => {
                self.add_concept("form-of-good");
                self.reward_solve(130, "K4");
                self.mark_scene_solved(4);
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "cave_solved".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "plato".into(),
                    lines: vec![
                        pline("s4_gyeonyu_solve", "gyeonyu", "견유", "Gyeon-yu", "하운드 사설 탐정", "Noir Hound Detective", "left",
                              "감각이 비추는 그림자를 넘어, 변치 않는 본질인 이데아와 태양을 향해 걸어 나가야 해.",
                              "Beyond sensory shadows lies the unchanging essence—the Forms illuminated by the Sun."),
                        pline("s4_plato_praise", "plato", "플라톤", "Plato", "아카데미아의 철학자", "Philosopher of the Academy", "right",
                              "동굴 밖의 빛은 처음엔 눈부시지만, 진정한 앎은 언제나 그 빛 너머에 있다네.",
                              "Sunlight dazzles at first, yet genuine knowledge always waits beyond the cave."),
                    ],
                    choices: vec![],
                });
                self.check_ancient_part1_win();
            }
            "worship-wall-shadows" => self.penalize("감각 환상 고착", "shadow-fixation", "그림자만 믿으면 진짜 원인을 영원히 놓쳐 버려.", "Clinging to shadows blinds you to reality."),
            "claim-fire-is-sun" => self.penalize("인공 광원 오인", "fire-mistaken-for-sun", "동굴 속 인공 불빛은 바깥 태양의 희미한 복제일 뿐이야.", "The cave fire is merely a dim copy of the outside Sun."),

            // --- Scene 5: Aristotle's Lyceum ---
            "talk-aristotle" => {
                self.state.last_outcome = "talk:aristotle".into();
                let choices = if !self.has_clue("final-cause") {
                    vec![
                        pchoice("identify-final-cause", "질료·형상·작용·목적의 4원인으로 조각상을 이해한다", "Analyze the statue via all Four Causes"),
                        pchoice("fallacy-only-marble", "조각상은 그저 대리석 재료 덩어리일 뿐이다", "It's nothing more than raw marble"),
                    ]
                } else {
                    vec![
                        pchoice("balance-golden-mean", "무모함과 비겁함 사이의 중용(용기)을 선택한다", "Choose Courage as the Golden Mean"),
                        pchoice("fallacy-recklessness", "무조건 돌진하는 무모함이 용기다", "Recklessness is true courage"),
                        pchoice("fallacy-cowardice", "모든 위험을 회피하는 것이 현명함이다", "Avoiding every risk is wisdom"),
                    ]
                };
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "lyceum_aristotle".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "aristotle".into(),
                    lines: vec![
                        pline("s5_aristotle_open", "aristotle", "아리스토텔레스", "Aristotle", "리케이온의 스승", "Master of the Lyceum", "right",
                              "대리석 덩어리만 보고는 조각상을 알 수 없지. 재료, 형태, 만든 이, 그리고 목적까지 네 원인을 보게.",
                              "Raw marble alone cannot explain a statue. Look to all four causes: material, form, maker, and purpose."),
                    ],
                    choices,
                });
            }
            "identify-final-cause" => {
                self.add_clue("final-cause");
                self.reward_solve(70, "K5");
                self.state.dialogue = vec![
                    d("견유", "detective", "질료·형상·작용·목적의 4원인이 갖춰져야 비로소 조각상이 완성되는군! 이제 가운데 황금 천칭을 맞춰 보자.", "Material, formal, efficient, and final cause—all four complete the statue. Now for the golden scales!"),
                ];
            }
            "balance-golden-mean" => {
                self.add_concept("telos-and-mean");
                self.reward_solve(90, "K6");
                self.mark_scene_solved(5);
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "lyceum_solved".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "aristotle".into(),
                    lines: vec![
                        pline("s5_gyeonyu_solve", "gyeonyu", "견유", "Gyeon-yu", "하운드 사설 탐정", "Noir Hound Detective", "left",
                              "용기란 무모함과 비겁함 사이의 적확한 균형, 즉 중용에서 완성되는 실천적 덕이군.",
                              "Courage is practical virtue balanced right at the Golden Mean between recklessness and cowardice."),
                        pline("s5_aristotle_praise", "aristotle", "아리스토텔레스", "Aristotle", "리케이온의 스승", "Master of the Lyceum", "right",
                              "정확하네. 이제 고대의 기둥들이 모두 세워졌으니, 아고라의 사유의 문이 열릴 걸세.",
                              "Exact. With the ancient pillars restored, the Gate of Reason in the Agora awakens."),
                        pline("s5_apo_gate", "apo", "아포", "Apo", "혼돈의 토끼 조수", "Chaotic Rabbit Partner", "left",
                              "오오, 아고라 저쪽 문에서 빛이 새어 나와! 고대 다음 시대엔 뭐가 기다릴까?",
                              "Ooh, light is pouring through the gate in the Agora! What waits beyond antiquity?"),
                    ],
                    choices: vec![],
                });
                self.check_ancient_part1_win();
            }
            "fallacy-only-marble" => self.penalize("질료 환원 오류", "material-reductionism", "재료만 보면 왜 만들어졌는지(목적인)를 놓치게 돼.", "Reducing to raw matter misses form and purpose."),
            "fallacy-recklessness" => self.penalize("지나침의 악덕(무모함)", "excess-recklessness", "과잉은 용기가 아니라 무모함이야.", "Excess is recklessness, not courage."),
            "fallacy-cowardice" => self.penalize("모자람의 악덕(비겁함)", "deficiency-cowardice", "결핍은 신중함이 아니라 비겁함이야.", "Deficiency is cowardice, not prudence."),

            // --- Global Ancient Evolution Chests ---
            "open-chest-16bit" => {
                self.state.max_unlocked_era = self.state.max_unlocked_era.max(Era::Bit16Scumm);
                self.state.era = self.effective_era_for_scene(self.state.scene_idx);
                self.state.evolved_count = self.state.evolved_count.max(3);
                self.state.chest_ready = false;
                self.state.score += 60;
                if self.state.difficulty == 0 { self.state.lucidity = self.state.max_lucidity; }
                self.state.last_outcome = "evolve:16bit-scumm".into();
                self.state.evolution_ceremony = Some(evolution_ceremony(Era::Bit16Scumm));
                self.state.events.push("evolve:16bit-scumm".into());
                self.refresh_chest_ready();
            }
            "open-chest-svga" => {
                self.state.max_unlocked_era = self.state.max_unlocked_era.max(Era::SvgaPainterly);
                self.state.evolved_count = self.state.evolved_count.max(4);
                self.state.chest_ready = false;
                self.state.score += 80;
                if self.state.difficulty == 0 { self.state.lucidity = self.state.max_lucidity; }
                self.state.last_outcome = "evolve:svga-painterly".into();
                self.enter_scene(6, 0.14);
                self.state.evolution_ceremony = Some(evolution_ceremony(Era::SvgaPainterly));
                self.state.events.push("evolve:svga-painterly".into());
            }

            // --- Scene 6: Ockham & Descartes Study ---
            "apply-ockham-razor" => {
                self.add_clue("ockham-done");
                self.add_concept("ockham-razor");
                self.reward_solve(90, "K7");
                self.state.dialogue = vec![
                    d("견유", "detective", "오컴의 면도날로 군더더기 가설을 싹 쳐냈어! 이제 난로 앞 밀랍을 방법적 회의 렌즈로 살펴보자.", "Ockham's razor sliced away excess entities! Now test the hearth wax with Methodic Doubt."),
                ];
            }
            "toggle-doubt-lens" => {
                self.add_clue("doubt-lens");
                self.state.lens_active = true;
                self.state.score += 30;
                self.state.last_outcome = "lens:doubt".into();
                self.state.dialogue = vec![
                    d("견유", "detective", "방법적 회의 렌즈 작동! 눈앞의 밀랍은 녹아 모양이 바뀌지만, 의심하는 나의 정신만은 선명하군.", "Methodic Doubt lens active! Melting wax shifts shape, yet the doubting mind remains undeniable."),
                ];
            }
            "talk-descartes" => {
                self.state.last_outcome = "talk:descartes".into();
                let mut choices = Vec::new();
                if !self.has_clue("ockham-done") {
                    choices.push(pchoice("apply-ockham-razor", "오컴의 면도날로 불필요한 가설부터 덜어낸다", "Trim unnecessary hypotheses with Ockham's Razor"));
                }
                if self.has_clue("ockham-done") && self.has_clue("doubt-lens") {
                    choices.push(pchoice("assert-cogito", "의심하고 있는 나의 사유, '코기토'만큼은 확실합니다!", "The doubting mind itself is certain: Cogito ergo sum!"));
                }
                choices.push(pchoice("fallacy-trust-melting-wax", "감각에 보이는 밀랍 모양을 그대로 믿겠습니다", "Trust the raw sensory appearance of wax"));
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "study_descartes".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "descartes".into(),
                    lines: vec![
                        pline("s6_descartes_open", "descartes", "데카르트", "Descartes", "근대 합리론의 아버지", "Father of Modern Rationalism", "right",
                              "감각도 꿈도 나를 속일 수 있지. 모든 것을 의심할 때, 끝내 의심할 수 없는 단 하나가 무엇인가?",
                              "Senses and dreams can both deceive. When you doubt everything, what single truth remains indubitable?"),
                    ],
                    choices,
                });
            }
            "assert-cogito" => {
                self.add_concept("cogito");
                self.reward_solve(130, "K8");
                self.mark_scene_solved(6);
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "study_solved".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "descartes".into(),
                    lines: vec![
                        pline("s6_gyeonyu_razor", "gyeonyu", "견유", "Gyeon-yu", "하운드 사설 탐정", "Noir Hound Detective", "left",
                              "불필요한 가설은 오컴의 면도날로 베어내고, 의심하고 있는 나 자신의 사유, 코기토만 남기는군.",
                              "Ockham's razor clears the clutter, leaving the one undeniable bedrock: the doubting Cogito."),
                        pline("s6_descartes_praise", "descartes", "데카르트", "Descartes", "근대 합리론의 아버지", "Father of Modern Rationalism", "right",
                              "나는 생각한다, 고로 존재한다. 의심의 끝에서 우리는 비로소 흔들리지 않는 주춧돌을 찾았네.",
                              "I think, therefore I am. At the bottom of doubt lies our unshakable foundation."),
                        pline("s6_apo_wax", "apo", "아포", "Apo", "혼돈의 토끼 조수", "Chaotic Rabbit Partner", "left",
                              "촛불에 녹은 밀랍을 눈으로만 믿으면 큰일 나겠네! 내 당근도 녹기 전에 챙겨야지.",
                              "Good thing I didn't trust melting wax by sight alone! Better guard my carrots too!"),
                    ],
                    choices: vec![],
                });
            }
            "fallacy-add-angels" => self.penalize("잉여 가설 증식", "unnecessary-entities", "오컴의 면도날 원칙에 어긋나. 설명에 필요 없는 존재는 쳐내야 해.", "Violates Ockham's razor: never multiply entities without necessity."),
            "fallacy-trust-melting-wax" => self.penalize("감각 맹신 오류", "naive-sensory-trust", "녹은 밀랍의 성질은 변해도 본질은 이성으로 파악하는 거야.", "Wax's sensory traits melt away; reason grasps its identity."),

            // --- Scene 7: Kant's Königsberg Walk ---
            "wear-kant-spectacles" => {
                self.add_clue("kant-spectacles");
                self.state.lens_active = true;
                self.state.score += 35;
                self.state.last_outcome = "lens:kant".into();
                self.state.dialogue = vec![
                    d("견유", "detective", "선험적 안경 착용! 시간과 공간이라는 이성의 틀이 밤하늘과 시계탑에 선명히 겹쳐 보이는군.", "A Priori spectacles on! Space and time frame every sensation cleanly."),
                ];
            }
            "talk-kant" => {
                self.state.last_outcome = "talk:kant".into();
                let mut choices = Vec::new();
                if self.has_clue("kant-spectacles") {
                    choices.push(pchoice("apply-categorical-imperative", "거짓 약속은 보편화할 수 없으므로 정언명령을 지킨다", "Uphold the Categorical Imperative against lying promises"));
                }
                choices.push(pchoice("fallacy-lying-promise-profit", "이익이 크면 거짓 약속도 괜찮다", "Allow lying promises when profitable"));
                choices.push(pchoice("fallacy-naive-realism", "물자체는 인식 틀 없이 맨눈으로 직접 보인다", "Claim we see things-in-themselves directly"));
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "kant_talk".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "kant".into(),
                    lines: vec![
                        pline("s7_kant_open", "kant", "칸트", "Kant", "쾨니히스베르크의 산책자", "Philosopher of Königsberg", "right",
                              "세상을 그대로 보는 게 아닐세. 인간의 이성이라는 안경이 시간과 공간의 질서를 부여하는 거지.",
                              "We never see raw things-in-themselves. Reason's a priori lenses structure space and time."),
                    ],
                    choices,
                });
            }
            "apply-categorical-imperative" => {
                self.add_concept("categorical-imperative");
                self.reward_solve(140, "K9");
                self.mark_scene_solved(7);
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "kant_solved".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "kant".into(),
                    lines: vec![
                        pline("s7_gyeonyu_solve", "gyeonyu", "견유", "Gyeon-yu", "하운드 사설 탐정", "Noir Hound Detective", "left",
                              "거짓 약속이 보편 법칙이 되면 신뢰 자체가 무너진다. 타인을 수단이 아닌 목적으로 대하는 정언명령이군.",
                              "Universalized lying destroys trust itself. Duty treats humanity always as an end, never merely a means."),
                        pline("s7_kant_praise", "kant", "칸트", "Kant", "쾨니히스베르크의 산책자", "Philosopher of Königsberg", "right",
                              "내 안의 도덕 법칙과 밤하늘의 별이 마침내 맞물렸군. 저 앞의 존재의 문을 열어보게.",
                              "The starry heavens above and moral law within align. Step toward the Door of Existence."),
                        pline("s7_apo_door", "apo", "아포", "Apo", "혼돈의 토끼 조수", "Chaotic Rabbit Partner", "left",
                              "잠깐, 저 문 너머는 공기가 완전 달라... 차원이 바뀌는 느낌이야!",
                              "Hold on, the air beyond that door feels totally different... like a whole new dimension!"),
                    ],
                    choices: vec![],
                });
            }
            "fallacy-lying-promise-profit" => self.penalize("보편화 모순 오류", "lying-promise-contradiction", "모두가 거짓 약속을 하면 약속이라는 제도 자체가 붕괴해.", "If everyone lied on promises, promising itself collapses."),
            "fallacy-naive-realism" => self.penalize("소박 실재론 오류", "naive-realism", "우리는 선험적 인식 형식을 거쳐 현상계를 경험하는 거야.", "Experience is always structured through a priori forms."),

            // --- Dimensional Leap into Real-Time 3D Modern Demo ---
            "open-chest-3d" => {
                self.state.max_unlocked_era = Era::WebGl3D;
                self.state.evolved_count = 5;
                self.state.chest_ready = false;
                self.state.score += 100;
                if self.state.difficulty == 0 { self.state.lucidity = self.state.max_lucidity; }
                self.state.last_outcome = "evolve:3d-webgl".into();
                self.enter_scene(8, 0.50);
                self.state.evolution_ceremony = Some(evolution_ceremony(Era::WebGl3D));
                self.state.events.push("evolve:3d-webgl".into());
            }

            // --- Scene 8: Modern Philosophy 3D Teaser ---
            "explore-3d-nietzsche" => {
                if !self.state.modern_monuments.iter().any(|m| m == "nietzsche") {
                    self.state.modern_monuments.push("nietzsche".into());
                }
                self.state.score += 45;
                self.state.last_outcome = "3d:nietzsche".into();
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "modern_nietzsche".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "nietzsche".into(),
                    lines: vec![
                        pline("s8_nietzsche", "nietzsche", "니체", "Nietzsche", "망치의 철학자", "Philosopher with a Hammer", "right",
                              "만약 네 삶이 영원히 똑같이 되풀이된다면, 너는 그 순간을 기꺼이 사랑할 수 있는가? 아모르 파티!",
                              "If this life recurred identically forever, could you joyfully embrace every instant? Amor Fati!"),
                    ],
                    choices: vec![],
                });
            }
            "explore-3d-wittgenstein" => {
                if !self.state.modern_monuments.iter().any(|m| m == "wittgenstein") {
                    self.state.modern_monuments.push("wittgenstein".into());
                }
                self.state.score += 45;
                self.state.last_outcome = "3d:wittgenstein".into();
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "modern_wittgenstein".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "wittgenstein".into(),
                    lines: vec![
                        pline("s8_wittgenstein", "wittgenstein", "비트겐슈타인", "Wittgenstein", "언어 게임의 탐구자", "Explorer of Language Games", "right",
                              "말할 수 없는 것에 대해서는 침묵해야 하네. 네가 밟고 올라온 사다리는, 다 오른 뒤 던져버리게.",
                              "Whereof one cannot speak, thereof one must be silent. Throw away the ladder after climbing it."),
                    ],
                    choices: vec![],
                });
            }
            "explore-3d-sartre" => {
                if !self.state.modern_monuments.iter().any(|m| m == "sartre") {
                    self.state.modern_monuments.push("sartre".into());
                }
                self.state.score += 45;
                self.state.last_outcome = "3d:sartre".into();
                let choices = if self.state.modern_monuments.len() >= 3 {
                    vec![
                        pchoice("affirm-existential-choice", "변명 대신 스스로의 선택과 자유를 선언한다", "Affirm authentic freedom and responsibility"),
                        pchoice("fallacy-bad-faith", "원래 이런 운명이라 어쩔 수 없었다고 변명한다", "Blame fixed fate (Bad Faith)"),
                    ]
                } else { vec![] };
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "modern_sartre".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "sartre".into(),
                    lines: vec![
                        pline("s8_sartre", "sartre", "사르트르", "Sartre", "실존주의 카페의 사상가", "Existentialist Thinker", "right",
                              "실존은 본질에 앞선다네. 인간은 자유롭도록 선고받았지. 변명 대신 네 선택으로 너를 정의하게.",
                              "Existence precedes essence. We are condemned to be free—define yourself by your choices."),
                    ],
                    choices,
                });
            }
            "affirm-existential-choice" => {
                self.add_concept("existential-choice");
                self.reward_solve(200, "K10");
                self.mark_scene_solved(8);
                self.state.status = GameStatus::Won;
                self.state.important_dialogue = Some(ImportantDialogue {
                    id: "grand_finale".into(),
                    left_char: "gyeonyu".into(),
                    right_char: "apo".into(),
                    lines: vec![
                        pline("s8_gyeonyu_finale", "gyeonyu", "견유", "Gyeon-yu", "하운드 사설 탐정", "Noir Hound Detective", "left",
                              "고대의 물에서 현대의 자유까지... 철학은 정답을 외우는 시험이 아니라, 스스로 질문을 살아내는 여정이었군.",
                              "From ancient water to modern freedom—philosophy isn't memorizing answers, it's living the questions."),
                        pline("s8_apo_finale", "apo", "아포", "Apo", "혼돈의 토끼 조수", "Chaotic Rabbit Partner", "right",
                              "사건 해결! 다음엔 어떤 시대로 가볼까, 탐정 양반? 우리 아포리아 탐정단은 아직 끝나지 않았어!",
                              "Case closed! Which era next, detective? The Aporia Detectives are just getting started!"),
                    ],
                    choices: vec![],
                });
                self.state.events.push("status:won".into());
            }
            "fallacy-bad-faith" => self.penalize("자기기만(Bad Faith)", "bad-faith", "환경과 본질 핑계 뒤에 숨는 건 자유를 외면하는 자기기만이야.", "Hiding behind fixed excuses is Sartre's bad faith."),

            "ponder-wait" => {
                let hes_turn = if self.state.difficulty == 0 {
                    if self.state.scenario == Scenario::FullEvolution { 235 } else { 124 }
                } else { 55 };
                if self.state.turn >= hes_turn {
                    self.penalize("탐구 정체 오류", "hesitation-timeout", "너무 오래 망설여서 사건의 실마리가 식어 버렸어.", "Hesitating too long dulled the trail.");
                } else {
                    self.state.last_outcome = "idle:ponder".into();
                    let meta = &SCENES[self.state.scene_idx];
                    self.state.dialogue = vec![
                        d("견유", "detective", meta.goal_ko, meta.goal_en),
                    ];
                }
            }
            _ => return false,
        }

        true
    }

    fn check_ancient_part1_win(&mut self) {
        if self.state.scenario == Scenario::AncientPart1 && self.ancient_coast_solved_count() >= 4 {
            self.state.status = GameStatus::Won;
            self.state.events.push("status:won".into());
        }
    }

    pub fn observe(&self) -> PublicObservation {
        let meta = &SCENES[self.state.scene_idx];
        PublicObservation {
            scenario: self.state.scenario.as_str().into(),
            difficulty: self.state.difficulty,
            scene_id: self.state.scene_id.clone(),
            scene_index: self.state.scene_idx,
            era: self.state.era.id_str().into(),
            part: match self.state.part {
                Part::Prologue => "prologue",
                Part::Ancient => "ancient",
                Part::Bridge => "bridge",
                Part::ModernDemo => "modern-demo",
            }.into(),
            turn: self.state.turn,
            lucidity: self.state.lucidity,
            max_lucidity: self.state.max_lucidity,
            score: self.state.score,
            status: match self.state.status {
                GameStatus::Playing => "playing",
                GameStatus::Won => "won",
                GameStatus::Lost => "lost",
            }.into(),
            chest_ready: self.state.chest_ready,
            lens_active: self.state.lens_active,
            clue_count: self.state.discovered.len(),
            discovered: self.state.discovered.clone(),
            inventory: self.state.inventory.clone(),
            modern_monuments: self.state.modern_monuments.clone(),
            active_prompt_topic: meta.topic.into(),
            current_variant: self.state.scene_variants.get(self.state.scene_idx).copied().unwrap_or(0),
            legal_action_ids: self.legal_actions().into_iter().map(|a| a.id).collect(),
        }
    }

    pub fn action_tags(&self, action_id: &str) -> Vec<String> {
        let mut tags = Vec::new();
        if let Some(a) = self.legal_actions().into_iter().find(|x| x.id == action_id) {
            if let Some(r) = a.rule_id {
                if a.kind == ActionKind::Solve {
                    tags.push(format!("{}:follow", r));
                } else if a.kind == ActionKind::Fallacy {
                    tags.push(format!("{}:violate", r));
                }
            }
        }
        tags.push(format!("content:{}", self.state.scene_id));
        tags
    }

    pub fn cast_actors(&self) -> Vec<CastActor> {
        let meta = &SCENES[self.state.scene_idx];
        vec![
            CastActor {
                id: "gyeonyu".into(),
                role: "player".into(),
                name_ko: "견유".into(),
                name_en: "Gyeon-yu".into(),
                x: self.state.duo_x,
                y: self.state.duo_y,
                height_px: 136.0,
                pose: self.state.last_action_id.clone(),
                pose_rev: self.state.pose_rev,
                last_action: self.state.last_action_id.clone(),
            },
            CastActor {
                id: "apo".into(),
                role: "partner".into(),
                name_ko: "아포".into(),
                name_en: "Apo".into(),
                x: (self.state.duo_x - 0.08 * self.state.facing as f32).clamp(0.06, 0.94),
                y: (self.state.duo_y + 0.03).clamp(0.68, 0.92),
                height_px: 108.0,
                pose: "follow".into(),
                pose_rev: self.state.pose_rev,
                last_action: self.state.last_action_id.clone(),
            },
            CastActor {
                id: meta.philosopher_id.into(),
                role: "npc".into(),
                name_ko: meta.philosopher_ko.into(),
                name_en: meta.philosopher_en.into(),
                x: 0.68,
                y: 0.68,
                height_px: 132.0,
                pose: "idle".into(),
                pose_rev: self.state.pose_rev,
                last_action: self.state.last_action_id.clone(),
            },
        ]
    }

    pub fn progress(&self) -> f32 {
        if self.state.status == GameStatus::Won {
            return 1.0;
        }
        let target = match self.state.scenario {
            Scenario::FullEvolution => 9.0,
            Scenario::AncientPart1 => 6.0,
            Scenario::ModernDemo => 4.0,
        };
        let done = if self.state.scenario == Scenario::ModernDemo {
            self.state.modern_monuments.len() as f32
        } else {
            self.state.solved_scenes.len() as f32
        };
        (done / target).clamp(0.0, 0.99)
    }

    pub fn hit_test_2d(&self, nx: f32, ny: f32) -> Option<String> {
        for a in self.legal_actions() {
            if a.kind == ActionKind::Idle {
                continue;
            }
            if (nx - a.x).abs() <= a.w * 0.5 && (ny - a.y).abs() <= a.h * 0.5 {
                return Some(a.id);
            }
        }
        None
    }

    pub fn snapshot_json(&self) -> String {
        serde_json::to_string(&self.state).unwrap_or_else(|_| "{}".to_string())
    }

    pub fn restore_json(&mut self, snap: &str) -> bool {
        if let Ok(st) = serde_json::from_str::<GameState>(snap) {
            self.state = st;
            true
        } else {
            false
        }
    }
}
