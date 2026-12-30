# Empirical Research Paper Package — `hint-eval`

**Title:** *Privacy-Preserving Programming Hints: Evaluating Small Local LLMs with Execution-Based Verification*

## How This Differs From `research/softwarex/`
- **`research/softwarex/`** is a **software description paper** for Elsevier *SoftwareX* covering the Devly full-stack architecture, dual backends, and reproducible forecast audit.
- **`research/hint-eval/paper/`** is a **standalone empirical research paper** testing real local LLMs (`llama3.2:latest`, `qwen2.5-coder:7b`, plus `deepseek-r1:8b` hardware feasibility probe) across 42 verified buggy Python programs × 5 experimental conditions (**420 trials**) with Wilson 95% CIs, exact paired McNemar tests, guard recovery rates, leakage-location analysis, and qualitative failure taxonomy.

## Target Venues (Scopus / Peer-Reviewed)
1. **ACM Koli Calling** / **ITiCSE** / **SIGCSE** (short or full empirical paper on LLM programming hints & guardrails)
2. **IEEE FIE / EDUCON / T4E** (computing education & local AI deployment)
3. **Computers & Education: Artificial Intelligence** (Elsevier — recommend adding two-rater human Cohen's κ scoring on `results/blind_rater_A.csv` & `blind_rater_B.csv` first)

## Reproducibility Commands
```powershell
# 1. Run full 420-trial experiment (resumable via results/raw_results.jsonl)
python research/hint-eval/run_benchmark.py --models llama3.2:latest qwen2.5-coder:7b --timeout 90

# 2. Generate statistical summary JSON, LaTeX table, and vector PDF/PNG figures
python research/hint-eval/analyze_results.py

# 3. Print extended error-taxonomy, prompt-echo, and leak-location audit
python research/hint-eval/paper/extended_audit.py
```

## Camera-Ready Human-Rater Upgrade (Optional, Recommended for Tier-1 Journals)
Have two independent raters score `results/blind_rater_A.csv` and `results/blind_rater_B.csv` using `../RUBRIC.md`, then run `run_eval.py --score` to append **Cohen's κ** and human-rated correctness/usefulness alongside the automated execution metrics.
