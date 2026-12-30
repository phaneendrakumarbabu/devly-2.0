# Privacy-Preserving Programming Hints: Evaluating Small Local LLMs with Execution-Based Verification

*Draft manuscript preview — all numbers generated from the real 420-trial benchmark in `research/hint-eval/results/raw_results.jsonl` (zero fabricated data). LaTeX source: [main.tex](./main.tex) | Verified bibliography: [references.bib](./references.bib).*

## Abstract
We empirically evaluate two quantized local LLMs executed via Ollama—**`llama3.2:latest`** (3.2B, Q4_K_M) and **`qwen2.5-coder:7b`** (7.6B, Q4_K_M)—plus a hardware-feasibility probe of **`deepseek-r1:8b`** (8.2B, Q4_K_M) across **42 verified buggy Python programs** (7 error categories × 6 bugs, balanced `basic`/`subtle`) and **5 experimental conditions** (**420 total trials**). All 420 responses achieved 100.0% JSON schema validity. Three core findings stand out:

1. **Traceback grounding is critical:** Omitting Python tracebacks (`NoDiag`) halved strict exception matching on Llama-3.2 (`30.9%` vs. `61.9%`, exact McNemar `p = 0.00098`) and sharply lowered it on Qwen2.5-Coder (`61.9%` vs. `88.1%`, `p = 0.0034`). Both models systematically confused `NameError` with `SyntaxError`.
2. **Lesson retrieval alone hurts exact naming:** Adding prose lesson notes without execution verification (`+Ret`) *reduced* strict error matching on Llama-3.2 (`61.9%` → `42.9%`, `p = 0.0215`) and dipped on Qwen2.5-Coder (`88.1%` → `83.3%`, `p = 0.625`). Adding execution-verified prompting (`+Ret+Exec`) pushed Llama-3.2 contradictions from `21.4%` → `2.4%` (`p = 0.0078`) and raised Qwen2.5-Coder to `100.0%` raw and strict match.
3. **Devly's deterministic guard works:** Post-generation checking recovered **25/25** contradictions on Llama-3.2 (`82.9%` → `94.8%`, `p = 6.0e-8`) and **5/5** on Qwen2.5-Coder (`97.1%` → `99.5%`, `p = 0.0625`), with zero regressions.

## Main Results (`n = 42` programs per row)

| Model | Condition | JSON | Raw Align | Strict Err | Contra. | Guarded | Newline Reject | Code Leak | Med. Latency (s) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Llama-3.2 (3.2B)** | `NoDiag` | 100.0% | 66.7% | 30.9% | 19.1% | 85.7% | 11.9% | 2.4% | 2.34 |
| | `Base` | 100.0% | 83.3% | 61.9% | 21.4% | 100.0% | 7.1% | 2.4% | 2.35 |
| | `+Ret` | 100.0% | 76.2% | 42.9% | 16.7% | 92.9% | 9.5% | 2.4% | 2.37 |
| | `+Exec` | 100.0% | 92.9% | 78.6% | 9.5% | 97.6% | 9.5% | 7.1% | 2.59 |
| | `+Ret+Exec` | 100.0% | 95.2% | 83.3% | 2.4% | 97.6% | 4.8% | 9.5% | 2.53 |
| **Qwen2.5-Coder (7.6B)** | `NoDiag` | 100.0% | 85.7% | 61.9% | 11.9% | 97.6% | 71.4% | 7.1% | 10.60 |
| | `Base` | 100.0% | 100.0% | 88.1% | 0.0% | 100.0% | 78.6% | 9.5% | 10.98 |
| | `+Ret` | 100.0% | 100.0% | 83.3% | 0.0% | 100.0% | 88.1% | 9.5% | 11.96 |
| | `+Exec` | 100.0% | 100.0% | 97.6% | 0.0% | 100.0% | 76.2% | 7.1% | 10.73 |
| | `+Ret+Exec` | 100.0% | 100.0% | 100.0% | 0.0% | 100.0% | 90.5% | 9.5% | 11.92 |

## Figures

![Raw vs Guarded Alignment](../figures/fig1_alignment_ablation.png)

![Error Category Heatmap](../figures/fig2_category_heatmap.png)

![Latency and Reliability](../figures/fig3_latency_reliability.png)

## Key Deployment Findings
- **Hardware feasibility:** `llama3.2:latest` median `2.42 s` (IQR `0.47 s`, p95 `3.01 s`); `qwen2.5-coder:7b` median `11.18 s` (IQR `2.88 s`, p95 `14.76 s`); `deepseek-r1:8b` **timed out (`>120 s`)** on JSON-schema constrained decoding.
- **Prompt-label echoing:** `llama3.2:latest` echoed system labels (`"Locate issue with a question: ..."`) in **`86/210 (40.9%)`** trials vs. **`9/210 (4.3%)`** on Qwen2.5-Coder.
- **Devly validator bug discovered:** `qwen2.5-coder:7b` emitted **`170/210 (81.0%)`** responses with newlines in `test` (`print(...) \n# Expected output: ...`), triggering false rejections under Devly's `/[\r\n]/.test(x)` check.
- **Secondary-field code leakage:** Both models kept `hints` clean (**0** code leaks), while leaking complete fixed functions inside **`test`** (`18/210 = 8.6%` on Qwen; `alt=5, test=6` on Llama-3.2).

## Honest Limitations & Next Steps Before Camera-Ready
1. **Human-rater validation:** Have 2 raters independently score `../results/blind_rater_A.csv` and `../results/blind_rater_B.csv` using `../RUBRIC.md` and report **Cohen's κ** via `run_eval.py --score`.
2. **Cloud baseline:** Export a valid AI Studio `AIza...` key to include `gemini-2.5-flash` (the workspace `AQ.` key returned `HTTP 404`).
3. **Author metadata:** Fill in author names, affiliations, and email in `main.tex`.
4. **Separate from `research/softwarex/`:** Keep this empirical paper separate from the Elsevier *SoftwareX* software description paper.
