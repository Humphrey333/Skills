"""Read worker reports (orchestration/report-schema.md): frontmatter fields and status."""
from dataclasses import dataclass, field


class ReportError(ValueError):
    """A worker's output is not a valid report; the script stops instead of guessing."""


@dataclass
class Report:
    """A parsed report.

    text:    the report from its opening '---' on (what gets saved to report_path).
    fields:  frontmatter key -> value strings.
    """

    text: str
    fields: dict = field(default_factory=dict)

    @property
    def status(self):
        """The report's status field."""
        return self.fields["status"]


def parse(output):
    """Parse a worker's final message into a Report.

    output:  the worker's final message.
    Returns: Report. Raises ReportError when there is no frontmatter or no status.
    How it works: drops any chat text before the first line that is exactly '---' (models
    sometimes add a lead-in), reads 'key: value' lines up to the closing '---', and requires
    a non-empty status.
    """
    lines = output.splitlines()
    # Find the frontmatter start; anything before it is chat, not report.
    try:
        start = next(i for i, ln in enumerate(lines) if ln.strip() == "---")
    except StopIteration:
        raise ReportError("no report frontmatter ('---') in worker output") from None
    # Read frontmatter fields up to the closing '---'.
    fields = {}
    for ln in lines[start + 1:]:
        if ln.strip() == "---":
            break
        key, sep, value = ln.partition(":")
        if sep:
            fields[key.strip()] = value.strip()
    else:
        raise ReportError("report frontmatter is not closed with '---'")
    if not fields.get("status"):
        raise ReportError("report has no status line")
    return Report(text="\n".join(lines[start:]).rstrip() + "\n", fields=fields)


def check_status(rep, worker):
    """Raise ReportError when rep's status is not one the worker may return.

    rep:     parsed Report.  worker: workers.Worker.
    """
    if rep.status not in worker.statuses:
        allowed = ", ".join(sorted(worker.statuses))
        raise ReportError(f"{worker.name} returned status '{rep.status}'; allowed: {allowed}")
