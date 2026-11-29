#!/usr/bin/env bash
# Render the podcast's cover art (cover.html) to public/podcast/cover-v1.jpg, 3000×3000, and its sticker alone,
# trimmed and on nothing, to public/podcast/logo-v1.webp for the site's podcast box.
# Needs Google Chrome, and the functions' packages installed (npm --prefix functions install) for ffmpeg.
# A changed design should be saved under a new name (cover-v2.jpg, and SHOW.image in functions/src/podcast.ts),
# so podcast apps fetch it again.
set -euo pipefail
cd "$(dirname "$0")"
OUT=../public/podcast/cover-v1.jpg
FFMPEG=../functions/node_modules/ffmpeg-static/ffmpeg
PNG=$(mktemp --suffix=.png)
trap 'rm -f "$PNG"' EXIT
google-chrome --headless --disable-gpu --hide-scrollbars --allow-file-access-from-files \
  --force-device-scale-factor=1 --window-size=3000,3000 --virtual-time-budget=5000 \
  --screenshot="$PNG" "file://$PWD/cover.html" 2>/dev/null
mkdir -p "$(dirname "$OUT")"
"$FFMPEG" -loglevel error -y -i "$PNG" -pix_fmt yuvj444p -q:v "${QUALITY:-3}" "$OUT"
echo "$OUT: $(du -k "$OUT" | cut -f1) KB"

# The sticker alone: rendered on nothing, trimmed to what's drawn (found from its transparency), 720px wide.
LOGO=../public/podcast/logo-v1.webp
google-chrome --headless --disable-gpu --hide-scrollbars --allow-file-access-from-files \
  --force-device-scale-factor=1 --window-size=3000,3000 --virtual-time-budget=5000 \
  --default-background-color=00000000 --screenshot="$PNG" "file://$PWD/cover.html#logo" 2>/dev/null
CROP=$("$FFMPEG" -i "$PNG" -vf "alphaextract,format=yuv420p,cropdetect=limit=30:round=2:reset=0:skip=0" -f null - 2>&1 | grep -o 'crop=[0-9:]*' | tail -1)
# A little room past the faint edge of the shadow, which the detection leaves out.
IFS=: read -r W H X Y <<<"${CROP#crop=}"
P=90
CROP="crop=$((W + 2 * P)):$((H + 2 * P)):$((X - P)):$((Y - P))"
"$FFMPEG" -loglevel error -y -i "$PNG" -vf "$CROP,scale=720:-2" -c:v libwebp -quality 90 "$LOGO"
echo "$LOGO: $(du -k "$LOGO" | cut -f1) KB ($CROP)"
