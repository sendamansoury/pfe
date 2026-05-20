"""
Report generation utilities for activity logs.
Formats: PDF (reportlab), Excel (openpyxl), CSV (stdlib).
"""
import csv
import io
from datetime import datetime
from typing import Any, List

# ── Shared helpers ────────────────────────────────────────────────────────────

HEADERS = ["#", "Utilisateur", "Rôle", "Date & Heure", "Action", "Détails", "Statut", "Adresse IP"]

_ROLE_MAP   = {"admin": "Administrateur", "engineer": "Ingénieur", "monitor": "Moniteur"}
_STATUS_MAP = {"success": "Succès", "error": "Erreur", "warning": "Warning"}


def _fmt_ts(ts: str) -> str:
    try:
        d = datetime.fromisoformat(ts.replace("Z", "+00:00"))
        return d.strftime("%d/%m/%Y %H:%M:%S")
    except Exception:
        return ts


def _row(log: Any) -> list:
    return [
        str(log.id),
        log.username,
        _ROLE_MAP.get(log.user_role, log.user_role),
        _fmt_ts(log.timestamp),
        log.action,
        log.details or "—",
        _STATUS_MAP.get(log.status, log.status),
        log.ip_address or "—",
    ]


# ── CSV ───────────────────────────────────────────────────────────────────────

def generate_csv(logs: list) -> bytes:
    out = io.StringIO()
    w = csv.writer(out, quoting=csv.QUOTE_MINIMAL)
    w.writerow(HEADERS)
    for log in logs:
        w.writerow(_row(log))
    return ("﻿" + out.getvalue()).encode("utf-8")   # BOM for Excel


# ── Excel ─────────────────────────────────────────────────────────────────────

def generate_excel(logs: list, filters_summary: str = "") -> bytes:
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
    from openpyxl.utils import get_column_letter

    ORANGE  = "FF6600"
    BG_DARK = "1A1A1A"
    ALT     = "F5F5F5"
    WHITE   = "FFFFFF"

    thin = Side(style="thin", color="DDDDDD")
    brd  = Border(left=thin, right=thin, top=thin, bottom=thin)

    wb = Workbook()
    ws = wb.active
    ws.title = "Rapport d'Activité"

    # ── Title row ────────────────────────────────────────────────────────────
    ws.merge_cells("A1:H1")
    c = ws["A1"]
    c.value = "Rapport d'Activité — Orange Tunisie"
    c.font  = Font(bold=True, size=14, color=WHITE, name="Arial")
    c.fill  = PatternFill("solid", fgColor=ORANGE)
    c.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[1].height = 32

    # ── Subtitle row ─────────────────────────────────────────────────────────
    ws.merge_cells("A2:H2")
    c = ws["A2"]
    c.value = (
        "Détection Anomalies & Prédiction Congestion  |  "
        f"Généré le {datetime.utcnow().strftime('%d/%m/%Y %H:%M:%S')} UTC"
    )
    c.font  = Font(size=9, color="666666", name="Arial")
    c.fill  = PatternFill("solid", fgColor="FFF3E0")
    c.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[2].height = 18

    next_row = 3

    # ── Filters row (optional) ───────────────────────────────────────────────
    if filters_summary:
        ws.merge_cells("A3:H3")
        c = ws["A3"]
        c.value = f"Filtres : {filters_summary}  |  Total : {len(logs)} entrée(s)"
        c.font  = Font(size=8, italic=True, color="888888", name="Arial")
        c.fill  = PatternFill("solid", fgColor="FAFAFA")
        c.alignment = Alignment(horizontal="left", vertical="center")
        ws.row_dimensions[3].height = 14
        next_row = 4

    # ── Header row ───────────────────────────────────────────────────────────
    hr = next_row
    for ci, h in enumerate(HEADERS, 1):
        c = ws.cell(row=hr, column=ci, value=h)
        c.font      = Font(bold=True, size=10, color=WHITE, name="Arial")
        c.fill      = PatternFill("solid", fgColor=BG_DARK)
        c.alignment = Alignment(horizontal="center", vertical="center")
        c.border    = brd
    ws.row_dimensions[hr].height = 22
    ws.freeze_panes = ws.cell(row=hr + 1, column=1)

    # ── Data rows ────────────────────────────────────────────────────────────
    STATUS_CLR = {"Succès": "22C55E", "Erreur": "EF4444", "Warning": "EAB308"}
    for ri, log in enumerate(logs, hr + 1):
        row_data = _row(log)
        is_even  = (ri - hr) % 2 == 0
        row_fill = PatternFill("solid", fgColor=ALT if is_even else WHITE)
        for ci, val in enumerate(row_data, 1):
            c = ws.cell(row=ri, column=ci, value=val)
            c.border    = brd
            c.alignment = Alignment(vertical="center", wrap_text=(ci == 6))
            if ci == 7:
                color = STATUS_CLR.get(val, "888888")
                c.font = Font(size=9, bold=True, color=color, name="Arial")
            else:
                c.font = Font(size=9, name="Arial")
                c.fill = row_fill
        ws.row_dimensions[ri].height = 16

    # ── Column widths ────────────────────────────────────────────────────────
    for ci, w in enumerate([6, 16, 14, 20, 28, 32, 10, 14], 1):
        ws.column_dimensions[get_column_letter(ci)].width = w

    # ── Footer row ───────────────────────────────────────────────────────────
    fr = hr + len(logs) + 1
    ws.merge_cells(f"A{fr}:H{fr}")
    c = ws[f"A{fr}"]
    c.value     = f"Total : {len(logs)} entrée(s)"
    c.font      = Font(bold=True, size=9, color="555555", name="Arial")
    c.fill      = PatternFill("solid", fgColor="F0F0F0")
    c.alignment = Alignment(horizontal="right", vertical="center")
    ws.row_dimensions[fr].height = 16

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return buf.read()


# ── PDF ───────────────────────────────────────────────────────────────────────

def generate_pdf(logs: list, filters_summary: str = "") -> bytes:
    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.lib import colors
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.units import cm
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
    from reportlab.lib.enums import TA_CENTER, TA_LEFT

    ORANGE    = colors.HexColor("#FF6600")
    DARK_BG   = colors.HexColor("#1A1A1A")
    GREY_BG   = colors.HexColor("#F5F5F5")
    GREY_TEXT = colors.HexColor("#666666")
    GREEN     = colors.HexColor("#22C55E")
    RED       = colors.HexColor("#EF4444")
    YELLOW    = colors.HexColor("#EAB308")
    ALT_ROW   = colors.HexColor("#F8F8F8")

    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=landscape(A4),
        rightMargin=1.5 * cm, leftMargin=1.5 * cm,
        topMargin=1.5 * cm,   bottomMargin=1.5 * cm,
        title="Rapport d'Activité — Orange Tunisie",
    )

    def ps(name, **kw):
        return ParagraphStyle(name, **kw)

    gen_date = datetime.utcnow().strftime("%d/%m/%Y à %H:%M:%S") + " UTC"
    story    = []

    # ── Header block ─────────────────────────────────────────────────────────
    logo_p = Paragraph(
        '<font color="white" size="22"><b>orange</b></font>'
        '<font color="white" size="12"><super>™</super></font>',
        ps("logo", alignment=TA_CENTER, spaceAfter=0, fontSize=22),
    )
    title_p = Paragraph(
        '<para alignment="left">'
        '<font color="white" size="15"><b>Rapport d\'Activité</b></font><br/>'
        '<font color="#FFD0A0" size="8">Détection Anomalies &amp; Prédiction Congestion — Orange Tunisie</font>'
        '</para>',
        ps("title_r", spaceAfter=0),
    )
    hdr = Table([[logo_p, title_p]], colWidths=[3.5 * cm, None])
    hdr.setStyle(TableStyle([
        ("BACKGROUND",    (0, 0), (-1, -1), ORANGE),
        ("VALIGN",        (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING",   (0, 0), (-1, -1), 14),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 14),
        ("TOPPADDING",    (0, 0), (-1, -1), 10),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
        ("LINEAFTER",     (0, 0), (0, 0), 1.5, colors.HexColor("#FF8C00")),
    ]))
    story.append(hdr)
    story.append(Spacer(1, 0.25 * cm))

    # ── Meta info ────────────────────────────────────────────────────────────
    meta_text = f"<b>Généré le :</b> {gen_date}&nbsp;&nbsp;&nbsp;<b>Total :</b> {len(logs)} entrée(s)"
    if filters_summary:
        meta_text += f"&nbsp;&nbsp;&nbsp;<b>Filtres :</b> {filters_summary}"
    meta_tbl = Table(
        [[Paragraph(meta_text, ps("meta", fontSize=8, fontName="Helvetica",
                                  textColor=GREY_TEXT, alignment=TA_LEFT))]],
        colWidths=[None],
    )
    meta_tbl.setStyle(TableStyle([
        ("BACKGROUND",    (0, 0), (-1, -1), GREY_BG),
        ("LEFTPADDING",   (0, 0), (-1, -1), 10),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 10),
        ("TOPPADDING",    (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(meta_tbl)
    story.append(Spacer(1, 0.3 * cm))

    # ── Data table ───────────────────────────────────────────────────────────
    tbl_data = [HEADERS] + [_row(log) for log in logs]
    col_w    = [0.8*cm, 3*cm, 2.5*cm, 3.2*cm, 4.5*cm, 6.5*cm, 2*cm, 2.5*cm]

    tbl = Table(tbl_data, colWidths=col_w, repeatRows=1)

    cmds = [
        ("BACKGROUND",    (0, 0), (-1, 0), DARK_BG),
        ("TEXTCOLOR",     (0, 0), (-1, 0), colors.white),
        ("FONTNAME",      (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE",      (0, 0), (-1, 0), 8),
        ("ALIGN",         (0, 0), (-1, 0), "CENTER"),
        ("TOPPADDING",    (0, 0), (-1, 0), 5),
        ("BOTTOMPADDING", (0, 0), (-1, 0), 5),
        ("LINEBELOW",     (0, 0), (-1, 0), 1.5, ORANGE),
        ("FONTNAME",      (0, 1), (-1, -1), "Helvetica"),
        ("FONTSIZE",      (0, 1), (-1, -1), 7),
        ("TOPPADDING",    (0, 1), (-1, -1), 2),
        ("BOTTOMPADDING", (0, 1), (-1, -1), 2),
        ("LEFTPADDING",   (0, 0), (-1, -1), 4),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 4),
        ("VALIGN",        (0, 0), (-1, -1), "MIDDLE"),
        ("GRID",          (0, 0), (-1, -1), 0.3, colors.HexColor("#DDDDDD")),
        *[("BACKGROUND",  (0, i), (-1, i), ALT_ROW) for i in range(2, len(tbl_data), 2)],
    ]

    STATUS_CLR = {"Succès": GREEN, "Erreur": RED, "Warning": YELLOW}
    for ri, log in enumerate(logs, 1):
        status = _STATUS_MAP.get(log.status, log.status)
        clr    = STATUS_CLR.get(status, GREY_TEXT)
        cmds += [
            ("TEXTCOLOR", (6, ri), (6, ri), clr),
            ("FONTNAME",  (6, ri), (6, ri), "Helvetica-Bold"),
        ]

    tbl.setStyle(TableStyle(cmds))
    story.append(tbl)

    # ── Footer ───────────────────────────────────────────────────────────────
    story.append(Spacer(1, 0.35 * cm))
    story.append(Paragraph(
        f'<font color="#AAAAAA" size="6">Orange Tunisie — Système NOC — '
        f'Rapport généré automatiquement le {gen_date}</font>',
        ps("footer", alignment=TA_CENTER),
    ))

    doc.build(story)
    buf.seek(0)
    return buf.read()
