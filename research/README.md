# Devly research benchmark

See [Phase 10 hybrid knowledge tracing, ablation results and novelty review](hybrid/README.md).

See [Phase 9 external validation on UFCG programming submissions](external/README.md).

## Can recent mistakes and prerequisite performance predict the next Python practice error?

This is an exploratory simulation study. It uses no student records or credentials. [Open the interactive report](results/index.html) in a browser or inspect the [full metrics](results/metrics.csv), [predictions](results/predictions.csv), [paired comparisons](results/contrasts.csv), [calibration bins](results/calibration.csv) and [run metadata](results/protocol.json). The experiment leaves the live practice algorithm unchanged.

### Findings

The held-out set contains 3,361 second-run practice answers from 200 simulated learners, including 569 mistakes. The online model currently in Devly achieved a Brier score of 0.15228. The running rate reached 0.15154. A constant probability learned from the training cohort reached 0.14065. This constant is an important benchmark because learners in the second run usually succeed.

| Method | Brier, lower is better | Mistake average precision | Mistakes caught | False alerts |
|---|---:|---:|---:|---:|
| Current-run rate | 0.15154 | 0.1999 | 485 | 2,292 |
| Online logistic | 0.15228 | 0.1983 | 460 | 2,051 |
| Cumulative rate | 0.16609 | 0.2006 | 559 | 2,723 |
| Training prevalence | 0.14065 | 0.1693 | 569 | 2,792 |
| Core logistic | 0.13675 | 0.2463 | 404 | 1,489 |
| Logistic with error history | 0.13668 | 0.2470 | 350 | 1,200 |
| Logistic with errors and prerequisites | 0.13678 | 0.2453 | 346 | 1,205 |
| Random forest | 0.13703 | 0.2389 | 361 | 1,260 |
| XGBoost | 0.13682 | 0.2426 | 363 | 1,302 |
| Bayesian knowledge tracing | 0.13901 | 0.2291 | 256 | 930 |
| Deep knowledge tracing | 0.13931 | 0.2133 | 496 | 2,203 |

The lowest observed Brier score came from logistic regression with error history. Compared with core logistic regression, the difference was −0.000072 (95% paired bootstrap interval −0.000167 to +0.000019). Adding prerequisite performance to the error model changed the score by +0.000103 (−0.000029 to +0.000242). Both intervals include zero. The simulation provides no clear evidence that either addition improves on its immediate comparator.

At its validation-selected cutoff the error-history model flagged 1,550 attempts. Of those, only 350 were mistakes. That is 22.58% precision and 61.51% recall. Optimising mistake F1 without a cost for distracting learners can produce excessive alerts. These results do not justify automated interventions.

## Reproduction

Run from the Devly repository root using Node 24 with the locked npm dependencies installed. The tested Python runtime was 3.14.7 on Windows CPU. Use a clean Python environment for the pinned research libraries. This workstation also has a local XGBoost installation in the ignored research/.packages folder, which takes precedence when present.

```powershell
python -m venv research/.venv
research/.venv/Scripts/Activate.ps1
python -m pip install -r research/requirements.txt
npm run research
npm run test:research
```

For the standalone research ZIP, open a terminal in its extracted root and set up Python as above. The synthetic events are included. Run `python research/benchmark.py` and `python -m unittest discover -s research -p "test_*.py"`. To regenerate the events independently, install Node and run `npx --yes tsx@4.20.3 research/simulate.ts` first. Running the benchmark replaces the result files. Preserve a copy before changing parameters. Event hashes in protocol.json identify the input. Timings can vary across runs.

The research suite checks target leakage, final-item exclusion, Bayesian updates, recurrent input shifting, metric direction, bootstrap pairing and the published predictions. Two local executions produced identical prediction files.

## Design and estimands

1. **Generator.** The TypeScript script uses the application’s question selector and online forecast. Each synthetic learner has an independent starting seed derived from the ID and 137. Four starting success probabilities range from 0.30 to below 0.85. Practice increases the selected probability by 0.035 up to 0.94 regardless of outcome. Two runs each stop before the final or at 100 events. No run hit the cap. The earlier Phase 7 simulation used a different random stream and population.
2. **Data split.** IDs 0–599 fit models (10,031 practice targets), 600–799 select alert cutoffs (3,403) and 800–999 evaluate (3,361). A learner remains in a single split across runs. All methods predict second-run practice events. Earlier answers from a held-out learner provide chronological context. Population-level weights use only training learners. The original online model updates after every practice response. The test CSV preserves event order within learner. The event tuple contains topic, item, correctness, app baseline and app online probability. Diagnostic probabilities are null.
3. **Comparators.** The original running rate uses the current run. The cumulative rate smooths both runs by adding one success and two attempts. The prevalence comparator predicts the training target mean. Core logistic uses current and cumulative rates, topic rate and exposure, topic indicators and practice item position. The error variant adds mistakes in the previous five practice answers, cumulative topic misses and prior outcome for this item. The prerequisite variant adds the mean smoothed accuracy on immediate parents or 0.5 for roots. These features contain response errors only. They do not use coding mentor text or diagnostic categories.
4. **Training.** Pooled logistic models use standardised inputs and default L2 regularisation. Both tree methods use all 15 inputs. Random forest uses 120 trees, depth 9 and minimum leaf size 20. XGBoost uses 90 trees, depth 3 and learning rate 0.05. The Bayesian model tracks each topic separately with shared initial, learning, guess and slip parameters chosen by minimum training Brier over 81 combinations. It updates after every observation, including diagnostics. The recurrent model shifts one-hot topic/outcome pairs by one step, uses a 32-unit LSTM with four outputs and trains for 12 epochs using Adam at 0.005. Only second-run practice positions contribute to its loss. The models have different history representations and training budgets. Comparisons describe these implementations.
5. **Outcomes.** Primary descriptive measure is attempt-weighted Brier score for success. Accuracy and correct-class F1 use 0.50. ROC AUC, trapezoidal PR AUC, average precision and alert metrics treat mistakes as positive. The alert fires when predicted success falls below a per-model cutoff chosen from 0.01 to 0.99 to maximise validation mistake F1, breaking ties toward fewer alerts. ECE is absolute calibration error weighted across ten equal-width probability bins. Calibration.csv omits empty bins. Fit and prediction times exclude shared preprocessing. Blank timings mean precomputed comparators.
6. **Uncertainty.** Each interval uses the 2.5th and 97.5th percentiles of 2,000 paired resamples of whole test learners, preserving all responses and weighting by attempt. Negative differences favour the first model. The metrics file uses the running rate as reference. The contrasts file names each reference explicitly. These exploratory intervals condition on fitted models and one simulator seed. They exclude training variation and have no adjustment for multiple comparisons.

## Publication boundaries and next experiment

The generator contains neither a causal transfer mechanism between prerequisites nor systematic item difficulty, student dropout or forgetting. A learner who needs longer practice contributes more targets. The same four-topic bank repeats. High accuracy can therefore coexist with poor mistake detection. A simulated response forecast cannot establish a learning benefit, research novelty or journal acceptance.

For external validation, document dataset permissions, stable learner IDs, event timestamps, item mapping, prerequisite graph provenance and missingness. Define the prediction instant before decoding outcomes. Keep duplicate attempts grouped and reserve a new cohort for confirmation. If the dataset lacks defensible prerequisite mappings, omit that comparison and explain why. Compare models under the same alert budget and report false alerts per learner. Predefine outcomes and thresholds before evaluating a fresh test set. For a student intervention study, obtain institutional review and consent before data collection. Use equal practice time and unseen delayed tasks. Never substitute simulated data for student evidence.

## Related work

- [Corbett and Anderson, Knowledge tracing](https://doi.org/10.1007/BF01099821) motivates the skill-level mastery comparator.
- [Piech et al., Deep Knowledge Tracing](https://proceedings.neurips.cc/paper/2015/hash/bac9162b47c56fc8a4d2a519803d51b3-Abstract.html) motivates the recurrent sequence comparator. This implementation is a small adaptation.
- [Zhang et al., problem similarity and order in introductory computer science](https://jedm.educationaldatamining.org/index.php/JEDM/article/download/579/160) examines how prior programming problems inform performance forecasts. Devly’s feature comparisons concern recent mistakes and immediate prerequisites. Establish novelty through a broader indexed review before submission.
