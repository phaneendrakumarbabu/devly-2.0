"""Generate a publication-grade Devly system architecture diagram (PDF + 300-dpi PNG)."""
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

OUT_DIR = Path(__file__).resolve().parent
PDF_PATH = OUT_DIR / "devly-architecture.pdf"
PNG_PATH = OUT_DIR / "devly-architecture.png"

plt.rcParams.update({"font.family": "DejaVu Sans"})

fig, ax = plt.subplots(figsize=(16.0, 9.8))
ax.set_xlim(0, 112)
ax.set_ylim(0, 68)
ax.axis("off")
fig.patch.set_facecolor("#FFFFFF")

# Palette (print-safe, colorblind-friendly)
C_TITLE = "#0F172A"
C_SUB = "#475569"
C_SLATE_BG, C_SLATE_BD = "#F8FAFC", "#CBD5E1"
C_TEAL_BG, C_TEAL_BD, C_TEAL_DK = "#F0FDFA", "#0D9488", "#0F766E"
C_BLUE_BG, C_BLUE_BD, C_BLUE_DK = "#EFF6FF", "#2563EB", "#1D4ED8"
C_AMBER_BG, C_AMBER_BD, C_AMBER_DK = "#FFFBEB", "#D97706", "#B45309"
C_PURPLE_BG, C_PURPLE_BD, C_PURPLE_DK = "#F5F3FF", "#7C3AED", "#6D28D9"
C_GREEN_BG, C_GREEN_BD, C_GREEN_DK = "#ECFDF5", "#059669", "#047857"
C_ROSE_BG, C_ROSE_BD, C_ROSE_DK = "#FFF1F2", "#E11D48", "#BE123C"


def group_box(x, y, w, h, title, bg, bd, title_color, tsize=9.0):
    box = FancyBboxPatch(
        (x, y), w, h,
        boxstyle="round,pad=0.25,rounding_size=1.0",
        facecolor=bg, edgecolor=bd, linewidth=1.4, linestyle="--", zorder=1
    )
    ax.add_patch(box)
    ax.text(x + 1.2, y + h - 1.15, title, fontsize=tsize, fontweight="bold",
            color=title_color, va="top", ha="left", zorder=3)


def node_box(x, y, w, h, title, subtitle="", fc="#FFFFFF", ec="#64748B", lw=1.25,
             title_color="#0F172A", sub_color="#334155", tsize=8.4, ssize=6.8):
    box = FancyBboxPatch(
        (x, y), w, h,
        boxstyle="round,pad=0.12,rounding_size=0.65",
        facecolor=fc, edgecolor=ec, linewidth=lw, zorder=2
    )
    ax.add_patch(box)
    cx = x + w / 2
    if subtitle:
        n_lines = subtitle.count("\n") + 1
        title_y = y + h - 1.15 if n_lines >= 3 else y + h * 0.70
        sub_y = y + (h - 2.0) * 0.46 if n_lines >= 3 else y + h * 0.31
        ax.text(cx, title_y, title, fontsize=tsize, fontweight="bold",
                color=title_color, ha="center", va="center", zorder=4)
        ax.text(cx, sub_y, subtitle, fontsize=ssize,
                color=sub_color, ha="center", va="center", linespacing=1.32, zorder=4)
    else:
        ax.text(cx, y + h / 2, title, fontsize=tsize, fontweight="bold",
                color=title_color, ha="center", va="center", zorder=4)


def arrow(x1, y1, x2, y2, label="", color="#334155", lw=1.35, ls="-",
          lx=None, ly=None, lsize=6.5, rad=0.0):
    arr = FancyArrowPatch(
        (x1, y1), (x2, y2),
        arrowstyle="-|>,head_length=5.5,head_width=3.2",
        connectionstyle=f"arc3,rad={rad}",
        color=color, linewidth=lw, linestyle=ls, zorder=5
    )
    ax.add_patch(arr)
    if label:
        mx = lx if lx is not None else (x1 + x2) / 2
        my = ly if ly is not None else (y1 + y2) / 2
        ax.text(mx, my, label, fontsize=lsize, color=color, ha="center", va="center",
                fontweight="bold",
                bbox=dict(boxstyle="round,pad=0.22", fc="#FFFFFF", ec=color, lw=0.45, alpha=0.96),
                zorder=6)


# ── HEADER ────────────────────────────────────────────────────────────────
ax.text(56, 65.5, "Devly System Architecture — Local-First, Dual-Backend Computing Education Platform",
        fontsize=15.0, fontweight="bold", color=C_TITLE, ha="center", va="center")
ax.text(56, 63.1, "Next.js 15 App Router  •  Lexical IDF RAG + Execution-Checked Guard  •  Pyodide WASM  •  Firebase + PostgreSQL 17",
        fontsize=9.2, color=C_SUB, ha="center", va="center")

# ── TIER 1: CLIENT / BROWSER (y = 46.5 .. 61.0) ───────────────────────────
group_box(2.0, 46.5, 108.0, 14.3,
          "1. CLIENT TIER  —  Next.js 15 / React 18 / TypeScript  (23 Pages  •  Security Headers & CSP)",
          C_SLATE_BG, C_SLATE_BD, "#1E293B", tsize=9.2)

cards = [
    (3.4,  16.6, "Adaptive Practice", "/learn\nCore: 4 topics (28 items)\nExt.: 4 topics (56 items)\nnextItemFair() + CSV", "#FFFFFF", C_TEAL_BD, C_TEAL_DK),
    (21.1, 16.6, "IDE & Collab Rooms", "/compiler (Monaco)\n20+ langs • Ctrl+Enter\nAsk Mentor handoff\nShared Firestore rooms", "#FFFFFF", C_BLUE_BD, C_BLUE_DK),
    (38.8, 16.6, "Mentor & AI Tutor", "/mentor  &  /tutor\n3-step guided hints\nWorked traces\nlocal / auto / cloud", "#FFFFFF", C_TEAL_BD, C_TEAL_DK),
    (56.5, 16.6, "Classroom & Prep", "/classroom & /placement\nNo-raw-code staff view\nJob-gap roadmap\nMock interview coach", "#FFFFFF", C_BLUE_BD, C_BLUE_DK),
    (74.2, 16.6, "7 AI Learning Tools", "/code-analysis, /explore\n/summarizer, /career-paths\n/project-generator\nTechie News Bot", "#FFFFFF", C_PURPLE_BD, C_PURPLE_DK),
    (91.9, 16.6, "On-Device Python", "Pyodide WASM v0.26.4\n100% browser-local\nNo code leaves device\n(toggle in /compiler)", C_GREEN_BG, C_GREEN_BD, C_GREEN_DK),
]
for cx, cw, ct, cs, fc, ec, tc in cards:
    node_box(cx, 48.9, cw, 9.0, ct, cs, fc=fc, ec=ec, title_color=tc, tsize=8.3, ssize=6.7)

ax.text(56, 47.65, "UI Shell:  Inter / Space Grotesk / JetBrains Mono  •  Unified Teal/Zinc Theme  •  Ctrl+K Command Palette  •  Admin Settings Gear (DEVLY_ADMIN_UID)",
        fontsize=7.0, color="#475569", ha="center", va="center", style="italic")

# ── TIER 2 LEFT: NEXT.JS SERVER / API LAYER (y = 24.5 .. 41.8) ────────────
group_box(2.0, 24.5, 72.5, 17.3,
          "2. SERVER / API LAYER  —  Next.js Route Handlers (Node.js  •  Firebase Admin Auth)",
          C_TEAL_BG, C_TEAL_BD, C_TEAL_DK, tsize=8.9)

node_box(3.5, 32.8, 22.2, 6.0, "Learning & Forecaster",
         "/api/learn  •  /api/learn/history\nCohort-prior online logistic\n+ supportCheck() audit",
         fc="#FFFFFF", ec=C_TEAL_BD, title_color=C_TEAL_DK, tsize=8.2, ssize=6.6)
node_box(27.0, 32.8, 22.5, 6.0, "Mentor & Lexical RAG",
         "/api/mentor  •  /api/tutor  •  /api/placement\nIDF retrieval (11 curated docs)\n+ exact worked traces",
         fc="#FFFFFF", ec=C_TEAL_BD, title_color=C_TEAL_DK, tsize=8.2, ssize=6.6)
node_box(50.8, 32.8, 22.2, 6.0, "Compiler & Admin APIs",
         "/api/compiler (20/min, 200/day UTC)\n/api/admin/settings (admin-only)\n/api/ai-health (admin-only)",
         fc="#FFFFFF", ec=C_AMBER_BD, title_color=C_AMBER_DK, tsize=8.2, ssize=6.6)

node_box(3.5, 25.8, 33.4, 5.5, "Deterministic Post-Generation Guard",
         "verifyHintAgainstDiagnostic()  •  Zod schema check\nCatches Name→Syntax errors  •  Safe curated hint fallback",
         fc=C_ROSE_BG, ec=C_ROSE_BD, title_color=C_ROSE_DK, tsize=8.1, ssize=6.55)
node_box(38.2, 25.8, 34.8, 5.5, "AI Mode Router  (default: local)",
         "All 7 Genkit flows + mentor / tutor / placement → infer()\nLRU cache (128 / 2 min)  •  Telemetry + Postgres TCP probe",
         fc=C_PURPLE_BG, ec=C_PURPLE_BD, title_color=C_PURPLE_DK, tsize=8.1, ssize=6.55)

# Clean internal arrows inside Server tier
arrow(35.0, 32.8, 23.0, 31.35, color=C_ROSE_BD, lw=1.2)
arrow(41.5, 32.8, 51.0, 31.35, color=C_PURPLE_BD, lw=1.2)
arrow(62.0, 32.8, 62.0, 31.35, "metrics", color=C_AMBER_DK, lw=1.05, lx=66.2, ly=32.05, lsize=5.8)

# ── TIER 2 RIGHT: AI & CODE EXECUTION ENGINES (y = 24.5 .. 41.8) ──────────
group_box(76.8, 24.5, 33.2, 17.3,
          "3. AI & EXECUTION ENGINES",
          C_AMBER_BG, C_AMBER_BD, C_AMBER_DK, tsize=8.9)

node_box(78.4, 34.2, 30.0, 4.7, "Local Ollama  (127.0.0.1:11434)",
         "llama3.2:latest (3.2B)  •  qwen2.5-coder:7b (7.6B)\ndeepseek-r1:8b (8.2B)  •  Zero Cloud Spill",
         fc=C_GREEN_BG, ec=C_GREEN_BD, title_color=C_GREEN_DK, tsize=8.0, ssize=6.4)
node_box(78.4, 29.0, 30.0, 4.4, "Google Gemini API  (Optional)",
         "Genkit Proxy (lazy init)  •  Auto / Cloud only\n7 Zod-validated flows  •  Model fallback list",
         fc=C_PURPLE_BG, ec=C_PURPLE_BD, title_color=C_PURPLE_DK, tsize=8.0, ssize=6.4)
node_box(78.4, 25.4, 30.0, 2.9, "JDoodle Sandbox  (20 Languages)",
         "Remote C/C++, Java, JS, TS, Go, Rust, Python",
         fc="#FFFFFF", ec=C_AMBER_BD, title_color=C_AMBER_DK, tsize=7.7, ssize=6.2)

# ── TIER 3: DUAL-BACKEND PERSISTENCE (y = 5.4 .. 19.6) ────────────────────
group_box(2.0, 5.4, 108.0, 14.3,
          "4. DUAL-BACKEND PERSISTENCE  —  Transactional Learning Records  vs.  Real-Time Collaboration",
          C_BLUE_BG, C_BLUE_BD, C_BLUE_DK, tsize=9.2)

node_box(3.5, 6.9, 48.0, 9.9,
         "PostgreSQL 17  (Privacy-Preserving Learning Store)",
         "7 tables: devly_runs  •  devly_answers  •  devly_mentor_events\n"
         "devly_classes  •  devly_enrollments  •  devly_assignments  •  devly_placement_plans\n"
         "✓  Stores error CATEGORIES & mastery metadata only — NO raw student code\n"
         "✓  Advisory locks + HTTP 409 stale-write protection  •  Partial unique active run",
         fc="#FFFFFF", ec=C_TEAL_BD, title_color=C_TEAL_DK, tsize=8.6, ssize=6.7)

node_box(53.2, 6.9, 34.5, 9.9,
         "Firebase Auth & Cloud Firestore (nam5)",
         "Email/Password  •  Google OAuth  •  Admin SDK\n"
         "10 collections: users, userStats (+events),\n"
         "courses/modules/lessons/questions, userRoadmaps,\n"
         "userProgress/{uid}/domains, collabRooms\n"
         "✓  5 composite indexes  •  Owner-scoped rules",
         fc="#FFFFFF", ec=C_BLUE_BD, title_color=C_BLUE_DK, tsize=8.4, ssize=6.5)

node_box(89.4, 6.9, 19.1, 9.9,
         "Local / Config State",
         "localStorage\nExtended Track (56)\nGuest mode runs\n\n"
         "db/admin-settings.json\nModel visibility &\npreferred Ollama\nCSV Export",
         fc="#FFFFFF", ec="#64748B", title_color="#334155", tsize=8.1, ssize=6.25)

# ── CLEAN CROSS-LAYER ARROWS (routed inside gutters!) ─────────────────────
# Client -> Server (clean vertical drops inside gap y=41.8..46.5)
arrow(11.7, 46.5, 11.7, 41.8, "HTTPS", color=C_TEAL_DK, lw=1.35, ly=44.2)
arrow(29.4, 46.5, 57.0, 41.8, "non-local run", color=C_AMBER_DK, lw=1.2, ls="--", lx=40.5, ly=44.6)
arrow(47.1, 46.5, 38.2, 41.8, "code + stderr", color=C_TEAL_DK, lw=1.35, lx=44.8, ly=43.8)
arrow(64.8, 46.5, 45.0, 41.8, "ID token", color=C_BLUE_DK, lw=1.2, lx=56.0, ly=44.2)
arrow(82.5, 46.5, 65.5, 41.8, "Genkit flow", color=C_PURPLE_DK, lw=1.2, lx=74.0, ly=44.2)

# Server -> AI / Execution engines (clean horizontal arrows across gap x=74.5..76.8)
arrow(73.1, 29.8, 78.2, 36.2, "default", color=C_GREEN_DK, lw=1.55, lx=75.6, ly=34.0, lsize=5.8)
arrow(73.1, 28.5, 78.2, 31.1, "opt-in", color=C_PURPLE_DK, lw=1.25, ls="--", lx=75.6, ly=30.3, lsize=5.8)
arrow(73.1, 27.0, 78.2, 26.8, "quota", color=C_AMBER_DK, lw=1.25, ls="--", lx=75.6, ly=26.0, lsize=5.8)

# Server -> Data backends (clean drops across gap y=19.7..24.5)
arrow(14.5, 24.5, 14.5, 19.7, "TX + lock", color=C_TEAL_DK, lw=1.4, ly=22.1)
arrow(30.5, 24.5, 30.5, 19.7, "category only", color=C_TEAL_DK, lw=1.3, ly=22.1)
arrow(56.0, 24.5, 67.5, 19.7, "verify / sync", color=C_BLUE_DK, lw=1.25, ls="--", lx=62.0, ly=22.1)
arrow(68.0, 24.5, 98.0, 19.7, "admin settings", color="#475569", lw=1.1, ls=":", lx=83.0, ly=22.1)

# ── LEGEND / PRIVACY BOUNDARY FOOTER ──────────────────────────────────────
ax.add_patch(FancyBboxPatch(
    (2.0, 1.1), 108.0, 2.9,
    boxstyle="round,pad=0.1,rounding_size=0.5",
    fc="#F1F5F9", ec="#CBD5E1", lw=1.0
))
ax.text(56, 2.55,
        "Privacy Boundary:   Solid arrows = Default local-first paths (Ollama on 127.0.0.1:11434; Pyodide runs in browser; staff views store metadata only)   |   "
        "Dashed arrows = External / opt-in paths (JDoodle sandbox, Gemini cloud mode, Firebase Auth & Collab Rooms)",
        fontsize=7.1, color="#0F172A", ha="center", va="center", fontweight="bold")

fig.subplots_adjust(left=0.01, right=0.99, top=0.99, bottom=0.01)
fig.savefig(PDF_PATH, bbox_inches="tight", pad_inches=0.12)
fig.savefig(PNG_PATH, dpi=300, bbox_inches="tight", pad_inches=0.12)
plt.close(fig)
print(f"SAVED: {PDF_PATH} ({PDF_PATH.stat().st_size:,} bytes)")
print(f"SAVED: {PNG_PATH} ({PNG_PATH.stat().st_size:,} bytes)")
