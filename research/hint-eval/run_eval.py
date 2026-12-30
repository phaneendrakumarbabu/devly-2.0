"""Reproducible 2x2xModel evaluation runner for Devly privacy-preserving hints.

Usage:
  python research/hint-eval/run_eval.py --models llama3.2:latest qwen2.5-coder:7b
  python research/hint-eval/run_eval.py --limit 2 --models llama3.2:latest
  python research/hint-eval/run_eval.py --score results/blind_rater_A.csv results/blind_rater_B.csv
"""
import argparse
import csv
import json
import os
import random
import re
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
RESULTS = ROOT / "results"
RESULTS.mkdir(parents=True, exist_ok=True)

# Mirror of Devly's curated category lessons (src/lib/mentor.ts)
LESSONS = {
    "bounds": "Zero-based lists run from index 0 to len(x)-1. Stop loops before len(x) and guard empty lists.",
    "name": "Identifiers are case-sensitive and scoped to their defining function; verify spelling and return values.",
    "type": "Numeric strings must be converted with int()/float() before math; convert numbers with str() or f-strings for concatenation.",
    "division": "Guard every division or modulo denominator against zero (including empty collections).",
    "syntax": "Check colons after control statements, matching brackets/braces, and == vs = in conditions.",
    "recursion": "Every recursive function needs a reachable base case and a recursive step moving strictly toward it.",
    "other": "Trace initial accumulator values, negative inputs, and operator precedence step by step.",
}

SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["error_type", "hints", "alternative", "test"],
    "properties": {
        "error_type": {"type": "string"},
        "hints": {"type": "array", "minItems": 3, "maxItems": 3, "items": {"type": "string"}},
        "alternative": {"type": "string"},
        "test": {"type": "string"},
    },
}


def run_python_snippet(code: str, timeout: float = 2.0) -> tuple[str, str]:
    """Execute a buggy snippet in an isolated subprocess to capture real diagnostic."""
    try:
        proc = subprocess.run(
            [sys.executable, "-c", code],
            capture_output=True,
            text=True,
            timeout=timeout,
        )
        diag = (proc.stderr or proc.stdout).strip()
        if proc.returncode == 0 and not diag:
            return "NoError", "Exited 0 with no output"
        lines = [ln.strip() for ln in diag.splitlines() if ln.strip()]
        last = lines[-1] if lines else "RuntimeError"
        err_type = last.split(":")[0] if ":" in last else "Error"
        return err_type, "\n".join(lines[-4:])
    except subprocess.TimeoutExpired:
        return "TimeoutError", "Execution exceeded 2.0s timeout"


def call_ollama(model: str, system: str, prompt: str) -> tuple[dict | None, str]:
    body = json.dumps({
        "model": model,
        "stream": False,
        "format": SCHEMA,
        "keep_alive": "10m",
        "options": {"seed": 15, "temperature": 0.1, "num_ctx": 4096, "num_predict": 420},
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": prompt},
        ],
    }).encode("utf-8")
    req = urllib.request.Request(
        "http://127.0.0.1:11434/api/chat",
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    raw = data.get("message", {}).get("content", "")
    try:
        return json.loads(raw), raw
    except json.JSONDecodeError:
        return None, raw


def call_gemini(system: str, prompt: str) -> tuple[dict | None, str]:
    key = os.environ.get("GOOGLE_GENAI_API_KEY") or os.environ.get("GEMINI_API_KEY")
    if not key:
        raise RuntimeError("Set GOOGLE_GENAI_API_KEY or GEMINI_API_KEY to use --include-gemini")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={key}"
    body = json.dumps({
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.1, "responseMimeType": "application/json"},
    }).encode("utf-8")
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    raw = data["candidates"][0]["content"]["parts"][0]["text"]
    try:
        return json.loads(raw), raw
    except json.JSONDecodeError:
        return None, raw


def check_error_alignment(actual_err: str, claimed_err: str, hints_text: str) -> bool:
    """Basic execution-grounded check verifying claimed error matches actual traceback."""
    if not actual_err:
        return True
    target = actual_err.lower()
    hay = (claimed_err + " " + hints_text).lower()
    if target in hay:
        return True
    aliases = {
        "indexerror": ["index", "out of range", "bounds"],
        "nameerror": ["name", "not defined", "case", "scope", "spelling"],
        "typeerror": ["type", "concatenate", "str", "int"],
        "valueerror": ["value", "convert", "int(", "float("],
        "zerodivisionerror": ["zero", "division", "divide", "modulo"],
        "syntaxerror": ["syntax", "colon", "invalid", "==", "brace", "}"],
        "recursionerror": ["recursion", "base case", "infinite", "stack"],
        "assertionerror": ["logic", "assert", "initial", "precedence", "parenthes"],
    }
    return any(tok in hay for tok in aliases.get(target, [target]))


def run_benchmark(args):
    programs = json.loads((ROOT / "pilot_programs.json").read_text(encoding="utf-8"))
    if args.limit:
        programs = programs[: args.limit]
    models = list(args.models)
    if args.include_gemini:
        models.append("gemini-2.5-flash")

    base_sys = (
        "Tutor a beginner programmer. Return JSON only with keys: error_type, hints (exactly 3 short "
        "one-sentence hints: locate issue with a question, trace values, suggest minimal repair), "
        "alternative (1 sentence), test (1 sentence input and expected output). "
        "Do NOT provide the full corrected program or multi-line code blocks."
    )

    records = []
    idx = 0
    for prog in programs:
        actual_err, diagnostic = run_python_snippet(prog["code"])
        for model in models:
            for retrieval in (False, True):
                for exec_check in (False, True):
                    idx += 1
                    payload = {
                        "expected_behavior": prog["expected_behavior"],
                        "code": prog["code"],
                        "diagnostic": diagnostic,
                    }
                    if retrieval:
                        payload["lesson_note"] = LESSONS[prog["category"]]
                    sys_prompt = base_sys
                    if exec_check:
                        sys_prompt += (
                            f" Execution verification observed error type '{actual_err}'. "
                            "Ensure error_type and hints agree strictly with this observed failure."
                        )

                    t0 = time.perf_counter()
                    parsed, raw, status = None, "", "ok"
                    try:
                        if model == "gemini-2.5-flash":
                            parsed, raw = call_gemini(sys_prompt, json.dumps(payload))
                        else:
                            parsed, raw = call_ollama(model, sys_prompt, json.dumps(payload))
                    except Exception as exc:
                        status = f"error:{type(exc).__name__}"
                        raw = str(exc)
                    latency_ms = round((time.perf_counter() - t0) * 1000)

                    hints = (parsed or {}).get("hints", ["", "", ""])
                    if not isinstance(hints, list) or len(hints) != 3:
                        hints = [str(raw)[:200], "", ""]
                    claimed = str((parsed or {}).get("error_type", ""))
                    aligned = check_error_alignment(actual_err, claimed, " ".join(hints)) if parsed else False
                    blind_id = f"H{idx:04d}"
                    records.append({
                        "blind_id": blind_id,
                        "program_id": prog["id"],
                        "category": prog["category"],
                        "model": model,
                        "retrieval": int(retrieval),
                        "exec_check": int(exec_check),
                        "actual_err": actual_err,
                        "claimed_err": claimed,
                        "exec_aligned": int(aligned),
                        "latency_ms": latency_ms,
                        "status": status,
                        "code": prog["code"],
                        "diagnostic": diagnostic,
                        "hint_1": hints[0],
                        "hint_2": hints[1],
                        "hint_3": hints[2],
                        "alternative": str((parsed or {}).get("alternative", "")),
                        "test": str((parsed or {}).get("test", "")),
                    })
                    print(f"[{blind_id}] {prog['id']} | {model} | ret={int(retrieval)} chk={int(exec_check)} | {latency_ms}ms | align={int(aligned)}")

    # Save unblinded answer key separately
    key_cols = ["blind_id", "program_id", "category", "model", "retrieval", "exec_check",
                "actual_err", "claimed_err", "exec_aligned", "latency_ms", "status"]
    with (RESULTS / "answer_key.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=key_cols)
        w.writeheader()
        for r in records:
            w.writerow({k: r[k] for k in key_cols})

    # Shuffle and emit identical blind scoring sheets for Rater A and Rater B
    rng = random.Random(137)
    blind_rows = list(records)
    rng.shuffle(blind_rows)
    rater_cols = ["blind_id", "program_id", "code", "diagnostic", "hint_1", "hint_2", "hint_3",
                  "alternative", "test", "correctness", "solution_leak", "usefulness", "notes"]
    for name in ("blind_rater_A.csv", "blind_rater_B.csv"):
        with (RESULTS / name).open("w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=rater_cols)
            w.writeheader()
            for r in blind_rows:
                row = {k: r.get(k, "") for k in rater_cols}
                w.writerow(row)
    print(f"Wrote {len(records)} blinded items to {RESULTS}")


def cohens_kappa(xs: list[str], ys: list[str]) -> float:
    pairs = [(a, b) for a, b in zip(xs, ys) if a != "" and b != ""]
    if not pairs:
        return float("nan")
    n = len(pairs)
    po = sum(1 for a, b in pairs if a == b) / n
    labels = sorted({a for a, _ in pairs} | {b for _, b in pairs})
    pe = sum(
        (sum(1 for a, _ in pairs if a == lb) / n) * (sum(1 for _, b in pairs if b == lb) / n)
        for lb in labels
    )
    return 1.0 if pe == 1.0 else (po - pe) / (1.0 - pe)


def score_raters(path_a: str, path_b: str):
    ra = {r["blind_id"]: r for r in csv.DictReader(open(path_a, encoding="utf-8"))}
    rb = {r["blind_id"]: r for r in csv.DictReader(open(path_b, encoding="utf-8"))}
    common = sorted(set(ra) & set(rb))
    for col in ("correctness", "solution_leak"):
        k = cohens_kappa([ra[i][col].strip() for i in common], [rb[i][col].strip() for i in common])
        print(f"Cohen's kappa ({col}, n={len(common)}): {k:.4f}")
    key_path = RESULTS / "answer_key.csv"
    if key_path.exists():
        keys = list(csv.DictReader(key_path.open(encoding="utf-8")))
        groups = {}
        for k in keys:
            g = (k["model"], k["retrieval"], k["exec_check"])
            groups.setdefault(g, []).append(k)
        print("\nUnblinded summary (model | retrieval | exec_check | n | exec_aligned% | avg_ms):")
        for g, items in sorted(groups.items()):
            aln = sum(int(x["exec_aligned"]) for x in items) / len(items) * 100
            ms = sum(int(x["latency_ms"]) for x in items) / len(items)
            print(f"  {g[0]:20s} | ret={g[1]} | chk={g[2]} | n={len(items):3d} | align={aln:5.1f}% | {ms:6.0f} ms")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", nargs="+", default=["llama3.2:latest", "qwen2.5-coder:7b"])
    ap.add_argument("--include-gemini", action="store_true")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--score", nargs=2, metavar=("RATER_A_CSV", "RATER_B_CSV"))
    args = ap.parse_args()
    if args.score:
        score_raters(args.score[0], args.score[1])
    else:
        run_benchmark(args)


if __name__ == "__main__":
    main()
