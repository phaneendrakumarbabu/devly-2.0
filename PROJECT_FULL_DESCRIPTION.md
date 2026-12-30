# Devly — Full Project Description

> **Package:** `code-crafters` (`v0.1.0`, MIT License)  
> **Live Local Dev Server:** `http://localhost:4000`  
> **Architecture Diagram:** [docs/devly-architecture.png](file:///d:/devly/docs/devly-architecture.png) · [docs/devly-architecture.pdf](file:///d:/devly/docs/devly-architecture.pdf)

---

## 1. Executive Summary

**Devly** is an open-source, **local-first AI programming learning platform** built with Next.js 15, Firebase, PostgreSQL 17, Ollama, and Google Gemini/Genkit. It unifies adaptive Python practice, execution-checked debugging mentorship, conversational tutoring, a 20-language compiler sandbox (with an offline WebAssembly Python mode via Pyodide), interactive CS roadmaps, placement preparation, multi-subject classroom management with **browser-based proctored quizzes**, and a **voice-enabled local Ollama assistant ("Techie")** featuring a live monochrome **Glyph Mound Voice Input**.

### One-Paragraph Summary
Devly combines personalized coding practice, privacy-preserving faculty analytics, and local-first AI mentoring in a single monochrome glassmorphism web application. Students can run code across 20 languages (or Python 100% locally in-browser via Pyodide), receive progressive execution-verified debugging hints from local Ollama models without leaking raw source code to faculty dashboards, complete adaptive prerequisite-aware Python practice (84 curated items across 8 topics), and take timed, full-restriction proctored quizzes across 6 CS subjects. Instructors and administrators manage classes, assignments, and live browser-level proctoring logs (tab switches, fullscreen exits, blurs, clipboard and shortcut blocks, 3-strike auto-disqualification, and CSV exports) directly in `/classroom` or inside the expandable **Techie** bot drawer—powered locally by Ollama with voice input and read-aloud support in four languages.

---

## 2. System Architecture

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                        Browser (Next.js 15 / React 18)                     │
│  Monochrome Glassmorphism UI · Tailwind CSS · Radix/shadcn · Framer Motion │
│  Pages: /dashboard, /learn, /mentor, /tutor, /compiler (Pyodide WASM),     │
│         /classroom (Overview · Assignments · Proctoring · Manage),         │
│         /explore (13-domain Constellation), /placement, /code-analysis     │
│  Floating Techie Bot: Chat & Voice (Glyph Mound) + Staff Proctoring Tab    │
└───────────────────┬───────────────────────────────┬────────────────────────┘
                    │ HTTPS / REST / Bearer Token   │ Local WASM / WebSpeech
┌───────────────────▼───────────────────────────────▼────────────────────────┐
│                    Next.js App Router API Layer (Node.js)                  │
│  /api/learn · /api/learn/history · /api/mentor · /api/tutor · /api/tech-bot│
│  /api/compiler (quota-limited) · /api/placement · /api/ai-health           │
│  /api/admin/settings                                                       │
│  Security: CSP · Permissions-Policy · Firebase ID token verification       │
└────────┬──────────────────────┬──────────────────────────┬─────────────────┘
         │                      │                          │
┌────────▼─────────┐  ┌─────────▼──────────┐  ┌────────────▼────────────────┐
│  PostgreSQL 17   │  │  Local AI (Ollama) │  │  Cloud Services (Optional)  │
│  127.0.0.1:15439 │  │  127.0.0.1:11434   │  │  • Firebase Auth & Firestore│
│  Runs, Answers,  │  │  • llama3.2:latest │  │    (devly-ea0a4)            │
│  Mentor Events,  │  │  • qwen2.5-coder:7b│  │  • Google Gemini via Genkit │
│  Classes, Assign,│  │  • deepseek-r1:8b  │  │  • JDoodle API (19 langs)   │
│  Proctor Events  │  │  Lexical IDF RAG   │  │                             │
└──────────────────┘  └────────────────────┘  └─────────────────────────────┘
```

### Core Architectural Layers
1. **Presentation Layer (`src/app/`, `src/components/`)** — Next.js 15 App Router with React 18, TypeScript 5, Tailwind CSS 3.4, Radix/shadcn primitives, Monaco Editor, Framer Motion, and monochrome frosted glassmorphism.
2. **Application & AI Layer (`src/lib/`, `src/ai/`)** — Zod-validated API routes, `infer()` hybrid provider router (Ollama local-first, optional Gemini fallback), lexical IDF lesson retrieval (`retrieve-lessons.ts`), execution-checked hint verification, sanitizer (`sanitizeMentorAdvice`), compiler quota limiter, and server-side admin configuration.
3. **Persistence & Auth Layer (`db/learning.sql`, Firebase)** — Firebase Email/Password authentication (`devly-ea0a4`), Cloud Firestore for user profiles/stats/collaboration rooms, and PostgreSQL 17 (Docker) for adaptive runs, mentor mistake categories, placement plans, classrooms, assignments, and proctoring events.
4. **Research & Evaluation Suite (`research/`, `tests/`)** — Reproducible unit tests, PostgreSQL integration tests, simulation audits, and the standalone empirical hint-verification benchmark (`research/hint-eval/`).

---

## 3. Technology Stack

| Category | Technology | Version / Detail |
| :--- | :--- | :--- |
| Framework | Next.js (App Router + Turbopack) | `^15.5.9` |
| UI Runtime | React / React DOM | `^18.3.1` |
| Language | TypeScript | `^5` |
| Styling | Tailwind CSS + `tailwindcss-animate` | `^3.4.1` + custom glassmorphism layer |
| Components | Radix UI (Dialog, Popover, Sheet, Tabs, Select, etc.), `lucide-react` | shadcn structure (`src/components/ui/`) |
| Motion & Charts | Framer Motion, Recharts, `canvas-confetti` | `^11.18.2`, `^2.15.1`, `^1.9.4` |
| Code Editor | `@monaco-editor/react` | `^4.7.0` |
| In-Browser Python | Pyodide (WebAssembly via CDN) | Offline local-only Python execution option |
| Cloud Code Execution | JDoodle API | 19 additional languages (quota-limited) |
| Authentication & Cloud DB | Firebase Auth + Firestore + Admin SDK | `firebase ^11.10.0`, `firebase-admin ^13.10.0` |
| Relational DB | PostgreSQL 17 (`pg`, Docker Compose) | `^8.17.2` on `127.0.0.1:15439` |
| Local AI | Ollama (`http://127.0.0.1:11434`) | `llama3.2:latest`, `qwen2.5-coder:7b`, `deepseek-r1:8b` |
| Cloud AI (Optional) | Genkit + Google AI Plugin | `genkit ^1.13.0`, `@genkit-ai/googleai ^1.13.0` |
| Validation | Zod + `zod-to-json-schema` | `^3.24.2`, `3.24.5` |
| PDF Parsing | `pdfjs-dist` | `5.3.93` (Placement Prep résumé matching) |
| Voice I/O | Web Speech API (`SpeechRecognition` + `speechSynthesis`) | English, Hindi, Telugu, Tamil |

---

## 4. Application Modules & Routes

| Route | Module | Key Capabilities |
| :--- | :--- | :--- |
| `/` | Landing Page | 3D animated hero background, live domain search, monochrome frosted domain cards, 4-step workflow |
| `/dashboard` | Personal Dashboard | KPI cards, 52-week GitHub-style activity heatmap, language stats, recent activity feed, 3D tilt achievement badges |
| `/learn` | Adaptive Python Practice | **Core Track** (4 topics, 28 items) + **Extended Track** (4 topics, 56 items) = **84 curated items across 8 topics**; `nextItemFair()` learner-seeded tie-break; cohort-shrunk live mastery forecaster (`src/lib/forecast.ts`) |
| `/mentor` | Hybrid Coding Mentor | 7 error categories, progressive non-spoiling hints, lexical IDF lesson retrieval, **execution-checked hint verification** against real stderr, `sanitizeMentorAdvice()` echoing/leak scrubber, one-click **Ask Mentor** handoff from `/compiler` |
| `/tutor` | AI Tutor | Covers all 8 Python topics, deterministic expression checker (`expression-check.ts`), follow-up chips, `AbortController` Stop button, `Ctrl+Enter`, Copy, Export `.md`, safe inline code rendering, learning memory (up to 8 review items) |
| `/compiler` | Compiler IDE | Monaco editor, 20 languages via JDoodle, **local-only Pyodide WebAssembly Python mode**, stdin/stdout, rate-limited API, one-click error handoff to `/mentor`, collaborative coding |
| `/classroom` | Classroom & Proctoring | Role-based **Admin / Faculty / Student** workspaces; **4 tabs** for staff (`Overview`, `Assignments`, `Proctoring`, `Manage`); multi-subject challenge assignments (56 curated questions across 6 CS subjects); **full-restriction proctored quizzes**; invite rotation, rename, instructor transfer, roster removal, **delete class directory**, formula-safe CSV exports |
| `/explore` | Explore Constellation | Interactive 13-domain constellation graph across 3 clusters (`Core Dev`, `Cloud & Security`, `Data & AI`), drag-vs-click fix, wheel zoom, search + Enter zoom, hover preview card, offline-friendly guides linking to `/domain/[slug]` |
| `/domain/[slug]` | Domain Guides & Quizzes | Detailed roadmaps, curated resources, and client-side domain quizzes |
| `/placement` | Placement Prep | PDF résumé parsing (`pdfjs-dist`), job/skill matching, persistent placement plans in PostgreSQL, mock interview feedback |
| `/code-analysis` | AI Code Analysis | Code quality review and Big-O complexity insights |
| `/project-generator` | Project Generator | Tailored project ideas by skill level and stack |
| `/summarizer` | Resource Summarizer | Concise summaries for technical documentation and articles |
| `/career-paths`, `/languages`, `/databases`, `/tools` | Reference Hubs | Structured developer guides and utilities |
| `/login`, `/auth`, `/debug-login`, `/test-email-link` | Authentication | Firebase Email/Password sign-in and account routes |

---

## 5. Backend API Endpoints

| Endpoint | Methods | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `/api/learn` | `POST` | Authenticated / Demo | Adaptive practice item selection & mastery forecast |
| `/api/learn/history` | `GET`, `POST` | Firebase Bearer / Demo cookie | Unified PostgreSQL sync for learning runs (`default`), `view=mentor`, `view=placement`, and `view=classroom` (incl. `log_proctor_event`, `clear_proctor_logs`) |
| `/api/mentor` | `POST` | Authenticated / Demo | Hybrid Ollama/Gemini debugging hints with execution-checked verification & sanitization |
| `/api/tutor` | `POST` | Authenticated / Demo | Grounded conversational programming tutor with verified math checks |
| `/api/tech-bot` | `POST` | Firebase Bearer / Demo cookie | Local **Ollama** Q&A assistant grounded in Devly docs; attaches **staff-only** live `proctorSnapshot` when staff ask about violations/proctoring |
| `/api/compiler` | `POST` | App route | JDoodle code execution with per-IP sliding window (`20/min`), daily UTC quota (`200/day`), and payload caps (`code <= 20000`, `stdin <= 5000`) |
| `/api/placement` | `POST` | Authenticated / Demo | Résumé/interview feedback processing |
| `/api/ai-health` | `GET` | Server health | Provider latency, request counts, and error telemetry |
| `/api/admin/settings` | `GET`, `POST` | Admin | Persists `showModelIndicator` and `preferredOllamaModel` in `db/admin-settings.json`; reports live PostgreSQL reachability and compiler quota stats |

---

## 6. Database Schema (PostgreSQL 17 — `db/learning.sql`)

| Table | Purpose | Key Constraints / Indexes |
| :--- | :--- | :--- |
| `devly_runs` | Practice session runs per learner | Unique partial index `devly_open_run` (one active run per learner) |
| `devly_answers` | Ordered attempt log (`seq`, `topic`, `item`, `choice`, `correct`) | FK cascade on `devly_runs`; PK `(run_id, seq)` |
| `devly_mentor_events` | Aggregate error categories only (`bounds`, `name`, `type`, `division`, `syntax`, `recursion`, `other`) | **No raw student code stored**; PK `(learner, event_id)` |
| `devly_classes` | Classroom directory scoped by `workspace` | Unique `(workspace, invite)`; auto-generated 32-char hex invite |
| `devly_enrollments` | Student alias memberships per class | FK cascade on `devly_classes`; PK `(class_id, learner)` |
| `devly_assignments` | Multi-subject assignments (`subject`, `difficulty`, `topic_focus`, `min_pass_rate`, `instructions`, `due`, `closed`) | Supports `python`, `javascript`, `java`, `cpp`, `sql`, `dsa`; tiers `standard`, `intermediate`, `hard` |
| `devly_placement_plans` | Saved placement preparation plans (`jsonb`) | PK `learner` |
| `devly_proctor_events` | Browser-level quiz integrity logs | CHECK on 11 event types; FK cascade on class & assignment; indexed `(class_id, recorded_at DESC)` |

**Migration commands:**
- Demo database (`devly_demo`): `node scripts/learning-db.cjs --demo`
- Live database (`LEARNING_DATABASE_URL`): `node scripts/learning-db.cjs`

---

## 7. Multi-Subject Classroom & Full-Restriction Proctored Quizzes

### Curated Challenge Bank (`src/lib/hard-questions.ts`)
- **56 Intermediate & Hard questions** across **6 CS subjects**:
  - Python (`16` — all verified via live Python execution)
  - JavaScript (`8`)
  - Java (`8`)
  - C/C++ (`8`)
  - SQL (`8`)
  - Data Structures & Algorithms (`8`)
- 1-click assignment presets in `/classroom` → `Assignments` for instant publishing.

### Proctored Quiz Enforcement (`src/components/class-work.tsx`)
Triggered via **Start proctored quiz** (student) or **Preview proctored** (admin/faculty) on Intermediate & Hard assignments:
- **Pre-quiz rules screen** with explicit checklist and privacy disclosure.
- **Fullscreen enforcement** on start, warning banner + **Re-enter fullscreen** button if exited.
- **Tab-switch (`visibilitychange`), window blur (`Alt+Tab`), and fullscreen-exit detection** with a `1500 ms` strike cooldown (prevents double-striking a single `Alt+Tab`).
- **Copy, cut, paste, right-click (`contextmenu`), and text selection (`select-none`) disabled**.
- **Shortcut blocking:** `F12`, `Ctrl/Cmd+Shift+I/J/C`, and `Ctrl/Cmd+U/C/V/X/P/S/A`.
- **Countdown timer** (`45 s × questions`) with automatic submission (`auto_submit`) at `00:00`.
- **3-strike auto-disqualification** (`disqualified`) that exits fullscreen, locks the attempt, and logs final score + violations.
- **Ref-stabilized silent logging** (`keepalive: true`) so live POSTs never interrupt the quiz timer or event listeners.
- **Server-side integrity:** Verifies enrollment or `room.manages`, validates assignment belongs to target `class_id`, and gates reading/clearing strictly to staff/admin.

### Admin/Faculty Proctoring Dashboard (`src/components/class-proctor.tsx`)
Rendered in **two places** using the exact same shared `<ProctorPanel />` component:
1. `/classroom` → **`Proctoring`** tab (staff/admin only, with live amber violation badge)
2. Floating **Techie Bot** → **`Proctoring`** tab (staff/admin only, widens smoothly)

Features:
- **4 KPI cards:** Quiz attempts, Total violations, Auto-disqualified, Clean submissions.
- **Student integrity summary table:** Attempts, Best score, Tabs, FS Exits, Blurs, Copy/Paste, Shortcuts, DQ, Status badge (`Clean` / `Watch` / `Flagged`).
- **Filterable live event timeline** (latest 120 events, filter by event type or student alias).
- **Refresh**, **formula-injection-safe Export Proctor CSV** (prefixes leading `=`, `+`, `-`, `@` with `'`), and **Clear logs** (confirmation required).

---

## 8. Techie Bot — Local Ollama, Glyph Mound Voice Input & Proctoring

Located in `src/components/tech-news-bot.tsx` (floating bottom-right button visible on signed-in pages):

- **Two integrated tabs:**
  1. **`Chat & Voice`:**
     - Powered locally by **Ollama** via `/api/tech-bot` (respects Admin Settings `preferredOllamaModel`, e.g., `llama3.2:latest`).
     - Grounded strictly in Devly facts (no invented browser extensions, fingerprinting, or fake stats).
     - Quick-action chips: `Proctoring summary`, `Who got flagged?`, `Quiz rules`, `Explain closures`.
     - Multi-language support (**English**, **Hindi**, **Telugu**, **Tamil**) matching both AI reply language and voice locale (`en-US`, `hi-IN`, `te-IN`, `ta-IN`).
     - Per-message **Listen / Stop** TTS button and header auto read-aloud toggle (`speechSynthesis`).
     - One-click **`View full Proctoring dashboard`** link when live proctoring data is referenced.
  2. **`Proctoring`** *(staff/admin only, live violation count badge on both tab and floating button)*:
     - Embeds the exact `<ProctorPanel />` dashboard with multi-class selector dropdown.
- **Glyph Mound Voice Input (`src/components/ui/glyph-mound-voice-input.tsx`):**
  - Integrated from `21st.dev/@kedhareswer/components/glyph-mound-voice-input`.
  - Features shimmering monospace **`glyph`** mode and **`dots`** dot-matrix mode (live toggle pills below the card), additive glow, and `prefers-reduced-motion` support.
  - Supports **both** original standalone animated demo API (`autoPlay`, `phrase`, `onTranscript`) **and** live real-microphone mode (`liveMode`, `isListening`, `isThinking`, `liveTranscript`, `onMicClick`, `onInputChange`, `onInputSubmit`, `embedded`).
  - Explicitly primes microphone permission via `navigator.mediaDevices.getUserMedia({ audio: true })` (immediately stopping the probe stream) so browsers pop the Allow/Block dialog reliably; requires `Permissions-Policy: microphone=(self)` in `next.config.ts`.
  - Auto-transcribes speech via Web Speech API and submits straight to Ollama, while still allowing direct typing + `Enter`.

---

## 9. Local-First Hybrid AI & RAG Pipeline

- **Provider routing (`src/ai/helpers/inference.ts`):**
  - Default mode is `'local'` (Ollama at `http://127.0.0.1:11434/api/chat`).
  - Optional `'auto'` or `'cloud'` fallback routes through Google Gemini via Genkit when configured.
  - Admin model switcher in `src/components/admin-settings.tsx` persists to `db/admin-settings.json` (currently `llama3.2:latest`).
- **Lightweight Lexical RAG (`src/lib/server/retrieve-lessons.ts`):**
  - Uses IDF-ranked lexical retrieval over curated Python debugging lessons and worked traces (not vector-embedding RAG).
- **Execution-Checked Hint Verification & Sanitization (`src/lib/server/hybrid-mentor.ts`):**
  - Cross-checks LLM diagnosis against actual runtime `stderr` error category; automatically falls back to deterministic Devly hints on mismatch.
  - `sanitizeMentorAdvice()` strips echoed prompt labels, collapses benign newlines, and scrubs leaked code blocks/functions across `hints`, `alternative`, and `test`.
- **Observed Live Model Status:**
  - `llama3.2:latest` — OK (~663 ms warm)
  - `qwen2.5-coder:7b` — OK (~17.8 s cold)
  - `deepseek-r1:8b` — OK (~45.3 s cold, thinking tokens)
  - Gemini cloud key in `.env.local` uses an `AQ.` prefix (returns HTTP 404 on standard Gemini endpoints; local Ollama handles AI reliably offline).

---

## 10. Design System — Monochrome Frosted Glassmorphism

Strictly tailored to an **obsidian black & neutral zinc/grey aesthetic** (no green or bright blue accents; subtle amber/red reserved solely for semantic warnings, flags, and destructive actions):

- **Ambient glass backdrop (`src/app/layout.tsx`, `src/app/globals.css`):** Fixed radial silver/graphite light fields + faded fine grid underneath all routes so `backdrop-filter: blur(...)` renders genuine optical depth.
- **Layered `@layer components` glass utilities:**
  - `.glass-panel` / `.glass-card` (18 px blur, `140%` saturate, `1px` specular hairline border, top inner highlight, soft drop shadow)
  - `.glass-modal` (26 px blur for dialogs, popovers, sheets, proctored quiz modal, and Techie drawer)
  - `.glass-header` (22 px blur floating-feel navigation bar)
  - `.glass-pill` / `.glass-input`
  - Keeping glass rules inside `@layer components` ensures Tailwind utility overrides (`bg-zinc-900`, `dark:bg-zinc-100`) always win cleanly.
- **Light & dark mode parity:**
  - Dark mode: deep obsidian `#050506` canvas with translucent smoked glass cards (`rgba(20,20,23,0.52)`) and crisp `#fafafa` primary buttons (`#09090b` text).
  - Light mode: `#f4f4f6` pearl canvas with frosted white glass cards (`rgba(255,255,255,0.62)`) and crisp `#18181b` primary buttons/icons.
- **High-contrast monochrome icons:** All domain cards (`src/components/domain-card.tsx`), landing workflow icons, dashboard activity/KPI icons, header avatars, and floating Techie trigger button use high-contrast `#18181b` (light) / `#f4f4f5` (dark) styling.

---

## 11. Security, Privacy & Honest Limitations

### Implemented Protections
- **HTTP security headers (`next.config.ts`):** `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(self), geolocation=()`.
- **Auth & RBAC:** Firebase ID token verification on `/api/learn/history` and `/api/tech-bot`; admin privileges granted strictly via server-side `DEVLY_ADMIN_UID`; staff-only scoping (`room.manages`) on proctoring reads/clears and Techie live snapshots.
- **Privacy-by-design analytics:** Faculty views and `devly_mentor_events` store aliases, scores, and error categories only—never raw student code. `devly_proctor_events` stores integrity event metadata and timestamps only—no webcam, audio, screen recording, or raw keystrokes.
- **CSV formula injection defense:** Leading `=`, `+`, `-`, `@` prefixed with `'` in both class and proctoring CSV exports.
- **Compiler protection:** Per-IP sliding rate limit (`20/min`), daily quota (`200/day`), and input length caps on `/api/compiler`.

### Known Limitations & Action Items
- **Browser-level proctoring only:** Cannot prevent second devices, virtual machines, or OS-level capture.
- **Code execution privacy boundary:** In local mode, AI inference stays on-device (Ollama) and Python can run offline in WebAssembly (Pyodide), while the other 19 languages still send code to JDoodle and collaborative rooms persist code in Firestore.
- **Git history cleanup reminder:** Rotate/restrict the legacy Firebase key (`tech-innov-48b2c`) in earlier git commit `50491ba` before publishing the repository publicly.
- **Research disclaimer:** Simulation results (e.g., 1,000-learner audits) evaluate calibration and system behavior—not real student learning gains (which require an IRB/ethics-approved classroom pilot).

---

## 12. Scripts, Environment & Verification

### Key Environment Variables (`.env.local` — never commit)
- `NEXT_PUBLIC_FIREBASE_*` — Firebase web app config (`devly-ea0a4`)
- `DEVLY_ADMIN_UID` — Firebase Auth UID granted Classroom Admin privileges
- `LEARNING_DATABASE_URL` — PostgreSQL connection string for live classroom/history DB
- `DEVLY_AI_MODE` — `local` (default), `auto`, or `cloud`
- `DEVLY_OLLAMA_MODEL` / `DEVLY_OLLAMA_FAST_MODEL` — Ollama model defaults
- `JDOODLE_CLIENT_ID` / `JDOODLE_CLIENT_SECRET` — Remote execution for non-Python languages
- `GOOGLE_GENAI_API_KEY` — Optional Gemini key for cloud mode

### Common Commands
```powershell
npm.cmd run dev          # Start Devly dev server on http://localhost:4000
npm.cmd run db:setup     # Apply db/learning.sql to LEARNING_DATABASE_URL
npm.cmd run demo:db      # Start Docker Postgres + migrate devly_demo DB
npm.cmd run typecheck    # TypeScript strict check (tsc --noEmit)
npm.cmd test             # Run 10 unit test suites
npm.cmd run test:db      # Run PostgreSQL integration tests (history & classroom)
npm.cmd run build        # Production Next.js build
```

### Continuous Integration
- GitHub Actions workflow in `.github/workflows/ci.yml` runs `typecheck`, `test`, and `build` automatically on push.

### Verification Status (Latest Checks)
- `npm.cmd run typecheck` — **0 errors**
- `npx.cmd tsx --test tests/upgrades.test.ts` — **9/9 passed** (includes proctoring Zod schema tests)
- `npm.cmd run test:db` — **6/6 passed**
- Live PostgreSQL proctoring E2E test — **`PROCTOR_E2E_OK`** (student logging, faculty aggregation, student isolation, cross-class assignment rejection, clear logs)
- Live routes (`/`, `/dashboard`, `/learn`, `/mentor`, `/tutor`, `/classroom`, `/compiler`, `/explore`, `/code-analysis`) — all **`HTTP 200`**
- Live `/api/tech-bot` unauthenticated check — **`HTTP 401`** (auth gate active)
- Live `Permissions-Policy` header — **`camera=(), microphone=(self), geolocation=()`**

---

## 13. Research & Documentation Artifacts

| Path | Description |
| :--- | :--- |
| [docs/devly-architecture.png](file:///d:/devly/docs/devly-architecture.png) / `.pdf` | High-resolution system architecture diagram |
| [docs/ZEROTH_REVIEW_PPT_12_SLIDES.md](file:///d:/devly/docs/ZEROTH_REVIEW_PPT_12_SLIDES.md) | 12-slide proposal-stage Zeroth Review presentation script |
| [research/softwarex/](file:///d:/devly/research/softwarex/) | Software-paper draft describing the Devly open-source platform |
| [research/hint-eval/](file:///d:/devly/research/hint-eval/) | Separate empirical study: 42 verified buggy Python programs × 2 local models × 5 conditions = **420 completed trials**; includes [Devly_HintEval_IEEE_Paper.pdf](file:///d:/devly/research/hint-eval/paper/Devly_HintEval_IEEE_Paper.pdf) & `.docx` (6-page IEEE format) |

> *Note on `tests/hybrid-mentor.test.ts`:* When `preferredOllamaModel` in `db/admin-settings.json` is pinned to `llama3.2:latest`, one test expecting default `qwen2.5-coder:7b` reflects that local override rather than a code bug.
