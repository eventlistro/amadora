#!/usr/bin/env bash
# Extrage secvențele de cadre WebP din clipurile 03-video/*.mp4 pentru scroll-scrub.
#
#   bash tools/extract-frames.sh            # toate clipurile + imagini statice + og.jpg
#   bash tools/extract-frames.sh 03-rasina-rege   # doar un clip
#
# Ieșire:
#   public/frames/<clip>/desktop/0001.webp …  lățime 1276 px (= lățimea nativă a sursei;
#                                             1600 ar însemna upscale: mai mulți KB, zero detaliu), 24 fps
#   public/frames/<clip>/mobile/0001.webp  …  800×600 (4:3), decupaj central, 15 fps
#                                             (pe telefon cadrul e desenat în partea de sus, cu fade;
#                                             un decupaj 9:16 ar tăia oglinda și tabla de șah)
#   public/frames/manifest.json               numărul de cadre per clip și dimensiune
#   public/img/k*-{1600,800}.webp             cadrele-cheie (postere, fallback, produse)
#   public/og.jpg                             imagine Open Graph (living-ul final)
#
# Necesită: ffmpeg, cwebp (brew install ffmpeg webp)
set -euo pipefail
cd "$(dirname "$0")/.."

SRC=03-video
OUT=public/frames
CLIPS=(01-lemn-oglinda 02-in-oglinda 03-rasina-rege 04-tabla-sah 05-living-final)
DESKTOP_W=1276   # nu mări peste lățimea sursei
DESKTOP_FPS=24
MOBILE_FPS=15
Q_DESKTOP=74
Q_MOBILE=70
JOBS=$(sysctl -n hw.ncpu 2>/dev/null || nproc 2>/dev/null || echo 4)

command -v ffmpeg >/dev/null || { echo "Lipsește ffmpeg"; exit 1; }
command -v cwebp  >/dev/null || { echo "Lipsește cwebp (brew install webp)"; exit 1; }

if [[ $# -gt 0 ]]; then CLIPS=("$@"); fi

to_webp() { # <dir> <quality>
  local dir=$1 q=$2
  find "$dir" -name '*.png' -print0 | xargs -0 -P "$JOBS" -I{} sh -c 'cwebp -quiet -q '"$q"' -m 5 -sharp_yuv "$1" -o "${1%.png}.webp" && rm "$1"' _ {}
}

for clip in "${CLIPS[@]}"; do
  in="$SRC/$clip.mp4"
  [[ -f "$in" ]] || { echo "Lipsește $in"; exit 1; }
  for size in desktop mobile; do
    dir="$OUT/$clip/$size"
    rm -rf "$dir"; mkdir -p "$dir"
    if [[ $size == desktop ]]; then
      vf="fps=$DESKTOP_FPS,scale=$DESKTOP_W:-2:flags=lanczos"; q=$Q_DESKTOP
    else
      # 4:3 centrat din sursa 16:9 (înălțimea completă)
      vf="fps=$MOBILE_FPS,crop=ih*4/3:ih:(iw-ih*4/3)/2:0,scale=800:600:flags=lanczos"; q=$Q_MOBILE
    fi
    ffmpeg -v error -y -i "$in" -vf "$vf" "$dir/%04d.png"
    to_webp "$dir" "$q"
    echo "✓ $clip/$size: $(ls "$dir" | wc -l | tr -d ' ') cadre, $(du -sh "$dir" | cut -f1)"
  done
done

# manifest pentru toate clipurile existente
{
  echo '{'
  first=1
  for clip in 01-lemn-oglinda 02-in-oglinda 03-rasina-rege 04-tabla-sah 05-living-final; do
    [[ -d "$OUT/$clip" ]] || continue
    d=$(ls "$OUT/$clip/desktop" | wc -l | tr -d ' '); m=$(ls "$OUT/$clip/mobile" | wc -l | tr -d ' ')
    [[ $first == 1 ]] || echo ','
    printf '  "%s": { "desktop": %s, "mobile": %s }' "$clip" "$d" "$m"; first=0
  done
  echo; echo '}'
} > "$OUT/manifest.json"
echo "✓ manifest.json"

# cadre-cheie → WebP (desktop + mobil)
if [[ $# -eq 0 ]]; then
  mkdir -p public/img
  for png in 02-cadre-cheie/*.png; do
    name=$(basename "$png" .png)
    cwebp -quiet -q 78 -resize 1600 0 "$png" -o "public/img/$name-1600.webp"
    cwebp -quiet -q 74 -resize 800 0  "$png" -o "public/img/$name-800.webp"
  done
  ffmpeg -v error -y -i 02-cadre-cheie/k6-living.png -vf "scale=1200:630:force_original_aspect_ratio=increase,crop=1200:630" -q:v 3 public/og.jpg
  echo "✓ imagini statice + og.jpg"
fi
