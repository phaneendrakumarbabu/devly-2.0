"""Reproducible policy counterfactual audit and vector PDF figure generator for Devly (RMIQ manuscript)."""
from pathlib import Path
import csv
import random
import statistics
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from matplotlib.patches import FancyBboxPatch

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent.parent
IMG = ROOT / "images"
IMG.mkdir(parents=True, exist_ok=True)

# Clean serif/sans publication styling
plt.rcParams.update({
    "font.family": "DejaVu Sans",
    "font.size": 8.2,
    "axes.titlesize": 9.0,
    "axes.labelsize": 8.2,
    "axes.spines.top": False,
    "axes.spines.right": False,
    "figure.dpi": 300,
    "savefig.bbox": "tight",
    "savefig.pad_inches": 0.08,
})

# ---------------------------------------------------------------------------
# 1. Policy / Tie-Breaking Counterfactual Audit (mirrors src/lib/learning.ts)
# ---------------------------------------------------------------------------
PREREQS = [[], [0], [0], [2]]
POLICIES = ["curriculum", "reverse", "random_tie", "round_robin", "random_elig"]


def run_policy_audit(seeds=200):
    rows = []
    for policy in POLICIES:
        totals, first_pick = [], [0, 0, 0, 0]
        per_topic = [[], [], [], []]
        diag_acc, final_acc = [], []
        for s in range(seeds):
            rng = random.Random(1000 + s)
            p = [rng.uniform(0.30, 0.85) for _ in range(4)]
            hist = []
            for i in range(8):
                t, it = i % 4, i // 4
                hist.append((t, it, rng.random() < p[t]))
            diag_acc.append(sum(x[2] for x in hist) / 8)

            def profile():
                out = []
                for t in range(4):
                    b = [x[2] for x in hist if x[0] == t and x[1] < 2]
                    pr = [x[2] for x in hist if x[0] == t and 2 <= x[1] < 5]
                    rec = pr[-3:]
                    init = sum(b) * 50
                    sc = round(init * (1 - 0.8 * len(rec) / 3) + 80 * sum(rec) / 3)
                    out.append((t, sc, len(pr), len(rec) == 3 and sc >= 80))
                return out

            picked_tie = False
            steps = 0
            rr = 0
            while steps < 100:
                sk = profile()
                elig = [x for x in sk if not x[3] and all(sk[r][3] for r in PREREQS[x[0]])]
                if not elig:
                    break
                if policy == "curriculum":
                    elig.sort(key=lambda x: (x[1], x[0]))
                elif policy == "reverse":
                    elig.sort(key=lambda x: (x[1], -x[0]))
                elif policy == "random_tie":
                    elig.sort(key=lambda x: (x[1], rng.random()))
                elif policy == "round_robin":
                    elig.sort(key=lambda x: ((x[0] - rr) % 4))
                    rr = (elig[0][0] + 1) % 4
                elif policy == "random_elig":
                    rng.shuffle(elig)
                ch = elig[0]
                if len(elig) > 1 and elig[0][1] == elig[1][1] and not picked_tie:
                    first_pick[ch[0]] += 1
                    picked_tie = True
                ok = rng.random() < p[ch[0]]
                hist.append((ch[0], 2 + (ch[2] % 3), ok))
                p[ch[0]] = min(0.94, p[ch[0]] + 0.035)
                steps += 1
            totals.append(steps)
            for t in range(4):
                per_topic[t].append(sum(1 for x in hist if x[0] == t and 2 <= x[1] < 5))
            final_acc.append(sum(rng.random() < p[i % 4] for i in range(8)) / 8)

        rows.append({
            "policy": policy,
            "mean_steps": round(statistics.mean(totals), 3),
            "sd_steps": round(statistics.stdev(totals), 3),
            "tie_decisions": first_pick[1],
            "tie_loops": first_pick[2],
            "mean_expr": round(statistics.mean(per_topic[0]), 2),
            "mean_dec": round(statistics.mean(per_topic[1]), 2),
            "mean_loops": round(statistics.mean(per_topic[2]), 2),
            "mean_lists": round(statistics.mean(per_topic[3]), 2),
            "diag_acc": round(statistics.mean(diag_acc), 3),
            "final_acc": round(statistics.mean(final_acc), 3),
        })

    out_csv = ROOT / "policy_audit.csv"
    with out_csv.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)
    return rows


# ---------------------------------------------------------------------------
# Figure 1: Full-Stack Dual-Persistence Architecture Diagram
# ---------------------------------------------------------------------------
def make_fig1():
    fig, ax = plt.subplots(figsize=(7.0, 3.2))
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 4.6)
    ax.axis("off")

    def box(x, y, w, h, title, body, fc, ec="#334155"):
        patch = FancyBboxPatch(
            (x, y), w, h,
            boxstyle="round,pad=0.06,rounding_size=0.10",
            facecolor=fc, edgecolor=ec, linewidth=1.0
        )
        ax.add_patch(patch)
        ax.text(x + w / 2, y + h - 0.24, title, ha="center", va="top",
                fontsize=7.6, fontweight="bold", color="#0f172a")
        ax.text(x + w / 2, y + h - 0.48, body, ha="center", va="top",
                fontsize=6.4, color="#334155", linespacing=1.25)

    def arrow(x1, y1, x2, y2, label=""):
        ax.annotate("", xy=(x2, y2), xytext=(x1, y1),
                    arrowprops=dict(arrowstyle="->", color="#475569", lw=0.95))
        if label:
            mx, my = (x1 + x2) / 2, (y1 + y2) / 2
            ax.text(mx, my + 0.11, label, ha="center", va="bottom",
                    fontsize=5.8, color="#475569")

    # Left: Client Layer
    box(0.2, 2.35, 2.15, 1.85, "Browser Client",
        "Next.js 15 (22 pages)\nMonaco IDE & Mentor\nAdaptive Python UI\nPlacement PDF Parser\nClassroom Dashboards",
        "#e0f2fe", "#0369a1")
    box(0.2, 0.35, 2.15, 1.50, "Local / Demo Mode",
        "localStorage fallback\nNo live API keys needed\nDeterministic example\nCSV export",
        "#f1f5f9", "#64748b")

    # Middle: Server / API Layer
    box(3.0, 2.45, 2.45, 1.75, "Next.js API & Actions",
        "6 Route Handlers\n/api/compiler, /api/learn\n/api/learn/history\n/api/mentor, /api/placement\n/api/ai-health",
        "#fef3c7", "#b45309")
    box(3.0, 0.35, 2.45, 1.60, "Auth & Validation",
        "Firebase Admin ID token\nZod strict JSON schemas\nRole checks (DEVLY_ADMIN_UID)\nLazy Genkit proxy init",
        "#ede9fe", "#6d28d9")

    # Right: External & Persistence Services
    box(6.2, 3.05, 3.55, 1.15, "Firebase Auth + Cloud Firestore",
        "Email/Password & Google OAuth\n10 collections/subcollections (firestore.rules)\n5 composite indexes | Real-time collabRooms",
        "#dcfce7", "#15803d")
    box(6.2, 1.68, 3.55, 1.12, "PostgreSQL (Transactional Store)",
        "7 tables: runs, answers, mentor_events,\nclasses, enrollments, assignments, plans\nStrict sequence checks & archive index",
        "#dbeafe", "#1d4ed8")
    box(6.2, 0.35, 3.55, 1.08, "AI & Execution Services",
        "Google Gemini 2.5 Flash (Genkit, 7 flows)\nJDoodle sandbox API (20 languages)\nOptional offline mentor templates",
        "#fee2e2", "#b91c1c")

    arrow(2.35, 3.30, 3.00, 3.30, "HTTPS")
    arrow(1.28, 2.35, 1.28, 1.85, "guest")
    arrow(4.22, 2.45, 4.22, 1.95, "verify")
    arrow(5.45, 3.65, 6.20, 3.65, "SDK/rules")
    arrow(5.45, 2.85, 6.20, 2.25, "pg tx")
    arrow(5.45, 2.60, 6.20, 0.90, "API")
    arrow(2.35, 3.85, 6.20, 3.92, "onSnapshot")

    ax.text(5.0, 4.42, "Devly Dual-Backend System Architecture",
            ha="center", va="center", fontsize=9.2, fontweight="bold", color="#0f172a")
    fig.savefig(IMG / "fig1-architecture.pdf")
    plt.close(fig)


# ---------------------------------------------------------------------------
# Figure 2: Phase 8 Simulation Benchmark (Brier + ECE)
# ---------------------------------------------------------------------------
def make_fig2():
    with (REPO / "research/results/metrics.csv").open(encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    rows.sort(key=lambda r: float(r["brier"]))
    labels = [r["model"] for r in rows]
    briers = [float(r["brier"]) for r in rows]
    eces = [float(r["ece"]) for r in rows]
    colors = ["#0f766e" if r["model"] in ("With errors", "Core logistic", "With prerequisites")
              else ("#dc2626" if r["model"] in ("Online logistic", "Running rate", "Cumulative rate")
                    else "#475569") for r in rows]

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(7.0, 3.35), sharey=True)
    y = range(len(labels))
    ax1.barh(y, briers, color=colors, height=0.68, alpha=0.92)
    ax1.axvline(0.140654, color="#64748b", linestyle="--", lw=0.9, label="Train prevalence")
    ax1.set_yticks(list(y))
    ax1.set_yticklabels(labels, fontsize=7.4)
    ax1.invert_yaxis()
    ax1.set_xlim(0.130, 0.172)
    ax1.set_xlabel("Brier score (lower is better)")
    ax1.set_title("(a) Second-run forecast error")
    for i, v in enumerate(briers):
        ax1.text(v + 0.0005, i, f"{v:.4f}", va="center", fontsize=6.4, color="#1e293b")

    ax2.barh(y, eces, color=colors, height=0.68, alpha=0.92)
    ax2.set_xlim(0, 0.175)
    ax2.set_xlabel("ECE (10 bins, lower is better)")
    ax2.set_title("(b) Probability calibration error")
    for i, v in enumerate(eces):
        ax2.text(v + 0.002, i, f"{v:.4f}", va="center", fontsize=6.4, color="#1e293b")

    legend_handles = [
        mpatches.Patch(color="#0f766e", label="Pooled logistic"),
        mpatches.Patch(color="#475569", label="Other baselines/ML"),
        mpatches.Patch(color="#dc2626", label="Unpooled / online"),
    ]
    fig.legend(handles=legend_handles, loc="lower center", ncol=3, frameon=False,
               bbox_to_anchor=(0.52, -0.06), fontsize=7.3)
    plt.tight_layout(rect=[0, 0.03, 1, 1])
    fig.savefig(IMG / "fig2-simulation-benchmark.pdf")
    plt.close(fig)


# ---------------------------------------------------------------------------
# Figure 3: 30-Seed Sensitivity & Tie-Breaking Counterfactual
# ---------------------------------------------------------------------------
def make_fig3(policy_rows):
    with (REPO / "capstone/evidence/sensitivity.csv").open(encoding="utf-8") as f:
        srows = list(csv.DictReader(f))
    deltas = [float(r["log_brier"]) - float(r["base_brier"]) for r in srows]

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(7.0, 2.75))
    ax1.hist(deltas, bins=10, color="#0284c7", edgecolor="white", alpha=0.9)
    ax1.axvline(0.0, color="#dc2626", linestyle="--", lw=1.0, label="Equal Brier (0)")
    ax1.axvline(statistics.mean(deltas), color="#0f172a", lw=1.1,
                label=f"Mean ({statistics.mean(deltas):+.4f})")
    ax1.set_xlabel("Brier(online logistic) - Brier(running rate)")
    ax1.set_ylabel("Seeds (of 30)")
    ax1.set_title("(a) 30-seed paired Brier difference")
    ax1.legend(frameon=False, fontsize=6.9, loc="upper right")

    pnames = ["Curric.\n(live)", "Reverse\nindex", "Random\ntie", "Round\nrobin", "Random\neligible"]
    dec = [r["tie_decisions"] for r in policy_rows]
    loo = [r["tie_loops"] for r in policy_rows]
    x = list(range(len(pnames)))
    w = 0.36
    ax2.bar([i - w / 2 for i in x], dec, w, label="Decisions", color="#0f766e")
    ax2.bar([i + w / 2 for i in x], loo, w, label="Loops", color="#f59e0b")
    ax2.set_xticks(x)
    ax2.set_xticklabels(pnames, fontsize=7.0)
    ax2.set_ylabel("First-tie selections (200 learners)")
    ax2.set_title("(b) Tie-breaking counterfactual")
    ax2.legend(frameon=False, fontsize=6.9, loc="upper right")

    plt.tight_layout()
    fig.savefig(IMG / "fig3-sensitivity-ties.pdf")
    plt.close(fig)


# ---------------------------------------------------------------------------
# Figure 4: Negative Transfer & First-Attempt Alert Blind Spot
# ---------------------------------------------------------------------------
def make_fig4():
    with (REPO / "research/external/results/subgroups.csv").open(encoding="utf-8") as f:
        srows = [r for r in csv.DictReader(f) if r["variant"] == "primary"]
    models_t = ["Running rate", "Frozen synthetic", "Local core logistic", "XGBoost"]
    short_t = ["Running\nrate", "Frozen\nsynthetic", "Local core\nlogistic", "XGBoost\n(Java-fit)"]
    first_b = [float(next(r["brier"] for r in srows if r["subset"] == "first observed" and r["model"] == m)) for m in models_t]
    retry_b = [float(next(r["brier"] for r in srows if r["subset"] == "retry" and r["model"] == m)) for m in models_t]

    with (REPO / "research/hybrid/results/metrics.csv").open(encoding="utf-8") as f:
        hrows = [r for r in csv.DictReader(f) if r["variant"] == "primary" and r["period"] == "pooled"]
    models_a = ["Rate", "BKT", "---", "B-R", "BER", "XGB full"]
    first_rec = [float(next(r["recall"] for r in hrows if r["subset"] == "first" and r["model"] == m) or 0.0) * 100 for m in models_a]
    retry_rec = [float(next(r["recall"] for r in hrows if r["subset"] == "retry" and r["model"] == m) or 0.0) * 100 for m in models_a]

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(7.0, 2.85))
    x1 = list(range(len(short_t)))
    w = 0.36
    ax1.bar([i - w / 2 for i in x1], first_b, w, label="First observed (1,491)", color="#3b82f6")
    ax1.bar([i + w / 2 for i in x1], retry_b, w, label="Retries (2,060)", color="#ef4444")
    ax1.set_xticks(x1)
    ax1.set_xticklabels(short_t, fontsize=7.0)
    ax1.set_ylim(0.15, 0.36)
    ax1.set_ylabel("Brier score (lower is better)")
    ax1.set_title("(a) UFCG transfer: 2024 cohort")
    ax1.legend(frameon=False, fontsize=6.6, loc="upper right")

    x2 = list(range(len(models_a)))
    ax2.bar([i - w / 2 for i in x2], first_rec, w, label="First-attempt failures (1,212)", color="#3b82f6")
    ax2.bar([i + w / 2 for i in x2], retry_rec, w, label="Retry failures (2,730)", color="#0f766e")
    ax2.set_xticks(x2)
    ax2.set_xticklabels(models_a, fontsize=7.0)
    ax2.set_ylim(0, 44)
    ax2.set_ylabel("Alert recall (%)")
    ax2.set_title("(b) Alert coverage (20% val. budget)")
    ax2.legend(frameon=False, fontsize=6.6, loc="upper left")

    plt.tight_layout()
    fig.savefig(IMG / "fig4-transfer-alerts.pdf")
    plt.close(fig)


if __name__ == "__main__":
    prows = run_policy_audit(seeds=200)
    for r in prows:
        print(r)
    make_fig1()
    make_fig2()
    make_fig3(prows)
    make_fig4()
    print("Generated 4 PDF figures in", IMG)
