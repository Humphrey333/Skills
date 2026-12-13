#!/usr/bin/env python3
"""Read-only keyless web-search MCP server over stdio (JSON-RPC 2.0).

Exposes one tool: `web_search(query, limit=5, site=None)`.
Uses DuckDuckGo Lite (`https://lite.duckduckgo.com/lite/`) by default with zero
external dependencies (Python 3 stdlib only), or a local SearXNG instance when
`SEARXNG_URL` is set in the environment.
"""
from html.parser import HTMLParser
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

SERVER_INFO = {"name": "web-search", "version": "1.0.0"}
DEFAULT_PROTOCOL_VERSION = "2024-11-05"
DDG_LITE_URL = "https://lite.duckduckgo.com/lite/"
DEFAULT_TIMEOUT = 15
DEFAULT_LIMIT = 5
MAX_LIMIT = 20
USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0"
_SITE_RE = re.compile(r"^[A-Za-z0-9.-]+$")

TOOL_SPEC = {
    "name": "web_search",
    "description": (
        "Search the web without API keys (DuckDuckGo Lite, or SearXNG when "
        "SEARXNG_URL is set). Read-only; returns result titles, URLs, and snippets."
    ),
    "inputSchema": {
        "type": "object",
        "properties": {
            "query": {
                "type": "string",
                "description": "Search query string.",
            },
            "limit": {
                "type": "integer",
                "description": f"Maximum number of results to return (1-{MAX_LIMIT}, default {DEFAULT_LIMIT}).",
                "minimum": 1,
                "maximum": MAX_LIMIT,
                "default": DEFAULT_LIMIT,
            },
            "site": {
                "type": "string",
                "description": "Optional domain to restrict results to (e.g. 'kernel.org').",
            },
        },
        "required": ["query"],
        "additionalProperties": False,
    },
    "annotations": {
        "readOnlyHint": True,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": True,
    },
}


def unwrap_ddg_url(href):
    """Return a clean http(s) URL from a DuckDuckGo Lite href, or '' if unusable."""
    if not href:
        return ""
    href = href.strip()
    if href.startswith("//"):
        href = "https:" + href
    parsed = urllib.parse.urlparse(href)
    if parsed.netloc.endswith("duckduckgo.com") and parsed.path.startswith("/l/"):
        qs = urllib.parse.parse_qs(parsed.query)
        target = (qs.get("uddg") or [""])[0].strip()
        if not target:
            return ""
        href = target
        parsed = urllib.parse.urlparse(href)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return ""
    return href


class _DdgLiteParser(HTMLParser):
    """Extract (title, url, snippet) tuples from DuckDuckGo Lite HTML."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.results = []
        self._in_link = False
        self._in_snippet = False
        self._href = ""
        self._buf = []

    @staticmethod
    def _classes(attrs):
        for k, v in attrs:
            if k == "class" and v:
                return set(v.split())
        return set()

    def handle_starttag(self, tag, attrs):
        classes = self._classes(attrs)
        if tag == "a" and "result-link" in classes:
            self._in_link = True
            self._href = dict(attrs).get("href", "")
            self._buf = []
        elif tag == "td" and "result-snippet" in classes:
            self._in_snippet = True
            self._buf = []

    def handle_endtag(self, tag):
        if tag == "a" and self._in_link:
            self._in_link = False
            title = " ".join("".join(self._buf).split())
            url = unwrap_ddg_url(self._href)
            if url and title:
                self.results.append({"title": title, "url": url, "snippet": ""})
            self._href = ""
            self._buf = []
        elif tag == "td" and self._in_snippet:
            self._in_snippet = False
            snippet = " ".join("".join(self._buf).split())
            if self.results and not self.results[-1]["snippet"]:
                self.results[-1]["snippet"] = snippet
            self._buf = []

    def handle_data(self, data):
        if self._in_link or self._in_snippet:
            self._buf.append(data)


def parse_ddg_lite(html_text, limit=DEFAULT_LIMIT):
    """Parse DuckDuckGo Lite HTML into up to `limit` unique-URL result dicts."""
    parser = _DdgLiteParser()
    parser.feed(html_text)
    parser.close()
    seen = set()
    out = []
    for item in parser.results:
        if item["url"] in seen:
            continue
        seen.add(item["url"])
        out.append(item)
        if len(out) >= limit:
            break
    return out


def build_query(query, site=None):
    """Combine query and optional site domain filter."""
    q = (query or "").strip()
    if not q:
        raise ValueError("query must be a non-empty string")
    if site is not None:
        s = site.strip().lower()
        if s.startswith("http://") or s.startswith("https://"):
            s = urllib.parse.urlparse(s).netloc.lower()
        s = s.strip("/")
        if s:
            if not _SITE_RE.match(s) or "." not in s:
                raise ValueError(f"invalid site domain: {site!r}")
            if f"site:{s}" not in q.lower():
                q = f"site:{s} {q}"
    return q


def search_ddg_lite(query, limit=DEFAULT_LIMIT, timeout=DEFAULT_TIMEOUT):
    """Run a search against DuckDuckGo Lite and return a list of result dicts."""
    params = urllib.parse.urlencode({"q": query})
    url = f"{DDG_LITE_URL}?{params}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "text/html,application/xhtml+xml",
            "Accept-Language": "en-US,en;q=0.9",
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            status = getattr(resp, "status", 200)
            body = resp.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"DuckDuckGo Lite returned HTTP {exc.code}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"DuckDuckGo Lite request failed: {exc.reason}") from exc
    if status == 202:
        raise RuntimeError("DuckDuckGo Lite rate-limited or challenged the request (HTTP 202)")
    if status != 200:
        raise RuntimeError(f"DuckDuckGo Lite returned HTTP {status}")
    return parse_ddg_lite(body, limit=limit)


def search_searxng(base_url, query, limit=DEFAULT_LIMIT, timeout=DEFAULT_TIMEOUT):
    """Run a search against a configured SearXNG JSON endpoint."""
    base = base_url.rstrip("/")
    params = urllib.parse.urlencode({"q": query, "format": "json"})
    url = f"{base}/search?{params}"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": USER_AGENT, "Accept": "application/json"},
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            payload = json.loads(resp.read().decode("utf-8", errors="replace"))
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"SearXNG returned HTTP {exc.code}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"SearXNG request failed: {exc.reason}") from exc
    except json.JSONDecodeError as exc:
        raise RuntimeError("SearXNG did not return valid JSON") from exc

    out = []
    seen = set()
    for item in payload.get("results") or []:
        href = (item.get("url") or "").strip()
        title = " ".join((item.get("title") or "").split())
        snippet = " ".join((item.get("content") or "").split())
        parsed = urllib.parse.urlparse(href)
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            continue
        if href in seen:
            continue
        seen.add(href)
        out.append({"title": title or href, "url": href, "snippet": snippet})
        if len(out) >= limit:
            break
    return out


def run_search(query, limit=DEFAULT_LIMIT, site=None, timeout=DEFAULT_TIMEOUT):
    """Execute a search using SEARXNG_URL if configured, else DuckDuckGo Lite."""
    full_query = build_query(query, site=site)
    searx = os.environ.get("SEARXNG_URL", "").strip()
    if searx:
        return search_searxng(searx, full_query, limit=limit, timeout=timeout)
    return search_ddg_lite(full_query, limit=limit, timeout=timeout)


def format_results(query, results):
    """Format search results as concise plain text / Markdown for an LLM."""
    if not results:
        return f"No results found for: {query}"
    lines = [f"Search results for: {query}", ""]
    for idx, item in enumerate(results, 1):
        lines.append(f"{idx}. {item['title']}")
        lines.append(f"   URL: {item['url']}")
        if item.get("snippet"):
            lines.append(f"   {item['snippet']}")
    return "\n".join(lines)


def _rpc_result(msg_id, result):
    return {"jsonrpc": "2.0", "id": msg_id, "result": result}


def _rpc_error(msg_id, code, message):
    return {"jsonrpc": "2.0", "id": msg_id, "error": {"code": code, "message": message}}


def handle_request(msg, search_fn=run_search):
    """Handle one parsed JSON-RPC message. Returns response dict, or None for notifications."""
    if not isinstance(msg, dict):
        return _rpc_error(None, -32600, "Invalid Request")
    msg_id = msg.get("id")
    method = msg.get("method")
    params = msg.get("params") or {}

    if not isinstance(method, str):
        return _rpc_error(msg_id, -32600, "Invalid Request")

    # Notifications have no id and expect no reply.
    if msg_id is None:
        return None

    if method == "initialize":
        proto = params.get("protocolVersion")
        if not isinstance(proto, str) or not proto:
            proto = DEFAULT_PROTOCOL_VERSION
        return _rpc_result(msg_id, {
            "protocolVersion": proto,
            "capabilities": {"tools": {}},
            "serverInfo": SERVER_INFO,
        })

    if method == "ping":
        return _rpc_result(msg_id, {})

    if method == "tools/list":
        return _rpc_result(msg_id, {"tools": [TOOL_SPEC]})

    if method == "tools/call":
        name = params.get("name")
        args = params.get("arguments") or {}
        if name != TOOL_SPEC["name"]:
            return _rpc_error(msg_id, -32602, f"Unknown tool: {name}")
        if not isinstance(args, dict):
            return _rpc_error(msg_id, -32602, "Tool arguments must be an object")

        query = args.get("query")
        if not isinstance(query, str) or not query.strip():
            return _rpc_result(msg_id, {
                "content": [{"type": "text", "text": "error: query must be a non-empty string"}],
                "isError": True,
            })

        raw_limit = args.get("limit", DEFAULT_LIMIT)
        if isinstance(raw_limit, bool) or not isinstance(raw_limit, int):
            return _rpc_result(msg_id, {
                "content": [{"type": "text", "text": "error: limit must be an integer"}],
                "isError": True,
            })
        limit = max(1, min(MAX_LIMIT, raw_limit))

        site = args.get("site")
        if site is not None and not isinstance(site, str):
            return _rpc_result(msg_id, {
                "content": [{"type": "text", "text": "error: site must be a string"}],
                "isError": True,
            })

        try:
            results = search_fn(query, limit=limit, site=site)
        except Exception as exc:
            return _rpc_result(msg_id, {
                "content": [{"type": "text", "text": f"error: {exc}"}],
                "isError": True,
            })

        return _rpc_result(msg_id, {
            "content": [{"type": "text", "text": format_results(query.strip(), results)}],
            "isError": False,
        })

    return _rpc_error(msg_id, -32601, f"Method not found: {method}")


def main():
    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except json.JSONDecodeError:
            resp = _rpc_error(None, -32700, "Parse error")
        else:
            resp = handle_request(msg)
        if resp is not None:
            sys.stdout.write(json.dumps(resp) + "\n")
            sys.stdout.flush()


if __name__ == "__main__":
    main()
