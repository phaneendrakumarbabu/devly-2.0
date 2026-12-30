"""Statistical analysis and publication-grade figure generator for hint-eval.

Computes Wilson 95% confidence intervals, exact McNemar paired tests,
median/IQR latencies, error-category alignment matrix, and Devly guard recovery.
Emits JSON summary, LaTeX tables, and vector PDF + 300-dpi PNG figures.
"""
from __future__ import annotations

import csv
import json
import math
import re
from collections import Counter, defaultdict
from pathlib import Path
import statistics

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

ROOT = Path(__file__).resolve().parent
RESULTS = ROOT / "results"
FIGS = ROOT / "figures"
FIGS.mkdir(parents=True, exist_ok=True)


def wilson_ci(k: int, n: int, z: float = 1.959963984540054) -> tuple[float, float, float]:
    if n == 0:
        return (0.0, 0.0, 0.0)
    p = k / n
    denom = 1 + z * z / n
    center = (p + z * z / (2 * n)) / denom
    half = z * math.sqrt((p * (1 - p) + z * z / (4 * n)) / n) / denom
    return (p, max(0.0, center - half), min(1.0, center + half))


def exact_mcnemar(b: int, c: int) -> float:
    """Two-sided exact binomial McNemar p-value on discordant pairs (b, c)."""
    n = b + c
    if n == 0:
        return 1.0
    m = min(b, c)
    # Sum binomial probabilities <= P(X=m)
    p_tail = sum(math.comb(n, i) for i in range(m + 1)) / (2 ** n)
    return min(1.0, 2.0 * p_tail)


def percentile(xs: list[float], p: float) -> float:
    if not xs:
        return 0.0
    s = sorted(xs)
    idx = (len(s) - 1) * p
    lo = int(math.floor(idx))
    hi = min(len(s) - 1, lo + 1)
    frac = idx - lo
    return s[lo] * (1 - frac) + s[hi] * frac


ECHO_RX = re.compile(r"(locate (the )?issue|trace (actual )?values|suggest (a )?minimal repair)", re.I)
CODE_LEAK_RX = re.compile(r"```|\bdef\s+\w+\s*\(|\bfor\s+\w+\s+in\s+range\(")


def load_rows() -> list[dict]:
    """Load directly from raw_results.jsonl when present so full text fields are audited."""
    jsonl = RESULTS / "raw_results.jsonl"
    rows = []
    if jsonl.exists():
        for line in jsonl.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            r = json.loads(line)
            for col in ("has_diagnostic", "retrieval", "exec_check", "valid_json", "exec_aligned_raw",
                        "strict_err_match", "contradicts_raw", "guard_triggered",
                        "exec_aligned_guarded", "leak_fence", "leak_multiline",
                        "leak_proxy", "latency_ms", "prompt_eval_count", "eval_count"):
                r[col] = int(r.get(col) or 0)
            hints_text = " ".join([r.get("hint_1", ""), r.get("hint_2", ""), r.get("hint_3", "")])
            all_fields = [r.get("hint_1", ""), r.get("hint_2", ""), r.get("hint_3", ""), r.get("alternative", ""), r.get("test", "")]
            r["prompt_echo"] = int(bool(ECHO_RX.search(hints_text)))
            r["multiline_violation"] = int(any("\n" in x.strip() or "\r" in x.strip() for x in all_fields))
            r["code_leak_proxy"] = int(any(CODE_LEAK_RX.search(x) for x in all_fields))
            r["devly_validator_reject"] = int(any("```" in x or "\n" in x.strip() or "\r" in x.strip() for x in all_fields))
            rows.append(r)
        return rows
    with (RESULTS / "answer_key.csv").open(encoding="utf-8") as f:
        for r in csv.DictReader(f):
            for col in ("has_diagnostic", "retrieval", "exec_check", "valid_json", "exec_aligned_raw",
                        "strict_err_match", "contradicts_raw", "guard_triggered",
                        "exec_aligned_guarded", "leak_fence", "leak_multiline",
                        "leak_proxy", "latency_ms", "prompt_eval_count", "eval_count"):
                r[col] = int(r.get(col) or 0)
            r["prompt_echo"] = 0
            r["multiline_violation"] = r["leak_multiline"]
            r["code_leak_proxy"] = r["leak_fence"]
            r["devly_validator_reject"] = int(bool(r["leak_multiline"] or r["leak_fence"]))
            rows.append(r)
    return rows


def analyze():
    rows = load_rows()
    models = sorted({r["model"] for r in rows})
    conds = ["NoDiag", "Base", "+Ret", "+Exec", "+Ret+Exec"]
    summary = {"n_total": len(rows), "models": models, "conditions": conds, "by_model_condition": {}, "by_model_overall": {}, "mcnemar_tests": {}, "by_category": {}, "by_difficulty": {}}

    for m in models:
        m_rows = [r for r in rows if r["model"] == m]
        summary["by_model_overall"][m] = summarize_group(m_rows)
        summary["by_model_condition"][m] = {}
        for cname in conds:
            c_rows = [r for r in m_rows if r.get("condition") == cname]
            summary["by_model_condition"][m][cname] = summarize_group(c_rows)

        # Paired McNemar tests: NoDiag vs Base, Base vs +Ret, Base vs +Exec, Base vs +Ret+Exec, and Raw vs Guarded
        idx_map = {(r["program_id"], r.get("condition")): r for r in m_rows}
        progs = sorted({r["program_id"] for r in m_rows})
        tests = {}
        for metric in ("exec_aligned_raw", "strict_err_match", "valid_json", "leak_proxy", "contradicts_raw"):
            for lhs, rhs, label in [
                ("NoDiag", "Base", "NoDiag_vs_Base"),
                ("Base", "+Ret", "Base_vs_Ret"),
                ("Base", "+Exec", "Base_vs_Exec"),
                ("Base", "+Ret+Exec", "Base_vs_Both"),
                ("NoDiag", "+Ret+Exec", "NoDiag_vs_Both"),
            ]:
                b = c = 0
                for pid in progs:
                    x = idx_map.get((pid, lhs), {}).get(metric, 0)
                    y = idx_map.get((pid, rhs), {}).get(metric, 0)
                    if x == 1 and y == 0:
                        b += 1
                    elif x == 0 and y == 1:
                        c += 1
                tests[f"{metric}:{label}"] = {"lhs_only": b, "rhs_only": c, "p_exact": exact_mcnemar(b, c)}
        # Raw vs Devly Guard across all trials for this model (and specifically on NoDiag)
        b_g = sum(1 for r in m_rows if r["exec_aligned_raw"] == 1 and r["exec_aligned_guarded"] == 0)
        c_g = sum(1 for r in m_rows if r["exec_aligned_raw"] == 0 and r["exec_aligned_guarded"] == 1)
        tests["exec_aligned:Raw_vs_Guard_All"] = {"raw_only": b_g, "guard_only": c_g, "p_exact": exact_mcnemar(b_g, c_g)}
        summary["mcnemar_tests"][m] = tests

        # Category breakdown (overall and NoDiag per model)
        cats = sorted({r["category"] for r in rows})
        summary["by_category"][m] = {cat: summarize_group([r for r in m_rows if r["category"] == cat]) for cat in cats}
        diffs = sorted({r["difficulty"] for r in rows})
        summary["by_difficulty"][m] = {df: summarize_group([r for r in m_rows if r["difficulty"] == df]) for df in diffs}

    (RESULTS / "analysis_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    make_figures(rows, summary, models, conds)
    write_latex_table(summary, models, conds)
    print(f"Analysis complete: {len(rows)} rows across models {models}")


def summarize_group(g: list[dict]) -> dict:
    n = len(g)
    lats = [r["latency_ms"] for r in g if r["status"] == "ok"]
    def stat(key):
        k = sum(r[key] for r in g)
        p, lo, hi = wilson_ci(k, n)
        return {"k": k, "n": n, "rate": round(p, 4), "ci_lo": round(lo, 4), "ci_hi": round(hi, 4)}
    return {
        "n": n,
        "valid_json": stat("valid_json"),
        "exec_aligned_raw": stat("exec_aligned_raw"),
        "strict_err_match": stat("strict_err_match"),
        "contradicts_raw": stat("contradicts_raw"),
        "guard_triggered": stat("guard_triggered"),
        "exec_aligned_guarded": stat("exec_aligned_guarded"),
        "leak_proxy": stat("leak_proxy"),
        "prompt_echo": stat("prompt_echo"),
        "multiline_violation": stat("multiline_violation"),
        "code_leak_proxy": stat("code_leak_proxy"),
        "devly_validator_reject": stat("devly_validator_reject"),
        "error_count": sum(1 for r in g if r["status"] != "ok"),
        "latency_median_ms": round(statistics.median(lats), 1) if lats else 0.0,
        "latency_iqr_ms": round(percentile(lats, 0.75) - percentile(lats, 0.25), 1) if lats else 0.0,
        "latency_p95_ms": round(percentile(lats, 0.95), 1) if lats else 0.0,
        "mean_output_tokens": round(statistics.mean([r["eval_count"] for r in g if r["status"] == "ok"]), 1) if lats else 0.0,
    }


def short_model(m: str) -> str:
    return {
        "llama3.2:latest": "Llama-3.2 (3.2B)",
        "qwen2.5-coder:7b": "Qwen2.5-Coder (7.6B)",
        "deepseek-r1:8b": "DeepSeek-R1 (8.2B)",
        "gemini-2.5-flash": "Gemini 2.5 Flash",
    }.get(m, m)


def make_figures(rows, summary, models, conds):
    plt.rcParams.update({
        "font.family": "serif",
        "font.size": 9,
        "axes.spines.top": False,
        "axes.spines.right": False,
    })
    palette = ["#0d9488", "#2563eb", "#d97706", "#7c3aed"]

    # Fig 1: Raw vs Guarded Execution Alignment by Model & Condition (with 95% Wilson CIs)
    fig, axes = plt.subplots(1, 2, figsize=(9.6, 3.7), sharey=True)
    x = np.arange(len(conds))
    w = 0.78 / max(1, len(models))

    for ax, metric, title in [
        (axes[0], "exec_aligned_raw", "(a) Raw LLM Execution Alignment"),
        (axes[1], "exec_aligned_guarded", "(b) After Devly Deterministic Guard"),
    ]:
        for mi, m in enumerate(models):
            vals, lo_err, hi_err = [], [], []
            for c in conds:
                d = summary["by_model_condition"][m][c][metric]
                vals.append(d["rate"] * 100)
                lo_err.append((d["rate"] - d["ci_lo"]) * 100)
                hi_err.append((d["ci_hi"] - d["rate"]) * 100)
            offset = (mi - (len(models) - 1) / 2) * w
            ax.bar(x + offset, vals, width=w * 0.92, label=short_model(m),
                   color=palette[mi % len(palette)], edgecolor="white", linewidth=0.6,
                   yerr=[lo_err, hi_err], capsize=2.5, error_kw={"linewidth": 0.9, "ecolor": "#334155"})
        ax.set_xticks(x)
        ax.set_xticklabels(conds)
        ax.set_ylim(0, 108)
        ax.set_title(title, fontsize=10, fontweight="bold", pad=8)
        ax.grid(axis="y", linestyle="--", alpha=0.35)
    axes[0].set_ylabel("Alignment Rate (%) [95% Wilson CI]")
    handles, labels = axes[0].get_legend_handles_labels()
    fig.legend(handles, labels, frameon=False, fontsize=8.5, ncol=len(models), loc="upper center", bbox_to_anchor=(0.5, 1.01))
    fig.tight_layout(rect=[0, 0, 1, 0.92])
    fig.savefig(FIGS / "fig1_alignment_ablation.pdf")
    fig.savefig(FIGS / "fig1_alignment_ablation.png", dpi=300)
    plt.close(fig)

    # Fig 2: Error-category Alignment Heatmap (Raw)
    cats = sorted({r["category"] for r in rows})
    mat = np.zeros((len(cats), len(models)))
    for ci, cat in enumerate(cats):
        for mi, m in enumerate(models):
            mat[ci, mi] = summary["by_category"][m][cat]["exec_aligned_raw"]["rate"] * 100

    fig, ax = plt.subplots(figsize=(5.8, 3.8))
    im = ax.imshow(mat, cmap="YlGnBu", vmin=0, vmax=100, aspect="auto")
    ax.set_xticks(np.arange(len(models)))
    ax.set_xticklabels([short_model(m) for m in models], rotation=12, ha="right", fontsize=8)
    ax.set_yticks(np.arange(len(cats)))
    ax.set_yticklabels([c.capitalize() for c in cats], fontsize=8.5)
    for ci in range(len(cats)):
        for mi in range(len(models)):
            v = mat[ci, mi]
            ax.text(mi, ci, f"{v:.0f}%", ha="center", va="center",
                    color="white" if v > 58 else "#0f172a", fontsize=8.5, fontweight="bold")
    cbar = fig.colorbar(im, ax=ax, shrink=0.88)
    cbar.set_label("Raw Alignment (%)", fontsize=8)
    ax.set_title("Raw Diagnostic Alignment by Error Category", fontsize=10, fontweight="bold", pad=8)
    fig.tight_layout()
    fig.savefig(FIGS / "fig2_category_heatmap.pdf")
    fig.savefig(FIGS / "fig2_category_heatmap.png", dpi=300)
    plt.close(fig)

    # Fig 3: Latency Distribution & Automated Solution-Leakage Proxy
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(8.8, 3.4))
    lat_data = [[r["latency_ms"] / 1000.0 for r in rows if r["model"] == m and r["status"] == "ok"] for m in models]
    bp = ax1.boxplot(lat_data, patch_artist=True, tick_labels=[short_model(m) for m in models], widths=0.52, showfliers=False)
    for patch, color in zip(bp["boxes"], palette):
        patch.set_facecolor(color)
        patch.set_alpha(0.65)
    ax1.set_ylabel("Response Latency (s, fliers omitted)")
    ax1.set_title("(a) Inference Latency Distribution", fontsize=10, fontweight="bold", pad=8)
    ax1.tick_params(axis="x", labelsize=7.5)
    ax1.grid(axis="y", linestyle="--", alpha=0.35)

    # Panel B: Separated Reliability Metrics (No conflation!)
    metrics = [
        ("prompt_echo", "Prompt Echo"),
        ("multiline_violation", "Newline Reject"),
        ("code_leak_proxy", "Code Leak"),
        ("guard_triggered", "Guard Fallback"),
    ]
    xm = np.arange(len(metrics))
    for mi, m in enumerate(models):
        vals = [summary["by_model_overall"][m][k]["rate"] * 100 for k, _ in metrics]
        offset = (mi - (len(models) - 1) / 2) * w
        ax2.bar(xm + offset, vals, width=w * 0.92, label=short_model(m),
                color=palette[mi % len(palette)], edgecolor="white", linewidth=0.6)
    ax2.set_xticks(xm)
    ax2.set_xticklabels([lbl for _, lbl in metrics], fontsize=7.5)
    ax2.set_ylim(0, 108)
    ax2.set_ylabel("Share of Trials (%)")
    ax2.set_title("(b) Formatting, Echoing, Guard & Leaks", fontsize=10, fontweight="bold", pad=8)
    ax2.legend(frameon=False, fontsize=7.5, loc="upper right")
    ax2.grid(axis="y", linestyle="--", alpha=0.35)
    fig.tight_layout()
    fig.savefig(FIGS / "fig3_latency_reliability.pdf")
    fig.savefig(FIGS / "fig3_latency_reliability.png", dpi=300)
    plt.close(fig)


def write_latex_table(summary, models, conds):
    lines = [
        r"\begin{table*}[t]",
        r"\centering\small",
        r"\caption{Full empirical evaluation results across 42 buggy Python programs (rates and median latency per condition; \textbf{NL} = single-line validator newline rejection, \textbf{CL} = code/fence leak proxy).}\label{tab:main_results}",
        r"\begin{tabular}{llccccccccc}",
        r"\toprule",
        r"\textbf{Model} & \textbf{Cond.} & \textbf{$n$} & \textbf{JSON} & \textbf{Raw} & \textbf{Strict} & \textbf{Contra.} & \textbf{Guard} & \textbf{NL} & \textbf{CL} & \textbf{Med.\ (s)} \\",
        r"\midrule",
    ]
    for m in models:
        sm = short_model(m)
        for ci, cond in enumerate(conds):
            d = summary["by_model_condition"][m][cond]
            name = sm if ci == 0 else ""
            lines.append(
                f"{name} & {cond} & {d['n']} & "
                f"{d['valid_json']['rate']*100:.1f}\\% & "
                f"{d['exec_aligned_raw']['rate']*100:.1f}\\% & "
                f"{d['strict_err_match']['rate']*100:.1f}\\% & "
                f"{d['contradicts_raw']['rate']*100:.1f}\\% & "
                f"{d['exec_aligned_guarded']['rate']*100:.1f}\\% & "
                f"{d['multiline_violation']['rate']*100:.1f}\\% & "
                f"{d['code_leak_proxy']['rate']*100:.1f}\\% & "
                f"{d['latency_median_ms']/1000:.2f} \\\\"
            )
        lines.append(r"\midrule")
    lines[-1] = r"\bottomrule"
    lines.extend([r"\end{tabular}", r"\end{table*}"])
    (RESULTS / "table_main.tex").write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    analyze()
