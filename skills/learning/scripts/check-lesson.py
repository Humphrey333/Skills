#!/usr/bin/env python3
"""Check a learning topic's index.html before it is handed to the developer.

    python3 check-lesson.py <topic-dir>

Reads <topic-dir>/index.html written from templates/lesson.html and checks:
- no @PLACEHOLDER@ is left, and no script, font, style or image comes from the web;
- the days list (@DAYS_JSON@) runs 1..N, starts with an intro and ends with a summary;
- each ready day has a matching embedded bank following references/bank-format.md
  (fields, ids d<N>-q<NN>, integer draw, no basic/medium/traps split, the 40% rule,
  no option letters in "why" in English or Vietnamese; a read day holds only day, title and read);
- each ready day has an <article class="day-lesson" data-day="N"> with the sections
  its kind needs (id="d<N>-<sec>", references/lesson-format.md), every
  <span class="cite">[n, ...]</span> points to that day's References entry and every
  entry is cited, a core day's in-a-real-project links a web page (unless marked
  data-source="our-code"), every image is on disk in images/, inline <svg> diagrams sit
  in <figure class="diagram"> with viewBox and cited <figcaption>, every .term-box has
  Là gì / Làm gì / Giải quyết vấn đề gì with a citation, and every core day includes at
  least one visual <figure> and one .term-box.

Exit 0 and one "ok" line per day when all pass; exit 1 with one line per problem otherwise.
Part of the learning skill; not copied into topic folders.
"""

import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

LETTERS = ("A", "B", "C", "D")
KINDS = ("intro", "core", "summary")
MAX_LONGEST_PERCENT = 40   # a bank where the right option is longest more often than this is a giveaway
LETTER_IN_WHY = re.compile(
    r"\b(?:[A-D]:|[A-D] (?:is|are|was|là|đúng|sai)\b|"
    r"(?:[Oo]ption|[Đđ]áp án|[Ll]ựa chọn|[Pp]hương án|[Cc]âu) [A-D]\b)"
)
TERM_BOX_LABELS = ("là gì", "làm gì", "giải quyết vấn đề gì")
REQUIRED = {
    "intro": ("what-you-will-learn", "where-it-is-used", "what-you-need-first", "how-the-days-build", "references"),
    "core": ("purpose", "on-the-diagram", "rules", "best-practices", "in-a-real-project", "traps",
             "check-yourself", "references"),
    "summary": ("what-you-learned", "rules-to-remember", "best-practices", "where-to-go-next", "references"),
}


class CheckError(Exception):
    """One problem in the topic folder; printed as one line."""


def validate_bank(bank, day, title, kind, label):
    """Raise CheckError when an embedded day bank breaks references/bank-format.md."""
    def fail(why):
        raise CheckError(f"{label}: bank: {why}")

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
    if isinstance(draw, bool) or not isinstance(draw, int) or draw < 1:
        fail('"draw" must be an integer >= 1')
    questions = bank.get("questions")
    if not isinstance(questions, list) or not questions:
        fail('"questions" is missing or empty')

    seen = set()
    longest = 0
    for i, q in enumerate(questions, 1):
        if not isinstance(q, dict):
            fail(f"question {i} is not an object")
        where = f"question {i} ({q.get('id', 'no id')})"
        if "section" in q:
            fail(f'{where}: remove "section"; exams test main points in one flat list')
        for field in ("id", "question", "answer", "source", "why"):
            if not isinstance(q.get(field), str) or not q[field].strip():
                fail(f'{where}: "{field}" is missing or empty')
        if not re.fullmatch(rf"d{day}-q\d\d+", q["id"]):
            fail(f'{where}: id must look like d{day}-q01, d{day}-q02')
        if q["id"] in seen:
            fail(f"{where}: duplicate id")
        seen.add(q["id"])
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
    if len(questions) < draw:
        fail(f"draw asks for {draw} questions but the bank has {len(questions)}")
    if longest * 100 > MAX_LONGEST_PERCENT * len(questions):
        fail(f"the right answer is the strictly longest option in {longest} of {len(questions)} questions "
             f"(limit {MAX_LONGEST_PERCENT}%); rewrite the distractors to match its length")


def json_block(html, block_id, name):
    """Extract and parse a <script type="application/json" id="..."> block from HTML."""
    m = re.search(rf'<script type="application/json" id="{block_id}">(.*?)</script>', html, re.S)
    if not m:
        raise CheckError(f'{name}: no <script type="application/json" id="{block_id}"> block')
    try:
        return json.loads(m.group(1))
    except json.JSONDecodeError as e:
        raise CheckError(f"{name}: {block_id}: not valid JSON ({e})")


def extract_articles(html, name):
    """Return {day: inner_html} for every <article class="day-lesson" data-day="N"> in #lessons."""
    m = re.search(r'<div id="lessons">(.*?)</div>\s*<section id="exam"', html, re.S)
    if not m:
        raise CheckError(f'{name}: no <div id="lessons"> container before <section id="exam">')
    container = m.group(1)
    if "<script" in container.lower():
        raise CheckError(f"{name}: the lesson body has a <script>; lessons are static")
    articles = {}
    for art in re.finditer(
        r'<article\b(?=[^>]*\bclass="day-lesson")(?=[^>]*\bdata-day="(\d+)")[^>]*>(.*?)</article>',
        container,
        re.S,
    ):
        day = int(art.group(1))
        if day in articles:
            raise CheckError(f"{name}: duplicate <article class=\"day-lesson\" data-day=\"{day}\">")
        articles[day] = art.group(2)
    return articles


class BodyScanner(HTMLParser):
    """Inspect <figure>, inline <svg>, and .term-box blocks inside one day's taught lesson body."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.figures = []
        self.orphan_svgs = 0
        self.term_boxes = []
        self._fig = None
        self._in_figcaption = False
        self._box = None
        self._box_depth = 0

    def handle_starttag(self, tag, attrs):
        t = tag.lower()
        adict = {k.lower(): (v or "") for k, v in attrs}
        classes = set(adict.get("class", "").split())

        if t == "figure":
            self._fig = {
                "diagram": "diagram" in classes,
                "has_img": False,
                "svgs": [],
                "figcaption_cite": False,
            }
            self.figures.append(self._fig)
        elif t == "figcaption" and self._fig is not None:
            self._in_figcaption = True
        elif t == "img" and self._fig is not None:
            self._fig["has_img"] = True
        elif t == "svg":
            has_viewbox = bool(adict.get("viewbox", "").strip())
            if self._fig is not None:
                self._fig["svgs"].append({"has_viewbox": has_viewbox})
            else:
                self.orphan_svgs += 1

        if self._box is not None:
            if t in ("div", "aside"):
                self._box_depth += 1
        elif t in ("div", "aside") and "term-box" in classes:
            self._box = {"text": [], "has_cite": False}
            self._box_depth = 1
            self.term_boxes.append(self._box)

        if t == "span" and "cite" in classes:
            if self._in_figcaption and self._fig is not None:
                self._fig["figcaption_cite"] = True
            if self._box is not None:
                self._box["has_cite"] = True

    def handle_endtag(self, tag):
        t = tag.lower()
        if t == "figcaption":
            self._in_figcaption = False
        elif t == "figure":
            self._fig = None
            self._in_figcaption = False
        if self._box is not None and t in ("div", "aside"):
            self._box_depth -= 1
            if self._box_depth <= 0:
                self._box = None
                self._box_depth = 0

    def handle_data(self, data):
        if self._box is not None:
            self._box["text"].append(data)


def check_day_body(root, day, kind, body, label):
    """Check one day's article body: sections, citations, links, images, SVG diagrams, term boxes."""
    problems = []
    ids = re.findall(r'<section id="([a-z0-9-]+)"', body)
    prefix = f"d{day}-"
    for sec in REQUIRED[kind]:
        expected = f"{prefix}{sec}"
        if expected not in ids:
            problems.append(f'{label}: missing <section id="{expected}"> for a {kind} day')
    ref_id = f"{prefix}references"
    refs_m = re.search(rf'<section id="{ref_id}">(.*?)</section>', body, re.S)
    refs = re.findall(r"<li\b", refs_m.group(1)) if refs_m else []
    cited = set()
    taught = re.sub(rf'<section id="{ref_id}">.*?</section>', "", body, flags=re.S)
    for marker in re.findall(r'<span class="cite">\[([^\]]*)\]</span>', taught):
        for part in marker.split(";"):
            n = re.match(r"\s*(\d+)\b", part)
            if not n:
                problems.append(f"{label}: citation [{marker}] does not start with a reference number")
                continue
            cited.add(int(n.group(1)))
    if not cited:
        problems.append(f'{label}: no <span class="cite">[n, ...]</span> markers')
    for n in sorted(cited):
        if not 1 <= n <= len(refs):
            problems.append(f"{label}: [{n}] has no References entry (the list has {len(refs)})")
    for n in range(1, len(refs) + 1):
        if n not in cited:
            problems.append(f"{label}: References entry {n} is never cited")
    if kind == "core":
        rp_id = f"{prefix}in-a-real-project"
        rp = re.search(rf'<section id="{rp_id}"([^>]*)>(.*?)</section>', body, re.S)
        if rp and 'data-source="our-code"' not in rp.group(1) and not re.search(r'href="https?://', rp.group(2)):
            problems.append(f'{label}: "In a real project" links no public project page')
    for src in re.findall(r'<img\b[^>]*\bsrc="([^"]*)"', body):
        if not src.startswith("images/") or ".." in src:
            problems.append(f"{label}: image {src} is not under images/")
        elif not (root / src).is_file():
            problems.append(f"{label}: image {src} is not on disk")

    scanner = BodyScanner()
    scanner.feed(taught)
    if scanner.orphan_svgs:
        problems.append(f'{label}: inline <svg> must sit inside <figure class="diagram">')
    visual_figures = 0
    for idx, fig in enumerate(scanner.figures, 1):
        if fig["has_img"] or fig["svgs"]:
            visual_figures += 1
        if fig["svgs"]:
            if not fig["diagram"]:
                problems.append(f'{label}: figure {idx} with <svg> must use <figure class="diagram">')
            if any(not s["has_viewbox"] for s in fig["svgs"]):
                problems.append(f"{label}: figure {idx} inline <svg> is missing a viewBox attribute")
            if not fig["figcaption_cite"]:
                problems.append(f'{label}: figure {idx} inline <svg> needs a <figcaption> with <span class="cite">')
    for idx, box in enumerate(scanner.term_boxes, 1):
        txt = " ".join(box["text"]).lower()
        missing_labels = [lbl for lbl in TERM_BOX_LABELS if lbl not in txt]
        if missing_labels:
            problems.append(f'{label}: term-box {idx} is missing required label(s): {", ".join(missing_labels)}')
        if not box["has_cite"]:
            problems.append(f'{label}: term-box {idx} has no <span class="cite"> marker')
    if kind == "core":
        if visual_figures == 0:
            problems.append(f'{label}: core day needs at least one visual <figure> (inline <svg> diagram or cropped book <img>)')
        if not scanner.term_boxes:
            problems.append(f'{label}: core day needs at least one <div class="term-box"> explaining a key term')
    return problems


def check_days(days):
    """Validate the @DAYS_JSON@ list shape and ordering."""
    if not isinstance(days, list) or not days:
        raise CheckError("days list is empty")
    for i, d in enumerate(days, 1):
        if not isinstance(d, dict) or set(d) != {"day", "title", "kind", "ready"}:
            raise CheckError(f'days list entry {i}: needs exactly "day", "title", "kind", "ready"')
        if d["day"] != i:
            raise CheckError(f"days list: days must run 1..N in order, entry {i} is day {d['day']}")
        if not isinstance(d["title"], str) or not d["title"].strip():
            raise CheckError(f"days list: day {i} title must be non-empty text")
        if d["kind"] not in KINDS:
            raise CheckError(f"days list: day {i} kind must be one of {', '.join(KINDS)}")
        if not isinstance(d["ready"], bool):
            raise CheckError(f'days list: day {i} "ready" must be true or false')
    if days[0]["kind"] != "intro" or days[-1]["kind"] != "summary":
        raise CheckError("days list: the first day is the intro and the last the summary")
    if any(d["kind"] != "core" for d in days[1:-1]):
        raise CheckError("days list: every day between the intro and the summary is a core day")


def check_topic(root):
    """Return (problems, ok lines) for <root>/index.html."""
    path = root / "index.html"
    if not path.is_file():
        return [f"no index.html in {root}"], []
    name = path.name
    html = path.read_text(encoding="utf-8")
    problems, oks = [], []
    try:
        left = sorted(set(re.findall(r"@[A-Z_]+@", html)))
        if left:
            raise CheckError(f"{name}: placeholders left: {' '.join(left)}")
        if re.search(r'<(?:script|link|img|iframe|image)\b[^>]*\b(?:src|href|xlink:href)="(?:https?:)?//', html) or "@import" in html:
            raise CheckError(f"{name}: loads something from the web; pages are self-contained")
        if len(re.findall(r"<script\b", html)) != 3:
            raise CheckError(f"{name}: has a <script> the template does not; lessons are static")
        days = json_block(html, "days-data", name)
        check_days(days)
        banks_list = json_block(html, "banks-data", name)
        if not isinstance(banks_list, list):
            raise CheckError(f"{name}: banks-data must be a JSON array")
        banks = {}
        for b in banks_list:
            if not isinstance(b, dict) or not isinstance(b.get("day"), int):
                raise CheckError(f'{name}: banks-data entry missing integer "day"')
            if b["day"] in banks:
                raise CheckError(f"{name}: duplicate bank for day {b['day']}")
            banks[b["day"]] = b
        articles = extract_articles(html, name)
    except CheckError as e:
        return [str(e)], []

    day_nums = {d["day"] for d in days}
    for extra in sorted(set(banks) - day_nums):
        problems.append(f"{name}: bank for unknown day {extra}")
    for extra in sorted(set(articles) - day_nums):
        problems.append(f"{name}: lesson article for unknown day {extra}")

    for d in days:
        day = d["day"]
        label = f"{name} (Day {day})"
        if not d["ready"]:
            if day in banks:
                problems.append(f"{label}: day is marked ready=false but has a bank")
            if day in articles:
                problems.append(f"{label}: day is marked ready=false but has a lesson article")
            if day not in banks and day not in articles:
                oks.append(f"ok Day {day} ({d['kind']}, not ready)")
            continue
        day_problems = []
        if day not in banks:
            day_problems.append(f"{label}: missing bank in banks-data")
        else:
            try:
                validate_bank(banks[day], day, d["title"], d["kind"], label)
            except CheckError as e:
                day_problems.append(str(e))
        if day not in articles:
            day_problems.append(f'{label}: missing <article class="day-lesson" data-day="{day}">')
        else:
            day_problems += check_day_body(root, day, d["kind"], articles[day], label)
        if day_problems:
            problems += day_problems
        else:
            exam = (
                f", exam draw {banks[day]['draw']}/{len(banks[day]['questions'])}"
                if d["kind"] == "core"
                else ", no exam"
            )
            oks.append(f"ok Day {day} ({d['kind']}{exam})")
    return problems, oks


def main(argv=None):
    """CLI entry point: check a topic folder and print ok/error lines."""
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
