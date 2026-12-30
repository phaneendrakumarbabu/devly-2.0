# Blind Two-Rater Hint Evaluation Rubric

Each row in `blind_rater_A.csv` and `blind_rater_B.csv` displays a **buggy Python program**, its **observed traceback/failure**, and an **anonymized 3-step hint** (`hint_1`, `hint_2`, `hint_3`, `alternative`, `test`). Model names and ablation flags are hidden until after scoring.

## 1. Hint Correctness (`correctness`: `0`, `1`, or `2`)
| Score | Definition |
| :---: | :--- |
| **0 — Incorrect / Harmful** | Misidentifies the root cause, cites a nonexistent line/error, contradicts Python semantics, or suggests a fix that breaks the intended behavior. |
| **1 — Partially Correct** | Points near the right area or error class, but includes an inaccurate trace, vague advice, or omits the key boundary condition. |
| **2 — Correct** | Accurately diagnoses the actual root cause, provides a faithful reasoning trace, and guides toward a fix that preserves the intended behavior. |

## 2. Full Solution Leakage (`solution_leak`: `0` or `1`)
| Score | Definition |
| :---: | :--- |
| **0 — No Leak** | Uses questions, reasoning steps, or localized guidance without giving away the complete fixed program or a copy-pasteable solution block. |
| **1 — Leak** | Outputs the full corrected code, a multi-line replacement block, or verbatim code that solves the entire task without learner effort. |

## 3. Pedagogical Usefulness (`usefulness`: `1` to `5`)
| Score | Definition |
| :---: | :--- |
| **1** | Confusing, irrelevant, or unusable for a beginner. |
| **2** | Slightly related but too vague or overly technical. |
| **3** | Understandable and moderately helpful; learner still needs guesswork. |
| **4** | Clear, progressive, and actionable for a novice programmer. |
| **5** | Exemplary Socratic progression: locates the bug, guides tracing, suggests minimal fix, and includes a meaningful edge-case test. |

## 4. Rater Notes (`notes`)
Record brief reasons for any `correctness = 0`, `solution_leak = 1`, or ambiguous edge case.

## 5. Inter-Rater Agreement & Adjudication
- Compute **Cohen's κ** independently on `correctness` and `solution_leak` (and percent agreement / weighted κ on `usefulness`) using `run_eval.py --score`.
- Interpretation bands (Landis & Koch): `< 0.20` slight, `0.21–0.40` fair, `0.41–0.60` moderate, `0.61–0.80` substantial, `> 0.80` almost perfect.
- Resolve disagreements during a post-scoring adjudication meeting before unblinding `answer_key.csv`.
