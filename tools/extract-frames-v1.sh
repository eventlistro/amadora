#!/usr/bin/env bash
# Transformă cele 4 clipuri din 03-video/ într-o singură secvență de cadre WebP pentru scroll-scrub.
#
#   bash tools/extract-frames.sh      (sau: npm run frames)
#
# Clipurile sunt înlănțuite (fiecare pornește din ultimul cadru al celui dinainte). Primul cadru al
# clipului următor e cel mai apropiat de ultimul cadru al celui anterior (am măsurat: SSIM 0,86–0,93,
# față de 0,76–0,81 după 3 cadre), așa că nu sărim cadre; la fiecare joncțiune facem un crossfade
# de 0,25 s (6 cadre la 24 fps) ca tranziția să nu se vadă.
#
# Ieșire:
#   public/frames/desktop/0001.webp …   1920×1080, 24 fps, q 78
#   public/frames/mobile/0001.webp  …   540×960 (9:16, decupaj centrat pe oglindă), 24 fps, q 74
#   public/frames/manifest.json         număr de cadre + cadrul de început al fiecărui capitol
#   public/img/o-*-{1600,800}.webp      cadre statice (reduced motion, colecție, „Cum se face”)
#   public/og.jpg                       Open Graph = reflexia din clipul 3
#
# Necesită: ffmpeg, cwebp (brew install ffmpeg webp)
set -euo pipefail
cd "$(dirname "$0")/.."

SRC=03-video
CLIPS=(1-lumina 2-adancime 3-reflexie 4-acasa)
FPS=24
FADE=0.25
OUT=public/frames
JOBS=$(sysctl -n hw.ncpu 2>/dev/null || nproc 2>/dev/null || echo 4)

command -v ffmpeg >/dev/null || { echo "Lipsește ffmpeg"; exit 1; }
command -v cwebp  >/dev/null || { echo "Lipsește cwebp (brew install webp)"; exit 1; }
for c in "${CLIPS[@]}"; do [[ -f "$SRC/$c.mp4" ]] || { echo "Lipsește $SRC/$c.mp4"; exit 1; }; done

dur() { ffprobe -v error -show_entries format=duration -of csv=p=0 "$1"; }

# lanț xfade: [0][1]xfade→[v1]; [v1][2]xfade→[v2]; …
inputs=(); filter=""; prev="0:v"; t=0; junctions=()
for i in "${!CLIPS[@]}"; do
  inputs+=(-i "$SRC/${CLIPS[$i]}.mp4")
  d=$(dur "$SRC/${CLIPS[$i]}.mp4")
  if [[ $i -eq 0 ]]; then t=$d; continue; fi
  off=$(echo "$t - $FADE" | bc -l)
  filter+="[$prev][$i:v]xfade=transition=fade:duration=$FADE:offset=$off[v$i];"
  junctions+=("$(echo "($off + $FADE/2) * $FPS" | bc -l | xargs printf '%.0f')")
  prev="v$i"; t=$(echo "$off + $d" | bc -l)
done

to_webp() { # <dir> <quality>
  find "$1" -name '*.png' -print0 | xargs -0 -P "$JOBS" -I{} sh -c 'cwebp -quiet -q '"$2"' -m 5 -sharp_yuv "$1" -o "${1%.png}.webp" && rm "$1"' _ {}
}

rm -rf "$OUT"; mkdir -p "$OUT/desktop" "$OUT/mobile"
ffmpeg -v error -y "${inputs[@]}" -filter_complex "${filter}[$prev]fps=$FPS,split=2[d][m];[d]scale=1920:-2:flags=lanczos[dd];[m]crop=ih*9/16:ih:(iw-ih*9/16)/2:0,scale=540:960:flags=lanczos[mm]" \
  -map "[dd]" "$OUT/desktop/%04d.png" -map "[mm]" "$OUT/mobile/%04d.png"
to_webp "$OUT/desktop" 78
to_webp "$OUT/mobile" 74
n=$(ls "$OUT/desktop" | wc -l | tr -d ' ')
printf '{\n  "count": %s,\n  "fps": %s,\n  "chapters": [0, %s]\n}\n' "$n" "$FPS" "$(IFS=,; echo "${junctions[*]}" | sed 's/,/, /g')" > "$OUT/manifest.json"
echo "✓ $n cadre — desktop $(du -sh "$OUT/desktop" | cut -f1), mobil $(du -sh "$OUT/mobile" | cut -f1)"
cat "$OUT/manifest.json"

# cadre statice: <nume> <clip> <secunda>
mkdir -p public/img
still() {
  local tmp; tmp=$(mktemp -t amadora).png
  ffmpeg -v error -y -ss "$3" -i "$SRC/$2.mp4" -frames:v 1 "$tmp"
  cwebp -quiet -q 80 -resize 1600 0 "$tmp" -o "public/img/o-$1-1600.webp"
  cwebp -quiet -q 76 -resize 800 0  "$tmp" -o "public/img/o-$1-800.webp"
  rm -f "$tmp"
}
still lumina    1-lumina    5.5    # capitolul 1: oglinda luminată din față
still adancime  2-adancime  4.0    # capitolul 2: orbită, grosimea lamelelor
still reflexie  3-reflexie  7.6    # capitolul 3: reflexia camerei însorite
still acasa     4-acasa     3.2    # capitolul 4: oglinda în interior
still pas-lamele 2-adancime 2.5    # „Cum se face”: lamelele chevron în lumină, din unghi
still pas-slefuit 2-adancime 7.9   # „Cum se face”: muchiile lamelelor, de aproape
still pas-asezat 1-lumina   7.6    # „Cum se face”: modelul chevron închis
ffmpeg -v error -y -ss 7.6 -i "$SRC/3-reflexie.mp4" -frames:v 1 \
  -vf "scale=1200:630:force_original_aspect_ratio=increase,crop=1200:630" -q:v 3 public/og.jpg
echo "✓ imagini statice + og.jpg"
