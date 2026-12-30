# Devly • Evidence for the IEEE-style manuscript

Use Python 3.10 or later to run `python verify.py` from this extracted folder. It checks the saved counts, depth weighting, expected Python results, output field, constant notes and timings. No network or student records are required.

## Repeat the software experiments

Work in a fresh copy. The scripts overwrite the corresponding JSON files. The archive includes the local experiment code and dependencies specified by version. It is a research subset of Devly, without the browser UI or live cloud configuration.

With Node 24 and npm, run `npm install`, then `npm run research:stability` for exhaustive enumeration. For inference start Ollama at 127.0.0.1:11434 with llama3.2:latest installed and clear any DEVLY_OLLAMA_FAST_MODEL override. The observed model digest was a80c4f17acd55265feec403c7aef86be0c25983ab279d83f3bcd3abbcb5b8b72. Model tags can change. No cloud key is needed.

- `npm run paired` alternates history first and removed first. In context-results.json keep=true means H and keep=false means M.
- `npm run explicit` repeats the expression after retrieval with empty history. All rows of explicit-results.json are condition E. The question saved by the tutor is the original follow-up. The probe inserts the expression immediately before inference. The synthetic prior exchange and exact transformations appear in the scripts.
- `npm run research:multi` writes run.json. Run twice, saving a copy after each burst to compare with baseline.json and repeat.json. The two extra feature checks run after timing. Timestamps are elapsed milliseconds. CPU, device load, model residency and scheduling affect these figures.
- Use `python verify.py` again to summarize the latest audit and probes. The timing checks read the preserved baseline and repeat files.

Generation was unseeded. A clarification in the missing context condition would fail the integer contract while being a reasonable teaching response. There is no human quality rating. Neither an accepted HTTP response nor an exact integer establishes correct reasoning. The full development checkout supplied the application test count. The standalone subset reproduces the research analyses only.
