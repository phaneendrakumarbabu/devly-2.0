# Devly — Elsevier SoftwareX Submission Package (Scopus & SCIE)

Target journal: **SoftwareX** (Elsevier, ISSN `2352-7110`, **Scopus** & **SCIE** indexed, full open access; verify current APC before submitting).

> **Lower-cost alternative:** If the *SoftwareX* APC is too high, **Software Impacts** (Elsevier, ISSN `2665-9638`, Scopus + ESCI, lower APC ~$600–$960) accepts a shorter 3–4 page version of this exact software paper using the same metadata table, figures, and GitHub link.

## Contents
- `main.tex` — Complete *SoftwareX* manuscript using `\documentclass[preprint,12pt]{elsarticle}` (zero Java/UFCG/JEDM overlap).
- `references.bib` — 10 verified BibTeX references (`elsarticle-num` style).
- `highlights.txt` — 5 Elsevier Highlights bullets (all strictly ≤ 85 characters).
- `cover-letter.md` — Draft editor cover letter.
- `images/` — 3 vector PDF figures (`fig1-architecture.pdf`, `fig2-simulation-benchmark.pdf`, `fig3-sensitivity-ties.pdf`).

## How to Compile on Overleaf
1. Upload `main.tex`, `references.bib`, and the `images/` folder into a new Overleaf project.
2. Set compiler to **pdfLaTeX** (standard `elsarticle` is preinstalled on Overleaf!).
3. Recompile to generate the submission PDF.

## Before Pushing Clean Public Code to GitHub
Run these commands in **your own PowerShell** in `D:\devly` (after reviewing `git status` to verify `.env.local`, `.env.learn-demo`, `*.db`, `Devly-*.zip`, and `research/jedm/` are ignored):

```powershell
git status
git add LICENSE .gitignore test-auth.js research/softwarex research/rmiq firebase.json .firebaserc firestore.rules firestore.indexes.json src/ai/genkit.ts src/app/explore/page.tsx src/app/login/page.tsx
git commit -m "Prepare open-source MIT release and standalone SoftwareX manuscript"
git push origin main
```

**Important security note before making the repo public:**
- An older Firebase project API key (`tech-innov-48b2c`) was previously committed in `test-auth.js` (commit `50491ba`). Although we redacted `test-auth.js` in the working tree, rotate or restrict that key in Google Cloud / Firebase Console (or rewrite git history before making the repository public) if `tech-innov-48b2c` is still active.
- Add a real GitHub release tag (e.g., `v0.1.0`) and optionally archive it on **Zenodo** for a permanent DOI (fill into row **C3** of Table 1).
- Replace all `[placeholder]` author names, affiliations, email, CRediT roles, acknowledgements, and AI-use disclosure before uploading.
