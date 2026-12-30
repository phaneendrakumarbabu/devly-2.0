# Devly Phase 14 • Staff rehearsal only

Enrollment is closed. No live collection mode, account access, external requests from the rehearsal, database writes, or student invitations. This folder does not change /learn. The coordinator must not use the simulated consent button to enroll anyone.

## Walkthrough

Use Node 24.20 and the project's installed tsx 4.20.3. From D:/devly run:

    npm run trial:test
    npm run trial:lab

Open http://127.0.0.1:4014 on the same computer. The local server holds one shared rehearsal in memory for all tabs. Use only one trusted staff operator. Use fictional answers. Close with Ctrl+C. Reset clears the current walkthrough. The block allocator retains only unused arm labels until shutdown. No results file is created. The rehearsal has no live enrollment switch.

For the standalone ZIP, extract first, install its sole direct dependency with npm install, then use the same two commands from the extracted folder. Read research/trial/review.html for the draft protocol, participant information and analysis plan. Browser Print can save it as PDF.

## Check the intervention

On a fresh run, answer the first four diagnostic items correctly and the last four incorrectly. The default for the next question should be Standard. In this example B and C invite Guided and A shows no invitation. All three modes stay selectable. Complete seven practice items, try the optional rating, advance the rehearsal clock and finish the eight-item follow-up. The closing screen reveals the simulated condition. Rehearse withdrawal and invalid navigation before any supervised review.

## Implementation notes

The lab imports Devly's curriculum, forecast, support check and Python bank. It compares prompt timing with matched wording. It deliberately excludes the ordinary screen's counterfactual explanation. No chatbot, prior account weights or live classroom data enter this exercise. Eligibility and consent are simulated. The in-memory allocation is suitable for rehearsing the workflow only.

thresholds.json freezes the software-audit calibration. To verify it run npx tsx research/trial/calibrate.cjs. At each depth, rank Standard and Challenge forecasts by their distance above the boundary for more help. Set the cutoff to the Kth distance where K is the number of replay invitations in the enumerated histories. A random fraction of ties matches the reference count in expectation. This does not enforce equal invitation counts in a real class.

The tests cover fixed-block balance, enrollment ordering, prompt conditions, policy divergence, time gates, resets by withdrawal, separate item content and a complete HTTP walkthrough. They cannot verify consent, item validity or learning outcomes. Public sample questions must be replaced. See review.html for outstanding live requirements.
