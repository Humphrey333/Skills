#!/usr/bin/env bash
# Install the embed workflow: canonical ~/.agents/AGENTS.md and self-contained
# embed plugins/extensions for each selected agent (skills, orchestration,
# worker specs, scripts/doc-intake.sh, firecrawl MCP launcher, rules, and hooks).
# Usage: bash install.sh [--link] [--agents claude,codex,gemini,antigravity] [--claude-stub] [--gitea] [-h]
set -euo pipefail

SRC=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
RULES_SRC="$SRC/AgentMD"
CANONICAL_AGENTS="$HOME/.agents/AGENTS.md"
CLAUDE_STUB_LINE='@~/.agents/AGENTS.md'
ALL_AGENTS="claude codex gemini antigravity"

# --- Targets. One place to edit if an agent moves a path. ---
# rules_for: "<file in AgentMD>|<destination>" per line.
# No agent-specific rules exist: every agent gets the same AGENTS.md.
# - Claude Code loads ~/.agents/AGENTS.md via SessionStart hook agents-load.js
#   (pass --claude-stub to also place a 1-line @~/.agents/AGENTS.md stub at ~/.claude/CLAUDE.md).
# - Antigravity loads rules/AGENTS.md natively from inside ~/.gemini/config/plugins/embed.
# - Gemini CLI loads AGENTS.md natively from inside ~/.gemini/extensions/embed (contextFileName).
# - Codex reads ~/.codex/AGENTS.md.
rules_for() {
  case $1 in
    claude|antigravity|gemini) ;;
    codex) echo "AGENTS.md|$HOME/.codex/AGENTS.md" ;;
  esac
}
# Legacy per-agent skills folders, checked only to remove old individual copies
# that would duplicate the embed plugin/extension.
skills_dir_for() {
  case $1 in
    claude)      echo "$HOME/.claude/skills" ;;
    codex)       echo "$HOME/.agents/skills" ;;
    gemini)      echo "$HOME/.gemini/skills" ;;
    antigravity) echo "$HOME/.gemini/config/skills" ;;
  esac
}

usage() {
  echo "Usage: bash install.sh [--link] [--agents a,b,...] [--claude-stub] [--gitea] [-h]"
  echo "  --link         symlink to this clone instead of copying"
  echo "  --agents       comma list of: ${ALL_AGENTS// /, } (default: all)"
  echo "  --claude-stub  also write a 1-line '@~/.agents/AGENTS.md' stub at ~/.claude/CLAUDE.md"
  echo "  --gitea        also set up the local Gitea review workspace (tea, Docker, Agent login)"
}

link=0
gitea=0
claude_stub=0
agents=$ALL_AGENTS
while [ $# -gt 0 ]; do
  case $1 in
    --link) link=1 ;;
    --claude-stub) claude_stub=1 ;;
    --agents)
      [ $# -ge 2 ] || { usage >&2; exit 2; }
      agents=${2//,/ }
      shift ;;
    --gitea) gitea=1 ;;
    -h|--help) usage; exit 0 ;;
    *) usage >&2; exit 2 ;;
  esac
  shift
done
for a in $agents; do
  case " $ALL_AGENTS " in
    *" $a "*) ;;
    *) echo "unknown agent: $a" >&2; exit 2 ;;
  esac
done
[ -f "$RULES_SRC/AGENTS.md" ] || { echo "missing $RULES_SRC/AGENTS.md" >&2; exit 1; }
[ -f "$RULES_SRC/plugin.json" ] || { echo "missing $RULES_SRC/plugin.json" >&2; exit 1; }
[ -f "$RULES_SRC/gemini-extension.json" ] || { echo "missing $RULES_SRC/gemini-extension.json" >&2; exit 1; }
[ -f "$RULES_SRC/agy-hooks.json" ] || { echo "missing $RULES_SRC/agy-hooks.json" >&2; exit 1; }
[ -f "$RULES_SRC/mcp_config.json" ] || { echo "missing $RULES_SRC/mcp_config.json" >&2; exit 1; }
[ -f "$RULES_SRC/mcp.json" ] || { echo "missing $RULES_SRC/mcp.json" >&2; exit 1; }

n_inst=0 n_same=0 n_skip=0 n_over=0
seen=""
mode=scan      # scan: only collect what would be overwritten; apply: install
overwrite=0    # set by the single question between the two passes
conflicts=()
stage_dirs=()
cleanup_stages() {
  local d
  for d in "${stage_dirs[@]:-}"; do
    [ -n "$d" ] && rm -rf "$d"
  done
}
trap cleanup_stages EXIT

# Skills are directories with a SKILL.md at the top. Dev-only files stay out of the copy.
copy_dir() {
  mkdir -p "$2"
  (cd "$1" && tar cf - --exclude='Requi*' --exclude='Plans*' .) | tar xf - -C "$2"
}

is_same() { # is_same <src> <dst>
  if [ "$link" -eq 1 ]; then
    [ -L "$2" ] && [ "$(readlink "$2")" = "$1" ]
  elif [ -L "$2" ]; then
    return 1
  elif [ -d "$1" ]; then
    diff -rq -x 'Requi*' -x 'Plans*' "$1" "$2" >/dev/null 2>&1
  else
    cmp -s "$1" "$2"
  fi
}

# One question for everything that differs. No answer (EOF, no terminal) means skip.
ask_overwrite_all() {
  local ans
  echo "These ${#conflicts[@]} items already exist and differ:" >&2
  printf '  %s\n' "${conflicts[@]}" >&2
  printf '[o]verwrite all (no backup) / [s]kip all? ' >&2
  read -r ans || ans=s
  [ "$ans" = o ]
}

place() { # place <src> <dst>
  local src=$1 dst=$2
  case $seen in *"|$dst|"*) return 0 ;; esac
  seen="$seen|$dst|"
  if [ -e "$dst" ] || [ -L "$dst" ]; then
    if is_same "$src" "$dst"; then
      [ "$mode" = apply ] && n_same=$((n_same + 1))
      return 0
    fi
    if [ "$mode" = scan ]; then
      conflicts+=("$dst")
      return 0
    fi
    if [ "$overwrite" -ne 1 ]; then
      echo "skip     $dst"
      n_skip=$((n_skip + 1))
      return 0
    fi
    # No backup: the developer keeps their own copy if they want one.
    rm -rf "$dst"
    n_over=$((n_over + 1))
  fi
  [ "$mode" = apply ] || return 0
  mkdir -p "$(dirname "$dst")"
  if [ "$link" -eq 1 ]; then
    ln -s "$src" "$dst"
  elif [ -d "$src" ]; then
    copy_dir "$src" "$dst"
  else
    cp "$src" "$dst"
  fi
  echo "install  $dst"
  n_inst=$((n_inst + 1))
}

# place_text <content> <dst>: place a small generated file (never symlinked).
place_text() {
  local content=$1 dst=$2
  case $seen in *"|$dst|"*) return 0 ;; esac
  seen="$seen|$dst|"
  if [ -e "$dst" ] || [ -L "$dst" ]; then
    if [ ! -L "$dst" ] && [ -f "$dst" ] && [ "$(cat "$dst")" = "$content" ]; then
      [ "$mode" = apply ] && n_same=$((n_same + 1))
      return 0
    fi
    if [ "$mode" = scan ]; then
      conflicts+=("$dst")
      return 0
    fi
    if [ "$overwrite" -ne 1 ]; then
      echo "skip     $dst"
      n_skip=$((n_skip + 1))
      return 0
    fi
    rm -rf "$dst"
    n_over=$((n_over + 1))
  fi
  [ "$mode" = apply ] || return 0
  mkdir -p "$(dirname "$dst")"
  printf '%s\n' "$content" >"$dst"
  echo "install  $dst"
  n_inst=$((n_inst + 1))
}

# Shared memory for every agent. Created once, never overwritten: agents write it.
seed_index() { # seed_index <file> <heading>
  [ -e "$1" ] && return 0
  mkdir -p "$(dirname "$1")"
  printf '# %s\n' "$2" >"$1"
  echo "create   $1"
  n_inst=$((n_inst + 1))
}

skills=()
for d in "$SRC"/skills/*/; do
  [ -f "${d}SKILL.md" ] && skills+=("${d%/}")
done
[ "${#skills[@]}" -gt 0 ] || { echo "no skills found in $SRC" >&2; exit 1; }

walk() {
  seen=""
  [ "$mode" = apply ] && echo "== shared rules"
  place "$RULES_SRC/AGENTS.md" "$CANONICAL_AGENTS"
  for agent in $agents; do
    [ "$mode" = apply ] && echo "== $agent rules"
    while IFS='|' read -r file dst; do
      [ -n "$file" ] || continue
      place "$RULES_SRC/$file" "$dst"
    done < <(rules_for "$agent")
    if [ "$agent" = claude ] && [ "$claude_stub" -eq 1 ]; then
      place_text "$CLAUDE_STUB_LINE" "$HOME/.claude/CLAUDE.md"
    fi
  done
}

# Legacy skill names used before the plugin layout (2026-11-25).
OLD_SKILLS="embed_planning-embedded-topics embed_debug embed_executing_plans
embed_programming embed_programming_discussion embed_create_coding_template
embed_document embed_summary embed_learning embed_writing embed_equipment_searching
embed_bsp embed-jetson-drivers isp_tunning_jetson_on_existed handoff half-clone"

# remove_old_copies: remove legacy skill names and previously copied embed
# skill folders from each agent's standalone skills dir so they do not
# duplicate the embed plugin/extension. Unrelated user skills are untouched.
remove_old_copies() {
  local agent sdir n s d found=()
  local names=()
  for n in $OLD_SKILLS; do names+=("$n"); done
  for s in "${skills[@]}"; do names+=("$(basename "$s")"); done
  for agent in $agents; do
    sdir=$(skills_dir_for "$agent")
    for n in "${names[@]}"; do
      d="$sdir/$n"
      case " ${found[*]} " in *" $d "*) continue ;; esac
      { [ -e "$d" ] || [ -L "$d" ]; } && found+=("$d")
    done
  done
  [ "${#found[@]}" -gt 0 ] || return 0
  echo "Removing old standalone skill copies now provided by the embed plugin:"
  printf '  %s\n' "${found[@]}"
  for d in "${found[@]}"; do rm -rf "$d"; done
}

# check_old_claude_rules: remove the obsolete ~/.claude/AGENTS.md copy if it was
# managed by this installer, and note any remaining ~/.claude/{AGENTS,CLAUDE}.md.
check_old_claude_rules() {
  case " $agents " in *" claude "*) ;; *) return 0 ;; esac
  local old_agents="$HOME/.claude/AGENTS.md"
  if [ -L "$old_agents" ] && [ "$(readlink "$old_agents")" = "$RULES_SRC/AGENTS.md" ]; then
    rm -f "$old_agents"
    echo "remove   $old_agents (superseded by $CANONICAL_AGENTS)"
  elif [ -f "$old_agents" ] && cmp -s "$RULES_SRC/AGENTS.md" "$old_agents"; then
    rm -f "$old_agents"
    echo "remove   $old_agents (superseded by $CANONICAL_AGENTS)"
  elif [ -e "$old_agents" ] || [ -L "$old_agents" ]; then
    echo "note     $old_agents exists (superseded by $CANONICAL_AGENTS; remove when ready)"
  fi
  if [ "$claude_stub" -eq 0 ] && { [ -e "$HOME/.claude/CLAUDE.md" ] || [ -L "$HOME/.claude/CLAUDE.md" ]; }; then
    echo "note     $HOME/.claude/CLAUDE.md exists; the embed SessionStart hook now loads $CANONICAL_AGENTS (remove it or pass --claude-stub)"
  elif [ "$claude_stub" -eq 1 ]; then
    echo "note     --claude-stub enabled; set EMBED_AGENTS_HOOK=0 if you want to skip SessionStart hook injection and avoid loading AGENTS.md twice"
  fi
}

# check_old_gemini_rules: remove obsolete ~/.gemini/GEMINI.md if it was managed
# by an earlier installer, so Antigravity and Gemini CLI do not load AGENTS.md twice.
check_old_gemini_rules() {
  case " $agents " in *" antigravity "*|*" gemini "*) ;; *) return 0 ;; esac
  local old_gemini="$HOME/.gemini/GEMINI.md"
  if [ -L "$old_gemini" ] && [ "$(readlink "$old_gemini")" = "$RULES_SRC/AGENTS.md" ]; then
    rm -f "$old_gemini"
    echo "remove   $old_gemini (now bundled in the embed plugin/extension; avoids duplicate rules)"
  elif [ -f "$old_gemini" ] && cmp -s "$RULES_SRC/AGENTS.md" "$old_gemini"; then
    rm -f "$old_gemini"
    echo "remove   $old_gemini (now bundled in the embed plugin/extension; avoids duplicate rules)"
  elif [ -e "$old_gemini" ] || [ -L "$old_gemini" ]; then
    echo "note     $old_gemini exists; the embed plugin/extension now bundles AGENTS.md (remove it if it only holds older embed rules to avoid loading rules twice)"
  fi
}

# stage_common_bundle <dst_dir> <link:0|1>: populate skills/ (all 20 skills,
# no Requi*/Plans*), orchestration/ (+ workers/ reference copies of agents/*.md),
# and scripts/{doc-intake.sh,firecrawl-mcp.sh,web-search-mcp.py,embed-run.py,embed_run/}.
stage_common_bundle() {
  local dst=$1 use_link=$2 s f
  mkdir -p "$dst/orchestration/workers" "$dst/scripts"
  if [ "$use_link" -eq 1 ]; then
    ln -s "$SRC/skills" "$dst/skills"
    ln -s "$SRC/orchestration/shared.md" "$dst/orchestration/shared.md"
    ln -s "$SRC/orchestration/report-schema.md" "$dst/orchestration/report-schema.md"
    for f in "$SRC"/agents/*.md; do
      [ -f "$f" ] && ln -s "$f" "$dst/orchestration/workers/$(basename "$f")"
    done
    ln -s "$SRC/scripts/doc-intake.sh" "$dst/scripts/doc-intake.sh"
    ln -s "$SRC/scripts/firecrawl-mcp.sh" "$dst/scripts/firecrawl-mcp.sh"
    ln -s "$SRC/scripts/web-search-mcp.py" "$dst/scripts/web-search-mcp.py"
    ln -s "$SRC/scripts/embed-run.py" "$dst/scripts/embed-run.py"
    ln -s "$SRC/scripts/embed_run" "$dst/scripts/embed_run"
  else
    mkdir -p "$dst/skills"
    for s in "${skills[@]}"; do
      copy_dir "$s" "$dst/skills/$(basename "$s")"
    done
    cp "$SRC/orchestration/shared.md" "$SRC/orchestration/report-schema.md" "$dst/orchestration/"
    for f in "$SRC"/agents/*.md; do
      [ -f "$f" ] && cp "$f" "$dst/orchestration/workers/$(basename "$f")"
    done
    cp "$SRC/scripts/doc-intake.sh" "$SRC/scripts/firecrawl-mcp.sh" "$SRC/scripts/web-search-mcp.py" "$SRC/scripts/embed-run.py" "$dst/scripts/"
    copy_dir "$SRC/scripts/embed_run" "$dst/scripts/embed_run"
    rm -rf "$dst/scripts/embed_run/__pycache__"
    chmod +x "$dst/scripts/doc-intake.sh" "$dst/scripts/firecrawl-mcp.sh" "$dst/scripts/web-search-mcp.py" "$dst/scripts/embed-run.py"
  fi
}

# stage_agy_extras <dst_dir> <link:0|1>: add Antigravity native rules, hooks,
# hook scripts, and firecrawl mcp_config.json.
stage_agy_extras() {
  local dst=$1 use_link=$2
  mkdir -p "$dst/rules"
  if [ "$use_link" -eq 1 ]; then
    ln -s "$RULES_SRC/AGENTS.md" "$dst/rules/AGENTS.md"
    ln -s "$RULES_SRC/agy-hooks.json" "$dst/hooks.json"
    ln -s "$RULES_SRC/mcp_config.json" "$dst/mcp_config.json"
    ln -s "$SRC/scripts/hooks" "$dst/scripts/hooks"
  else
    cp "$RULES_SRC/AGENTS.md" "$dst/rules/AGENTS.md"
    cp "$RULES_SRC/agy-hooks.json" "$dst/hooks.json"
    cp "$RULES_SRC/mcp_config.json" "$dst/mcp_config.json"
    copy_dir "$SRC/scripts/hooks" "$dst/scripts/hooks"
  fi
}

# install_plugin_dir <manifest_src> <manifest_name> <dst_dir> [kind]: place a
# self-contained plugin directly at <dst_dir> (symlinks in --link mode, else copy).
install_plugin_dir() {
  local msrc=$1 mname=$2 dst=$3 kind=${4:-plain}
  rm -rf "$dst"
  mkdir -p "$dst"
  if [ "$link" -eq 1 ]; then
    ln -s "$msrc" "$dst/$mname"
  else
    cp "$msrc" "$dst/$mname"
  fi
  stage_common_bundle "$dst" "$link"
  case $kind in
    agy)
      stage_agy_extras "$dst" "$link" ;;
    gemini)
      if [ "$link" -eq 1 ]; then ln -s "$RULES_SRC/AGENTS.md" "$dst/AGENTS.md"
      else cp "$RULES_SRC/AGENTS.md" "$dst/AGENTS.md"; fi ;;
    codex)
      if [ "$link" -eq 1 ]; then ln -s "$RULES_SRC/mcp.json" "$dst/mcp.json"
      else cp "$RULES_SRC/mcp.json" "$dst/mcp.json"; fi ;;
  esac
  echo "install  $dst"
  n_inst=$((n_inst + 1))
}

# install_claude_plugin: add this clone as the local marketplace embed-local and
# install or update the full embed plugin in Claude Code.
install_claude_plugin() {
  case " $agents " in *" claude "*) ;; *) return 0 ;; esac
  if ! command -v claude >/dev/null 2>&1; then
    echo "warning: claude CLI not found; Claude Code plugin not installed" >&2
    return 0
  fi
  echo "== claude plugin"
  if claude plugin marketplace list 2>/dev/null | grep -q 'embed-local'; then
    claude plugin marketplace update embed-local
  else
    claude plugin marketplace add "$SRC"
  fi
  if claude plugin list 2>/dev/null | grep -q 'embed@embed-local'; then
    claude plugin update embed@embed-local
  else
    claude plugin install embed@embed-local
  fi
}

# install_antigravity_plugin: install the self-contained embed plugin into
# Antigravity (~/.gemini/config/plugins/embed): 20 skills, orchestration/,
# rules/AGENTS.md, hooks.json + scripts/hooks/, scripts/, and firecrawl MCP.
# Always uses `agy plugin install` when `agy` is available (agy's plugin skill
# scanner skips symlinks, so --link copies via `agy plugin install` with a note).
install_antigravity_plugin() {
  case " $agents " in *" antigravity "*) ;; *) return 0 ;; esac
  echo "== antigravity plugin"
  local dst="$HOME/.gemini/config/plugins/embed"
  if command -v agy >/dev/null 2>&1; then
    [ "$link" -eq 1 ] && echo "note     agy skips symlinked skills in plugins/; installing a clean copy via 'agy plugin install'"
    local stage
    stage=$(mktemp -d)
    stage_dirs+=("$stage")
    mkdir -p "$stage/embed"
    cp "$RULES_SRC/plugin.json" "$stage/embed/plugin.json"
    stage_common_bundle "$stage/embed" 0
    stage_agy_extras "$stage/embed" 0
    if agy plugin install "$stage/embed"; then
      n_inst=$((n_inst + 1))
    else
      echo "warning: agy plugin install failed; placing $dst directly" >&2
      install_plugin_dir "$RULES_SRC/plugin.json" plugin.json "$dst" agy
    fi
    rm -rf "$stage"
  else
    install_plugin_dir "$RULES_SRC/plugin.json" plugin.json "$dst" agy
  fi
}

# install_gemini_plugin: install the self-contained embed extension for
# Gemini CLI (~/.gemini/extensions/embed): 20 skills, orchestration/, AGENTS.md,
# scripts/, and firecrawl MCP.
install_gemini_plugin() {
  case " $agents " in *" gemini "*) ;; *) return 0 ;; esac
  echo "== gemini extension"
  local dst="$HOME/.gemini/extensions/embed"
  if [ "$link" -eq 0 ] && command -v gemini >/dev/null 2>&1; then
    local stage
    stage=$(mktemp -d)
    stage_dirs+=("$stage")
    mkdir -p "$stage/embed"
    cp "$RULES_SRC/gemini-extension.json" "$stage/embed/gemini-extension.json"
    cp "$RULES_SRC/AGENTS.md" "$stage/embed/AGENTS.md"
    stage_common_bundle "$stage/embed" 0
    gemini extensions uninstall embed >/dev/null 2>&1 || true
    if gemini extensions install "$stage/embed"; then
      n_inst=$((n_inst + 1))
    else
      echo "warning: gemini extensions install failed; placing $dst directly" >&2
      install_plugin_dir "$RULES_SRC/gemini-extension.json" gemini-extension.json "$dst" gemini
    fi
    rm -rf "$stage"
  else
    install_plugin_dir "$RULES_SRC/gemini-extension.json" gemini-extension.json "$dst" gemini
  fi
}

# install_codex_plugin: install the self-contained embed plugin at
# ~/.agents/plugins/embed (20 skills, orchestration/, scripts/, mcp.json) and
# register it in ~/.agents/plugins/marketplace.json.
install_codex_plugin() {
  case " $agents " in *" codex "*) ;; *) return 0 ;; esac
  echo "== codex plugin"
  local base="$HOME/.agents/plugins"
  local dst="$base/embed"
  install_plugin_dir "$RULES_SRC/plugin.json" plugin.json "$dst" codex
  if command -v python3 >/dev/null 2>&1; then
    python3 -I - "$RULES_SRC/plugin.json" "$base/marketplace.json" <<'PY'
import json, os, sys
p_path, m_path = sys.argv[1], sys.argv[2]
meta = json.load(open(p_path))
if os.path.exists(m_path):
    try:
        mkt = json.load(open(m_path))
    except Exception:
        mkt = {}
else:
    mkt = {}
mkt.setdefault("name", "embed-local")
mkt.setdefault("interface", {"displayName": "Local Agent Plugins"})
plugins = [p for p in mkt.get("plugins", []) if p.get("name") != meta["name"]]
plugins.append({
    "name": meta["name"],
    "version": meta["version"],
    "description": meta["description"],
    "repository": meta.get("repository", ""),
    "installType": "local",
    "entry": "./embed",
})
mkt["plugins"] = plugins
os.makedirs(os.path.dirname(m_path), exist_ok=True)
with open(m_path, "w") as f:
    json.dump(mkt, f, indent=2)
    f.write("\n")
PY
    echo "update   $base/marketplace.json"
  else
    echo "warning: python3 not found; $base/marketplace.json not updated" >&2
  fi
  echo "note     Codex local plugin registered at $base/marketplace.json (enable 'embed' via /plugins in Codex)"
}

mode=scan
walk
if [ "${#conflicts[@]}" -gt 0 ] && ask_overwrite_all; then
  overwrite=1
fi
mode=apply
walk

remove_old_copies
check_old_claude_rules
check_old_gemini_rules
install_claude_plugin
install_antigravity_plugin
install_gemini_plugin
install_codex_plugin

seed_index "$HOME/.agents/Knowledge/INDEX.md" "Embedded Knowledge Index"
seed_index "$HOME/.agents/Learning/INDEX.md" "Learning Topics"

GITEA_URL=http://localhost:3000
GITEA_IMAGE=gitea/gitea:28.2.0   # pinned; change on purpose, then update plugins_manage.json
GITEA_DEV_USER=Humphrey333   # the developer: reviewer, maintainer, owner of every repo

# True when tea has a login named Agent for user Agent on <url>.
has_agent_login() { # has_agent_login <url>
  tea login list -o csv 2>/dev/null | grep -q "^Agent,$1,[^,]*,Agent,"
}

# Gitea review flow (programming-discussion): warn only, never change Gitea or git config.
check_gitea() {
  if ! command -v tea >/dev/null 2>&1; then
    echo "warning: tea not found; install it for the Gitea review flow (README: Gitea setup (once))" >&2
    return 0
  fi
  if ! has_agent_login "$GITEA_URL"; then
    echo "warning: no tea login 'Agent' (user Agent) on $GITEA_URL (README: Gitea setup (once))" >&2
  fi
}

wait_enter() { # wait_enter <prompt>
  printf '%s [Enter] ' "$1"
  read -r _ || true
}

# --gitea: set up the review workspace. Automatic where possible; the developer
# does only what needs a browser (accounts, token, collaborators). Each step
# skips itself when already done. Agent writes the code, the developer reviews
# and owns every repo; the developer's token is never asked for.
setup_gitea() {
  echo "== gitea"
  if [ ! -t 0 ]; then
    echo "skip gitea setup: needs a terminal (run: bash install.sh --gitea)" >&2
    return 0
  fi

  # 1. tea, the Gitea CLI
  if command -v tea >/dev/null 2>&1; then
    echo "ok       tea already installed"
  elif command -v brew >/dev/null 2>&1; then
    brew install tea
  else
    echo "error: brew not found; install tea by hand (README: Gitea setup (once))" >&2
    return 1
  fi

  # 2. Gitea server in Docker, data kept in the gitea-data volume
  if ! command -v docker >/dev/null 2>&1; then
    echo "error: docker not found; install Docker and run again" >&2
    return 1
  fi
  case $(docker inspect -f '{{.State.Running}}' gitea 2>/dev/null || echo absent) in
    true)  echo "ok       container gitea already running" ;;
    false) docker start gitea >/dev/null || return 1
           echo "start    container gitea" ;;
    *)     docker run -d --name=gitea --restart unless-stopped \
             -p 3000:3000 -p 222:22 -v gitea-data:/data "$GITEA_IMAGE" >/dev/null || return 1
           echo "create   container gitea" ;;
  esac

  # 3. URL, typed by the developer
  local url
  read -r -p "Gitea URL [$GITEA_URL]: " url || true
  url=${url:-$GITEA_URL}
  url=${url%/}
  [ "$url" = "$GITEA_URL" ] ||
    echo "warning: the skills use $GITEA_URL; with $url they will not find Gitea" >&2
  local i
  for i in $(seq 60); do
    curl -fsS "$url/api/v1/version" >/dev/null 2>&1 && break
    [ "$i" -eq 60 ] && { echo "error: Gitea does not answer at $url" >&2; return 1; }
    sleep 1
  done
  echo "ok       Gitea answers at $url"

  # 4. Developer's own account (reviewer, maintainer, owner of every repo)
  echo
  echo "Your account ($GITEA_DEV_USER, reviewer and maintainer):"
  echo "  1. Open $url in a browser."
  echo "  2. First start only: finish the install page (defaults are fine), then"
  echo "     register your own account. The first account becomes the admin."
  wait_enter "Done?"
  local user
  while :; do
    read -r -p "Your Gitea username [$GITEA_DEV_USER]: " user || return 1
    user=${user:-$GITEA_DEV_USER}
    [ -n "$user" ] && curl -fsS "$url/api/v1/users/$user" >/dev/null 2>&1 && break
    echo "no user '$user' at $url, try again" >&2
  done
  echo "ok       user $user"

  # 5. Agent account and its token (Agent writes the code)
  if has_agent_login "$url"; then
    echo "ok       tea login Agent already set"
  else
    echo
    echo "Agent account (the agent's own user; it writes the code, you review):"
    echo "  1. As $user: Site Administration -> User Accounts -> Create User Account,"
    echo "     username Agent."
    echo "  2. Log out, log in as Agent once and set its password."
    echo "  3. As Agent: Settings -> Applications -> Generate New Token, scopes:"
    echo "     repository read/write, user read, issue read/write. Copy the token."
    wait_enter "Done?"
    local token
    while :; do
      read -r -s -p "Paste Agent's token (hidden): " token || return 1
      echo
      [ -n "$token" ] || continue
      tea login delete Agent >/dev/null 2>&1 || true
      if tea login add --name Agent --url "$url" --token "$token" >/dev/null &&
         has_agent_login "$url"; then
        break
      fi
      echo "tea login failed (token for user Agent?), try again" >&2
    done
    token=
    echo "ok       tea login Agent"
  fi

  # 6. Agent as Write collaborator on repos the developer already owns.
  # New repos need nothing here: Agent creates them at the project's first
  # init and transfers them to the developer (programming-discussion).
  echo
  local repos r
  read -r -p "Your existing repos for Agent to work on (space separated, blank = none): " repos || true
  [ -n "$repos" ] || return 0
  echo "For each repo: Repo -> Settings -> Collaborators -> add Agent, permission Write."
  wait_enter "Done?"
  for r in $repos; do
    if tea api --login Agent "repos/$user/$r" 2>/dev/null | grep -q '"push": *true'; then
      echo "ok       Agent can push to $user/$r"
    else
      echo "warning: Agent cannot push to $user/$r; add it as Write collaborator" >&2
    fi
  done
}

if [ "$gitea" -eq 1 ]; then
  setup_gitea || echo "gitea setup stopped; fix the error above and run: bash install.sh --gitea" >&2
else
  check_gitea
fi

echo "installed=$n_inst same=$n_same skipped=$n_skip overwritten=$n_over"
echo "Restart your agent sessions to load the changes."
