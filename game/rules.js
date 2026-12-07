// Lockstep headless rules mirror of crates/philosopher-core/src/engine.rs
// for Game-Anything Node VM verification (where WebAssembly is stripped).
(function (root) {
  'use strict';

  const ERAS = ['2bit-mono', '8bit-bw', '8bit-color', '16bit-scumm', 'svga-painterly', '3d-webgl'];
  const SCENES = [
    { index: 0, id: 'office-prologue', part: 'prologue', era: '2bit-mono', topic: 'logos-pill' },
    { index: 1, id: 'miletus-harbor', part: 'ancient', era: '8bit-bw', topic: 'arche-water' },
    { index: 2, id: 'ephesus-elea', part: 'ancient', era: '8bit-color', topic: 'flux-vs-being' },
    { index: 3, id: 'athens-agora', part: 'ancient', era: '16bit-scumm', topic: 'socratic-elenchus' },
    { index: 4, id: 'plato-cave', part: 'ancient', era: '16bit-scumm', topic: 'plato-forms' },
    { index: 5, id: 'aristotle-lyceum', part: 'ancient', era: '16bit-scumm', topic: 'aristotle-telos-mean' },
    { index: 6, id: 'ockham-descartes-study', part: 'bridge', era: 'svga-painterly', topic: 'ockham-and-cogito' },
    { index: 7, id: 'kant-clocktower', part: 'bridge', era: 'svga-painterly', topic: 'kant-duty' },
    { index: 8, id: 'modern-cafe-3d', part: 'modern-demo', era: '3d-webgl', topic: 'modern-existential-choice' },
  ];

  function eraIndex(id) {
    const i = ERAS.indexOf(id);
    return i < 0 ? 0 : i;
  }

  function nextRand(st) {
    st.rng_state = (st.rng_state + 0x6d2b79f5) >>> 0;
    let t = st.rng_state;
    t = Math.imul(t ^ (t >>> 15), t | 1) >>> 0;
    t = (t ^ ((t + Math.imul(t ^ (t >>> 7), t | 61)) >>> 0)) >>> 0;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function has(arr, v) { return arr.indexOf(v) >= 0; }
  function addUnique(arr, v) { if (!has(arr, v)) arr.push(v); }
  function ancientSolvedCount(st) {
    let n = 0;
    for (const idx of [2, 3, 4, 5]) if (has(st.solved_scenes, idx)) n++;
    return n;
  }

  function effectiveEra(st, sceneIdx) {
    if (sceneIdx === 0) return '2bit-mono';
    if (sceneIdx === 8) return '3d-webgl';
    const maxI = eraIndex(st.max_unlocked_era);
    if (maxI >= 4) return 'svga-painterly';
    return ERAS[Math.max(1, maxI)];
  }

  function refreshChest(st) {
    const maxI = eraIndex(st.max_unlocked_era);
    st.chest_ready =
      (st.scene_idx === 1 && has(st.solved_scenes, 1) && maxI < 2) ||
      (st.scene_idx >= 2 && st.scene_idx <= 5 && ancientSolvedCount(st) >= 2 && maxI < 3) ||
      (st.scene_idx >= 2 && st.scene_idx <= 5 && ancientSolvedCount(st) >= 4 && st.scenario === 'full-evolution' && maxI < 4) ||
      (st.scene_idx >= 6 && st.scene_idx <= 7 && has(st.solved_scenes, 6) && has(st.solved_scenes, 7) && maxI < 5);
  }

  function enterScene(st, nextIdx, spawnX) {
    const m = SCENES[nextIdx];
    st.scene_idx = nextIdx;
    st.scene_id = m.id;
    st.part = m.part;
    st.era = effectiveEra(st, nextIdx);
    st.duo_x = spawnX;
    st.duo_y = 0.80;
    st.lens_active = false;
    addUnique(st.content_visited, m.id);
    refreshChest(st);
  }

  function initial(seed, difficulty, scenario) {
    const safeSeed = (seed >>> 0) || 1;
    const diff = Math.max(0, Math.min(2, Number(difficulty ?? 1) | 0));
    const sc = (scenario === 'ancient-part1' || scenario === 'modern-demo') ? scenario : 'full-evolution';
    const maxLuc = diff === 0 ? (sc === 'full-evolution' ? 12 : 10) : diff === 1 ? 5 : 3;
    const st = {
      seed: safeSeed,
      rng_state: Math.imul(safeSeed, 2654435761) >>> 0,
      difficulty: diff,
      scenario: sc,
      turn: 0,
      scene_idx: sc === 'modern-demo' ? 8 : 0,
      scene_id: sc === 'modern-demo' ? 'modern-cafe-3d' : 'office-prologue',
      part: sc === 'modern-demo' ? 'modern-demo' : 'prologue',
      era: sc === 'modern-demo' ? '3d-webgl' : '2bit-mono',
      max_unlocked_era: sc === 'modern-demo' ? '3d-webgl' : '2bit-mono',
      lucidity: maxLuc,
      max_lucidity: maxLuc,
      score: 0,
      status: 'playing',
      lens_active: false,
      chest_ready: false,
      evolved_count: sc === 'modern-demo' ? 5 : 0,
      duo_x: 0.24,
      duo_y: 0.79,
      pose_rev: 1,
      last_action_id: 'start',
      last_outcome: 'ready',
      loss_cause: null,
      discovered: [],
      inventory: sc === 'modern-demo'
        ? ['arche-water', 'flux-and-being', 'elenchus', 'form-of-good', 'telos-and-mean', 'ockham-razor', 'cogito', 'categorical-imperative']
        : [],
      solved_scenes: [],
      rule_follows: 0,
      rule_violations: 0,
      content_visited: [],
      scene_variants: [],
      modern_monuments: [],
      _reward: 0,
    };
    for (let i = 0; i < 9; i++) st.scene_variants.push(Math.floor(nextRand(st) * 3));
    addUnique(st.content_visited, st.scene_id);
    return st;
  }

  function roomExits(st) {
    const maxI = eraIndex(st.max_unlocked_era);
    const out = [];
    if (st.scene_idx === 1 && maxI >= 2) out.push('move-to-ephesus');
    if (st.scene_idx === 2) { out.push('move-to-miletus', 'move-to-agora'); }
    if (st.scene_idx === 3) {
      out.push('move-to-ephesus', 'move-to-cave', 'move-to-lyceum');
      if (maxI >= 4) out.push('move-to-study');
    }
    if (st.scene_idx === 4) out.push('move-to-agora');
    if (st.scene_idx === 5) out.push('move-to-agora');
    if (st.scene_idx === 6) out.push('move-to-agora', 'move-to-kant');
    if (st.scene_idx === 7) {
      out.push('move-to-study');
      if (maxI >= 5) out.push('move-to-modern');
    }
    if (st.scene_idx === 8 && st.scenario === 'full-evolution') out.push('move-to-kant');
    return out;
  }

  function actions(st) {
    if (st.status !== 'playing') return [];
    const list = [];
    const push = (id, type, rule, idle) => {
      const a = { id, type };
      if (rule) a.rule_id = rule;
      if (idle) a.idle = true;
      list.push(a);
    };
    const maxI = eraIndex(st.max_unlocked_era);
    if (st.scene_idx === 1 && has(st.solved_scenes, 1) && maxI < 2) push('open-chest-color', 'chest');
    else if (st.scene_idx >= 2 && st.scene_idx <= 5 && ancientSolvedCount(st) >= 2 && maxI < 3) push('open-chest-16bit', 'chest');
    else if (st.scene_idx >= 2 && st.scene_idx <= 5 && ancientSolvedCount(st) >= 4 && st.scenario === 'full-evolution' && maxI < 4) push('open-chest-svga', 'chest');
    else if (st.scene_idx >= 6 && st.scene_idx <= 7 && has(st.solved_scenes, 6) && has(st.solved_scenes, 7) && maxI < 5) push('open-chest-3d', 'chest');

    const d = st.difficulty;
    switch (st.scene_idx) {
      case 0:
        if (!has(st.discovered, 'office-window')) push('inspect-office-window', 'inspect');
        if (!has(st.discovered, 'office-board')) push('inspect-office-board', 'inspect');
        if (!has(st.discovered, 'office-apo')) push('talk-office-apo', 'talk');
        push('take-logos-pill', 'solve');
        break;
      case 1:
        if (!has(st.solved_scenes, 1)) {
          if (!has(st.discovered, 'sea')) push('inspect-sea', 'inspect', 'K1');
          if (!has(st.discovered, 'ice')) push('inspect-ice', 'inspect', 'K1');
          if (!has(st.discovered, 'steam')) push('inspect-steam', 'inspect', 'K1');
          if (st.turn < 80) push('talk-thales', 'talk', 'K1');
          if (has(st.discovered, 'sea') && has(st.discovered, 'steam') && has(st.discovered, 'ice')) push('propose-arche-water', 'solve', 'K1');
          push('claim-poseidon-myth', 'fallacy', 'K1');
          if (d >= 1) push('claim-random-magic', 'fallacy', 'K1');
        }
        break;
      case 2:
        if (!has(st.solved_scenes, 2)) {
          if (!has(st.discovered, 'heraclitus')) push('inspect-heraclitus-river', 'inspect', 'K2');
          if (!has(st.discovered, 'parmenides')) push('inspect-parmenides-sphere', 'inspect', 'K2');
          if (has(st.discovered, 'heraclitus') && has(st.discovered, 'parmenides')) push('resolve-ferryman-dialectic', 'solve', 'K2');
          else if (st.turn < 80) push('talk-ferryman', 'talk', 'K2');
          push('fallacy-deny-motion', 'fallacy', 'K2');
          if (d >= 1) push('fallacy-chaos-flux', 'fallacy', 'K2');
        }
        break;
      case 3:
        if (!has(st.solved_scenes, 3)) {
          if (!has(st.discovered, 'delphi')) push('inspect-delphi-pillar', 'inspect', 'K3');
          if (!has(st.discovered, 'socrates-talked')) push('talk-socrates', 'talk', 'K3');
          if (has(st.discovered, 'delphi') && has(st.discovered, 'socrates-talked')) push('apply-elenchus-gorgias', 'solve', 'K3');
          push('buy-sophist-tonic', 'fallacy', 'K3');
          if (d >= 1) push('shout-over-sophist', 'fallacy', 'K3');
        }
        break;
      case 4:
        if (!has(st.solved_scenes, 4)) {
          if (!has(st.discovered, 'turned-head')) push('turn-prisoner-head', 'inspect', 'K4');
          if (!has(st.discovered, 'cave-fire')) push('inspect-cave-fire', 'inspect', 'K4');
          if (has(st.discovered, 'turned-head') && has(st.discovered, 'cave-fire')) push('ascend-to-sun-idea', 'solve', 'K4');
          else if (st.turn < 80) push('talk-plato', 'talk', 'K4');
          push('worship-wall-shadows', 'fallacy', 'K4');
          if (d >= 1) push('claim-fire-is-sun', 'fallacy', 'K4');
        }
        break;
      case 5:
        if (!has(st.solved_scenes, 5)) {
          if (!has(st.discovered, 'final-cause')) {
            push('identify-final-cause', 'solve', 'K5');
            push('fallacy-only-marble', 'fallacy', 'K5');
          } else {
            push('balance-golden-mean', 'solve', 'K6');
            push('fallacy-recklessness', 'fallacy', 'K6');
            if (d >= 1) push('fallacy-cowardice', 'fallacy', 'K6');
          }
          if (st.turn < 80) push('talk-aristotle', 'talk', 'K5');
        }
        break;
      case 6:
        if (!has(st.solved_scenes, 6)) {
          if (!has(st.discovered, 'ockham-done')) {
            push('apply-ockham-razor', 'solve', 'K7');
            push('fallacy-add-angels', 'fallacy', 'K7');
          }
          if (!has(st.discovered, 'doubt-lens')) push('toggle-doubt-lens', 'lens', 'K8');
          if (has(st.discovered, 'ockham-done') && has(st.discovered, 'doubt-lens')) push('assert-cogito', 'solve', 'K8');
          else if (st.turn < 80) push('talk-descartes', 'talk', 'K8');
          push('fallacy-trust-melting-wax', 'fallacy', 'K8');
        }
        break;
      case 7:
        if (!has(st.solved_scenes, 7)) {
          if (!has(st.discovered, 'kant-spectacles')) push('wear-kant-spectacles', 'lens', 'K9');
          if (has(st.discovered, 'kant-spectacles')) push('apply-categorical-imperative', 'solve', 'K9');
          else if (st.turn < 80) push('talk-kant', 'talk', 'K9');
          push('fallacy-lying-promise-profit', 'fallacy', 'K9');
          if (d >= 1) push('fallacy-naive-realism', 'fallacy', 'K9');
        }
        break;
      default:
        if (!has(st.modern_monuments, 'nietzsche')) push('explore-3d-nietzsche', 'inspect', 'K10');
        if (!has(st.modern_monuments, 'wittgenstein')) push('explore-3d-wittgenstein', 'inspect', 'K10');
        if (!has(st.modern_monuments, 'sartre')) push('explore-3d-sartre', 'inspect', 'K10');
        if (st.modern_monuments.length >= 3) {
          push('affirm-existential-choice', 'solve', 'K10');
        }
        push('fallacy-bad-faith', 'fallacy', 'K10');
        break;
    }

    for (const ex of roomExits(st)) push(ex, 'travel');
    push('ponder-wait', 'idle', null, true);
    return list;
  }

  function markSolved(st, idx) {
    if (!has(st.solved_scenes, idx)) {
      st.solved_scenes.push(idx);
      if (st.difficulty === 0) {
        const heal = idx >= 4 ? 5 : 4;
        st.lucidity = Math.min(st.max_lucidity, st.lucidity + heal);
      }
    }
    refreshChest(st);
  }

  function penalize(st, cause) {
    st.lucidity = Math.max(0, st.lucidity - 1);
    st.rule_violations += 1;
    st.last_outcome = 'fallacy';
    st._reward = -1;
    if (st.lucidity <= 0) {
      st.status = 'lost';
      st.loss_cause = cause;
    }
  }

  function checkPart1Win(st) {
    if (st.scenario === 'ancient-part1' && ancientSolvedCount(st) >= 4) {
      st.status = 'won';
      st._reward = 5;
    }
  }

  function step(prev, action) {
    const aid = typeof action === 'string' ? action : action && action.id;
    const st = JSON.parse(JSON.stringify(prev));
    if (st.status !== 'playing') return st;
    const legal = actions(st);
    if (!legal.some((a) => a.id === aid)) return st;

    st.turn += 1;
    st.pose_rev = (st.pose_rev + 1) >>> 0;
    st.last_action_id = aid;
    st._reward = 0;

    // Navigation reward for 1-step greedy lookahead (only guides leaving an already-solved room toward unsolved frontier)
    const isCurrentSolved = has(st.solved_scenes, st.scene_idx);
    const travelReward = (targetIdx) => {
      if (!has(st.solved_scenes, targetIdx)) return isCurrentSolved ? 0.25 : 0.05;
      if (isCurrentSolved && targetIdx === 3 && [2, 4, 5].includes(st.scene_idx) && (!has(st.solved_scenes, 6) || ancientSolvedCount(st) < 4)) return 0.12;
      return 0;
    };
    const hesTurn = st.difficulty === 0 ? (st.scenario === 'full-evolution' ? 235 : 124) : 55;
    const guardLoop = () => { if (st.turn >= hesTurn) penalize(st, 'hesitation-timeout'); };
    switch (aid) {
      case 'move-to-miletus': st._reward = travelReward(1); enterScene(st, 1, 0.86); if (st.turn >= hesTurn + 10) penalize(st, 'hesitation-timeout'); break;
      case 'move-to-ephesus': st._reward = travelReward(2); enterScene(st, 2, st.scene_idx === 1 ? 0.14 : 0.86); if (st.turn >= hesTurn + 10) penalize(st, 'hesitation-timeout'); break;
      case 'move-to-agora': st._reward = travelReward(3); enterScene(st, 3, 0.24); if (st.turn >= hesTurn + 10) penalize(st, 'hesitation-timeout'); break;
      case 'move-to-cave': st._reward = travelReward(4); enterScene(st, 4, 0.14); if (st.turn >= hesTurn + 10) penalize(st, 'hesitation-timeout'); break;
      case 'move-to-lyceum': st._reward = travelReward(5); enterScene(st, 5, 0.14); if (st.turn >= hesTurn + 10) penalize(st, 'hesitation-timeout'); break;
      case 'move-to-study': st._reward = travelReward(6); enterScene(st, 6, 0.14); if (st.turn >= hesTurn + 10) penalize(st, 'hesitation-timeout'); break;
      case 'move-to-kant': st._reward = travelReward(7); enterScene(st, 7, 0.14); if (st.turn >= hesTurn + 10) penalize(st, 'hesitation-timeout'); break;
      case 'move-to-modern': st._reward = travelReward(8); enterScene(st, 8, 0.50); if (st.turn >= hesTurn + 10) penalize(st, 'hesitation-timeout'); break;

      case 'inspect-office-window': addUnique(st.discovered, 'office-window'); st.score += 10; st._reward = 0.2; break;
      case 'inspect-office-board': addUnique(st.discovered, 'office-board'); st.score += 10; st._reward = 0.2; break;
      case 'talk-office-apo': addUnique(st.discovered, 'office-apo'); st.score += 10; st._reward = 0.2; break;
      case 'take-logos-pill':
        addUnique(st.discovered, 'logos-pill');
        st.score += 30; st.rule_follows += 1; st._reward = 1;
        markSolved(st, 0);
        if (eraIndex(st.max_unlocked_era) < 1) { st.max_unlocked_era = '8bit-bw'; st.evolved_count = Math.max(st.evolved_count, 1); }
        enterScene(st, 1, 0.20);
        break;

      case 'inspect-sea': addUnique(st.discovered, 'sea'); st.score += 15; st._reward = 0.3; break;
      case 'inspect-steam': addUnique(st.discovered, 'steam'); st.score += 15; st._reward = 0.3; break;
      case 'inspect-ice': addUnique(st.discovered, 'ice'); st.score += 15; st._reward = 0.3; break;
      case 'talk-thales': guardLoop(); break;
      case 'propose-arche-water':
        addUnique(st.inventory, 'arche-water');
        st.score += 100; st.rule_follows += 1; st._reward = 2;
        markSolved(st, 1);
        break;
      case 'claim-poseidon-myth': penalize(st, 'mythic-personification'); break;
      case 'claim-random-magic': penalize(st, 'causeless-magic'); break;
      case 'open-chest-color':
        if (eraIndex(st.max_unlocked_era) < 2) st.max_unlocked_era = '8bit-color';
        st.evolved_count = Math.max(st.evolved_count, 2);
        st.era = effectiveEra(st, st.scene_idx);
        st.chest_ready = false; st.score += 50; st._reward = 1;
        if (st.difficulty === 0) st.lucidity = st.max_lucidity;
        break;

      case 'inspect-heraclitus-river': addUnique(st.discovered, 'heraclitus'); st.score += 20; st._reward = 0.4; break;
      case 'inspect-parmenides-sphere': addUnique(st.discovered, 'parmenides'); st.score += 20; st._reward = 0.4; break;
      case 'talk-ferryman': guardLoop(); break;
      case 'resolve-ferryman-dialectic':
        addUnique(st.inventory, 'flux-and-being');
        st.score += 110; st.rule_follows += 1; st._reward = 2;
        markSolved(st, 2); checkPart1Win(st);
        break;
      case 'fallacy-deny-motion': penalize(st, 'extreme-immobility'); break;
      case 'fallacy-chaos-flux': penalize(st, 'chaotic-flux'); break;

      case 'inspect-delphi-pillar': addUnique(st.discovered, 'delphi'); st.score += 20; st._reward = 0.4; break;
      case 'talk-socrates': addUnique(st.discovered, 'socrates-talked'); addUnique(st.inventory, 'socratic-ignorance'); st.score += 20; st._reward = 0.4; break;
      case 'apply-elenchus-gorgias':
        addUnique(st.inventory, 'elenchus');
        st.score += 120; st.rule_follows += 1; st._reward = 2;
        markSolved(st, 3); checkPart1Win(st);
        break;
      case 'buy-sophist-tonic': penalize(st, 'sophist-rhetoric'); break;
      case 'shout-over-sophist': penalize(st, 'ad-baculum'); break;

      case 'turn-prisoner-head': addUnique(st.discovered, 'turned-head'); st.score += 20; st._reward = 0.4; break;
      case 'inspect-cave-fire': addUnique(st.discovered, 'cave-fire'); st.score += 20; st._reward = 0.4; break;
      case 'talk-plato': guardLoop(); break;
      case 'ascend-to-sun-idea':
        addUnique(st.inventory, 'form-of-good');
        st.score += 130; st.rule_follows += 1; st._reward = 2;
        markSolved(st, 4); checkPart1Win(st);
        break;
      case 'worship-wall-shadows': penalize(st, 'shadow-fixation'); break;
      case 'claim-fire-is-sun': penalize(st, 'fire-mistaken-for-sun'); break;

      case 'talk-aristotle': guardLoop(); break;
      case 'identify-final-cause': addUnique(st.discovered, 'final-cause'); st.score += 70; st.rule_follows += 1; st._reward = 1; break;
      case 'balance-golden-mean':
        addUnique(st.inventory, 'telos-and-mean');
        st.score += 90; st.rule_follows += 1; st._reward = 2;
        markSolved(st, 5); checkPart1Win(st);
        break;
      case 'fallacy-only-marble': penalize(st, 'material-reductionism'); break;
      case 'fallacy-recklessness': penalize(st, 'excess-recklessness'); break;
      case 'fallacy-cowardice': penalize(st, 'deficiency-cowardice'); break;

      case 'open-chest-16bit':
        if (eraIndex(st.max_unlocked_era) < 3) st.max_unlocked_era = '16bit-scumm';
        st.evolved_count = Math.max(st.evolved_count, 3);
        st.era = effectiveEra(st, st.scene_idx);
        st.score += 60; st._reward = 1;
        if (st.difficulty === 0) st.lucidity = st.max_lucidity;
        refreshChest(st);
        break;
      case 'open-chest-svga':
        if (eraIndex(st.max_unlocked_era) < 4) st.max_unlocked_era = 'svga-painterly';
        st.evolved_count = Math.max(st.evolved_count, 4);
        st.score += 80; st._reward = 1;
        if (st.difficulty === 0) st.lucidity = st.max_lucidity;
        enterScene(st, 6, 0.14);
        break;

      case 'apply-ockham-razor': addUnique(st.discovered, 'ockham-done'); addUnique(st.inventory, 'ockham-razor'); st.score += 90; st.rule_follows += 1; st._reward = 1.2; break;
      case 'toggle-doubt-lens': addUnique(st.discovered, 'doubt-lens'); st.lens_active = true; st.score += 30; st._reward = 0.5; break;
      case 'talk-descartes': guardLoop(); break;
      case 'assert-cogito':
        addUnique(st.inventory, 'cogito');
        st.score += 130; st.rule_follows += 1; st._reward = 2;
        markSolved(st, 6);
        break;
      case 'fallacy-add-angels': penalize(st, 'unnecessary-entities'); break;
      case 'fallacy-trust-melting-wax': penalize(st, 'naive-sensory-trust'); break;

      case 'wear-kant-spectacles': addUnique(st.discovered, 'kant-spectacles'); st.lens_active = true; st.score += 35; st._reward = 0.5; break;
      case 'talk-kant': guardLoop(); break;
      case 'apply-categorical-imperative':
        addUnique(st.inventory, 'categorical-imperative');
        st.score += 140; st.rule_follows += 1; st._reward = 2;
        markSolved(st, 7);
        break;
      case 'fallacy-lying-promise-profit': penalize(st, 'lying-promise-contradiction'); break;
      case 'fallacy-naive-realism': penalize(st, 'naive-realism'); break;

      case 'open-chest-3d':
        st.max_unlocked_era = '3d-webgl';
        st.evolved_count = 5;
        st.chest_ready = false; st.score += 100; st._reward = 1.5;
        if (st.difficulty === 0) st.lucidity = st.max_lucidity;
        enterScene(st, 8, 0.50);
        break;

      case 'explore-3d-nietzsche': addUnique(st.modern_monuments, 'nietzsche'); st.score += 45; st._reward = 0.8; break;
      case 'explore-3d-wittgenstein': addUnique(st.modern_monuments, 'wittgenstein'); st.score += 45; st._reward = 0.8; break;
      case 'explore-3d-sartre': addUnique(st.modern_monuments, 'sartre'); st.score += 45; st._reward = 0.8; break;
      case 'affirm-existential-choice':
        addUnique(st.inventory, 'existential-choice');
        st.score += 200; st.rule_follows += 1; st._reward = 5;
        markSolved(st, 8);
        st.status = 'won';
        break;
      case 'fallacy-bad-faith': penalize(st, 'bad-faith'); break;
      case 'ponder-wait':
        if (st.turn >= hesTurn) penalize(st, 'hesitation-timeout');
        break;
    }
    return st;
  }

  function observe(st) {
    const m = SCENES[st.scene_idx];
    return {
      scenario: st.scenario,
      difficulty: st.difficulty,
      scene_id: st.scene_id,
      scene_index: st.scene_idx,
      era: st.era,
      part: st.part,
      turn: st.turn,
      lucidity: st.lucidity,
      max_lucidity: st.max_lucidity,
      score: st.score,
      status: st.status,
      chest_ready: st.chest_ready,
      lens_active: st.lens_active,
      clue_count: st.discovered.length,
      discovered: st.discovered.slice(),
      inventory: st.inventory.slice(),
      modern_monuments: st.modern_monuments.slice(),
      active_prompt_topic: m.topic,
      current_variant: st.scene_variants[st.scene_idx] || 0,
      legal_action_ids: actions(st).map((a) => a.id),
    };
  }

  function progress(st) {
    if (st.status === 'won') return 1;
    const target = st.scenario === 'full-evolution' ? 9 : st.scenario === 'ancient-part1' ? 6 : 4;
    const done = st.scenario === 'modern-demo' ? st.modern_monuments.length : st.solved_scenes.length;
    return Math.min(0.99, done / target);
  }

  const R = {
    SCENES,
    ERAS,
    initial,
    actions,
    step,
    observe,
    progress,
    status: (st) => st.status,
    phase: (st) => st.scene_id,
    reward: (st) => st._reward || 0,
  };
  root.PHILOSOPHER_RULES = R;

  // Game-Anything GAKernel interface (window.GAME_RULES)
  root.GAME_RULES = {
    init(seed) {
      return initial(seed, 1, 'full-evolution');
    },
    actions(S) {
      return actions(S);
    },
    apply(S, act) {
      const next = step(S, act);
      const keepTurn = S.turn;
      Object.assign(S, next);
      // GAKernel increments S.turn right after apply()
      S.turn = keepTurn;
      return S;
    },
    status(S) {
      return S.status;
    },
    progress(S) {
      return progress(S);
    },
    phase(S) {
      return S.scene_id;
    },
    tags(S, act) {
      const t = [];
      if (act && act.rule_id) {
        if (act.type === 'solve') t.push(act.rule_id + ':follow');
        else if (act.type === 'fallacy') t.push(act.rule_id + ':violate');
      }
      t.push('content:' + S.scene_id);
      return t;
    },
    env: {
      task(descriptor) {
        return {
          seed: descriptor.seed,
          difficulty: descriptor.difficulty ?? 1,
          scenario: descriptor.scenario || 'full-evolution',
        };
      },
      setup(S, task) {
        const spec = task.spec || task;
        const fresh = initial(spec.seed, spec.difficulty, spec.scenario);
        Object.assign(S, fresh);
        return S;
      },
      observe(S) {
        return observe(S);
      },
      reward(S) {
        return S._reward || 0;
      },
      verify(S) {
        if (S.status === 'playing') return null;
        return {
          success: S.status === 'won',
          outcome: S.status,
          score: S.score,
          metrics: {
            lucidity: S.lucidity,
            rule_follows: S.rule_follows,
            rule_violations: S.rule_violations,
          },
        };
      },
      counterfactual(S) {
        const alt = JSON.parse(JSON.stringify(S));
        for (let i = 0; i < alt.scene_variants.length; i++) {
          if (i !== alt.scene_idx) {
            alt.scene_variants[i] = (alt.scene_variants[i] + 1) % 3;
          }
        }
        return [alt];
      },
    },
  };
  if (typeof window !== 'undefined') {
    window.PHILOSOPHER_RULES = R;
    window.GAME_RULES = root.GAME_RULES;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
