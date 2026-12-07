#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/game/pkg"
RUST_BIN="$(dirname "$(rustup which --toolchain stable rustc)")"

mkdir -p "$OUT"

cd "$ROOT"
RUSTFLAGS="--remap-path-prefix=$HOME=/home --remap-path-prefix=$ROOT=/src" \
PATH="$RUST_BIN:$PATH" rustup run stable cargo build \
  -p philosopher-wasm \
  --release \
  --target wasm32-unknown-unknown

"$HOME/.cargo/bin/wasm-bindgen" \
  --target web \
  --no-typescript \
  --out-dir "$OUT" \
  "$ROOT/target/wasm32-unknown-unknown/release/philosopher_wasm.wasm"

echo "Built WASM bundle:"
ls -lh "$OUT/philosopher_wasm_bg.wasm" "$OUT/philosopher_wasm.js"
