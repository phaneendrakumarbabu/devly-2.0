# Devly

**An open-source, dual-backend AI computing education platform** unifying real-time collaborative coding, local-first AI mentoring, prerequisite-gated adaptive practice, placement preparation, and privacy-scoped classroom analytics.

[![License: MIT](https://img.shields.io/badge/License-MIT-teal.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-15.5.9-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://www.typescriptlang.org/)

> **Deep dive:** For complete Mermaid diagrams, database schemas, mathematical formulas, and all 23 routes / 8 API endpoints, see **[`PROJECT_ARCHITECTURE.md`](PROJECT_ARCHITECTURE.md)**.

---

## Features

- **Collaborative IDE & 20-Language Sandbox (`/compiler`)** — Monaco Editor with live pair-programming rooms synced via Cloud Firestore (code, language, cursor positions, and outputs), isolated remote execution via the **JDoodle API**, inline hints, AI review, and integrated **Coding Mentor** feedback.
- **Local-First Hybrid AI (Ollama + Google Gemini)** — Shared router (`src/ai/helpers/inference.ts`) defaults to **`local` mode (Ollama only at `127.0.0.1:11434`)** across **all 7 Genkit/Gemini flows** (`code-analysis`, `personalized-roadmap`, `ai-resource-summarizer`, `project-idea-generator`, `career-advisor`, `concept-explainer`, `tech-news-bot`). Supports `local`, `auto`, and `cloud` modes via `DEVLY_AI_MODE`, with strict Zod output validation and lazy `Proxy` initialization.
- **Progressive Coding Mentor (`/mentor`)** — Deterministic classification of diagnostics into 7 error categories (`bounds`, `name`, `type`, `division`, `syntax`, `recursion`, `other`), providing 3 staged hints, curated lesson excerpts, worked traces, and formative checks.
- **Conversational AI Tutor (`/tutor`)** — Goal/review memory (optional plaintext `localStorage`), Devly note retrieval, independent provider selector (`Ollama only` default), and verified arithmetic expression checking.
- **Adaptive Python Practice (`/learn`)** — Prerequisite-gated 4-topic track (`Expressions` → `Decisions` & `Loops` → `Lists`; 28 fixed items) with a per-learner online logistic mastery forecaster (test-then-update, mode override across *Guided* / *Standard* / *Challenge*, analytics, and CSV export).
- **Classroom Dashboards (`/classroom`)** — Role-scoped **Admin**, **Faculty**, and **Student** views backed by PostgreSQL: invite codes, assignments with UTC due dates, aggregate error-category reports *(no raw student code exposed to staff)*, and formula-safe CSV exports.
- **Placement Preparation (`/placement`)** — Client-side PDF/text résumé parsing (`pdfjs-dist`), skill-gap matching across 7 career templates, prioritized daily plans, and rubric-based mock interview feedback.
- **Admin LLM Settings & Telemetry (Header Gear Icon)** — Visible only to `DEVLY_ADMIN_UID`. Toggle active model visibility, inspect live Ollama status/models, check Gemini key status and fallback chain, and view per-model usage logs (`Calls`, `Errors`, `Avg ms`, `Fallbacks`, recent 15 requests).
- **Domain, Language, Database & Tool Explorers** — Interactive constellation roadmaps (`/explore`), `/domain/[slug]`, `/languages`, `/databases`, `/tools`, `/career-paths`, `/summarizer`, `/project-generator`, and `/dashboard`.

---

## Privacy & Data Boundaries

- **AI inference (`local` mode, default):** Prompts sent through the shared router, `/tutor`, `/mentor`, and `/placement` run locally via Ollama (`llama3.2:latest` and `qwen2.5-coder:7b`) and do not leave the host to Gemini.
- **Code execution (`/compiler`):** Submitted code is sent to the remote **JDoodle API** sandbox for isolated execution across 20 languages.
- **Collaboration & accounts:** Firebase Authentication handles sign-in; Cloud Firestore stores user profiles, stats, saved roadmaps, and real-time `collabRooms` state under strict owner/role rules (`firestore.rules`).
- **Admin telemetry:** Both `/api/admin/settings` and `/api/ai-health` require a verified Firebase ID token matching `DEVLY_ADMIN_UID` (`401` unauthenticated, `403` non-admin).

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js `15.5.9` (App Router, Turbopack), React `18.3.1`, TypeScript `5`, Tailwind CSS `3.4`, Radix UI, Framer Motion, Monaco Editor, Recharts, `pdfjs-dist` |
| **Backend** | Next.js Route Handlers & Server Actions, `firebase-admin` (`13.10.0`), `pg` (`8.17.2`), Zod |
| **Auth & Cloud DB** | Firebase Auth (Email/Password, Password Reset, Email Link, Google OAuth) & Cloud Firestore (`firestore.rules` + 5 composite indexes) |
| **Transactional DB** | PostgreSQL `17.6` (Docker Compose on `127.0.0.1:15439`, 7 tables in `db/learning.sql`); optional SQLite Prisma schema (`prisma/schema.prisma`) |
| **AI Providers** | **Ollama** (`127.0.0.1:11434`: `llama3.2:latest`, `qwen2.5-coder:7b`) + **Google Gemini 2.5 Flash** via **Firebase Genkit** |
| **Compiler** | JDoodle Compiler API (20 languages) |

---

## Quick Start

### Prerequisites
- **Node.js** `>= 20` and **npm** `>= 10`
- **Ollama** *(optional, for local AI)* — pull `llama3.2:latest` and `qwen2.5-coder:7b`
- **Docker Desktop** *(optional, for `/classroom` and server-persisted `/learn` history)*

### 1. Install Dependencies
```bash
npm ci
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your credentials (never commit `.env.local`):

| Variable | Purpose |
| :--- | :--- |
| `NEXT_PUBLIC_FIREBASE_*` | Firebase web app config (Auth & Cloud Firestore) |
| `GOOGLE_GENAI_API_KEY` | Google Gemini API key *(required only for `auto`/`cloud` mode or Gemini flows)* |
| `DEVLY_AI_MODE` | `local` *(default, Ollama only)*, `auto`, or `cloud` |
| `DEVLY_OLLAMA_FAST_MODEL` | Default: `llama3.2:latest` (general, tutor, routine hints) |
| `DEVLY_OLLAMA_MODEL` | Default: `qwen2.5-coder:7b` (coding analysis, complex hints) |
| `JDOODLE_CLIENT_ID`, `JDOODLE_CLIENT_SECRET` | Remote 20-language sandbox execution (`/compiler`) |
| `LEARNING_DATABASE_URL` | PostgreSQL connection string for `/classroom` & signed-in `/learn` history |
| `DEVLY_ADMIN_UID` | Server-only Firebase UID granted Classroom Admin & LLM Settings access |
| `DATABASE_URL` | Optional local SQLite path for Prisma (`"file:./dev.db"`) |

> **Local Firebase Auth note:** For Firebase projects created after April 28, 2025, add `localhost` (and `127.0.0.1` if used) under **Authentication → Settings → Authorized domains** in the Firebase Console.

### 3. Start PostgreSQL for `/classroom` *(optional)*
```powershell
docker compose --env-file .env.learn-demo -f db/compose.yaml up -d --wait
npm run db:setup
```

### 4. Run the App
```bash
npm run dev
```
Open **http://localhost:4000**.

### Offline Demo Modes (No Live Keys Needed)
```bash
npm run demo       # Local adaptive Python practice in browser localStorage
npm run demo:db    # Local Docker PostgreSQL demo for /learn & /classroom
```

---

## Scripts & Verification

```bash
npm run typecheck   # TypeScript strict check (tsc --noEmit)
npm test            # 37 unit tests (learning, forecast, mentor, placement, hybrid routing, phase 16/17)
npm run test:db     # 6 PostgreSQL integration tests (requires running DB)
npm run evaluate    # Online logistic vs. baseline simulation
npm run research    # 1,000-learner simulation benchmark (research/results/)
npm run build       # Production build
npm run lint        # ESLint check
```

---

## Project Structure

```text
devly/
├── db/                      # PostgreSQL compose.yaml & learning.sql schema
├── docs/                    # Guides: adaptive-practice, classroom, coding-mentor, hybrid-tutor, phase16, placement
├── prisma/                  # Optional local SQLite Prisma schema
├── public/                  # Static icons and assets
├── scripts/                 # Demo launcher, DB setup, forecast evaluation
├── src/
│   ├── ai/                  # Genkit lazy Proxy, Ollama/Gemini router, 7 flows, fallback list, live telemetry
│   ├── app/                 # 23 App Router pages & 8 API route handlers (/api/*)
│   ├── components/          # Header, AdminSettings, MentorPanel, ClassOverview/Work, Radix UI primitives
│   ├── contexts/            # Firebase Auth & Firestore profile context
│   └── lib/                 # Firebase SDK, learning/forecast/mentor/classroom/placement & server stores
├── tests/                   # 8 unit test suites (37 tests) + 2 PostgreSQL integration suites (6 tests)
├── capstone/                # Capstone report, defense slides, diagrams, testing & sensitivity evidence
├── research/
│   ├── softwarex/           # Standalone Elsevier SoftwareX (Scopus/SCIE) manuscript package
│   ├── hint-eval/           # Separate 2x2xModel execution-checked hint evaluation protocol & runner
│   └── results/             # 1,000-learner simulation benchmark CSVs
├── firebase.json            # Firebase Auth & Firestore configuration
├── firestore.rules          # Owner/role-scoped Cloud Firestore security rules
├── firestore.indexes.json   # 5 composite Firestore indexes
├── PROJECT_ARCHITECTURE.md  # Full architecture, diagrams, schemas, and route reference
└── LICENSE                  # MIT License
```

---

## Documentation & Research Packages

- **Architecture & full reference:** [`PROJECT_ARCHITECTURE.md`](PROJECT_ARCHITECTURE.md)
- **Feature guides:** [`docs/adaptive-practice.md`](docs/adaptive-practice.md) · [`docs/classroom.md`](docs/classroom.md) · [`docs/coding-mentor.md`](docs/coding-mentor.md) · [`docs/hybrid-tutor.md`](docs/hybrid-tutor.md) · [`docs/phase16.md`](docs/phase16.md) · [`docs/placement.md`](docs/placement.md)
- **Capstone materials:** [`capstone/README.md`](capstone/README.md)
- **Software paper (Scopus/SCIE target):** [`research/softwarex/README.md`](research/softwarex/README.md)
- **Empirical hint evaluation pilot:** [`research/hint-eval/README.md`](research/hint-eval/README.md)

---

## Limitations & Research Honesty

Devly is evaluated as an **open-source software integration and reproducible engineering audit**. No live human-subjects classroom trial has been completed yet, so no causal learning-gain claims are made. The audited adaptive Python bank currently spans 4 topics and 28 items without calibrated IRT difficulty, and remote code execution (`/compiler`) and cloud AI (`auto`/`cloud` modes) require external JDoodle/Gemini credentials and network access.

---

## License

Licensed under the **[MIT License](LICENSE)**.
