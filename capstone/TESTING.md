# Verification and evaluation report

The recorded environment used Node 24, Next.js 15 and the Docker PostgreSQL 17 demo. Run the commands from the local Devly root. For a clean copy install the locked packages with `npm ci` first. Start Docker and run `npm run demo:db` in one terminal. Use a second terminal for the checks. Use only the dedicated demo database for the integration suite.

| Check | Recorded result | Evidence |
| --- | --- | --- |
| `npm test` | 20 passed, no skips | [Unit log](evidence/test.txt) |
| `npm run test:db` | 6 passed, no skips | [Integration log](evidence/test-db.txt) |
| `npm run typecheck` | Exit 0 | [Compiler log](evidence/typecheck.txt) |
| `npm run lint` | Exit 0, three warnings and a deprecation notice | [Lint log](evidence/lint.txt) |
| `npm run evaluate` | 100 synthetic learners, 1,737 scored predictions | [Evaluation log](evidence/evaluate.txt) |

## Traceability

| Feature | Test source | Evidence of expected behaviour |
| --- | --- | --- |
| Adaptive practice | tests/learning.test.ts | Diagnostic alone cannot unlock topics. Recovery is possible from zero. Invalid scores are rejected. |
| Online model | tests/forecast.test.ts | Replaying a prediction gives the same result as forecasting before the answer. Final items do not affect training. |
| Mentor | tests/mentor.test.ts | Reports omit raw diagnostics. Hints, drills and simulated provider responses are validated. |
| Placement | tests/placement.test.ts | Aliases and word boundaries affect coverage. Plans exclude résumé text and reject invalid completion markers. |
| Persistence | tests/history.integration.ts | PostgreSQL ordering, archiving, learner isolation, credential rejection, duplicate events and plan resumption. |
| Classroom | tests/classroom.integration.ts | Role configuration, enrollment, transfer, class scope, assignment timing and CSV safety. |

Remaining warnings involve React effect dependencies in src/app/compiler/page.tsx and font placement in src/app/layout.tsx. The current lint command is deprecated. The logs do not establish live provider behaviour, production capacity, formal accessibility compliance or educational impact.

## Reproducing the sensitivity analysis

In PowerShell, run the following from the project root.

```powershell
npx --no-install tsx capstone/evidence/sensitivity.ts | Set-Content -Encoding utf8 sensitivity-rerun.csv
$rows = Import-Csv sensitivity-rerun.csv
($rows | Measure-Object forecasts -Sum).Sum
($rows | Measure-Object log_brier -Average).Average
($rows | Measure-Object base_brier -Average).Average
@($rows | Where-Object { [double]$_.log_brier -lt [double]$_.base_brier }).Count
```

The [script](evidence/sensitivity.ts) follows scripts/evaluate-forecast.ts and imports the same forecast, metrics and question-selection functions. Each row in [the CSV](evidence/sensitivity.csv) is one seed from 137 through 166. Seed 137 reproduces the primary run. The remaining 29 rows are additional simulations. Within each seed every prediction has the same weight, so learners with more attempts contribute more. The summary gives each seed equal weight.

- **forecasts** counts scored second-run practice answers. **actual_correct** counts learner successes.
- **log** denotes logistic regression. **base** denotes the smoothed running rate.
- **tp** means the prediction and answer were both correct-class. **fp** means the model expected success but the learner missed the question. **tn** counts detected mistakes. **fn** counts false alarms. Correct is the positive class and the cutoff is 0.50.
- Accuracy = (tp + tn) / forecasts. F1 = 2tp / (2tp + fp + fn). Brier score = mean squared difference between probability and observed binary response. Mistake detection rate = tn / (tn + fp).

| Seed 137 | tp | fp | tn | fn | Accuracy | F1 | Brier |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Logistic | 1,399 | 303 | 10 | 25 | 81.12% | 0.8951 | 0.16076 |
| Running rate | 1,411 | 306 | 7 | 13 | 81.64% | 0.8984 | 0.15950 |

Across 50,925 responses the mean per-seed Brier scores were 0.15427 and 0.15241 respectively. The model had lower error in 3 of 30 runs. Always predicting success achieved higher accuracy than the logistic model on all 30 seeds. This is an accuracy check only. It would miss every mistake.

The first run trains the model. Its weights persist while the baseline counts reset. This comparison reflects the implemented behaviour and does not isolate the effect of any single feature. A useful next comparison would carry both histories forward under equivalent rules. The synthetic learning rule has no forgetting, learner dropout or item-specific difficulty.
