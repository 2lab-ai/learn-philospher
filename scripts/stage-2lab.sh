#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SITE="${1:-$HOME/2lab.ai/2lab.ai}"
DEST="$SITE/public/learn/philosophy"

mkdir -p "$DEST"
rm -rf "$DEST/pkg" "$DEST/i18n" "$DEST/assets" "$DEST/vendor" "$DEST/pixelcore"
rm -f "$DEST/webgl3d.js" "$DEST/stage2d.js"

for f in \
  index.html \
  style.css \
  main.js \
  audio.js \
  title-ultima.js \
  portrait3d.js \
  pixelcore-figures.js \
  pixelcore-rooms.js \
  pixelcore-stage.js \
  world3d.js \
  ga-kernel.js \
  rules.js
do
  cp "$ROOT/game/$f" "$DEST/$f"
done

cp -R "$ROOT/game/pixelcore" "$DEST/pixelcore"
cp -R "$ROOT/game/pkg" "$DEST/pkg"
cp -R "$ROOT/game/i18n" "$DEST/i18n"
cp -R "$ROOT/game/assets" "$DEST/assets"
cp -R "$ROOT/game/vendor" "$DEST/vendor"
find "$DEST" -name '.DS_Store' -delete

# Inject <base href="/learn/philosophy/"> into staged index.html so bare /learn/philosophy resolves relative files
python3 - "$DEST/index.html" <<'PY'
import sys
p = sys.argv[1]
s = open(p, 'r', encoding='utf-8').read()
if '<base ' not in s:
    s = s.replace('<head>\n', '<head>\n  <base href="/learn/philosophy/" />\n', 1)
    open(p, 'w', encoding='utf-8').write(s)
PY

if [ -f "$ROOT/game/poster.jpg" ]; then
  cp "$ROOT/game/poster.jpg" "$DEST/poster.jpg"
fi

echo "Staged learn-philospher v3.0 (xikhar/pixelcore + Sam & Max 3D) bundle into $DEST:"
du -sh "$DEST" "$DEST/pixelcore" "$DEST/pkg" "$DEST/vendor" "$DEST/assets"/*
