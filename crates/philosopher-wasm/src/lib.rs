use philosopher_core::{
    all_concept_cards, build_scene_3d, dimensions_for_era, pick_3d_target, render_scene_2d,
    PhilosopherEngine, Scenario, Verb, SCENES,
};
use serde::Serialize;
use wasm_bindgen::prelude::*;

#[derive(Serialize)]
struct SceneInfoDto {
    index: usize,
    id: String,
    era: String,
    title_ko: String,
    title_en: String,
    subtitle_ko: String,
    subtitle_en: String,
    goal_ko: String,
    goal_en: String,
    philosopher_ko: String,
    philosopher_en: String,
    philosopher_id: String,
    bg_image: String,
}

#[wasm_bindgen]
pub struct WasmGame {
    engine: PhilosopherEngine,
    frame_buf: Vec<u8>,
    frame_w: usize,
    frame_h: usize,
}

#[wasm_bindgen]
impl WasmGame {
    #[wasm_bindgen(constructor)]
    pub fn new(seed: u32, difficulty: u8, scenario: &str) -> WasmGame {
        let sc = Scenario::from_str_opt(scenario).unwrap_or(Scenario::FullEvolution);
        let engine = PhilosopherEngine::new(seed, difficulty, sc);
        let (w, h) = dimensions_for_era(engine.state.era);
        WasmGame {
            engine,
            frame_buf: vec![0u8; w * h * 4],
            frame_w: w,
            frame_h: h,
        }
    }

    pub fn reset(&mut self, seed: u32, difficulty: u8, scenario: &str) {
        let sc = Scenario::from_str_opt(scenario).unwrap_or(Scenario::FullEvolution);
        self.engine.reset(seed, difficulty, sc);
    }

    pub fn step(&mut self, action_id: &str) -> bool {
        self.engine.step(action_id)
    }

    pub fn walk_to(&mut self, nx: f32, ny: f32) {
        self.engine.walk_to(nx, ny);
    }

    pub fn cycle_verb(&mut self) -> String {
        let v = self.engine.cycle_verb();
        serde_json::to_string(&v).unwrap_or_else(|_| "\"walk\"".to_string())
    }

    pub fn set_verb(&mut self, verb: &str) {
        let v = match verb {
            "walk" => Verb::Walk,
            "look" => Verb::Look,
            "talk" => Verb::Talk,
            "apply" => Verb::Apply,
            _ => Verb::Walk,
        };
        self.engine.set_verb(v);
    }

    pub fn select_concept(&mut self, concept: &str) {
        if concept.is_empty() {
            self.engine.select_concept(None);
        } else {
            self.engine.select_concept(Some(concept.to_string()));
        }
    }

    pub fn dismiss_ceremony(&mut self) {
        self.engine.dismiss_ceremony();
    }

    pub fn dismiss_dialogue(&mut self) {
        self.engine.dismiss_dialogue();
    }

    pub fn jump_to_scene(&mut self, scene_idx: usize) -> bool {
        self.engine.jump_to_scene(scene_idx)
    }

    pub fn room_exits_json(&self) -> String {
        serde_json::to_string(&self.engine.room_exits()).unwrap_or_else(|_| "[]".to_string())
    }

    pub fn state_json(&self) -> String {
        serde_json::to_string(&self.engine.state).unwrap_or_else(|_| "{}".to_string())
    }

    pub fn observe_json(&self) -> String {
        serde_json::to_string(&self.engine.observe()).unwrap_or_else(|_| "{}".to_string())
    }

    pub fn legal_actions_json(&self) -> String {
        serde_json::to_string(&self.engine.legal_actions()).unwrap_or_else(|_| "[]".to_string())
    }

    pub fn action_tags_json(&self, action_id: &str) -> String {
        serde_json::to_string(&self.engine.action_tags(action_id))
            .unwrap_or_else(|_| "[]".to_string())
    }

    pub fn cast_life_json(&self) -> String {
        serde_json::to_string(&self.engine.cast_actors()).unwrap_or_else(|_| "[]".to_string())
    }

    pub fn scenes_meta_json(&self) -> String {
        let list: Vec<SceneInfoDto> = SCENES
            .iter()
            .map(|s| SceneInfoDto {
                index: s.index,
                id: s.id.to_string(),
                era: s.base_era.id_str().to_string(),
                title_ko: s.title_ko.to_string(),
                title_en: s.title_en.to_string(),
                subtitle_ko: s.subtitle_ko.to_string(),
                subtitle_en: s.subtitle_en.to_string(),
                goal_ko: s.goal_ko.to_string(),
                goal_en: s.goal_en.to_string(),
                philosopher_ko: s.philosopher_ko.to_string(),
                philosopher_en: s.philosopher_en.to_string(),
                philosopher_id: s.philosopher_id.to_string(),
                bg_image: s.bg_image.to_string(),
            })
            .collect();
        serde_json::to_string(&list).unwrap_or_else(|_| "[]".to_string())
    }

    pub fn concept_cards_json(&self) -> String {
        serde_json::to_string(&all_concept_cards()).unwrap_or_else(|_| "[]".to_string())
    }

    pub fn status(&self) -> String {
        match self.engine.state.status {
            philosopher_core::GameStatus::Playing => "playing".into(),
            philosopher_core::GameStatus::Won => "won".into(),
            philosopher_core::GameStatus::Lost => "lost".into(),
        }
    }

    pub fn phase(&self) -> String {
        self.engine.state.scene_id.clone()
    }

    pub fn progress(&self) -> f32 {
        self.engine.progress()
    }

    pub fn snapshot_json(&self) -> String {
        self.engine.snapshot_json()
    }

    pub fn restore_json(&mut self, snap: &str) -> bool {
        self.engine.restore_json(snap)
    }

    pub fn hit_test_2d(&self, nx: f32, ny: f32) -> String {
        self.engine.hit_test_2d(nx, ny).unwrap_or_default()
    }

    pub fn render_2d_frame(&mut self, time_sec: f32, hovered_action: &str) -> Vec<u8> {
        let legal = self.engine.legal_actions();
        let hov = if hovered_action.is_empty() { None } else { Some(hovered_action) };
        let canvas = render_scene_2d(&self.engine.state, &legal, time_sec, hov);
        self.frame_w = canvas.width;
        self.frame_h = canvas.height;
        self.frame_buf = canvas.pixels;
        self.frame_buf.clone()
    }

    pub fn frame_width(&self) -> usize {
        self.frame_w
    }

    pub fn frame_height(&self) -> usize {
        self.frame_h
    }

    pub fn render_3d_frame_json(&self, time_sec: f32, yaw: f32, pitch: f32, dist: f32, aspect: f32, hovered: &str) -> String {
        let hov = if hovered.is_empty() { None } else { Some(hovered) };
        let frame = build_scene_3d(&self.engine.state, time_sec, yaw, pitch, dist, aspect, hov);
        serde_json::to_string(&frame).unwrap_or_else(|_| "{}".to_string())
    }

    pub fn pick_3d(&self, nx: f32, ny: f32, yaw: f32, pitch: f32, dist: f32, aspect: f32) -> String {
        pick_3d_target(&self.engine.state, nx, ny, yaw, pitch, dist, aspect).unwrap_or_default()
    }
}
