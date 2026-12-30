"""Extended error-taxonomy & leakage-location diagnostics for the hint-eval paper.

Reads results/raw_results.jsonl directly (works on complete or in-progress runs)
and prints exact verified numbers for Tables 2-4 and qualitative case studies.
"""
from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "results" / "raw_results.jsonl"

ECHO_RX = re.compile(r"(locate (the )?issue|trace (actual )?values|suggest (a )?minimal repair)", re.I)
CODE_LEAK_RX = re.compile(r"```|\bdef\s+\w+\s*\(|\bfor\s+\w+\s+in\s+range\(")


def run_extended_audit():
    rows = [json.loads(l) for l in RAW.read_text(encoding="utf-8").splitlines() if l.strip()]
    models = sorted({r["model"] for r in rows})
    print(f"Loaded {len(rows)} rows across {models}\n")

    for m in models:
        mr = [r for r in rows if r["model"] == m]
        n = len(mr)
        echo_n = sum(1 for r in mr if ECHO_RX.search(" ".join([r["hint_1"], r["hint_2"], r["hint_3"]])))
        ml_h = sum(1 for r in mr if any("\n" in r[k].strip() for k in ("hint_1", "hint_2", "hint_3")))
        ml_a = sum(1 for r in mr if "\n" in r["alternative"].strip())
        ml_t = sum(1 for r in mr if "\n" in r["test"].strip())
        code_h = sum(1 for r in mr if any(CODE_LEAK_RX.search(r[k]) for k in ("hint_1", "hint_2", "hint_3")))
        code_a = sum(1 for r in mr if CODE_LEAK_RX.search(r["alternative"]))
        code_t = sum(1 for r in mr if CODE_LEAK_RX.search(r["test"]))
        any_devly_reject = sum(
            1 for r in mr
            if any("```" in r[k] or "\n" in r[k].strip() for k in ("hint_1", "hint_2", "hint_3", "alternative", "test"))
        )

        # Contradiction confusion matrix (actual_class -> wrong_class_cited)
        conf = Counter((r["actual_class"], r["wrong_class_cited"]) for r in mr if r["contradicts_raw"])

        # Per-difficulty comparison
        by_diff = {}
        for d in ("basic", "subtle"):
            dr = [r for r in mr if r["difficulty"] == d]
            dn = len(dr) or 1
            by_diff[d] = {
                "n": len(dr),
                "raw_ok": round(sum(r["exec_aligned_raw"] for r in dr) / dn * 100, 1),
                "strict": round(sum(r["strict_err_match"] for r in dr) / dn * 100, 1),
                "contra": round(sum(r["contradicts_raw"] for r in dr) / dn * 100, 1),
            }

        print(f"=== {m} (n={n}) ===")
        print(f"  Prompt-label echoing in hints        : {echo_n}/{n} ({echo_n/n*100:.1f}%)")
        print(f"  Newline violation (h/a/t)            : hints={ml_h}, alt={ml_a}, test={ml_t}")
        print(f"  Code/fence leak proxy (h/a/t)        : hints={code_h}, alt={code_a}, test={code_t}")
        print(f"  Would fail Devly validator (\\n/```)  : {any_devly_reject}/{n} ({any_devly_reject/n*100:.1f}%)")
        print(f"  By difficulty: {by_diff}")
        print(f"  Top contradiction pairs (actual -> wrong): {conf.most_common(6)}\n")


if __name__ == "__main__":
    run_extended_audit()
