// Informed baseline policy for Game-Anything verification.
// Reads ONLY public observation and legal actions — never inspects hidden state.
const PRIORITY_ORDER = [
  'open-chest-color',
  'open-chest-16bit',
  'open-chest-svga',
  'open-chest-3d',
  'inspect-sea',
  'inspect-steam',
  'inspect-ice',
  'propose-arche-water',
  'inspect-heraclitus-river',
  'inspect-parmenides-sphere',
  'resolve-ferryman-dialectic',
  'inspect-delphi-pillar',
  'talk-socrates',
  'apply-elenchus-gorgias',
  'turn-prisoner-head',
  'inspect-cave-fire',
  'ascend-to-sun-idea',
  'identify-final-cause',
  'balance-golden-mean',
  'apply-ockham-razor',
  'toggle-doubt-lens',
  'assert-cogito',
  'wear-kant-spectacles',
  'apply-categorical-imperative',
  'explore-3d-nietzsche',
  'explore-3d-wittgenstein',
  'explore-3d-sartre',
  'affirm-existential-choice',
];

export function act({ legal }) {
  const ids = new Set(legal.map((a) => (typeof a === 'string' ? a : a.id)));
  for (const id of PRIORITY_ORDER) {
    if (ids.has(id)) return id;
  }
  return ids.has('ponder-wait') ? 'ponder-wait' : legal[0]?.id ?? 'ponder-wait';
}
