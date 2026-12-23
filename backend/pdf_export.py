import io
from typing import Any, Optional
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

TEAL = colors.HexColor("#0D9488")
TEAL_LIGHT = colors.HexColor("#F0FDFA")
TEAL_BORDER = colors.HexColor("#99F6E4")
SLATE_DARK = colors.HexColor("#0F172A")
SLATE_MUTED = colors.HexColor("#475569")
SLATE_BG = colors.HexColor("#F8FAFC")
SLATE_BORDER = colors.HexColor("#CBD5E1")
AMBER_BG = colors.HexColor("#FFFBEB")
AMBER_BORDER = colors.HexColor("#FCD34D")
AMBER_TEXT = colors.HexColor("#92400E")
ROSE_TEXT = colors.HexColor("#BE123C")
EMERALD_TEXT = colors.HexColor("#047857")

DISCLAIMER_TEXT = (
    "Educational support only — not a diagnostic tool. "
    "Please consult a qualified healthcare professional before making any health or medication decisions."
)


def _safe(text: Any) -> str:
    return escape("" if text is None else str(text))


def _status_color(status: str) -> colors.Color:
    if status == "Normal":
        return EMERALD_TEXT
    if status == "High":
        return AMBER_TEXT
    if status == "Low":
        return ROSE_TEXT
    return SLATE_MUTED


def _default_doctor_questions(parameters: list[dict[str, Any]]) -> list[str]:
    flagged = [
        str(p.get("test_name", "")).strip()
        for p in parameters
        if p.get("status") in {"High", "Low"} and p.get("test_name")
    ]
    questions: list[str] = []
    if flagged:
        joined = ", ".join(flagged[:3])
        questions.append(
            f"My report flags {joined} outside the lab range — how do these relate to my overall health and symptoms?"
        )
        questions.append(
            "Should any of these tests be repeated after a period of time to monitor changes?"
        )
    else:
        questions.append(
            "All listed numeric parameters appear within their lab ranges — are there any routine follow-ups I should plan?"
        )
    questions.append(
        "Are there general diet, hydration, sleep, or lifestyle factors that commonly influence these markers?"
    )
    questions.append(
        "Do any current medications or supplements affect how these test values are interpreted?"
    )
    return questions[:4]


def _draw_footer(canvas: Any, doc: Any) -> None:
    canvas.saveState()
    canvas.setStrokeColor(SLATE_BORDER)
    canvas.setLineWidth(0.5)
    canvas.line(doc.leftMargin, 0.68 * inch, letter[0] - doc.rightMargin, 0.68 * inch)
    canvas.setFont("Helvetica", 7.5)
    canvas.setFillColor(SLATE_MUTED)
    canvas.drawCentredString(letter[0] / 2.0, 0.50 * inch, DISCLAIMER_TEXT)
    canvas.drawRightString(
        letter[0] - doc.rightMargin, 0.36 * inch, f"Page {doc.page}"
    )
    canvas.restoreState()


def build_summary_pdf(
    report: dict[str, Any],
    doctor_questions: Optional[list[str]] = None,
    trend_note: Optional[str] = None,
) -> io.BytesIO:
    """Generate a patient-friendly PDF summary with a Pre-Visit Doctor Prep Card."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        leftMargin=0.65 * inch,
        rightMargin=0.65 * inch,
        topMargin=0.6 * inch,
        bottomMargin=0.9 * inch,
        title="MedExplain Summary",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "MedTitle",
        parent=styles["Title"],
        fontName="Helvetica-Bold",
        fontSize=20,
        leading=24,
        textColor=SLATE_DARK,
        alignment=0,
        spaceAfter=2,
    )
    subtitle_style = ParagraphStyle(
        "MedSubtitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=10,
        leading=14,
        textColor=SLATE_MUTED,
        spaceAfter=10,
    )
    heading_style = ParagraphStyle(
        "MedHeading",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=12,
        leading=15,
        textColor=TEAL,
        spaceBefore=12,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "MedBody",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9.5,
        leading=13.5,
        textColor=SLATE_DARK,
    )
    prep_title_style = ParagraphStyle(
        "PrepTitle",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=11,
        leading=14,
        textColor=colors.HexColor("#115E59"),
        spaceAfter=4,
    )
    cell_style = ParagraphStyle(
        "MedCell",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8.8,
        leading=11.5,
        textColor=SLATE_DARK,
    )
    cell_bold_style = ParagraphStyle(
        "MedCellBold",
        parent=cell_style,
        fontName="Helvetica-Bold",
    )

    report_type = report.get("report_type") or "General Lab Report"
    report_date = report.get("report_date") or "Not specified"
    parameters = [p for p in (report.get("parameters") or []) if isinstance(p, dict)]
    summary = [str(b).strip() for b in (report.get("summary") or []) if str(b).strip()]
    prescription_codes = [
        c for c in (report.get("prescription_codes") or []) if isinstance(c, dict)
    ]

    story: list[Any] = []

    # Header
    story.append(Paragraph("MedExplain — Patient Report Summary", title_style))
    story.append(
        Paragraph(
            f"<b>Report Type:</b> {_safe(report_type)} &nbsp;&nbsp;|&nbsp;&nbsp; "
            f"<b>Report Date:</b> {_safe(report_date)}",
            subtitle_style,
        )
    )

    # Pre-Visit Doctor Prep Card
    flagged = [p for p in parameters if p.get("status") in {"High", "Low"}]
    prep_lines: list[Any] = [Paragraph("Pre-Visit Doctor Prep Card", prep_title_style)]

    if flagged:
        flagged_summary = ", ".join(
            f"<b>{_safe(p.get('test_name'))}</b> ({_safe(p.get('value'))} "
            f"{_safe(p.get('unit'))} — {_safe(p.get('status'))})".replace("  —", " —")
            for p in flagged[:6]
        )
        prep_lines.append(
            Paragraph(
                f"<b>Parameters Outside Lab Range:</b> {flagged_summary}",
                body_style,
            )
        )
    else:
        prep_lines.append(
            Paragraph(
                "<b>Parameters Outside Lab Range:</b> None flagged as High or Low in this report.",
                body_style,
            )
        )

    if trend_note and trend_note.strip():
        prep_lines.append(Spacer(1, 4))
        prep_lines.append(
            Paragraph(f"<b>Historical Trend Note:</b> {_safe(trend_note.strip())}", body_style)
        )

    questions = [q.strip() for q in (doctor_questions or []) if str(q).strip()]
    if not questions:
        questions = _default_doctor_questions(parameters)

    prep_lines.append(Spacer(1, 5))
    prep_lines.append(Paragraph("<b>Questions to Discuss With Your Doctor:</b>", body_style))
    for q in questions[:4]:
        prep_lines.append(Paragraph(f"&bull;&nbsp; {_safe(q)}", body_style))

    prep_table = Table([[prep_lines]], colWidths=[doc.width])
    prep_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), TEAL_LIGHT),
                ("BOX", (0, 0), (-1, -1), 1, TEAL_BORDER),
                ("LINEBEFORE", (0, 0), (0, -1), 4, TEAL),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 12),
                ("TOPPADDING", (0, 0), (-1, -1), 10),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )
    story.append(prep_table)
    story.append(Spacer(1, 10))

    # Parameters Table
    story.append(Paragraph("Test Parameters", heading_style))
    if parameters:
        rows: list[list[Any]] = [
            [
                Paragraph("<b>Test Parameter</b>", cell_bold_style),
                Paragraph("<b>Value</b>", cell_bold_style),
                Paragraph("<b>Lab Range</b>", cell_bold_style),
                Paragraph("<b>Status</b>", cell_bold_style),
            ]
        ]
        for p in parameters:
            val = str(p.get("value") or "—").strip()
            unit = str(p.get("unit") or "").strip()
            display_val = (
                val if (not unit or val.lower().endswith(unit.lower())) else f"{val} {unit}"
            )
            status = str(p.get("status") or "Needs Verification").strip()
            if status == "Review":
                status = "Needs Verification"
            status_style = ParagraphStyle(
                f"Status_{status.replace(' ', '_')}",
                parent=cell_bold_style,
                textColor=_status_color(status),
            )
            rows.append(
                [
                    Paragraph(_safe(p.get("test_name") or "Unknown"), cell_style),
                    Paragraph(_safe(display_val), cell_style),
                    Paragraph(_safe(p.get("ref_range") or "Not stated"), cell_style),
                    Paragraph(_safe(status), status_style),
                ]
            )

        param_table = Table(
            rows,
            colWidths=[doc.width * 0.36, doc.width * 0.22, doc.width * 0.26, doc.width * 0.16],
            repeatRows=1,
        )
        style_cmds: list[Any] = [
            ("BACKGROUND", (0, 0), (-1, 0), SLATE_BG),
            ("GRID", (0, 0), (-1, -1), 0.5, SLATE_BORDER),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ]
        for row_idx in range(1, len(rows)):
            if row_idx % 2 == 0:
                style_cmds.append(("BACKGROUND", (0, row_idx), (-1, row_idx), SLATE_BG))
        param_table.setStyle(TableStyle(style_cmds))
        story.append(param_table)
    else:
        story.append(Paragraph("No structured lab parameters were extracted for this report.", body_style))

    # Simple Summary
    story.append(Paragraph("Simple Summary", heading_style))
    if summary:
        for bullet in summary:
            story.append(Paragraph(f"&bull;&nbsp; {_safe(bullet)}", body_style))
            story.append(Spacer(1, 3))
    else:
        story.append(Paragraph("No summary bullets available.", body_style))

    # Optional Prescription Shorthand Decoder section
    if prescription_codes:
        story.append(Paragraph("Prescription Shorthand Reference", heading_style))
        for item in prescription_codes:
            story.append(
                Paragraph(
                    f"<b>{_safe(item.get('code'))}</b>: {_safe(item.get('meaning_en'))}",
                    body_style,
                )
            )
            story.append(Spacer(1, 2))

    # Inline Disclaimer Note
    story.append(Spacer(1, 14))
    disclaimer_table = Table(
        [[Paragraph(f"<b>Medical Disclaimer:</b> {_safe(DISCLAIMER_TEXT)}", body_style)]],
        colWidths=[doc.width],
    )
    disclaimer_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), AMBER_BG),
                ("BOX", (0, 0), (-1, -1), 0.75, AMBER_BORDER),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    story.append(disclaimer_table)

    doc.build(story, onFirstPage=_draw_footer, onLaterPages=_draw_footer)
    buffer.seek(0)
    return buffer
