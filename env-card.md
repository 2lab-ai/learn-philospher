# Environment Card — `learn-philospher`

## Capability Trained
- **ID:** `dialectical-point-and-click-reasoning`
- **Summary:** Gather empirical/textual clues across eight philosophical scenes, distinguish authentic philosophical methods (`K1`–`K10`) from tempting fallacies, and progress through all five Evoland rendering eras from 8-bit monochrome to real-time 3D.

## Spaces
- **Observation (`observe(S)`):** JSON object containing `scenario`, `difficulty`, `scene_id`, `scene_index`, `era`, `part`, `turn`, `lucidity`, `max_lucidity`, `score`, `status`, `chest_ready`, `lens_active`, `clue_count`, `discovered`, `inventory`, `modern_monuments`, `active_prompt_topic`, `current_variant`, and `legal_action_ids`. Hidden future-scene debate variants are never exposed.
- **Actions (`legal(S)`):** Context-sensitive discrete point-and-click actions (`inspect-*`, `talk-*`, `propose-*`, `apply-*`, `open-chest-*`, `explore-3d-*`, fallacy distractors, plus idle `ponder-wait`).

## Task Splits & Difficulties
- **Scenarios:** `full-evolution` (Part 1 + Part 2 + Part 3 3D Demo), `ancient-part1` (Part 1 Ancient Philosophy 5 scenes), `modern-demo` (Part 3 3D Modern Philosophy Teaser).
- **Difficulties:** `0` (Guided, 6 Lucidity), `1` (Standard, 5 Lucidity, extra fallacy choices), `2` (Elenchus Hard, 3 Lucidity, strict fallacy penalties).
- **Splits:** `train` (`1000..1999`), `heldout` (`400000..499999`), `showcase` (`700000..709999`).

## Baselines & Reproducibility
- Informed baseline: `agents/informed.mjs` (reads only public observation & legal action list).
- Dual runtime parity: Rust core (`crates/philosopher-core`, compiled to WASM for browser) and deterministic Game-Anything VM rules (`game/rules.js`) are verified step-for-step via `node scripts/test-parity.mjs`.
