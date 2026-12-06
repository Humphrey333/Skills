#!/usr/bin/env bash
# init.sh: one-time setup of the tools the embed workflow uses.
# Run it yourself, once, on first setup (it asks for sudo for apt only).
# Agents never install anything; they only run `bash init.sh --check`.
#
# Installs (each step skips itself when already done):
#   apt: cppcheck clang-tidy clamav bubblewrap qpdf poppler-utils; clamav signatures
#   pdf2md: git clone over SSH into PDF2MD_DIR, venv from its requirements.txt
#   firecrawl-mcp, pinned to FIRECRAWL_MCP_VERSION (npm, global under your npm prefix)
#   Claude Code MCP server `firecrawl` (user scope); you type the Firecrawl key,
#   hidden; this script never prints it.
#   Claude Code plugin `antigravity@antigravity-for-claude-code` (provides
#   `agy-delegate` for agy-docs-researcher and agy-reviewer) + `agy` CLI check.
# Gitea (tea, the Docker container, the Agent login) is not installed here:
# `bash install.sh --gitea` does it; --check only reports it.
#
# Usage: bash init.sh [--check] [-h]
set -euo pipefail

PDF2MD_DIR=${PDF2MD_DIR:-$HOME/.agents/tools/pdf2md}
PDF2MD_REPO=git@github.com:Humphrey333/pdf2md.git
GITEA_URL=${GITEA_URL:-http://localhost:3000}
APT_PKGS="cppcheck clang-tidy clamav bubblewrap qpdf poppler-utils"
FIRECRAWL_MCP_VERSION=3.41.0   # pinned; change on purpose, then update plugins_manage.json
AGY_MARKETPLACE=yuting0624/antigravity-for-claude-code
AGY_MARKETPLACE_NAME=antigravity-for-claude-code
AGY_PLUGIN=antigravity@antigravity-for-claude-code

check=0
case ${1:-} in
  --check) check=1 ;;
  -h|--help) sed -n '2,17p' "$0"; exit 0 ;;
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

# mcp_ok <name>: true when Claude Code has an MCP server with this name.
mcp_ok() { have_cmd claude && claude mcp get "$1" >/dev/null 2>&1; }

# npm_pinned_ok: true when the global firecrawl-mcp is exactly the pinned version.
npm_pinned_ok() { npm ls -g "firecrawl-mcp@$FIRECRAWL_MCP_VERSION" >/dev/null 2>&1; }

# mcp_args: the args of the user-scope firecrawl MCP server, read from ~/.claude.json
# without printing its env (the key).
mcp_args() {
  python3 -I -c 'import json,os,sys
try: s=json.load(open(os.path.expanduser("~/.claude.json")))["mcpServers"]["firecrawl"]
except Exception: sys.exit(1)
print(" ".join(s.get("args", [])))' 2>/dev/null
}

# mcp_pinned_ok: true when the firecrawl MCP server starts the pinned version.
mcp_pinned_ok() { mcp_args | grep -q "firecrawl-mcp@$FIRECRAWL_MCP_VERSION"; }

# agent_login_ok: true when tea has a login named Agent for user Agent on GITEA_URL
# (same test as install.sh).
agent_login_ok() { tea login list -o csv 2>/dev/null | grep -q "^Agent,$GITEA_URL,[^,]*,Agent,"; }

# agy_cli_ok: true when the Antigravity CLI (agy) is on PATH.
agy_cli_ok() { have_cmd agy; }

# agy_plugin_ok: true when Claude Code has the antigravity plugin installed.
agy_plugin_ok() { have_cmd claude && claude plugin list 2>/dev/null | grep -q "$AGY_PLUGIN"; }

# report: print the state of every item; returns the number missing.
report() {
  missing=0
  for c in cppcheck clang-tidy clamscan freshclam bwrap qpdf pdftotext file sha256sum; do
    if have_cmd "$c"; then ok "$c"; else miss "$c"; fi
  done
  if ls /var/lib/clamav/*.c[lv]d >/dev/null 2>&1; then ok "clamav signatures"; else miss "clamav signatures (run freshclam)"; fi
  if venv_ok; then ok "pdf2md venv ($PDF2MD_DIR/.venv)"; else miss "pdf2md venv ($PDF2MD_DIR/.venv)"; fi
  if npm_pinned_ok; then ok "firecrawl-mcp@$FIRECRAWL_MCP_VERSION (npm)"; else miss "firecrawl-mcp@$FIRECRAWL_MCP_VERSION (npm)"; fi
  if mcp_pinned_ok; then ok "MCP server firecrawl (firecrawl-mcp@$FIRECRAWL_MCP_VERSION)"
  elif mcp_ok firecrawl; then miss "MCP server firecrawl not pinned to $FIRECRAWL_MCP_VERSION (run: bash init.sh)"
  else miss "MCP server firecrawl"; fi
  if agy_cli_ok; then ok "agy ($(agy --version 2>/dev/null | head -n1 || echo installed))"
  else miss "agy CLI (install from https://antigravity.google/docs/cli-using)"; fi
  if agy_plugin_ok; then ok "Claude plugin $AGY_PLUGIN"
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
[ -t 0 ] || { echo "needs a terminal: the MCP step asks for a key" >&2; exit 1; }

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

# 5. Claude Code MCP server. The key is read hidden and passed once to
# `claude mcp add`; Claude Code stores it in ~/.claude.json (plain text, your choice).
have_cmd claude || { echo "error: claude CLI not found; MCP server not added" >&2; exit 1; }
if mcp_pinned_ok; then
  ok "MCP server firecrawl (firecrawl-mcp@$FIRECRAWL_MCP_VERSION)"
else
  if mcp_ok firecrawl; then
    echo "MCP server firecrawl is not pinned to $FIRECRAWL_MCP_VERSION; it is re-added and needs the key again."
  fi
  read -r -s -p "Firecrawl API key (hidden): " key; echo
  [ -n "$key" ] || { echo "error: empty key" >&2; exit 1; }
  if mcp_ok firecrawl; then claude mcp remove --scope user firecrawl >/dev/null; fi
  claude mcp add --scope user firecrawl --env FIRECRAWL_API_KEY="$key" -- npx -y "firecrawl-mcp@$FIRECRAWL_MCP_VERSION"
  key=
fi

# 6. Antigravity (agy) CLI check + Claude Code plugin for agy-delegate
if agy_cli_ok; then
  ok "agy ($(agy --version 2>/dev/null | head -n1 || echo installed))"
else
  echo "warning: agy CLI not found; install from https://antigravity.google/docs/cli-using and sign in" >&2
fi
if claude plugin marketplace list 2>/dev/null | grep -q "$AGY_MARKETPLACE_NAME"; then
  claude plugin marketplace update "$AGY_MARKETPLACE_NAME"
else
  claude plugin marketplace add "$AGY_MARKETPLACE"
fi
if agy_plugin_ok; then
  claude plugin update "$AGY_PLUGIN"
else
  claude plugin install "$AGY_PLUGIN"
fi

echo "== check"
report
echo "missing=$missing"
echo "Restart Claude Code to load the MCP server and plugins."
