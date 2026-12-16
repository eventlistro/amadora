#!/usr/bin/env bash
# Transformă cele 10 clipuri din 04-video-nou/ într-o singură secvență de cadre WebP pentru scroll-scrub.
#
#   bash tools/extract-frames.sh      (sau: npm run frames)
#
# Filmul: cum se face o oglindă (clipurile 1–6), apoi produsele (7–10). Între clipuri, crossfade de 0,25 s.
# 15 fps (nu 24): ~80 s de film ar însemna altfel ~1900 de cadre; la scroll diferența nu se vede.
# Versiunea veche, cu 4 clipuri din 03-video/, e în tools/extract-frames-v1.sh.
#
# Ieșire:
#   public/frames/desktop/0001.webp …   1280 px lățime, q 70 (canvas-ul nu e desenat la rezoluție retina, vezi main.ts)
#   public/frames/mobile/0001.webp  …   540×960 (9:16, decupaj centrat), q 66
#   public/frames/manifest.json         număr de cadre + cadrul de început al fiecărui capitol (= clip)
#   public/img/f-NN-{1600,800}.webp     un cadru static pe capitol (reduced motion, secțiunea „Cum se face”)
#   public/og.jpg                       Open Graph = oglinda pe perete (clipul 7)
#
# Necesită: ffmpeg, cwebp (brew install ffmpeg webp)
set -euo pipefail
cd "$(dirname "$0")/.."

SRC=04-video-nou
CLIPS=(01-pregatire 02-decupare 03-slefuire 04-vopsire 05-lipire 06-oglinda 07-variante 08-oglinda-170 09-masute 10-sah)
# secunda din fiecare clip folosită pentru cadrul static
STILL_AT=(5.0 6.5 5.0 7.0 7.5 4.0 1.5 7.5 4.0 4.0)
FPS=15
FADE=0.25
OUT=public/frames
JOBS=$(sysctl -n hw.ncpu 2>/dev/null || nproc 2>/dev/null || echo 4)

command -v ffmpeg >/dev/null || { echo "Lipsește ffmpeg"; exit 1; }
command -v cwebp  >/dev/null || { echo "Lipsește cwebp (brew install webp)"; exit 1; }
for c in "${CLIPS[@]}"; do [[ -f "$SRC/$c.mp4" ]] || { echo "Lipsește $SRC/$c.mp4"; exit 1; }; done

dur() { ffprobe -v error -show_entries format=duration -of csv=p=0 "$1"; }

# lanț xfade: [0][1]xfade→[v1]; [v1][2]xfade→[v2]; …  (toate clipurile aduse întâi la același fps/format)
inputs=(); pre=""; filter=""; prev="s0"; t=0; junctions=()
for i in "${!CLIPS[@]}"; do
  inputs+=(-i "$SRC/${CLIPS[$i]}.mp4")
  pre+="[$i:v]fps=25,scale=1920:1080,setsar=1,format=yuv420p[s$i];"
  d=$(dur "$SRC/${CLIPS[$i]}.mp4")
  if [[ $i -eq 0 ]]; then t=$d; continue; fi
  off=$(echo "$t - $FADE" | bc -l)
  filter+="[$prev][s$i]xfade=transition=fade:duration=$FADE:offset=$off[v$i];"
  junctions+=("$(echo "($off + $FADE/2) * $FPS" | bc -l | xargs printf '%.0f')")
  prev="v$i"; t=$(echo "$off + $d" | bc -l)
done

to_webp() { # <dir> <quality>
  find "$1" -name '*.png' -print0 | xargs -0 -P "$JOBS" -I{} sh -c 'cwebp -quiet -q '"$2"' -m 5 -sharp_yuv "$1" -o "${1%.png}.webp" && rm "$1"' _ {}
}

rm -rf "$OUT"; mkdir -p "$OUT/desktop" "$OUT/mobile"
ffmpeg -v error -y "${inputs[@]}" -filter_complex "${pre}${filter}[$prev]fps=$FPS,split=2[d][m];[d]scale=1280:-2:flags=lanczos[dd];[m]crop=ih*9/16:ih:(iw-ih*9/16)/2:0,scale=540:960:flags=lanczos[mm]" \
  -map "[dd]" "$OUT/desktop/%04d.png" -map "[mm]" "$OUT/mobile/%04d.png"
to_webp "$OUT/desktop" 70
to_webp "$OUT/mobile" 66
n=$(ls "$OUT/desktop" | wc -l | tr -d ' ')
printf '{\n  "count": %s,\n  "fps": %s,\n  "chapters": [0, %s]\n}\n' "$n" "$FPS" "$(IFS=,; echo "${junctions[*]}" | sed 's/,/, /g')" > "$OUT/manifest.json"
echo "✓ $n cadre — desktop $(du -sh "$OUT/desktop" | cut -f1), mobil $(du -sh "$OUT/mobile" | cut -f1)"
cat "$OUT/manifest.json"

mkdir -p public/img
for i in "${!CLIPS[@]}"; do
  nn=$(printf '%02d' $((i + 1)))
  tmp=$(mktemp -t amadora).png
  ffmpeg -v error -y -ss "${STILL_AT[$i]}" -i "$SRC/${CLIPS[$i]}.mp4" -frames:v 1 "$tmp"
  cwebp -quiet -q 80 -resize 1600 0 "$tmp" -o "public/img/f-$nn-1600.webp"
  cwebp -quiet -q 76 -resize 800 0  "$tmp" -o "public/img/f-$nn-800.webp"
  rm -f "$tmp"
done
ffmpeg -v error -y -ss 1.5 -i "$SRC/07-variante.mp4" -frames:v 1 \
  -vf "scale=1200:630:force_original_aspect_ratio=increase,crop=1200:630" -q:v 3 public/og.jpg
echo "✓ imagini statice + og.jpg"
