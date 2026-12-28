# Codemark

Open [index.html](index.html) directly in a browser. The bilingual chart and leaderboard run offline from `data.js`, with no build or API key.

- [Coding agents](https://artificialanalysis.ai/agents/coding-agents) compares agent configurations using task cost, minutes, tokens, and reasoning effort.
- [Language models](https://artificialanalysis.ai/leaderboards/models) compares the Intelligence Index, AA-Omniscience and individual evaluations. Input and output prices are USD per million tokens. Per-task cost is available only for the Intelligence Index.

Choose a benchmark using the picker above the model list or leaderboard. Search by name and check the number of scored configurations. Selections are kept per model benchmark during the session. The leaderboard includes all scored configurations. The chart excludes points missing the chosen axis value.

## Refreshing the snapshot

Run `python update_data.py` with Python 3.12+ and internet access, or use the existing daily GitHub Actions workflow. The updater reads the public HTML of both pages, validates the embedded data and atomically replaces `data.js`. If either page fails validation, the previous snapshot stays in place. Changes to the public page format may require parser updates.

Run `python -m unittest` for offline parser checks. When adding a new evaluation, confirm its scale and add its field to `FRACTIONS` (0–1 to 0–100) or `RAW` (original scale) in `update_data.py` and its display name to `catalog.js`. Unknown scores are skipped to avoid guessing their units.
