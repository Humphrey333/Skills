#!/usr/bin/env bash
# init.sh: one-time setup of the host tools the embed workflow uses across all agents.
# Run it yourself, once, on first setup (it asks for sudo for apt only).
# Agents never install anything; they only run `bash init.sh --check`.
#
# Installs (each step skips itself when already done):
#   apt: cppcheck clang-tidy clamav bubblewrap qpdf poppler-utils; clamav signatures
#   pdf2md: git clone over SSH into PDF2MD_DIR, venv from its requirements.txt
#   firecrawl-mcp, pinned to FIRECRAWL_MCP_VERSION (npm, global under your npm prefix)
#   Firecrawl API key stored once at ~/.agents/secrets/firecrawl.key (mode 0600);
#   every agent plugin launches scripts/firecrawl-mcp.sh using that shared key file
#   (zero secrets in git; removes any duplicate legacy user-scope Claude MCP entry).
#   Claude Code plugin `antigravity@antigravity-for-claude-code` (provides
#   `agy-delegate` for Claude -> agy co-workers) + `agy` CLI check.
# Gitea (tea, the Docker container, the Agent login) is not installed here:
# `bash install.sh --gitea` does it; --check only reports it.
#
# Usage: bash init.sh [--check] [-h]
set -euo pipefail

SRC=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
PDF2MD_DIR=${PDF2MD_DIR:-$HOME/.agents/tools/pdf2md}
PDF2MD_REPO=git@github.com:Humphrey333/pdf2md.git
GITEA_URL=${GITEA_URL:-http://localhost:3000}
APT_PKGS="cppcheck clang-tidy clamav bubblewrap qpdf poppler-utils"
FIRECRAWL_MCP_VERSION=3.41.0   # pinned; change on purpose, then update scripts/firecrawl-mcp.sh and plugins_manage.json
FIRECRAWL_KEY_FILE=${FIRECRAWL_KEY_FILE:-$HOME/.agents/secrets/firecrawl.key}
FIRECRAWL_LAUNCHER="$SRC/scripts/firecrawl-mcp.sh"
AGY_MARKETPLACE=yuting0624/antigravity-for-claude-code
AGY_MARKETPLACE_NAME=antigravity-for-claude-code
AGY_PLUGIN=antigravity@antigravity-for-claude-code

check=0
case ${1:-} in
  --check) check=1 ;;
  -h|--help) sed -n '2,18p' "$0"; exit 0 ;;
  "") ;;
  *) echo "usage: bash init.sh [--check]" >&2; exit 2 ;;
esac

missing=0
ok()   { echo "ok       $1"; }
miss() { echo "missing  $1"; missing=$((missing + 1)); }

# have_cmd <name>: true when the command is on PATH.
have_cmd() { command -v "$1" >/dev/null 2>&1; }

# venv_ok: true when the pdf2md venv imports both libraries pdf2md needs.
venv_ok() {
  [ -x "$PDF2MD_DIR/.venv/bin/python" ] &&
    "$PDF2MD_DIR/.venv/bin/python" -c 'import pdfplumber, markitdown' >/dev/null 2>&1
}

# npm_pinned_ok: true when the global firecrawl-mcp is exactly the pinned version.
npm_pinned_ok() { npm ls -g "firecrawl-mcp@$FIRECRAWL_MCP_VERSION" >/dev/null 2>&1; }

# launcher_pinned_ok: true when scripts/firecrawl-mcp.sh is executable and pinned.
launcher_pinned_ok() {
  [ -x "$FIRECRAWL_LAUNCHER" ] && grep -q "FIRECRAWL_MCP_VERSION=$FIRECRAWL_MCP_VERSION" "$FIRECRAWL_LAUNCHER"
}

# firecrawl_key_ok: true when the shared key file exists, is non-empty, and has mode 0600.
firecrawl_key_ok() {
  [ -s "$FIRECRAWL_KEY_FILE" ] && [ "$(stat -c '%a' "$FIRECRAWL_KEY_FILE" 2>/dev/null || echo '')" = "600" ]
}

# agent_login_ok: true when tea has a login named Agent for user Agent on GITEA_URL
# (same test as install.sh).
agent_login_ok() { tea login list -o csv 2>/dev/null | grep -q "^Agent,$GITEA_URL,[^,]*,Agent,"; }

# agy_cli_ok: true when the Antigravity CLI (agy) is on PATH.
agy_cli_ok() { have_cmd agy; }

# agy_plugin_installed: true when antigravity plugin appears in `claude plugin list`.
agy_plugin_installed() { have_cmd claude && claude plugin list 2>/dev/null | grep -q "$AGY_PLUGIN"; }

# agy_plugin_ok: true when antigravity plugin is installed AND enabled (not disabled).
agy_plugin_ok() {
  have_cmd claude || return 1
  claude plugin list 2>/dev/null | awk -v p="$AGY_PLUGIN" '
    index($0, p) { found=1; next }
    found && /Status:/ { if ($0 ~ /disabled/) exit 1; exit 0 }
    found && /^[[:space:]]*[•-]/ { exit 0 }
    END { exit(found ? 0 : 1) }
  '
}

# report: print the state of every item; returns the number missing.
report() {
  missing=0
  for c in cppcheck clang-tidy clamscan freshclam bwrap qpdf pdftotext file sha256sum; do
    if have_cmd "$c"; then ok "$c"; else miss "$c"; fi
  done
  if ls /var/lib/clamav/*.c[lv]d >/dev/null 2>&1; then ok "clamav signatures"; else miss "clamav signatures (run freshclam)"; fi
  if venv_ok; then ok "pdf2md venv ($PDF2MD_DIR/.venv)"; else miss "pdf2md venv ($PDF2MD_DIR/.venv)"; fi
  if npm_pinned_ok; then ok "firecrawl-mcp@$FIRECRAWL_MCP_VERSION (npm)"; else miss "firecrawl-mcp@$FIRECRAWL_MCP_VERSION (npm)"; fi
  if launcher_pinned_ok; then ok "firecrawl launcher ($FIRECRAWL_LAUNCHER -> @$FIRECRAWL_MCP_VERSION)"
  else miss "firecrawl launcher ($FIRECRAWL_LAUNCHER not executable or not pinned to $FIRECRAWL_MCP_VERSION)"; fi
  if firecrawl_key_ok; then ok "firecrawl key ($FIRECRAWL_KEY_FILE, mode 0600)"
  elif [ -s "$FIRECRAWL_KEY_FILE" ]; then miss "firecrawl key permissions ($FIRECRAWL_KEY_FILE must be 0600; run: chmod 600 $FIRECRAWL_KEY_FILE)"
  else miss "firecrawl key ($FIRECRAWL_KEY_FILE; run: bash init.sh)"; fi
  if agy_cli_ok; then ok "agy ($(agy --version 2>/dev/null | head -n1 || echo installed))"
  else miss "agy CLI (install from https://antigravity.google/docs/cli-using)"; fi
  if agy_plugin_ok; then ok "Claude plugin $AGY_PLUGIN (enabled)"
  elif agy_plugin_installed; then miss "Claude plugin $AGY_PLUGIN is disabled (enable it in Claude Code)"
  else miss "Claude plugin $AGY_PLUGIN (run: bash init.sh)"; fi
  if have_cmd tea; then ok "tea"; else miss "tea (run: bash install.sh --gitea)"; fi
  if agent_login_ok; then ok "tea login Agent on $GITEA_URL"; else miss "tea login Agent on $GITEA_URL (run: bash install.sh --gitea)"; fi
}

if [ "$check" -eq 1 ]; then
  report
  echo "missing=$missing"
  [ "$missing" -eq 0 ]
  exit
fi

[ "$(id -u)" -ne 0 ] || { echo "run as your own user, not root (sudo is asked for apt only)" >&2; exit 1; }
[ -t 0 ] || { echo "needs a terminal: the Firecrawl step may ask for a key" >&2; exit 1; }

# 1. apt packages
need=""
for p in $APT_PKGS; do dpkg -s "$p" >/dev/null 2>&1 || need="$need $p"; done
if [ -n "$need" ]; then
  echo "== apt install$need"
  sudo apt-get update
  # shellcheck disable=SC2086
  sudo apt-get install -y $need
else
  ok "apt packages"
fi

# 2. clamav signatures (the freshclam service, when running, keeps them current)
if ls /var/lib/clamav/*.c[lv]d >/dev/null 2>&1; then
  ok "clamav signatures"
elif systemctl is-active --quiet clamav-freshclam 2>/dev/null; then
  echo "wait     clamav-freshclam service is downloading signatures; run --check later"
else
  sudo freshclam
fi

# 3. pdf2md: source (cloned when missing; your SSH key must have access), then venv
if [ -f "$PDF2MD_DIR/pdf2md.py" ]; then
  ok "pdf2md source"
else
  git clone "$PDF2MD_REPO" "$PDF2MD_DIR"
fi
if venv_ok; then
  ok "pdf2md venv"
else
  [ -f "$PDF2MD_DIR/requirements.txt" ] || { echo "error: no $PDF2MD_DIR/requirements.txt (set PDF2MD_DIR)" >&2; exit 1; }
  python3 -m venv "$PDF2MD_DIR/.venv"
  "$PDF2MD_DIR/.venv/bin/pip" install -r "$PDF2MD_DIR/requirements.txt"
  venv_ok || { echo "error: pdf2md venv does not import pdfplumber and markitdown" >&2; exit 1; }
  ok "pdf2md venv"
fi

# 4. firecrawl-mcp from npm (global prefix is yours, no sudo)
if npm_pinned_ok; then
  ok "firecrawl-mcp@$FIRECRAWL_MCP_VERSION (npm)"
else
  npm install -g "firecrawl-mcp@$FIRECRAWL_MCP_VERSION"
fi

# 5. Shared Firecrawl API key (~/.agents/secrets/firecrawl.key, mode 0600) used by
# scripts/firecrawl-mcp.sh across every agent plugin (Claude Code, Antigravity, Gemini CLI, Codex).
if firecrawl_key_ok; then
  ok "firecrawl key ($FIRECRAWL_KEY_FILE, mode 0600)"
elif [ -s "$FIRECRAWL_KEY_FILE" ]; then
  chmod 0600 "$FIRECRAWL_KEY_FILE"
  ok "firecrawl key ($FIRECRAWL_KEY_FILE, fixed to mode 0600)"
else
  read -r -s -p "Firecrawl API key (hidden, saved 0600 to $FIRECRAWL_KEY_FILE): " key; echo
  [ -n "$key" ] || { echo "error: empty key" >&2; exit 1; }
  mkdir -p -m 0700 "$(dirname "$FIRECRAWL_KEY_FILE")"
  (umask 077; printf '%s\n' "$key" > "$FIRECRAWL_KEY_FILE")
  chmod 0600 "$FIRECRAWL_KEY_FILE"
  key=
  ok "firecrawl key ($FIRECRAWL_KEY_FILE, mode 0600)"
fi
# Remove legacy user-scope Claude Code firecrawl MCP so it does not duplicate the plugin's .mcp.json.
if have_cmd claude && claude mcp remove --scope user firecrawl >/dev/null 2>&1; then
  echo "remove   legacy user-scope Claude MCP 'firecrawl' (now bundled in the embed plugin)"
fi

# 6. Antigravity (agy) CLI check + Claude Code plugin for agy-delegate
if agy_cli_ok; then
  ok "agy ($(agy --version 2>/dev/null | head -n1 || echo installed))"
else
  echo "warning: agy CLI not found; install from https://antigravity.google/docs/cli-using and sign in" >&2
fi
if have_cmd claude; then
  if claude plugin marketplace list 2>/dev/null | grep -q "$AGY_MARKETPLACE_NAME"; then
    claude plugin marketplace update "$AGY_MARKETPLACE_NAME" || echo "warning: could not update marketplace $AGY_MARKETPLACE_NAME (offline?)" >&2
  else
    claude plugin marketplace add "$AGY_MARKETPLACE"
  fi
  if agy_plugin_installed; then
    claude plugin update "$AGY_PLUGIN" || echo "warning: could not update $AGY_PLUGIN (offline?)" >&2
  else
    claude plugin install "$AGY_PLUGIN"
  fi
else
  echo "warning: claude CLI not found; skipped $AGY_PLUGIN" >&2
fi

echo "== check"
report
echo "missing=$missing"
echo "Restart your agent sessions to load the updated MCP launcher and plugins."
