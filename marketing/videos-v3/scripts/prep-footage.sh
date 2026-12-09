#!/bin/bash
# Converts variable-frame-rate simulator recordings in footage/ to 30fps CFR clips in public/footage/ (720 wide)
# and writes a 1-frame-per-second contact sheet per clip to out/sheets/ for picking moments.
cd "$(dirname "$0")/.."
FF=node_modules/ffmpeg-static/ffmpeg
mkdir -p public/footage out/sheets
for f in footage/*.mp4; do
  n=$(basename "$f" .mp4)
  $FF -y -loglevel error -i "$f" -vf "fps=30,scale=720:-2" -c:v libx264 -preset veryfast -crf 18 -pix_fmt yuv420p -an "public/footage/$n.mp4"
  $FF -y -loglevel error -i "public/footage/$n.mp4" -vf "fps=1,scale=180:-2,drawtext=text='%{pts\:hms}':x=4:y=4:fontsize=18:fontcolor=red:box=1,tile=8x3" -frames:v 1 "out/sheets/$n.png" 2>/dev/null || \
  $FF -y -loglevel error -i "public/footage/$n.mp4" -vf "fps=1,scale=180:-2,tile=8x3" -frames:v 1 "out/sheets/$n.png"
  echo "$n $($FF -i public/footage/$n.mp4 2>&1 | grep Duration | awk '{print $2}')"
done
# stage the other assets the compositions read (all gitignored)
mkdir -p public/music && cp music/*.mp3 public/music/ && cp ../../src/app/icon.svg public/icon.svg && node scripts/sfx.mjs
