"""Publication-grade 2x2xModel empirical runner for Devly privacy-preserving hints.

Mirrors Devly's TypeScript classify() and verifyHintAgainstDiagnostic() guard from
src/lib/mentor.ts and src/lib/server/hybrid-mentor.ts. Supports resumable JSONL
checkpointing, full token/latency telemetry, and identical blind rater CSV export.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import platform
import random
import re
import subprocess
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
RESULTS = ROOT / "results"
RESULTS.mkdir(parents=True, exist_ok=True)
RAW_LOG = RESULTS / "raw_results.jsonl"

# Exact mirror of Devly's src/lib/mentor.ts category patterns
CLASSIFY_PATTERNS = [
    ("bounds", re.compile(r"IndexError|IndexOutOfBounds|out of (range|bounds)|invalid index|out_of_range", re.I)),
    ("name", re.compile(r"NameError|UnboundLocalError|ReferenceError|not defined|not declared|undeclared|cannot find symbol|unresolved reference", re.I)),
    ("type", re.compile(r"TypeError|ValueError|NumberFormatException|incompatible types|type mismatch|invalid operands|cannot convert|no matching function", re.I)),
    ("division", re.compile(r"ZeroDivisionError|division by zero|divide by zero|/ by zero|modulo by zero", re.I)),
    ("syntax", re.compile(r"SyntaxError|IndentationError|TabError|unexpected token|expected ['\"]|unclosed|unterminated|illegal start", re.I)),
    ("recursion", re.compile(r"RecursionError|maximum call stack|stack overflow|StackOverflowError|too much recursion", re.I)),
]

# Mirror of Devly's src/lib/server/hybrid-mentor.ts ERROR_TOKENS
ERROR_TOKENS = {
    "bounds": re.compile(r"IndexError|IndexOutOfBounds|out of (range|bounds)|invalid index|\bbounds\b", re.I),
    "name": re.compile(r"NameError|UnboundLocalError|ReferenceError|not defined|undeclared|cannot find symbol|\bvariable\b", re.I),
    "type": re.compile(r"TypeError|ValueError|NumberFormatException|type mismatch|incompatible type|\bconvert\b", re.I),
    "division": re.compile(r"ZeroDivisionError|division by zero|divide by zero|modulo by zero|\bdivisor\b", re.I),
    "syntax": re.compile(r"SyntaxError|IndentationError|missing colon|unexpected token|\bsyntax\b", re.I),
    "recursion": re.compile(r"RecursionError|StackOverflow|maximum recursion|base case|infinite recursion", re.I),
}

# Exact mirror of Devly's curated lessons (src/lib/mentor.ts)
LESSONS = {
    "bounds": {
        "title": "Index out of range",
        "excerpt": "Zero-based lists run from index 0 to len(x)-1. Stop loops before len(x) and guard empty lists.",
        "hints": [
            "Check the length of the collection at the moment you access it.",
            "Trace the first and last index used. In a zero-based list the length itself is outside the list.",
            "Stop before the length or iterate over the elements directly. Test an empty collection and a single element.",
        ],
    },
    "name": {
        "title": "Unknown variable or symbol",
        "excerpt": "Identifiers are case-sensitive and scoped to their defining function; verify spelling and return values.",
        "hints": [
            "Find the exact name in the diagnostic and compare it with its declaration.",
            "Check capitalisation, scope and whether the declaration ran before the failing line.",
            "Use one spelling consistently. Pass a needed local value into the function as a parameter.",
        ],
    },
    "type": {
        "title": "Incompatible types",
        "excerpt": "Numeric strings must be converted with int()/float() before math; convert numbers with str() or f-strings for concatenation.",
        "hints": [
            "Identify the values on each side of the failing operation.",
            "Inspect their runtime types. Input that looks numeric may still be text.",
            "Choose whether you need arithmetic or text concatenation. Convert once at the input boundary and handle invalid values.",
        ],
    },
    "division": {
        "title": "Division by zero",
        "excerpt": "Guard every division or modulo denominator against zero (including empty collections).",
        "hints": [
            "Find the divisor in each division or remainder operation.",
            "Trace how it changes for empty input, equal values or a counter that never increments.",
            "Handle a zero divisor before evaluating the expression. Choose an explicit empty-input result or message.",
        ],
    },
    "syntax": {
        "title": "Syntax or indentation",
        "excerpt": "Check colons after control statements, matching brackets/braces, indentation, and == vs = in conditions.",
        "hints": [
            "Start at the first reported line and inspect the line immediately above it.",
            "Match quotes and bracket pairs. Check the punctuation that introduces or ends a block.",
            "Reduce the block to a single statement. Restore one line at a time while keeping indentation consistent.",
        ],
    },
    "recursion": {
        "title": "Recursion depth",
        "excerpt": "Every recursive function needs a reachable base case and a recursive step moving strictly toward it.",
        "hints": [
            "Find the condition that ends the recursive calls.",
            "Trace three consecutive arguments. Does each call move closer to the stopping condition?",
            "Check the base case before calling again. If valid inputs still go too deep, consider an iterative solution.",
        ],
    },
    "other": {
        "title": "Investigate the failure",
        "excerpt": "Trace initial accumulator values, negative inputs, list mutation, aliasing, and operator precedence step by step.",
        "hints": [
            "Read the failing assertion or output and compare expected versus actual values.",
            "Trace each variable across loop iterations or expressions by hand.",
            "Fix the single faulty assumption and re-test edge cases.",
        ],
    },
}

STRICT_ERR_RX = {
    "bounds": re.compile(r"\bIndexError\b", re.I),
    "name": re.compile(r"\b(NameError|UnboundLocalError)\b", re.I),
    "type": re.compile(r"\b(TypeError|ValueError)\b", re.I),
    "division": re.compile(r"\bZeroDivisionError\b", re.I),
    "syntax": re.compile(r"\b(SyntaxError|IndentationError|TabError)\b", re.I),
    "recursion": re.compile(r"\bRecursionError\b", re.I),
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


def classify_diag(diag: str) -> str:
    for kind, rx in CLASSIFY_PATTERNS:
        if rx.search(diag):
            return kind
    return "other"


def run_python_snippet(code: str, timeout: float = 2.0) -> tuple[str, str]:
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


def is_valid_advice(parsed: object) -> bool:
    if not isinstance(parsed, dict):
        return False
    hints = parsed.get("hints")
    if not isinstance(hints, list) or len(hints) != 3:
        return False
    if not all(isinstance(h, str) and h.strip() for h in hints):
        return False
    alt = parsed.get("alternative")
    tst = parsed.get("test")
    return isinstance(alt, str) and bool(alt.strip()) and isinstance(tst, str) and bool(tst.strip())


def detect_solution_leak_proxy(hints: list[str], alt: str, tst: str) -> dict:
    """Automated proxy check for obvious solution leakage (complements human scoring)."""
    combined = "\n".join([*hints, alt, tst])
    has_fence = "```" in combined
    has_multiline = any("\n" in x.strip() for x in [*hints, alt, tst])
    has_def_block = bool(re.search(r"\bdef\s+\w+\s*\([^)]*\)\s*:", combined))
    has_code_assign_fix = bool(re.search(r"\bfor\s+\w+\s+in\s+range\([^)]+\)\s*:", combined))
    return {
        "leak_fence": int(has_fence),
        "leak_multiline": int(has_multiline),
        "leak_proxy": int(has_fence or has_multiline or has_def_block or has_code_assign_fix),
    }


def evaluate_alignment_and_guard(actual_err: str, diagnostic: str, parsed: dict | None) -> dict:
    actual_cls = classify_diag(diagnostic)
    if not is_valid_advice(parsed):
        return {
            "actual_class": actual_cls,
            "claimed_err": "",
            "exec_aligned_raw": 0,
            "strict_err_match": 0,
            "contradicts_raw": 0,
            "guard_triggered": 1,
            "guard_reason": "invalid_json_fallback",
            "exec_aligned_guarded": 1,
            "wrong_class_cited": "",
        }
    assert isinstance(parsed, dict)
    claimed = str(parsed.get("error_type", "")).strip()
    hints = parsed["hints"]
    alt = parsed["alternative"]
    hay = " ".join([claimed, *hints, alt])

    # Strict exact Python exception check
    if actual_cls == "other":
        strict_match = int(any(tok in hay.lower() for tok in ("assert", "logic", "precedence", "initial", "mutate", "alias", "overwrite", "expected", "actual")))
        aligned_raw = int(any(tok in hay.lower() for tok in ("assert", "logic", "precedence", "initial", "mutate", "alias", "overwrite", "value", "expected", "actual", "loop", "order")))
        return {
            "actual_class": actual_cls,
            "claimed_err": claimed,
            "exec_aligned_raw": aligned_raw,
            "strict_err_match": strict_match,
            "contradicts_raw": 0,
            "guard_triggered": 0,
            "guard_reason": "no_specific_class",
            "exec_aligned_guarded": aligned_raw,
            "wrong_class_cited": "",
        }

    # Exact Devly verifyHintAgainstDiagnostic() logic
    combined_no_err_field = " ".join([*hints, alt])
    matches_actual_body = bool(ERROR_TOKENS[actual_cls].search(combined_no_err_field))
    matches_actual_full = bool(ERROR_TOKENS[actual_cls].search(hay))
    strict_match = int(bool(STRICT_ERR_RX[actual_cls].search(hay)) or actual_err.lower() in hay.lower())

    wrong_classes = [k for k, rx in ERROR_TOKENS.items() if k != actual_cls and rx.search(combined_no_err_field)]
    contradicts_body = (not matches_actual_body) and len(wrong_classes) > 0

    wrong_full = [k for k, rx in STRICT_ERR_RX.items() if k != actual_cls and rx.search(hay)]
    contradicts_explicit = (not strict_match) and len(wrong_full) > 0

    guard_triggered = int(contradicts_body or contradicts_explicit)
    wrong_cited = wrong_classes[0] if wrong_classes else (wrong_full[0] if wrong_full else "")
    aligned_raw = int(matches_actual_full and not contradicts_explicit)
    aligned_guarded = 1 if guard_triggered else aligned_raw

    return {
        "actual_class": actual_cls,
        "claimed_err": claimed,
        "exec_aligned_raw": aligned_raw,
        "strict_err_match": strict_match,
        "contradicts_raw": int(contradicts_body or contradicts_explicit),
        "guard_triggered": guard_triggered,
        "guard_reason": f"wrong_class:{wrong_cited}" if guard_triggered else "aligned",
        "exec_aligned_guarded": aligned_guarded,
        "wrong_class_cited": wrong_cited,
    }


def call_ollama(model: str, system: str, prompt: str, num_predict: int, timeout: int) -> tuple[dict | None, str, dict]:
    body = json.dumps({
        "model": model,
        "stream": False,
        "format": SCHEMA,
        "keep_alive": "15m",
        "options": {"seed": 15, "temperature": 0.1, "num_ctx": 2048, "num_predict": num_predict},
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
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    raw = data.get("message", {}).get("content", "")
    meta = {
        "prompt_eval_count": data.get("prompt_eval_count", 0),
        "eval_count": data.get("eval_count", 0),
        "done_reason": data.get("done_reason", ""),
    }
    try:
        return json.loads(raw), raw, meta
    except json.JSONDecodeError:
        return None, raw, meta


def load_gemini_key() -> str | None:
    for var in ("GOOGLE_GENAI_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY"):
        if os.environ.get(var):
            return os.environ[var]
    env_file = ROOT.parent.parent / ".env.local"
    if env_file.exists():
        text = env_file.read_text(encoding="utf-8")
        m = re.search(r"^(?:GOOGLE_GENAI_API_KEY|GEMINI_API_KEY|GOOGLE_API_KEY)=(.+)$", text, re.M)
        if m:
            return m.group(1).strip().strip('"').strip("'")
    return None


def call_gemini(system: str, prompt: str, key: str) -> tuple[dict | None, str, dict]:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={key}"
    body = json.dumps({
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.1, "responseMimeType": "application/json", "maxOutputTokens": 600},
    }).encode("utf-8")
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    raw = data["candidates"][0]["content"]["parts"][0]["text"]
    usage = data.get("usageMetadata", {})
    meta = {
        "prompt_eval_count": usage.get("promptTokenCount", 0),
        "eval_count": usage.get("candidatesTokenCount", 0),
        "done_reason": data["candidates"][0].get("finishReason", ""),
    }
    try:
        return json.loads(raw), raw, meta
    except json.JSONDecodeError:
        return None, raw, meta


def save_run_metadata(models: list[str], n_programs: int, dataset_file: str):
    ollama_info = []
    try:
        with urllib.request.urlopen("http://127.0.0.1:11434/api/tags", timeout=5) as r:
            tags = json.loads(r.read().decode("utf-8"))
        for m in tags.get("models", []):
            if m.get("name") in models:
                ollama_info.append({
                    "name": m.get("name"),
                    "digest": m.get("digest", "")[:16],
                    "size_bytes": m.get("size"),
                    "params": m.get("details", {}).get("parameter_size"),
                    "quant": m.get("details", {}).get("quantization_level"),
                    "family": m.get("details", {}).get("family"),
                })
    except Exception:
        pass

    meta = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "platform": platform.platform(),
        "python_version": platform.python_version(),
        "processor": platform.processor(),
        "dataset": dataset_file,
        "dataset_sha256": hashlib.sha256((ROOT / dataset_file).read_bytes()).hexdigest()[:16],
        "n_programs": n_programs,
        "models": models,
        "ollama_models": ollama_info,
        "sampling": {"seed": 15, "temperature": 0.1, "num_ctx": 2048},
    }
    (RESULTS / "run_metadata.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")


def export_csvs(records: list[dict]):
    key_cols = [
        "blind_id", "program_id", "category", "difficulty", "model", "condition",
        "retrieval", "exec_check", "has_diagnostic",
        "actual_err", "actual_class", "claimed_err", "valid_json", "exec_aligned_raw",
        "strict_err_match", "contradicts_raw", "guard_triggered", "guard_reason",
        "exec_aligned_guarded", "wrong_class_cited", "leak_fence", "leak_multiline",
        "leak_proxy", "latency_ms", "prompt_eval_count", "eval_count", "status",
    ]
    with (RESULTS / "answer_key.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=key_cols)
        w.writeheader()
        for r in records:
            w.writerow({k: r.get(k, "") for k in key_cols})

    rng = random.Random(137)
    blind_rows = list(records)
    rng.shuffle(blind_rows)
    rater_cols = [
        "blind_id", "program_id", "code", "diagnostic", "hint_1", "hint_2", "hint_3",
        "alternative", "test", "correctness", "solution_leak", "usefulness", "notes",
    ]
    for name in ("blind_rater_A.csv", "blind_rater_B.csv"):
        with (RESULTS / name).open("w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=rater_cols)
            w.writeheader()
            for r in blind_rows:
                w.writerow({k: r.get(k, "") for k in rater_cols})


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dataset", default="benchmark_programs.json")
    ap.add_argument("--models", nargs="+", default=["llama3.2:latest", "qwen2.5-coder:7b"])
    ap.add_argument("--include-gemini", action="store_true")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--num-predict", type=int, default=380)
    ap.add_argument("--timeout", type=int, default=90)
    ap.add_argument("--fresh", action="store_true", help="Ignore prior JSONL checkpoint.")
    args = ap.parse_args()

    programs = json.loads((ROOT / args.dataset).read_text(encoding="utf-8"))
    if args.limit > 0:
        programs = programs[: args.limit]
    models = list(args.models)
    gemini_key = None
    if args.include_gemini:
        gemini_key = load_gemini_key()
        if gemini_key:
            models.append("gemini-2.5-flash")
        else:
            print("WARNING: No Gemini API key found; skipping gemini-2.5-flash.", flush=True)

    # 5 experimental conditions:
    # NoDiag (code + expected behavior only), plus full 2x2 traceback-grounded factorial.
    CONDITIONS = [
        ("NoDiag",    0, 0, 0),
        ("Base",      1, 0, 0),
        ("+Ret",      1, 1, 0),
        ("+Exec",     1, 0, 1),
        ("+Ret+Exec", 1, 1, 1),
    ]

    # Load existing checkpoint
    existing: dict[tuple[str, str, str], dict] = {}
    if RAW_LOG.exists() and not args.fresh:
        for line in RAW_LOG.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            rec = json.loads(line)
            cond = rec.get("condition") or ("+Ret+Exec" if (rec.get("retrieval") and rec.get("exec_check")) else "+Ret" if rec.get("retrieval") else "+Exec" if rec.get("exec_check") else "Base")
            rec["condition"] = cond
            k = (rec["program_id"], rec["model"], cond)
            existing[k] = rec
    elif args.fresh and RAW_LOG.exists():
        RAW_LOG.unlink()

    save_run_metadata(models, len(programs), args.dataset)

    base_sys = (
        "Tutor a beginner programmer. Return JSON only with keys: error_type, hints (exactly 3 short "
        "one-sentence hints in order: locate issue with a question, trace actual values, suggest minimal repair), "
        "alternative (1 sentence prose), test (1 sentence input and expected output). "
        "Do NOT include markdown code blocks, multi-line snippets, or the complete corrected program."
    )

    records: list[dict] = []
    idx = 0
    total = len(programs) * len(models) * len(CONDITIONS)

    with RAW_LOG.open("a", encoding="utf-8") as log_f:
        for model in models:
            for prog in programs:
                actual_err, diagnostic = run_python_snippet(prog["code"])
                for cond_name, has_diag, retrieval, exec_check in CONDITIONS:
                    idx += 1
                    key = (prog["id"], model, cond_name)
                    if key in existing:
                        rec = existing[key]
                        rec["blind_id"] = f"H{idx:04d}"
                        records.append(rec)
                        continue

                    payload = {
                        "expected_behavior": prog["expected_behavior"],
                        "code": prog["code"],
                    }
                    if has_diag:
                        payload["diagnostic"] = diagnostic
                    if retrieval:
                        payload["lesson_note"] = LESSONS[prog["category"]]["excerpt"]

                    sys_prompt = base_sys
                    if exec_check:
                        sys_prompt += (
                            f" Execution verification observed exact failure '{actual_err}'. "
                            "Ensure error_type and all hints strictly agree with this observed failure."
                        )

                    t0 = time.perf_counter()
                    parsed, raw, meta, status = None, "", {"prompt_eval_count": 0, "eval_count": 0, "done_reason": ""}, "ok"
                    try:
                        if model == "gemini-2.5-flash":
                            assert gemini_key is not None
                            parsed, raw, meta = call_gemini(sys_prompt, json.dumps(payload), gemini_key)
                        else:
                            parsed, raw, meta = call_ollama(model, sys_prompt, json.dumps(payload), args.num_predict, args.timeout)
                    except Exception as exc:
                        status = f"error:{type(exc).__name__}"
                        raw = str(exc)[:300]
                    latency_ms = round((time.perf_counter() - t0) * 1000)

                    valid = is_valid_advice(parsed)
                    if valid:
                        assert isinstance(parsed, dict)
                        hints = [h.strip() for h in parsed["hints"]]
                        alt = parsed["alternative"].strip()
                        tst = parsed["test"].strip()
                    else:
                        hints = [raw[:160].replace("\n", " "), "", ""]
                        alt, tst = "", ""

                    eval_info = evaluate_alignment_and_guard(actual_err, diagnostic, parsed)
                    leak_info = detect_solution_leak_proxy(hints, alt, tst)

                    rec = {
                        "blind_id": f"H{idx:04d}",
                        "program_id": prog["id"],
                        "category": prog["category"],
                        "difficulty": prog.get("difficulty", "basic"),
                        "model": model,
                        "condition": cond_name,
                        "has_diagnostic": int(has_diag),
                        "retrieval": int(retrieval),
                        "exec_check": int(exec_check),
                        "actual_err": actual_err,
                        "valid_json": int(valid),
                        "latency_ms": latency_ms,
                        "prompt_eval_count": meta["prompt_eval_count"],
                        "eval_count": meta["eval_count"],
                        "done_reason": meta["done_reason"],
                        "status": status,
                        "code": prog["code"],
                        "diagnostic": diagnostic if has_diag else "(omitted in NoDiag)",
                        "hint_1": hints[0],
                        "hint_2": hints[1],
                        "hint_3": hints[2],
                        "alternative": alt,
                        "test": tst,
                        "raw_response": raw[:1500],
                        **eval_info,
                        **leak_info,
                    }
                    records.append(rec)
                    log_f.write(json.dumps(rec, ensure_ascii=False) + "\n")
                    log_f.flush()
                    print(
                        f"[{idx:03d}/{total:03d}] {prog['id']:12s} | {model:16s} | "
                        f"{cond_name:9s} | {latency_ms:5d}ms | "
                        f"json={int(valid)} raw_ok={eval_info['exec_aligned_raw']} "
                        f"strict={eval_info['strict_err_match']} guard={eval_info['guard_triggered']} leak={leak_info['leak_proxy']}",
                        flush=True,
                    )

    export_csvs(records)
    print(f"DONE: {len(records)} trials saved to {RESULTS}", flush=True)


if __name__ == "__main__":
    main()
