#!/usr/bin/env bash
# crop-figure.sh <book.pdf> <pdf-page> <x0,top,x1,bottom> <out.png> [dpi]
# Cut one figure out of a book PDF as a PNG for a lecture, from a pdf2md marker
# "[FIG p.<pdf-page> box <x0,top,x1,bottom>]" (PDF points, origin top-left).
#
# pdftoppm runs inside bwrap: no network, read-only system, the PDF read-only,
# only the PNG's folder writable. The PNG is mode 0600. A 6-point margin is added
# around the box so lines on its edge are not cut off.
#
# Exit: 0 ok (last line "ok <out.png>"), 2 usage or bad input, 1 error.
# Needs: bwrap, file, pdftoppm (poppler-utils).
set -euo pipefail
umask 077

usage() { sed -n '2,4p' "$0" >&2; exit 2; }
[ $# -ge 4 ] && [ $# -le 5 ] || usage
pdf=$1; page=$2; box=$3; out=$4; dpi=${5:-150}

num='[0-9]+(\.[0-9]+)?'
[[ $page =~ ^[1-9][0-9]*$ ]] || { echo "error: pdf-page must be a positive integer: $page" >&2; exit 2; }
[[ $box =~ ^$num,$num,$num,$num$ ]] || { echo "error: box must be x0,top,x1,bottom: $box" >&2; exit 2; }
[[ $dpi =~ ^[1-9][0-9]*$ ]] && [ "$dpi" -le 600 ] || { echo "error: dpi must be 1..600: $dpi" >&2; exit 2; }
[[ $out == *.png ]] || { echo "error: output must end in .png: $out" >&2; exit 2; }
[ -f "$pdf" ] || { echo "error: no PDF at $pdf" >&2; exit 2; }
file -b --mime-type "$pdf" | grep -qx 'application/pdf' || { echo "error: not a PDF: $pdf" >&2; exit 2; }

pdf=$(realpath "$pdf")
outdir=$(dirname "$out")
mkdir -p "$outdir"
outdir=$(realpath "$outdir")
stem=$outdir/$(basename "$out" .png)

# Points -> pixels at dpi, with the margin, clipped at the page origin.
read -r x y w h < <(awk -v b="$box" -v d="$dpi" 'BEGIN {
  split(b, v, ","); m = 6; s = d / 72
  x0 = v[1] - m; t = v[2] - m; if (x0 < 0) x0 = 0; if (t < 0) t = 0
  printf "%d %d %d %d\n", x0 * s, t * s, (v[3] + m - x0) * s + 0.5, (v[4] + m - t) * s + 0.5 }')
[ "$w" -gt 0 ] && [ "$h" -gt 0 ] || { echo "error: empty box: $box" >&2; exit 2; }

bwrap --ro-bind /usr /usr --ro-bind /etc /etc --symlink usr/lib /lib --symlink usr/lib64 /lib64 \
  --symlink usr/bin /bin --symlink usr/sbin /sbin --proc /proc --dev /dev --tmpfs /tmp \
  --ro-bind "$pdf" "$pdf" --bind "$outdir" "$outdir" \
  --unshare-all --die-with-parent --new-session \
  pdftoppm -f "$page" -l "$page" -r "$dpi" -png -singlefile \
    -x "$x" -y "$y" -W "$w" -H "$h" "$pdf" "$stem"

[ -s "$stem.png" ] || { echo "error: pdftoppm wrote nothing for page $page" >&2; exit 1; }
chmod 0600 "$stem.png"
echo "ok $stem.png"
