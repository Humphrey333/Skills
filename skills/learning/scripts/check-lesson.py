#!/usr/bin/env python3
"""Check a learning topic's day pages before they are handed to the developer.

    python3 check-lesson.py <topic-dir>

Reads every <topic-dir>/Day<N>_<title-slug>.html written from templates/lesson.html and checks:
- no @PLACEHOLDER@ is left, and no script, font, style or image comes from the web;
- the days list (@DAYS_JSON@) is the same in every page, runs 1..N, starts with an intro and
  ends with a summary, and names each page by the file name its title gives;
- each embedded bank follows references/bank-format.md (fields, ids, draw, the 40% rule,
  no option letters in "why"); a read day holds only day, title and read;
- each page has the sections its kind needs (references/lesson-format.md), every
  <span class="cite">[n, ...]</span> points to a References entry and every entry is cited,
  a core day's "In a real project" links a web page, and every image is on disk in images/.

Exit 0 and one "ok" line per page when all pass; exit 1 with one line per problem otherwise.
Part of the learning skill; not copied into topic folders.
"""

import json
import re
import sys
from collections import Counter
from pathlib import Path

SECTIONS = ("basic", "medium", "traps")
LETTERS = ("A", "B", "C", "D")
KINDS = ("intro", "core", "summary")
MAX_LONGEST_PERCENT = 40   # a bank where the right option is longest more often than this is a giveaway
LETTER_IN_WHY = re.compile(r"\b(?:[A-D]:|[A-D] (?:is|are|was)\b|[Oo]ption [A-D]\b)")
REQUIRED = {
    "intro": ("what-you-will-learn", "where-it-is-used", "what-you-need-first", "how-the-days-build", "references"),
    "core": ("purpose", "on-the-diagram", "rules", "best-practices", "in-a-real-project", "traps",
             "check-yourself", "references"),
    "summary": ("what-you-learned", "rules-to-remember", "best-practices", "where-to-go-next", "references"),
}
PAGE_NAME = re.compile(r"Day(\d+)_[a-z0-9-]+\.html")


class CheckError(Exception):
    """One problem in the topic folder; printed as one line."""


def page_name(day, title):
    """Day<N>_<title-slug>.html: the title in lower case, other characters as '-', at most 40."""
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:40].strip("-")
    return f"Day{day}_{slug}.html"


def validate_bank(bank, day, title, kind, name):
    """Raise CheckError when the embedded bank breaks references/bank-format.md."""
    def fail(why):
        raise CheckError(f"{name}: bank: {why}")

    if not isinstance(bank, dict) or bank.get("day") != day:
        fail(f'"day" must be {day}')
    if bank.get("title") != title:
        fail(f'"title" must equal the days list title "{title}"')
    if kind != "core":
        if bank != {"day": day, "title": title, "read": True}:
            fail(f'an {kind} day has no exam: the bank is exactly {{"day", "title", "read": true}}')
        return
    if "read" in bank:
        fail('a core day has an exam; remove "read"')
    draw = bank.get("draw")
    if (not isinstance(draw, dict) or set(draw) != set(SECTIONS)
            or not all(isinstance(draw[s], int) and draw[s] >= 0 for s in SECTIONS)
            or sum(draw.values()) == 0):
        fail('"draw" needs a count >= 0 for basic, medium and traps, not all zero')
    questions = bank.get("questions")
    if not isinstance(questions, list) or not questions:
        fail('"questions" is missing or empty')

    seen = set()
    per_section = Counter()
    longest = 0
    for i, q in enumerate(questions, 1):
        if not isinstance(q, dict):
            fail(f"question {i} is not an object")
        where = f"question {i} ({q.get('id', 'no id')})"
        for field in ("id", "section", "question", "answer", "source", "why"):
            if not isinstance(q.get(field), str) or not q[field].strip():
                fail(f'{where}: "{field}" is missing or empty')
        if not re.fullmatch(rf"d{day}-[bmt]\d\d", q["id"]):
            fail(f'{where}: id must look like d{day}-b01, d{day}-m03, d{day}-t06')
        if q["id"] in seen:
            fail(f"{where}: duplicate id")
        seen.add(q["id"])
        if q["section"] not in SECTIONS:
            fail(f'{where}: section must be one of {", ".join(SECTIONS)}')
        options = q.get("options")
        if (not isinstance(options, dict) or set(options) != set(LETTERS)
                or not all(isinstance(v, str) and v.strip() for v in options.values())):
            fail(f'{where}: "options" needs non-empty A, B, C and D')
        if q["answer"] not in LETTERS:
            fail(f'{where}: "answer" must be one of A-D')
        if "code" in q and not (isinstance(q["code"], str) and q["code"].strip()):
            fail(f'{where}: "code" must be non-empty text')
        if LETTER_IN_WHY.search(q["why"]):
            fail(f'{where}: "why" names an option by letter; the page shuffles letters, so name it by its text')
        lengths = sorted(len(v) for v in options.values())
        if len(options[q["answer"]]) == lengths[-1] and lengths[-1] > lengths[-2]:
            longest += 1
        per_section[q["section"]] += 1
    for s in SECTIONS:
        if per_section[s] < draw[s]:
            fail(f"{s}: draw asks for {draw[s]} questions but the bank has {per_section[s]}")
    if longest * 100 > MAX_LONGEST_PERCENT * len(questions):
        fail(f"the right answer is the strictly longest option in {longest} of {len(questions)} questions "
             f"(limit {MAX_LONGEST_PERCENT}%); rewrite the distractors to match its length")


def json_block(html, block_id, name):
    m = re.search(rf'<script type="application/json" id="{block_id}">(.*?)</script>', html, re.S)
    if not m:
        raise CheckError(f'{name}: no <script type="application/json" id="{block_id}"> block')
    try:
        return json.loads(m.group(1))
    except json.JSONDecodeError as e:
        raise CheckError(f"{name}: {block_id}: not valid JSON ({e})")


def check_body(root, name, kind, html):
    """Problems in the lesson body: sections, citations, links, images. Returns a list of lines."""
    problems = []
    m = re.search(r'<article id="lesson">(.*)</article>', html, re.S)
    if not m:
        return [f'{name}: no <article id="lesson"> body']
    body = m.group(1)
    if "<script" in body.lower():
        problems.append(f"{name}: the lesson body has a <script>; lessons are static")
    ids = re.findall(r'<section id="([a-z0-9-]+)"', body)
    for sec in REQUIRED[kind]:
        if sec not in ids:
            problems.append(f'{name}: missing <section id="{sec}"> for a {kind} day')
    refs_m = re.search(r'<section id="references">(.*?)</section>', body, re.S)
    refs = re.findall(r"<li\b", refs_m.group(1)) if refs_m else []
    cited = set()
    taught = re.sub(r'<section id="references">.*?</section>', "", body, flags=re.S)
    for marker in re.findall(r'<span class="cite">\[([^\]]*)\]</span>', taught):
        for part in marker.split(";"):
            n = re.match(r"\s*(\d+)\b", part)
            if not n:
                problems.append(f"{name}: citation [{marker}] does not start with a reference number")
                continue
            cited.add(int(n.group(1)))
    if not cited:
        problems.append(f'{name}: no <span class="cite">[n, ...]</span> markers')
    for n in sorted(cited):
        if not 1 <= n <= len(refs):
            problems.append(f"{name}: [{n}] has no References entry (the list has {len(refs)})")
    for n in range(1, len(refs) + 1):
        if n not in cited:
            problems.append(f"{name}: References entry {n} is never cited")
    if kind == "core":
        rp = re.search(r'<section id="in-a-real-project">(.*?)</section>', body, re.S)
        if rp and not re.search(r'href="https?://', rp.group(1)):
            problems.append(f'{name}: "In a real project" links no public project page')
    for src in re.findall(r'<img\b[^>]*\bsrc="([^"]*)"', body):
        if not src.startswith("images/") or ".." in src:
            problems.append(f"{name}: image {src} is not under images/")
        elif not (root / src).is_file():
            problems.append(f"{name}: image {src} is not on disk")
    return problems


def check_topic(root):
    """Return (problems, ok lines) for every day page in root."""
    pages = sorted(p for p in root.glob("Day*.html") if PAGE_NAME.fullmatch(p.name))
    if not pages:
        return [f"no Day<N>_<title-slug>.html pages in {root}"], []
    problems, oks = [], []
    days_ref = None
    for path in pages:
        name = path.name
        html = path.read_text(encoding="utf-8")
        try:
            left = sorted(set(re.findall(r"@[A-Z_]+@", html)))
            if left:
                raise CheckError(f"{name}: placeholders left: {' '.join(left)}")
            if re.search(r'<(?:script|link|img|iframe)\b[^>]*\b(?:src|href)="(?:https?:)?//', html) or "@import" in html:
                raise CheckError(f"{name}: loads something from the web; pages are self-contained")
            if len(re.findall(r"<script\b", html)) != 3:
                raise CheckError(f"{name}: has a <script> the template does not; lessons are static")
            days = json_block(html, "days-data", name)
            if days_ref is None:
                days_ref = days
                check_days(root, days)
            elif days != days_ref:
                raise CheckError(f"{name}: its days list differs from {pages[0].name}; write the same list into every page")
            day = int(PAGE_NAME.fullmatch(name).group(1))
            entry = next((d for d in days if d["day"] == day), None)
            if entry is None or entry["file"] != name:
                raise CheckError(f"{name}: the days list does not name this page for day {day}")
            bank = json_block(html, "bank", name)
            validate_bank(bank, day, entry["title"], entry["kind"], name)
            body_problems = check_body(root, name, entry["kind"], html)
            if body_problems:
                problems += body_problems
                continue
            exam = f", exam {len(bank['questions'])} questions" if entry["kind"] == "core" else ", no exam"
            oks.append(f"ok {name} ({entry['kind']}{exam})")
        except CheckError as e:
            problems.append(str(e))
    return problems, oks


def check_days(root, days):
    if not isinstance(days, list) or not days:
        raise CheckError("days list is empty")
    for i, d in enumerate(days, 1):
        if not isinstance(d, dict) or set(d) != {"day", "title", "kind", "file"}:
            raise CheckError(f'days list entry {i}: needs exactly "day", "title", "kind", "file"')
        if d["day"] != i:
            raise CheckError(f"days list: days must run 1..N in order, entry {i} is day {d['day']}")
        if d["kind"] not in KINDS:
            raise CheckError(f"days list: day {i} kind must be one of {', '.join(KINDS)}")
        if d["file"] is None:
            continue
        if d["file"] != page_name(i, d["title"]):
            raise CheckError(f"days list: day {i} file must be {page_name(i, d['title'])}")
        if not (root / d["file"]).is_file():
            raise CheckError(f"days list: day {i} names {d['file']}, which is not on disk")
    if days[0]["kind"] != "intro" or days[-1]["kind"] != "summary":
        raise CheckError("days list: the first day is the intro and the last the summary")
    if any(d["kind"] != "core" for d in days[1:-1]):
        raise CheckError("days list: every day between the intro and the summary is a core day")


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    if len(argv) != 1:
        print(__doc__.split("\n\n")[1], file=sys.stderr)
        return 2
    root = Path(argv[0])
    problems, oks = check_topic(root)
    for line in oks:
        print(line)
    for line in problems:
        print(f"error: {line}")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
