#!/usr/bin/env bash
# Starts the pinned firecrawl-mcp stdio server for any agent plugin (Claude Code,
# Antigravity, Gemini CLI, Codex). Reads FIRECRAWL_API_KEY from the environment,
# else from ~/.agents/secrets/firecrawl.key (mode 0600, written by AgentMD/init.sh).
# Never prints the key.
set -euo pipefail

FIRECRAWL_MCP_VERSION=3.41.0
KEY_FILE="${FIRECRAWL_KEY_FILE:-$HOME/.agents/secrets/firecrawl.key}"

if [ -z "${FIRECRAWL_API_KEY:-}" ] && [ -f "$KEY_FILE" ]; then
  FIRECRAWL_API_KEY=$(tr -d '\r\n' < "$KEY_FILE")
  export FIRECRAWL_API_KEY
fi

if [ -z "${FIRECRAWL_API_KEY:-}" ]; then
  echo "error: FIRECRAWL_API_KEY not set and $KEY_FILE missing (run: bash AgentMD/init.sh)" >&2
  exit 1
fi

exec npx -y "firecrawl-mcp@$FIRECRAWL_MCP_VERSION"
