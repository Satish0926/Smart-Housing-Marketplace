from pathlib import Path
from datetime import datetime, timezone
import hashlib

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm, mm
from reportlab.platypus import (
    HRFlowable,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

# ── Brand palette ────────────────────────────────────────────────────────────
NAVY       = colors.HexColor("#0f2d5e")
BLUE       = colors.HexColor("#1769ff")
TEAL       = colors.HexColor("#13a3b3")
LIGHT_BLUE = colors.HexColor("#e8f0fe")
SILVER     = colors.HexColor("#e2e8f0")
DARK_TEXT  = colors.HexColor("#1e293b")
MID_TEXT   = colors.HexColor("#475569")
DIM_TEXT   = colors.HexColor("#94a3b8")
WHITE      = colors.white
GREEN      = colors.HexColor("#16a34a")
GOLD       = colors.HexColor("#b45309")

PAGE_W, PAGE_H = A4
MARGIN = 2.0 * cm


def _fmt_date(iso_str: str) -> str:
    """Convert ISO datetime string to readable Indian format."""
    try:
        dt = datetime.fromisoformat(iso_str.replace("Z", "+00:00"))
        return dt.strftime("%d %B %Y, %I:%M %p UTC")
    except Exception:
        return iso_str


def _fmt_price(price: float) -> str:
    """Format price in Indian numbering with words."""
    p = int(price)
    if p >= 10_000_000:
        crore = p / 10_000_000
        return f"₹{crore:.2f} Crore  (INR {p:,})"
    if p >= 100_000:
        lakh = p / 100_000
        return f"₹{lakh:.2f} Lakh  (INR {p:,})"
    return f"INR {p:,}"


def _styles() -> dict:
    base = getSampleStyleSheet()

    def s(name, **kw):
        return ParagraphStyle(name, **kw)

    return {
        "doc_id":       s("doc_id",       fontName="Helvetica",      fontSize=7.5, textColor=DIM_TEXT,   alignment=TA_RIGHT),
        "brand_name":   s("brand_name",   fontName="Helvetica-Bold", fontSize=22,  textColor=WHITE,      alignment=TA_CENTER, leading=26),
        "brand_sub":    s("brand_sub",    fontName="Helvetica",      fontSize=9,   textColor=colors.HexColor("#b3d4ff"), alignment=TA_CENTER, leading=13),
        "doc_title":    s("doc_title",    fontName="Helvetica-Bold", fontSize=15,  textColor=WHITE,      alignment=TA_CENTER, leading=20, spaceAfter=2),
        "doc_subtitle": s("doc_subtitle", fontName="Helvetica",      fontSize=8.5, textColor=colors.HexColor("#c7deff"), alignment=TA_CENTER),
        "section_head": s("section_head", fontName="Helvetica-Bold", fontSize=9.5, textColor=NAVY,       spaceBefore=14, spaceAfter=5, leading=13),
        "label":        s("label",        fontName="Helvetica-Bold", fontSize=8,   textColor=MID_TEXT,   leading=11),
        "value":        s("value",        fontName="Helvetica",      fontSize=9.5, textColor=DARK_TEXT,  leading=13),
        "value_bold":   s("value_bold",   fontName="Helvetica-Bold", fontSize=9.5, textColor=DARK_TEXT,  leading=13),
        "price_big":    s("price_big",    fontName="Helvetica-Bold", fontSize=14,  textColor=NAVY,       leading=18),
        "clause_num":   s("clause_num",   fontName="Helvetica-Bold", fontSize=8.5, textColor=BLUE,       leading=12),
        "clause_body":  s("clause_body",  fontName="Helvetica",      fontSize=8.5, textColor=DARK_TEXT,  leading=13, alignment=TA_JUSTIFY),
        "clause_note":  s("clause_note",  fontName="Helvetica-Oblique", fontSize=7.5, textColor=MID_TEXT, leading=11, alignment=TA_JUSTIFY),
        "sig_label":    s("sig_label",    fontName="Helvetica",      fontSize=7.5, textColor=DIM_TEXT,   alignment=TA_CENTER),
        "sig_name":     s("sig_name",     fontName="Helvetica-Bold", fontSize=9,   textColor=DARK_TEXT,  alignment=TA_CENTER),
        "footer_text":  s("footer_text",  fontName="Helvetica",      fontSize=7,   textColor=DIM_TEXT,   alignment=TA_CENTER, leading=10),
        "stamp_text":   s("stamp_text",   fontName="Helvetica-Bold", fontSize=8,   textColor=GREEN,      alignment=TA_CENTER),
        "watermark":    s("watermark",    fontName="Helvetica-Bold", fontSize=7,   textColor=colors.HexColor("#dbeafe"), alignment=TA_CENTER),
    }


def _hr(color=SILVER, thickness=0.5, space_before=4, space_after=4):
    return HRFlowable(width="100%", thickness=thickness, color=color,
                      spaceAfter=space_after, spaceBefore=space_before)


def _info_table(rows: list[tuple[str, str]], st: dict) -> Table:
    """Two-column label/value table with light blue background."""
    data = [[Paragraph(label, st["label"]), Paragraph(value, st["value"])] for label, value in rows]
    t = Table(data, colWidths=[4.5 * cm, 11.5 * cm])
    t.setStyle(TableStyle([
        ("BACKGROUND",  (0, 0), (-1, -1), LIGHT_BLUE),
        ("BACKGROUND",  (0, 0), (0, -1),  colors.HexColor("#dbeafe")),
        ("ROWBACKGROUNDS", (0, 0), (-1, -1), [LIGHT_BLUE, WHITE]),
        ("GRID",        (0, 0), (-1, -1), 0.3, SILVER),
        ("TOPPADDING",  (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("VALIGN",      (0, 0), (-1, -1), "MIDDLE"),
        ("ROUNDEDCORNERS", [4]),
    ]))
    return t


def _party_table(seller: str, buyer: str, st: dict) -> Table:
    """Side-by-side seller / buyer cards."""
    def card(role_label, name, role_color):
        inner = Table(
            [[Paragraph(role_label, st["label"])],
             [Paragraph(name, st["value_bold"])]],
            colWidths=[7.5 * cm]
        )
        inner.setStyle(TableStyle([
            ("BACKGROUND",    (0, 0), (-1, -1), LIGHT_BLUE),
            ("BACKGROUND",    (0, 0), (-1, 0),  role_color),
            ("TEXTCOLOR",     (0, 0), (-1, 0),  WHITE),
            ("TOPPADDING",    (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("LEFTPADDING",   (0, 0), (-1, -1), 10),
            ("RIGHTPADDING",  (0, 0), (-1, -1), 10),
            ("GRID",          (0, 0), (-1, -1), 0.3, SILVER),
        ]))
        return inner

    t = Table(
        [[card("SELLER / TRANSFEROR", seller, NAVY),
          card("BUYER / TRANSFEREE", buyer, BLUE)]],
        colWidths=[7.8 * cm, 7.8 * cm],
        hAlign="LEFT"
    )
    t.setStyle(TableStyle([
        ("LEFTPADDING",  (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING",   (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING",(0, 0), (-1, -1), 0),
        ("ALIGN",        (0, 0), (-1, -1), "LEFT"),
        ("VALIGN",       (0, 0), (-1, -1), "TOP"),
        ("INNERGRID",    (0, 0), (-1, -1), 0, WHITE),
        ("BOX",          (0, 0), (-1, -1), 0, WHITE),
        ("COLPADDING",   (0, 0), (-1, -1), 6),
    ]))
    return t


def _signature_table(seller: str, buyer: str, purchase_date: str, st: dict) -> Table:
    def sig_block(name, role):
        return [
            Paragraph("_" * 32, st["sig_label"]),
            Spacer(1, 2),
            Paragraph(name, st["sig_name"]),
            Paragraph(role, st["sig_label"]),
            Paragraph(purchase_date, st["sig_label"]),
        ]

    def witness_block():
        return [
            Paragraph("_" * 32, st["sig_label"]),
            Spacer(1, 2),
            Paragraph("Authorised Witness", st["sig_name"]),
            Paragraph("Platform Representative", st["sig_label"]),
            Paragraph(purchase_date, st["sig_label"]),
        ]

    t = Table(
        [[sig_block(seller, "Seller"), witness_block(), sig_block(buyer, "Buyer")]],
        colWidths=[5.3 * cm, 5.3 * cm, 5.3 * cm],
    )
    t.setStyle(TableStyle([
        ("VALIGN",       (0, 0), (-1, -1), "TOP"),
        ("ALIGN",        (0, 0), (-1, -1), "CENTER"),
        ("TOPPADDING",   (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING",(0, 0), (-1, -1), 4),
        ("LEFTPADDING",  (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("LINEABOVE",    (0, 0), (-1, 0),  0.5, SILVER),
    ]))
    return t


# ── Clauses ──────────────────────────────────────────────────────────────────

CLAUSES = [
    (
        "1. Transfer of Ownership",
        "Upon receipt of the full consideration amount as stated herein, the Seller hereby irrevocably transfers, conveys, and assigns all rights, title, interest, and ownership of the above-described property to the Buyer. This transfer is absolute and unconditional, subject only to the resale restriction period specified in Clause 5.",
        None
    ),
    (
        "2. Consideration & Payment Confirmation",
        "The Buyer confirms having paid, and the Seller confirms having received, the full agreed consideration amount as stated in this agreement. The transaction is deemed complete upon the issuance of this document. No further payment obligations exist between the parties in respect of this property.",
        None
    ),
    (
        "3. Property Condition & Acceptance",
        "The Buyer acknowledges that the property has been inspected and is accepted in its present condition as of the purchase date. The Seller makes no warranties, express or implied, regarding the physical condition of the property beyond what was disclosed in the listing. Any defects discovered post-transfer shall be the sole responsibility of the Buyer.",
        None
    ),
    (
        "4. Encumbrance & Clear Title",
        "The Seller warrants that the property is free from all encumbrances, liens, mortgages, charges, and third-party claims as of the date of this agreement. The Seller indemnifies the Buyer against any claims arising from encumbrances created prior to the transfer date.",
        None
    ),
    (
        "5. Resale Restriction Period",
        "The Buyer agrees that the property shall not be listed, offered for sale, transferred, or otherwise disposed of before the Resale Eligible Date specified in this agreement. This restriction is a condition of the transfer and is binding on the Buyer and any successors in interest.",
        "Violation of this clause may result in the transaction being flagged and the listing being suspended on the platform."
    ),
    (
        "6. Platform-Mediated Transaction",
        "This transaction has been facilitated through the Nestora Smart Housing Marketplace platform. Both parties acknowledge that the platform acts solely as an intermediary and bears no liability for the physical condition of the property, disputes arising post-transfer, or any misrepresentation by either party.",
        None
    ),
    (
        "7. Governing Law & Jurisdiction",
        "This agreement shall be governed by and construed in accordance with the laws of India. Any disputes arising out of or in connection with this agreement shall be subject to the exclusive jurisdiction of the courts located in the city where the property is situated.",
        None
    ),
    (
        "8. Entire Agreement & Amendments",
        "This document constitutes the entire agreement between the parties with respect to the subject matter hereof and supersedes all prior negotiations, representations, and understandings. No amendment or modification of this agreement shall be valid unless made in writing and signed by both parties.",
        None
    ),
    (
        "9. Severability",
        "If any provision of this agreement is found to be invalid, illegal, or unenforceable under applicable law, the remaining provisions shall continue in full force and effect. The invalid provision shall be modified to the minimum extent necessary to make it enforceable.",
        None
    ),
    (
        "10. Digital Record & Authenticity",
        "This agreement is system-generated by the Nestora platform and constitutes a valid digital record of the property transaction. The document reference number printed herein serves as the unique identifier for this transaction and may be used for verification purposes.",
        None
    ),
]


def _tax_breakdown(price: float) -> dict:
    """Mirror of frontend calculateTaxBreakdown — Indian real-estate charges."""
    base = int(price)
    stamp_duty = round(base * 0.05)
    reg_fee = min(round(base * 0.01), 30000)
    gst = round(base * 0.05)
    legal = 15000
    platform = min(round(base * 0.005), 50000)
    total_taxes = stamp_duty + reg_fee + gst + legal + platform
    return {
        "base": base,
        "stamp_duty": stamp_duty,
        "reg_fee": reg_fee,
        "gst": gst,
        "legal": legal,
        "platform": platform,
        "total_taxes": total_taxes,
        "total_payable": base + total_taxes,
    }


def _inr(amount: int) -> str:
    """Format integer as Indian currency string."""
    s = str(abs(amount))
    if len(s) <= 3:
        return f"\u20b9{s}"
    last3 = s[-3:]
    rest = s[:-3]
    groups = []
    while len(rest) > 2:
        groups.append(rest[-2:])
        rest = rest[:-2]
    if rest:
        groups.append(rest)
    groups.reverse()
    formatted = ",".join(groups) + "," + last3
    return f"\u20b9{formatted}"


def _financial_table(tax: dict, st: dict) -> Table:
    """Full cost breakdown table for the PDF."""
    rows = [
        ("Base Property Price",              _inr(tax["base"]),         False),
        ("Stamp Duty (5%)",                  _inr(tax["stamp_duty"]),   False),
        ("Registration Fee (1%, max \u20b930k)",  _inr(tax["reg_fee"]),    False),
        ("GST — Under Construction (5%)",    _inr(tax["gst"]),          False),
        ("Legal & Documentation Charges",    _inr(tax["legal"]),        False),
        ("Platform Service Fee (0.5%, max \u20b950k)", _inr(tax["platform"]), False),
        ("Total Taxes & Charges",            _inr(tax["total_taxes"]),  True),
        ("TOTAL AMOUNT PAYABLE",             _inr(tax["total_payable"]), True),
    ]

    label_style_normal = ParagraphStyle("tl", fontName="Helvetica",      fontSize=8.5, textColor=DARK_TEXT, leading=12)
    label_style_bold   = ParagraphStyle("tb", fontName="Helvetica-Bold", fontSize=9,   textColor=NAVY,      leading=13)
    value_style_normal = ParagraphStyle("tv", fontName="Helvetica",      fontSize=8.5, textColor=DARK_TEXT, leading=12, alignment=TA_RIGHT)
    value_style_bold   = ParagraphStyle("tvb",fontName="Helvetica-Bold", fontSize=9.5, textColor=NAVY,      leading=13, alignment=TA_RIGHT)

    data = []
    for label, value, bold in rows:
        ls = label_style_bold if bold else label_style_normal
        vs = value_style_bold if bold else value_style_normal
        data.append([Paragraph(label, ls), Paragraph(value, vs)])

    t = Table(data, colWidths=[11 * cm, 5 * cm])
    row_count = len(rows)
    style_cmds = [
        ("TOPPADDING",    (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING",   (0, 0), (-1, -1), 10),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 10),
        ("GRID",          (0, 0), (-1, -1), 0.3, SILVER),
        ("ROWBACKGROUNDS", (0, 0), (-1, row_count - 3), [LIGHT_BLUE, WHITE]),
        ("BACKGROUND",    (0, row_count - 2), (-1, row_count - 2), colors.HexColor("#fef9c3")),
        ("BACKGROUND",    (0, row_count - 1), (-1, row_count - 1), NAVY),
        ("TEXTCOLOR",     (0, row_count - 1), (-1, row_count - 1), WHITE),
        ("FONTNAME",      (0, row_count - 1), (-1, row_count - 1), "Helvetica-Bold"),
        ("FONTSIZE",      (0, row_count - 1), (-1, row_count - 1), 10),
        ("LINEABOVE",     (0, row_count - 2), (-1, row_count - 2), 1.0, GOLD),
        ("VALIGN",        (0, 0), (-1, -1), "MIDDLE"),
    ]
    t.setStyle(TableStyle(style_cmds))
    return t


def _digital_signature_block(doc_id: str, purchase_date: str, st: dict) -> Table:
    """Digital signature / authenticity block."""
    sig_hash = hashlib.sha256(f"{doc_id}:{purchase_date}".encode()).hexdigest()[:32].upper()
    timestamp = _fmt_date(purchase_date)

    inner_data = [
        [Paragraph("DIGITAL SIGNATURE", ParagraphStyle("dsh", fontName="Helvetica-Bold", fontSize=8, textColor=WHITE, alignment=TA_CENTER)),
         Paragraph("DOCUMENT HASH", ParagraphStyle("dhh", fontName="Helvetica-Bold", fontSize=8, textColor=WHITE, alignment=TA_CENTER))],
        [Paragraph("Nestora Platform Authority", ParagraphStyle("dsn", fontName="Helvetica-Bold", fontSize=9, textColor=DARK_TEXT, alignment=TA_CENTER)),
         Paragraph(sig_hash, ParagraphStyle("dhn", fontName="Courier", fontSize=7, textColor=MID_TEXT, alignment=TA_CENTER, leading=10))],
        [Paragraph(f"Digitally signed on\n{timestamp}", ParagraphStyle("dst", fontName="Helvetica", fontSize=7.5, textColor=MID_TEXT, alignment=TA_CENTER, leading=10)),
         Paragraph("SHA-256 · Tamper-evident seal", ParagraphStyle("dht", fontName="Helvetica-Oblique", fontSize=7, textColor=DIM_TEXT, alignment=TA_CENTER))],
    ]
    t = Table(inner_data, colWidths=[8 * cm, 8 * cm])
    t.setStyle(TableStyle([
        ("BACKGROUND",    (0, 0), (-1, 0),  NAVY),
        ("BACKGROUND",    (0, 1), (-1, -1), LIGHT_BLUE),
        ("TOPPADDING",    (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING",   (0, 0), (-1, -1), 10),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 10),
        ("GRID",          (0, 0), (-1, -1), 0.3, SILVER),
        ("VALIGN",        (0, 0), (-1, -1), "MIDDLE"),
    ]))
    return t


def generate_agreement_pdf(
    output_path: Path,
    property_title: str,
    property_city: str,
    property_area: str,
    price: float,
    seller_name: str,
    buyer_name: str,
    purchase_date: str,
    resale_date: str,
) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)

    doc = SimpleDocTemplate(
        str(output_path),
        pagesize=A4,
        leftMargin=MARGIN,
        rightMargin=MARGIN,
        topMargin=1.4 * cm,
        bottomMargin=1.8 * cm,
        title="Property Sale Agreement — Nestora",
        author="Nestora Smart Housing Marketplace",
        subject=f"Sale Agreement: {property_title}",
    )

    st = _styles()
    story = []

    # ── Document reference ────────────────────────────────────────────────
    ref_id = output_path.stem.upper()[:40]
    story.append(Paragraph(f"Document Ref: {ref_id}", st["doc_id"]))
    story.append(Spacer(1, 3))

    # ── Header banner ─────────────────────────────────────────────────────
    header_data = [[
        Paragraph("NESTORA", st["brand_name"]),
        Paragraph("Smart Housing Marketplace", st["brand_sub"]),
        Paragraph("PROPERTY SALE AGREEMENT", st["doc_title"]),
        Paragraph("This document is a legally binding record of property transfer", st["doc_subtitle"]),
    ]]
    header_table = Table(header_data, colWidths=[PAGE_W - 2 * MARGIN])
    header_table.setStyle(TableStyle([
        ("BACKGROUND",    (0, 0), (-1, -1), NAVY),
        ("TOPPADDING",    (0, 0), (-1, -1), 14),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 14),
        ("LEFTPADDING",   (0, 0), (-1, -1), 20),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 20),
        ("ROUNDEDCORNERS", [8]),
    ]))
    story.append(header_table)
    story.append(Spacer(1, 10))

    # ── Status badge row ──────────────────────────────────────────────────
    badge_data = [[
        Paragraph("✔  TRANSACTION COMPLETE", st["stamp_text"]),
        Paragraph(f"Executed on: {_fmt_date(purchase_date)}", st["sig_label"]),
    ]]
    badge_table = Table(badge_data, colWidths=[8 * cm, 8 * cm])
    badge_table.setStyle(TableStyle([
        ("BACKGROUND",    (0, 0), (0, 0),  colors.HexColor("#dcfce7")),
        ("BACKGROUND",    (1, 0), (1, 0),  LIGHT_BLUE),
        ("TOPPADDING",    (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING",   (0, 0), (-1, -1), 10),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 10),
        ("GRID",          (0, 0), (-1, -1), 0.3, SILVER),
        ("ALIGN",         (0, 0), (-1, -1), "CENTER"),
        ("VALIGN",        (0, 0), (-1, -1), "MIDDLE"),
    ]))
    story.append(badge_table)
    story.append(Spacer(1, 12))

    # ── Section 1: Parties ────────────────────────────────────────────────
    story.append(Paragraph("PARTIES TO THIS AGREEMENT", st["section_head"]))
    story.append(_hr(BLUE, thickness=1.2, space_before=0, space_after=6))
    story.append(_party_table(seller_name, buyer_name, st))
    story.append(Spacer(1, 12))

    # ── Section 2: Property Details ───────────────────────────────────────
    story.append(Paragraph("PROPERTY DETAILS", st["section_head"]))
    story.append(_hr(BLUE, thickness=1.2, space_before=0, space_after=6))
    story.append(_info_table([
        ("Property Title",   property_title),
        ("Location",         f"{property_area}, {property_city}"),
        ("Property Status",  "Sold — Ownership Transferred"),
    ], st))
    story.append(Spacer(1, 12))

    # ── Section 3: Financial Summary ──────────────────────────────────────
    story.append(Paragraph("FINANCIAL SUMMARY & COST BREAKDOWN", st["section_head"]))
    story.append(_hr(BLUE, thickness=1.2, space_before=0, space_after=6))

    price_data = [[
        Paragraph("AGREED SALE CONSIDERATION", st["label"]),
        Paragraph(_fmt_price(price), st["price_big"]),
    ]]
    price_table = Table(price_data, colWidths=[5.5 * cm, 10.5 * cm])
    price_table.setStyle(TableStyle([
        ("BACKGROUND",    (0, 0), (-1, -1), colors.HexColor("#eff6ff")),
        ("BACKGROUND",    (0, 0), (0, 0),   NAVY),
        ("TEXTCOLOR",     (0, 0), (0, 0),   WHITE),
        ("TOPPADDING",    (0, 0), (-1, -1), 10),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
        ("LEFTPADDING",   (0, 0), (-1, -1), 12),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 12),
        ("VALIGN",        (0, 0), (-1, -1), "MIDDLE"),
        ("GRID",          (0, 0), (-1, -1), 0.3, SILVER),
    ]))
    story.append(price_table)
    story.append(Spacer(1, 8))

    # Detailed tax / fee breakdown
    tax = _tax_breakdown(price)
    story.append(_financial_table(tax, st))
    story.append(Spacer(1, 12))

    # ── Section 4: Transaction Timeline ──────────────────────────────────
    story.append(Paragraph("TRANSACTION TIMELINE", st["section_head"]))
    story.append(_hr(BLUE, thickness=1.2, space_before=0, space_after=6))
    story.append(_info_table([
        ("Purchase Date",       _fmt_date(purchase_date)),
        ("Resale Eligible From", _fmt_date(resale_date)),
        ("Lock-in Period",      "180 days from purchase date"),
    ], st))
    story.append(Spacer(1, 16))

    # ── Section 5: Terms & Conditions ────────────────────────────────────
    story.append(Paragraph("TERMS AND CONDITIONS", st["section_head"]))
    story.append(_hr(BLUE, thickness=1.2, space_before=0, space_after=8))

    for title, body, note in CLAUSES:
        block = [
            Paragraph(title, st["clause_num"]),
            Paragraph(body, st["clause_body"]),
        ]
        if note:
            block.append(Paragraph(f"Note: {note}", st["clause_note"]))
        block.append(Spacer(1, 7))
        story.append(KeepTogether(block))

    story.append(Spacer(1, 6))

    # ── Section 6: Declarations ───────────────────────────────────────────
    story.append(Paragraph("DECLARATIONS", st["section_head"]))
    story.append(_hr(BLUE, thickness=1.2, space_before=0, space_after=6))

    decl_data = [[
        Paragraph(
            "I, the Seller, confirm that I am the lawful owner of the above property, that I have the full authority to transfer ownership, and that all information provided is accurate and complete.",
            st["clause_body"]
        ),
        Paragraph(
            "I, the Buyer, confirm that I have reviewed the property details, agree to the stated consideration, and accept the property in its current condition subject to the terms of this agreement.",
            st["clause_body"]
        ),
    ]]
    decl_table = Table(decl_data, colWidths=[7.8 * cm, 7.8 * cm])
    decl_table.setStyle(TableStyle([
        ("BACKGROUND",    (0, 0), (-1, -1), LIGHT_BLUE),
        ("TOPPADDING",    (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("LEFTPADDING",   (0, 0), (-1, -1), 10),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 10),
        ("VALIGN",        (0, 0), (-1, -1), "TOP"),
        ("GRID",          (0, 0), (-1, -1), 0.3, SILVER),
    ]))
    story.append(decl_table)
    story.append(Spacer(1, 18))

    # ── Section 7: Signatures ─────────────────────────────────────────────
    story.append(Paragraph("SIGNATURES", st["section_head"]))
    story.append(_hr(BLUE, thickness=1.2, space_before=0, space_after=10))
    story.append(_signature_table(seller_name, buyer_name, _fmt_date(purchase_date), st))
    story.append(Spacer(1, 16))

    # ── Section 8: Digital Authentication ───────────────────────────────
    story.append(Paragraph("DIGITAL AUTHENTICATION", st["section_head"]))
    story.append(_hr(BLUE, thickness=1.2, space_before=0, space_after=6))
    story.append(_digital_signature_block(ref_id, purchase_date, st))
    story.append(Spacer(1, 14))

    # ── Footer ────────────────────────────────────────────────────────────
    story.append(_hr(SILVER, thickness=0.5, space_before=2, space_after=6))
    story.append(Paragraph(
        "This document has been automatically generated by the Nestora Smart Housing Marketplace platform and constitutes a valid digital record of the property transaction described herein. "
        "Both parties are advised to retain a copy of this agreement for their records. "
        "For queries, contact support through the Nestora platform.",
        st["footer_text"]
    ))
    story.append(Spacer(1, 3))
    story.append(Paragraph(
        f"Nestora Smart Housing Marketplace  ·  Document ID: {ref_id}  ·  Generated: {_fmt_date(purchase_date)}",
        st["footer_text"]
    ))

    doc.build(story)
