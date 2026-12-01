#!/usr/bin/env bash
# doc-intake.sh: the only way a document enters a project's Docs/ (docs-researcher).
#
#   bash doc-intake.sh <project-dir> <https-url | file in Docs/incoming> [--why TEXT] [--rev TEXT]
#
# Pipeline: download inside bwrap (https only, only Docs/incoming writable) ->
# type check (`file`: PDF or Markdown/plain text only, nothing else) ->
# PDF active-content check (qpdf-expanded, inside bwrap) -> clamscan ->
# PDF to Markdown with pdf2md inside bwrap (no network, only the output dir
# writable) -> clamscan the Markdown -> chmod 0600 -> SHA-256 + URL row in
# Docs/REQUIRED_DOCS.md. A rejected file goes to Docs/quarantine/ with a
# .reason file; nothing in it is converted or read.
#
# Exit: 0 ok (last line "ok <path of the .md>"), 3 quarantined, 2 usage, 1 error.
# Needs: bwrap, curl, file, qpdf, clamscan, sha256sum, the pdf2md venv
# (PDF2MD_DIR, default ~/.agents/tools/pdf2md). `bash AgentMD/init.sh --check` lists them.
set -euo pipefail
umask 077

PDF2MD_DIR=${PDF2MD_DIR:-$HOME/.agents/tools/pdf2md}
MAX_BYTES=${DOC_MAX_BYTES:-314572800}   # 300 MiB
# Active content that can run code or pull data when a PDF is opened.
ACTIVE='/(JavaScript|JS|Launch|EmbeddedFiles?|RichMedia|XFA|SubmitForm|ImportData|GoToE)([^A-Za-z]|$)'

usage() { sed -n '2,4p' "$0" >&2; exit 2; }
[ $# -ge 2 ] || usage
proj=$(cd "$1" && pwd) || { echo "error: no project dir $1" >&2; exit 2; }
src=$2; shift 2
why="-"; rev="-"; url="-"
while [ $# -gt 0 ]; do
  case $1 in
    --why) why=${2:?}; shift 2 ;;
    --rev) rev=${2:?}; shift 2 ;;
    *) usage ;;
  esac
done

docs=$proj/Docs
inc=$docs/incoming
quar=$docs/quarantine
mkdir -p "$inc" "$quar"
[ -f "$docs/REQUIRED_DOCS.md" ] || printf '| Document | Revision | Why needed | Search terms | Status |\n|---|---|---|---|---|\n' > "$docs/REQUIRED_DOCS.md"

# sandbox <rw-dir> <net:0|1> <cmd...>: run cmd with a read-only system, only rw-dir writable.
sandbox() {
  local rw=$1 net=$2; shift 2
  local args=(--ro-bind /usr /usr --ro-bind /etc /etc --symlink usr/lib /lib --symlink usr/lib64 /lib64
    --symlink usr/bin /bin --symlink usr/sbin /sbin --proc /proc --dev /dev --tmpfs /tmp
    --ro-bind "$PDF2MD_DIR" "$PDF2MD_DIR" --ro-bind "$docs" "$docs" --bind "$rw" "$rw"
    --unshare-all --die-with-parent --new-session)
  [ "$net" = 1 ] && args+=(--share-net)
  bwrap "${args[@]}" "$@"
}

# quarantine <file> <reason>: move the file out of reach and stop.
quarantine() {
  local f=$1 dst
  dst=$quar/$(basename "$f")
  mv -f "$f" "$dst"; chmod 0600 "$dst"
  printf '%s\n' "$2" > "$dst.reason"
  printf '| %s | %s | %s | - | quarantined: %s (%s; docs-researcher, %s) |\n' \
    "$(basename "$f")" "$rev" "$why" "${dst#"$proj"/}" "$2" "$url" >> "$docs/REQUIRED_DOCS.md"
  echo "quarantined $dst: $2"
  exit 3
}

# 1. get the file into Docs/incoming
case $src in
  https://*)
    url=$src
    name=$(basename "${src%%[?#]*}")
    name=${name//[^A-Za-z0-9._-]/_}
    [ -n "$name" ] && [ "$name" != "." ] || name=document
    f=$inc/$name
    sandbox "$inc" 1 curl --proto '=https' --proto-redir '=https' -fsSL --max-filesize "$MAX_BYTES" \
      --max-time 600 -o "$f" "$src" || { rm -f "$f"; echo "error: download failed: $src" >&2; exit 1; }
    ;;
  http://*|ftp://*|file://*) echo "error: https only: $src" >&2; exit 2 ;;
  *)
    case $src in /*) ;; *) [ -e "$src" ] || src=$proj/$src ;; esac   # relative: from cwd, else from the project
    [ -e "$src" ] || { echo "error: no file $src" >&2; exit 2; }
    f=$(cd "$(dirname "$src")" && pwd)/$(basename "$src")
    case $f in "$inc"/*) ;; *) echo "error: local files must be in $inc" >&2; exit 2 ;; esac
    [ -f "$f" ] || { echo "error: no file $f" >&2; exit 2; }
    ;;
esac
chmod 0600 "$f"
name=$(basename "$f")

# 2. type: PDF or Markdown only, by content, not by name
mime=$(file -b --mime-type "$f")
case $mime in
  application/pdf) kind=pdf ;;
  text/plain|text/markdown|text/x-markdown)
    case $name in *.md|*.markdown|*.txt) kind=md ;; *) quarantine "$f" "text file without a .md name ($mime)" ;; esac ;;
  *) quarantine "$f" "not a PDF or Markdown file ($mime)" ;;
esac

# 3. PDF active content, checked on a qpdf-expanded copy so compressed streams are seen
if [ $kind = pdf ]; then
  work=$(mktemp -d "$docs/.intake.XXXXXX")
  trap 'rm -rf "$work"' EXIT
  sandbox "$work" 0 qpdf --qdf --object-streams=disable --decrypt "$f" "$work/expanded.pdf" >/dev/null 2>&1 ||
    [ -s "$work/expanded.pdf" ] || quarantine "$f" "qpdf cannot parse it"
  hit=$(grep -a -o -E "$ACTIVE" "$work/expanded.pdf" | sort -u | tr '\n' ' ' | sed 's/ *$//' || true)
  [ -z "$hit" ] || quarantine "$f" "active content: $hit"
fi

# 4. virus scan of the original
clamscan --no-summary --infected "$f" >/dev/null 2>&1 || {
  rc=$?; [ $rc -eq 1 ] && quarantine "$f" "clamscan: infected"
  echo "error: clamscan failed (rc $rc)" >&2; exit 1; }

# 5. to Markdown
base=${name%.*}
md=$docs/$base.md
if [ $kind = pdf ]; then
  mkdir -p "$work/in" "$work/out"
  cp "$f" "$work/in/$name"
  sandbox "$work" 0 "$PDF2MD_DIR/.venv/bin/python" -I "$PDF2MD_DIR/pdf2md.py" -i "$work/in" -o "$work/out" >/dev/null ||
    { echo "error: pdf2md failed on $name" >&2; exit 1; }
  [ -s "$work/out/$base.md" ] || quarantine "$f" "pdf2md produced no text (scanned PDF?)"
  clamscan --no-summary --infected "$work/out/$base.md" >/dev/null 2>&1 || quarantine "$f" "clamscan: Markdown output flagged"
  mv -f "$work/out/$base.md" "$md"
  mkdir -p "$docs/pdf"
  mv -f "$f" "$docs/pdf/$name"; f=$docs/pdf/$name
else
  mv -f "$f" "$md"; f=$md
fi
chmod 0600 "$md" "$f"

# 6. record it
sum=$(sha256sum "$f" | cut -d' ' -f1)
rel=${md#"$proj"/}
printf '| %s | %s | %s | - | supplied: %s (docs-researcher, %s, sha256 %s) |\n' \
  "$name" "$rev" "$why" "$rel" "$url" "$sum" >> "$docs/REQUIRED_DOCS.md"
echo "ok $rel"
