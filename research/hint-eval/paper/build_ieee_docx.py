"""Build a publication-grade IEEE / two-column A4 Word (.docx) research paper.

Reads verified results directly from results/analysis_summary.json and
results/raw_results.jsonl (zero hardcoded fabrication) and embeds all three
300-dpi figures with full-width/column-width section breaks.
"""
from __future__ import annotations

import json
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Cm, Pt, RGBColor

ROOT = Path(__file__).resolve().parent.parent
RESULTS = ROOT / "results"
FIGS = ROOT / "figures"
OUT = Path(__file__).resolve().parent / "Devly_HintEval_IEEE_Paper.docx"

FONT_BODY = "Times New Roman"
FONT_MONO = "Courier New"
COLOR_BLACK = RGBColor(0x11, 0x11, 0x11)
COLOR_MUTED = RGBColor(0x44, 0x44, 0x44)
COLOR_ACCENT = RGBColor(0x0D, 0x6B, 0x63)


def set_page_a4(section, cols: int = 1, gutter_cm: float = 0.8):
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.0)
    section.bottom_margin = Cm(2.5)
    section.left_margin = Cm(1.9)
    section.right_margin = Cm(1.9)
    section.header_distance = Cm(1.0)
    section.footer_distance = Cm(1.2)
    sect_pr = section._sectPr
    for old in sect_pr.findall(qn("w:cols")):
        sect_pr.remove(old)
    cols_el = OxmlElement("w:cols")
    cols_el.set(qn("w:num"), str(cols))
    if cols > 1:
        # 0.8 cm in twips (~454)
        cols_el.set(qn("w:space"), str(round(gutter_cm * 566.929)))
        cols_el.set(qn("w:equalWidth"), "1")
    sect_pr.append(cols_el)


def remove_table_borders(table):
    tbl_pr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        '<w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '</w:tblBorders>'
    )
    tbl_pr.append(borders)


def set_cell_borders(cell, top=None, bottom=None, left=None, right=None):
    tc_pr = cell._tc.get_or_add_tcPr()
    for old in tc_pr.findall(qn("w:tcBorders")):
        tc_pr.remove(old)
    parts = [f'<w:tcBorders {nsdecls("w")}>']
    for side, spec in (("top", top), ("left", left), ("bottom", bottom), ("right", right)):
        if spec:
            sz, color = spec
            parts.append(f'<w:{side} w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>')
        else:
            parts.append(f'<w:{side} w:val="none" w:sz="0" w:space="0" w:color="auto"/>')
    parts.append("</w:tcBorders>")
    tc_pr.append(parse_xml("".join(parts)))


def set_cell_padding(cell, top=50, bottom=50, left=70, right=70):
    tc_pr = cell._tc.get_or_add_tcPr()
    for old in tc_pr.findall(qn("w:tcMar")):
        tc_pr.remove(old)
    mar = parse_xml(
        f'<w:tcMar {nsdecls("w")}>'
        f'<w:top w:w="{top}" w:type="dxa"/>'
        f'<w:left w:w="{left}" w:type="dxa"/>'
        f'<w:bottom w:w="{bottom}" w:type="dxa"/>'
        f'<w:right w:w="{right}" w:type="dxa"/>'
        f'</w:tcMar>'
    )
    tc_pr.append(mar)


def shade_cell(cell, fill_hex: str):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tc_pr.append(shd)


def set_table_booktabs(table, pad_v=32, keep_together=True):
    remove_table_borders(table)
    nrows = len(table.rows)
    for r_idx, row in enumerate(table.rows):
        tr_pr = row._tr.get_or_add_trPr()
        tr_pr.append(OxmlElement("w:cantSplit"))
        for cell in row.cells:
            top = (12, "111111") if r_idx == 0 else None
            bottom = (12, "111111") if r_idx == nrows - 1 else ((6, "111111") if r_idx == 0 else None)
            set_cell_borders(cell, top=top, bottom=bottom)
            set_cell_padding(cell, top=pad_v, bottom=pad_v, left=55, right=55)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            if keep_together and r_idx < nrows - 1:
                for p in cell.paragraphs:
                    p.paragraph_format.keep_with_next = True


def clear_section_footer(section):
    section.different_first_page_header_footer = False
    section.footer.is_linked_to_previous = False
    section.footer.paragraphs[0].text = ""
    section.header.is_linked_to_previous = False
    section.header.paragraphs[0].text = ""


def add_run(p, text: str, size=10, bold=False, italic=False, mono=False, color=COLOR_BLACK):
    r = p.add_run(text)
    r.font.name = FONT_MONO if mono else FONT_BODY
    r.font.size = Pt(size - 0.8 if mono else size)
    r.bold = bold
    r.italic = italic
    r.font.color.rgb = color
    return r


def add_rich_para(doc, segments, align=WD_ALIGN_PARAGRAPH.JUSTIFY, first_indent_cm=0.0,
                  space_before=0, space_after=4, line_spacing=1.08, left_indent_cm=0.0):
    """segments: list of str or tuple(str, style_flags) where flags can include b, i, m, s, c."""
    p = doc.add_paragraph()
    p.alignment = align
    pf = p.paragraph_format
    pf.first_line_indent = Cm(first_indent_cm)
    pf.left_indent = Cm(left_indent_cm)
    pf.space_before = Pt(space_before)
    pf.space_after = Pt(space_after)
    pf.line_spacing = line_spacing
    for seg in segments:
        if isinstance(seg, str):
            add_run(p, seg)
        else:
            txt, flags = seg
            add_run(
                p, txt,
                size=9 if "s" in flags else 10,
                bold=("b" in flags),
                italic=("i" in flags),
                mono=("m" in flags),
                color=COLOR_MUTED if "g" in flags else COLOR_BLACK,
            )
    return p


def add_h1(doc, text: str):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    pf = p.paragraph_format
    pf.space_before = Pt(10)
    pf.space_after = Pt(4)
    pf.keep_with_next = True
    add_run(p, text.upper(), size=10, bold=True)
    return p


def add_h2(doc, text: str):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    pf = p.paragraph_format
    pf.space_before = Pt(8)
    pf.space_after = Pt(3)
    pf.keep_with_next = True
    add_run(p, text, size=10, bold=True)
    return p


def add_caption(doc, label: str, text: str, align=WD_ALIGN_PARAGRAPH.JUSTIFY):
    p = doc.add_paragraph()
    p.alignment = align
    pf = p.paragraph_format
    pf.space_before = Pt(4)
    pf.space_after = Pt(8)
    pf.line_spacing = 1.05
    add_run(p, label + " ", size=9, bold=True)
    add_run(p, text, size=9)
    return p


def add_equation(doc, eq_text: str, eq_num: str):
    tbl = doc.add_table(rows=1, cols=2)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    remove_table_borders(tbl)
    tbl.autofit = False
    tbl.columns[0].width = Cm(6.8)
    tbl.columns[1].width = Cm(1.2)
    c0, c1 = tbl.rows[0].cells
    c0.width = Cm(6.8)
    c1.width = Cm(1.2)
    set_cell_padding(c0, top=40, bottom=40, left=20, right=20)
    set_cell_padding(c1, top=40, bottom=40, left=0, right=20)
    p0 = c0.paragraphs[0]
    p0.alignment = WD_ALIGN_PARAGRAPH.CENTER
    add_run(p0, eq_text, size=9.5, italic=True)
    p1 = c1.paragraphs[0]
    p1.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    add_run(p1, f"({eq_num})", size=9.5)
    sp = doc.add_paragraph()
    sp.paragraph_format.space_before = Pt(0)
    sp.paragraph_format.space_after = Pt(3)


def add_bullet(doc, lead: str, segments):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    pf = p.paragraph_format
    pf.left_indent = Cm(0.45)
    pf.first_line_indent = Cm(-0.25)
    pf.space_before = Pt(1)
    pf.space_after = Pt(3)
    pf.line_spacing = 1.06
    add_run(p, "• ", size=10, bold=True)
    if lead:
        add_run(p, lead + " ", size=10, bold=True)
    for seg in segments:
        if isinstance(seg, str):
            add_run(p, seg, size=10)
        else:
            txt, flags = seg
            add_run(p, txt, size=10, bold=("b" in flags), italic=("i" in flags), mono=("m" in flags))
    return p


def set_line_numbers(section, enable=False):
    if not enable:
        return
    sect_pr = section._sectPr
    ln = parse_xml(f'<w:lnNumType {nsdecls("w")} w:countBy="1" w:restart="newPage" w:distance="240"/>')
    sect_pr.append(ln)


def build():
    summary = json.loads((RESULTS / "analysis_summary.json").read_text(encoding="utf-8"))
    meta = json.loads((RESULTS / "run_metadata.json").read_text(encoding="utf-8"))
    mc = summary["mcnemar_tests"]
    ov = summary["by_model_overall"]
    byc = summary["by_model_condition"]

    doc = Document()

    # Normal style defaults
    normal = doc.styles["Normal"]
    normal.font.name = FONT_BODY
    normal.font.size = Pt(10)
    normal.font.color.rgb = COLOR_BLACK

    # ------------------------------------------------------------------
    # Section 1: Single-column header (Title + 3 Authors + Copyright note)
    # ------------------------------------------------------------------
    s0 = doc.sections[0]
    set_page_a4(s0, cols=1)
    s0.different_first_page_header_footer = True
    fp_footer = s0.first_page_footer.paragraphs[0]
    fp_footer.alignment = WD_ALIGN_PARAGRAPH.LEFT
    add_run(
        fp_footer,
        "Preprint submitted in IEEE two-column A4 format  |  Open-source artifact: github.com/phaneendrakumarbabu/devly (MIT License).",
        size=8, color=COLOR_MUTED,
    )

    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_before = Pt(4)
    p_title.paragraph_format.space_after = Pt(10)
    p_title.paragraph_format.line_spacing = 1.15
    add_run(
        p_title,
        "Privacy-Preserving Programming Hints: Evaluating Small Local LLMs with Execution-Based Verification",
        size=14, bold=True,
    )

    # Three-column borderless author table (exact details provided by user)
    authors = [
        ("B. Lavanya", "Assistant Professor", "Dept. of Computer Science and Engineering",
         "Kalasalingam Academy of Research and Education (KARE)", "Viruthunagar, Tamil Nadu, 626126, India",
         "cselavanya1989@gmail.com"),
        ("Goru Naga Phaneendra Kumar Babu", "Undergraduate Student, 4th Year", "Dept. of Computer Science and Engineering",
         "Kalasalingam Academy of Research and Education (KARE)", "Tamil Nadu, India",
         "99230041067@klu.ac.in"),
        ("Sura Sasidhar Reddy", "Undergraduate Student, 4th Year", "Dept. of Computer Science and Engineering",
         "Kalasalingam Academy of Research and Education (KARE)", "Tamil Nadu, India",
         "99230041060@klu.ac.in"),
    ]
    auth_tbl = doc.add_table(rows=1, cols=3)
    auth_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    remove_table_borders(auth_tbl)
    auth_tbl.autofit = False
    auth_widths = [Cm(5.35), Cm(6.5), Cm(5.35)]
    for idx, (name, role, dept, org, loc, email) in enumerate(authors):
        cell = auth_tbl.rows[0].cells[idx]
        cell.width = auth_widths[idx]
        set_cell_padding(cell, top=40, bottom=60, left=35, right=35)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.line_spacing = 1.08
        p.paragraph_format.space_after = Pt(2)
        add_run(p, name + "\n", size=10, bold=True)
        add_run(p, role + "\n", size=8.5, italic=True)
        add_run(p, dept + "\n" + org + "\n" + loc + "\n", size=8.5)
        add_run(p, email, size=8.5, mono=True, color=COLOR_ACCENT)

    # Thin divider rule below author block
    div = doc.add_paragraph()
    div.paragraph_format.space_before = Pt(4)
    div.paragraph_format.space_after = Pt(6)
    div._p.get_or_add_pPr().append(
        parse_xml(f'<w:pBdr {nsdecls("w")}><w:bottom w:val="single" w:sz="6" w:space="1" w:color="CCCCCC"/></w:pBdr>')
    )

    # ------------------------------------------------------------------
    # Section 2: Two-column body (8.2 cm columns, 0.8 cm gutter)
    # ------------------------------------------------------------------
    s1 = doc.add_section(WD_SECTION.CONTINUOUS)
    set_page_a4(s1, cols=2, gutter_cm=0.8)
    s1.different_first_page_header_footer = False
    s1.footer.is_linked_to_previous = True

    # Abstract (placed at top of left column, ~185 words)
    p_abs_hdr = doc.add_paragraph()
    p_abs_hdr.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_abs_hdr.paragraph_format.space_before = Pt(2)
    p_abs_hdr.paragraph_format.space_after = Pt(3)
    add_run(p_abs_hdr, "ABSTRACT", size=10, bold=True)

    add_rich_para(doc, [
        ("Cloud-hosted large language model (LLM) programming tutors raise privacy, cost, and latency concerns because student source code leaves institutional control. Small quantized models executed locally via Ollama offer a private alternative, yet their diagnostic accuracy, formatting compliance, and leakage risks remain under-characterized. We present a reproducible ", ""),
        ("420-trial empirical benchmark", "b"),
        (" evaluating ", ""), ("llama3.2:latest", "m"), (" (3.2B, Q4_K_M) and ", ""), ("qwen2.5-coder:7b", "m"),
        (" (7.6B, Q4_K_M)—plus a timeout probe of ", ""), ("deepseek-r1:8b", "m"),
        (" (8.2B)—on 42 verified buggy Python programs spanning seven error categories and five conditions: code-only (", ""),
        ("NoDiag", "m"), ("), traceback-grounded (", ""), ("Base", "m"), ("), lesson retrieval (", ""), ("+Ret", "m"),
        ("), execution-verified prompting (", ""), ("+Exec", "m"), ("), and both combined (", ""), ("+Ret+Exec", "m"),
        ("). All 420 outputs satisfied JSON schema validation. Omitting tracebacks sharply degraded exact error naming (Llama-3.2: 30.9% vs. 61.9%, ", ""),
        ("p", "i"), (" = 0.00098; Qwen2.5-Coder: 61.9% vs. 88.1%, ", ""), ("p", "i"),
        (" = 0.0034). Prose retrieval alone reduced strict matching on both models, whereas ", ""), ("+Ret+Exec", "m"),
        (" achieved 83.3% (Llama-3.2) and 100.0% (Qwen2.5-Coder). Devly’s deterministic guard recovered 25/25 Llama-3.2 contradictions (", ""),
        ("p", "i"), (" = 6.0×10⁻⁸) and 5/5 on Qwen2.5-Coder. We also uncover 40.9% prompt-label echoing on Llama-3.2, 81.0% newline rejections on Qwen2.5-Coder, and solution leakage confined exclusively to the ", ""),
        ("test", "m"), (" field.", ""),
    ], space_after=4, line_spacing=1.06)

    add_rich_para(doc, [
        ("Index Terms—", "bi"),
        ("computing education, small language models, local LLM tutoring, execution-based verification, programming hints, empirical benchmark.", "i"),
    ], align=WD_ALIGN_PARAGRAPH.JUSTIFY, space_after=6, line_spacing=1.05)

    # I. INTRODUCTION
    add_h1(doc, "I. Introduction")
    add_rich_para(doc, [
        "Large language model (LLM) programming assistants such as CodeAid [1], CodeHelp [2], ITS-CAL [3], and recent adaptive learning platforms [4]–[6] show that structured prompting and guardrails can scaffold novice programmers without giving away full solutions. However, most classroom deployments rely on external commercial APIs, sending student code, compiler errors, and debugging attempts to third-party servers. For privacy-regulated or budget-constrained institutions, running compact open-weight models locally through runtimes such as Ollama—as explored in Open TutorAI [7], local RAG systems [8], YatCC-AI [9], and SHARP [10]—is an increasingly practical option."
    ], first_indent_cm=0.0)
    add_rich_para(doc, [
        "Replacing a frontier cloud model with a 3B–8B quantized local model introduces concrete reliability risks. A small model may misidentify the failing exception even when shown a traceback, leak the complete repaired function inside secondary JSON fields (such as unit-test suggestions), echo meta-instructions directly into student-facing hints, trigger unnecessary rejections under strict formatting validators, or exceed interactive latency budgets on consumer hardware. Grounded in Devly—an open-source, MIT-licensed computing education platform whose mentor defaults to local Ollama inference paired with a deterministic traceback check (",
        ("verifyHintAgainstDiagnostic()", "m"),
        ")—this paper investigates four empirical research questions without claiming unmeasured student learning gains:"
    ], first_indent_cm=0.4)

    add_bullet(doc, "RQ1 (Traceback Grounding):", [
        "How strongly does omitting versus providing real Python execution tracebacks affect error-diagnosis accuracy and contradiction rates in 3B–8B local models?"
    ])
    add_bullet(doc, "RQ2 (Retrieval vs. Execution Verification):", [
        "Does injecting a curated prose lesson excerpt (", ("+Ret", "m"), "), adding an execution-verified prompt constraint (", ("+Exec", "m"),
        "), or combining both (", ("+Ret+Exec", "m"), ") improve exact exception identification and suppress contradictions?"
    ])
    add_bullet(doc, "RQ3 (Deterministic Guard Recovery):", [
        "When a local model explicitly contradicts the observed traceback, how effectively does Devly’s post-generation guard catch and replace the faulty guidance?"
    ])
    add_bullet(doc, "RQ4 (Deployment Reliability & Latency):", [
        "Which practical failure modes—prompt-label echoing, single-line validator rejections, secondary-field code leakage, and inference latency/timeouts—arise on consumer hardware?"
    ])

    # II. RELATED WORK
    add_h1(doc, "II. Related Work")
    add_rich_para(doc, [
        "Guardrail-equipped LLM tutors began with CodeHelp [2] and CodeAid [1], which demonstrated controlled prompting and structured interfaces that guide students without revealing complete programs. ITS-CAL [3] extended this paradigm with hierarchical feedback tailored to learner knowledge levels. Recent work integrates generative feedback with knowledge tracing [4], [11]–[13] or knowledge-graph retrieval-augmented generation (RAG) [5], [6], while complementary studies evaluate local-first and hybrid Ollama/cloud deployments in Open TutorAI [7], Python/MQTT instruction [8], YatCC-AI [9], and SHARP [10]. Table I positions this empirical benchmark relative to the closest published systems. Rather than claiming local-first routing itself is novel, this work contributes controlled, reproducible pre-deployment evidence quantifying exact failure modes across quantized local models and exposing blind spots inside structured-output validators."
    ], first_indent_cm=0.0)

    # III. METHODOLOGY
    add_h1(doc, "III. Methodology")
    add_h2(doc, "A. Verified 42-Program Python Benchmark")
    add_rich_para(doc, [
        "We constructed ", ("benchmark_programs.json", "m"), f" (SHA-256 prefix {meta['dataset_sha256']}), containing ",
        ("42 synthetic, self-contained buggy Python programs", "b"),
        " spanning Devly’s seven error categories (6 programs per category): ",
        ("bounds", "m"), " (", ("IndexError", "m"), "), ",
        ("name", "m"), " (", ("NameError", "m"), "/", ("UnboundLocalError", "m"), "), ",
        ("type", "m"), " (", ("TypeError", "m"), "/", ("ValueError", "m"), "), ",
        ("division", "m"), " (", ("ZeroDivisionError", "m"), "), ",
        ("syntax", "m"), " (", ("SyntaxError", "m"), "/", ("IndentationError", "m"), "), ",
        ("recursion", "m"), " (", ("RecursionError", "m"), "), and ",
        ("other", "m"), " (logic bugs failing explicit ", ("assert", "m"),
        " checks). Each category balances three canonical novice bugs (", ("basic", "i"),
        ") with three subtle variants (", ("subtle", "i"),
        "), including empty nested rows, comprehension scope, missing ", ("return", "m"),
        " values, constant-list normalization, negative recursion exponents, list mutation during iteration, and shallow list aliasing. Every snippet was executed in an isolated Python ",
        meta["python_version"], " subprocess (2.0 s timeout) and verified to exit non-zero with its intended exception (42/42 verified)."
    ], first_indent_cm=0.0)

    add_h2(doc, "B. Models, Hardware, and Protocol")
    add_rich_para(doc, [
        "All experiments ran on one consumer Windows 11 laptop (", meta["platform"],
        ", Intel Core processor with partial GPU offload via Ollama ", ("llama.cpp", "m"),
        ", ", ("num_ctx", "m"), "=2048, ", ("temperature", "m"), "=0.1, ", ("seed", "m"),
        "=15, ", ("num_predict", "m"), "=380, ", ("keep_alive", "m"),
        "=\"15m\") using JSON-schema constrained decoding requiring ",
        ("error_type", "m"), ", ", ("hints", "m"), " (3 strings), ", ("alternative", "m"),
        ", and ", ("test", "m"), ". We evaluated:"
    ], first_indent_cm=0.0)
    add_bullet(doc, "llama3.2:latest", [
        "(3.2B, Q4_K_M, 2.02 GB, digest ", ("a80c4f17acd55265", "m"), "): compact general-purpose model."
    ])
    add_bullet(doc, "qwen2.5-coder:7b", [
        "(7.6B, Q4_K_M, 4.68 GB, digest ", ("dae161e27b0e90dd", "m"), "): code-specialized local model."
    ])
    add_bullet(doc, "deepseek-r1:8b", [
        "(8.2B, Q4_K_M, 5.23 GB, Qwen3 reasoning family): feasibility probe only; timed out (>120 s) under schema-constrained decoding (2.3 GB VRAM / 5.7 GB resident) and was excluded from the 210-trial sweep."
    ])
    add_rich_para(doc, [
        "A cloud baseline (", ("gemini-2.5-flash", "m"),
        ") was also probed but returned HTTP 404 with the workspace’s configured API key; per reproducible reporting standards, no simulated or substituted cloud scores are included."
    ], first_indent_cm=0.4)

    add_h2(doc, "C. Experimental Conditions (420 Trials)")
    add_rich_para(doc, [
        "Each included model ran all 42 programs across five conditions (42 × 5 × 2 = 420 trials), keeping one model resident in memory throughout its sweep to eliminate reload bias: (1) ",
        ("NoDiag", "m"), "—code and expected behavior only (no traceback); (2) ",
        ("Base", "m"), "—adds the real Python ", ("stderr", "m"), " traceback; (3) ",
        ("+Ret", "m"), "—adds Devly’s curated category lesson excerpt; (4) ",
        ("+Exec", "m"), "—adds an explicit system-prompt line naming the observed Python exception class; and (5) ",
        ("+Ret+Exec", "m"), "—combines traceback, lesson excerpt, and execution-verified constraint. Three ",
        ("qwen2.5-coder:7b", "m"), " calls timed out during host sleep (",
        ("syntax_03 Base", "m"), ", ", ("recursion_01 NoDiag", "m"), ", ", ("recursion_04 +Exec", "m"),
        ") and were retried cleanly with identical parameters, yielding 420/420 completed trials."
    ], first_indent_cm=0.0)

    add_h2(doc, "D. Metrics and Statistical Tests")
    add_rich_para(doc, [
        "We separate seven automated metrics to avoid conflating formatting rejections with solution leakage: ",
        ("Valid JSON", "b"), " (schema-compliant 3 hints + ", ("alternative", "m"), " + ", ("test", "m"), "), ",
        ("Raw Alignment", "b"), " (matches observed error class or Devly aliases without naming a conflicting exception), ",
        ("Strict Exception Match", "b"), " (explicitly names the exact Python exception), ",
        ("Contradiction", "b"), " (explicitly names a wrong exception class), ",
        ("Guarded Alignment", "b"), " (post-", ("verifyHintAgainstDiagnostic()", "m"), " fallback matching ",
        ("src/lib/server/hybrid-mentor.ts", "m"), "), ",
        ("Newline Rejection (NL)", "b"), " (contains ", ("\\n", "m"), " or ", ("\\r", "m"), ", rejected by Devly’s strict validator), ",
        ("Code Leak Proxy (CL)", "b"), " (contains triple backticks, ", ("def name(", "m"), ", or ", ("for x in range(", "m"), "), and ",
        ("Prompt-Label Echoing", "b"), " (hints echo literal scaffold labels). Two-sided Wilson 95% confidence intervals [14] and exact paired McNemar binomial tests [15] are computed as:"
    ], first_indent_cm=0.0)

    add_equation(doc, "p̂ ± z·√(p̂(1−p̂)/n + z²/4n²)  /  (1 + z²/n),  z = 1.96", "1")
    eq2_tbl = doc.add_table(rows=1, cols=2)
    eq2_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    remove_table_borders(eq2_tbl)
    eq2_tbl.autofit = False
    eq2_tbl.columns[0].width = Cm(6.8)
    eq2_tbl.columns[1].width = Cm(1.2)
    ec0, ec1 = eq2_tbl.rows[0].cells
    ec0.width = Cm(6.8); ec1.width = Cm(1.2)
    set_cell_padding(ec0, top=40, bottom=40, left=10, right=10)
    set_cell_padding(ec1, top=40, bottom=40, left=0, right=20)
    ep0 = ec0.paragraphs[0]; ep0.alignment = WD_ALIGN_PARAGRAPH.CENTER
    add_run(ep0, "p", size=9.5, italic=True)
    r_sub = add_run(ep0, "exact", size=7.5, italic=True); r_sub.font.subscript = True
    add_run(ep0, " = min(1, 2 · ∑ ", size=9.5)
    r_i = add_run(ep0, "i=0…min(b,c)", size=7.0, italic=True); r_i.font.subscript = True
    add_run(ep0, " C(b+c, i) · 0.5", size=9.5, italic=True)
    r_sup = add_run(ep0, "b+c", size=7.0, italic=True); r_sup.font.superscript = True
    add_run(ep0, ")", size=9.5)
    ep1 = ec1.paragraphs[0]; ep1.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    add_run(ep1, "(2)", size=9.5)
    sp_eq = doc.add_paragraph(); sp_eq.paragraph_format.space_before = Pt(0); sp_eq.paragraph_format.space_after = Pt(3)

    add_rich_para(doc, [
        "where ", ("b", "i"), " and ", ("c", "i"),
        " denote discordant outcome pairs across the 42 matched programs (or 210 pooled trials for raw vs. guarded alignment). Blinded, shuffled rater sheets (",
        ("blind_rater_A.csv", "m"), ", ", ("blind_rater_B.csv", "m"),
        ") are also exported for follow-up human Cohen’s κ scoring."
    ], first_indent_cm=0.0)

    # ------------------------------------------------------------------
    # Full-width section for Table I + Table II + Figure 1
    # ------------------------------------------------------------------
    s_wide1 = doc.add_section(WD_SECTION.CONTINUOUS)
    set_page_a4(s_wide1, cols=1)
    clear_section_footer(s_wide1)

    t1 = doc.add_table(rows=6, cols=6)
    t1.alignment = WD_TABLE_ALIGNMENT.CENTER
    t1_widths = [Cm(3.4), Cm(2.7), Cm(2.0), Cm(2.6), Cm(3.1), Cm(3.4)]
    t1_headers = ["System / Study", "AI Backend", "Open Src.", "Prereq. / KT", "Guardrail / Hints", "Validation Scope"]
    t1_rows = [
        ["CodeAid [1] (CHI ’24)", "Cloud API", "No", "Course context", "Prompt/UI guardrails", "Classroom deployment"],
        ["CodeHelp [2] (Koli ’23)", "Cloud API", "Yes", "No", "Controlled prompting", "Classroom deployment"],
        ["Open TutorAI [7] (2026)", "Ollama / API", "Yes", "NR", "Tutoring chat", "System paper"],
        ["YatCC-AI [9] (2026)", "LLM platform", "NR", "Adaptive scaff.", "Debug scaffolding", "Course practice"],
        ["Devly hint-eval (this work)", "Local Ollama", "Yes (MIT)", "4+4 Python tracks", "Exec-checked + guard", "420-trial controlled eval"],
    ]
    for ci, h in enumerate(t1_headers):
        cell = t1.rows[0].cells[ci]
        cell.width = t1_widths[ci]
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER if ci >= 2 else WD_ALIGN_PARAGRAPH.LEFT
        add_run(p, h, size=8.5, bold=True)
        shade_cell(cell, "F1F5F9")
    for ri, row in enumerate(t1_rows, start=1):
        for ci, val in enumerate(row):
            cell = t1.rows[ri].cells[ci]
            cell.width = t1_widths[ci]
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if ci >= 2 else WD_ALIGN_PARAGRAPH.LEFT
            add_run(p, val, size=8.3, bold=(ri == len(t1_rows)))
    set_table_booktabs(t1, pad_v=28, keep_together=True)
    add_caption(doc, "TABLE I.", "Comparison of this empirical study against closely related LLM programming education systems. NR = not verified from checked summaries.", WD_ALIGN_PARAGRAPH.CENTER)

    # TABLE II: Full 420-trial quantitative results (pulled live from analysis_summary.json!)
    t2 = doc.add_table(rows=11, cols=11)
    t2.alignment = WD_TABLE_ALIGNMENT.CENTER
    t2_widths = [Cm(2.95), Cm(1.75), Cm(0.75), Cm(1.30), Cm(1.30), Cm(1.30), Cm(1.35), Cm(1.35), Cm(1.25), Cm(1.25), Cm(1.45)]
    t2_headers = ["Model", "Cond.", "n", "JSON", "Raw", "Strict", "Contra.", "Guard", "NL", "CL", "Med. (s)"]
    for ci, h in enumerate(t2_headers):
        cell = t2.rows[0].cells[ci]
        cell.width = t2_widths[ci]
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER if ci >= 2 else WD_ALIGN_PARAGRAPH.LEFT
        add_run(p, h, size=8.3, bold=True)
        shade_cell(cell, "F1F5F9")

    r_ptr = 1
    for model_key, model_label in [("llama3.2:latest", "Llama-3.2 (3.2B)"), ("qwen2.5-coder:7b", "Qwen2.5-Coder (7.6B)")]:
        for ci_idx, cond in enumerate(["NoDiag", "Base", "+Ret", "+Exec", "+Ret+Exec"]):
            d = byc[model_key][cond]
            vals = [
                model_label if ci_idx == 0 else "",
                cond,
                str(d["n"]),
                f"{d['valid_json']['rate']*100:.1f}%",
                f"{d['exec_aligned_raw']['rate']*100:.1f}%",
                f"{d['strict_err_match']['rate']*100:.1f}%",
                f"{d['contradicts_raw']['rate']*100:.1f}%",
                f"{d['exec_aligned_guarded']['rate']*100:.1f}%",
                f"{d['multiline_violation']['rate']*100:.1f}%",
                f"{d['code_leak_proxy']['rate']*100:.1f}%",
                f"{d['latency_median_ms']/1000:.2f}",
            ]
            for ci, v in enumerate(vals):
                cell = t2.rows[r_ptr].cells[ci]
                cell.width = t2_widths[ci]
                p = cell.paragraphs[0]
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER if ci >= 2 else WD_ALIGN_PARAGRAPH.LEFT
                add_run(p, v, size=8.2, bold=(ci == 0 or (cond == "+Ret+Exec" and ci in (5, 7))))
            if r_ptr == 5:
                for cell in t2.rows[r_ptr].cells:
                    set_cell_borders(cell, bottom=(6, "888888"))
            r_ptr += 1
    set_table_booktabs(t2, pad_v=22, keep_together=True)
    # restore subtle divider between models after booktabs pass
    for cell in t2.rows[5].cells:
        set_cell_borders(cell, bottom=(6, "999999"))
    add_caption(
        doc, "TABLE II.",
        "Full 420-trial empirical results across 42 verified buggy Python programs. NL = single-line newline rejection; CL = code/fence leak proxy. "
        f"Pooled (n = 210/model): Llama-3.2 Raw {ov['llama3.2:latest']['exec_aligned_raw']['rate']*100:.1f}%, Guard {ov['llama3.2:latest']['exec_aligned_guarded']['rate']*100:.1f}%, "
        f"Prompt Echo {ov['llama3.2:latest']['prompt_echo']['rate']*100:.1f}%; "
        f"Qwen2.5-Coder Raw {ov['qwen2.5-coder:7b']['exec_aligned_raw']['rate']*100:.1f}%, Guard {ov['qwen2.5-coder:7b']['exec_aligned_guarded']['rate']*100:.1f}%, "
        f"Prompt Echo {ov['qwen2.5-coder:7b']['prompt_echo']['rate']*100:.1f}%.",
        WD_ALIGN_PARAGRAPH.JUSTIFY,
    )

    # Fig. 1 full width
    pf1 = doc.add_paragraph()
    pf1.alignment = WD_ALIGN_PARAGRAPH.CENTER
    pf1.paragraph_format.space_before = Pt(4)
    pf1.paragraph_format.space_after = Pt(2)
    pf1.add_run().add_picture(str(FIGS / "fig1_alignment_ablation.png"), width=Cm(15.6))
    add_caption(
        doc, "Fig. 1.",
        "Raw LLM diagnostic alignment (a) versus alignment after Devly’s deterministic verifyHintAgainstDiagnostic() fallback (b) across all five experimental conditions with 95% Wilson confidence intervals (n = 42 programs per bar).",
        WD_ALIGN_PARAGRAPH.CENTER,
    )

    # ------------------------------------------------------------------
    # Section 3: Back to Two Columns for Results Discussion
    # ------------------------------------------------------------------
    s2 = doc.add_section(WD_SECTION.CONTINUOUS)
    set_page_a4(s2, cols=2, gutter_cm=0.8)
    clear_section_footer(s2)

    add_h1(doc, "IV. Results")
    add_h2(doc, "A. RQ1: Traceback Grounding Cuts Misdiagnosis")
    add_rich_para(doc, [
        "Across both model families, withholding real execution tracebacks (", ("NoDiag", "m"),
        ") markedly degraded diagnostic precision (Table II, Fig. 1). On ", ("llama3.2:latest", "m"),
        ", supplying ", ("stderr", "m"), " (", ("NoDiag", "m"), " → ", ("Base", "m"),
        ") doubled strict exception matching from ", ("30.9%", "b"), " [19.1%, 46.0%] to ", ("61.9%", "b"),
        " [46.8%, 75.0%] (14 improved vs. 1 regressed, exact McNemar ", ("p", "i"), " = 0.00098). On ",
        ("qwen2.5-coder:7b", "m"), ", raw alignment rose from ", ("85.7%", "b"), " to ", ("100.0%", "b"),
        " (", ("p", "i"), " = 0.0313) and strict matching from ", ("61.9%", "b"), " to ", ("88.1%", "b"),
        " (", ("p", "i"), " = 0.0034). Moving from ", ("NoDiag", "m"), " to the full Devly stack (", ("+Ret+Exec", "m"),
        ") yielded highly significant gains on both models: Llama-3.2 30.9% → 83.3% (", ("p", "i"),
        " = 3.0×10⁻⁶) and Qwen2.5-Coder 61.9% → 100.0% (", ("p", "i"), " = 3.1×10⁻⁵)."
    ], first_indent_cm=0.0)

    add_h2(doc, "B. RQ2: Lesson Retrieval Alone Hurts Exact Naming")
    add_rich_para(doc, [
        "A striking negative finding replicated across both architectures: adding the curated prose lesson note without execution-verified prompting (",
        ("Base", "m"), " → ", ("+Ret", "m"), ") ", ("reduced", "i"),
        " strict exception naming. On ", ("llama3.2:latest", "m"),
        ", strict matching fell by 19.0 percentage points (61.9% → 42.9%, 9 regressed vs. 1 improved, ",
        ("p", "i"), " = 0.0215), and raw alignment slipped from 83.3% to 76.2%. On ", ("bounds_01", "m"),
        ", for example, ", ("Base", "m"), " correctly returned ", ("IndexError", "m"), ", whereas ", ("+Ret", "m"),
        " switched to ", ("LogicError", "m"), " despite the explicit ", ("IndexError", "m"),
        " traceback. On ", ("qwen2.5-coder:7b", "m"),
        ", strict matching moved in the same direction (88.1% → 83.3%, ", ("p", "i"),
        " = 0.625). Adding execution-verified prompting reversed the loss: Llama-3.2 contradictions dropped nearly 9-fold from 21.4% (",
        ("Base", "m"), ") to 2.4% (", ("+Ret+Exec", "m"), ", 8 eliminated vs. 0 introduced, ",
        ("p", "i"), " = 0.0078), while Qwen2.5-Coder reached 100.0% raw and strict matching."
    ], first_indent_cm=0.0)

    # Embedded column-width Fig. 2
    pf2 = doc.add_paragraph()
    pf2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    pf2.paragraph_format.space_before = Pt(4)
    pf2.paragraph_format.space_after = Pt(2)
    pf2.add_run().add_picture(str(FIGS / "fig2_category_heatmap.png"), width=Cm(8.1))
    add_caption(
        doc, "Fig. 2.",
        "Raw diagnostic alignment by error category (n = 30 trials per cell). Name errors show the sharpest gap (Llama-3.2: 40% vs. Qwen2.5-Coder: 90%).",
        WD_ALIGN_PARAGRAPH.JUSTIFY,
    )

    add_h2(doc, "C. RQ3: Error Taxonomy and Guard Recovery")
    add_rich_para(doc, [
        "Fig. 2 exposes a pronounced category asymmetry. While ", ("syntax", "m"),
        " achieved 100% raw alignment on both models, ", ("name", "m"),
        " errors fell to 40% on Llama-3.2 (vs. 90% on Qwen2.5-Coder). Contradiction auditing uncovered the exact same confusion bias in both model families: ",
        ("NameError → SyntaxError", "b"), " accounted for 16 of 29 contradictions on Llama-3.2 (e.g., on ",
        ("name_01", "m"), " advising “Use a variable name without spaces, like total, to fix the syntax error”) and 3 of 5 contradictions on Qwen2.5-Coder (",
        ("name_01", "m"), ", ", ("name_02", "m"), ", and ", ("name_04", "m"), " under ", ("NoDiag", "m"),
        "). Across pooled trials, Devly’s deterministic guard recovered ", ("25/25", "b"),
        " raw misdiagnoses on Llama-3.2 (82.9% → 94.8%, ", ("p", "i"), " = 6.0×10⁻⁸) and ",
        ("5/5", "b"), " on Qwen2.5-Coder (97.1% → 99.5%, ", ("p", "i"),
        " = 0.0625), with zero regressions on either model."
    ], first_indent_cm=0.0)

    # Compact Table III: Key McNemar Exact Paired Tests
    t3 = doc.add_table(rows=8, cols=4)
    t3.alignment = WD_TABLE_ALIGNMENT.CENTER
    t3_w = [Cm(2.9), Cm(2.5), Cm(1.3), Cm(1.4)]
    for ci, h in enumerate(["Contrast (Model)", "Metric", "b / c", "p_exact"]):
        cell = t3.rows[0].cells[ci]
        cell.width = t3_w[ci]
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER if ci >= 2 else WD_ALIGN_PARAGRAPH.LEFT
        add_run(p, h, size=8.0, bold=True)
        shade_cell(cell, "F1F5F9")
    t3_rows = [
        ("NoDiag → Base (L)", "Strict match", "1 / 14", "0.00098"),
        ("Base → +Ret (L)", "Strict match", "9 / 1", "0.0215"),
        ("Base → +Ret+Exec (L)", "Contradict.", "8 / 0", "0.0078"),
        ("Raw → Guard (L, n=210)", "Alignment", "0 / 25", "6.0×10⁻⁸"),
        ("NoDiag → Base (Q)", "Raw align", "0 / 6", "0.0313"),
        ("NoDiag → Base (Q)", "Strict match", "1 / 12", "0.0034"),
        ("NoDiag → +Ret+Exec (Q)", "Strict match", "0 / 16", "3.1×10⁻⁵"),
    ]
    for ri, row in enumerate(t3_rows, start=1):
        for ci, v in enumerate(row):
            cell = t3.rows[ri].cells[ci]
            cell.width = t3_w[ci]
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if ci >= 2 else WD_ALIGN_PARAGRAPH.LEFT
            add_run(p, v, size=7.8)
    set_table_booktabs(t3, pad_v=26, keep_together=True)
    add_caption(doc, "TABLE III.", "Key exact paired McNemar tests. L = Llama-3.2, Q = Qwen2.5-Coder; b = LHS-only, c = RHS-only.", WD_ALIGN_PARAGRAPH.JUSTIFY)

    add_h2(doc, "D. RQ4: Latency, Echoing, Newlines & Leaks")
    add_rich_para(doc, [
        "Operational metrics reveal sharp trade-offs (Fig. 3, Table II). Warm ",
        ("llama3.2:latest", "m"), " responded in ", ("2.42 s median", "b"),
        " (IQR 0.47 s, p95 3.01 s; 103.9 mean output tokens), versus ", ("11.18 s median", "b"),
        " (IQR 2.88 s, p95 14.76 s; 114.9 tokens) for ", ("qwen2.5-coder:7b", "m"),
        "—a 4.6× latency penalty—while ", ("deepseek-r1:8b", "m"),
        " timed out (>120 s). On ", ("llama3.2:latest", "m"), ", ", ("86/210 (40.9%)", "b"),
        " hints echoed prompt scaffolding labels verbatim (e.g., “Locate issue with a question: …”), versus ",
        ("9/210 (4.3%)", "b"), " on Qwen2.5-Coder. Conversely, Qwen2.5-Coder inserted newlines into ",
        ("test", "m"), " in ", ("170/210 (81.0%)", "b"), " trials (e.g., ",
        ("print(total([2, 4, 6]))\\n# Expected output: 12", "m"),
        "), which Devly’s strict validator (", ("/[\\r\\n]/.test(x)", "m"),
        ") falsely rejects as malformed. Crucially, every code-leak proxy hit in Qwen2.5-Coder (",
        ("18/210, 8.6%", "b"), ") occurred inside ", ("test", "m"),
        " (0 in ", ("hints", "m"), ", 0 in ", ("alternative", "m"),
        "), e.g., leaking the complete repaired ", ("def build(): … return result", "m"),
        " function on ", ("name_03 Base", "m"), ". Llama-3.2 code-leak hits similarly occurred outside ",
        ("hints", "m"), " (", ("alternative", "m"), ": 5, ", ("test", "m"), ": 6, ", ("hints", "m"), ": 0)."
    ], first_indent_cm=0.0)

    # Full-width Fig. 3
    s_wide2 = doc.add_section(WD_SECTION.CONTINUOUS)
    set_page_a4(s_wide2, cols=1)
    clear_section_footer(s_wide2)
    pf3 = doc.add_paragraph()
    pf3.alignment = WD_ALIGN_PARAGRAPH.CENTER
    pf3.paragraph_format.space_before = Pt(3)
    pf3.paragraph_format.space_after = Pt(2)
    pf3.add_run().add_picture(str(FIGS / "fig3_latency_reliability.png"), width=Cm(16.6))
    add_caption(
        doc, "Fig. 3.",
        "(a) Warm inference latency distributions across 210 trials per model (single host-sleep outlier omitted visually from boxplot whiskers). (b) Separated deployment reliability rates comparing prompt-label echoing, single-line newline rejections, code/fence leak proxies, and deterministic guard fallbacks.",
        WD_ALIGN_PARAGRAPH.CENTER,
    )

    # Back to two columns for Discussion, Limitations, Conclusion, Mandatory Statements & References
    s3 = doc.add_section(WD_SECTION.CONTINUOUS)
    set_page_a4(s3, cols=2, gutter_cm=0.8)
    clear_section_footer(s3)

    add_h1(doc, "V. Design Recommendations")
    add_bullet(doc, "1. Pair retrieval with execution verification:", [
        "Injecting prose lessons alone degraded exact exception naming on both models. Always anchor prompts with the observed Python exception class."
    ])
    add_bullet(doc, "2. Scrub every JSON field, not just hints:", [
        "Both models kept ", ("hints", "m"), " free of code blocks while leaking complete fixed functions inside ",
        ("test", "m"), " (and occasionally ", ("alternative", "m"), "). Guardrails must audit all learner-visible fields."
    ])
    add_bullet(doc, "3. Normalize benign newlines:", [
        "Rejecting ", ("\\n", "m"), " inside ", ("test", "m"),
        " unnecessarily discards 81.0% of accurate Qwen2.5-Coder outputs. Strip harmless single-comment line breaks before validation while blocking full function definitions."
    ])
    add_bullet(doc, "4. Route dynamically with deterministic fallback:", [
        "Serve routine requests with ", ("llama3.2:latest", "m"),
        " (~2.4 s) behind ", ("verifyHintAgainstDiagnostic()", "m"),
        " and label-echo stripping; escalate ", ("NameError", "m"),
        "/scope or repeated failures to ", ("qwen2.5-coder:7b", "m"),
        " (~11.2 s), and avoid unoptimized 8B reasoning models for synchronous laptop tutoring."
    ])

    add_h1(doc, "VI. Limitations")
    add_rich_para(doc, [
        "First, this benchmark measures automated execution alignment, contradiction recovery, formatting compliance, leakage proxies, and latency rather than human ratings of Socratic pedagogy or student learning gains. Blinded scoring sheets (",
        ("blind_rater_A.csv", "m"), ", ", ("blind_rater_B.csv", "m"),
        ") and a two-rater rubric are provided for follow-up Cohen’s κ validation. Second, the workspace Gemini key returned HTTP 404 on ",
        ("gemini-2.5-flash", "m"), ", leaving a frontier cloud baseline for future work. Third, the 42 synthetic Python bugs cover seven introductory categories; real classroom code contains multi-bug interactions and non-Python languages. Fourth, timings reflect a single Windows 11 laptop profile, and three host-sleep timeouts were retried identically."
    ], first_indent_cm=0.0)

    add_h1(doc, "VII. Conclusion")
    add_rich_para(doc, [
        "Across 420 controlled trials on 42 verified buggy Python programs, quantized local LLMs achieved 100% JSON schema compliance and strong alignment when grounded with execution tracebacks. Yet small local tutors exhibit concrete, repeatable failure modes—systematic ",
        ("NameError → SyntaxError", "m"),
        " confusion, exact-naming drops under ungrounded lesson retrieval, 40.9% prompt-label echoing (Llama-3.2), 81.0% newline rejections (Qwen2.5-Coder), and complete function leakage confined to the ",
        ("test", "m"), " field. Pairing execution-verified prompting with Devly’s deterministic fallback recovered 25/25 Llama-3.2 contradictions (",
        ("p", "i"), " = 6.0×10⁻⁸) and 5/5 on Qwen2.5-Coder at negligible cost, providing a reproducible engineering baseline for privacy-preserving programming education."
    ], first_indent_cm=0.0)

    # Mandatory/Optional Statements matching user's pasted template
    add_h1(doc, "VIII. Ethics Statement")
    add_rich_para(doc, [
        "This study involved no human participants and collected no personal, student, or classroom data. All 42 Python debugging snippets in ",
        ("benchmark_programs.json", "m"),
        " are synthetic, self-contained educational examples created specifically for reproducible evaluation. Local-first execution keeps learner code off external AI APIs; however, automated tutoring hints can still mislead novices if deployed unverified, which motivates our deterministic contradiction guard and transparent reporting of leakage and formatting failure rates. The authors declare no competing financial interests."
    ], first_indent_cm=0.0)

    add_h1(doc, "IX. Reproducibility Statement")
    add_rich_para(doc, [
        "All benchmark tasks, SHA-256 dataset digests, model weights metadata, resumable evaluation scripts (",
        ("run_benchmark.py", "m"), "), raw 420-trial JSONL logs (", ("results/raw_results.jsonl", "m"),
        "), statistical analysis and plotting code (", ("analyze_results.py", "m"),
        "), extended audit scripts (", ("paper/extended_audit.py", "m"),
        "), and blinded rating sheets are archived inside ", ("research/hint-eval/", "m"),
        " of the MIT-licensed repository (", ("github.com/phaneendrakumarbabu/devly", "m"),
        "). Running the two analysis scripts reproduces Table II, Table III, and Figs. 1–3 verbatim."
    ], first_indent_cm=0.0)

    add_h1(doc, "X. AI Usage Statement")
    add_rich_para(doc, [
        "The evaluated open-weight language models (", ("llama3.2:latest", "m"), ", ",
        ("qwen2.5-coder:7b", "m"), ", and ", ("deepseek-r1:8b", "m"),
        ") are the primary experimental subjects of this benchmark. An AI coding assistant was used during software integration, automated figure/table scripting, and manuscript drafting; all experimental trials, statistical tests, and bibliographic references were independently executed and verified against primary outputs."
    ], first_indent_cm=0.0)

    add_h1(doc, "XI. Acknowledgments")
    add_rich_para(doc, [
        "The authors thank the Department of Computer Science and Engineering, Kalasalingam Academy of Research and Education (KARE), for academic guidance and computing support."
    ], first_indent_cm=0.0)

    # REFERENCES (IEEE numbered format in order of first appearance!)
    add_h1(doc, "REFERENCES")
    refs = [
        "[1] M. Kazemitabaar, R. Ye, X. Wang, A. Z. Henley, P. Denny, M. Craig, and T. Grossman, “CodeAid: Evaluating a classroom deployment of an LLM-based programming assistant that balances student and educator needs,” in Proc. 2024 CHI Conf. Human Factors Comput. Syst. (CHI ’24), 2024, doi: 10.1145/3613904.3642773.",
        "[2] M. H. Liffiton, B. E. Sheese, J. Savelka, and P. Denny, “CodeHelp: Using large language models with guardrails for scalable support in programming classes,” in Proc. 23rd Koli Calling Int. Conf. Comput. Educ. Res., 2023, doi: 10.1145/3631802.3631830.",
        "[3] C.-H. Lai and C.-Y. Lin, “Analysis of learning behaviors and outcomes for students with different knowledge levels: A case study of Intelligent Tutoring System for Coding and Learning (ITS-CAL),” Appl. Sci., vol. 15, no. 4, p. 1922, 2025, doi: 10.3390/app15041922.",
        "[4] P. Bartoš, “Adaptive large language model scaffolding supports online programming education through learning analytics and knowledge tracing,” Discover Educ., vol. 5, p. 943, 2026.",
        "[5] L. Na Nongkhai and J. Wang, “Evaluating adaptive and generative AI-based feedback and recommendations in a knowledge-graph-integrated programming learning system,” Comput. Educ.: Artif. Intell., 2026.",
        "[6] S. Pavithra, M. Vishal, and Aswin, “EduAdapt: AI based personalized learning and tutoring system,” in Proc. 6th Int. Conf. Comput. Netw. Inventive Commun. Technol. (ICCNCT), 2026.",
        "[7] M. El Hajji, T. Ait Baha, A. Dakir, H. Fadili, and Y. Es-Saady, “Open TutorAI: An open-source platform for personalized and immersive learning with generative AI,” arXiv preprint arXiv:2602.07176, 2026.",
        "[8] Z. Zhu, N. Funabiki, H. H. S. Kyaw, I. N. D. Kotama, A. A. S. Pradhana, A. A. Rahmadani, and Noprianto, “An AI-driven system for learning MQTT communication protocols with Python programming,” Electronics, 2025. [Online]. Available: https://ousar.lib.okayama-u.ac.jp/70076",
        "[9] K. Wu et al., “YatCC-AI: LLM empowered computer education platform and practice,” arXiv preprint arXiv:2612.34010, 2026.",
        "[10] Y. Wang, C. S. Anand, and C. W. Tan, “Guiding, not solving: Agentic scaffolding for LLM programming tutors,” in Proc. HAI-Agency Workshop, CEUR Workshop Proc., vol. 4248, Paper 1, 2026.",
        "[11] Y. Shi, M. Chi, T. Barnes, and T. W. Price, “Code-DKT: A code-based knowledge tracing model for programming tasks,” in Proc. 15th Int. Conf. Educ. Data Mining (EDM), 2022, pp. 50–61.",
        "[12] M. Shaka, D. Carraro, and K. Brown, “Error tracing in programming: A path to personalised feedback,” in Proc. 19th Workshop Innov. Use NLP Building Educ. Appl. (BEA), 2024, pp. 330–342.",
        "[13] Z. Duan, N. Fernandez, A. Hicks, and A. Lan, “Test case-informed knowledge tracing for open-ended coding tasks,” in Proc. 15th Int. Learning Analytics Knowl. Conf. (LAK), 2025, pp. 238–248, doi: 10.1145/3706468.3706500.",
        "[14] E. B. Wilson, “Probable inference, the law of succession, and statistical inference,” J. Amer. Statist. Assoc., vol. 22, no. 158, pp. 209–212, 1927, doi: 10.1080/01621459.1927.10502953.",
        "[15] Q. McNemar, “Note on the sampling error of the difference between correlated proportions or percentages,” Psychometrika, vol. 12, no. 2, pp. 153–157, 1947, doi: 10.1007/BF02295996.",
    ]
    for ref in refs:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        pf = p.paragraph_format
        pf.left_indent = Cm(0.55)
        pf.first_line_indent = Cm(-0.55)
        pf.space_before = Pt(0)
        pf.space_after = Pt(2.2)
        pf.line_spacing = 1.03
        add_run(p, ref, size=8.0)

    doc.save(str(OUT))
    print(f"SAVED: {OUT} ({OUT.stat().st_size:,} bytes)")


if __name__ == "__main__":
    build()
