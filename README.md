# 아포리아 탐정단: 철학의 진화 (`learn-philospher`)

> **8비트 흑백 밀레토스 항구에서 실시간 3D 모던 철학 데모까지 진화하는 한국어 포인트 앤 클릭 철학 어드벤처**
> Built with **Rust → WebAssembly (WASM)**, **WebGL2**, and the **[HKUDS/Game-Anything](https://github.com/HKUDS/Game-Anything)** verification harness.
> Play live at **[https://2lab.ai/learn](https://2lab.ai/learn)**

## 게임 특징

- **Evoland 스타일 그래픽·사운드·조작 진화 (5단계)**:
  1. **Era 0 — 8비트 흑백 (`8bit-bw`)**: 4색 DMG 모노크롬 픽셀 프레임버퍼 (밀레토스 항구 · 탈레스)
  2. **Era 1 — 8비트 컬러 (`8bit-color`)**: 16색 픽셀 아트 + 사유 주머니(개념 인벤토리) + 칩튠 (헤라클레이토스 vs 파르메니데스)
  3. **Era 2 — 16비트 포인트 앤 클릭 (`16bit-scumm`)**: 256색 VGA + 4종 탐정 커서(걷기·보기·말하기·적용) + 동적 횃불 광원 (소크라테스 · 플라톤의 동굴 · 아리스토텔레스의 리케이온)
  4. **Era 3 — SVGA 근대회화 (`svga-painterly`)**: 고해상도 원근 회화 + 방법적 회의 / 칸트 인식 색안경 렌즈 (오컴 · 데카르트 · 칸트)
  5. **Era 4 — 실시간 3D WebGL2 (`3d-webgl`)**: Rust WASM 3D 행렬·레이캐스팅 기반 360° 회전 3D 공간 (파트 3 모던 철학 맛보기 데모: 니체 · 비트겐슈타인 · 사르트르)
- **샘 & 맥스 감성의 한국어 포인트 앤 클릭 탐정 콤비**:
  - 냉소적인 바바리코트 사냥개 탐정 **견유** & 과격하고 엉뚱한 흰 토끼 파트너 **아포**의 한국어 티키타카(영어 `EN` 전환 지원).
  - 퀴즈 암기가 아니라 단서 조사·문답·개념 적용으로 **10개 핵심 철학 원리(`K1`–`K10`)**를 직접 체득.

## 구조

- `crates/philosopher-core` — 순수 Rust 게임 엔진, `K1`–`K10` 철학 규칙 엔진, 절차적 2D 픽셀/회화 RGBA 렌더러, 3D 메시·카메라·레이캐스팅 엔진
- `crates/philosopher-wasm` — `wasm-bindgen` WebAssembly 브리지 (`game/pkg/philosopher_wasm_bg.wasm`)
- `game/` — 브라우저 실행 번들 (`index.html`, `main.js`, `webgl3d.js`, `audio.js`, `ga-kernel.js`, `rules.js`, `i18n/ko.json`, `i18n/en.json`)
- `ga.json`, `requirements.json`, `design/knowledge.json`, `design/levels.json`, `agents/informed.mjs`, `env-card.md` — Game-Anything 규격 패키지 및 에이전트 환경 계약

## 빌드 및 검증

```bash
# 1. Rust 단위·통합 테스트
cargo test

# 2. Rust → WebAssembly 빌드
./scripts/build-wasm.sh

# 3. 헤드리스 정책·패리티 검증
node scripts/test-parity.mjs

# 4. 실브라우저(Playwright Chromium) 5단계 진화 + WebGL2 E2E 검증
node scripts/qa-browser.mjs
```

## License

MIT
