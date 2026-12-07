"""Tests for scripts/check-lesson.py against a 3-day topic built from templates/lesson.html.

    python3 -m unittest discover -s skills/learning/tests

build_topic() is also handy by hand: `python3 tests/test_check_lesson.py <dir>` writes the
fixture topic (index.html) to <dir> so it can be opened in a browser.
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
    {"day": 1, "title": "Why class diagrams", "kind": "intro", "ready": True},
    {"day": 2, "title": "Reading a class box", "kind": "core", "ready": True},
    {"day": 3, "title": "Summary: class diagrams", "kind": "summary", "ready": True},
]
C1 = '<span class="cite">[1, p. 68]</span>'
C2 = '<span class="cite">[2]</span>'


def refs_for(day):
    return (
        f'<section id="d{day}-references"><h2>References</h2><ol class="refs">'
        '<li><i>Modeling Embedded Software</i>. R. Halvorsen. Used: Ch. 5, pp. 68-70.</li>'
        '<li>"Abstract class", cppreference.com. <a href="https://en.cppreference.com/w/cpp/language/abstract_class">'
        'https://en.cppreference.com/w/cpp/language/abstract_class</a> (read 2026-12-05).</li>'
        '</ol></section>'
    )


def sec(day, sid, title, text):
    return f'<section id="d{day}-{sid}"><h2>{title}</h2><p>{text}</p></section>\n'


def body_for(d):
    day, kind = d["day"], d["kind"]
    if kind == "intro":
        return "".join(sec(day, s, t, f"Fixture text {C1} {C2}") for s, t in [
            ("what-you-will-learn", "What you will learn"), ("where-it-is-used", "Where it is used"),
            ("what-you-need-first", "What you need first"), ("how-the-days-build", "How the days build"),
        ]) + refs_for(day)
    if kind == "core":
        return (
            "".join(sec(day, s, t, f"Fixture text {C1}") for s, t in [
                ("purpose", "Purpose"), ("on-the-diagram", "On the diagram"), ("rules", "Rules"),
                ("best-practices", "Best practices"),
            ])
            + sec(day, "in-a-real-project", "In a real project",
                  f'See <a href="https://github.com/example/repo/blob/abc123/docs/design.md">design.md</a> {C2}')
            + '<div class="code" data-file="src/sensor.hpp"><pre><code>class Sensor { int read(); };</code></pre></div>\n'
            + sec(day, "traps", "Traps", f"Fixture trap {C1}")
            + sec(day, "check-yourself", "Check yourself", "Think about it.")
            + refs_for(day)
        )
    return "".join(sec(day, s, t, f"Fixture text {C1} {C2}") for s, t in [
        ("what-you-learned", "What you learned"), ("rules-to-remember", "Rules to remember"),
        ("best-practices", "Best practices"), ("where-to-go-next", "Where to go next"),
    ]) + refs_for(day)


def question(day, n, answer="B"):
    return {
        "id": f"d{day}-q{n:02d}",
        "question": f"Fixture main-point question {n} about `Sensor::read()`?",
        "options": {k: f"Option text {k} of equal length here" for k in "ABCD"},
        "answer": answer,
        "source": "Modeling Embedded Software, Ch. 5, p. 68",
        "why": "Right: the book says so. The other texts describe a different relation.",
    }


def bank_for(d):
    if d["kind"] != "core":
        return {"day": d["day"], "title": d["title"], "read": True}
    qs = [question(d["day"], i) for i in range(1, 13)]
    return {"day": d["day"], "title": d["title"], "draw": 6, "questions": qs}


def fill(template, days, banks, bodies):
    """Substitute every placeholder of templates/lesson.html into one index.html."""
    def js(obj):
        return json.dumps(obj, ensure_ascii=False).replace("</", "<\\/")

    lessons_html = "\n".join(
        f'<article class="day-lesson" data-day="{day}" hidden>\n{body}\n</article>'
        for day, body in sorted(bodies.items())
    )
    out = template
    for key, val in {
        "@TOPIC_SLUG@": SLUG,
        "@TOPIC_TITLE@": "Fixture: class diagrams",
        "@DAYS_JSON@": js(days),
        "@BANKS_JSON@": js(banks),
        "@LESSONS_BODY@": lessons_html,
    }.items():
        out = out.replace(key, val)
    return out


def build_topic(root, mutate=None):
    root = Path(root)
    root.mkdir(parents=True, exist_ok=True)
    template = (SKILL / "templates" / "lesson.html").read_text(encoding="utf-8")
    data = {
        "days": copy.deepcopy(DAYS),
        "banks": {d["day"]: bank_for(d) for d in DAYS},
        "bodies": {d["day"]: body_for(d) for d in DAYS},
    }
    if mutate:
        mutate(data)
    banks_list = [data["banks"][k] for k in sorted(data["banks"])]
    html = fill(template, data["days"], banks_list, data["bodies"])
    (root / "index.html").write_text(html, encoding="utf-8")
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
        self.assertEqual(found, {"@TOPIC_SLUG@", "@TOPIC_TITLE@", "@DAYS_JSON@", "@BANKS_JSON@", "@LESSONS_BODY@"})

    def test_leftover_placeholder(self):
        self.assertProblem(lambda d: d["bodies"].update({2: d["bodies"][2] + "@EXTRA@"}), "placeholders left")

    def test_gamed_bank_longest_option(self):
        def gamed(d):
            for q in d["banks"][2]["questions"]:
                q["options"][q["answer"]] += " and much more detail so it is clearly the longest"
        self.assertProblem(gamed, "strictly longest option")

    def test_letter_in_why(self):
        self.assertProblem(lambda d: d["banks"][2]["questions"][0].update(why="Option C is wrong."), "by letter")

    def test_section_field_rejected(self):
        self.assertProblem(lambda d: d["banks"][2]["questions"][0].update(section="traps"), 'remove "section"')

    def test_old_id_format_rejected(self):
        self.assertProblem(lambda d: d["banks"][2]["questions"][0].update(id="d2-b01"), "d2-q01")

    def test_draw_must_be_int(self):
        self.assertProblem(lambda d: d["banks"][2].update(draw={"basic": 4}), '"draw" must be an integer')

    def test_draw_exceeds_questions(self):
        self.assertProblem(lambda d: d["banks"][2].update(draw=20), "draw asks for 20")

    def test_read_day_with_questions(self):
        self.assertProblem(lambda d: d["banks"][1].update(draw=5), "has no exam")

    def test_not_ready_day_passes(self):
        def unready(d):
            d["days"][1]["ready"] = False
            del d["banks"][2]
            del d["bodies"][2]
        problems, oks = self.run_check(unready)
        self.assertEqual(problems, [])
        self.assertTrue(any("not ready" in line for line in oks))

    def test_missing_day_article(self):
        self.assertProblem(lambda d: d["bodies"].pop(2), 'missing <article class="day-lesson" data-day="2">')

    def test_marker_without_reference(self):
        self.assertProblem(
            lambda d: d["bodies"].update({2: d["bodies"][2].replace("[1, p. 68]", "[5, p. 68]")}),
            "[5] has no References entry",
        )

    def test_reference_never_cited(self):
        self.assertProblem(
            lambda d: d["bodies"].update({2: d["bodies"][2].replace(C2, "")}),
            "entry 2 is never cited",
        )

    def test_missing_section(self):
        self.assertProblem(
            lambda d: d["bodies"].update({2: d["bodies"][2].replace('id="d2-traps"', 'id="d2-pitfalls"')}),
            'missing <section id="d2-traps">',
        )

    def test_real_project_without_link(self):
        self.assertProblem(
            lambda d: d["bodies"].update({2: d["bodies"][2].replace("https://github.com", "github.com")}),
            "links no public project",
        )

    def test_web_image(self):
        self.assertProblem(
            lambda d: d["bodies"].update({1: d["bodies"][1] + '<img src="https://example.com/x.png">'}),
            "from the web",
        )
    def test_real_project_our_code(self):
        def ours(p):
            p[2]["body"] = p[2]["body"].replace('<section id="in-a-real-project">',
                                                '<section id="in-a-real-project" data-source="our-code">')
            p[2]["body"] = p[2]["body"].replace("https://github.com", "github.com")
        problems, _ = self.run_check(ours)
        self.assertEqual(problems, [])

    def test_days_list_differs(self):
        self.assertProblem(lambda p: p[3]["days"][1].update(title="Another title"), "differs from")

    def test_web_font(self):
        self.assertProblem(lambda p: p[1].update(
            body=p[1]["body"] + '<img src="https://example.com/x.png">'), "from the web")

    def test_script_in_body(self):
        self.assertProblem(
            lambda d: d["bodies"].update({2: d["bodies"][2] + "<script>alert(1)</script>"}),
            "static",
        )

    def test_missing_image(self):
        self.assertProblem(
            lambda d: d["bodies"].update({
                2: d["bodies"][2] + '<figure><img src="images/Day2_fig4-1.png" alt="x"></figure>'
            }),
            "not on disk",
        )


if __name__ == "__main__":
    if len(sys.argv) == 2 and not sys.argv[1].startswith("-"):
        print(build_topic(sys.argv[1]))
    else:
        unittest.main()
