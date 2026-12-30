# Devly — 12-Slide Zeroth Review PPT (Proposal Stage)

> **Purpose:** Authentic **Zeroth Review (Proposal / Synopsis)** 12-slide presentation blueprint — focused on **Problem, Literature Survey, Research Gap, How Devly Differs, Objectives, Proposed Architecture, Methodology, Evaluation Plan, Requirements, Timeline, Expected Outcomes, and References** (no premature "final defense" results dump!).
>
> **Suggested visual asset for Slide 7:** [devly-architecture.png](./devly-architecture.png) / [devly-architecture.pdf](./devly-architecture.pdf)

---

## Slide 1 — Title Slide

**Visual Layout:** Clean dark-zinc & teal accent cover (`#09090b` background, `#14b8a6` highlight bar, KARE logo top corner).

**On-Slide Text:**
- **Title:** **Devly: A Local-First, Dual-Backend Computing Education Platform with Execution-Checked Small-LLM Hint Verification**
- **Tagline:** *Zeroth Review — Project Proposal & Literature Survey*
- **Team Members:**
  - **Goru Naga Phaneendra Kumar Babu** (`99230041067@klu.ac.in`) — 4th Year, CSE
  - **Sura Sasidhar Reddy** (`99230041060@klu.ac.in`) — 4th Year, CSE
- **Guide:** **B. Lavanya**, Assistant Professor, Dept. of Computer Science and Engineering
- **Institution:** Kalasalingam Academy of Research and Education (KARE), Virudhunagar, Tamil Nadu, India
- **Date:** December 2026

**Speaker Notes (~20 s):**
> "Good morning panel members. Today we present the **Zeroth Review** for our capstone project, **Devly** — a proposed local-first, dual-backend computing education platform designed to unify adaptive coding practice, collaborative editing, privacy-preserving classroom analytics, and verified debugging hints powered by small local LLMs."

---

## Slide 2 — Introduction & Problem Statement

**Visual Layout:** Left = 4 short pain-point cards with icons; Right = 1 highlighted "Problem Statement" box.

**On-Slide Text:**
- **Background:** Learning programming today relies on fragmented tools — static roadmaps, standalone compilers, interview prep portals, and general-purpose AI chatbots.
- **Core Problems Identified:**
  1. **Fragmented Workflow:** Progress, code runs, and mistakes live in disconnected websites with no shared learner state.
  2. **Cloud Privacy & Cost:** Most AI tutors send student code and tracebacks to third-party APIs — raising privacy, cost, and offline-access concerns.
  3. **Unreliable Small-Model Hints:** Compact local LLMs can misdiagnose errors, leak complete answers inside secondary fields, or ignore formatting constraints.
  4. **Opaque & Invasive Analytics:** Many dashboards rely on black-box deep models or expose students' raw source code to faculty.
- **Problem Statement:**
  > *How can we design an open-source, unified programming education platform that keeps AI inference and optional Python execution local-first, verifies debugging hints deterministically against real runtime errors, and gives instructors useful analytics without exposing students' raw code?*

**Speaker Notes (~40 s):**
> "Our motivation comes from four real gaps students and colleges face: tool fragmentation, cloud privacy exposure, unreliable hints from small AI models, and faculty dashboards that collect raw student code. In this project, we propose solving these together inside one clean, open-source platform."

---

## Slide 3 — Literature Survey (Part 1): Adaptive Learning & Analytics

**Visual Layout:** Clean summary table from **Table 1** of the Literature Survey PDF + small bottom takeaway strip.

**On-Slide Text:**

| # | Published Paper (Journal / Conf., Year) | Major Contribution | Limitation / Open Gap |
| :-: | :--- | :--- | :--- |
| 1 | *EduAdapt: AI based Personalized Learning and Tutoring System* (IEEE ICCNCT, 2026) | AI tutor, mastery modeling, adaptive quizzes, dashboard | No local-first privacy boundary or deterministic error-check guard reported |
| 2 | *Student performance prediction & action framework* (Educ. Inf. Technol., Springer, 2024) | ML-based at-risk prediction & timely educator intervention | Risk prediction only; no integrated coding IDE or debugging hints |
| 3 | *Unified interpretable intelligent learning diagnosis framework* (IJIS, Wiley, 2023) | Interpretable knowledge diagnosis & forecasting | Assessment model only; not paired with live coding workflow |
| 4 | *Data-driven personalized pedagogical interventions* (IJAIED, 2022) | ML/NLP personalized feedback generation | Pre-LLM NLP pipeline; no small-LLM verification or leakage checks |
| 5 | *Performance prediction via multimodal ensembles* (JCHE, Springer, 2021) | Feature selection & ensemble learning | Offline batch prediction; heavy pipeline for real-time tutoring |
| 6 | *Adaptive curriculum & contextual bandits* (AIED, 2022) | RL-based activity selection | Curriculum sequencing only; lacks IDE & debugging mentor |
| 7 | *New web-based personalized learning system* (IJVPLE, 2022) | Analytics-based assessment & recommendations | General learning platform; no code execution or error diagnosis |
| 8 | *Systematic review of learning analytics* (Education Sciences, 2024) | Survey of LA techniques for personalization | Confirms need for transparent, auditable, actionable analytics |

**Key Takeaway:** *Existing adaptive learning papers solve modeling, sequencing, or risk prediction **separately** — rarely inside a unified, privacy-preserving live coding platform.*

**Speaker Notes (~45 s):**
> "We surveyed eight foundational adaptive-learning papers from 2021 to 2026. They prove that mastery modeling, adaptive sequencing, and analytics are effective individually — yet most focus on one piece in isolation rather than integrating coding execution, local AI tutoring, and auditable verification."

---

## Slide 4 — Literature Survey (Part 2): LLM Programming Tutors & Platforms

**Visual Layout:** Clean summary table from **Table 2** of the Literature Survey PDF + small bottom note citing 3 recent open preprints (*Open TutorAI*, *YatCC-AI*, *SHARP*).

**On-Slide Text:**

| # | Published Paper (Venue, Year) | Methodology | Main Contribution | Gap vs. Our Proposal |
| :-: | :--- | :--- | :--- | :--- |
| 1 | *Adaptive LLM scaffolding + LA + KT* (Discover Education, Springer, 2026) | LLM + KT + predictive analytics | Personalized programming support & recommendations | Cloud LLM focus; no local-model verification benchmark |
| 2 | *KG-integrated GenAI feedback* (Comput. Educ.: AI, Elsevier, 2026) | LLM + RAG + knowledge graph | Hybrid GenAI-adaptive exercises & feedback | Assumes RAG always helps; doesn't ablate small local models |
| 3 | *EduAdapt* (IEEE ICCNCT, 2026) | ML + LLM + mastery modeling | Tutoring, adaptive quizzes & dashboard | No no-raw-code staff isolation or traceback cross-check |
| 4 | *ITS-CAL* (Applied Sciences, 2025) | LLM intelligent tutoring | Hierarchical coding feedback by level | Cloud-based; no validator/field-level leakage audit |
| 5 | *CodeAid* (ACM CHI, 2024) | LLM assistant + UI guardrails | Guidance without revealing full solutions | Cloud API; prompt/UI guardrails only |
| 6 | *Online IDE behavior analytics* (CAEE, Wiley, 2023) | Integrated IDE + behavioral logs | Real-time behavior monitoring & feedback | Stores direct IDE behavior logs rather than category-only metadata |
| 7 | *CodeHelp* (ACM Koli Calling, 2023) | LLM + controlled prompting | Diagnostic help without direct answers | Cloud API; trusts model's diagnosis without checking `stderr` |
| 8 | *Code-DKT* (EDM, 2022) | Code2Vec + Deep KT + attention | Predicts performance from past code | Needs deep training & raw code; less transparent than logistic models |

**Also Reviewed (Beyond Survey PDF — Ensuring Up-to-Date Scope):**
- **Open TutorAI** (arXiv:2602.07176, 2026) — already supports Ollama + commercial APIs
- **Local LLM/RAG Python/MQTT System** (Okayama Univ., 2025) — uses local LLM + RAG
- **YatCC-AI** (arXiv:2612.34010, 2026) & **SHARP** (CEUR-WS Vol. 4248, 2026) — LLM scaffolding & KT-adapted hints

**Speaker Notes (~50 s):**
> "In Table 2 we review the closest LLM programming education systems — including *CodeAid*, *CodeHelp*, *ITS-CAL*, *Discover Education* 2026, and *C&E: AI* 2026. We also checked three recent open systems — *Open TutorAI*, *YatCC-AI*, and *SHARP* — so we know hybrid Ollama/cloud AI already exists and can define a realistic, honest research gap."

---

## Slide 5 — Research Gap & How Devly Differs From Existing Work

**Visual Layout:** Bold 6-row comparison matrix highlighting the **Devly** column in soft teal + a small bottom "Honest Scope" strip.

**On-Slide Text:**

| Aspect | Existing Papers / Projects | **Proposed Devly Approach** |
| :--- | :--- | :--- |
| **Execution & AI Privacy** | Primarily cloud LLMs (*CodeAid*, *CodeHelp*, *ITS-CAL*, *C&E: AI* 2026) | **Local-first AI** (Ollama default) **+ optional in-browser Pyodide WASM** Python execution |
| **Hint Verification** | Prompt/UI guardrails only (*CodeAid*, *CodeHelp*); no post-check | **Deterministic traceback verifier** cross-checks model diagnosis against real `stderr` |
| **Retrieval Ablation** | Assumes RAG / lesson excerpts always help | **Systematically tests lexical (IDF) RAG** alone vs. paired with execution-verified prompting |
| **Leakage & Format Audit** | Usually inspects only main hint text | **Audits every JSON field** (`hints`, `alternative`, `test`) separating format errors from true code leaks |
| **Mastery & Fairness** | Deep/black-box KT (*Code-DKT*) or fixed-order rules | **Auditable online logistic model + shrinkage prior**, seeded tie-breaking, and counterfactual `supportCheck()` |
| **Faculty Privacy** | Raw submissions / behavioral logs (*CAEE* 2023) | **PostgreSQL metadata-only classroom view** (error categories & mastery — zero raw student code) |

**What We Will & Will Not Claim:**
- **✅ Target Contribution:** Open-source dual-backend software integration **+** controlled empirical evaluation of small local LLMs with execution-based verification.
- **❌ Avoided Overclaims:** We do *not* claim *"first hybrid AI tutor"*, *"novel ML algorithm"*, or *"proven learning gains"* without a real student trial.

**Speaker Notes (~45 s):**
> "To summarize what makes Devly different from every paper we reviewed: it is not simply 'adding AI to an IDE.' Our novelty lies in **combining local-first privacy, deterministic traceback verification, secondary-field leakage auditing, auditable mastery forecasting, and metadata-only faculty analytics** — and testing each piece rigorously."

---

## Slide 6 — Aim, Objectives & Project Scope

**Visual Layout:** Top centered "Aim" banner + 2-column split (`Objectives` on left, `In-Scope vs. Out-of-Scope` on right).

**On-Slide Text:**
- **Project Aim:** *To design, implement, and empirically evaluate an open-source, local-first computing education platform that integrates adaptive coding practice, collaborative execution, privacy-preserving faculty analytics, and execution-verified AI debugging hints.*
- **Specific Objectives:**
  1. **Design a dual-backend architecture** separating real-time collaboration (Firebase) from transactional, metadata-only learning records (PostgreSQL).
  2. **Build core learning modules:** Adaptive Python track (8 topics / 84 items), 20-language IDE with local Pyodide option, debugging mentor, AI tutor, classroom dashboard, and placement prep.
  3. **Implement auditable personalization:** Cohort-calibrated online logistic forecaster, fair seeded tie-breaking, and counterfactual support-mode stability checking.
  4. **Ensure AI safety & observability:** Lexical IDF RAG, deterministic traceback verification guard, security headers, and admin-only runtime telemetry (Ollama / PostgreSQL / JDoodle quota).
  5. **Conduct a reproducible empirical benchmark** comparing small local LLMs across retrieval, execution-verification, latency, formatting, and leakage metrics.
- **Scope:**
  - **In Scope:** Intro Python adaptive practice, 7 error categories, local Ollama models + optional Gemini fallback, automated software & LLM benchmarking.
  - **Out of Scope (for initial build):** Proctored exams, grading authority, replacing human instructors, or claiming causal learning gains before IRB/ethics-approved student trials.

**Speaker Notes (~35 s):**
> "These five objectives keep our scope realistic, measurable, and clearly bounded for our capstone timeline."

---

## Slide 7 — Proposed System Architecture

**Visual Layout:** Full-width embed of **[devly-architecture.png](./devly-architecture.png)** + concise 4-tier legend strip below.

**On-Slide Text:**
- **Visual:** `docs/devly-architecture.png`
- **4-Tier Design:**
  1. **Client Tier (Next.js 15 / React 18 / TypeScript):** Adaptive practice, Monaco IDE + Collab Rooms, Mentor/Tutor, Classroom/Placement, 7 AI tools, and **on-device Pyodide WASM**.
  2. **Server / API Layer (Node.js Route Handlers):** Token-verified APIs, lexical **IDF RAG** (11 curated lesson docs), **`verifyHintAgainstDiagnostic()` guard**, rate-limited compiler proxy, and `DEVLY_AI_MODE=local` router.
  3. **AI & Execution Engines:** Default **local Ollama** (`127.0.0.1:11434`), optional **Google Gemini** (Genkit), and remote **JDoodle** sandbox (20 languages).
  4. **Dual-Backend Persistence:** **PostgreSQL 17** (7 tables — metadata-only staff store) + **Firebase Auth & Cloud Firestore** (10 collections — real-time collaboration & profiles) + local browser/config state.
- **Explicit Privacy Boundary:** AI stays local by default and Pyodide Python runs in browser; external services are used only for non-Pyodide execution, shared Firestore rooms, or opt-in cloud AI.

**Speaker Notes (~45 s):**
> "Our proposed architecture uses a strict dual-backend split: Firebase handles real-time collaborative coding and authentication, while PostgreSQL handles transactional learning logs and classroom analytics without storing raw student code. Notice we also state the exact privacy boundary honestly."

---

## Slide 8 — Proposed Modules & Key Technical Features

**Visual Layout:** Clean 2 × 3 feature-card grid (concise, scannable, proposal-stage wording).

**On-Slide Text:**
1. **Adaptive Practice Engine (`/learn`)**
   - Core Track (4 topics / 28 DB-backed items) + Extended Track (4 topics / 56 items: *Strings, Functions, Dictionaries, Error Handling*).
   - Prerequisite gating + seeded fair tie-breaking (`nextItemFair()`).
2. **Auditable Mastery Forecasting**
   - Online logistic regression initialized with a cohort-calibrated shrinkage prior.
   - **`supportCheck()`** audits whether flipping one unrelated diagnostic answer would alter suggested help.
3. **Hybrid Debugging Mentor (`/mentor`) & Tutor (`/tutor`)**
   - 3-step progressive Socratic hints using **lightweight lexical (IDF) RAG** + teacher-authored worked traces.
   - **Deterministic guard** replaces contradictory error diagnoses with safe curated hints.
4. **Collaborative IDE (`/compiler`)**
   - Monaco Editor (20+ languages), **Pyodide WASM** offline Python toggle, one-click **"Ask Mentor"** handoff, shared rooms.
   - Per-IP rate limit + UTC daily quota tracking (protects JDoodle free tier).
5. **Privacy-Preserving Classroom & Placement**
   - Faculty views show aggregate progress and error categories — **no raw student code**.
   - Job-skill gap analyzer + rubric-based mock interview coach.
6. **Admin Controls & Platform Security**
   - Admin-gated model switcher, live Ollama & PostgreSQL health checks, JDoodle quota badge.
   - Content Security Policy, security headers, owner-scoped Firestore rules.

**Speaker Notes (~40 s):**
> "Each of these six modules maps directly back to the gaps identified in Slides 3 and 4 — giving learners a unified workspace while giving instructors transparent, privacy-safe oversight."

---

## Slide 9 — Proposed Methodology & Evaluation Plan

**Visual Layout:** Left-to-right **4-step workflow diagram** (`Design & Build` → `Dataset Curation` → `Controlled Ablation` → `Statistical Audit & Reporting`) + box listing `RQ1–RQ4`.

**On-Slide Text:**
- **Planned Research Questions:**
  - **RQ1 (Traceback Grounding):** How does omitting vs. supplying real Python `stderr` affect diagnosis accuracy?
  - **RQ2 (Retrieval vs. Verification):** Does adding curated lesson excerpts (`+Ret`), execution-verified prompting (`+Exec`), or both (`+Ret+Exec`) improve exact exception naming?
  - **RQ3 (Guard Recovery):** How many contradictions does the deterministic post-generation guard safely catch and replace?
  - **RQ4 (Deployment Feasibility):** What latency, formatting, prompt-echoing, and leakage issues occur on consumer laptop hardware?
- **Planned Evaluation Protocol:**
  - **Dataset:** Synthetic buggy Python benchmark across **7 error categories** (`bounds`, `name`, `type`, `division`, `syntax`, `recursion`, `other`), balanced between *basic* and *subtle* bugs (verified in isolated subprocesses).
  - **Models to Test:** Local quantized Ollama models — **`llama3.2:latest` (3.2B)**, **`qwen2.5-coder:7b` (7.6B)**, **`deepseek-r1:8b` (8.2B)** — plus an optional cloud baseline (`gemini-2.5-flash`) if API quota/key is available.
  - **Conditions (5 per bug):** `NoDiag` (code only), `Base` (+ `stderr`), `+Ret` (+ lesson), `+Exec` (+ verified error constraint), `+Ret+Exec` (combined).
  - **Planned Metrics & Statistical Tests:** JSON validity, raw & strict error alignment, contradiction rate, guard recovery, newline rejection, field-level code leakage, prompt-label echoing, and latency — analyzed with **Wilson 95% CIs**, **exact paired McNemar tests**, and **future two-rater Cohen's κ** using blinded CSV sheets.

**Speaker Notes (~45 s):**
> "Rather than evaluating our project only through a UI demo, we propose a controlled experimental benchmark answering four narrow research questions. We will test multiple local open-weight models across five prompt/verification conditions, check every JSON field separately, and apply proper statistical tests — Wilson confidence intervals and exact McNemar tests — plus prepare blinded sheets for two-rater human scoring."

---

## Slide 10 — System Requirements & Technology Stack

**Visual Layout:** Clean 2-column table: **Left = Software Stack**, **Right = Hardware & External Services**.

**On-Slide Text:**

| Software Layer | Selected Technology |
| :--- | :--- |
| **Frontend & UI** | Next.js `15` (App Router), React `18`, TypeScript `5`, Tailwind CSS, Radix UI, Monaco Editor, Recharts |
| **Real-Time Backend** | Firebase Authentication & Cloud Firestore (security rules + composite indexes) |
| **Transactional Backend** | PostgreSQL `17` (Docker local / managed cloud), `pg`, advisory locks |
| **AI & RAG Layer** | Local **Ollama** (`llama3.2`, `qwen2.5-coder`, `deepseek-r1`), optional **Google Gemini** via Genkit, lexical IDF RAG |
| **Code Execution** | **Pyodide WASM** (browser-local Python) + **JDoodle API** (20 languages) |
| **Validation & Testing** | Zod, `tsx --test` (unit + Postgres integration), GitHub Actions CI |
| **Research & Plots** | Python `3.10+`, `matplotlib`, `numpy`, `scipy`, LaTeX / Word |

**Minimum Hardware & Environment:**
- **Development Laptop:** Multi-core CPU, 16 GB RAM recommended (8 GB minimum for 3B model), optional 4–8 GB GPU VRAM for faster 7B–8B inference, 15 GB free disk (models + Docker).
- **External Free-Tier Services:** Firebase Spark plan, JDoodle free tier (200 runs/day), optional Google AI Studio key.
- **License & Reproducibility:** MIT License, `.env.example` template (zero secrets committed), pinned versions.

**Speaker Notes (~30 s):**
> "Every tool in our stack is open-source or available on student/free tiers, so any college or student can deploy and reproduce Devly on a standard laptop."

---

## Slide 11 — Project Timeline & Work Plan

**Visual Layout:** Clean horizontal **Gantt / 4-Milestone Roadmap Table** showing clear division across team members.

**On-Slide Text:**

| Phase / Review | Duration | Planned Deliverables & Tasks | Status |
| :--- | :--- | :--- | :---: |
| **Phase 1 — Zeroth Review (Current)** | Weeks 1–2 | Problem definition, literature survey (16+ papers), gap analysis, architecture design, requirements, & early prototype setup | **Presenting Today** |
| **Phase 2 — First Review** | Weeks 3–5 | Finalize core modules (dual-backend, Pyodide, 84-item bank, guard, admin telemetry), unit + DB test suite, CI workflow, & initial automated benchmark run | Planned |
| **Phase 3 — Second Review** | Weeks 6–8 | Fix validator/leakage findings, expand bug dataset (42 → 100 items), add valid cloud Gemini baseline, **two-rater blind scoring (Cohen's κ)**, & security cleanup | Planned |
| **Phase 4 — Final Review & Defense** | Weeks 9–12 | Optional IRB/ethics-approved student pilot (30–60 learners, 4 weeks), finalize IEEE / *SoftwareX* manuscripts, tag `v1.0.0` + Zenodo DOI, final demo | Planned |

**Team Role Split (Proposed):**
- **Goru Naga Phaneendra Kumar Babu:** Architecture, dual-backend (Firebase + PostgreSQL), AI routing & deterministic guard, benchmark runner.
- **Sura Sasidhar Reddy:** Frontend/UX, adaptive practice & IDE modules, dataset curation, statistical analysis & documentation.
- **B. Lavanya (Guide):** Problem framing, literature validation, rubric review, ethics/pilot guidance, publication supervision.

**Speaker Notes (~35 s):**
> "Here is our 12-week plan moving from today's zeroth review through implementation, controlled evaluation, blind human validation, and final publication submission — with clear ownership across the team."

---

## Slide 12 — Expected Outcomes, Publication Plan & Key References

**Visual Layout:** Top = 3 crisp "Expected Outcomes" cards; Middle = Dual-Paper Target strip; Bottom = compact numbered IEEE references (`[1]–[8]`) + **"Thank You — Open for Suggestions & Q&A"**.

**On-Slide Text:**
- **Expected Outcomes:**
  1. **Working Open-Source Platform:** MIT-licensed Devly web app uniting adaptive practice, collaborative IDE, offline Python, debugging mentor, and metadata-only faculty classroom.
  2. **Reproducible Benchmark Dataset & Scripts:** Verified buggy Python suite, automated evaluation harness, blinded rater rubrics, and statistical analysis code.
  3. **Actionable Engineering Guidelines:** Empirical evidence on when small local LLMs fail, how retrieval interacts with execution checks, and how to prevent secondary-field leakage.
- **Target Publication Plan (Two Separate, Non-Overlapping Manuscripts):**
  - *Software Paper:* **Elsevier *SoftwareX*** (Scopus / SCIE) — architecture, dual-backend design, and reproducibility.
  - *Empirical Paper:* **IEEE EDUCON / FIE / T4E** or **ACM Koli Calling** — *Privacy-Preserving Programming Hints: Evaluating Small Local LLMs with Execution-Based Verification*.
- **Selected References (IEEE Style):**
  - [1] M. Kazemitabaar *et al.*, “CodeAid,” *Proc. ACM CHI*, 2024.
  - [2] M. H. Liffiton *et al.*, “CodeHelp,” *Proc. ACM Koli Calling*, 2023.
  - [3] C.-H. Lai and C.-Y. Lin, “ITS-CAL,” *Applied Sciences*, vol. 15, no. 4, 2025.
  - [4] P. Bartoš, “Adaptive LLM scaffolding…,” *Discover Education*, vol. 5, 2026.
  - [5] L. Na Nongkhai and J. Wang, “KG-integrated GenAI feedback,” *Comput. Educ.: AI*, 2026.
  - [6] S. Pavithra *et al.*, “EduAdapt,” *Proc. IEEE ICCNCT*, 2026.
  - [7] Y. Shi *et al.*, “Code-DKT,” *Proc. EDM*, 2022.
  - [8] M. El Hajji *et al.*, “Open TutorAI,” *arXiv:2602.07176*, 2026.
- **Thank You — We welcome your feedback and suggestions for Review 1!**

**Speaker Notes (~25 s):**
> "To conclude: our expected outcomes are a deployable open-source platform, a reproducible evaluation dataset, and two clearly scoped publication targets — a software paper and an empirical LLM-verification paper. Thank you for your time; we are happy to take your suggestions and questions."

---

## Panel Q&A Cheat Sheet (For Zeroth Review)

> *Keep this handy for live questions — do NOT put all of it on the slides.*

1. **"What is your exact novelty over existing papers like EduAdapt, CodeAid, and CodeHelp?"**
   - Individual features already exist (and newer tools like *Open TutorAI* already support Ollama). Our contribution is **integrating local-first AI + on-device Python (Pyodide) + deterministic traceback verification + counterfactual support auditing + metadata-only faculty analytics** in one MIT-licensed stack, and **empirically benchmarking small local models** instead of assuming cloud behavior carries over.
2. **"Why use both Firebase and PostgreSQL?"**
   - **Firestore** excels at real-time collaborative code rooms (`collabRooms`), auth profiles, and roadmaps. **PostgreSQL** gives transactional ACID guarantees, advisory locks, conflict detection (`HTTP 409`), and strict metadata-only classroom queries that never store raw student code.
3. **"Will your project use RAG?"**
   - Yes — **lightweight lexical (IDF-ranked) RAG** over curated lesson excerpts and worked traces, keeping memory/compute tiny on laptops (no vector DB overhead). We will specifically test whether adding lesson prose helps or hurts small local models compared with execution-verified prompting.
4. **"How will you evaluate it without real students initially?"**
   - First, we run a **controlled, ethics-exempt software & LLM benchmark** (verifiable Python bugs across 7 error categories, multiple local models, Wilson 95% CIs, exact McNemar tests, and blinded two-rater Cohen's κ scoring). A small classroom pre/post pilot with faculty/ethics approval is planned as an optional later phase to test real student learning.
5. **"Have you checked feasibility yet?"** *(Only mention if the panel asks!)*
   - Yes — we have already set up an initial working prototype (Next.js + Firebase + PostgreSQL + local Ollama) and verified our local environment is capable of running 3B–7B quantized models for our upcoming Review 1 experiments.
