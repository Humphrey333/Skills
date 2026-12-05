"""Tests for scripts/check-lesson.py against a 3-day topic built from templates/lesson.html.

    python3 -m unittest discover -s skills/learning/tests

build_topic() is also handy by hand: `python3 tests/test_check_lesson.py <dir>` writes the
fixture topic to <dir> so the pages can be opened in a browser.
"""

import copy
import importlib.util
import json
import re
import sys
import tempfile
import unittest
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("check_lesson", SKILL / "scripts" / "check-lesson.py")
check_lesson = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_lesson)

SLUG = "fixture-class-diagrams"
DAYS = [
    {"day": 1, "title": "Why class diagrams", "kind": "intro"},
    {"day": 2, "title": "Reading a class box", "kind": "core"},
    {"day": 3, "title": "Summary: class diagrams", "kind": "summary"},
]
REFS = ('<section id="references"><h2>References</h2><ol class="refs">'
        '<li><i>Modeling Embedded Software</i>. R. Halvorsen. Used: Ch. 5, pp. 68-70.</li>'
        '<li>"Abstract class", cppreference.com. <a href="https://en.cppreference.com/w/cpp/language/abstract_class">'
        'https://en.cppreference.com/w/cpp/language/abstract_class</a> (read 2026-12-05).</li>'
        '</ol></section>')
C1 = '<span class="cite">[1, p. 68]</span>'
C2 = '<span class="cite">[2]</span>'


def sec(sid, title, text):
    return f'<section id="{sid}"><h2>{title}</h2><p>{text}</p></section>\n'


BODIES = {
    "intro": "".join(sec(s, t, f"Fixture text {C1} {C2}") for s, t in [
        ("what-you-will-learn", "What you will learn"), ("where-it-is-used", "Where it is used"),
        ("what-you-need-first", "What you need first"), ("how-the-days-build", "How the days build")]) + REFS,
    "core": "".join(sec(s, t, f"Fixture text {C1}") for s, t in [
        ("purpose", "Purpose"), ("on-the-diagram", "On the diagram"), ("rules", "Rules"),
        ("best-practices", "Best practices")])
        + sec("in-a-real-project", "In a real project",
              f'See <a href="https://github.com/example/repo/blob/abc123/docs/design.md">design.md</a> {C2}')
        + '<div class="code" data-file="src/sensor.hpp"><pre><code>class Sensor { int read(); };</code></pre></div>\n'
        + sec("traps", "Traps", f"Fixture trap {C1}") + sec("check-yourself", "Check yourself", "Think about it.")
        + REFS,
    "summary": "".join(sec(s, t, f"Fixture text {C1} {C2}") for s, t in [
        ("what-you-learned", "What you learned"), ("rules-to-remember", "Rules to remember"),
        ("best-practices", "Best practices"), ("where-to-go-next", "Where to go next")]) + REFS,
}


def question(day, section, n, answer="B"):
    letter = section[0]
    return {
        "id": f"d{day}-{letter}{n:02d}", "section": section,
        "question": f"Fixture {section} question {n} about `Sensor::read()`?",
        "options": {k: f"Option text {k} of equal length here" for k in "ABCD"},
        "answer": answer, "source": "Modeling Embedded Software, Ch. 5, p. 68",
        "why": "Right: the book says so. The other texts describe a different relation.",
    }


def bank_for(d):
    if d["kind"] != "core":
        return {"day": d["day"], "title": d["title"], "read": True}
    qs = [question(d["day"], s, i) for s, n in (("basic", 10), ("medium", 8), ("traps", 6)) for i in range(1, n + 1)]
    return {"day": d["day"], "title": d["title"], "draw": {"basic": 4, "medium": 3, "traps": 3}, "questions": qs}


def fill(template, days, d, body, bank):
    """Substitute every placeholder of templates/lesson.html for one day."""
    def js(obj):
        return json.dumps(obj, ensure_ascii=False).replace("</", "<\\/")
    out = template
    for key, val in {"@TOPIC_SLUG@": SLUG, "@TOPIC_TITLE@": "Fixture: class diagrams", "@DAY@": str(d["day"]),
                     "@DAY_TITLE@": d["title"], "@DAYS_JSON@": js(days),
                     "@BANK_JSON@": js(bank), "@LESSON_BODY@": body}.items():
        out = out.replace(key, val)
    return out


def build_topic(root, mutate=None):
    root = Path(root)
    root.mkdir(parents=True, exist_ok=True)
    template = (SKILL / "templates" / "lesson.html").read_text(encoding="utf-8")
    days = [dict(d, file=check_lesson.page_name(d["day"], d["title"])) for d in DAYS]
    pages = {}
    for d in days:
        pages[d["day"]] = {"days": copy.deepcopy(days), "body": BODIES[d["kind"]], "bank": bank_for(d)}
    if mutate:
        mutate(pages)
    for d in days:
        p = pages[d["day"]]
        (root / d["file"]).write_text(fill(template, p["days"], d, p["body"], p["bank"]), encoding="utf-8")
    return root


class CheckLessonTest(unittest.TestCase):
    def run_check(self, mutate=None):
        with tempfile.TemporaryDirectory() as tmp:
            return check_lesson.check_topic(build_topic(tmp, mutate))

    def assertProblem(self, mutate, text):
        problems, _ = self.run_check(mutate)
        self.assertTrue(any(text in p for p in problems), f"expected '{text}' in {problems}")

    def test_good_topic_passes(self):
        problems, oks = self.run_check()
        self.assertEqual(problems, [])
        self.assertEqual(len(oks), 3)

    def test_template_has_every_placeholder_filled(self):
        template = (SKILL / "templates" / "lesson.html").read_text(encoding="utf-8")
        found = set(re.findall(r"@[A-Z_]+@", template))
        self.assertEqual(found, {"@TOPIC_SLUG@", "@TOPIC_TITLE@", "@DAY@", "@DAY_TITLE@", "@DAYS_JSON@",
                                 "@BANK_JSON@", "@LESSON_BODY@"})

    def test_leftover_placeholder(self):
        self.assertProblem(lambda p: p[2].update(body=p[2]["body"] + "@EXTRA@"), "placeholders left")

    def test_gamed_bank_longest_option(self):
        def gamed(p):
            for q in p[2]["bank"]["questions"]:
                q["options"][q["answer"]] += " and much more detail so it is clearly the longest"
        self.assertProblem(gamed, "strictly longest option")

    def test_letter_in_why(self):
        self.assertProblem(lambda p: p[2]["bank"]["questions"][0].update(why="Option C is wrong."), "by letter")

    def test_read_day_with_questions(self):
        self.assertProblem(lambda p: p[1]["bank"].update(draw={"basic": 1}), "has no exam")

    def test_marker_without_reference(self):
        self.assertProblem(lambda p: p[2].update(body=p[2]["body"].replace("[1, p. 68]", "[5, p. 68]")),
                           "[5] has no References entry")

    def test_reference_never_cited(self):
        self.assertProblem(lambda p: p[2].update(body=p[2]["body"].replace(C2, "")), "entry 2 is never cited")

    def test_missing_section(self):
        self.assertProblem(lambda p: p[2].update(body=p[2]["body"].replace('id="traps"', 'id="pitfalls"')),
                           'missing <section id="traps">')

    def test_real_project_without_link(self):
        self.assertProblem(lambda p: p[2].update(body=p[2]["body"].replace("https://github.com", "github.com")),
                           "links no public project")

    def test_days_list_differs(self):
        self.assertProblem(lambda p: p[3]["days"][1].update(title="Another title"), "differs from")

    def test_web_font(self):
        self.assertProblem(lambda p: p[1].update(
            body=p[1]["body"] + '<img src="https://example.com/x.png">'), "from the web")

    def test_script_in_body(self):
        self.assertProblem(lambda p: p[2].update(body=p[2]["body"] + "<script>alert(1)</script>"), "static")

    def test_missing_image(self):
        self.assertProblem(lambda p: p[2].update(
            body=p[2]["body"] + '<figure><img src="images/Day2_fig4-1.png" alt="x"></figure>'), "not on disk")


if __name__ == "__main__":
    if len(sys.argv) == 2 and not sys.argv[1].startswith("-"):
        print(build_topic(sys.argv[1]))
    else:
        unittest.main()
