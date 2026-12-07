#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SITE="${1:-$HOME/2lab.ai/2lab.ai}"
DEST="$SITE/public/learn/philosophy"

mkdir -p "$DEST"
rm -rf "$DEST/pkg" "$DEST/i18n" "$DEST/assets"

cp "$ROOT/game/index.html" "$DEST/index.html"
cp "$ROOT/game/style.css" "$DEST/style.css"
cp "$ROOT/game/main.js" "$DEST/main.js"
cp "$ROOT/game/webgl3d.js" "$DEST/webgl3d.js"
cp "$ROOT/game/audio.js" "$DEST/audio.js"
cp "$ROOT/game/ga-kernel.js" "$DEST/ga-kernel.js"
cp "$ROOT/game/rules.js" "$DEST/rules.js"
cp -R "$ROOT/game/pkg" "$DEST/pkg"
cp -R "$ROOT/game/i18n" "$DEST/i18n"
cp -R "$ROOT/game/assets" "$DEST/assets"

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

echo "Staged learn-philospher bundle into $DEST:"
ls -lh "$DEST" "$DEST/pkg"
