# Devly defense and viva guide

## Five-minute demonstration

Use the database demo and a clean demo browser profile. Prepare a second tab in the same profile for Classroom. Keep the saved test report and slides 7–9 available in case Docker is unavailable. Use sample records throughout.

| Time | Action | What to explain |
| --- | --- | --- |
| 0:00–0:40 | Open [Practice](http://127.0.0.1:4000/learn). | Two students can score six out of eight while missing different topics. Show how a diagnostic locates the gap. |
| 0:40–1:45 | Complete the diagnostic or resume a prepared run. Answer a practice question and refresh. | Explain why the topic is available. Show the saved answer. Use slide 3 for the worked example if your live score differs. |
| 1:45–2:25 | Open [Mentor](http://127.0.0.1:4000/mentor). Select a division example, reveal the hints and try the check. | Built-in examples demonstrate the rule without recording a personal event. The local lesson works without an external AI call. |
| 2:25–3:15 | Open [Classroom](http://127.0.0.1:4000/classroom). Show Faculty, filter suggested reviews and open an assignment. | Explain that six example learners are synthetic. A target counts correct practice after publication and enrollment. Only demo mode has the role switch. |
| 3:15–4:05 | Open [Placement](http://127.0.0.1:4000/placement). Try the sample résumé and paste “Python, SQL, Pandas and Docker” as the requirements. | Review the parsed skills. Three matches give 75%. Build a 14-day plan and open a mock interview. Explain why a keyword cannot prove ability. |
| 4:05–5:00 | Show slides 7–9. | The baseline won on probability error. The model detected ten of 313 mistakes. Explain how you would measure learning with fresh tasks a week later. |

If Docker is unavailable, stop any existing server on port 4000 before using `npm run demo` for browser-only practice. Skip the live classroom and use the logged integration results. Preserve the existing demo cookie if you need to return to a saved database run.

## Questions to rehearse

1. **What did you build?** A Python practice system that selects eligible topics, preserves attempts and makes recommendations inspectable. It connects debugging practice, instructor review and a placement checklist.
2. **Which part is machine learning?** The online logistic model updates its weights after each practice answer. Sequencing, diagnostic classification in the local mentor and keyword matching are deterministic.
3. **Why use logistic regression?** The response is binary, the model updates after a single observation and the small feature set can be inspected. Whether that complexity pays off is an empirical question.
4. **Why compare with a running rate?** It is cheap to calculate and captures much of the prior success signal. A proposed model should justify its added complexity against a credible simple method.
5. **How can a learner recover from zero?** The latest three correct answers contribute 80 points. Even a zero diagnostic then reaches the threshold. A perfect diagnostic alone cannot unlock a topic.
6. **How do you prevent the answer leaking into its prediction?** Record the probability before updating weights or counters. Exclude final items. A test compares replayed predictions with forecasts computed on earlier history alone.
7. **Is 81% accuracy high?** In the primary simulation, guessing success every time gives 81.98%. The logistic model misses 303 of 313 mistakes. The intended use determines which mistakes matter most.
8. **What does a Brier score measure?** It averages squared probability error. If a model predicts 0.8 and the learner is correct, the contribution is 0.04. If the learner is wrong, it is 0.64.
9. **Why might the baseline win?** Most second-run answers are correct. The simulation rewards every practice attempt. Extra features can be noisy on short histories. These are possible explanations that need controlled comparisons.
10. **Why PostgreSQL?** Unique keys constrain answer order and open runs. Transactions coordinate competing requests. Foreign keys connect answers, classes and assignments.
11. **What happens when two tabs submit?** The server locks the learner transaction, compares the run and version with stored history and rejects stale changes. The second tab should reload.
12. **Can a student become an administrator by changing the UI?** In configured mode the server verifies a Firebase token and checks the configured administrator UID. The demo role switch operates only in the development workspace.
13. **Does the mentor retain source code?** The event table stores category, time, learner and event ID. Requesting Gemini help separately sends code and diagnostic text to a provider. Explain that distinction before using private examples.
14. **Can the placement score predict employment?** No. It measures overlap with a reviewed list of skills. Mentions, synonyms and incomplete descriptions can distort the result.
15. **What did you prove about student learning?** The tests establish specific software behaviours and the simulation compares prediction methods under stated assumptions. A controlled delayed assessment would be needed for learning claims.
16. **What would you improve first?** Introduce unfamiliar transfer tasks, evaluate mistake detection on held-out learners and compare with a baseline that also retains prior-run counts. Keep interventions advisory until the evidence supports a threshold.
