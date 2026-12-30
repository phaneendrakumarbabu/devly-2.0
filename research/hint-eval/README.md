# Privacy-Preserving Programming Hints: Empirical Evaluation Package

**Working title:** *Privacy-Preserving Programming Hints: Evaluating Small Local LLMs with Execution-Based Verification*

> **Keep separate from `research/softwarex/`:** The *SoftwareX* manuscript describes the **Devly software platform**, whereas this folder holds the separate **empirical experiment** comparing local Ollama models vs. Gemini across retrieval and execution-based hint verification.

## Experimental Design (2 × 2 × Models)
- **Dataset:** Start with the **20-program pilot** (`pilot_programs.json`) spread across Devly's 7 error categories (`bounds`, `name`, `type`, `division`, `syntax`, `recursion`, `other`), then expand to ~100 programs before the full run.
- **Models:** `llama3.2:latest`, `qwen2.5-coder:7b`, optional `deepseek-r1:8b` (all via local Ollama `127.0.0.1:11434`), and optional Gemini (`--include-gemini`).
- **Ablations per model:**
  1. `retrieval`: `off` vs. `on` (injects Devly's curated category lesson excerpt).
  2. `exec_check`: `off` vs. `on` (runs the buggy Python snippet with a 2 s timeout, verifies whether the hint references the actual error type/line, and records pass/mismatch/retry).
- **Measures:** Hint correctness (`0–2`), solution leakage (`0/1`), usefulness (`1–5`), execution-check pass rate, and response latency (`ms`).
- **Blinding & Agreement:** Two human raters independently score `results/blind_rater_A.csv` and `results/blind_rater_B.csv` (randomized order, model/ablation stripped). Report **Cohen's κ** using `--score`.

## Quick Start

```powershell
# 1. Verify Ollama is running with llama3.2:latest and qwen2.5-coder:7b
curl http://127.0.0.1:11434/api/tags

# 2. Dry-run pilot (first 2 programs, verifies subprocess + Ollama + CSV outputs)
python research/hint-eval/run_eval.py --limit 2 --models llama3.2:latest

# 3. Full 20-program pilot across both local models (4 conditions each = 160 calls)
python research/hint-eval/run_eval.py --models llama3.2:latest qwen2.5-coder:7b

# 4. Optional: include Gemini if GOOGLE_GENAI_API_KEY is exported in your shell
python research/hint-eval/run_eval.py --models llama3.2:latest qwen2.5-coder:7b --include-gemini

# 5. Compute Cohen's kappa and unblinded summary after both raters fill their CSVs
python research/hint-eval/run_eval.py --score research/hint-eval/results/blind_rater_A.csv research/hint-eval/results/blind_rater_B.csv
```

## Recommended Pre-Run Steps
1. Search **Google Scholar** and **IEEE Xplore** for *"small language model programming hints verification"* and *"LLM programming tutor knowledge tracing platform"* to verify novelty and update related work.
2. Run the 20-program pilot with two raters to calibrate `RUBRIC.md` before scaling to 100 buggy programs.
3. Agree on author roles (data curation, Rater A, Rater B, adjudication) before the full experiment.
4. Keep raw student submissions out of this benchmark—use synthetic or properly licensed public buggy snippets only.
