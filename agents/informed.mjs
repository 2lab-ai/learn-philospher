// Informed baseline agent demonstrating non-linear exploration across all 9 rooms & 6 eras!
export function act(arg1, arg2) {
  const obs = arg2 !== undefined ? arg1 : (arg1 && (arg1.observation || arg1.obs)) || {};
  const legalActions = arg2 !== undefined ? arg2 : (arg1 && (arg1.legal || arg1.legalActions)) || [];
  if (!Array.isArray(legalActions) || legalActions.length === 0) return null;
  const ids = new Set(legalActions.map((a) => (typeof a === 'string' ? a : a.id)));
  const ret = (id) => id;

  // 1. Always open ready evolution chests / unseal doors
  for (const c of ['open-chest-color', 'open-chest-16bit', 'open-chest-svga', 'open-chest-3d']) {
    if (ids.has(c)) return ret(c);
  }

  // 2. Always execute valid philosophical solutions & clue inspections in current room
  const localPriority = [
    'inspect-office-window', 'inspect-office-board', 'take-logos-pill',
    'inspect-sea', 'inspect-steam', 'inspect-ice', 'propose-arche-water',
    'inspect-heraclitus-river', 'inspect-parmenides-sphere', 'resolve-ferryman-dialectic',
    'inspect-delphi-pillar', 'talk-socrates', 'apply-elenchus-gorgias',
    'turn-prisoner-head', 'inspect-cave-fire', 'ascend-to-sun-idea',
    'identify-final-cause', 'balance-golden-mean',
    'apply-ockham-razor', 'toggle-doubt-lens', 'assert-cogito',
    'wear-kant-spectacles', 'apply-categorical-imperative',
    'explore-3d-nietzsche', 'explore-3d-wittgenstein', 'explore-3d-sartre', 'affirm-existential-choice',
  ];
  for (const id of localPriority) {
    if (ids.has(id)) return ret(id);
  }

  // 3. Non-linear navigation across connected rooms
  const inv = new Set(obs.inventory || []);
  const needEphesus = !inv.has('flux-and-being');
  const needAgora = !inv.has('elenchus');
  const needCave = !inv.has('form-of-good');
  const needLyceum = !inv.has('telos-and-mean');
  const needStudy = !inv.has('cogito');
  const needKant = !inv.has('categorical-imperative');

  const sid = obs.scene_id;
  if (sid === 'miletus-harbor' && ids.has('move-to-ephesus')) return ret('move-to-ephesus');
  if (sid === 'ephesus-elea' && !needEphesus && ids.has('move-to-agora')) return ret('move-to-agora');
  if (sid === 'athens-agora') {
    if (needEphesus && ids.has('move-to-ephesus')) return ret('move-to-ephesus');
    if (needCave && ids.has('move-to-cave')) return ret('move-to-cave');
    if (needLyceum && ids.has('move-to-lyceum')) return ret('move-to-lyceum');
    if (!needAgora && !needCave && !needLyceum && ids.has('move-to-study')) return ret('move-to-study');
  }
  if ((sid === 'plato-cave' || sid === 'aristotle-lyceum') && ids.has('move-to-agora')) return ret('move-to-agora');
  if (sid === 'ockham-descartes-study' && !needStudy && ids.has('move-to-kant')) return ret('move-to-kant');
  if (sid === 'kant-clocktower') {
    if (needStudy && ids.has('move-to-study')) return ret('move-to-study');
    if (!needKant && ids.has('move-to-modern')) return ret('move-to-modern');
  }

  const first = legalActions[0];
  return typeof first === 'string' ? first : first.id;
}
export default { act };
