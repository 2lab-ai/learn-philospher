pub mod content;
pub mod engine;
pub mod model;
pub mod renderer2d;
pub mod scene3d;

pub use content::{all_concept_cards, SCENES};
pub use engine::PhilosopherEngine;
pub use model::*;
pub use renderer2d::{dimensions_for_era, render_scene_2d, Canvas2D};
pub use scene3d::{build_scene_3d, pick_3d_target, Scene3DFrame};

#[cfg(test)]
mod tests {
    use super::*;

    /// Non-linear winning path: visits Cave & Lyceum BEFORE finishing Ephesus & Agora, proving free exploration!
    const FULL_NONLINEAR_PATH: &[&str] = &[
        // Scene 0: 2-bit 320x200 Office Prologue -> eat Logos Pill -> Miletus Harbor (8bit-bw)
        "inspect-office-window",
        "inspect-office-board",
        "take-logos-pill",
        // Scene 1: Miletus Harbor (8bit-bw -> 8bit-color)
        "inspect-sea",
        "inspect-steam",
        "inspect-ice",
        "propose-arche-water",
        "open-chest-color",
        // Walk east to Ephesus, then straight through to Agora & Plato's Cave FIRST (non-linear!)
        "move-to-ephesus",
        "move-to-agora",
        "move-to-cave",
        "turn-prisoner-head",
        "inspect-cave-fire",
        "ascend-to-sun-idea",
        // Back to Agora -> Lyceum SECOND (triggers 16-bit evolution after any 2 ancient scenes!)
        "move-to-agora",
        "move-to-lyceum",
        "identify-final-cause",
        "balance-golden-mean",
        "open-chest-16bit",
        // Back to Agora -> solve Socrates THIRD
        "move-to-agora",
        "inspect-delphi-pillar",
        "talk-socrates",
        "apply-elenchus-gorgias",
        // Back to Ephesus -> solve Heraclitus/Parmenides FOURTH -> unlocks SVGA!
        "move-to-ephesus",
        "inspect-heraclitus-river",
        "inspect-parmenides-sphere",
        "resolve-ferryman-dialectic",
        "open-chest-svga",
        // Part 2 Bridge (unsealing Gate of Reason sweeps directly into Study, still freely backtrackable to Agora!)
        "apply-ockham-razor",
        "toggle-doubt-lens",
        "assert-cogito",
        "move-to-kant",
        "wear-kant-spectacles",
        "apply-categorical-imperative",
        "open-chest-3d",
        // Part 3: Modern Philosophy 3D Teaser Demo
        "explore-3d-nietzsche",
        "explore-3d-wittgenstein",
        "explore-3d-sartre",
        "affirm-existential-choice",
    ];

    #[test]
    fn full_nonlinear_evolution_wins_through_all_six_eras() {
        let mut engine = PhilosopherEngine::new(42, 1, Scenario::FullEvolution);
        assert_eq!(engine.state.era, Era::Bit2Mono);
        assert_eq!(engine.state.scene_id, "office-prologue");

        let mut seen_eras = vec![engine.state.era];
        for action in FULL_NONLINEAR_PATH {
            let ok = engine.step(action);
            assert!(ok, "action {} failed in scene {} (era {:?})", action, engine.state.scene_id, engine.state.era);
            if *seen_eras.last().unwrap() != engine.state.era {
                seen_eras.push(engine.state.era);
            }
        }

        assert_eq!(engine.state.status, GameStatus::Won);
        assert_eq!(engine.state.lucidity, 5);
        assert_eq!(engine.state.rule_violations, 0);
        assert_eq!(
            seen_eras,
            vec![
                Era::Bit2Mono,
                Era::Bit8Bw,
                Era::Bit8Color,
                Era::Bit16Scumm,
                Era::SvgaPainterly,
                Era::WebGl3D,
            ]
        );
        assert_eq!(engine.progress(), 1.0);
    }

    #[test]
    fn revisited_earlier_rooms_stay_upgraded_to_unlocked_era() {
        let mut engine = PhilosopherEngine::new(42, 1, Scenario::FullEvolution);
        for act in &FULL_NONLINEAR_PATH[..19] {
            assert!(engine.step(act));
        }
        assert_eq!(engine.state.max_unlocked_era, Era::Bit16Scumm);
        // Walk all the way back to Miletus Harbor — it stays upgraded in 16-bit!
        assert!(engine.step("move-to-agora"));
        assert!(engine.step("move-to-ephesus"));
        assert!(engine.step("move-to-miletus"));
        assert_eq!(engine.state.scene_id, "miletus-harbor");
        assert_eq!(engine.state.era, Era::Bit16Scumm);
    }

    #[test]
    fn repeated_fallacies_trigger_loss_with_clear_cause() {
        let mut engine = PhilosopherEngine::new(7, 2, Scenario::FullEvolution);
        assert!(engine.step("take-logos-pill"));
        assert_eq!(engine.state.lucidity, 3);
        for _ in 0..3 {
            assert!(engine.step("claim-poseidon-myth"));
        }
        assert_eq!(engine.state.status, GameStatus::Lost);
        assert_eq!(engine.state.lucidity, 0);
        assert!(engine.state.loss_cause.is_some());
        assert!(engine.legal_actions().is_empty());
    }

    #[test]
    fn deterministic_replay_and_snapshot_restore() {
        let mut a = PhilosopherEngine::new(1337, 1, Scenario::FullEvolution);
        let mut b = PhilosopherEngine::new(1337, 1, Scenario::FullEvolution);
        for act in &FULL_NONLINEAR_PATH[..14] {
            assert!(a.step(act));
            assert!(b.step(act));
        }
        let snap = a.snapshot_json();
        assert_eq!(snap, b.snapshot_json());

        assert!(a.step(FULL_NONLINEAR_PATH[14]));
        assert!(a.restore_json(&snap));
        assert_eq!(a.snapshot_json(), snap);
    }

    #[test]
    fn ancient_part1_and_modern_demo_scenarios_work() {
        let mut ancient = PhilosopherEngine::new(10, 1, Scenario::AncientPart1);
        for act in &FULL_NONLINEAR_PATH[..27] {
            assert!(ancient.step(act), "failed ancient step {}", act);
        }
        assert_eq!(ancient.state.status, GameStatus::Won);

        let mut modern = PhilosopherEngine::new(10, 1, Scenario::ModernDemo);
        assert_eq!(modern.state.era, Era::WebGl3D);
        for act in [
            "explore-3d-nietzsche",
            "explore-3d-wittgenstein",
            "explore-3d-sartre",
            "affirm-existential-choice",
        ] {
            assert!(modern.step(act));
        }
        assert_eq!(modern.state.status, GameStatus::Won);
    }

    #[test]
    fn era_serde_names_match_ga_manifest() {
        assert_eq!(serde_json::to_string(&Era::Bit2Mono).unwrap(), "\"2bit-mono\"");
        assert_eq!(serde_json::to_string(&Era::Bit8Bw).unwrap(), "\"8bit-bw\"");
        assert_eq!(serde_json::to_string(&Era::Bit8Color).unwrap(), "\"8bit-color\"");
        assert_eq!(serde_json::to_string(&Era::Bit16Scumm).unwrap(), "\"16bit-scumm\"");
        assert_eq!(serde_json::to_string(&Era::SvgaPainterly).unwrap(), "\"svga-painterly\"");
        assert_eq!(serde_json::to_string(&Era::WebGl3D).unwrap(), "\"3d-webgl\"");
    }
}
