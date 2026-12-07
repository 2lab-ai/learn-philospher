use crate::content::{d, evolution_ceremony, intro_dialogue, SCENES};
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
        let mut variants = Vec::with_capacity(8);
        for _ in 0..8 {
            let v = (next_rand(&mut rng_state) * 3.0).floor() as u8;
            variants.push(v);
        }

        let diff = difficulty.min(2);
        let max_lucidity = match diff {
            0 => 9,
            1 => 5,
            _ => 3,
        };

        let (start_scene, start_era, max_unlocked, initial_inv) = match scenario {
            Scenario::FullEvolution | Scenario::AncientPart1 => {
                (0usize, Era::Bit8Bw, Era::Bit8Bw, vec![])
            }
            Scenario::ModernDemo => (
                7usize,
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
            active_verb: Verb::Look,
            selected_concept: None,
            lens_active: false,
            chest_ready: false,
            evolved_count: start_era.index(),
            duo_x: 0.22,
            duo_y: 0.72,
            pose_rev: 1,
            last_action_id: "start".to_string(),
            last_outcome: "ready".to_string(),
            loss_cause: None,
            discovered: Vec::new(),
            inventory: initial_inv,
            solved_scenes: Vec::new(),
            dialogue: intro,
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
        let next = if self.state.era < Era::Bit16Scumm {
            match self.state.active_verb {
                Verb::Look => Verb::Talk,
                _ => Verb::Look,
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

    /// Allow revisiting any already-unlocked era/scene from the Evoland Era Jump bar (for exploration/replay).
    pub fn jump_to_scene(&mut self, target_scene: usize) -> bool {
        if target_scene >= SCENES.len() {
            return false;
        }
        let target_era = SCENES[target_scene].era;
        // Players can always jump to any unlocked era or jump directly to Modern 3D teaser demo!
        if target_era > self.state.max_unlocked_era && target_scene != 7 {
            return false;
        }
        if target_scene == 7 && self.state.max_unlocked_era < Era::WebGl3D {
            self.state.max_unlocked_era = Era::WebGl3D;
        }
        self.enter_scene(target_scene);
        true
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

    fn mark_scene_solved(&mut self, idx: usize) {
        if !self.state.solved_scenes.contains(&idx) {
            self.state.solved_scenes.push(idx);
            if self.state.difficulty == 0 {
                let heal = if idx >= 4 { 3 } else { 2 };
                self.state.lucidity = (self.state.lucidity + heal).min(self.state.max_lucidity);
            }
        }
    }

    fn enter_scene(&mut self, next_idx: usize) {
        let meta = &SCENES[next_idx];
        self.state.scene_idx = next_idx;
        self.state.scene_id = meta.id.to_string();
        self.state.part = meta.part;
        self.state.era = meta.era;
        if meta.era > self.state.max_unlocked_era {
            self.state.max_unlocked_era = meta.era;
        }
        self.state.chest_ready = false;
        self.state.lens_active = false;
        self.state.duo_x = 0.20;
        self.state.duo_y = 0.72;
        self.state.pose_rev += 1;
        let variant = self.state.scene_variants.get(next_idx).copied().unwrap_or(0);
        self.state.dialogue = intro_dialogue(next_idx, variant);
        self.state.rule_note_ko = meta.goal_ko.to_string();
        self.state.rule_note_en = meta.goal_en.to_string();
        self.state.events.push(format!("scene:{}", meta.id));
        self.record_content(meta.id);
    }

    fn apply_fallacy(&mut self, cause_ko: &str, cause_en: &str, lines: Vec<DialogueEntry>) {
        self.state.lucidity = (self.state.lucidity - 1).max(0);
        self.state.score = (self.state.score - 2).max(0);
        self.state.rule_violations += 1;
        self.state.last_outcome = "fallacy".to_string();
        self.state.dialogue = lines;
        self.state.rule_note_ko = format!("⚠️ 철학적 오류 (이성 -1): {}", cause_ko);
        self.state.rule_note_en = format!("⚠️ Philosophical fallacy (Lucidity -1): {}", cause_en);
        self.state.events.push("fallacy".to_string());

        if self.state.lucidity <= 0 {
            self.state.status = GameStatus::Lost;
            self.state.loss_cause = Some(cause_ko.to_string());
            self.state.events.push("lost:aporia-overload".to_string());
            self.state.dialogue.push(d(
                "아포",
                "rabbit",
                "으악! 내 머릿속이 궤변으로 과열됐어! 견유, 이성 게이지가 바닥났다고!",
                "Gah! My brain overheated from sophistry! Gyeonyu, Lucidity hit zero!",
            ));
            self.state.dialogue.push(d(
                "견유",
                "dog",
                "괜찮아 아포. 철학은 틀려봐야 진짜로 배우는 법이지. 처음부터 다시 수사하자.",
                "Relax, Apo. Philosophy starts when your first answer breaks. Let's retry.",
            ));
        }
    }

    pub fn legal_actions(&self) -> Vec<LegalAction> {
        if self.state.status != GameStatus::Playing {
            return vec![];
        }
        let diff = self.state.difficulty;
        let mut acts: Vec<LegalAction> = Vec::new();

        match self.state.scene_idx {
            // Scene 0: Miletus Harbor (8-bit B&W, Thales, K1)
            0 => {
                if !self.state.chest_ready {
                    if !self.has_clue("miletus-sea") {
                        acts.push(act(
                            "inspect-sea",
                            "부두 바다 살피기",
                            "Inspect harbor sea",
                            "inspect",
                            ActionKind::Inspect,
                            "sea",
                            0.18,
                            0.62,
                            0.18,
                            0.20,
                            None,
                            Verb::Look,
                        ));
                    }
                    if !self.has_clue("miletus-steam") {
                        acts.push(act(
                            "inspect-steam",
                            "끓는 솥 증기 살피기",
                            "Inspect boiling steam",
                            "inspect",
                            ActionKind::Inspect,
                            "steam",
                            0.44,
                            0.50,
                            0.14,
                            0.18,
                            None,
                            Verb::Look,
                        ));
                    }
                    if !self.has_clue("miletus-ice") {
                        acts.push(act(
                            "inspect-ice",
                            "선원의 얼음 살피기",
                            "Inspect sailor's ice",
                            "inspect",
                            ActionKind::Inspect,
                            "ice",
                            0.36,
                            0.68,
                            0.14,
                            0.16,
                            None,
                            Verb::Look,
                        ));
                    }
                    if self.has_clue("miletus-sea")
                        && self.has_clue("miletus-steam")
                        && self.has_clue("miletus-ice")
                    {
                        acts.push(act(
                            "propose-arche-water",
                            "탈레스에게 '만물의 근원은 물' 제시",
                            "Present 'Arche is Water' to Thales",
                            "solve",
                            ActionKind::Solve,
                            "thales",
                            0.68,
                            0.46,
                            0.18,
                            0.28,
                            Some("K1"),
                            Verb::Apply,
                        ));
                    } else {
                        acts.push(act(
                            "talk-thales",
                            "우물 속 탈레스와 대화",
                            "Talk to Thales in the well",
                            "talk",
                            ActionKind::Talk,
                            "thales",
                            0.68,
                            0.46,
                            0.18,
                            0.28,
                            None,
                            Verb::Talk,
                        ));
                    }
                    acts.push(act(
                        "claim-poseidon-myth",
                        "포세이돈 신화로 파도 설명 (신화적 오류)",
                        "Blame Poseidon's wrath (Mythos fallacy)",
                        "fallacy",
                        ActionKind::Fallacy,
                        "shrine",
                        0.84,
                        0.36,
                        0.13,
                        0.22,
                        Some("K1"),
                        Verb::Talk,
                    ));
                    if diff >= 1 {
                        acts.push(act(
                            "claim-random-magic",
                            "원인 없는 우연이라 주장 (반자연 오류)",
                            "Claim events have no principle (Randomness fallacy)",
                            "fallacy",
                            ActionKind::Fallacy,
                            "well-rim",
                            0.57,
                            0.62,
                            0.11,
                            0.14,
                            Some("K1"),
                            Verb::Talk,
                        ));
                    }
                } else {
                    acts.push(act(
                        "open-chest-color",
                        "진화의 궤 #1 열기 [8비트 컬러 해금!]",
                        "Open Evolution Chest #1 [Unlock 8-Bit Color!]",
                        "chest",
                        ActionKind::Chest,
                        "chest1",
                        0.50,
                        0.66,
                        0.16,
                        0.18,
                        None,
                        Verb::Apply,
                    ));
                }
            }

            // Scene 1: Ephesus River & Elea Gate (8-bit Color, Heraclitus & Parmenides, K2)
            1 => {
                if !self.state.chest_ready {
                    if !self.has_clue("heraclitus-flux") {
                        acts.push(act(
                            "inspect-heraclitus-river",
                            "헤라클레이토스의 흐르는 강 조사",
                            "Inspect Heraclitus's flowing river",
                            "inspect",
                            ActionKind::Inspect,
                            "river",
                            0.16,
                            0.58,
                            0.20,
                            0.24,
                            None,
                            Verb::Look,
                        ));
                    }
                    if !self.has_clue("parmenides-being") {
                        acts.push(act(
                            "inspect-parmenides-sphere",
                            "파르메니데스의 부동의 구 조사",
                            "Inspect Parmenides's unchanging sphere",
                            "inspect",
                            ActionKind::Inspect,
                            "sphere",
                            0.76,
                            0.44,
                            0.18,
                            0.26,
                            None,
                            Verb::Look,
                        ));
                    }
                    if self.has_clue("heraclitus-flux") && self.has_clue("parmenides-being") {
                        acts.push(act(
                            "resolve-ferryman-dialectic",
                            "뱃사공에게 '현상은 유전, 법칙은 불변' 제시",
                            "Synthesize Flux & Logos for the ferryman",
                            "solve",
                            ActionKind::Solve,
                            "ferryman",
                            0.46,
                            0.50,
                            0.18,
                            0.26,
                            Some("K2"),
                            Verb::Apply,
                        ));
                    }
                    acts.push(act(
                        "fallacy-deny-motion",
                        "움직임은 착시니 노를 젓지 말라 (극단적 부동)",
                        "Refuse to row since motion is impossible",
                        "fallacy",
                        ActionKind::Fallacy,
                        "gate",
                        0.76,
                        0.72,
                        0.16,
                        0.16,
                        Some("K2"),
                        Verb::Talk,
                    ));
                    if diff >= 1 {
                        acts.push(act(
                            "fallacy-chaos-flux",
                            "강도 배도 매초 남이니 계약 무효 (극단적 유전)",
                            "Claim no identity persists at all",
                            "fallacy",
                            ActionKind::Fallacy,
                            "brazier",
                            0.18,
                            0.36,
                            0.15,
                            0.18,
                            Some("K2"),
                            Verb::Talk,
                        ));
                    }
                } else {
                    acts.push(act(
                        "open-chest-16bit",
                        "진화의 궤 #2 열기 [16비트 포인트앤클릭 해금!]",
                        "Open Evolution Chest #2 [Unlock 16-Bit Point-and-Click!]",
                        "chest",
                        ActionKind::Chest,
                        "chest2",
                        0.50,
                        0.68,
                        0.16,
                        0.18,
                        None,
                        Verb::Apply,
                    ));
                }
            }

            // Scene 2: Athenian Agora (16-bit VGA, Socrates & Gorgias, K3)
            2 => {
                if !self.has_clue("delphi-inscription") {
                    acts.push(act(
                        "inspect-delphi-pillar",
                        "델포이 신탁 기둥 살피기 ('너 자신을 알라')",
                        "Inspect Delphi Pillar ('Know Thyself')",
                        "inspect",
                        ActionKind::Inspect,
                        "pillar",
                        0.16,
                        0.40,
                        0.14,
                        0.32,
                        None,
                        Verb::Look,
                    ));
                }
                if !self.has_clue("socrates-elenchus") {
                    acts.push(act(
                        "talk-socrates",
                        "소크라테스에게 산파술(엘렌코스) 배우기",
                        "Learn Socratic Elenchus from Socrates",
                        "talk",
                        ActionKind::Talk,
                        "socrates",
                        0.42,
                        0.52,
                        0.16,
                        0.28,
                        None,
                        Verb::Talk,
                    ));
                }
                if self.has_clue("socrates-elenchus") {
                    acts.push(act(
                        "apply-elenchus-gorgias",
                        "[산파술] 고르기아스의 '강자도 실수한다' 모순 반문",
                        "[Elenchus] Ask Gorgias: can the strong err against their own good?",
                        "solve",
                        ActionKind::Solve,
                        "gorgias",
                        0.72,
                        0.46,
                        0.20,
                        0.32,
                        Some("K3"),
                        Verb::Apply,
                    ));
                }
                acts.push(act(
                    "buy-sophist-tonic",
                    "고르기아스의 '무조건 이기는 물약' 구매 (궤변 오류)",
                    "Buy Gorgias's 'Win-Every-Debate Tonic' (Sophistry)",
                    "fallacy",
                    ActionKind::Fallacy,
                    "booth",
                    0.72,
                    0.76,
                    0.18,
                    0.14,
                    Some("K3"),
                    Verb::Apply,
                ));
                if diff >= 1 {
                    acts.push(act(
                        "shout-over-sophist",
                        "아포식 고함으로 상대 입 막기 (힘의 호소 오류)",
                        "Out-shout the Sophist instead of questioning",
                        "fallacy",
                        ActionKind::Fallacy,
                        "agora-crowd",
                        0.58,
                        0.66,
                        0.12,
                        0.16,
                        Some("K3"),
                        Verb::Talk,
                    ));
                }
            }

            // Scene 3: Plato's Cave (16-bit VGA Dynamic Torchlight, K4)
            3 => {
                if !self.has_clue("cave-turn-prisoner") {
                    acts.push(act(
                        "turn-prisoner-head",
                        "죄수의 사슬을 풀고 뒤를 돌아보게 하기",
                        "Unchain the prisoner and turn him around",
                        "talk",
                        ActionKind::Talk,
                        "prisoner",
                        0.32,
                        0.62,
                        0.16,
                        0.24,
                        None,
                        Verb::Talk,
                    ));
                }
                if self.has_clue("cave-turn-prisoner") && !self.has_clue("cave-fire-puppets") {
                    acts.push(act(
                        "inspect-cave-fire",
                        "뒤편 모닥불과 그림자 인형술사 조사",
                        "Inspect the fire and shadow puppeteers behind",
                        "inspect",
                        ActionKind::Inspect,
                        "fire",
                        0.56,
                        0.56,
                        0.16,
                        0.24,
                        None,
                        Verb::Look,
                    ));
                }
                if self.has_clue("cave-fire-puppets") {
                    acts.push(act(
                        "ascend-to-sun-idea",
                        "동굴 밖 [이데아의 태양]으로 나아가기",
                        "Ascend outside toward the [Sun of the Good]",
                        "solve",
                        ActionKind::Solve,
                        "sun-exit",
                        0.82,
                        0.26,
                        0.16,
                        0.34,
                        Some("K4"),
                        Verb::Walk,
                    ));
                }
                acts.push(act(
                    "worship-wall-shadows",
                    "벽의 그림자 크기만 재며 실재라 단정 (감각 고착)",
                    "Measure wall shadows and call them ultimate reality",
                    "fallacy",
                    ActionKind::Fallacy,
                    "shadows",
                    0.14,
                    0.42,
                    0.18,
                    0.30,
                    Some("K4"),
                    Verb::Look,
                ));
                if diff >= 1 {
                    acts.push(act(
                        "claim-fire-is-sun",
                        "동굴 안 모닥불이 최종 진리라 멈추기 (불완전 깨달음)",
                        "Stop at the cave fire and ignore the sunlit world",
                        "fallacy",
                        ActionKind::Fallacy,
                        "cave-wall",
                        0.56,
                        0.34,
                        0.14,
                        0.16,
                        Some("K4"),
                        Verb::Apply,
                    ));
                }
            }

            // Scene 4: Aristotle's Lyceum (16-bit Part 1 Finale, K5 & K6)
            4 => {
                if !self.state.chest_ready {
                    if !self.has_clue("aristotle-telos") {
                        acts.push(act(
                            "identify-final-cause",
                            "대리석 조각상의 궁극 원인 [목적인(텔로스)] 지목",
                            "Identify the statue's Final Cause (Telos)",
                            "solve",
                            ActionKind::Solve,
                            "statue",
                            0.22,
                            0.46,
                            0.18,
                            0.36,
                            Some("K6"),
                            Verb::Look,
                        ));
                        acts.push(act(
                            "fallacy-only-marble",
                            "조각상은 그저 대리석 덩어리(질료인)일 뿐이라 주장",
                            "Claim the statue is nothing but marble (Material Cause only)",
                            "fallacy",
                            ActionKind::Fallacy,
                            "marble-scrap",
                            0.22,
                            0.82,
                            0.16,
                            0.12,
                            Some("K6"),
                            Verb::Talk,
                        ));
                    }
                    if !self.has_clue("aristotle-mean") {
                        acts.push(act(
                            "balance-golden-mean",
                            "황금 저울을 비겁과 만용 사이 [용기(중용)]로 맞추기",
                            "Balance the Golden Scale at [Courage (Golden Mean)]",
                            "solve",
                            ActionKind::Solve,
                            "scale",
                            0.52,
                            0.48,
                            0.20,
                            0.28,
                            Some("K5"),
                            Verb::Apply,
                        ));
                        acts.push(act(
                            "fallacy-recklessness",
                            "무조건 돌격하는 [만용(과잉)]이 진짜 용기라 선택",
                            "Choose [Recklessness (Excess)] as true bravery",
                            "fallacy",
                            ActionKind::Fallacy,
                            "excess-weight",
                            0.64,
                            0.74,
                            0.14,
                            0.14,
                            Some("K5"),
                            Verb::Apply,
                        ));
                        if diff >= 1 {
                            acts.push(act(
                                "fallacy-cowardice",
                                "위험을 무조건 피하는 [비겁(결핍)]을 지혜라 선택",
                                "Choose [Cowardice (Deficiency)] as prudence",
                                "fallacy",
                                ActionKind::Fallacy,
                                "defect-weight",
                                0.42,
                                0.74,
                                0.14,
                                0.14,
                                Some("K5"),
                                Verb::Apply,
                            ));
                        }
                    }
                } else {
                    acts.push(act(
                        "open-chest-svga",
                        if self.state.scenario == Scenario::AncientPart1 {
                            "진화의 궤 #3 열기 [파트 1 고대 철학 완결!]"
                        } else {
                            "진화의 궤 #3 열기 [SVGA 근대회화 해금 → 파트 2!]"
                        },
                        if self.state.scenario == Scenario::AncientPart1 {
                            "Open Evolution Chest #3 [Complete Part 1 Ancient!]"
                        } else {
                            "Open Evolution Chest #3 [Unlock SVGA Painterly → Part 2!]"
                        },
                        "chest",
                        ActionKind::Chest,
                        "chest3",
                        0.52,
                        0.66,
                        0.16,
                        0.18,
                        None,
                        Verb::Apply,
                    ));
                }
            }

            // Scene 5: Ockham & Descartes Study (Part 2 Bridge, SVGA Painterly, K7 & K8)
            5 => {
                if !self.has_clue("ockham-shaved") {
                    acts.push(act(
                        "apply-ockham-razor",
                        "[오컴의 면도날] 불필요한 천사 17명 가설 제거",
                        "[Ockham's Razor] Shave away the 17 invisible angels",
                        "solve",
                        ActionKind::Solve,
                        "angel-machine",
                        0.22,
                        0.46,
                        0.20,
                        0.32,
                        Some("K7"),
                        Verb::Apply,
                    ));
                    acts.push(act(
                        "fallacy-add-angels",
                        "설명이 안 되니 투명 천사를 3명 더 추가 (과잉 가설)",
                        "Add 3 more invisible angels to patch the theory",
                        "fallacy",
                        ActionKind::Fallacy,
                        "angel-scroll",
                        0.22,
                        0.80,
                        0.16,
                        0.12,
                        Some("K7"),
                        Verb::Apply,
                    ));
                }
                if !self.state.lens_active {
                    acts.push(act(
                        "toggle-doubt-lens",
                        "[방법적 회의] 렌즈 켜기 — 밀랍과 착시 거울 의심",
                        "Activate [Methodic Doubt] lens — test wax & mirror",
                        "lens",
                        ActionKind::Lens,
                        "wax-candle",
                        0.50,
                        0.56,
                        0.16,
                        0.22,
                        None,
                        Verb::Look,
                    ));
                } else {
                    acts.push(act(
                        "assert-cogito",
                        "악마에게 반격: '의심하는 나(코기토)는 존재한다!'",
                        "Counter the Demon: 'I doubt, therefore I exist (Cogito)!'",
                        "solve",
                        ActionKind::Solve,
                        "descartes",
                        0.74,
                        0.48,
                        0.18,
                        0.32,
                        Some("K8"),
                        Verb::Talk,
                    ));
                }
                acts.push(act(
                    "fallacy-trust-melting-wax",
                    "눈에 보이는 밀랍 모양이 절대 진리라 맹신 (감각 독단)",
                    "Trust the melting wax's sensory shape blindly",
                    "fallacy",
                    ActionKind::Fallacy,
                    "mirror",
                    0.52,
                    0.30,
                    0.16,
                    0.20,
                    Some("K8"),
                    Verb::Look,
                ));
            }

            // Scene 6: Kant's Königsberg Clocktower (Part 2 Modern Bridge, SVGA Painterly, K9)
            6 => {
                if !self.state.chest_ready {
                    if !self.has_clue("kant-spectacles") {
                        acts.push(act(
                            "wear-kant-spectacles",
                            "[인식의 색안경] 착용 — 현상과 물자체 구분 체험",
                            "Put on [A Priori Spectacles] — see Phenomenon vs Noumenon",
                            "lens",
                            ActionKind::Lens,
                            "spectacles",
                            0.24,
                            0.52,
                            0.18,
                            0.24,
                            None,
                            Verb::Apply,
                        ));
                    }
                    if self.has_clue("kant-spectacles") {
                        acts.push(act(
                            "apply-categorical-imperative",
                            "상인에게 [정언명령] 적용 — 거짓 약속은 보편화 시 붕괴",
                            "Apply [Categorical Imperative] — universalized lying destroys promises",
                            "solve",
                            ActionKind::Solve,
                            "merchant",
                            0.52,
                            0.54,
                            0.18,
                            0.28,
                            Some("K9"),
                            Verb::Apply,
                        ));
                    }
                    acts.push(act(
                        "fallacy-lying-promise-profit",
                        "안 들키면 이익이니 거짓 약속 승인 (가언명령 오류)",
                        "Approve lying promise if it brings profit (Hypothetical fallacy)",
                        "fallacy",
                        ActionKind::Fallacy,
                        "coin-bag",
                        0.52,
                        0.82,
                        0.16,
                        0.12,
                        Some("K9"),
                        Verb::Talk,
                    ));
                    if diff >= 1 {
                        acts.push(act(
                            "fallacy-naive-realism",
                            "인식 틀 없이 물자체를 맨눈으로 본다 주장 (소박 실재론)",
                            "Claim bare eyes directly grasp Things-in-Themselves",
                            "fallacy",
                            ActionKind::Fallacy,
                            "clocktower",
                            0.74,
                            0.26,
                            0.16,
                            0.26,
                            Some("K9"),
                            Verb::Look,
                        ));
                    }
                } else {
                    acts.push(act(
                        "open-chest-3d",
                        "진화의 궤 #4 열기 [실시간 3D 모던 철학 데모 해금!!]",
                        "Open Evolution Chest #4 [Unlock Real-Time 3D Modern Demo!!]",
                        "chest",
                        ActionKind::Chest,
                        "chest4",
                        0.50,
                        0.66,
                        0.18,
                        0.20,
                        None,
                        Verb::Apply,
                    ));
                }
            }

            // Scene 7: Modern Philosophy 3D Teaser Demo (Era 4: WebGL2 3D, K10)
            _ => {
                if !self.state.modern_monuments.iter().any(|m| m == "nietzsche") {
                    acts.push(act(
                        "explore-3d-nietzsche",
                        "[3D 클릭] 니체의 영원회귀 모래시계 & 망치",
                        "[3D Click] Nietzsche's Eternal Recurrence Hourglass",
                        "inspect",
                        ActionKind::Inspect,
                        "monument-nietzsche",
                        0.22,
                        0.48,
                        0.18,
                        0.32,
                        None,
                        Verb::Look,
                    ));
                }
                if !self
                    .state
                    .modern_monuments
                    .iter()
                    .any(|m| m == "wittgenstein")
                {
                    acts.push(act(
                        "explore-3d-wittgenstein",
                        "[3D 클릭] 비트겐슈타인의 사다리 & 오리-토끼 큐브",
                        "[3D Click] Wittgenstein's Ladder & Duck-Rabbit Cube",
                        "inspect",
                        ActionKind::Inspect,
                        "monument-wittgenstein",
                        0.50,
                        0.44,
                        0.18,
                        0.32,
                        None,
                        Verb::Look,
                    ));
                }
                if !self.state.modern_monuments.iter().any(|m| m == "sartre") {
                    acts.push(act(
                        "explore-3d-sartre",
                        "[3D 클릭] 사르트르의 빈 카페 의자 & 거울",
                        "[3D Click] Sartre's Empty Café Chair & Mirror",
                        "inspect",
                        ActionKind::Inspect,
                        "monument-sartre",
                        0.78,
                        0.48,
                        0.18,
                        0.32,
                        None,
                        Verb::Talk,
                    ));
                }
                if self.state.modern_monuments.len() >= 3 {
                    acts.push(act(
                        "affirm-existential-choice",
                        "[실존 선언] 정해진 본질 대신 나의 선택으로 나를 규정한다!",
                        "[Existential Choice] Existence precedes essence — claim your freedom!",
                        "solve",
                        ActionKind::Solve,
                        "spark-center",
                        0.50,
                        0.52,
                        0.20,
                        0.28,
                        Some("K10"),
                        Verb::Apply,
                    ));
                }
                acts.push(act(
                    "fallacy-bad-faith",
                    "나는 원래 이런 운명(본질)이라 어쩔 수 없다 변명 (자기기만)",
                    "Excuse inaction by fixed predetermined essence (Bad Faith)",
                    "fallacy",
                    ActionKind::Fallacy,
                    "mirror-shadow",
                    0.78,
                    0.78,
                    0.16,
                    0.14,
                    Some("K10"),
                    Verb::Talk,
                ));
            }
        }

        // Game-Anything contract requires exactly one idle action while playing.
        acts.push(LegalAction {
            id: "ponder-wait".to_string(),
            label_ko: "잠시 사색하기 (힌트 듣기)".to_string(),
            label_en: "Ponder & hear duo hint".to_string(),
            action_type: "idle".to_string(),
            kind: ActionKind::Idle,
            hotspot_id: "duo".to_string(),
            x: self.state.duo_x,
            y: self.state.duo_y,
            w: 0.14,
            h: 0.18,
            idle: Some(true),
            rule_id: None,
            recommended_verb: Verb::Walk,
        });

        acts
    }

    pub fn action_tags(&self, action_id: &str) -> Vec<String> {
        let mut tags = Vec::new();
        let legal = self.legal_actions();
        if let Some(a) = legal.into_iter().find(|x| x.id == action_id) {
            if let Some(rule) = a.rule_id {
                match a.kind {
                    ActionKind::Solve => tags.push(format!("{}:follow", rule)),
                    ActionKind::Fallacy => tags.push(format!("{}:violate", rule)),
                    _ => {}
                }
            }
            tags.push(format!("content:{}", self.state.scene_id));
        }
        tags
    }

    pub fn step(&mut self, action_id: &str) -> bool {
        if self.state.status != GameStatus::Playing {
            return false;
        }
        let legal = self.legal_actions();
        let Some(chosen) = legal.into_iter().find(|a| a.id == action_id) else {
            return false;
        };

        self.state.turn += 1;
        self.state.pose_rev += 1;
        self.state.last_action_id = action_id.to_string();
        self.state.evolution_ceremony = None;
        self.state.events.clear();

        // Walk detective duo toward clicked hotspot!
        if chosen.kind != ActionKind::Idle {
            self.state.duo_x = (chosen.x - 0.08).clamp(0.10, 0.84);
            self.state.duo_y = (chosen.y + 0.14).clamp(0.56, 0.82);
        }

        match action_id {
            // ── Scene 0: Miletus Harbor (8-bit B&W, K1) ──
            "inspect-sea" => {
                self.add_clue("miletus-sea");
                self.state.score += 5;
                self.state.last_outcome = "clue".into();
                self.state.dialogue = vec![
                    d("견유", "dog", "바닷물이 출렁이고 있군. 생명과 항구 전체를 떠받치는 액체야.", "The harbor sea swells—liquid sustaining every living thing here."),
                    d("아포", "rabbit", "짜! 근데 저기 끓는 솥이랑 얼음도 뭔가 비슷하지 않아?", "Salty! Wait—isn't that boiling pot and ice cube the same stuff in disguise?"),
                ];
                self.state.rule_note_ko = "단서 확보 [액체: 바다] — 증기와 얼음도 함께 살펴보자.".into();
                self.state.rule_note_en = "Clue [Liquid: Sea] — inspect steam and ice too.".into();
            }
            "inspect-steam" => {
                self.add_clue("miletus-steam");
                self.state.score += 5;
                self.state.last_outcome = "clue".into();
                self.state.dialogue = vec![
                    d("아포", "rabbit", "앗 뜨거! 솥에서 올라오는 김이 하늘로 올라가 구름이 되네!", "Hot! Steam rises straight off the pot and turns into clouds!"),
                    d("견유", "dog", "기체로 변해도 본질은 같은 물질이야. 신의 마술이 아니지.", "Gas, yet the same underlying substance—no thunderbolt god required."),
                ];
                self.state.rule_note_ko = "단서 확보 [기체: 증기] — 형태가 바뀌어도 뿌리는 하나.".into();
                self.state.rule_note_en = "Clue [Vapor: Steam] — different form, same substance.".into();
            }
            "inspect-ice" => {
                self.add_clue("miletus-ice");
                self.state.score += 5;
                self.state.last_outcome = "clue".into();
                self.state.dialogue = vec![
                    d("견유", "dog", "단단한 얼음도 녹으면 결국 물이 되는군. 고체·액체·기체가 모두 한 뿌리야.", "Solid ice melts straight back into water. Solid, liquid, vapor—one root."),
                    d("아포", "rabbit", "빙고! 이제 우물 속 탈레스 할아버지한테 가서 뽐내자!", "Bingo! Let's go brag to Thales in his well!"),
                ];
                self.state.rule_note_ko = "단서 확보 [고체: 얼음] — 이제 탈레스에게 '아르케: 물'을 제시할 수 있다!".into();
                self.state.rule_note_en = "Clue [Solid: Ice] — ready to present Arche: Water to Thales!".into();
            }
            "talk-thales" => {
                self.state.last_outcome = "talk".into();
                if self.state.turn >= 55 {
                    self.apply_fallacy(
                        "단서를 살피지 않고 같은 질문만 반복해 탐구가 정체되었다.",
                        "Repeating the same question without inspecting clues stalled the case.",
                        vec![d("탈레스", "philosopher", "말만 묻지 말고 항구의 바다·증기·얼음을 직접 살펴보게!", "Stop repeating—go inspect the sea, steam, and ice!")],
                    );
                } else {
                    self.state.dialogue = vec![
                        d("탈레스", "philosopher", "신들의 이야기 대신, 항구의 바다·증기·얼음을 직접 살펴보게! 세 모습이 가리키는 하나의 근원이 보일 걸세.", "Skip the myths—inspect the harbor sea, steam, and ice! You'll see one natural root behind all three."),
                        d("아포", "rabbit", "우물 밖으로 나오실 생각은 없으세요?", "Any plans to climb out of the well first?"),
                    ];
                }
            }
            "propose-arche-water" => {
                self.add_concept("arche-water");
                self.mark_scene_solved(0);
                self.state.chest_ready = true;
                self.state.score += 20;
                self.state.rule_follows += 1;
                self.state.last_outcome = "solved".into();
                self.state.events.push("solved:K1".into());
                self.state.events.push("chest-spawn:1".into());
                self.state.dialogue = vec![
                    d("견유", "dog", "탈레스 선생, 바다·증기·얼음 모두 하나의 자연 원리 '물(아르케)'의 변신입니다.", "Thales, sea, steam, and ice are all transformations of one natural arche: water."),
                    d("탈레스", "philosopher", "정확하네! 신화(뮈토스)에서 이성(로고스)으로 첫걸음을 뗐군. 저기 빛나는 '진화의 궤'를 열어보게!", "Spot on! That's the leap from mythos to logos. Open that glowing Evolution Chest!"),
                ];
                self.state.rule_note_ko = "✅ K1 해결 [아르케: 물] — 신화가 아닌 자연 내부 원리로 세계를 설명! 진화의 궤 #1을 클릭하라!".into();
                self.state.rule_note_en = "✅ K1 Solved [Arche: Water] — Natural logos over myth! Click Evolution Chest #1!".into();
            }
            "claim-poseidon-myth" => {
                self.apply_fallacy(
                    "자연 현상을 신의 기분(신화)으로 돌리면 철학적 탐구가 멈춘다 (K1 위반).",
                    "Attributing tides to Poseidon's mood stays inside mythos rather than natural inquiry (K1).",
                    vec![
                        d("아포", "rabbit", "답은 포세이돈 삼지창이지! 바다에다 화풀이하신 거 아냐?", "Easy! Poseidon got mad and poked the sea with his trident!"),
                        d("탈레스", "philosopher", "허허, 그건 시인 호메로스의 신화지 철학이 아니네. 자연 안에서 변치 않는 원리를 찾아보게!", "That's Homer's poetry, not natural philosophy! Look for an explanation inside nature."),
                    ],
                );
            }
            "claim-random-magic" => {
                self.apply_fallacy(
                    "모든 변화를 원인 없는 우연이라 포기하면 아르케(근원 법칙)를 찾을 수 없다 (K1 위반).",
                    "Dismissing nature as pure randomness abandons the search for an underlying arche (K1).",
                    vec![
                        d("아포", "rabbit", "그냥 세상이 랜덤 가챠로 돌아가는 거 아닐까요?", "Maybe reality is just pure RNG with zero underlying rules?"),
                        d("탈레스", "philosopher", "질서(코스모스)를 포기하면 탐구도 끝나네. 항구의 세 물질을 먼저 관찰해보게!", "Abandon cosmic order and inquiry dies. Observe the three forms in the harbor first!"),
                    ],
                );
            }
            "open-chest-color" => {
                self.state.evolved_count = 1;
                self.state.score += 15;
                self.enter_scene(1);
                self.state.evolution_ceremony = Some(evolution_ceremony(Era::Bit8Color));
                self.state.last_outcome = "evolved".into();
                self.state.events.push("evolve:8bit-color".into());
            }

            // ── Scene 1: Ephesus River & Elea Gate (8-bit Color, K2) ──
            "inspect-heraclitus-river" => {
                self.add_clue("heraclitus-flux");
                self.state.score += 6;
                self.state.last_outcome = "clue".into();
                self.state.dialogue = vec![
                    d("헤라클레이토스", "philosopher", "판타 레이(만물은 흐른다)! 네가 방금 발을 담근 강물은 이미 흘러갔네. 하지만 그 흐름을 관통하는 로고스(질서)는 살아있지.", "Panta rhei—everything flows! The water you touched is gone, yet the Logos governing the flux endures."),
                    d("아포", "rabbit", "그럼 내가 방금 먹은 간식도 이미 흘러갔으니 한 개 더 먹어도 되는 거네!", "So the snack I just ate already flowed away—time for seconds!"),
                ];
                self.state.rule_note_ko = "단서 확보 [만물유전] — 감각 세계의 끊임없는 변화와 흐름.".into();
                self.state.rule_note_en = "Clue [Panta Rhei] — ceaseless flux of the sensory world.".into();
            }
            "inspect-parmenides-sphere" => {
                self.add_clue("parmenides-being");
                self.state.score += 6;
                self.state.last_outcome = "clue".into();
                self.state.dialogue = vec![
                    d("파르메니데스", "philosopher", "감각은 너를 속인다! 오직 이성으로 파악되는 '존재'만이 영원하고 불변하며 완벽한 구처럼 하나이니라.", "Senses deceive! Only rational Being is eternal, unified, and unchanging like a perfect sphere."),
                    d("견유", "dog", "변화하는 감각(강)과 불변하는 이성(구)... 둘의 긴장이 서양 철학의 엔진이 됐군.", "Changing senses vs unchanging reason—their tension powers all Western philosophy."),
                ];
                self.state.rule_note_ko = "단서 확보 [불변의 존재] — 이제 뱃사공의 역설을 풀 수 있다!".into();
                self.state.rule_note_en = "Clue [Unchanging Being] — ready to resolve the ferryman's paradox!".into();
            }
            "resolve-ferryman-dialectic" => {
                self.add_concept("flux-and-being");
                self.mark_scene_solved(1);
                self.state.chest_ready = true;
                self.state.score += 22;
                self.state.rule_follows += 1;
                self.state.last_outcome = "solved".into();
                self.state.events.push("solved:K2".into());
                self.state.events.push("chest-spawn:2".into());
                self.state.dialogue = vec![
                    d("견유", "dog", "뱃사공 양반, 강물은 매 순간 흐르지만(유전), 강이라는 정체성과 항로의 법칙(로고스·존재)은 유지됩니다. 노를 저으시죠.", "Ferryman, the water flows constantly (flux), yet the river's identity and laws persist (being). Row us across."),
                    d("아포", "rabbit", "오, 배가 떴다! 그리고 강둑에 반짝이는 진화의 궤 #2가 나타났어!", "Aha, we're sailing! And Evolution Chest #2 just popped up on the bank!"),
                ];
                self.state.rule_note_ko = "✅ K2 해결 [유전과 불변] — 변화하는 현상과 변치 않는 법칙의 긴장을 파악! 진화의 궤 #2 클릭!".into();
                self.state.rule_note_en = "✅ K2 Solved [Flux vs Being] — Tension between becoming and being grasped! Open Chest #2!".into();
            }
            "fallacy-deny-motion" => {
                self.apply_fallacy(
                    "변화를 완전히 부정하면 현실의 항해와 경험 세계를 설명할 수 없다 (K2 극단 오류).",
                    "Denying all change paralyzes action in the empirical world (K2 extreme fallacy).",
                    vec![
                        d("아포", "rabbit", "움직임은 전부 착시래! 그냥 가만히 있으면 아테네가 알아서 오겠지!", "Motion is an illusion! If we freeze, Athens will teleport to us!"),
                        d("견유", "dog", "아포, 배가 제자리에 묶여서 1시간째 모기만 뜯기고 있어.", "Apo, we've been eaten by 8-bit mosquitoes in the exact same spot for an hour."),
                    ],
                );
            }
            "fallacy-chaos-flux" => {
                self.apply_fallacy(
                    "동일성과 법칙(로고스)을 전부 부정하면 말도 약속도 성립하지 않는다 (K2 극단 오류).",
                    "Pure flux without any enduring Logos makes identity and language impossible (K2).",
                    vec![
                        d("아포", "rabbit", "1초 전의 나랑 지금 나는 다른 토끼니까 뱃삯 안 내도 되지?", "The rabbit from one second ago isn't me, so I owe zero ferry fare!"),
                        d("헤라클레이토스", "philosopher", "내 말을 오해했군! 만물은 흐르되, 그 안엔 변치 않는 척도(로고스)가 있네. 뱃삯은 내야지!", "You missed my point! Flux still obeys a constant Logos—pay the ferryman!"),
                    ],
                );
            }
            "open-chest-16bit" => {
                self.state.evolved_count = 2;
                self.state.score += 18;
                self.enter_scene(2);
                self.state.evolution_ceremony = Some(evolution_ceremony(Era::Bit16Scumm));
                self.state.last_outcome = "evolved".into();
                self.state.events.push("evolve:16bit-scumm".into());
            }

            // ── Scene 2: Athenian Agora (16-bit VGA, Socrates & Gorgias, K3) ──
            "inspect-delphi-pillar" => {
                self.add_clue("delphi-inscription");
                self.state.score += 6;
                self.state.last_outcome = "clue".into();
                self.state.dialogue = vec![
                    d("견유", "dog", "기둥에 '너 자신을 알라'고 새겨져 있군. 소크라테스가 평생 붙들고 늘어진 신탁이야.", "Carved on the marble: 'Know Thyself.' Socrates built his whole life around this riddle."),
                    d("아포", "rabbit", "난 나에 대해 잘 아는데? 당근을 좋아하고 소피스트를 싫어하는 토끼!", "I know myself! I like carrots and hate smug Sophists!"),
                ];
                self.state.rule_note_ko = "단서 확보 [델포이 신탁] — 소크라테스와 대화해 산파술을 익히자.".into();
                self.state.rule_note_en = "Clue [Delphi Oracle] — speak with Socrates to learn Elenchus.".into();
            }
            "talk-socrates" => {
                self.add_clue("socrates-elenchus");
                self.add_concept("elenchus");
                self.state.score += 8;
                self.state.last_outcome = "clue".into();
                self.state.dialogue = vec![
                    d("소크라테스", "philosopher", "저 고르기아스는 '정의란 강자의 이익'이라 주장하면서, 동시에 '강자도 실수할 수 있다'고 인정했네. 자, 반문으로 두 전제를 부딪쳐보게!", "Gorgias claims 'justice is the advantage of the stronger,' yet admits rulers make mistakes. Collide those two premises with a question!"),
                    d("견유", "dog", "상대의 논리로 상대의 확신을 깨는 산파술(엘렌코스)... 깔끔하군!", "Using the opponent's own premises to shatter false certainty—classic Elenchus!"),
                ];
                self.state.rule_note_ko = "개념 획득 [산파술] — 이제 고르기아스에게 모순을 반문하라!".into();
                self.state.rule_note_en = "Concept [Elenchus] — question Gorgias's self-contradiction!".into();
            }
            "apply-elenchus-gorgias" => {
                self.add_concept("socratic-ignorance");
                self.mark_scene_solved(2);
                self.state.score += 24;
                self.state.rule_follows += 1;
                self.state.last_outcome = "solved".into();
                self.state.events.push("solved:K3".into());
                self.enter_scene(3);
                self.state.dialogue.insert(
                    0,
                    d("고르기아스", "philosopher", "어억... 강자가 실수해 자기에게 해로운 법을 만들면 그걸 따르는 게 불이익이 되잖아?! 내가... 사실 정의를 몰랐군!", "Gah... if a ruler mistakenly passes a law harming himself, obeying it isn't his advantage! I... didn't actually know justice!"),
                );
                self.state.rule_note_ko = "✅ K3 해결 [산파술·무지의 지] — 플라톤의 동굴로 입장! 벽 그림자에 속지 말라.".into();
                self.state.rule_note_en = "✅ K3 Solved [Elenchus] — Entering Plato's Cave! Don't mistake shadows for reality.".into();
            }
            "buy-sophist-tonic" => {
                self.apply_fallacy(
                    "진리 탐구 대신 상대주의적 수사학(말빨)에 기대면 참된 앎에 도달할 수 없다 (K3 위반).",
                    "Buying persuasive rhetoric instead of testing truth commits the Sophist fallacy (K3).",
                    vec![
                        d("아포", "rabbit", "꿀꺽! 어라? 맛은 달달한데 내가 무슨 말을 하는지 나도 모르겠어!", "Gulp! Tastes sweet, and now I'm confidently arguing nonsense!"),
                        d("소크라테스", "philosopher", "설득력과 진리는 다르다네. 거짓을 그럴듯하게 꾸미는 건 지혜가 아니야!", "Persuasion is not truth. Polishing a falsehood never makes it wisdom!"),
                    ],
                );
            }
            "shout-over-sophist" => {
                self.apply_fallacy(
                    "근거 없는 고함과 힘의 호소는 전제의 모순을 검증하는 산파술이 아니다 (K3 위반).",
                    "Shouting down an opponent skips rational examination (K3 violation).",
                    vec![
                        d("아포", "rabbit", "야아아!! 네가 틀렸어!! 내 목소리가 더 크니까 내가 이겼어!!", "HEY!! YOU'RE WRONG!! I'M LOUDER SO I WIN!!"),
                        d("견유", "dog", "고르기아스가 미소 지으며 관객 박수를 싹쓸이했어, 아포. 질문으로 무너뜨려야 해.", "Gorgias just smiled and won the crowd, Apo. We need a razor-sharp question."),
                    ],
                );
            }

            // ── Scene 3: Plato's Cave (16-bit VGA Dynamic Torchlight, K4) ──
            "turn-prisoner-head" => {
                self.add_clue("cave-turn-prisoner");
                self.state.score += 8;
                self.state.last_outcome = "clue".into();
                self.state.dialogue = vec![
                    d("견유", "dog", "고개를 돌려보시죠. 평생 보던 벽이 아니라 등 뒤를 봐야 합니다.", "Turn your neck around—stop staring at the wall and look behind you."),
                    d("플라톤", "philosopher", "처음엔 불빛 때문에 눈이 시리겠지만, 그것이 깨달음의 시작(페리아고게, 영혼의 전향)이오. 이제 뒤편 모닥불을 살펴보시오.", "Your eyes will ache at first—that's periagoge, the turning of the soul. Inspect the fire behind!"),
                ];
                self.state.rule_note_ko = "단서 확보 [영혼의 전향] — 뒤편의 모닥불과 인형술사를 조사하라.".into();
                self.state.rule_note_en = "Clue [Turning the Soul] — inspect the cave fire and puppeteers.".into();
            }
            "inspect-cave-fire" => {
                self.add_clue("cave-fire-puppets");
                self.state.score += 8;
                self.state.last_outcome = "clue".into();
                self.state.dialogue = vec![
                    d("아포", "rabbit", "세상에! 벽의 말 그림자는 불 앞에서 나무 인형을 흔들어서 만든 거였잖아?!", "No way! The wall horses were just wooden puppets waved in front of a campfire?!"),
                    d("견유", "dog", "감각 세계의 현상은 모사에 불과해. 하지만 저 불빛도 진짜 태양이 아니야—저 위 동굴 출구로 나가자!", "Sensory appearances are copies of copies. Even this fire isn't the real sun—let's climb to the exit!"),
                ];
                self.state.rule_note_ko = "단서 확보 [모닥불의 진실] — 이제 동굴 밖 [이데아의 태양]으로 올라가라!".into();
                self.state.rule_note_en = "Clue [Fire & Puppets] — ascend to the Sun of the Good outside!".into();
            }
            "ascend-to-sun-idea" => {
                self.add_concept("form-of-good");
                self.mark_scene_solved(3);
                self.state.score += 24;
                self.state.rule_follows += 1;
                self.state.last_outcome = "solved".into();
                self.state.events.push("solved:K4".into());
                self.enter_scene(4);
                self.state.dialogue.insert(
                    0,
                    d("플라톤", "philosopher", "눈부신 태양—선의 이데아를 보았소! 그림자(감각)와 본질(이데아)을 가를 줄 아는 탐정이 되었군.", "You've beheld the Sun—the Form of the Good! Now you tell shadow from true reality."),
                );
                self.state.rule_note_ko = "✅ K4 해결 [이데아론] — 파트 1 최종장 아리스토텔레스의 리케이온 입장!".into();
                self.state.rule_note_en = "✅ K4 Solved [Forms] — Welcome to Part 1 Finale: Aristotle's Lyceum!".into();
            }
            "worship-wall-shadows" => {
                self.apply_fallacy(
                    "벽의 그림자(감각적 모사)만 분석해선 참된 실재(이데아)에 도달할 수 없다 (K4 위반).",
                    "Treating sensory shadows on the cave wall as ultimate reality misses the Forms (K4).",
                    vec![
                        d("아포", "rabbit", "이 그림자 말, 다리가 3미터야! 최우수 경주마로 뽑아야 해!", "This shadow horse has ten-foot legs! Best racehorse ever!"),
                        d("플라톤", "philosopher", "그림자 전문가 상을 받아봤자 여전히 사슬에 묶인 죄수일 뿐이오. 고개를 돌리시오!", "Winning shadow-guessing trophies still leaves you in chains. Turn around!"),
                    ],
                );
            }
            "claim-fire-is-sun" => {
                self.apply_fallacy(
                    "동굴 속 인공 불빛을 최종 진리라 멈추면 태양(선의 이데아)을 보지 못한다 (K4 위반).",
                    "Mistaking the cave's fire for the sun stops short of the intelligible realm (K4).",
                    vec![
                        d("아포", "rabbit", "모닥불 찾았으니 수사 종료! 여기서 마시멜로 구워 먹자!", "Found the campfire, case closed! Break out the marshmallows!"),
                        d("견유", "dog", "저 위에서 쏟아지는 진짜 햇빛이 안 보여, 아포? 한 층 더 올라가야 해.", "See that blinding daylight pouring from above, Apo? One level higher."),
                    ],
                );
            }

            // ── Scene 4: Aristotle's Lyceum (16-bit Part 1 Finale, K5 & K6) ──
            "identify-final-cause" => {
                self.add_clue("aristotle-telos");
                self.state.score += 14;
                self.state.rule_follows += 1;
                self.state.last_outcome = "solved-sub".into();
                self.state.events.push("solved:K6".into());
                self.state.dialogue = vec![
                    d("견유", "dog", "대리석(질료인), 설계(형상인), 조각가(작용인)를 넘어 이 조각상을 존재하게 하는 궁극 이유는 '시민들에게 미덕을 일깨우는 목적(목적인·텔로스)'입니다.", "Beyond marble, blueprint, and sculptor, the statue's ultimate cause is its purpose (Telos): inspiring civic virtue."),
                    d("아리스토텔레스", "philosopher", "훌륭하오! 사물의 본질은 '무엇을 위해 존재하는가(목적인)'에서 완성되오.", "Superb! A thing is fully understood through its Final Cause—its telos."),
                ];
                if self.has_clue("aristotle-mean") {
                    self.complete_lyceum();
                } else {
                    self.state.rule_note_ko = "✅ K6 해결 [목적인]! 이제 황금 저울에서 중용(K5)을 맞춰라.".into();
                    self.state.rule_note_en = "✅ K6 Solved [Telos]! Now balance the Golden Mean scale (K5).".into();
                }
            }
            "fallacy-only-marble" => {
                self.apply_fallacy(
                    "재료(질료인)만으로 사물을 환원하면 형상·작용·목적인을 놓친다 (K6 위반).",
                    "Reducing a statue purely to raw marble ignores formal, efficient, and final causes (K6).",
                    vec![
                        d("아포", "rabbit", "어차피 그냥 돌덩이 아니야? 문진으로 쓰면 딱 좋겠네!", "It's just a chunk of rock, right? Great paperweight!"),
                        d("아리스토텔레스", "philosopher", "대리석은 질료인일 뿐이오. 도토리가 참나무로 자라듯 사물엔 목적(텔로스)이 있소!", "Marble is only the material cause. Like an acorn becoming an oak, things have a telos!"),
                    ],
                );
            }
            "balance-golden-mean" => {
                self.add_clue("aristotle-mean");
                self.state.score += 16;
                self.state.rule_follows += 1;
                self.state.last_outcome = "solved-sub".into();
                self.state.events.push("solved:K5".into());
                self.state.dialogue = vec![
                    d("견유", "dog", "용기는 두려움 없는 무모함(만용)도, 무조건 도망치는 비겁함도 아닙니다. 상황에 맞게 이성으로 잡는 균형—중용(메소테스)이죠.", "Courage isn't reckless charge or timid flight—it's the rational mean fitted to the situation."),
                    d("아리스토텔레스", "philosopher", "저울이 완벽한 수평을 이루었소! 덕은 양 극단 사이의 탁월한 균형이오.", "The golden scale stands level! Virtue is excellence between two vices."),
                ];
                if self.has_clue("aristotle-telos") {
                    self.complete_lyceum();
                } else {
                    self.state.rule_note_ko = "✅ K5 해결 [중용]! 이제 대리석 조각상의 궁극 원인(K6)을 밝혀라.".into();
                    self.state.rule_note_en = "✅ K5 Solved [Golden Mean]! Now identify the statue's Final Cause (K6).".into();
                }
            }
            "fallacy-recklessness" => {
                self.apply_fallacy(
                    "과잉(만용)은 용기가 아니라 결함(악덕)이다. 중용은 양 극단을 피한다 (K5 위반).",
                    "Recklessness is an excess vice, not the virtue of courage (K5).",
                    vec![
                        d("아포", "rabbit", "용기란 눈 감고 사자 입에 머리부터 집어넣는 거지!!", "Bravery means diving headfirst into a lion's mouth with eyes shut!!"),
                        d("아리스토텔레스", "philosopher", "그건 용기가 아니라 만용(과잉)이오! 저울이 오른쪽으로 쾅 기울어졌군.", "That's recklessness, not courage! The scale slammed straight into excess."),
                    ],
                );
            }
            "fallacy-cowardice" => {
                self.apply_fallacy(
                    "결핍(비겁) 역시 덕이 아니다. 덕은 결핍과 과잉 사이의 이성적 중용이다 (K5 위반).",
                    "Cowardice is a deficiency vice; virtue requires the rational mean (K5).",
                    vec![
                        d("아포", "rabbit", "그럼 아예 침대 밑에 평생 숨어 있는 게 최강 지혜네!", "Then hiding under a blanket forever must be peak wisdom!"),
                        d("견유", "dog", "저울이 왼쪽 바닥을 뚫고 내려갔어. 결핍도 과잉만큼이나 덕에서 멀어.", "The scale crashed through the floor on the left. Deficiency misses virtue just as badly."),
                    ],
                );
            }
            "open-chest-svga" => {
                self.state.evolved_count = 3;
                self.state.score += 20;
                if self.state.scenario == Scenario::AncientPart1 {
                    self.state.status = GameStatus::Won;
                    self.state.era = Era::SvgaPainterly;
                    self.state.max_unlocked_era = Era::SvgaPainterly;
                    self.state.evolution_ceremony = Some(evolution_ceremony(Era::SvgaPainterly));
                    self.state.last_outcome = "won".into();
                    self.state.events.push("won:ancient-part1".into());
                } else {
                    self.enter_scene(5);
                    self.state.evolution_ceremony = Some(evolution_ceremony(Era::SvgaPainterly));
                    self.state.last_outcome = "evolved".into();
                    self.state.events.push("evolve:svga-painterly".into());
                }
            }

            // ── Scene 5: Ockham & Descartes Study (Part 2 Bridge, SVGA Painterly, K7 & K8) ──
            "apply-ockham-razor" => {
                self.add_clue("ockham-shaved");
                self.add_concept("ockham-razor");
                self.state.score += 18;
                self.state.rule_follows += 1;
                self.state.last_outcome = "solved-sub".into();
                self.state.events.push("solved:K7".into());
                self.state.dialogue = vec![
                    d("견유", "dog", "싹둑! 천사 17명과 보이지 않는 톱니바퀴를 잘라내니 단순한 자연 낙하 법칙만 깔끔히 남는군.", "Snip! Shave off the 17 invisible angels and clean natural gravity remains."),
                    d("아포", "rabbit", "와, 방이 훨씬 넓어졌어! 이제 저쪽 데카르트 아저씨의 밀랍과 악마를 손볼 차례야!", "Way roomier! Now let's test Descartes's melting wax and that smug demon!"),
                ];
                self.state.rule_note_ko = "✅ K7 해결 [오컴의 면도날]! 이제 [방법적 회의] 렌즈를 켜고 코기토(K8)를 찾아라.".into();
                self.state.rule_note_en = "✅ K7 Solved [Ockham's Razor]! Activate [Methodic Doubt] lens for Cogito (K8).".into();
            }
            "fallacy-add-angels" => {
                self.apply_fallacy(
                    "설명력을 높이지 못하는 잉여 가정을 덧붙이는 것은 오컴의 면도날에 어긋난다 (K7 위반).",
                    "Multiplying unnecessary entities violates Ockham's Razor (K7).",
                    vec![
                        d("아포", "rabbit", "천사가 17명으로 부족하면 야근 전담 천사 3명 더 투입하자!", "If 17 angels aren't enough, hire three night-shift angels!"),
                        d("견유", "dog", "가설만 20배로 불어나고 새로 예측되는 건 0개야. 면도날로 덜어내야지.", "Twenty times the assumptions, zero extra predictive power. Use the razor!"),
                    ],
                );
            }
            "toggle-doubt-lens" => {
                self.state.lens_active = true;
                self.state.score += 8;
                self.state.last_outcome = "lens".into();
                self.state.events.push("lens:doubt".into());
                self.state.dialogue = vec![
                    d("데카르트", "philosopher", "보시오! 불에 녹은 밀랍은 색도 향도 모양도 달라졌소. 심지어 악마가 내 꿈을 조작하고 있을지도 모르오... 그런데도 단 하나, 절대 의심할 수 없는 게 무엇이오?", "Look! Melted wax loses its smell, color, and shape. Even if a demon fakes my dreams—what single certainty survives doubt?"),
                    d("견유", "dog", "잠깐... 지금 이 모든 걸 의심하고 있는 '생각하는 주체' 자체는 지워지지 않아!", "Wait—the mind actively doubting all this cannot be erased!"),
                ];
                self.state.rule_note_ko = "방법적 회의 발동! 감각이 무너진 자리에서 악마에게 [코기토]로 반격하라!".into();
                self.state.rule_note_en = "Methodic Doubt active! Counter the demon with the [Cogito]!".into();
            }
            "assert-cogito" => {
                self.add_concept("cogito");
                self.mark_scene_solved(5);
                self.state.score += 24;
                self.state.rule_follows += 1;
                self.state.last_outcome = "solved".into();
                self.state.events.push("solved:K8".into());
                self.enter_scene(6);
                self.state.dialogue.insert(
                    0,
                    d("데카르트", "philosopher", "바로 그거요! 악마가 나를 속이려 할수록 '속고 있는 나'가 생각하며 존재한다는 사실이 증명되오! Cogito, ergo sum!", "Precisely! The more the demon deceives me, the more it proves I exist as a thinking thing—Cogito, ergo sum!"),
                );
                self.state.rule_note_ko = "✅ K8 해결 [코기토] — 이제 칸트의 쾨니히스베르크 시계탑으로!".into();
                self.state.rule_note_en = "✅ K8 Solved [Cogito] — Onto Kant's Königsberg Clocktower!".into();
            }
            "fallacy-trust-melting-wax" => {
                self.apply_fallacy(
                    "감각은 착시와 꿈으로 우리를 속일 수 있으므로 의심 없는 절대 토대가 될 수 없다 (K8 위반).",
                    "Unexamined sensory appearances shift and deceive, failing as an indubitable foundation (K8).",
                    vec![
                        d("아포", "rabbit", "내 눈을 믿어! 방금 거울 속 내가 윙크했는데 그게 진짜라니까!", "I trust my eyes! Mirror-Apo just winked at me—totally real!"),
                        d("데카르트", "philosopher", "밀랍도 5초 만에 녹아 형태가 바뀌지 않았소. 감각만으로 흔들리지 않는 토대를 세울 순 없소!", "Even solid wax changes every sensory property in seconds. Senses alone cannot be bedrock!"),
                    ],
                );
            }

            // ── Scene 6: Kant's Königsberg Clocktower (Part 2 Bridge Finale, SVGA Painterly, K9) ──
            "wear-kant-spectacles" => {
                self.add_clue("kant-spectacles");
                self.state.lens_active = true;
                self.state.score += 10;
                self.state.last_outcome = "lens".into();
                self.state.events.push("lens:kant".into());
                self.state.dialogue = vec![
                    d("아포", "rabbit", "우와! 이 안경을 쓰니까 세상이 시간·공간 격자로 딱 정렬돼 보여! 벗으면... 어, 아예 못 읽겠는데?", "Whoa! With these spectacles on, space and time snap into gridlines—without them I can't even parse objects!"),
                    d("칸트", "philosopher", "바로 '코페르니쿠스적 전회'요. 우리의 인식 틀이 현상을 구성하오. 이제 저 거짓 약속 상인에게 보편 도덕 법칙을 적용해보시오!", "That is the Copernican Revolution of mind. Now test that lying merchant against universal moral law!"),
                ];
                self.state.rule_note_ko = "인식의 색안경 체험 완료! 상인에게 [정언명령(K9)]을 적용하라.".into();
                self.state.rule_note_en = "Spectacles tested! Apply the [Categorical Imperative (K9)] to the merchant.".into();
            }
            "apply-categorical-imperative" => {
                self.add_concept("categorical-imperative");
                self.mark_scene_solved(6);
                self.state.chest_ready = true;
                self.state.score += 24;
                self.state.rule_follows += 1;
                self.state.last_outcome = "solved".into();
                self.state.events.push("solved:K9".into());
                self.state.events.push("chest-spawn:4".into());
                self.state.dialogue = vec![
                    d("견유", "dog", "상인 양반, '급할 땐 갚을 생각 없이 약속해도 된다'를 모든 인간의 법칙으로 만들면 아무도 약속을 믿지 않아 '약속' 자체가 자기모순으로 붕괴합니다.", "Merchant, universalize 'make lying promises when short on cash,' and nobody would ever trust a promise—the institution collapses in contradiction."),
                    d("칸트", "philosopher", "완벽한 정언명령의 검증이오! 자, 근대 이성의 정점을 넘었으니 저 마지막 '진화의 궤 #4'를 여시오—차원이 열릴 것이오!", "A flawless Categorical Imperative test! Now open Evolution Chest #4—watch dimensions unfold!"),
                ];
                self.state.rule_note_ko = "✅ K9 해결 [정언명령]! 진화의 궤 #4를 열어 실시간 3D 모던 철학 데모로 진화하라!!".into();
                self.state.rule_note_en = "✅ K9 Solved [Categorical Imperative]! Open Chest #4 to evolve into Real-Time 3D!!".into();
            }
            "fallacy-lying-promise-profit" => {
                self.apply_fallacy(
                    "결과적 이익만 따지는 조건부 처세(가언명령)는 보편 도덕 법칙인 정언명령에 어긋난다 (K9 위반).",
                    "Endorsing a lying promise for profit follows self-interest rather than universalizable duty (K9).",
                    vec![
                        d("아포", "rabbit", "안 들키고 돈만 빌리면 장땡 아니야? 일단 빌리고 튀자!", "If nobody catches you, free money! Borrow and sprint!"),
                        d("칸트", "philosopher", "그건 조건부 욕망(가언명령)일 뿐 도덕이 아니오. 타인을 수단으로만 쓰면 보편 법칙이 무너질 뿐이오!", "That's a hypothetical scheme, not moral duty! Treating people merely as means fails universalization!"),
                    ],
                );
            }
            "fallacy-naive-realism" => {
                self.apply_fallacy(
                    "인간의 선험적 인식 형식(시공간·범주)을 거치지 않고 물자체를 직접 볼 수는 없다 (K9 위반).",
                    "Claiming unmediated perception of Things-in-Themselves ignores a priori forms of intuition (K9).",
                    vec![
                        d("아포", "rabbit", "색안경 따위 필요 없어! 난 토끼 시력 3.0으로 물자체를 생눈으로 본다!", "Who needs lenses? With 20/10 rabbit vision I see Things-in-Themselves raw!"),
                        d("칸트", "philosopher", "시력이 아무리 좋아도 시간과 공간이라는 감성 형식을 벗어던질 순 없소. 안경을 먼저 써보시오!", "No matter how sharp your eyes, you still perceive through space and time. Try the spectacles!"),
                    ],
                );
            }
            "open-chest-3d" => {
                self.state.evolved_count = 4;
                self.state.score += 25;
                self.enter_scene(7);
                self.state.evolution_ceremony = Some(evolution_ceremony(Era::WebGl3D));
                self.state.last_outcome = "evolved".into();
                self.state.events.push("evolve:3d-webgl".into());
            }

            // ── Scene 7: Modern Philosophy 3D Teaser Demo (Era 4: WebGL2 3D, K10) ──
            "explore-3d-nietzsche" => {
                if !self.state.modern_monuments.iter().any(|m| m == "nietzsche") {
                    self.state.modern_monuments.push("nietzsche".to_string());
                }
                self.state.score += 10;
                self.state.last_outcome = "monument".into();
                self.state.events.push("3d:nietzsche".into());
                self.state.dialogue = vec![
                    d("니체 (3D 모래시계)", "philosopher", "이 순간이 영원히 똑같이 반복된다 해도 '그래, 다시 한 번!'이라 외칠 수 있는가? 우상을 깨고 네 운명을 사랑하라(아모르 파티)!", "If this exact life recurred eternally, could you still shout 'Yes, once more!'? Smash hollow idols—Amor Fati!"),
                    d("아포", "rabbit", "와, 모래시계가 거꾸로 돌아가! 아포는 이 모험이 영원히 반복돼도 오케이야!", "Whoa, the 3D hourglass flips! Apo would totally replay this adventure forever!"),
                ];
                self.update_modern_note();
            }
            "explore-3d-wittgenstein" => {
                if !self
                    .state
                    .modern_monuments
                    .iter()
                    .any(|m| m == "wittgenstein")
                {
                    self.state.modern_monuments.push("wittgenstein".to_string());
                }
                self.state.score += 10;
                self.state.last_outcome = "monument".into();
                self.state.events.push("3d:wittgenstein".into());
                self.state.dialogue = vec![
                    d("비트겐슈타인 (3D 사다리)", "philosopher", "각도를 돌려보라—오리이자 토끼다. 단어의 의미는 하늘의 본질이 아니라 '언어게임 속 쓰임'에 있고, 사다리를 타고 올랐으면 사다리를 걷어차라.", "Rotate the view—both duck and rabbit. Meaning lies in use inside a language-game; climb the ladder, then kick it away."),
                    d("견유", "dog", "철학적 혼란 상당수가 언어의 오용에서 나온다는 통찰... 3D 각도 전환이랑 딱 맞군.", "Seeing how aspect-shifts and language-games dissolve pseudoproblems—fitting for 3D."),
                ];
                self.update_modern_note();
            }
            "explore-3d-sartre" => {
                if !self.state.modern_monuments.iter().any(|m| m == "sartre") {
                    self.state.modern_monuments.push("sartre".to_string());
                }
                self.state.score += 10;
                self.state.last_outcome = "monument".into();
                self.state.events.push("3d:sartre".into());
                self.state.dialogue = vec![
                    d("사르트르 (3D 카페 의자)", "philosopher", "종이칼은 용도(본질)가 먼저 정해져 만들어지지만 인간은 다르오. 먼저 세상에 던져져 존재(실존)하고, 매 순간의 선택으로 자신을 빚어내오.", "A paper-knife has its essence designed first—humans don't. We exist first, then define ourselves through every free choice."),
                    d("아포", "rabbit", "자유롭도록 선고받았다... 그러니까 점심 메뉴 고르는 것도 엄청난 실존적 책임이네!", "Condemned to be free... so picking lunch is a massive existential responsibility!"),
                ];
                self.update_modern_note();
            }
            "affirm-existential-choice" => {
                self.add_concept("modern-trio");
                self.mark_scene_solved(7);
                self.state.score += 30;
                self.state.rule_follows += 1;
                self.state.status = GameStatus::Won;
                self.state.last_outcome = "won".into();
                self.state.events.push("solved:K10".into());
                self.state.events.push("won:full-evolution".into());
                self.state.dialogue = vec![
                    d("견유", "dog", "정해진 본질 뒤에 숨지 않고, 내가 던진 질문과 선택으로 나를 규정하겠다. 탈레스의 8비트 흑백에서 현대 3D까지—사유의 불꽃이 완전히 복구됐군!", "No hiding behind fixed essences—we define ourselves through our choices. From Thales's 8-bit monochrome to 3D modernity, the Spark of Thought is restored!"),
                    d("아포", "rabbit", "사건 해결! 8비트 흑백부터 3D까지 철학 진화 완전 정복! 파트 3 현대 철학 풀버전도 기대하라고!", "Case closed! From 8-bit B&W to real-time 3D—philosophy evolution mastered!"),
                ];
                self.state.rule_note_ko = "🎉 완주! 파트 1(고대) · 파트 2(근대) · 파트 3(모던 3D 맛보기) 모든 철학의 진화를 정복했습니다!".into();
                self.state.rule_note_en = "🎉 Complete! You evolved from 8-bit Ancient Philosophy through SVGA Modern to Real-Time 3D!".into();
            }
            "fallacy-bad-faith" => {
                self.apply_fallacy(
                    "정해진 본질·운명 탓으로 선택의 책임을 회피하는 것은 사르트르가 비판한 '자기기만(불성실)'이다 (K10 위반).",
                    "Blaming a fixed essence to dodge responsibility for your choices is Sartre's Bad Faith (K10).",
                    vec![
                        d("아포", "rabbit", "난 원래 '사고치는 토끼'라는 본질로 태어났으니 내 잘못은 하나도 없어!", "I was born with the fixed essence of 'Chaotic Rabbit,' so none of my choices count!"),
                        d("사르트르 (3D 카페 의자)", "philosopher", "그것이 바로 '자기기만(Mauvaise Foi)'이오! 자유로운 선택을 부인하는 것 자체가 또 하나의 선택이오.", "Classic Bad Faith! Pretending you have no choice is itself a choice you are responsible for."),
                    ],
                );
            }

            // ── Idle action ──
            "ponder-wait" => {
                self.state.last_outcome = "idle".into();
                if self.state.turn >= 55 {
                    self.apply_fallacy(
                        "지나친 망설임으로 탐구가 정체되었다 — 현장의 단서를 직접 선택해보자.",
                        "Endless hesitation stalled the investigation — pick an active clue or concept.",
                        vec![
                            d("아포", "rabbit", "견유, 생각만 하다가 해가 다 졌어! 일단 뭔가 클릭해 보자고!", "Gyeonyu, we've been brooding all day—let's actually click something!"),
                        ],
                    );
                } else {
                    self.state.dialogue = vec![
                        d(
                            "견유",
                            "dog",
                            &format!("잠깐 정리해 보자. 지금 목표는: {}", SCENES[self.state.scene_idx].goal_ko),
                            &format!("Let's recap our lead: {}", SCENES[self.state.scene_idx].goal_en),
                        ),
                        d(
                            "아포",
                            "rabbit",
                            "반짝이는 오브젝트를 클릭해서 단서를 모으고, 철학의 원리를 적용해 봐!",
                            "Click glowing objects to gather clues, then apply the real philosophical principle!",
                        ),
                    ];
                }
            }
            _ => return false,
        }

        true
    }

    fn complete_lyceum(&mut self) {
        self.add_concept("telos-and-mean");
        self.mark_scene_solved(4);
        self.state.chest_ready = true;
        self.state.events.push("chest-spawn:3".into());
        self.state.rule_note_ko = "🎉 파트 1 고대 철학 완료! 진화의 궤 #3을 클릭해 SVGA 근대회화로 진화하라!".into();
        self.state.rule_note_en = "🎉 Part 1 Ancient Complete! Click Evolution Chest #3 to evolve to SVGA!".into();
    }

    fn update_modern_note(&mut self) {
        let count = self.state.modern_monuments.len();
        if count >= 3 {
            self.state.rule_note_ko = "3D 모던 철학 3대 조형물 탐험 완료! 중앙 빛의 핵에서 [실존 선언(K10)]을 클릭하라!".into();
            self.state.rule_note_en = "All 3 Modern 3D monuments explored! Click the central Spark for [Existential Choice (K10)]!".into();
        } else {
            self.state.rule_note_ko = format!("모던 3D 조형물 탐험 ({}/3) — 카메라를 회전하며 나머지도 클릭해보자!", count);
            self.state.rule_note_en = format!("Modern 3D monuments explored ({}/3) — orbit camera & click the rest!", count);
        }
    }

    pub fn progress(&self) -> f32 {
        match self.state.status {
            GameStatus::Won => 1.0,
            _ => match self.state.scenario {
                Scenario::AncientPart1 => {
                    let base = (self.state.scene_idx.min(4) as f32) / 5.0;
                    let sub = if self.state.chest_ready { 0.16 } else { (self.state.discovered.len() as f32 * 0.02).min(0.14) };
                    (base + sub).clamp(0.0, 0.99)
                }
                Scenario::ModernDemo => {
                    ((self.state.modern_monuments.len() as f32) / 4.0).clamp(0.0, 0.99)
                }
                Scenario::FullEvolution => {
                    let base = (self.state.scene_idx as f32) / 8.0;
                    let sub = if self.state.chest_ready {
                        0.10
                    } else if self.state.scene_idx == 7 {
                        (self.state.modern_monuments.len() as f32) * 0.03
                    } else {
                        0.03
                    };
                    (base + sub).clamp(0.0, 0.99)
                }
            },
        }
    }

    pub fn observe(&self) -> PublicObservation {
        let legal_ids: Vec<String> = self.legal_actions().into_iter().map(|a| a.id).collect();
        let variant = self
            .state
            .scene_variants
            .get(self.state.scene_idx)
            .copied()
            .unwrap_or(0);
        PublicObservation {
            scenario: self.state.scenario.as_str().to_string(),
            difficulty: self.state.difficulty,
            scene_id: self.state.scene_id.clone(),
            scene_index: self.state.scene_idx,
            era: self.state.era.id_str().to_string(),
            part: match self.state.part {
                Part::Ancient => "ancient".into(),
                Part::Bridge => "bridge".into(),
                Part::ModernDemo => "modern-demo".into(),
            },
            turn: self.state.turn,
            lucidity: self.state.lucidity,
            max_lucidity: self.state.max_lucidity,
            score: self.state.score,
            status: match self.state.status {
                GameStatus::Playing => "playing".into(),
                GameStatus::Won => "won".into(),
                GameStatus::Lost => "lost".into(),
            },
            chest_ready: self.state.chest_ready,
            lens_active: self.state.lens_active,
            clue_count: self.state.discovered.len(),
            discovered: self.state.discovered.clone(),
            inventory: self.state.inventory.clone(),
            modern_monuments: self.state.modern_monuments.clone(),
            active_prompt_topic: SCENES[self.state.scene_idx].rule_ids.join(","),
            current_variant: variant,
            legal_action_ids: legal_ids,
        }
    }

    pub fn cast_actors(&self) -> Vec<CastActor> {
        let meta = &SCENES[self.state.scene_idx];
        let duo_pose = match self.state.last_outcome.as_str() {
            "solved" | "solved-sub" | "evolved" | "won" => "celebrate",
            "fallacy" => "shocked",
            "clue" | "monument" => "inspect",
            _ => "idle",
        };
        let npc_pose = match self.state.last_outcome.as_str() {
            "solved" | "solved-sub" => "approve",
            "fallacy" => "shake-head",
            _ => "speak",
        };
        vec![
            CastActor {
                id: "gyeonyu".into(),
                role: "player".into(),
                name_ko: "견유".into(),
                name_en: "Gyeonyu".into(),
                x: self.state.duo_x,
                y: self.state.duo_y,
                height_px: 120.0,
                pose: duo_pose.into(),
                pose_rev: self.state.pose_rev,
                last_action: self.state.last_action_id.clone(),
            },
            CastActor {
                id: "apo".into(),
                role: "companion".into(),
                name_ko: "아포".into(),
                name_en: "Apo".into(),
                x: (self.state.duo_x + 0.08).min(0.92),
                y: self.state.duo_y + 0.02,
                height_px: 96.0,
                pose: duo_pose.into(),
                pose_rev: self.state.pose_rev,
                last_action: self.state.last_action_id.clone(),
            },
            CastActor {
                id: format!("npc-{}", meta.id),
                role: "npc".into(),
                name_ko: meta.philosopher_ko.into(),
                name_en: meta.philosopher_en.into(),
                x: meta.npc_x,
                y: meta.npc_y,
                height_px: 126.0,
                pose: npc_pose.into(),
                pose_rev: self.state.pose_rev,
                last_action: self.state.last_action_id.clone(),
            },
        ]
    }

    pub fn hit_test_2d(&self, nx: f32, ny: f32) -> Option<String> {
        let legal = self.legal_actions();
        // Prioritize non-idle hotspots (chests & objects first!)
        for a in legal.iter().filter(|a| a.kind != ActionKind::Idle) {
            let left = a.x - a.w * 0.5;
            let top = a.y - a.h * 0.5;
            if nx >= left && nx <= left + a.w && ny >= top && ny <= top + a.h {
                return Some(a.id.clone());
            }
        }
        None
    }

    pub fn snapshot_json(&self) -> String {
        serde_json::to_string(&self.state).unwrap_or_else(|_| "{}".to_string())
    }

    pub fn restore_json(&mut self, snap: &str) -> bool {
        match serde_json::from_str::<GameState>(snap) {
            Ok(s) => {
                self.state = s;
                true
            }
            Err(_) => false,
        }
    }
}

#[allow(clippy::too_many_arguments)]
fn act(
    id: &str,
    label_ko: &str,
    label_en: &str,
    action_type: &str,
    kind: ActionKind,
    hotspot_id: &str,
    x: f32,
    y: f32,
    w: f32,
    h: f32,
    rule_id: Option<&str>,
    recommended_verb: Verb,
) -> LegalAction {
    LegalAction {
        id: id.to_string(),
        label_ko: label_ko.to_string(),
        label_en: label_en.to_string(),
        action_type: action_type.to_string(),
        kind,
        hotspot_id: hotspot_id.to_string(),
        x,
        y,
        w,
        h,
        idle: None,
        rule_id: rule_id.map(|r| r.to_string()),
        recommended_verb,
    }
}
