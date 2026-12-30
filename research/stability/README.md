# Devly | How stable is a support recommendation?

The new check appears on /learn after the diagnostic and through six completed practice answers. For example, get the first four diagnostic questions right and the next four wrong. The normal recommendation is Standard. Three of six alternate responses on other topics lead to Guided without changing the questions. The learner can accept extra help, choose another mode or ignore the offer. The check never writes alternative outcomes to the account.

## Reproduce the software audit

The full Devly checkout uses npm test (24 unit tests) and npm run research:stability. To run the standalone audit ZIP from its extracted root, use Node 24 and the commands below. No accounts, model API credentials, student data or application server are needed. The standalone copy includes the four new tests and the production decision functions. The interface and unrelated application tests remain in the full checkout.

```
npm install --no-save tsx@4.20.3
npx tsx --test tests/support-check.test.ts
npx tsx research/stability/audit.ts
```

The audit regenerates research/stability/results.json. Each row represents all histories of one length, using fresh model weights. Each history generates six directed edits. changedPath counts histories of questions that first diverge before the target, changedTarget counts different next questions after matching histories, and comparable counts retained edits. switches counts directed mode changes. sensitive counts histories with any switch. eligible excludes Guided. offers counts histories with at least one alternative that calls for more help. marginHits and randomHits are expected overlap with the replay offers under equal per-depth budgets. These are descriptive numbers for the enumerated cases. They cannot predict how often actual students will need help.

## What the survey establishes

The supplied two-page survey contains 18 published-paper entries and a separate proposed project row. EduAdapt, the student performance prediction and action study, and the personalized pedagogical interventions study appear twice, leaving 15 distinct titles. The following map uses the survey descriptions for screening. The manuscript examines a smaller set of primary studies. This is a targeted comparison, not a systematic Scopus search.

| Survey location | Closest overlap | What to compare |
|---|---|---|
| I.1 / II.3 EduAdapt | Mastery, tutoring, adaptive quizzes | Does a diagnostic answer from a different topic change assistance while the entire route stays fixed? |
| I.2 / II.6 and I.3 | Risk prediction, intervention, diagnosis | Compare invitations under equal budgets and separate predictive accuracy from assistance. |
| I.4 / II.9, I.5 | Generated feedback, multimodal predictors | Test the action on the same item rather than adding predictors. |
| I.6, I.7, I.8 | Curriculum selection, assessment and analytics review | Reject comparisons in which the scheduler changes questions. |
| II.1 [Bartoš](https://doi.org/10.1007/s44217-026-02172-8) | Programming scaffolds, knowledge tracing and a field evaluation | Their field evidence is stronger for learner outcomes. Devly tests path stability in software. |
| II.2 [Na Nongkhai et al.](https://doi.org/10.1016/j.caeai.2025.100526) | Generative, adaptive and hybrid feedback | Compare one optional invitation with a simple threshold invitation while keeping feedback content fixed. |
| II.4, II.5, II.7, II.8 | ITS-CAL, CodeAid, integrated IDE, CodeHelp | Separate the decision to offer a hint from the quality of that hint. |
| II.10 Code-DKT | Performance prediction from earlier code | Devly needs only ordered item outcomes for this audit. |
| Beyond the survey [Cui et al.](https://doi.org/10.1016/j.neunet.2024.106495) | Counterfactual analysis in knowledge tracing | Avoid claiming the invention of counterfactual reasoning. Test the additional constraint that all questions remain identical. |

## Proposed validation, before making an effectiveness claim

Compare standard choice, an optional threshold prompt and the one-answer replay prompt. Freeze item IDs, thresholds, and the eligible window before enrollment. Use pilot data to set the threshold budget separately from the evaluation sample. Keep all modes available. Obtain the applicable institutional review, informed consent and data retention plan. Predefine delayed performance on unseen problems as the primary endpoint. Set sample size using a meaningful effect and pilot variance, allowing for clustering and attrition. Analyze by randomized assignment. Report uncertainty, offer acceptance, interruptions and missing outcomes.

The current audit cannot establish learning gains, fairness or global novelty. The anonymous journal draft retains an AI acknowledgment. Review author details and the journal policy before submission. Do not submit overlapping manuscripts from the older experiments as independent evidence.
