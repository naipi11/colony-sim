#!/bin/bash
# Render Emberfall Colony screenshots from the real game code (headless shell).
# Usage: render-shots.sh <outdir>  — writes 1-cover.jpg .. 4-harvest.jpg
# Deterministic: same code renders byte-identical JPGs across runs.
set -euo pipefail
OUT="${1:?outdir required}"
CHROME="$HOME/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
mkdir -p "$OUT"
for shot in cover build winter harvest; do
  case "$shot" in
    cover) n=1;; build) n=2;; winter) n=3;; harvest) n=4;;
  esac
  "$CHROME" --headless --disable-gpu --no-sandbox --hide-scrollbars \
    --window-size=1280,800 \
    --screenshot="$OUT/$n-$shot.png" \
    --virtual-time-budget=3000 \
    "http://localhost:8123/index.html?shot=$shot" >/dev/null 2>&1
  # PNG -> JPEG quality 85 (keeps each shot well under the 256 KiB cap)
  python3 -c "
from PIL import Image
im = Image.open('$OUT/$n-$shot.png').convert('RGB')
im.save('$OUT/$n-$shot.jpg', 'JPEG', quality=85)
" && rm "$OUT/$n-$shot.png"
  echo "$n-$shot.jpg $(stat -c%s "$OUT/$n-$shot.jpg") bytes sha256 $(sha256sum "$OUT/$n-$shot.jpg" | cut -d' ' -f1)"
done
