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

    const FULL_WINNING_PATH: &[&str] = &[
        // Scene 0: Miletus (8-bit B&W, K1)
        "inspect-sea",
        "inspect-steam",
        "inspect-ice",
        "propose-arche-water",
        "open-chest-color",
        // Scene 1: Ephesus & Elea (8-bit Color, K2)
        "inspect-heraclitus-river",
        "inspect-parmenides-sphere",
        "resolve-ferryman-dialectic",
        "open-chest-16bit",
        // Scene 2: Athens Agora (16-bit VGA, K3)
        "inspect-delphi-pillar",
        "talk-socrates",
        "apply-elenchus-gorgias",
        // Scene 3: Plato's Cave (16-bit VGA, K4)
        "turn-prisoner-head",
        "inspect-cave-fire",
        "ascend-to-sun-idea",
        // Scene 4: Aristotle's Lyceum (16-bit VGA, K5 & K6)
        "identify-final-cause",
        "balance-golden-mean",
        "open-chest-svga",
        // Scene 5: Ockham & Descartes Study (SVGA Painterly, K7 & K8)
        "apply-ockham-razor",
        "toggle-doubt-lens",
        "assert-cogito",
        // Scene 6: Kant's Clocktower (SVGA Painterly, K9)
        "wear-kant-spectacles",
        "apply-categorical-imperative",
        "open-chest-3d",
        // Scene 7: Modern Philosophy 3D Teaser Demo (WebGL2 3D, K10)
        "explore-3d-nietzsche",
        "explore-3d-wittgenstein",
        "explore-3d-sartre",
        "affirm-existential-choice",
    ];

    #[test]
    fn full_evolution_path_wins_and_evolves_through_all_five_eras() {
        let mut engine = PhilosopherEngine::new(42, 1, Scenario::FullEvolution);
        assert_eq!(engine.state.era, Era::Bit8Bw);
        assert_eq!(engine.state.status, GameStatus::Playing);

        let mut seen_eras = vec![engine.state.era];
        for action in FULL_WINNING_PATH {
            let ok = engine.step(action);
            assert!(ok, "action {} should succeed in scene {}", action, engine.state.scene_id);
            if *seen_eras.last().unwrap() != engine.state.era {
                seen_eras.push(engine.state.era);
            }
        }

        assert_eq!(engine.state.status, GameStatus::Won);
        assert_eq!(engine.state.lucidity, 5);
        assert_eq!(engine.state.rule_violations, 0);
        assert!(engine.state.rule_follows >= 10);
        assert_eq!(
            seen_eras,
            vec![
                Era::Bit8Bw,
                Era::Bit8Color,
                Era::Bit16Scumm,
                Era::SvgaPainterly,
                Era::WebGl3D
            ]
        );
        assert_eq!(engine.progress(), 1.0);
    }

    #[test]
    fn repeated_fallacies_trigger_loss_with_clear_cause() {
        let mut engine = PhilosopherEngine::new(7, 2, Scenario::FullEvolution);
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
        for act in &FULL_WINNING_PATH[..10] {
            assert!(a.step(act));
            assert!(b.step(act));
        }
        let snap = a.snapshot_json();
        assert_eq!(snap, b.snapshot_json());

        assert!(a.step(FULL_WINNING_PATH[10]));
        assert!(a.restore_json(&snap));
        assert_eq!(a.snapshot_json(), snap);
    }

    #[test]
    fn ancient_part1_and_modern_demo_scenarios_work() {
        let mut ancient = PhilosopherEngine::new(10, 1, Scenario::AncientPart1);
        for act in &FULL_WINNING_PATH[..18] {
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
        assert_eq!(serde_json::to_string(&Era::Bit8Bw).unwrap(), "\"8bit-bw\"");
        assert_eq!(serde_json::to_string(&Era::Bit8Color).unwrap(), "\"8bit-color\"");
        assert_eq!(serde_json::to_string(&Era::Bit16Scumm).unwrap(), "\"16bit-scumm\"");
        assert_eq!(serde_json::to_string(&Era::SvgaPainterly).unwrap(), "\"svga-painterly\"");
        assert_eq!(serde_json::to_string(&Era::WebGl3D).unwrap(), "\"3d-webgl\"");
    }

    #[test]
    fn renderer2d_and_scene3d_produce_nonempty_frames_for_all_scenes() {
        let mut engine = PhilosopherEngine::new(1, 1, Scenario::FullEvolution);
        for scene_step in [0usize, 5, 9, 12, 15, 18, 21] {
            engine.reset(1, 1, Scenario::FullEvolution);
            for act in &FULL_WINNING_PATH[..scene_step] {
                engine.step(act);
            }
            let legal = engine.legal_actions();
            let canvas = render_scene_2d(&engine.state, &legal, 1.5, None);
            assert_eq!(canvas.pixels.len(), canvas.width * canvas.height * 4);
            assert!(canvas.pixels.iter().any(|&v| v > 20));
        }

        let modern = PhilosopherEngine::new(1, 1, Scenario::ModernDemo);
        let frame = build_scene_3d(&modern.state, 1.0, 0.25, 0.42, 7.6, 1.6, None);
        assert!(frame.vertices.len() > 900);
        assert_eq!(frame.targets.len(), 3);
        let t0 = &frame.targets[0];
        let picked = pick_3d_target(&modern.state, t0.screen_x, t0.screen_y, 0.25, 0.42, 7.6, 1.6);
        assert_eq!(picked.as_deref(), Some(t0.action_id.as_str()));
    }
}
