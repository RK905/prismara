#!/bin/sh
# contact.sh <video name> <frame width> <t1> [t2 ...] : frames from promo/out/lumerus-<name>.mp4 side by side at promo/raw/sheet_<name>.jpg
cd "$(dirname "$0")/raw" || exit 1
f=$1; W=$2; shift 2; n=0; ins=""
for t in "$@"; do ffmpeg -v error -y -ss "$t" -i "../out/lumerus-$f.mp4" -frames:v 1 -vf "scale=$W:-1" -pix_fmt yuvj420p "q$n.jpg"; ins="$ins -i q$n.jpg"; n=$((n+1)); done
ffmpeg -v error -y $ins -filter_complex "hstack=inputs=$n" -pix_fmt yuvj420p "sheet_$f.jpg"
