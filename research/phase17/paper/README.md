# Devly • Reproducing the Phase 17 paper

Extract the ZIP and run `python verify.py` from its root with Python 3.10+. Standard Python arithmetic checks the keys without running any supplied code. This recounts the preserved results without network access. It also checks the three saved bursts and audit results.

## Experiments

Use a fresh copy. New runs replace the trial JSON. With Node 24.20 and npm run `npm install` then `npm run research:stability` for the exhaustive policy audit. The archive contains the local research subset. The 37 application tests belong to the full project.

For inference, use local Ollama at 127.0.0.1:11434 with llama3.2:latest. The observed model digest was a80c4f17acd55265feec403c7aef86be0c25983ab279d83f3bcd3abbcb5b8b72. Unset DEVLY_OLLAMA_FAST_MODEL overrides. No cloud keys are needed. Run `npm run research:accuracy` for all three conditions and `python verify.py` to rescore. Run `npm run research:multi` for a fresh general-service burst in research/phase16/run.json. The saved baseline, repeat and burst files remain fixed.

- before.json uses the earlier tutor on H. The original 8 tasks occur first, then 8 development cases with new values and templates. The older history-removal experiment is retained under research/phase16.
- unassisted.json uses explicit input resolution but withholds the calculated value and trace from the model. after.json supplies both. Both variants enforce the integer in the displayed answer. The raw field stores the model candidate before enforcement. For M, clarification comes from the server without generation.
- H retains the earlier question, E explicitly restates the expression, M omits it. The probes call the server teaching function, bypassing the browser. A preliminary development run missed a phrase in the original template. The comparison uses complete reruns after the extraction fix. Generation is unseeded and may vary.
- A hit requires the requested leading RESULT= field and numeric value. It does not measure explanation quality. The checked answer is computed independently of the model. These are developer-written cases, not an external sample. No learners participated.
