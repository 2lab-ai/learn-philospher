// Master Orchestrator for Aporia Detectives: Evolution of Philosophy (v3.0 — xikhar/pixelcore + Sam & Max 3D)
// Connects: Rust->WASM engine + Game-Anything __GA__ lockstep kernel + Ultima III 1983 4-color CGA Title
// + xikhar/pixelcore WebGL2 multi-era 2D stages (CGA -> DMG -> EGA -> VGA -> SVGA) with 1-bit Zero-AA Korean UI
// + Commercial Sam & Max 3D Portrait Stage (70%/30%) + soma-voice Karaoke Sync + Walkable 3D WebGL Modern Cafe!

import initWasm, { WasmGame } from './pkg/philosopher_wasm.js';
import { AudioEngine } from './audio.js';
import { UltimaTitleRenderer } from './title-ultima.js';
import { Portrait3DStage } from './portrait3d.js';
import { PixelcoreStage2D } from './pixelcore-stage.js';
import { World3D } from './world3d.js';

const SAVE_KEY = 'aporia_save_v2';

const VERB_META = {
  walk: { icon: '>', ko: '걷기', en: 'Walk' },
  look: { icon: '?', ko: '살펴보기', en: 'Look' },
  talk: { icon: '"', ko: '말걸기', en: 'Talk' },
  apply: { icon: '+', ko: '사용/적용', en: 'Use' },
};

const INTRO_CAST_DIALOGUE = {
  id: 'opening_cast_intro',
  left_char: 'gyeonyu',
  right_char: 'apo',
  lines: [
    {
      voice_id: 'intro_narrator',
      speaker_id: 'gyeonyu',
      speaker_ko: '내레이션',
      speaker_en: 'Narrator',
      title_ko: '사건의 발단',
      title_en: 'The Prologue',
      side: 'both',
      text_ko: '어느 비 내리는 밤, 인류가 수천 년간 쌓아 올린 사유의 근원이 통째로 도난당했다.',
      text_en: 'On a rain-drenched night, the very foundation of human thought was stolen without a trace.',
    },
    {
      voice_id: 'intro_gyeonyu',
      speaker_id: 'gyeonyu',
      speaker_ko: '견유',
      speaker_en: 'Gyeon-yu',
      title_ko: '주인공 · 하운드 사설 탐정',
      title_en: 'Protagonist · Noir Hound Detective',
      side: 'left',
      text_ko: '내 이름은 견유. 논리와 냉소로 사건을 푸는 사설 탐정이지. 사건 냄새가 진동하는군.',
      text_en: "Name's Gyeon-yu. Private hound detective armed with logic and dry cynicism. Smells like a case.",
    },
    {
      voice_id: 'intro_apo',
      speaker_id: 'apo',
      speaker_ko: '아포',
      speaker_en: 'Apo',
      title_ko: '파트너 · 혼돈의 흰 토끼',
      title_en: 'Partner · Chaotic White Rabbit',
      side: 'right',
      text_ko: '난 파트너 아포! 철학자들이 삼백 년 고민할 질문에 삼 초 만에 딴지를 거는 토끼라고!',
      text_en: "I'm Apo! The rabbit who pokes holes in 300-year-old philosophy in three seconds flat!",
    },
  ],
  choices: [],
};

// DOM elements
const el = {
  stage2d: document.getElementById('stage-2d'),
  stage3d: document.getElementById('stage-3d'),
  transitionFx: document.getElementById('transition-fx'),
  hotspotLayer: document.getElementById('hotspot-layer'),
  exitLayer: document.getElementById('exit-layer'),
  bubbleLayer: document.getElementById('bubble-layer'),
  walkRipple: document.getElementById('walk-ripple'),
  roomToast: document.getElementById('room-toast'),
  roomToastTitle: document.getElementById('room-toast-title'),
  roomToastSub: document.getElementById('room-toast-sub'),
  cornerControls: document.getElementById('corner-controls'),
  lucidityPips: document.getElementById('lucidity-pips'),
  btnSound: document.getElementById('btn-sound'),
  btnMenu: document.getElementById('btn-menu'),
  btnSatchel: document.getElementById('btn-satchel'),
  satchelCount: document.getElementById('satchel-count'),
  satchelDrawer: document.getElementById('satchel-drawer'),
  satchelItems: document.getElementById('satchel-items'),
  btnSatchelClose: document.getElementById('btn-satchel-close'),
  cursorTag: document.getElementById('cursor-tag'),
  cursorVerb: document.getElementById('cursor-verb'),
  cursorLabel: document.getElementById('cursor-label'),
  mobileDeck: document.getElementById('mobile-deck'),
  mobileRoomTitle: document.getElementById('mobile-room-title'),
  mobileLucidity: document.getElementById('mobile-lucidity'),
  mobileCaption: document.getElementById('mobile-caption'),
  mobileActions: document.getElementById('mobile-actions'),
  portraitDlg: document.getElementById('portrait-dialogue'),
  portraitCanvas: document.getElementById('portrait-3d-canvas'),
  dlgSpeakerName: document.getElementById('dlg-speaker-name'),
  dlgSpeakerTitle: document.getElementById('dlg-speaker-title'),
  dlgSyncBadge: document.getElementById('dlg-sync-badge'),
  dlgSkipBtn: document.getElementById('dlg-skip-btn'),
  dlgKaraokeText: document.getElementById('dlg-karaoke-text'),
  dlgChoices: document.getElementById('dlg-choices'),
  dlgVoiceBar: document.getElementById('dlg-voice-bar'),
  dlgHint: document.getElementById('dlg-hint'),
  eraDlgBar: document.getElementById('era-dialogue-bar'),
  eraDlgChoices: document.getElementById('era-dlg-choices'),
  eraDlgHint: document.getElementById('era-dlg-hint'),
  eraDlgNext: document.getElementById('era-dlg-next'),
  titleScreen: document.getElementById('title-screen'),
  ultimaCanvas: document.getElementById('ultima-title-canvas'),
  btnNewGame: document.getElementById('btn-new-game'),
  btnContinue: document.getElementById('btn-continue'),
  btnCastIntro: document.getElementById('btn-cast-intro'),
  btnTitleSettings: document.getElementById('btn-title-settings'),
  ceremonyModal: document.getElementById('ceremony-modal'),
  ceremonyTitle: document.getElementById('ceremony-title'),
  ceremonySub: document.getElementById('ceremony-sub'),
  ceremonyList: document.getElementById('ceremony-list'),
  btnCeremonyOk: document.getElementById('btn-ceremony-ok'),
  menuModal: document.getElementById('menu-modal'),
  btnMenuClose: document.getElementById('btn-menu-close'),
  menuTabBody: document.getElementById('menu-tab-body'),
  btnResume: document.getElementById('btn-resume'),
  btnRestartGame: document.getElementById('btn-restart-game'),
  endModal: document.getElementById('end-modal'),
  endKicker: document.getElementById('end-kicker'),
  endTitle: document.getElementById('end-title'),
  endDesc: document.getElementById('end-desc'),
  btnEndRestart: document.getElementById('btn-end-restart'),
  btnEndRoam: document.getElementById('btn-end-roam'),
};

let lang = 'ko';
let wasmGame = null;
let gaKernel = null;
let scenesMeta = [];
let conceptCards = [];
let audio = new AudioEngine();
let ultimaTitle = new UltimaTitleRenderer(el.ultimaCanvas);
let portrait3d = new Portrait3DStage(el.portraitCanvas);
let stage2d = null;
let world3d = null;

let inGame = false;
let lastRoomId = null;
let roomToastTimer = null;
let activeBubble = null;
let bubbleTimer = null;
let hoveredLabel = '';
let hoveredActionId = null;
let activeMenuTab = 'map';

// Important Dialogue Queue State (mode: '3d' for Cast Intro & Era 5 3D; 'pixel' for Era 0-4 native pixelcore UiBatch!)
let activePortraitDlg = null;
let activeDlgMode = '3d';
let activeLineIndex = 0;
let activeTokenEls = [];
let activeTokenMeta = [];
let portraitDoneCallback = null;
let currentLineFinished = false;

function t(ko, en) {
  return lang === 'en' ? (en || ko) : ko;
}

function getState() {
  return JSON.parse(wasmGame.state_json());
}
function getLegal() {
  return JSON.parse(wasmGame.legal_actions_json());
}
function getExits() {
  return JSON.parse(wasmGame.room_exits_json());
}

function saveProgress() {
  if (!wasmGame || !inGame) return;
  try {
    const snap = wasmGame.snapshot_json();
    localStorage.setItem(SAVE_KEY, snap);
  } catch (_) {}
}

function hasSavedGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return Boolean(raw && raw.length > 20);
  } catch (_) {
    return false;
  }
}

function triggerTransitionFx(kind) {
  el.transitionFx.classList.remove('hidden', 'active-flash', 'active-pill');
  void el.transitionFx.offsetWidth;
  el.transitionFx.classList.add(kind === 'pill' ? 'active-pill' : 'active-flash');
  setTimeout(() => {
    el.transitionFx.classList.add('hidden');
    el.transitionFx.classList.remove('active-flash', 'active-pill');
  }, kind === 'pill' ? 1050 : 520);
}

function showRoomToast(sceneId) {
  const meta = scenesMeta.find((s) => s.id === sceneId);
  if (!meta) return;
  el.roomToastTitle.textContent = t(meta.title_ko, meta.title_en);
  el.roomToastSub.textContent = t(meta.subtitle_ko, meta.subtitle_en);
  el.roomToast.classList.remove('hidden', 'fading');
  if (roomToastTimer) clearTimeout(roomToastTimer);
  roomToastTimer = setTimeout(() => {
    el.roomToast.classList.add('fading');
  }, 2800);
}

// --- IN-WORLD CHARACTER SPEECH BUBBLES ---
function showSpeechBubble(entry, durationMs = 4600) {
  el.bubbleLayer.innerHTML = '';
  if (bubbleTimer) clearTimeout(bubbleTimer);
  if (!entry) {
    activeBubble = null;
    return;
  }
  activeBubble = entry;
  const div = document.createElement('div');
  div.className = 'speech-bubble';
  div.dataset.role = entry.speaker_role || 'detective';
  div.innerHTML = `<div class="bubble-speaker">${entry.speaker}</div><div>${t(entry.text_ko, entry.text_en)}</div>`;
  div.addEventListener('click', (e) => {
    e.stopPropagation();
    showSpeechBubble(null);
  });
  el.bubbleLayer.appendChild(div);
  positionActiveBubble();
  bubbleTimer = setTimeout(() => showSpeechBubble(null), durationMs);
}

function positionActiveBubble() {
  if (!activeBubble) return;
  const bubbleEl = el.bubbleLayer.firstElementChild;
  if (!bubbleEl) return;
  const st = getState();
  const anchor = st.era === '3d-webgl' && world3d
    ? world3d.getSpeakerScreenAnchor(activeBubble.speaker_role)
    : stage2d.getSpeakerScreenAnchor(activeBubble.speaker_role);

  const clampedX = Math.max(195, Math.min(window.innerWidth - 195, anchor.x));
  const clampedY = Math.max(110, Math.min(window.innerHeight - 130, anchor.y));
  bubbleEl.style.left = `${clampedX}px`;
  bubbleEl.style.top = `${clampedY}px`;
}

// --- IMPORTANT DIALOGUE ROUTER: 3D SAM & MAX PORTRAIT STAGE (CAST INTRO / ERA 5) OR NATIVE PIXELCORE UI (ERA 0-4) ---
async function openImportantDialogue(dlg, onDone = null, { force3D = false } = {}) {
  if (!dlg || !Array.isArray(dlg.lines) || dlg.lines.length === 0) {
    if (onDone) onDone();
    return;
  }
  showSpeechBubble(null);
  el.exitLayer.classList.add('hidden');
  activePortraitDlg = dlg;
  activeLineIndex = 0;
  portraitDoneCallback = onDone;

  const curEra = wasmGame ? getState().era : '3d-webgl';
  activeDlgMode = (force3D || curEra === '3d-webgl') ? '3d' : 'pixel';

  if (activeDlgMode === '3d') {
    el.eraDlgBar.classList.add('hidden');
    if (stage2d) stage2d.setHudState({ dialogue: null });
    el.dlgChoices.classList.add('hidden');
    el.dlgChoices.innerHTML = '';
    el.portraitDlg.classList.remove('hidden');
    await portrait3d.setCast(dlg.left_char || 'gyeonyu', dlg.right_char || 'apo', 'left');
    portrait3d.show(() => audio.getVoicePlayback().mouth);
  } else {
    el.portraitDlg.classList.add('hidden');
    portrait3d.hide();
    el.eraDlgChoices.classList.add('hidden');
    el.eraDlgChoices.innerHTML = '';
    el.eraDlgBar.classList.remove('hidden');
  }

  playPortraitLine(0);
}

function renderKaraokeTokens(text, voiceMeta) {
  el.dlgKaraokeText.innerHTML = '';
  activeTokenEls = [];
  activeTokenMeta = [];

  if (voiceMeta && Array.isArray(voiceMeta.tokens) && voiceMeta.tokens.length > 0 && lang === 'ko') {
    for (const tok of voiceMeta.tokens) {
      const span = document.createElement('span');
      span.className = 'k-tok';
      span.textContent = tok.t;
      span.style.setProperty('--p', '0%');
      el.dlgKaraokeText.appendChild(span);
      activeTokenEls.push(span);
      activeTokenMeta.push(tok);
    }
  } else {
    // Fallback proportional token spans (e.g. English locale)
    const parts = text.split(/(\s+)/);
    const dur = voiceMeta ? voiceMeta.duration : Math.max(2.5, text.length * 0.08);
    let acc = 0;
    const total = Math.max(1, text.length);
    for (const part of parts) {
      if (!part) continue;
      const s = (acc / total) * dur;
      acc += part.length;
      const e = (acc / total) * dur;
      const span = document.createElement('span');
      span.className = 'k-tok';
      span.textContent = part;
      span.style.setProperty('--p', '0%');
      el.dlgKaraokeText.appendChild(span);
      activeTokenEls.push(span);
      activeTokenMeta.push({ t: part, s, e });
    }
  }
}

function playPortraitLine(idx) {
  if (!activePortraitDlg) return;
  const line = activePortraitDlg.lines[idx];
  if (!line) {
    finishImportantDialogue();
    return;
  }
  activeLineIndex = idx;
  currentLineFinished = false;

  const voiceMeta = audio.getVoiceMeta(line.voice_id);
  const text = t(line.text_ko, line.text_en);
  const alreadyHeard = audio.isHeard(line.voice_id);
  const speakerName = t(line.speaker_ko, line.speaker_en);

  if (activeDlgMode === '3d') {
    el.dlgChoices.classList.add('hidden');
    el.dlgChoices.innerHTML = '';
    el.dlgSpeakerName.textContent = speakerName;
    el.dlgSpeakerTitle.textContent = t(line.title_ko, line.title_en);
    portrait3d.setActiveSide(line.side || 'left');
    renderKaraokeTokens(text, voiceMeta);

    el.dlgSyncBadge.textContent = t('음성 동기화', 'VOICE SYNC');
    el.dlgSkipBtn.classList.toggle('hidden', !alreadyHeard);
    el.dlgHint.textContent = alreadyHeard
      ? t('이미 들은 대사 — SPACE / 클릭으로 스킵 가능', 'Already heard — Click or Space to skip')
      : t('음성과 자막이 실시간 동기화 중입니다...', 'Voice & subtitles playing in sync...');
  } else {
    el.eraDlgChoices.classList.add('hidden');
    el.eraDlgChoices.innerHTML = '';
    el.eraDlgNext.classList.toggle('hidden', !alreadyHeard);
    el.eraDlgNext.textContent = t('스킵 >>', 'Skip >>');
    el.eraDlgHint.textContent = alreadyHeard
      ? t('SPACE / 클릭 스킵', 'Space to skip')
      : t('음성 재생 중...', 'Voice playing...');
    if (stage2d) {
      stage2d.setHudState({
        dialogue: {
          charId: line.speaker_id || activePortraitDlg.right_char || 'gyeonyu',
          speakerName,
          text,
          karaokeProgress: 0,
          talkAmp: 0,
          heard: alreadyHeard,
        },
      });
    }
  }

  audio.playVoice(line.voice_id, () => {
    onCurrentLineFinished();
  });
}

function onCurrentLineFinished() {
  if (!activePortraitDlg || currentLineFinished) return;
  currentLineFinished = true;
  const line = activePortraitDlg.lines[activeLineIndex];
  if (line && line.voice_id) audio.markHeard(line.voice_id);

  const isLast = activeLineIndex >= activePortraitDlg.lines.length - 1;
  const hasChoices = isLast && activePortraitDlg.choices && activePortraitDlg.choices.length > 0;

  if (activeDlgMode === '3d') {
    for (const span of activeTokenEls) {
      span.classList.remove('active');
      span.classList.add('done');
      span.style.setProperty('--p', '100%');
    }
    el.dlgVoiceBar.style.width = '100%';
    if (hasChoices) {
      el.dlgSkipBtn.classList.add('hidden');
      el.dlgHint.textContent = t('아래에서 철학적 선택을 고르세요', 'Choose your philosophical response below');
      el.dlgChoices.innerHTML = '';
      for (const ch of activePortraitDlg.choices) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dlg-choice-btn';
        btn.dataset.gaAction = ch.action_id;
        btn.textContent = t(ch.label_ko, ch.label_en);
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeImportantDialogue();
          executeAction(ch.action_id);
        });
        el.dlgChoices.appendChild(btn);
      }
      el.dlgChoices.classList.remove('hidden');
    } else {
      el.dlgSkipBtn.classList.remove('hidden');
      el.dlgSkipBtn.textContent = isLast ? t('계속 ▶', 'Continue ▶') : t('다음 ▶', 'Next ▶');
      el.dlgHint.textContent = t('클릭 또는 SPACE로 계속', 'Click or press Space to continue');
    }
  } else {
    if (stage2d && stage2d.hudState.dialogue) {
      stage2d.hudState.dialogue.karaokeProgress = 1;
      stage2d.hudState.dialogue.talkAmp = 0;
    }
    if (hasChoices) {
      el.eraDlgNext.classList.add('hidden');
      el.eraDlgHint.textContent = t('철학적 선택을 고르세요', 'Choose your answer');
      el.eraDlgChoices.innerHTML = '';
      for (const ch of activePortraitDlg.choices) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dlg-choice-btn';
        btn.dataset.gaAction = ch.action_id;
        btn.textContent = t(ch.label_ko, ch.label_en);
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeImportantDialogue();
          executeAction(ch.action_id);
        });
        el.eraDlgChoices.appendChild(btn);
      }
      el.eraDlgChoices.classList.remove('hidden');
    } else {
      el.eraDlgNext.classList.remove('hidden');
      el.eraDlgNext.textContent = isLast ? t('계속 ▶', 'Continue ▶') : t('다음 ▶', 'Next ▶');
      el.eraDlgHint.textContent = t('SPACE / 클릭으로 계속', 'Click or Space to continue');
    }
  }
}

function updateKaraokeSyncFrame() {
  if (!activePortraitDlg || currentLineFinished) return;
  const pb = audio.getVoicePlayback();

  if (activeDlgMode === '3d') {
    el.dlgVoiceBar.style.width = `${(pb.progress * 100).toFixed(1)}%`;
    for (let i = 0; i < activeTokenEls.length; i++) {
      const span = activeTokenEls[i];
      const tok = activeTokenMeta[i];
      if (pb.time >= tok.e) {
        span.classList.remove('active');
        span.classList.add('done');
        span.style.setProperty('--p', '100%');
      } else if (pb.time >= tok.s) {
        const p = ((pb.time - tok.s) / Math.max(0.02, tok.e - tok.s)) * 100;
        span.classList.add('active');
        span.classList.remove('done');
        span.style.setProperty('--p', `${Math.min(100, Math.max(0, p)).toFixed(1)}%`);
      } else {
        span.classList.remove('active', 'done');
        span.style.setProperty('--p', '0%');
      }
    }
  } else if (stage2d && stage2d.hudState.dialogue) {
    stage2d.hudState.dialogue.karaokeProgress = pb.progress;
    stage2d.hudState.dialogue.talkAmp = pb.mouth;
  }

  if (pb.finished) {
    onCurrentLineFinished();
  }
}

function advanceOrSkipPortraitLine() {
  if (!activePortraitDlg) return;
  const line = activePortraitDlg.lines[activeLineIndex];
  const isLast = activeLineIndex >= activePortraitDlg.lines.length - 1;
  const hasChoices = isLast && activePortraitDlg.choices && activePortraitDlg.choices.length > 0;

  // Heard-line skip rule: can ONLY skip mid-voice if already heard (or already finished)!
  const canAdvance = currentLineFinished || (line && audio.isHeard(line.voice_id));
  if (!canAdvance) return;

  if (hasChoices && !currentLineFinished) {
    // Skip straight to choices if line was already heard!
    audio.stopVoice();
    onCurrentLineFinished();
    return;
  }
  if (hasChoices) return; // Wait for player to pick a choice

  audio.stopVoice();
  if (!isLast) {
    playPortraitLine(activeLineIndex + 1);
  } else {
    finishImportantDialogue();
  }
}

function closeImportantDialogue() {
  audio.stopVoice();
  portrait3d.hide();
  activePortraitDlg = null;
  el.portraitDlg.classList.add('hidden');
  el.eraDlgBar.classList.add('hidden');
  el.exitLayer.classList.remove('hidden');
  if (stage2d) stage2d.setHudState({ dialogue: null });
  if (wasmGame) wasmGame.dismiss_dialogue();
}

function finishImportantDialogue() {
  const cb = portraitDoneCallback;
  portraitDoneCallback = null;
  closeImportantDialogue();
  if (cb) cb();
}

// --- CORE STEP EXECUTION (LOCKSTEP RUST WASM + GAME-ANYTHING KERNEL) ---
function syncBothAfterReset(seed, diff, sc) {
  wasmGame.reset(seed, diff, sc);
  if (gaKernel) {
    gaKernel.api.withoutNotifications(() => {
      gaKernel.api.reset(seed);
      if (diff !== 1 || sc !== 'full-evolution') {
        window.GAME_RULES.env.setup(gaKernel.S, { seed, difficulty: diff, scenario: sc });
      }
    });
  }
}

function executeAction(actionId, { silent = false } = {}) {
  if (!wasmGame) return false;
  const prevState = getState();
  const ok = wasmGame.step(actionId);
  if (!ok) return false;

  if (gaKernel) {
    gaKernel.api.withoutNotifications(() => {
      gaKernel.api.step(actionId);
    });
  }

  const nextState = getState();
  if (!silent) {
    if (actionId === 'take-logos-pill') {
      audio.playPillTrip();
      triggerTransitionFx('pill');
    } else if (actionId.startsWith('open-chest-')) {
      audio.playChestFanfare();
      triggerTransitionFx('flash');
    } else if (nextState.last_outcome === 'fallacy') {
      audio.playFallacyBuzz();
    } else {
      audio.playClick();
    }
  }

  saveProgress();
  syncUI(nextState, prevState);
  return true;
}

function syncUI(st = getState(), prevState = null) {
  document.body.dataset.era = st.era;

  // Update BGM smoothly on era change
  if (inGame && (!prevState || prevState.era !== st.era)) {
    audio.startBgm(st.era);
  }

  // Lucidity subtle dots
  el.lucidityPips.innerHTML = '';
  for (let i = 0; i < st.max_lucidity; i++) {
    const pip = document.createElement('span');
    pip.className = 'lucidity-pip' + (i >= st.lucidity ? ' lost' : '');
    el.lucidityPips.appendChild(pip);
  }

  // Concept Satchel button ONLY visible once unlocked (Era >= 8bit-color or inventory non-empty)
  const satchelUnlocked = st.inventory.length > 0 || st.max_unlocked_era !== '2bit-mono' && st.max_unlocked_era !== '8bit-bw';
  el.btnSatchel.classList.toggle('hidden', !inGame || !satchelUnlocked);
  el.satchelCount.textContent = String(st.inventory.length);
  renderSatchelItems(st);

  // Switch cleanly between Full-Screen 2D Stage and Full-Screen Walkable 3D WebGL Cafe!
  const is3D = st.era === '3d-webgl';
  el.stage2d.classList.toggle('hidden', is3D);
  el.stage3d.classList.toggle('hidden', !is3D);

  if (is3D) {
    if (inGame) world3d.activate(st.modern_monuments);
    else world3d.updateExplored(st.modern_monuments);
  } else {
    world3d.deactivate();
    stage2d.syncRoom(st.scene_id, st.era, st.duo_x, st.duo_y);
    const meta = scenesMeta.find((s) => s.id === st.scene_id);
    const lastLine = Array.isArray(st.dialogue) && st.dialogue.length > 0 ? st.dialogue[st.dialogue.length - 1] : null;
    stage2d.setHudState({
      roomTitle: meta ? t(meta.title_ko, meta.title_en) : st.scene_id,
      roomSub: meta ? t(meta.subtitle_ko, meta.subtitle_en) : '',
      lucidity: st.lucidity,
      maxLucidity: st.max_lucidity,
      verb: st.active_verb,
      hoveredLabel,
      logText: lastLine ? t(lastLine.text_ko, lastLine.text_en) : '',
    });
  }

  // Show fading room title toast when entering a new room
  if (inGame && st.scene_id !== lastRoomId) {
    lastRoomId = st.scene_id;
    showRoomToast(st.scene_id);
  }

  // Keep responsive portrait mobile deck cleanly populated (zero dead void on phones!)
  if (el.mobileDeck) {
    el.mobileDeck.classList.toggle('hidden', !inGame);
    const metaM = scenesMeta.find((s) => s.id === st.scene_id);
    el.mobileRoomTitle.textContent = metaM ? t(metaM.title_ko, metaM.title_en) : st.scene_id;
    el.mobileLucidity.textContent = `${t('이성', 'LUCIDITY')} ${st.lucidity}/${st.max_lucidity}`;
    const lastLineM = Array.isArray(st.dialogue) && st.dialogue.length > 0 ? st.dialogue[st.dialogue.length - 1] : null;
    el.mobileCaption.textContent = lastLineM ? t(lastLineM.text_ko, lastLineM.text_en) : t('화면을 터치해 이동하고 주변 단서를 조사하세요.', 'Tap to walk and inspect clues.');
    el.mobileActions.innerHTML = '';
    const legalM = getLegal().filter((a) => a.kind !== 'idle' && a.kind !== 'travel');
    const seenH = new Set();
    for (const a of legalM) {
      if (seenH.has(a.hotspot_id)) continue;
      seenH.add(a.hotspot_id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mobile-act-btn';
      b.textContent = t(a.label_ko, a.label_en);
      b.addEventListener('click', () => executeAction(a.id));
      el.mobileActions.appendChild(b);
      if (seenH.size >= 4) break;
    }
  }

  rebuildWorldOverlays(st);

  // Important Dialogue (Top-70% 3D Portrait + Bottom-30% Karaoke) vs In-World Speech Bubble!
  if (inGame && st.important_dialogue) {
    const dlg = st.important_dialogue;
    const afterDlg = () => {
      if (st.evolution_ceremony) showCeremonyModal(st.evolution_ceremony);
      else if (st.status !== 'playing') showEndModal(st);
    };
    openImportantDialogue(dlg, afterDlg);
  } else {
    if (inGame && st.evolution_ceremony) {
      showCeremonyModal(st.evolution_ceremony);
    } else if (inGame && st.status !== 'playing') {
      showEndModal(st);
    }
    if (inGame && Array.isArray(st.dialogue) && st.dialogue.length > 0) {
      // Show most recent line as diegetic in-world speech bubble above speaker!
      showSpeechBubble(st.dialogue[st.dialogue.length - 1]);
    }
  }
}

function rebuildWorldOverlays(st) {
  el.hotspotLayer.innerHTML = '';
  el.exitLayer.innerHTML = '';
  hoveredLabel = '';
  hoveredActionId = null;
  if (stage2d) stage2d.setHudState({ hoveredLabel: '' });
  updateCursorTagLabel();
  if (!inGame || st.status !== 'playing') return;

  const legal = getLegal();
  const is3D = st.era === '3d-webgl';

  // Deduplicate visual hitboxes per hotspot_id (pick primary non-fallacy action on click; NPC talk opens choices!)
  const byHotspot = new Map();
  for (const a of legal) {
    if (a.kind === 'idle' || a.kind === 'travel') continue;
    const prev = byHotspot.get(a.hotspot_id);
    const prio = (k) => (k === 'chest' ? 5 : k === 'talk' ? 4 : k === 'solve' ? 3 : k === 'inspect' ? 2 : k === 'lens' ? 2 : 1);
    if (!prev || prio(a.kind) > prio(prev.kind)) {
      byHotspot.set(a.hotspot_id, a);
    }
  }

  // In 2D rooms, place invisible spatial hit areas aligned to the Blender diorama landmarks!
  for (const a of byHotspot.values()) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'world-hit' + (a.kind === 'chest' ? ' is-chest' : '');
    btn.dataset.gaAction = a.id;
    btn.dataset.hotspot = a.hotspot_id;
    btn.dataset.x = String(a.x);
    btn.dataset.y = String(a.y);
    btn.dataset.w = String(a.w);
    btn.dataset.h = String(a.h);
    btn.setAttribute('aria-label', t(a.label_ko, a.label_en));

    if (is3D) {
      // Invisible accessible hooks for 3D monuments (direct 3D clicks handled via Three.js Raycaster too!)
      btn.style.left = `${a.x * 100}%`;
      btn.style.top = `${a.y * 100}%`;
      btn.style.width = '18%';
      btn.style.height = '28%';
    }

    btn.addEventListener('pointerenter', () => {
      hoveredLabel = t(a.label_ko, a.label_en);
      hoveredActionId = a.id;
      if (stage2d) stage2d.setHudState({ hoveredLabel });
      updateCursorTagLabel();
    });
    btn.addEventListener('pointerleave', () => {
      hoveredLabel = '';
      hoveredActionId = null;
      if (stage2d) stage2d.setHudState({ hoveredLabel: '' });
      updateCursorTagLabel();
    });
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      audio.ensureCtx();
      // Programmatic/automated clicks (e.g. Game-Anything inputWitness) execute cleanly without blocking delay;
      // human pointer clicks smoothly walk Gyeon-yu to the object first!
      const isTrustedHuman = e.isTrusted && (e.clientX !== 0 || e.clientY !== 0);
      if (is3D) {
        if (isTrustedHuman) {
          world3d.walkToMonumentById(a.hotspot_id, () => executeAction(a.id));
        } else {
          executeAction(a.id);
        }
      } else {
        const dist = Math.hypot(a.x - stage2d.gyeon.x, a.y - stage2d.gyeon.y);
        if (isTrustedHuman && dist > 0.14) {
          stage2d.walkTo(a.x, Math.max(0.70, Math.min(0.88, a.y + 0.12)), () => executeAction(a.id));
        } else {
          executeAction(a.id);
        }
      }
    });
    el.hotspotLayer.appendChild(btn);
  }

  // Seamless Non-Linear Room-Edge Exits!
  const exits = getExits();
  for (const ex of exits) {
    if (!ex.unlocked) continue;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'edge-exit-btn';
    btn.dataset.gaAction = ex.action_id;
    btn.dataset.x = String(ex.x);
    btn.dataset.y = String(ex.y);
    btn.textContent = t(ex.label_ko, ex.label_en);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      audio.ensureCtx();
      if (is3D) {
        executeAction(ex.action_id);
      } else {
        stage2d.walkTo(ex.x, Math.max(0.72, Math.min(0.88, ex.y)), () => executeAction(ex.action_id));
      }
    });
    el.exitLayer.appendChild(btn);
  }

  position2DOverlays();
}

function position2DOverlays() {
  if (!stage2d || !wasmGame) return;
  const st = getState();
  if (st.era === '3d-webgl') {
    for (const btn of el.exitLayer.children) {
      btn.style.left = '104px';
      btn.style.top = `${window.innerHeight - 36}px`;
    }
    return;
  }
  const v = stage2d.computeView(stage2d.screenW, stage2d.screenH);

  for (const btn of el.hotspotLayer.children) {
    const nx = Number(btn.dataset.x);
    const ny = Number(btn.dataset.y);
    const nw = Number(btn.dataset.w);
    const nh = Number(btn.dataset.h);
    btn.style.left = `${v.drawX + nx * v.drawW}px`;
    btn.style.top = `${v.drawY + ny * v.drawH}px`;
    btn.style.width = `${Math.max(48, nw * v.drawW)}px`;
    btn.style.height = `${Math.max(48, nh * v.drawH)}px`;
  }
  let leftIdx = 0;
  let rightIdx = 0;
  for (const btn of el.exitLayer.children) {
    const nx = Number(btn.dataset.x);
    const isLeft = nx < 0.5;
    const slot = isLeft ? leftIdx++ : rightIdx++;
    // Stagger multiple exits on the same side cleanly so they NEVER stack on top of each other or Apo!
    const px = isLeft ? Math.max(76, v.drawX + 76) : Math.min(window.innerWidth - 76, v.drawX + v.drawW - 76);
    const py = Math.round(v.drawY + v.drawH * Math.min(0.62, 0.30 + slot * 0.14));
    btn.style.left = `${px}px`;
    btn.style.top = `${py}px`;
  }
}

// --- SAM & MAX CLICK-TO-WALK + RIGHT-CLICK VERB CURSOR CYCLING ---
function updateCursorTagLabel() {
  if (!wasmGame || !inGame || activePortraitDlg) {
    el.cursorTag.classList.add('hidden');
    return;
  }
  const st = getState();
  const vm = VERB_META[st.active_verb] || VERB_META.walk;
  el.cursorVerb.textContent = vm.icon;
  if (hoveredLabel) {
    el.cursorLabel.textContent = hoveredLabel;
    el.cursorTag.classList.remove('hidden');
  } else if (st.active_verb !== 'walk') {
    el.cursorLabel.textContent = t(vm.ko, vm.en);
    el.cursorTag.classList.remove('hidden');
  } else {
    el.cursorTag.classList.add('hidden');
  }
}

function showWalkRipple(sx, sy) {
  el.walkRipple.classList.add('hidden');
  void el.walkRipple.offsetWidth;
  el.walkRipple.style.left = `${sx}px`;
  el.walkRipple.style.top = `${sy}px`;
  el.walkRipple.classList.remove('hidden');
}

function setupStageInteractions() {
  // Left-click anywhere on the 2D canvas -> walk Gyeon-yu smoothly!
  el.stage2d.addEventListener('pointerdown', (e) => {
    if (!inGame || activePortraitDlg) return;
    if (e.button !== 0) return;
    audio.ensureCtx();
    const roomPt = stage2d.screenToRoom(e.clientX, e.clientY);
    showWalkRipple(e.clientX, Math.max(window.innerHeight * 0.64, e.clientY));
    wasmGame.walk_to(roomPt.x, roomPt.y);
    stage2d.walkTo(roomPt.x, roomPt.y);
  });

  // Right-click anywhere -> classic Sam & Max verb cursor cycle!
  window.addEventListener('contextmenu', (e) => {
    if (!inGame || activePortraitDlg) return;
    e.preventDefault();
    if (getState().era === '3d-webgl') return; // 3D uses right-drag to orbit camera!
    audio.ensureCtx();
    wasmGame.cycle_verb();
    audio.playClick();
    updateCursorTagLabel();
  });

  window.addEventListener('pointermove', (e) => {
    if (!inGame || activePortraitDlg) return;
    el.cursorTag.style.left = `${e.clientX}px`;
    el.cursorTag.style.top = `${e.clientY}px`;
    updateCursorTagLabel();
  });

  // Dialogue box click / Space / Enter -> advance or skip heard line!
  el.portraitDlg.addEventListener('click', (e) => {
    if (e.target.closest('.dlg-choice-btn')) return;
    advanceOrSkipPortraitLine();
  });
  el.dlgSkipBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    advanceOrSkipPortraitLine();
  });
  el.eraDlgNext.addEventListener('click', (e) => {
    e.stopPropagation();
    advanceOrSkipPortraitLine();
  });
  el.stage2d.addEventListener('click', () => {
    if (activePortraitDlg && activeDlgMode === 'pixel') {
      advanceOrSkipPortraitLine();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!el.menuModal.classList.contains('hidden')) {
        el.menuModal.classList.add('hidden');
      } else if (inGame && !activePortraitDlg) {
        openMenuModal('map');
      }
    } else if (e.key === ' ' || e.key === 'Enter') {
      if (!el.titleScreen.classList.contains('hidden')) {
        e.preventDefault();
        startNewGame();
      } else if (activePortraitDlg) {
        e.preventDefault();
        advanceOrSkipPortraitLine();
      } else if (!el.ceremonyModal.classList.contains('hidden')) {
        e.preventDefault();
        dismissCeremony();
      }
    } else if (e.key === 'Tab' && inGame && !activePortraitDlg) {
      e.preventDefault();
      wasmGame.cycle_verb();
      updateCursorTagLabel();
    }
  });
}

// --- SATCHEL, CEREMONY, NON-SPOILER ESC MENU & END MODALS ---
function renderSatchelItems(st) {
  el.satchelItems.innerHTML = '';
  if (st.inventory.length === 0) {
    el.satchelItems.innerHTML = `<p style="font-size:13px;color:rgba(240,234,220,0.65);">${t('아직 획득한 철학 개념이 없습니다.', 'No concepts collected yet.')}</p>`;
    return;
  }
  for (const cid of st.inventory) {
    const card = conceptCards.find((c) => c.id === cid);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'satchel-chip' + (st.selected_concept === cid ? ' active' : '');
    btn.textContent = card ? t(card.title_ko, card.title_en) : cid;
    btn.addEventListener('click', () => {
      wasmGame.select_concept(st.selected_concept === cid ? '' : cid);
      el.satchelDrawer.classList.add('hidden');
      syncUI();
    });
    el.satchelItems.appendChild(btn);
  }
}

function showCeremonyModal(c) {
  el.ceremonyTitle.textContent = t(c.title_ko, c.title_en);
  el.ceremonySub.textContent = t(c.subtitle_ko, c.subtitle_en);
  const feats = lang === 'en' ? c.features_en : c.features_ko;
  el.ceremonyList.innerHTML = feats.map((f) => `<li>✦ ${f}</li>`).join('');
  el.ceremonyModal.classList.remove('hidden');
}

function dismissCeremony() {
  el.ceremonyModal.classList.add('hidden');
  if (wasmGame) wasmGame.dismiss_ceremony();
  syncUI();
}

function openMenuModal(tab = 'map') {
  activeMenuTab = tab;
  document.querySelectorAll('.menu-tab').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tab);
  });
  renderMenuTab(tab);
  el.menuModal.classList.remove('hidden');
}

function renderMenuTab(tab) {
  const st = getState();
  el.menuTabBody.innerHTML = '';
  if (tab === 'map') {
    // STRICT NO-SPOILER MAP: ONLY shows rooms the player has already visited/unlocked!
    const visited = new Set(st.content_visited || []);
    const unlockedScenes = scenesMeta.filter((s) => visited.has(s.id));
    if (unlockedScenes.length === 0) {
      el.menuTabBody.innerHTML = `<p style="font-size:14px;color:rgba(240,232,214,0.7);">${t('탐험을 시작하면 발견한 장소가 지도에 기록됩니다.', 'Discovered places will appear here as you explore.')}</p>`;
      return;
    }
    for (const s of unlockedScenes) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'map-node-btn' + (s.id === st.scene_id ? ' current' : '');
      const solved = (st.solved_scenes || []).includes(s.index);
      btn.innerHTML = `<span><strong>${t(s.title_ko, s.title_en)}</strong><br><small style="opacity:0.7">${t(s.subtitle_ko, s.subtitle_en)}</small></span><span>${s.id === st.scene_id ? '현재 위치' : solved ? '✓ 해결됨 · 이동' : '이동 →'}</span>`;
      btn.addEventListener('click', () => {
        if (s.id !== st.scene_id) {
          wasmGame.jump_to_scene(s.index);
          syncUI();
        }
        el.menuModal.classList.add('hidden');
      });
      el.menuTabBody.appendChild(btn);
    }
  } else if (tab === 'codex') {
    if (st.inventory.length === 0) {
      el.menuTabBody.innerHTML = `<p style="font-size:14px;color:rgba(240,232,214,0.7);">${t('수사를 통해 깨달은 철학 개념이 이곳에 기록됩니다.', 'Philosophical principles you discover are recorded here.')}</p>`;
      return;
    }
    for (const cid of st.inventory) {
      const card = conceptCards.find((c) => c.id === cid);
      if (!card) continue;
      const div = document.createElement('div');
      div.className = 'codex-item';
      div.innerHTML = `<h4>${t(card.title_ko, card.title_en)} — ${t(card.philosopher_ko, card.philosopher_en)}</h4><p>${t(card.summary_ko, card.summary_en)}</p><p style="margin-top:4px;font-style:italic;color:#ffe28a;">“${t(card.quote_ko, card.quote_en)}”</p>`;
      el.menuTabBody.appendChild(div);
    }
  } else {
    el.menuTabBody.innerHTML = `
      <div class="setting-row">
        <span>${t('언어 / Language', 'Language')}</span>
        <button id="set-lang-btn" class="steam-btn" type="button">${lang === 'ko' ? '한국어 (기본)' : 'English'}</button>
      </div>
      <div class="setting-row">
        <span>${t('오디오 / 음성', 'Audio & Voice')}</span>
        <button id="set-mute-btn" class="steam-btn" type="button">${audio.muted ? t('음소거됨', 'Muted') : t('켜짐', 'On')}</button>
      </div>
      <div class="setting-row">
        <span>${t('들은 대사 스킵 기록', 'Heard-Line Skip Cache')}</span>
        <button id="set-heard-reset" class="steam-btn" type="button">${t('초기화', 'Reset')}</button>
      </div>
    `;
    document.getElementById('set-lang-btn').addEventListener('click', () => {
      lang = lang === 'ko' ? 'en' : 'ko';
      document.documentElement.lang = lang;
      applyLocaleLabels();
      renderMenuTab('settings');
      syncUI();
    });
    document.getElementById('set-mute-btn').addEventListener('click', () => {
      audio.setMuted(!audio.muted);
      el.btnSound.textContent = audio.muted ? 'MUTE' : 'SFX';
      renderMenuTab('settings');
    });
    document.getElementById('set-heard-reset').addEventListener('click', () => {
      audio.heardSet.clear();
      try { localStorage.removeItem('aporia_heard_lines_v2'); } catch (_) {}
      renderMenuTab('settings');
    });
  }
}

function showEndModal(st) {
  const won = st.status === 'won';
  el.endKicker.textContent = won ? 'CASE CLOSED · PHILOSOPHY RESTORED' : 'APORIA OVERLOAD';
  el.endTitle.textContent = won
    ? t('사건 해결 — 철학의 여정이 이어집니다', 'Case Closed — Philosophy Restored')
    : t('이성이 고갈되었습니다', 'Lucidity Depleted');
  el.endDesc.textContent = won
    ? t(`획득한 사유 개념 ${st.inventory.length}개 · 점수 ${st.score}점. 고대의 물에서 현대의 자유까지 모든 질문을 통과했습니다!`,
        `Collected ${st.inventory.length} concepts · Score ${st.score}.`)
    : t('철학적 오류에 빠졌습니다. 다시 도전해 올바른 원리로 돌파해 보세요!',
        'Caught in philosophical fallacies. Try again with fresh reason!');
  el.btnEndRoam.classList.toggle('hidden', !won);
  el.endModal.classList.remove('hidden');
}

// --- TITLE FLOW ---
function enterPlayableWorld() {
  ultimaTitle.stop();
  el.titleScreen.classList.add('hidden');
  el.cornerControls.classList.remove('hidden');
  inGame = true;
  lastRoomId = null;
  const st = getState();
  audio.startBgm(st.era);
  syncUI(st);
}

function startNewGame(scenario = 'full-evolution', difficulty = 1) {
  audio.ensureCtx();
  audio.playClick();
  el.endModal.classList.add('hidden');
  el.menuModal.classList.add('hidden');
  syncBothAfterReset(42, difficulty, scenario);
  enterPlayableWorld();
}

function continueSavedGame() {
  audio.ensureCtx();
  audio.playClick();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw && wasmGame.restore_json(raw)) {
      enterPlayableWorld();
      return;
    }
  } catch (_) {}
  startNewGame();
}

function playOpeningCastIntro() {
  audio.ensureCtx();
  audio.playClick();
  ultimaTitle.stop();
  el.titleScreen.classList.add('hidden');
  openImportantDialogue(INTRO_CAST_DIALOGUE, () => {
    startNewGame();
  }, { force3D: true });
}

// --- MAIN LOOP ---
function startMainLoop() {
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (inGame && wasmGame) {
      const st = getState();
      if (st.era !== '3d-webgl') {
        stage2d.update(dt);
        stage2d.render(st.scene_id, st.era, now / 1000, hoveredActionId, getLegal());
        position2DOverlays();
      }
      if (activeBubble) positionActiveBubble();
    }
    if (activePortraitDlg) {
      updateKaraokeSyncFrame();
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

function applyLocaleLabels() {
  document.documentElement.lang = lang;
  el.btnNewGame.textContent = t('> 새 수사 시작', '> NEW INVESTIGATION');
  el.btnContinue.textContent = t('< 이어하기', '< CONTINUE');
  el.btnCastIntro.textContent = t('* 주인공 소개', '* MEET THE CAST');
  el.btnTitleSettings.textContent = t('+ 설정', '+ SETTINGS');
  el.btnCeremonyOk.textContent = t('계속 탐험하기 →', 'Continue Exploring →');
  el.btnResume.textContent = t('수사 계속', 'Resume');
  el.btnRestartGame.textContent = t('처음부터', 'Restart');
}

// --- BOOTSTRAP ---
async function boot() {
  await Promise.all([initWasm(), audio.loadVoices()]);

  const params = new URLSearchParams(window.location.search);
  const reqLang = (params.get('lang') || '').toLowerCase();
  if (reqLang === 'en' || reqLang === 'ko') lang = reqLang;
  applyLocaleLabels();
  const initialScenario = params.get('scenario') || 'full-evolution';
  const initialDiff = Math.max(0, Math.min(2, Number(params.get('difficulty') ?? 1) | 0));
  const initialSeed = Number(params.get('seed') ?? 42) || 42;

  wasmGame = new WasmGame(initialSeed, initialDiff, initialScenario);
  scenesMeta = JSON.parse(wasmGame.scenes_meta_json());
  conceptCards = JSON.parse(wasmGame.concept_cards_json());

  // Wire Game-Anything deterministic kernel in lockstep with Rust WASM!
  gaKernel = window.GAKernel(window.GAME_RULES);
  gaKernel.api.reset(initialSeed);
  if (initialDiff !== 1 || initialScenario !== 'full-evolution') {
    window.GAME_RULES.env.setup(gaKernel.S, { seed: initialSeed, difficulty: initialDiff, scenario: initialScenario });
  }

  // Wrap __GA__ so Game-Anything harness commands keep Rust WASM + visuals 100% synchronized!
  let uiSyncRaf = 0;
  const scheduleGaSyncUI = () => {
    if (uiSyncRaf) return;
    uiSyncRaf = requestAnimationFrame(() => {
      uiSyncRaf = 0;
      if (inGame) syncUI();
    });
  };
  const baseApi = gaKernel.api;
  window.__GA__ = {
    version: 1,
    withoutNotifications: baseApi.withoutNotifications,
    reset(opts) {
      const res = baseApi.reset(opts);
      const s = gaKernel.S;
      wasmGame.reset(s.seed, s.difficulty, s.scenario);
      if (inGame) scheduleGaSyncUI();
      return res;
    },
    state() {
      return baseApi.state();
    },
    status() {
      return baseApi.status();
    },
    legalActions() {
      return baseApi.legalActions();
    },
    step(act) {
      const aid = typeof act === 'string' ? act : act && act.id;
      const ok = baseApi.step(act);
      if (ok) {
        if (activePortraitDlg) closeImportantDialogue();
        el.ceremonyModal.classList.add('hidden');
        wasmGame.step(aid);
        if (!inGame) enterPlayableWorld();
        wasmGame.dismiss_dialogue();
        wasmGame.dismiss_ceremony();
        scheduleGaSyncUI();
      }
      return ok;
    },
    progress() {
      return baseApi.progress();
    },
    snapshot() {
      return {
        kernel: baseApi.snapshot(),
        wasm: JSON.parse(wasmGame.snapshot_json()),
      };
    },
    restore(snap) {
      if (snap && snap.kernel) {
        baseApi.restore(snap.kernel);
        if (snap.wasm) wasmGame.restore_json(JSON.stringify(snap.wasm));
      } else {
        baseApi.restore(snap);
        const s = gaKernel.S;
        wasmGame.reset(s.seed, s.difficulty, s.scenario);
      }
      if (inGame) scheduleGaSyncUI();
      return true;
    },
    actionTags(act) {
      const aid = typeof act === 'string' ? act : act && act.id;
      return JSON.parse(wasmGame.action_tags_json(aid || ''));
    },
    phase() {
      return wasmGame.phase();
    },
  };

  window.__GA_LIFE__ = () => {
    const actors = JSON.parse(wasmGame.cast_life_json());
    const w = window.innerWidth;
    const h = window.innerHeight;
    return {
      cast: actors.map((a) => ({
        id: a.id,
        role: a.role,
        x: Math.round(a.x * w),
        y: Math.round(a.y * h),
        height: a.height_px,
        pose: a.pose,
        poseRev: a.pose_rev,
        action: a.last_action,
      })),
      depth: 'spatial',
    };
  };

  stage2d = new PixelcoreStage2D(el.stage2d);
  window.__APORIA_CAPTURE_NATIVE__ = () => stage2d.captureNativeDataUrl();
  window.__APORIA_TITLE_CAPTURE__ = () => el.ultimaCanvas.toDataURL('image/png');
  world3d = new World3D(
    el.stage3d,
    (actionId) => executeAction(actionId),
    (info) => {
      hoveredLabel = info ? info.labelKo : '';
      updateCursorTagLabel();
    }
  );

  setupStageInteractions();

  // Wire UI buttons
  el.btnNewGame.addEventListener('click', () => startNewGame('full-evolution', initialDiff));
  el.btnContinue.addEventListener('click', continueSavedGame);
  el.btnCastIntro.addEventListener('click', playOpeningCastIntro);
  el.btnTitleSettings.addEventListener('click', () => openMenuModal('settings'));
  el.btnCeremonyOk.addEventListener('click', dismissCeremony);
  el.btnSound.addEventListener('click', () => {
    audio.setMuted(!audio.muted);
    el.btnSound.textContent = audio.muted ? 'MUTE' : 'SFX';
  });
  el.btnMenu.addEventListener('click', () => openMenuModal('map'));
  el.btnMenuClose.addEventListener('click', () => el.menuModal.classList.add('hidden'));
  el.btnResume.addEventListener('click', () => el.menuModal.classList.add('hidden'));
  el.btnRestartGame.addEventListener('click', () => startNewGame('full-evolution', initialDiff));
  el.btnEndRestart.addEventListener('click', () => startNewGame('full-evolution', initialDiff));
  el.btnEndRoam.addEventListener('click', () => el.endModal.classList.add('hidden'));
  el.btnSatchel.addEventListener('click', () => el.satchelDrawer.classList.toggle('hidden'));
  el.btnSatchelClose.addEventListener('click', () => el.satchelDrawer.classList.add('hidden'));
  document.querySelectorAll('.menu-tab').forEach((btn) => {
    btn.addEventListener('click', () => openMenuModal(btn.dataset.tab));
  });

  if (hasSavedGame()) {
    el.btnContinue.classList.remove('hidden');
  }

  // Direct URL scenario boot (e.g. ?scenario=modern-demo for direct 3D link or tests)
  if (params.get('scenario') === 'modern-demo') {
    enterPlayableWorld();
  } else {
    ultimaTitle.start();
    audio.startBgm('title');
  }

  startMainLoop();
  window.__GA_READY__ = true;
  if (performance.mark) {
    performance.mark('ga:first-playable-frame');
  }
}

boot().catch((err) => console.error('Boot failed:', err));
