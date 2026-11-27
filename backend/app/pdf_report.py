import unicodedata
from datetime import datetime
from html import escape
from io import BytesIO
from pathlib import Path
from typing import Any

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

SEVERITY = {
    4: ("Critical", colors.HexColor("#b42318")),
    3: ("High", colors.HexColor("#c4320a")),
    2: ("Medium", colors.HexColor("#b54708")),
    1: ("Low", colors.HexColor("#475467")),
}
SEVERITY_WEIGHT = {1: 1, 2: 3, 3: 6, 4: 10}


def _text(value: Any) -> str:
    return unicodedata.normalize("NFKD", str(value)).encode("cp1252", "replace").decode("cp1252")


def _paragraph(value: Any, style: ParagraphStyle) -> Paragraph:
    return Paragraph(escape(_text(value)).replace("\n", "<br/>"), style)


def _status_label(status: str) -> str:
    return "False positive" if status == "false_positive" else status.title()


def _evidence_image(root: Path, run_id: str, shot: Any):
    prefix = f"/shots/{run_id}/"
    if not isinstance(shot, str) or not shot.startswith(prefix):
        return None
    filename = Path(shot).name
    base = (root / "shots" / run_id).resolve()
    image_path = (base / filename).resolve()
    try:
        image_path.relative_to(base)
    except ValueError:
        return None
    if not image_path.is_file():
        return None
    return Image(str(image_path), width=6.1 * inch, height=3.2 * inch, kind="proportional")


def build_pdf_report(run: dict[str, Any], root: Path) -> bytes:
    output = BytesIO()
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(
        name="ReportTitle", parent=styles["Title"], alignment=TA_CENTER,
        textColor=colors.HexColor("#3442a5"), fontSize=22, leading=27, spaceAfter=8,
    ))
    styles.add(ParagraphStyle(
        name="ReportSubtitle", parent=styles["Normal"], alignment=TA_CENTER,
        textColor=colors.HexColor("#667085"), fontSize=10, leading=14, spaceAfter=18,
    ))
    styles.add(ParagraphStyle(
        name="SectionHeading", parent=styles["Heading2"], textColor=colors.HexColor("#182230"),
        fontSize=14, leading=18, spaceBefore=14, spaceAfter=7, keepWithNext=True,
    ))
    styles.add(ParagraphStyle(
        name="FindingHeading", parent=styles["Heading3"], textColor=colors.HexColor("#182230"),
        fontSize=11, leading=15, spaceBefore=11, spaceAfter=4, keepWithNext=True,
    ))
    styles.add(ParagraphStyle(
        name="SmallReport", parent=styles["Normal"], textColor=colors.HexColor("#475467"),
        fontSize=8, leading=11,
    ))
    styles.add(ParagraphStyle(
        name="BodyReport", parent=styles["BodyText"], textColor=colors.HexColor("#344054"),
        fontSize=9, leading=13, spaceAfter=5,
    ))
    styles.add(ParagraphStyle(
        name="MetaLabel", parent=styles["Normal"], textColor=colors.HexColor("#667085"),
        fontSize=8, leading=11,
    ))
    styles.add(ParagraphStyle(
        name="MetaValue", parent=styles["Normal"], textColor=colors.HexColor("#182230"),
        fontSize=9, leading=12,
    ))

    journeys = run.get("journeys", [])
    findings = run.get("findings", [])
    completed = sum(bool(journey.get("completed")) for journey in journeys)
    if run.get("target_url"):
        page_count = len(set(run.get("target_pages") or [
            journey.get("target_url") for journey in journeys if journey.get("target_url")
        ])) or 1
        checks_per_page = 11
    else:
        page_count = max(1, len({journey.get("journey") for journey in journeys}))
        checks_per_page = 9
    worst = checks_per_page * page_count * SEVERITY_WEIGHT[4]
    penalty = sum(
        SEVERITY_WEIGHT.get(finding.get("severity"), 0)
        for finding in findings if finding.get("status") != "false_positive"
    )
    score = max(0, round(100 * (1 - penalty / worst)))
    personas = {str(persona["id"]): persona["name"].split(",")[0] for persona in run.get("personas", [])}
    if not personas:
        from .personas import PERSONAS
        personas = {str(persona["id"]): persona["name"].split(",")[0] for persona in PERSONAS}
    agents = run.get("agents", {})

    def draw_footer(canvas, doc):
        canvas.saveState()
        canvas.setStrokeColor(colors.HexColor("#e4e7ec"))
        canvas.line(doc.leftMargin, 0.55 * inch, A4[0] - doc.rightMargin, 0.55 * inch)
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(colors.HexColor("#667085"))
        canvas.drawString(doc.leftMargin, 0.35 * inch, "PersonaLens UX report")
        canvas.drawRightString(A4[0] - doc.rightMargin, 0.35 * inch, f"Page {doc.page}")
        canvas.restoreState()

    is_website = bool(run.get("target_url"))
    title = "Website UX audit report" if is_website else "PersonaLens UX test report"
    created = datetime.fromtimestamp(run.get("created", 0)).astimezone().strftime("%Y-%m-%d %H:%M %Z")
    target = run.get("target_url") or f"Meridian demo · {run.get('version', 'unknown').upper()}"
    summary = run.get("report_summary") or (
        f"The audit recorded {len(findings)} findings across {len(journeys)} persona sessions."
        if findings else f"No findings were recorded across {len(journeys)} persona sessions."
    )

    story = [
        _paragraph(title, styles["ReportTitle"]),
        _paragraph("Detailed findings, persona impact, and agent activity", styles["ReportSubtitle"]),
    ]
    metadata = [
        [_paragraph("Target", styles["MetaLabel"]), _paragraph(target, styles["MetaValue"])],
        [_paragraph("Run ID", styles["MetaLabel"]), _paragraph(run.get("id", ""), styles["MetaValue"])],
        [_paragraph("Completed", styles["MetaLabel"]), _paragraph(created, styles["MetaValue"])],
        [_paragraph("Experience score", styles["MetaLabel"]), _paragraph(f"{score} / 100", styles["MetaValue"])],
        [_paragraph("Persona sessions", styles["MetaLabel"]), _paragraph(f"{completed} of {len(journeys)} completed", styles["MetaValue"])],
        [_paragraph("Findings", styles["MetaLabel"]), _paragraph(str(len(findings)), styles["MetaValue"])],
    ]
    if is_website:
        metadata.append([_paragraph("Pages scanned", styles["MetaLabel"]), _paragraph(str(page_count), styles["MetaValue"])])
    meta_table = Table(metadata, colWidths=[1.25 * inch, 5.45 * inch], hAlign="LEFT")
    meta_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f8f9fc")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 9),
        ("RIGHTPADDING", (0, 0), (-1, -1), 9),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LINEBELOW", (0, 0), (-1, -2), 0.35, colors.HexColor("#eaecf0")),
    ]))
    story.extend([meta_table, _paragraph("Executive summary", styles["SectionHeading"]),
                  _paragraph(summary, styles["BodyReport"])])
    if is_website and run.get("crawl"):
        story.append(_paragraph("Crawl scope", styles["SectionHeading"]))
        story.append(_paragraph(
            f"Same-origin crawl · depth limit {run.get('max_depth', 1)} · page cap {run.get('max_pages', 5)} · "
            f"{len(run.get('target_pages', []))} pages scanned",
            styles["BodyReport"],
        ))
        for page_url in run.get("target_pages", []):
            story.append(_paragraph(f"Scanned: {page_url}", styles["SmallReport"]))
        for issue in run.get("crawl_errors", []):
            story.append(_paragraph(f"Skipped: {issue.get('url', '')} · {issue.get('error', '')}", styles["SmallReport"]))

    severity_counts = {
        level: sum(finding.get("severity") == level and finding.get("status") != "false_positive" for finding in findings)
        for level in SEVERITY
    }
    story.append(_paragraph("Finding overview", styles["SectionHeading"]))
    story.append(_paragraph(
        "Severity excluding false positives: " + " · ".join(f"{label}: {severity_counts[level]}" for level, (label, _) in SEVERITY.items()),
        styles["BodyReport"],
    ))
    statuses = {}
    for finding in findings:
        status = finding.get("status", "pending")
        statuses[status] = statuses.get(status, 0) + 1
    story.append(_paragraph(
        "Triage: " + " · ".join(f"{_status_label(status)}: {count}" for status, count in sorted(statuses.items())),
        styles["BodyReport"],
    ))

    story.append(_paragraph("Detailed findings", styles["SectionHeading"]))
    if not findings:
        story.append(_paragraph("No UX findings were identified in this run.", styles["BodyReport"]))
    for index, finding in enumerate(findings, 1):
        level, color = SEVERITY.get(finding.get("severity"), ("Unknown", colors.black))
        heading_style = ParagraphStyle(
            f"Finding{index}", parent=styles["FindingHeading"], textColor=color,
        )
        story.append(_paragraph(f"{level} · {finding.get('title', 'Untitled finding')}", heading_style))
        story.append(_paragraph(f"Category: {finding.get('type', 'Uncategorized')} · Status: {_status_label(finding.get('status', 'pending'))}",
                                styles["SmallReport"]))
        if finding.get("why"):
            story.append(_paragraph(f"Why it matters: {finding['why']}", styles["BodyReport"]))
        if finding.get("fix"):
            story.append(_paragraph(f"Recommendation: {finding['fix']}", styles["BodyReport"]))
        if finding.get("page_url"):
            story.append(_paragraph(f"Page: {finding['page_url']}", styles["SmallReport"]))
        evidence = finding.get("evidence", {})
        if evidence.get("observed"):
            story.append(_paragraph(f"Observed: {evidence['observed']}", styles["BodyReport"]))
        if evidence.get("expected"):
            story.append(_paragraph(f"Expected: {evidence['expected']}", styles["BodyReport"]))
        for item in evidence.get("items", [])[:5]:
            details = [item.get("selector", ""), item.get("observed", ""), item.get("expected", "")]
            colors_seen = " / ".join(value for value in (item.get("foreground"), item.get("background")) if value)
            if colors_seen:
                details.append(f"Colours: {colors_seen}")
            story.append(_paragraph("Evidence: " + " · ".join(value for value in details if value), styles["SmallReport"]))
        if finding.get("confidence") is not None:
            story.append(_paragraph(f"Evidence confidence: {finding['confidence']:.0%}", styles["SmallReport"]))
        if finding.get("wcag_criterion"):
            story.append(_paragraph(f"Criterion: {finding['wcag_criterion']}", styles["SmallReport"]))
        if finding.get("suggested_owner") or finding.get("estimated_effort"):
            story.append(_paragraph(
                f"Suggested owner: {finding.get('suggested_owner', 'Unassigned')} · "
                f"Estimated effort: {finding.get('estimated_effort', 'Unestimated')}",
                styles["SmallReport"],
            ))
        if finding.get("acceptance_criteria"):
            story.append(_paragraph(f"Done when: {finding['acceptance_criteria']}", styles["BodyReport"]))
        affected = [personas.get(str(persona), str(persona)) for persona in finding.get("personas", [])]
        if affected:
            story.append(_paragraph(f"Personas affected: {', '.join(affected)}", styles["SmallReport"]))
        voices = finding.get("voices", [])
        if voices:
            feedback = " · ".join(str(voice) for voice in voices)
            story.append(_paragraph(f"Persona feedback: {feedback}", styles["SmallReport"]))
        image = _evidence_image(root, str(run.get("id", "")), finding.get("shot"))
        if image:
            story.extend([Spacer(1, 4), image, Spacer(1, 5)])

    events = run.get("agent_log", [])
    story.append(_paragraph("Agent activity log", styles["SectionHeading"]))
    if events:
        agent_names = {agent_id: agent.get("name", agent_id) for agent_id, agent in agents.items()}
        log_rows = [[
            _paragraph("Time", styles["MetaLabel"]),
            _paragraph("Agent", styles["MetaLabel"]),
            _paragraph("Status and activity", styles["MetaLabel"]),
        ]]
        for event in events:
            time_label = datetime.fromtimestamp(event.get("ts", 0)).astimezone().strftime("%H:%M:%S")
            agent_id = str(event.get("agent", "agent"))
            log_rows.append([
                _paragraph(time_label, styles["SmallReport"]),
                _paragraph(agent_names.get(agent_id, agent_id), styles["SmallReport"]),
                _paragraph(f"{event.get('status', '')}: {event.get('action', '')}", styles["SmallReport"]),
            ])
        log_table = Table(log_rows, colWidths=[0.7 * inch, 1.15 * inch, 4.85 * inch], repeatRows=1, hAlign="LEFT")
        log_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#f2f4f7")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#eaecf0")),
            ("LEFTPADDING", (0, 0), (-1, -1), 5),
            ("RIGHTPADDING", (0, 0), (-1, -1), 5),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(log_table)
        if len(events) >= 500:
            story.append(Spacer(1, 5))
            story.append(_paragraph("The activity log is capped at the 500 most recent events.", styles["SmallReport"]))
    else:
        story.append(_paragraph("No agent activity events were recorded.", styles["BodyReport"]))

    document = SimpleDocTemplate(
        output, pagesize=A4, rightMargin=0.65 * inch, leftMargin=0.65 * inch,
        topMargin=0.65 * inch, bottomMargin=0.75 * inch,
        title=title, author="PersonaLens",
    )
    document.build(story, onFirstPage=draw_footer, onLaterPages=draw_footer)
    return output.getvalue()
