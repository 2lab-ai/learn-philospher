// Pure deterministic Game-Anything VM rules for learn-philospher.
// Mirrors crates/philosopher-core/src/engine.rs 1:1 (verified by scripts/test-parity.mjs).
(function () {
  const SCENES = [
    { idx: 0, id: 'miletus-harbor', part: 'ancient', era: '8bit-bw', rules: 'K1' },
    { idx: 1, id: 'ephesus-elea', part: 'ancient', era: '8bit-color', rules: 'K2' },
    { idx: 2, id: 'athens-agora', part: 'ancient', era: '16bit-scumm', rules: 'K3' },
    { idx: 3, id: 'plato-cave', part: 'ancient', era: '16bit-scumm', rules: 'K4' },
    { idx: 4, id: 'aristotle-lyceum', part: 'ancient', era: '16bit-scumm', rules: 'K5,K6' },
    { idx: 5, id: 'ockham-descartes-study', part: 'bridge', era: 'svga-painterly', rules: 'K7,K8' },
    { idx: 6, id: 'kant-clocktower', part: 'bridge', era: 'svga-painterly', rules: 'K9' },
    { idx: 7, id: 'modern-cafe-3d', part: 'modern-demo', era: '3d-webgl', rules: 'K10' },
  ];

  const MAX_LUCIDITY = [9, 5, 3];

  function addUnique(arr, val) {
    if (!arr.includes(val)) arr.push(val);
  }

  function markSolved(S, idx) {
    if (!S.solved_scenes.includes(idx)) {
      S.solved_scenes.push(idx);
      if (S.difficulty === 0) {
        const heal = idx >= 4 ? 3 : 2;
        S.lucidity = Math.min(S.max_lucidity, S.lucidity + heal);
      }
    }
  }

  function buildInitial(seed, difficulty, scenario, tools) {
    const diff = Math.max(0, Math.min(2, difficulty ?? 1));
    const sc = scenario || 'full-evolution';
    const variants = [];
    for (let i = 0; i < 8; i += 1) {
      variants.push(Math.floor(tools.rand() * 3));
    }
    const maxL = MAX_LUCIDITY[diff];
    const startIdx = sc === 'modern-demo' ? 7 : 0;
    const meta = SCENES[startIdx];
    const inv =
      sc === 'modern-demo'
        ? [
            'arche-water',
            'flux-and-being',
            'elenchus',
            'form-of-good',
            'telos-and-mean',
            'ockham-razor',
            'cogito',
            'categorical-imperative',
          ]
        : [];
    return {
      difficulty: diff,
      scenario: sc,
      scene_idx: startIdx,
      scene_id: meta.id,
      part: meta.part,
      era: meta.era,
      lucidity: maxL,
      max_lucidity: maxL,
      score: 0,
      status: 'playing',
      lens_active: false,
      chest_ready: false,
      evolved_count: startIdx === 7 ? 4 : 0,
      loss_cause: null,
      discovered: [],
      inventory: inv,
      solved_scenes: [],
      rule_follows: 0,
      rule_violations: 0,
      modern_monuments: [],
      scene_variants: variants,
      events: ['scene:' + meta.id],
      _reward: 0,
    };
  }

  function enterScene(S, idx) {
    const meta = SCENES[idx];
    S.scene_idx = idx;
    S.scene_id = meta.id;
    S.part = meta.part;
    S.era = meta.era;
    S.chest_ready = false;
    S.lens_active = false;
    S.events.push('scene:' + meta.id);
  }

  function applyFallacy(S, cause) {
    S.lucidity = Math.max(0, S.lucidity - 1);
    S.score = Math.max(0, S.score - 2);
    S.rule_violations += 1;
    S._reward = -0.25;
    S.events.push('fallacy');
    if (S.lucidity <= 0) {
      S.status = 'lost';
      S.loss_cause = cause;
      S._reward = -1;
      S.events.push('lost:aporia-overload');
    }
  }

  function mk(id, type, ruleId, kind, idle) {
    const o = { id, type, _kind: kind };
    if (ruleId) o._rule = ruleId;
    if (idle) o.idle = true;
    return o;
  }

  function actions(S) {
    if (S.status !== 'playing') return [];
    const d = S.difficulty;
    const has = (x) => S.discovered.includes(x);
    const out = [];
    switch (S.scene_idx) {
      case 0:
        if (!S.chest_ready) {
          if (!has('miletus-sea')) out.push(mk('inspect-sea', 'inspect', null, 'inspect'));
          if (!has('miletus-steam')) out.push(mk('inspect-steam', 'inspect', null, 'inspect'));
          if (!has('miletus-ice')) out.push(mk('inspect-ice', 'inspect', null, 'inspect'));
          if (has('miletus-sea') && has('miletus-steam') && has('miletus-ice')) {
            out.push(mk('propose-arche-water', 'solve', 'K1', 'solve'));
          } else {
            out.push(mk('talk-thales', 'talk', null, 'talk'));
          }
          out.push(mk('claim-poseidon-myth', 'fallacy', 'K1', 'fallacy'));
          if (d >= 1) out.push(mk('claim-random-magic', 'fallacy', 'K1', 'fallacy'));
        } else {
          out.push(mk('open-chest-color', 'chest', null, 'chest'));
        }
        break;
      case 1:
        if (!S.chest_ready) {
          if (!has('heraclitus-flux')) out.push(mk('inspect-heraclitus-river', 'inspect', null, 'inspect'));
          if (!has('parmenides-being')) out.push(mk('inspect-parmenides-sphere', 'inspect', null, 'inspect'));
          if (has('heraclitus-flux') && has('parmenides-being')) {
            out.push(mk('resolve-ferryman-dialectic', 'solve', 'K2', 'solve'));
          }
          out.push(mk('fallacy-deny-motion', 'fallacy', 'K2', 'fallacy'));
          if (d >= 1) out.push(mk('fallacy-chaos-flux', 'fallacy', 'K2', 'fallacy'));
        } else {
          out.push(mk('open-chest-16bit', 'chest', null, 'chest'));
        }
        break;
      case 2:
        if (!has('delphi-inscription')) out.push(mk('inspect-delphi-pillar', 'inspect', null, 'inspect'));
        if (!has('socrates-elenchus')) out.push(mk('talk-socrates', 'talk', null, 'talk'));
        if (has('socrates-elenchus')) out.push(mk('apply-elenchus-gorgias', 'solve', 'K3', 'solve'));
        out.push(mk('buy-sophist-tonic', 'fallacy', 'K3', 'fallacy'));
        if (d >= 1) out.push(mk('shout-over-sophist', 'fallacy', 'K3', 'fallacy'));
        break;
      case 3:
        if (!has('cave-turn-prisoner')) out.push(mk('turn-prisoner-head', 'talk', null, 'talk'));
        if (has('cave-turn-prisoner') && !has('cave-fire-puppets')) {
          out.push(mk('inspect-cave-fire', 'inspect', null, 'inspect'));
        }
        if (has('cave-fire-puppets')) out.push(mk('ascend-to-sun-idea', 'solve', 'K4', 'solve'));
        out.push(mk('worship-wall-shadows', 'fallacy', 'K4', 'fallacy'));
        if (d >= 1) out.push(mk('claim-fire-is-sun', 'fallacy', 'K4', 'fallacy'));
        break;
      case 4:
        if (!S.chest_ready) {
          if (!has('aristotle-telos')) {
            out.push(mk('identify-final-cause', 'solve', 'K6', 'solve'));
            out.push(mk('fallacy-only-marble', 'fallacy', 'K6', 'fallacy'));
          }
          if (!has('aristotle-mean')) {
            out.push(mk('balance-golden-mean', 'solve', 'K5', 'solve'));
            out.push(mk('fallacy-recklessness', 'fallacy', 'K5', 'fallacy'));
            if (d >= 1) out.push(mk('fallacy-cowardice', 'fallacy', 'K5', 'fallacy'));
          }
        } else {
          out.push(mk('open-chest-svga', 'chest', null, 'chest'));
        }
        break;
      case 5:
        if (!has('ockham-shaved')) {
          out.push(mk('apply-ockham-razor', 'solve', 'K7', 'solve'));
          out.push(mk('fallacy-add-angels', 'fallacy', 'K7', 'fallacy'));
        }
        if (!S.lens_active) out.push(mk('toggle-doubt-lens', 'lens', null, 'lens'));
        else out.push(mk('assert-cogito', 'solve', 'K8', 'solve'));
        out.push(mk('fallacy-trust-melting-wax', 'fallacy', 'K8', 'fallacy'));
        break;
      case 6:
        if (!S.chest_ready) {
          if (!has('kant-spectacles')) out.push(mk('wear-kant-spectacles', 'lens', null, 'lens'));
          if (has('kant-spectacles')) out.push(mk('apply-categorical-imperative', 'solve', 'K9', 'solve'));
          out.push(mk('fallacy-lying-promise-profit', 'fallacy', 'K9', 'fallacy'));
          if (d >= 1) out.push(mk('fallacy-naive-realism', 'fallacy', 'K9', 'fallacy'));
        } else {
          out.push(mk('open-chest-3d', 'chest', null, 'chest'));
        }
        break;
      default:
        if (!S.modern_monuments.includes('nietzsche')) out.push(mk('explore-3d-nietzsche', 'inspect', null, 'inspect'));
        if (!S.modern_monuments.includes('wittgenstein')) out.push(mk('explore-3d-wittgenstein', 'inspect', null, 'inspect'));
        if (!S.modern_monuments.includes('sartre')) out.push(mk('explore-3d-sartre', 'inspect', null, 'inspect'));
        if (S.modern_monuments.length >= 3) out.push(mk('affirm-existential-choice', 'solve', 'K10', 'solve'));
        out.push(mk('fallacy-bad-faith', 'fallacy', 'K10', 'fallacy'));
        break;
    }
    out.push(mk('ponder-wait', 'idle', null, 'idle', true));
    return out;
  }

  function apply(S, act) {
    const id = typeof act === 'string' ? act : act.id;
    S._reward = 0;
    S.events = [];
    switch (id) {
      case 'inspect-sea':
        addUnique(S.discovered, 'miletus-sea');
        S.score += 5;
        S._reward = 0.05;
        break;
      case 'inspect-steam':
        addUnique(S.discovered, 'miletus-steam');
        S.score += 5;
        S._reward = 0.05;
        break;
      case 'inspect-ice':
        addUnique(S.discovered, 'miletus-ice');
        S.score += 5;
        S._reward = 0.05;
        break;
      case 'talk-thales':
        if (S.turn >= 55) applyFallacy(S, '탐구 정체 오류 (시간 초과)');
        break;
      case 'propose-arche-water':
        addUnique(S.inventory, 'arche-water');
        markSolved(S, 0);
        S.chest_ready = true;
        S.score += 20;
        S.rule_follows += 1;
        S._reward = 0.2;
        S.events.push('solved:K1', 'chest-spawn:1');
        break;
      case 'claim-poseidon-myth':
        applyFallacy(S, '신화적 설명 오류 (K1)');
        break;
      case 'claim-random-magic':
        applyFallacy(S, '원인 없는 우연 오류 (K1)');
        break;
      case 'open-chest-color':
        S.evolved_count = 1;
        S.score += 15;
        S._reward = 0.15;
        enterScene(S, 1);
        S.events.push('evolve:8bit-color');
        break;
      case 'inspect-heraclitus-river':
        addUnique(S.discovered, 'heraclitus-flux');
        S.score += 6;
        S._reward = 0.05;
        break;
      case 'inspect-parmenides-sphere':
        addUnique(S.discovered, 'parmenides-being');
        S.score += 6;
        S._reward = 0.05;
        break;
      case 'resolve-ferryman-dialectic':
        addUnique(S.inventory, 'flux-and-being');
        markSolved(S, 1);
        S.chest_ready = true;
        S.score += 22;
        S.rule_follows += 1;
        S._reward = 0.2;
        S.events.push('solved:K2', 'chest-spawn:2');
        break;
      case 'fallacy-deny-motion':
        applyFallacy(S, '극단적 부동 오류 (K2)');
        break;
      case 'fallacy-chaos-flux':
        applyFallacy(S, '극단적 유전 오류 (K2)');
        break;
      case 'open-chest-16bit':
        S.evolved_count = 2;
        S.score += 18;
        S._reward = 0.15;
        enterScene(S, 2);
        S.events.push('evolve:16bit-scumm');
        break;
      case 'inspect-delphi-pillar':
        addUnique(S.discovered, 'delphi-inscription');
        S.score += 6;
        S._reward = 0.05;
        break;
      case 'talk-socrates':
        addUnique(S.discovered, 'socrates-elenchus');
        addUnique(S.inventory, 'elenchus');
        S.score += 8;
        S._reward = 0.08;
        break;
      case 'apply-elenchus-gorgias':
        addUnique(S.inventory, 'socratic-ignorance');
        markSolved(S, 2);
        S.score += 24;
        S.rule_follows += 1;
        S._reward = 0.25;
        S.events.push('solved:K3');
        enterScene(S, 3);
        break;
      case 'buy-sophist-tonic':
        applyFallacy(S, '소피스트 수사학 오류 (K3)');
        break;
      case 'shout-over-sophist':
        applyFallacy(S, '힘의 호소 오류 (K3)');
        break;
      case 'turn-prisoner-head':
        addUnique(S.discovered, 'cave-turn-prisoner');
        S.score += 8;
        S._reward = 0.08;
        break;
      case 'inspect-cave-fire':
        addUnique(S.discovered, 'cave-fire-puppets');
        S.score += 8;
        S._reward = 0.08;
        break;
      case 'ascend-to-sun-idea':
        addUnique(S.inventory, 'form-of-good');
        markSolved(S, 3);
        S.score += 24;
        S.rule_follows += 1;
        S._reward = 0.25;
        S.events.push('solved:K4');
        enterScene(S, 4);
        break;
      case 'worship-wall-shadows':
        applyFallacy(S, '동굴 그림자 고착 오류 (K4)');
        break;
      case 'claim-fire-is-sun':
        applyFallacy(S, '모닥불 절대화 오류 (K4)');
        break;
      case 'identify-final-cause':
        addUnique(S.discovered, 'aristotle-telos');
        S.score += 14;
        S.rule_follows += 1;
        S._reward = 0.15;
        S.events.push('solved:K6');
        if (S.discovered.includes('aristotle-mean')) {
          addUnique(S.inventory, 'telos-and-mean');
          markSolved(S, 4);
          S.chest_ready = true;
          S.events.push('chest-spawn:3');
        }
        break;
      case 'fallacy-only-marble':
        applyFallacy(S, '질료인 환원 오류 (K6)');
        break;
      case 'balance-golden-mean':
        addUnique(S.discovered, 'aristotle-mean');
        S.score += 16;
        S.rule_follows += 1;
        S._reward = 0.15;
        S.events.push('solved:K5');
        if (S.discovered.includes('aristotle-telos')) {
          addUnique(S.inventory, 'telos-and-mean');
          markSolved(S, 4);
          S.chest_ready = true;
          S.events.push('chest-spawn:3');
        }
        break;
      case 'fallacy-recklessness':
        applyFallacy(S, '만용(과잉) 오류 (K5)');
        break;
      case 'fallacy-cowardice':
        applyFallacy(S, '비겁(결핍) 오류 (K5)');
        break;
      case 'open-chest-svga':
        S.evolved_count = 3;
        S.score += 20;
        if (S.scenario === 'ancient-part1') {
          S.status = 'won';
          S.era = 'svga-painterly';
          S._reward = 1;
          S.events.push('won:ancient-part1');
        } else {
          S._reward = 0.2;
          enterScene(S, 5);
          S.events.push('evolve:svga-painterly');
        }
        break;
      case 'apply-ockham-razor':
        addUnique(S.discovered, 'ockham-shaved');
        addUnique(S.inventory, 'ockham-razor');
        S.score += 18;
        S.rule_follows += 1;
        S._reward = 0.18;
        S.events.push('solved:K7');
        break;
      case 'fallacy-add-angels':
        applyFallacy(S, '과잉 가설 오류 (K7)');
        break;
      case 'toggle-doubt-lens':
        S.lens_active = true;
        S.score += 8;
        S._reward = 0.08;
        S.events.push('lens:doubt');
        break;
      case 'assert-cogito':
        addUnique(S.inventory, 'cogito');
        markSolved(S, 5);
        S.score += 24;
        S.rule_follows += 1;
        S._reward = 0.25;
        S.events.push('solved:K8');
        enterScene(S, 6);
        break;
      case 'fallacy-trust-melting-wax':
        applyFallacy(S, '감각 독단 오류 (K8)');
        break;
      case 'wear-kant-spectacles':
        addUnique(S.discovered, 'kant-spectacles');
        S.lens_active = true;
        S.score += 10;
        S._reward = 0.1;
        S.events.push('lens:kant');
        break;
      case 'apply-categorical-imperative':
        addUnique(S.inventory, 'categorical-imperative');
        markSolved(S, 6);
        S.chest_ready = true;
        S.score += 24;
        S.rule_follows += 1;
        S._reward = 0.25;
        S.events.push('solved:K9', 'chest-spawn:4');
        break;
      case 'fallacy-lying-promise-profit':
        applyFallacy(S, '가언명령 이익 오류 (K9)');
        break;
      case 'fallacy-naive-realism':
        applyFallacy(S, '소박 실재론 오류 (K9)');
        break;
      case 'open-chest-3d':
        S.evolved_count = 4;
        S.score += 25;
        S._reward = 0.25;
        enterScene(S, 7);
        S.events.push('evolve:3d-webgl');
        break;
      case 'explore-3d-nietzsche':
        addUnique(S.modern_monuments, 'nietzsche');
        S.score += 10;
        S._reward = 0.1;
        S.events.push('3d:nietzsche');
        break;
      case 'explore-3d-wittgenstein':
        addUnique(S.modern_monuments, 'wittgenstein');
        S.score += 10;
        S._reward = 0.1;
        S.events.push('3d:wittgenstein');
        break;
      case 'explore-3d-sartre':
        addUnique(S.modern_monuments, 'sartre');
        S.score += 10;
        S._reward = 0.1;
        S.events.push('3d:sartre');
        break;
      case 'affirm-existential-choice':
        addUnique(S.inventory, 'modern-trio');
        markSolved(S, 7);
        S.score += 30;
        S.rule_follows += 1;
        S.status = 'won';
        S._reward = 1;
        S.events.push('solved:K10', 'won:full-evolution');
        break;
      case 'fallacy-bad-faith':
        applyFallacy(S, '자기기만(본질 핑계) 오류 (K10)');
        break;
      case 'ponder-wait':
      default:
        if (S.turn >= 55) {
          applyFallacy(S, '탐구 정체 오류 (시간 초과)');
        }
        break;
    }
  }

  function progress(S) {
    if (S.status === 'won') return 1;
    if (S.scenario === 'ancient-part1') {
      const base = Math.min(4, S.scene_idx) / 5;
      const sub = S.chest_ready ? 0.16 : Math.min(0.14, S.discovered.length * 0.02);
      return Math.min(0.99, base + sub);
    }
    if (S.scenario === 'modern-demo') {
      return Math.min(0.99, S.modern_monuments.length / 4);
    }
    const base = S.scene_idx / 8;
    const sub = S.chest_ready ? 0.1 : S.scene_idx === 7 ? S.modern_monuments.length * 0.03 : 0.03;
    return Math.min(0.99, base + sub);
  }

  function observe(S) {
    const legal = actions(S).map((a) => a.id);
    const meta = SCENES[S.scene_idx] || SCENES[0];
    return {
      scenario: S.scenario,
      difficulty: S.difficulty,
      scene_id: S.scene_id,
      scene_index: S.scene_idx,
      era: S.era,
      part: S.part,
      turn: S.turn,
      lucidity: S.lucidity,
      max_lucidity: S.max_lucidity,
      score: S.score,
      status: S.status,
      chest_ready: S.chest_ready,
      lens_active: S.lens_active,
      clue_count: S.discovered.length,
      discovered: S.discovered.slice(),
      inventory: S.inventory.slice(),
      modern_monuments: S.modern_monuments.slice(),
      active_prompt_topic: meta.rules,
      current_variant: S.scene_variants[S.scene_idx] || 0,
      legal_action_ids: legal,
    };
  }

  window.GAME_RULES = {
    init(seed, tools) {
      return buildInitial(seed, 1, 'full-evolution', tools);
    },
    status(S) {
      return S.status;
    },
    actions,
    apply,
    progress,
    phase(S) {
      return S.scene_id;
    },
    tags(S, act) {
      const out = [];
      if (act && act._rule) {
        if (act._kind === 'solve') out.push(act._rule + ':follow');
        if (act._kind === 'fallacy') out.push(act._rule + ':violate');
      }
      out.push('content:' + S.scene_id);
      return out;
    },
    env: {
      observe,
      reward(S) {
        return S._reward || 0;
      },
      task({ difficulty, scenario }, random) {
        const variants = [];
        for (let i = 0; i < 8; i += 1) variants.push(Math.floor(random() * 3));
        return {
          difficulty: difficulty ?? 1,
          scenario: scenario || 'full-evolution',
          variants,
        };
      },
      setup(S, task) {
        const spec = task.spec;
        const diff = Math.max(0, Math.min(2, spec.difficulty ?? 1));
        const sc = spec.scenario || 'full-evolution';
        const maxL = MAX_LUCIDITY[diff];
        const startIdx = sc === 'modern-demo' ? 7 : 0;
        const meta = SCENES[startIdx];
        S.difficulty = diff;
        S.scenario = sc;
        S.scene_idx = startIdx;
        S.scene_id = meta.id;
        S.part = meta.part;
        S.era = meta.era;
        S.lucidity = maxL;
        S.max_lucidity = maxL;
        S.evolved_count = startIdx === 7 ? 4 : 0;
        S.scene_variants = spec.variants.slice();
        S.inventory =
          sc === 'modern-demo'
            ? [
                'arche-water',
                'flux-and-being',
                'elenchus',
                'form-of-good',
                'telos-and-mean',
                'ockham-razor',
                'cogito',
                'categorical-imperative',
              ]
            : [];
        S.events = ['scene:' + meta.id];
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
        const nextIdx = (S.scene_idx + 1) % 8;
        alt.scene_variants[nextIdx] = (alt.scene_variants[nextIdx] + 1) % 3;
        return [alt];
      },
    },
  };
})();
