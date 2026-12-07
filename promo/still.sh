#!/bin/sh
# still.sh <clip> <t1> [t2 ...] : a contact sheet of frames from promo/raw/<clip>.webm at promo/raw/sheet.jpg
cd "$(dirname "$0")/raw" || exit 1
clip=$1; shift; n=0; ins=""
for t in "$@"; do ffmpeg -v error -y -ss "$t" -i "$clip.webm" -frames:v 1 -vf scale=800:-1 -pix_fmt yuvj420p "s$n.jpg"; ins="$ins -i s$n.jpg"; n=$((n+1)); done
if [ $n -eq 1 ]; then cp s0.jpg sheet.jpg; else ffmpeg -v error -y $ins -filter_complex "hstack=inputs=$n" sheet.jpg; fi
