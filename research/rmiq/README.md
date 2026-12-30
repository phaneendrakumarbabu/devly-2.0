# Devly — RMIQ LaTeX Manuscript Package

This folder formats the complete **Devly** system, algorithmic audit, and reproducible evaluation paper strictly following the official **Revista Mexicana de Ingeniería Química (`rmiq-autores.cls`)** LaTeX template you provided.

> **Important Venue Note:** *Revista Mexicana de Ingeniería Química (RMIQ)* is a **chemical engineering** journal. Keep this template if you specifically need the `rmiq-autores` layout or are adapting it for institutional formatting, but **do not submit a computing-education platform paper to RMIQ** unless it fits an explicit chemical-engineering education special issue. For actual submission, realistic targets are:
> - **Journal of Open Source Education (JOSE)** — free, open-access, built for educational software artifacts (no IRB student trial required).
> - **SoftwareX (Elsevier)** — Scopus/SCIE-indexed software artifact journal (APC applies).
> - **Journal of Computing Sciences in Colleges (JCSC)** or a **CS education conference short paper** (e.g., SIGCSE / ITiCSE / IEEE EDUCON short paper).

## Files
- `main.tex` — Complete manuscript using `\documentclass{rmiq-autores}` (no extra `\usepackage` calls, no modified class rules, English + Spanish title/abstract/keywords, `threeparttable` + `booktabs` + `\notatabla`, `\seccionfinal{...}`, `\nomenclature`, `\printbibliography`, and `\appendix`).
- `references.bib` — 11 verified BibTeX references cited via `\citet` and `\citep`.
- `images/` — 4 publication-grade vector PDF figures generated directly from repo CSVs:
  - `fig1-architecture.pdf`
  - `fig2-simulation-benchmark.pdf`
  - `fig3-sensitivity-ties.pdf`
  - `fig4-transfer-alerts.pdf`
- `policy_audit.csv` — Output of the 200-learner tie-breaking counterfactual audit.
- `audit_and_figures.py` — Script to regenerate `policy_audit.csv` and all 4 PDF figures.

## How to Compile (Overleaf or Local TeX)
1. Download the official `rmiq-autores.cls` class file from https://rmiq.org/iqfvp/index.html and place it in the same directory as `main.tex` (along with `references.bib` and `images/`).
2. Compile with:
   ```bash
   latexmk -pdf main.tex
   ```
   *(Or on Overleaf, set compiler to **pdfLaTeX** and bibliography tool to **biber**.)*

## How Every Reviewer Critique Was Addressed
1. **"No students used it. Nothing shows that Devly improves learning."** — Claims are strictly framed as a system architecture, algorithmic audit, and reproducible benchmark paper; zero unmeasured learning gains are claimed, and a concrete ethics-approved prospective pilot protocol is specified.
2. **"The audit mostly confirms your own rules (tie imbalance follows curriculum order)."** — Replaced rule-confirmation with a **30-seed sensitivity analysis** (`online logistic` wins in only `3/30` seeds, mean `ΔBrier = +0.00186`), a **1,000-learner model benchmark** comparing 11 algorithms + calibration (`ECE`), and a **5-policy tie-breaking counterfactual** showing that flipping `93/0` to `0/74` changes total practice length by only `0.06` items (`26.60` vs. `26.65`).
3. **"The Java study doesn't test Devly and overlaps your JEDM manuscript."** — Explicitly separated and labeled as a portable-model **negative-transfer stress test**, disclosing the overlap with the separate JEDM draft and never using it as validation of Devly's Python UI.
4. **"The system is small (4 topics, 28 items)."** — Clearly distinguished the **full Devly platform** (22 pages, 6 API routes, 7 Genkit/Gemini Zod-validated flows, 20 compiler languages, 7 mentor error classes, 10 Firestore collections + 5 indexes, 7 PostgreSQL tables) from the scoped 4-topic, 28-item adaptive Python pilot bank, and noted item-bank expansion + IRT calibration as required future work.

## Regenerate Audit & Figures
```powershell
python research/rmiq/audit_and_figures.py
```

## Before Submitting Anywhere
- Replace placeholder author names, affiliations, email, CRediT roles, funding, and AI-use disclosures in `main.tex`.
- Ensure no double-submission occurs with `research/jedm/JEDM-Manuscript.pdf` (remove or strictly cite the Java overlap section if submitting both concurrently).
