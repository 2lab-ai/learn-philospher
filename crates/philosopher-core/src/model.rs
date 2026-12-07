use serde::{Deserialize, Serialize};

/// Six Evoland-style graphical and mechanical evolution eras (Prologue 2-bit -> 8-bit -> 3D).
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
pub enum Era {
    /// Era -1 (index 0): 2-bit Pure Monochrome 320x200 Prologue (Detective Office + Logos Pill)
    #[serde(rename = "2bit-mono")]
    Bit2Mono = 0,
    /// Era 0 (index 1): 8-bit Monochrome (Game Boy 4-shade LCD harbor start)
    #[serde(rename = "8bit-bw")]
    Bit8Bw = 1,
    /// Era 1 (index 2): 8-bit Color (NES/EGA 16-color palette, concept bag, connected ancient coast)
    #[serde(rename = "8bit-color")]
    Bit8Color = 2,
    /// Era 2 (index 3): 16-bit LucasArts / Sam & Max VGA (256-color pixel art, 4-verb cursor)
    #[serde(rename = "16bit-scumm")]
    Bit16Scumm = 3,
    /// Era 3 (index 4): SVGA Painterly 2.5D (high-res Blender lighting, doubt & a-priori lenses)
    #[serde(rename = "svga-painterly")]
    SvgaPainterly = 4,
    /// Era 4 (index 5): Real-Time 3D WebGL2 (walkable 3D Blender cafe + 3D detective duo)
    #[serde(rename = "3d-webgl")]
    WebGl3D = 5,
}

impl Era {
    pub fn from_index(idx: u8) -> Self {
        match idx {
            0 => Era::Bit2Mono,
            1 => Era::Bit8Bw,
            2 => Era::Bit8Color,
            3 => Era::Bit16Scumm,
            4 => Era::SvgaPainterly,
            _ => Era::WebGl3D,
        }
    }

    pub fn index(self) -> u8 {
        self as u8
    }

    pub fn id_str(self) -> &'static str {
        match self {
            Era::Bit2Mono => "2bit-mono",
            Era::Bit8Bw => "8bit-bw",
            Era::Bit8Color => "8bit-color",
            Era::Bit16Scumm => "16bit-scumm",
            Era::SvgaPainterly => "svga-painterly",
            Era::WebGl3D => "3d-webgl",
        }
    }
}

/// Curriculum parts matching the requested progression.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Part {
    Prologue,
    Ancient,
    Bridge,
    ModernDemo,
}

/// Classic Sam & Max style verb cursor modes.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Verb {
    Walk,
    Look,
    Talk,
    Apply,
}

impl Verb {
    pub fn next(self) -> Self {
        match self {
            Verb::Walk => Verb::Look,
            Verb::Look => Verb::Talk,
            Verb::Talk => Verb::Apply,
            Verb::Apply => Verb::Walk,
        }
    }
}

/// Playable scenarios (Game-Anything env scenarios).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Scenario {
    FullEvolution,
    AncientPart1,
    ModernDemo,
}

impl Scenario {
    pub fn from_str_opt(s: &str) -> Option<Self> {
        match s {
            "full-evolution" => Some(Scenario::FullEvolution),
            "ancient-part1" => Some(Scenario::AncientPart1),
            "modern-demo" => Some(Scenario::ModernDemo),
            _ => None,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Scenario::FullEvolution => "full-evolution",
            Scenario::AncientPart1 => "ancient-part1",
            Scenario::ModernDemo => "modern-demo",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum GameStatus {
    Playing,
    Won,
    Lost,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum ActionKind {
    Inspect,
    Talk,
    Solve,
    Fallacy,
    Chest,
    Lens,
    Travel,
    Idle,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LegalAction {
    pub id: String,
    pub label_ko: String,
    pub label_en: String,
    #[serde(rename = "type")]
    pub action_type: String,
    pub kind: ActionKind,
    pub hotspot_id: String,
    /// Normalized [0..1] x, y, w, h for 2D scene hit-testing
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub idle: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub rule_id: Option<String>,
    pub recommended_verb: Verb,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DialogueEntry {
    pub speaker: String,
    pub speaker_role: String,
    pub text_ko: String,
    pub text_en: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub voice_id: Option<String>,
}

/// One voiced line inside an Important 3D Portrait Conversation (Top-70% 3D + Bottom-30% Karaoke).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PortraitLine {
    pub voice_id: String,
    pub speaker_id: String,
    pub speaker_ko: String,
    pub speaker_en: String,
    pub title_ko: String,
    pub title_en: String,
    pub side: String, // "left" or "right"
    pub text_ko: String,
    pub text_en: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PortraitChoice {
    pub action_id: String,
    pub label_ko: String,
    pub label_en: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImportantDialogue {
    pub id: String,
    pub left_char: String,
    pub right_char: String,
    pub lines: Vec<PortraitLine>,
    pub choices: Vec<PortraitChoice>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RoomExit {
    pub action_id: String,
    pub target_scene_id: String,
    pub label_ko: String,
    pub label_en: String,
    pub edge: String, // "left", "right", "up"
    pub x: f32,
    pub y: f32,
    pub unlocked: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EvolutionCeremony {
    pub era_id: String,
    pub title_ko: String,
    pub title_en: String,
    pub subtitle_ko: String,
    pub subtitle_en: String,
    pub features_ko: Vec<String>,
    pub features_en: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConceptCard {
    pub id: String,
    pub rule_id: String,
    pub era: Era,
    pub philosopher_ko: String,
    pub philosopher_en: String,
    pub title_ko: String,
    pub title_en: String,
    pub summary_ko: String,
    pub summary_en: String,
    pub quote_ko: String,
    pub quote_en: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CastActor {
    pub id: String,
    pub role: String,
    pub name_ko: String,
    pub name_en: String,
    pub x: f32,
    pub y: f32,
    pub height_px: f32,
    pub pose: String,
    pub pose_rev: u32,
    pub last_action: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GameState {
    pub seed: u32,
    pub rng_state: u32,
    pub difficulty: u8,
    pub scenario: Scenario,
    pub turn: u32,
    pub scene_idx: usize,
    pub scene_id: String,
    pub part: Part,
    pub era: Era,
    pub max_unlocked_era: Era,
    pub lucidity: i32,
    pub max_lucidity: i32,
    pub score: i32,
    pub status: GameStatus,
    pub active_verb: Verb,
    pub selected_concept: Option<String>,
    pub lens_active: bool,
    pub chest_ready: bool,
    pub evolved_count: u8,
    pub duo_x: f32,
    pub duo_y: f32,
    pub facing: i8,
    pub pose_rev: u32,
    pub last_action_id: String,
    pub last_outcome: String,
    pub loss_cause: Option<String>,
    pub discovered: Vec<String>,
    pub inventory: Vec<String>,
    pub solved_scenes: Vec<usize>,
    pub dialogue: Vec<DialogueEntry>,
    pub important_dialogue: Option<ImportantDialogue>,
    pub rule_note_ko: String,
    pub rule_note_en: String,
    pub evolution_ceremony: Option<EvolutionCeremony>,
    pub rule_follows: u32,
    pub rule_violations: u32,
    pub content_visited: Vec<String>,
    pub events: Vec<String>,
    pub scene_variants: Vec<u8>,
    pub modern_monuments: Vec<String>,
}

/// Public observation exposed to Game-Anything RL/LLM agents.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PublicObservation {
    pub scenario: String,
    pub difficulty: u8,
    pub scene_id: String,
    pub scene_index: usize,
    pub era: String,
    pub part: String,
    pub turn: u32,
    pub lucidity: i32,
    pub max_lucidity: i32,
    pub score: i32,
    pub status: String,
    pub chest_ready: bool,
    pub lens_active: bool,
    pub clue_count: usize,
    pub discovered: Vec<String>,
    pub inventory: Vec<String>,
    pub modern_monuments: Vec<String>,
    pub active_prompt_topic: String,
    pub current_variant: u8,
    pub legal_action_ids: Vec<String>,
}
