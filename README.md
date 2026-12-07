# 아포리아 탐정단: 철학의 진화 (`learn-philospher`)

> **2비트 `320×200` 울티마 감성 오프닝·흑백 탐정 사무소 프롤로그에서 로고스 환약을 삼키고, 고대 철학부터 실시간 3D 모던 철학까지 비선형으로 진화하며 탐험하는 한국어 포인트 앤 클릭 어드벤처**
> Built with **Rust → WebAssembly (WASM)**, **Blender 5.2**, **Three.js / WebGL2**, **`soma-voice` 한국어 음성 동기화**, and the **[HKUDS/Game-Anything](https://github.com/HKUDS/Game-Anything)** verification harness.
> Play live at **[https://2lab.ai/learn](https://2lab.ai/learn)**

## 게임 특징 (v2.0)

- **항상 풀스크린(`100vw × 100dvh`) · 노스포일러 UI**:
  - 외부 패널·상단 진화 바·미래 챕터 스포일러를 전면 제거하고 게임 화면 100%로 몰입.
  - **울티마 II/III 감성 오프닝 타이틀**(`320×200` 2비트 모노크롬 성채 프레임·흔들리는 횃불·보행 행렬·칩튠 팡파르) + **주인공 소개(3D 블렌더 모델 & 한국어 음성)**.
- **2비트 `320×200` 흑백 프롤로그 → 로고스 환약 → 비선형 진화 여정 (6단계)**:
  - 견유의 탐정 사무소(`2bit-mono`, Rust WASM 4×4 Bayer 디더링)에서 걸어가 **로고스 환약**을 삼키면 밀레토스 항구(`8bit-bw`)로 깨어나며 본격적인 철학 탐험이 시작된다.
  - 고대 해안·아테네·근대 서재 방들을 **자유로운 순서로 오가는 비선형 월드 그래프** 구성, 새 시대를 해금하면 이전에 방문한 방도 전역으로 진화한다.
- **샘 & 맥스 감성 클릭-투-워크 & 말풍선**:
  - 바닥 어디든 클릭해 견유(4프레임 블렌더 보행 스프라이트)와 따라오는 토끼 파트너 아포를 자연스럽게 이동, 우클릭으로 동사 커서 순환.
  - 일상 조사·티키타카는 캐릭터 머리 위 **인월드 말풍선**으로 표시.
- **상단 70% 블렌더 3D 초상화 + 하단 30% `soma-voice` 노래방 자막 대화**:
  - 주요 철학자와의 문답은 화면 상단 70%에 블렌더로 제작한 13종 3D `.glb` 캐릭터가 실시간 3점 조명·눈 깜빡임·음성 RMS 연동 립싱크로 등장.
  - 하단 30% 대화창은 **41개 한국어 `soma-voice` 음성 클립**과 60fps 노래방 하이라이트로 동기화되며, **한 번 들은 대사는 `localStorage`에 기록되어 즉시 스킵 가능**.
- **블렌더 5.2 수제작 3D 에셋**:
  - 13종 관절형 `.glb` 캐릭터, 8종 파노라마 건축 디오라마, 실시간 보행 가능한 파리 실존주의 카페(`modern-cafe.glb`).

## 구조

- `crates/philosopher-core` — 순수 Rust 비선형 게임 엔진, `K0`–`K10` 철학 규칙 엔진
- `crates/philosopher-wasm` — `wasm-bindgen` WebAssembly 브리지 + 네이티브 Rust Bayer 디더링/시대 필터 (`game/pkg/philosopher_wasm_bg.wasm`)
- `blender/` — Blender 5.2 절차적 스크립트 (`build_characters.py`, `build_sprites.py`, `build_environments.py`)
- `game/` — 브라우저 실행 번들 (`index.html`, `style.css`, `main.js`, `title-ultima.js`, `portrait3d.js`, `stage2d.js`, `world3d.js`, `audio.js`, `ga-kernel.js`, `rules.js`, `vendor/`, `pkg/`, `assets/`)
- `scripts/` — WASM 빌드(`build-wasm.sh`), 음성 생성(`gen-voices.py`), 패리티·브라우저 QA(`test-parity.mjs`, `qa-browser.mjs`), 포스터 합성(`make-poster.mjs`), 스테이징(`stage-2lab.sh`)
- `ga.json`, `requirements.json`, `design/`, `agents/informed.mjs` — Game-Anything 규격 및 검증 계약

## 빌드 및 검증

```bash
# 1. Rust 단위·통합 테스트
cargo test

# 2. Rust → WebAssembly 빌드
./scripts/build-wasm.sh

# 3. 헤드리스 정책·패리티 검증
node scripts/test-parity.mjs

# 4. 실브라우저(Playwright Chromium) 풀스크린 · 3D 초상화 · 립싱크 · 6단계 진화 E2E 검증
node scripts/qa-browser.mjs
```

## License

MIT
