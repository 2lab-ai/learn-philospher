import initWasm, { WasmGame } from './pkg/philosopher_wasm.js';
import { WebGL3DRenderer } from './webgl3d.js';
import { EraAudio } from './audio.js';

const params = new URLSearchParams(window.location.search);
let currentLocale = params.get('lang') === 'en' ? 'en' : 'ko';
const initialSeed = Number.parseInt(params.get('seed') || '42', 10) || 42;
const initialScenario = params.get('scenario') || 'full-evolution';
const initialDifficulty = Number.parseInt(params.get('difficulty') || '1', 10);
const fastMode = params.get('fast') === '1';

// Publish Game-Anything readiness handshake
window.__GA_READY__ = false;

const audio = new EraAudio();
const canvas2d = document.getElementById('stage-2d');
const ctx2d = canvas2d.getContext('2d');
const canvas3d = document.getElementById('stage-3d');
const gl3d = new WebGL3DRenderer(canvas3d);

let wasmGame = null;
let gaKernel = null;
let locales = { ko: {}, en: {} };
let scenesMeta = [];
let conceptCards = [];
let hoveredAction = '';
let last3DTargets = [];

// 3D orbit camera state for Part 3 Modern Philosophy Demo
let camYaw = 0.0;
let camPitch = 0.36;
let camDist = 7.4;
let dragging3D = false;
let dragStartX = 0;
let dragStartY = 0;
let dragMoved = false;

// Portrait SVGs (Sam & Max Detective Duo + Philosophers!)
function portraitSvg(role, era) {
  const mono = era === '8bit-bw';
  if (role === 'dog') {
    const fur = mono ? '#8ea894' : '#c69358';
    const hat = mono ? '#121a16' : '#33405a';
    const coat = mono ? '#3e5246' : '#5e7090';
    const tie = mono ? '#d8e8d4' : '#d93d3d';
    return `<svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="14" y="40" width="36" height="22" rx="4" fill="${coat}" stroke="#111" stroke-width="2"/>
      <polygon points="32,42 28,56 32,62 36,56" fill="${tie}"/>
      <rect x="17" y="18" width="28" height="24" rx="6" fill="${fur}" stroke="#111" stroke-width="2"/>
      <rect x="37" y="27" width="13" height="11" rx="4" fill="${fur}" stroke="#111" stroke-width="2"/>
      <rect x="13" y="21" width="7" height="17" rx="3" fill="${hat}" stroke="#111" stroke-width="2"/>
      <rect x="10" y="15" width="44" height="5" rx="2" fill="${hat}" stroke="#111" stroke-width="2"/>
      <rect x="18" y="6" width="26" height="10" rx="3" fill="${hat}" stroke="#111" stroke-width="2"/>
      <circle cx="30" cy="27" r="2.5" fill="#111"/>
      <circle cx="48" cy="30" r="2.5" fill="#111"/>
    </svg>`;
  }
  if (role === 'rabbit') {
    const fur = mono ? '#d8e8d4' : '#f8f6f0';
    const inner = mono ? '#8ea894' : '#f2b8c4';
    return `<svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="20" y="4" width="8" height="24" rx="4" fill="${fur}" stroke="#111" stroke-width="2"/>
      <rect x="22" y="8" width="4" height="16" rx="2" fill="${inner}"/>
      <rect x="36" y="3" width="8" height="25" rx="4" fill="${fur}" stroke="#111" stroke-width="2"/>
      <rect x="38" y="7" width="4" height="16" rx="2" fill="${inner}"/>
      <ellipse cx="32" cy="38" rx="17" ry="15" fill="${fur}" stroke="#111" stroke-width="2"/>
      <circle cx="26" cy="34" r="2.6" fill="#111"/>
      <circle cx="38" cy="34" r="2.6" fill="#111"/>
      <path d="M22 42 Q32 50 42 42 Z" fill="#111"/>
      <rect x="27" y="43" width="10" height="3" fill="#fff"/>
    </svg>`;
  }
  const robe = mono ? '#3e5246' : '#4a6bb0';
  const skin = mono ? '#d8e8d4' : '#efc79e';
  const beard = mono ? '#8ea894' : '#ebeef4';
  return `<svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M12 62 Q16 40 32 40 Q48 40 52 62 Z" fill="${robe}" stroke="#111" stroke-width="2"/>
    <circle cx="32" cy="26" r="14" fill="${skin}" stroke="#111" stroke-width="2"/>
    <path d="M20 30 Q32 48 44 30 Q32 35 20 30 Z" fill="${beard}" stroke="#111" stroke-width="1.5"/>
    <circle cx="27" cy="24" r="2.2" fill="#111"/>
    <circle cx="37" cy="24" r="2.2" fill="#111"/>
  </svg>`;
}

function t(key) {
  const table = locales[currentLocale] || locales.ko || {};
  return table[key] ?? key;
}

function getState() {
  return JSON.parse(wasmGame.state_json());
}

function getLegal() {
  return JSON.parse(wasmGame.legal_actions_json());
}

function syncKernelFromWasm(actionId) {
  if (!gaKernel) return;
  if (actionId) {
    gaKernel.api.step(actionId);
  }
}

function resetBoth(seed, difficulty, scenario) {
  const safeDiff = Number.isFinite(difficulty) ? Math.max(0, Math.min(2, difficulty)) : 1;
  wasmGame.reset(seed, safeDiff, scenario);
  if (gaKernel) {
    if (safeDiff === 1 && scenario === 'full-evolution') {
      gaKernel.api.reset(seed);
    } else {
      gaKernel.api.reset(seed);
      const st = gaKernel.S;
      const ws = getState();
      st.difficulty = ws.difficulty;
      st.scenario = ws.scenario;
      st.scene_idx = ws.scene_idx;
      st.scene_id = ws.scene_id;
      st.part = ws.part;
      st.era = ws.era;
      st.lucidity = ws.lucidity;
      st.max_lucidity = ws.max_lucidity;
      st.evolved_count = ws.evolved_count;
      st.inventory = ws.inventory.slice();
      st.discovered = ws.discovered.slice();
      st.modern_monuments = ws.modern_monuments.slice();
    }
  }
  camYaw = 0.0;
  camPitch = 0.36;
  camDist = 7.4;
  hoveredAction = '';
  renderUI();
}

function performAction(actionId) {
  if (!wasmGame) return false;
  const prevEra = getState().era;
  const ok = wasmGame.step(actionId);
  if (!ok) return false;
  syncKernelFromWasm(actionId);
  const st = getState();
  audio.setEra(st.era);

  if (st.era !== prevEra || st.last_outcome === 'evolved') {
    audio.playEvolve();
  } else if (st.last_outcome === 'fallacy') {
    audio.playFallacy();
  } else if (st.last_outcome === 'solved' || st.last_outcome === 'solved-sub' || st.last_outcome === 'won') {
    audio.playSolved();
  } else if (st.last_outcome === 'clue' || st.last_outcome === 'monument' || st.last_outcome === 'lens') {
    audio.playClue();
  } else {
    audio.playClick();
  }

  renderUI();
  return true;
}

function renderUI() {
  const st = getState();
  const legal = getLegal();
  const meta = scenesMeta[st.scene_idx] || scenesMeta[0];

  document.documentElement.lang = currentLocale;
  document.body.dataset.era = st.era;
  audio.setEra(st.era);

  // Header texts
  const partMap = (locales[currentLocale] && locales[currentLocale].partLabels) || {};
  document.getElementById('part-pill').textContent = partMap[st.part] || st.part;
  document.getElementById('scene-heading').textContent = currentLocale === 'en' ? meta.title_en : meta.title_ko;
  document.getElementById('back-learn').textContent = t('backToLearn');
  document.getElementById('lbl-lucidity').textContent = t('lucidity');
  document.getElementById('lbl-score').textContent = t('score');
  document.getElementById('btn-codex').textContent = t('codex');
  document.getElementById('btn-restart').textContent = t('restart');
  document.getElementById('btn-locale').textContent = currentLocale === 'ko' ? 'EN' : '한국어';
  document.getElementById('lbl-actions').textContent = t('actionsTitle');
  document.getElementById('lbl-bag').textContent = t('bagTitle');

  // Title screen i18n
  document.getElementById('title-main').textContent = t('title');
  document.getElementById('title-lead').textContent = t('heroLead');
  document.getElementById('start-full').textContent = t('startFull');
  document.getElementById('start-ancient').textContent = t('startAncient');
  document.getElementById('start-modern-3d').textContent = t('startModernDemo');

  // Lucidity & Score meters
  const pips = document.getElementById('lucidity-pips');
  pips.innerHTML = '';
  for (let i = 0; i < st.max_lucidity; i += 1) {
    const s = document.createElement('span');
    s.className = 'pip' + (i < st.lucidity ? ' filled' : '');
    pips.appendChild(s);
  }
  document.getElementById('lucidity-num').textContent = `${st.lucidity}/${st.max_lucidity}`;
  document.getElementById('score-num').textContent = String(st.score);

  // Evoland Era Timeline Strip (clickable to revisit unlocked eras or preview 3D!)
  const eraStrip = document.getElementById('era-strip');
  eraStrip.innerHTML = '';
  const eraEntries = [
    { id: '8bit-bw', scene: 0 },
    { id: '8bit-color', scene: 1 },
    { id: '16bit-scumm', scene: 2 },
    { id: 'svga-painterly', scene: 5 },
    { id: '3d-webgl', scene: 7 },
  ];
  const eraOrder = ['8bit-bw', '8bit-color', '16bit-scumm', 'svga-painterly', '3d-webgl'];
  const maxEraIdx = eraOrder.indexOf(st.max_unlocked_era);
  const eraLabels = (locales[currentLocale] && locales[currentLocale].eraLabels) || {};
  eraEntries.forEach((entry, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'era-chip';
    btn.dataset.active = String(st.era === entry.id);
    btn.textContent = eraLabels[entry.id] || entry.id;
    btn.disabled = idx > maxEraIdx && entry.id !== '3d-webgl';
    btn.addEventListener('click', () => {
      if (wasmGame.jump_to_scene(entry.scene)) {
        audio.playEvolve();
        renderUI();
      }
    });
    eraStrip.appendChild(btn);
  });

  // Dialogue Strip + Portrait
  const lines = st.dialogue || [];
  const lastLine = lines[lines.length - 1];
  document.getElementById('portrait-box').innerHTML = portraitSvg(
    lastLine ? lastLine.speaker_role : 'dog',
    st.era
  );
  const dlgEl = document.getElementById('dialogue-content');
  dlgEl.innerHTML = '';
  lines.slice(-2).forEach((entry) => {
    const row = document.createElement('div');
    row.className = 'line-row';
    const tag = document.createElement('span');
    tag.className = 'speaker-tag';
    tag.dataset.role = entry.speaker_role;
    tag.textContent = entry.speaker;
    row.appendChild(tag);
    row.appendChild(document.createTextNode(currentLocale === 'en' ? entry.text_en : entry.text_ko));
    dlgEl.appendChild(row);
  });
  document.getElementById('rule-note').textContent =
    currentLocale === 'en' ? st.rule_note_en : st.rule_note_ko;

  // Sam & Max Verb Cursor Bar (progressively unlocked by Era, crisp SVG icons!)
  const verbGrid = document.getElementById('verb-grid');
  verbGrid.innerHTML = '';
  const verbSvg = {
    look: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
    talk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    walk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="13" cy="4" r="2"/><path d="m7 21 3-7 4 3 1 4"/><path d="m9 9 4-1 3 3"/></svg>',
    apply: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
  };
  const verbDefs = [
    { id: 'look', label: t('verbLook'), minEra: 0 },
    { id: 'talk', label: t('verbTalk'), minEra: 0 },
    { id: 'walk', label: t('verbWalk'), minEra: 2 },
    { id: 'apply', label: t('verbApply'), minEra: 1 },
  ];
  const curEraIdx = eraOrder.indexOf(st.era);
  verbDefs.forEach((v) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'verb-btn';
    b.dataset.active = String(st.active_verb === v.id);
    b.disabled = curEraIdx < v.minEra;
    b.innerHTML = `${verbSvg[v.id]}<span>${v.label}</span>`;
    b.addEventListener('click', () => {
      wasmGame.set_verb(v.id);
      audio.playClick();
      renderUI();
    });
    verbGrid.appendChild(b);
  });

  // Scene Action List (mirrors clickable world hotspots, always 44px+ accessible!)
  const actionList = document.getElementById('action-list');
  actionList.innerHTML = '';
  legal.forEach((a) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'action-btn';
    b.dataset.gaAction = a.id;
    b.dataset.kind = a.kind;
    b.textContent = currentLocale === 'en' ? a.label_en : a.label_ko;
    b.addEventListener('mouseenter', () => {
      hoveredAction = a.id;
      updateSentenceBar(st, legal);
    });
    b.addEventListener('mouseleave', () => {
      hoveredAction = '';
      updateSentenceBar(st, legal);
    });
    b.addEventListener('click', () => performAction(a.id));
    actionList.appendChild(b);
  });

  // World Hotspot Overlay (2D coordinates or projected 3D positions)
  renderHotspotLayer(st, legal);

  // Concept Bag (사유 주머니)
  const bagGrid = document.getElementById('bag-grid');
  bagGrid.innerHTML = '';
  document.getElementById('bag-count').textContent = String(st.inventory.length);
  if (curEraIdx === 0 && st.inventory.length === 0) {
    bagGrid.innerHTML = `<span class="muted-empty">${t('bagLocked')}</span>`;
  } else if (st.inventory.length === 0) {
    bagGrid.innerHTML = `<span class="muted-empty">${t('bagEmpty')}</span>`;
  } else {
    st.inventory.forEach((cid) => {
      const card = conceptCards.find((c) => c.id === cid);
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'concept-pill';
      pill.dataset.selected = String(st.selected_concept === cid);
      pill.textContent = card
        ? currentLocale === 'en'
          ? card.title_en.split('(')[0].trim()
          : card.title_ko.split('(')[0].trim()
        : cid;
      pill.addEventListener('click', () => {
        wasmGame.select_concept(st.selected_concept === cid ? '' : cid);
        audio.playClick();
        openCodex(cid);
      });
      bagGrid.appendChild(pill);
    });
  }

  updateSentenceBar(st, legal);

  // Evolution Chest Ceremony Modal
  const cerModal = document.getElementById('overlay-ceremony');
  if (st.evolution_ceremony && !fastMode) {
    const c = st.evolution_ceremony;
    document.getElementById('ceremony-title').textContent = currentLocale === 'en' ? c.title_en : c.title_ko;
    document.getElementById('ceremony-sub').textContent = currentLocale === 'en' ? c.subtitle_en : c.subtitle_ko;
    const ul = document.getElementById('ceremony-features');
    ul.innerHTML = '';
    (currentLocale === 'en' ? c.features_en : c.features_ko).forEach((f) => {
      const li = document.createElement('li');
      li.textContent = f;
      ul.appendChild(li);
    });
    document.getElementById('ceremony-continue').textContent = t('ceremonyContinue');
    cerModal.classList.add('open');
  } else {
    cerModal.classList.remove('open');
  }

  // Win / Loss Result Overlay
  const resModal = document.getElementById('overlay-result');
  if (st.status === 'won' || st.status === 'lost') {
    const won = st.status === 'won';
    document.getElementById('result-kicker').textContent = won ? 'CASE SOLVED · EVOLUTION COMPLETE' : 'APORIA OVERLOAD';
    document.getElementById('result-title').textContent = won ? t('wonTitle') : t('lostTitle');
    document.getElementById('result-sub').textContent = won ? t('wonSubtitle') : t('lostSubtitle');
    const causeEl = document.getElementById('result-cause');
    causeEl.textContent = won
      ? t('wonDemoBadge')
      : st.loss_cause || (currentLocale === 'en' ? 'Lucidity reached zero.' : '이성이 0이 되었습니다.');
    const stats = document.getElementById('result-stats');
    stats.innerHTML = `
      <div><strong>${t('score')}:</strong> ${st.score} · <strong>${t('lucidity')}:</strong> ${st.lucidity}/${st.max_lucidity}</div>
      <div><strong>${currentLocale === 'en' ? 'Philosophical rules applied' : '올바른 철학 원리 적용'}:</strong> ${st.rule_follows} · <strong>${currentLocale === 'en' ? 'Fallacies' : '오류'}:</strong> ${st.rule_violations}</div>
    `;
    document.getElementById('result-retry').textContent = t('retry');
    resModal.classList.add('open');
  } else {
    resModal.classList.remove('open');
  }
}

const SHORT_PIN_LABELS = {
  sea: ['바다', 'Sea'],
  steam: ['증기 솥', 'Steam'],
  ice: ['얼음', 'Ice'],
  thales: ['탈레스', 'Thales'],
  shrine: ['포세이돈 신전', 'Shrine'],
  'well-rim': ['우물가', 'Well'],
  chest1: ['진화의 궤 #1', 'Chest #1'],
  river: ['에페소스 강', 'River'],
  sphere: ['불변의 구', 'Sphere'],
  ferryman: ['뱃사공', 'Ferryman'],
  gate: ['엘레아 문', 'Gate'],
  brazier: ['화로', 'Brazier'],
  chest2: ['진화의 궤 #2', 'Chest #2'],
  pillar: ['델포이 기둥', 'Delphi'],
  socrates: ['소크라테스', 'Socrates'],
  gorgias: ['고르기아스', 'Gorgias'],
  booth: ['수사학 물약', 'Tonic'],
  'agora-crowd': ['아고라 청중', 'Crowd'],
  prisoner: ['죄수', 'Prisoner'],
  fire: ['모닥불', 'Fire'],
  'sun-exit': ['이데아의 태양', 'Sun'],
  shadows: ['벽 그림자', 'Shadows'],
  'cave-wall': ['동굴 벽', 'Wall'],
  statue: ['대리석 조각상', 'Statue'],
  'marble-scrap': ['돌 조각', 'Marble'],
  scale: ['중용의 저울', 'Scale'],
  'excess-weight': ['만용 추', 'Excess'],
  'defect-weight': ['비겁 추', 'Defect'],
  chest3: ['진화의 궤 #3', 'Chest #3'],
  'angel-machine': ['천사 장치', 'Angels'],
  'angel-scroll': ['스콜라 두루마리', 'Scroll'],
  'wax-candle': ['밀랍 촛불', 'Wax'],
  descartes: ['데카르트', 'Descartes'],
  mirror: ['착시 거울', 'Mirror'],
  spectacles: ['인식의 색안경', 'Spectacles'],
  merchant: ['상인', 'Merchant'],
  'coin-bag': ['금화 주머니', 'Coins'],
  clocktower: ['시계탑', 'Clock'],
  chest4: ['진화의 궤 #4 (3D!)', 'Chest #4 (3D!)'],
};

function renderHotspotLayer(st, legal) {
  const layer = document.getElementById('hotspot-layer');
  layer.innerHTML = '';

  if (st.era === '3d-webgl') {
    // 3D targets projected live from Rust WASM!
    last3DTargets.forEach((tgt) => {
      if (!tgt.visible) return;
      const action = legal.find((a) => a.id === tgt.action_id);
      if (!action) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'world-hotspot';
      b.dataset.gaWorldObject = tgt.action_id;
      b.dataset.kind = action.kind;
      b.style.left = `${(tgt.screen_x * 100).toFixed(1)}%`;
      b.style.top = `${(tgt.screen_y * 100).toFixed(1)}%`;
      b.innerHTML = `<span class="hotspot-dot"></span><span class="hotspot-text">${currentLocale === 'en' ? tgt.label_en : tgt.label_ko}</span>`;
      b.addEventListener('mouseenter', () => {
        hoveredAction = action.id;
        updateSentenceBar(st, legal);
      });
      b.addEventListener('mouseleave', () => {
        hoveredAction = '';
        updateSentenceBar(st, legal);
      });
      b.addEventListener('click', () => performAction(action.id));
      layer.appendChild(b);
    });
    return;
  }

  legal
    .filter((a) => a.kind !== 'idle')
    .forEach((a) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'world-hotspot';
      b.dataset.gaWorldObject = a.hotspot_id;
      b.dataset.kind = a.kind;
      b.style.left = `${(a.x * 100).toFixed(1)}%`;
      b.style.top = `${Math.min(86, (a.y + a.h * 0.36) * 100).toFixed(1)}%`;
      const pinPair = SHORT_PIN_LABELS[a.hotspot_id];
      const shortLabel = pinPair
        ? pinPair[currentLocale === 'en' ? 1 : 0]
        : (currentLocale === 'en' ? a.label_en : a.label_ko).split('(')[0].trim();
      b.setAttribute('aria-label', currentLocale === 'en' ? a.label_en : a.label_ko);
      b.innerHTML = `<span class="hotspot-dot"></span><span class="hotspot-text">${shortLabel}</span>`;
      b.addEventListener('mouseenter', () => {
        hoveredAction = a.id;
        updateSentenceBar(st, legal);
      });
      b.addEventListener('mouseleave', () => {
        hoveredAction = '';
        updateSentenceBar(st, legal);
      });
      b.addEventListener('click', () => performAction(a.id));
      layer.appendChild(b);
    });
}

function updateSentenceBar(st, legal) {
  const bar = document.getElementById('sentence-bar');
  const verbMap = {
    walk: t('verbWalk'),
    look: t('verbLook'),
    talk: t('verbTalk'),
    apply: t('verbApply'),
  };
  const v = verbMap[st.active_verb] || t('verbLook');
  if (hoveredAction) {
    const found = legal.find((a) => a.id === hoveredAction);
    if (found) {
      bar.textContent = `[${v}] ${currentLocale === 'en' ? found.label_en : found.label_ko}`;
      return;
    }
  }
  bar.textContent = st.era === '3d-webgl' ? t('orbitHint') : `[${v}] ${t('verbHint')}`;
}

function openCodex(focusId) {
  const st = getState();
  const grid = document.getElementById('codex-grid');
  grid.innerHTML = '';
  conceptCards.forEach((card) => {
    const owned = st.inventory.includes(card.id);
    const el = document.createElement('div');
    el.className = 'codex-item' + (owned ? '' : ' locked');
    if (focusId && card.id === focusId) el.style.borderColor = 'var(--accent)';
    el.innerHTML = `
      <div class="codex-head">
        <span>${card.rule_id} · ${currentLocale === 'en' ? card.title_en : card.title_ko}</span>
        <span>${currentLocale === 'en' ? card.philosopher_en : card.philosopher_ko}</span>
      </div>
      <div>${currentLocale === 'en' ? card.summary_en : card.summary_ko}</div>
      <div class="codex-quote">${currentLocale === 'en' ? card.quote_en : card.quote_ko}</div>
    `;
    grid.appendChild(el);
  });
  document.getElementById('overlay-codex').classList.add('open');
}

// ── Main Real-Time Render Loop (Rust WASM 2D RGBA Blit OR Rust WASM WebGL2 3D!) ──
let startTs = performance.now();
function tick(now) {
  const sec = (now - startTs) / 1000;
  if (wasmGame) {
    const st = getState();
    if (st.era === '3d-webgl') {
      if (!dragging3D) {
        camYaw += 0.0028; // gentle atmospheric 3D camera drift!
      }
      const aspect = Math.max(0.5, canvas3d.clientWidth / Math.max(1, canvas3d.clientHeight));
      const frame = JSON.parse(wasmGame.render_3d_json(sec, camYaw, camPitch, camDist, aspect, hoveredAction));
      gl3d.render(frame);
      last3DTargets = frame.targets || [];
      // Smoothly reposition 3D floating hotspot labels as camera orbits!
      const layer = document.getElementById('hotspot-layer');
      const btns = layer.querySelectorAll('[data-ga-world-object]');
      last3DTargets.forEach((tgt) => {
        const b = layer.querySelector(`[data-ga-world-object="${tgt.action_id}"]`);
        if (b && tgt.visible) {
          b.style.left = `${(tgt.screen_x * 100).toFixed(1)}%`;
          b.style.top = `${(tgt.screen_y * 100).toFixed(1)}%`;
          b.style.display = 'inline-flex';
        } else if (b) {
          b.style.display = 'none';
        }
      });
      if (btns.length !== last3DTargets.filter((x) => x.visible).length && st.status === 'playing') {
        renderHotspotLayer(st, getLegal());
      }
    } else {
      const rgba = wasmGame.render_2d(sec, hoveredAction);
      const fw = wasmGame.frame_width();
      const fh = wasmGame.frame_height();
      if (canvas2d.width !== fw || canvas2d.height !== fh) {
        canvas2d.width = fw;
        canvas2d.height = fh;
      }
      const img = new ImageData(new Uint8ClampedArray(rgba), fw, fh);
      ctx2d.putImageData(img, 0, 0);
    }
  }
  requestAnimationFrame(tick);
}

// ── Direct Canvas Point-and-Click + Right-Click Verb Cycle + 3D Drag Orbit ──
canvas2d.addEventListener('mousemove', (e) => {
  if (!wasmGame) return;
  const r = canvas2d.getBoundingClientRect();
  const nx = (e.clientX - r.left) / r.width;
  const ny = (e.clientY - r.top) / r.height;
  const hit = wasmGame.hit_test_2d(nx, ny);
  if (hit !== hoveredAction) {
    hoveredAction = hit;
    canvas2d.style.cursor = hit ? 'pointer' : 'crosshair';
    updateSentenceBar(getState(), getLegal());
  }
});

canvas2d.addEventListener('click', (e) => {
  if (!wasmGame) return;
  audio.unlock();
  const r = canvas2d.getBoundingClientRect();
  const nx = (e.clientX - r.left) / r.width;
  const ny = (e.clientY - r.top) / r.height;
  const hit = wasmGame.hit_test_2d(nx, ny);
  if (hit) performAction(hit);
});

document.getElementById('world-wrap').addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (!wasmGame) return;
  wasmGame.cycle_verb();
  audio.playClick();
  renderUI();
});

canvas3d.addEventListener('pointerdown', (e) => {
  dragging3D = true;
  dragMoved = false;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  canvas3d.setPointerCapture(e.pointerId);
});

canvas3d.addEventListener('pointermove', (e) => {
  if (!wasmGame) return;
  if (dragging3D) {
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    if (Math.abs(dx) + Math.abs(dy) > 4) dragMoved = true;
    camYaw -= dx * 0.008;
    camPitch = Math.max(0.18, Math.min(1.05, camPitch + dy * 0.005));
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    return;
  }
  const r = canvas3d.getBoundingClientRect();
  const nx = (e.clientX - r.left) / r.width;
  const ny = (e.clientY - r.top) / r.height;
  const aspect = Math.max(0.5, r.width / Math.max(1, r.height));
  const hit = wasmGame.pick_3d(nx, ny, camYaw, camPitch, camDist, aspect);
  if (hit !== hoveredAction) {
    hoveredAction = hit;
    canvas3d.style.cursor = hit ? 'pointer' : 'grab';
    updateSentenceBar(getState(), getLegal());
  }
});

canvas3d.addEventListener('pointerup', (e) => {
  if (!dragging3D) return;
  dragging3D = false;
  if (!dragMoved && wasmGame) {
    const r = canvas3d.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width;
    const ny = (e.clientY - r.top) / r.height;
    const aspect = Math.max(0.5, r.width / Math.max(1, r.height));
    const hit = wasmGame.pick_3d(nx, ny, camYaw, camPitch, camDist, aspect);
    if (hit) performAction(hit);
  }
});

// Keyboard accessibility & 3D orbit shortcuts
window.addEventListener('keydown', (e) => {
  if (!wasmGame) return;
  if (e.key === 'ArrowLeft') camYaw -= 0.16;
  if (e.key === 'ArrowRight') camYaw += 0.16;
  if (e.key === 'Escape') {
    document.getElementById('overlay-codex').classList.remove('open');
    document.getElementById('overlay-ceremony').classList.remove('open');
    wasmGame.dismiss_ceremony();
  }
});

// UI Buttons
document.getElementById('orbit-left').addEventListener('click', () => {
  camYaw -= 0.35;
});
document.getElementById('orbit-right').addEventListener('click', () => {
  camYaw += 0.35;
});
document.getElementById('start-full').addEventListener('click', () => {
  audio.unlock();
  document.getElementById('overlay-title').classList.remove('open');
  resetBoth(initialSeed, initialDifficulty, 'full-evolution');
  audio.playClick();
});
document.getElementById('start-ancient').addEventListener('click', () => {
  audio.unlock();
  document.getElementById('overlay-title').classList.remove('open');
  resetBoth(initialSeed, initialDifficulty, 'ancient-part1');
  audio.playClick();
});
document.getElementById('start-modern-3d').addEventListener('click', () => {
  audio.unlock();
  document.getElementById('overlay-title').classList.remove('open');
  resetBoth(initialSeed, initialDifficulty, 'modern-demo');
  audio.playEvolve();
});
document.getElementById('ceremony-continue').addEventListener('click', () => {
  wasmGame.dismiss_ceremony();
  document.getElementById('overlay-ceremony').classList.remove('open');
  audio.playClick();
});
document.getElementById('btn-codex').addEventListener('click', () => openCodex());
document.getElementById('result-codex').addEventListener('click', () => openCodex());
document.getElementById('codex-close').addEventListener('click', () => {
  document.getElementById('overlay-codex').classList.remove('open');
});
document.getElementById('btn-locale').addEventListener('click', () => {
  currentLocale = currentLocale === 'ko' ? 'en' : 'ko';
  renderUI();
});
document.getElementById('btn-mute').addEventListener('click', (e) => {
  const muted = audio.toggleMute();
  e.currentTarget.innerHTML = muted
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
  e.currentTarget.setAttribute('aria-pressed', String(muted));
});
document.getElementById('btn-restart').addEventListener('click', () => {
  document.getElementById('overlay-result').classList.remove('open');
  resetBoth(initialSeed, initialDifficulty, getState().scenario);
});
document.getElementById('result-retry').addEventListener('click', () => {
  document.getElementById('overlay-result').classList.remove('open');
  resetBoth(initialSeed, initialDifficulty, getState().scenario);
});
document.getElementById('result-modern').addEventListener('click', () => {
  document.getElementById('overlay-result').classList.remove('open');
  resetBoth(initialSeed, initialDifficulty, 'modern-demo');
});

// ── Boot Rust WASM + Game-Anything API ──
async function boot() {
  const [koRes, enRes] = await Promise.all([
    fetch('./i18n/ko.json').then((r) => r.json()),
    fetch('./i18n/en.json').then((r) => r.json()),
    initWasm(),
  ]);
  locales = { ko: koRes, en: enRes };

  const safeDiff = Number.isFinite(initialDifficulty) ? Math.max(0, Math.min(2, initialDifficulty)) : 1;
  wasmGame = new WasmGame(initialSeed, safeDiff, initialScenario);
  scenesMeta = JSON.parse(wasmGame.scenes_meta_json());
  conceptCards = JSON.parse(wasmGame.concept_cards_json());

  // Initialize official Game-Anything kernel + keep Rust WASM & kernel in exact lockstep!
  if (window.GAKernel && window.GAME_RULES) {
    gaKernel = window.GAKernel(window.GAME_RULES);
    gaKernel.api.reset(initialSeed);
    if (initialScenario !== 'full-evolution' || safeDiff !== 1) {
      resetBoth(initialSeed, safeDiff, initialScenario);
    }
  }

  window.__GA__ = {
    version: 1,
    reset(options) {
      if (gaKernel) gaKernel.api.reset(options);
      const ks = gaKernel ? gaKernel.S : null;
      const seed = ks ? ks.seed : typeof options === 'number' ? options : options?.seed ?? 1;
      const diff = ks ? ks.difficulty : typeof options === 'object' && options?.difficulty !== undefined ? options.difficulty : 1;
      const sc = ks ? ks.scenario : typeof options === 'object' && options?.scenario ? options.scenario : 'full-evolution';
      wasmGame.reset(seed, diff, sc);
      camYaw = 0.0;
      camPitch = 0.36;
      camDist = 7.4;
      hoveredAction = '';
      document.getElementById('overlay-title').classList.remove('open');
      renderUI();
    },
    state() {
      return gaKernel ? gaKernel.api.state() : getState();
    },
    status() {
      return gaKernel ? gaKernel.api.status() : wasmGame.status();
    },
    legalActions() {
      return gaKernel ? gaKernel.api.legalActions() : getLegal();
    },
    step(action) {
      const id = typeof action === 'string' ? action : action?.id;
      document.getElementById('overlay-title').classList.remove('open');
      return performAction(id);
    },
    progress() {
      return gaKernel ? gaKernel.api.progress() : wasmGame.progress();
    },
    snapshot() {
      return {
        kernel: gaKernel ? gaKernel.api.snapshot() : null,
        wasm: JSON.parse(wasmGame.snapshot_json()),
      };
    },
    restore(snap) {
      if (snap && snap.kernel && gaKernel) {
        gaKernel.api.restore(snap.kernel);
        if (snap.wasm) wasmGame.restore_json(JSON.stringify(snap.wasm));
      } else if (gaKernel) {
        gaKernel.api.restore(snap);
      }
      renderUI();
      return true;
    },
    actionTags(action) {
      const id = typeof action === 'string' ? action : action?.id;
      return JSON.parse(wasmGame.action_tags_json(id || ''));
    },
    phase() {
      return wasmGame.phase();
    },
  };

  window.__GA_LIFE__ = () => {
    const actors = JSON.parse(wasmGame.cast_life_json());
    const rect = document.getElementById('world-wrap').getBoundingClientRect();
    return {
      cast: actors.map((a) => ({
        id: a.id,
        role: a.role,
        x: Math.round(rect.left + a.x * rect.width),
        y: Math.round(rect.top + a.y * rect.height),
        height: a.height_px,
        pose: a.pose,
        poseRev: a.pose_rev,
        action: a.last_action,
      })),
      depth: 'spatial',
    };
  };

  if (params.get('scenario')) {
    document.getElementById('overlay-title').classList.remove('open');
  }

  renderUI();
  window.__GA_READY__ = true;
  if (performance.mark) {
    performance.mark('ga:first-playable-frame');
  }
  requestAnimationFrame(tick);
}

boot().catch((err) => {
  console.error('Failed to boot Rust WASM engine:', err);
  document.getElementById('rule-note').textContent = `WASM 로드 오류: ${err.message}`;
});
