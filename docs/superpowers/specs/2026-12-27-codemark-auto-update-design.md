# Codemark — rename + automatic data updates

## Intent
Rename the site from "Effort Plot" to the single word **Codemark**, and keep its
benchmark data automatically fresh without an Artificial Analysis API subscription.

## Current state (verified 2026-12-27)
- Static site, no build: `index.html` + `app.js` + hand-maintained `data.js`
  (80 rows, snapshot dated 2026-12-26 in a header comment; `README.md` says so).
- `data.js` columns per row: `[agent, model, effort, index, FrontierCode,
  Terminal-Bench, SWE-Atlas-QnA, costUsd, timeDisplay, timeMin, tokensDisplay,
  tokensM]`, plus `brandsByName` and `routers` lists. Scores are 0–100.

## Source feasibility (verified by probes, throwaway scripts in %TEMP%)
- `https://artificialanalysis.ai/agents/coding-agents` is a Next.js page whose HTML
  (~1.3 MB) embeds the full leaderboard as flight (RSC) JSON — no login, no API key.
- Decoded payload contains `benchmarkRows`: 79 rows = 70 inline objects + 9 refs
  (`$...best...rows:N`) pointing at a 9-row "best effort" array present in the same payload.
- Mapping reproduces the current `data.js` exactly (spot-checked row
  Claude Code / Claude Fable 5.2 / Max matches all 12 columns to 5 decimals):
  - scores: `indexScore` and per-dataset `evals[].mean.reward` (matched by
    `datasetIndexName`) × 100
  - cost: `mean.costUsd`; time: `mean.agentWallTimeSec`/60; tokens: `mean.totalTokens`/1e6
  - effort: `model.suffix` with `, Default Fallback` → ` (Default Fallback)`;
    missing suffix → `Default`; routers: effort parsed from parentheticals in
    `display.model` (`(high) + … (max)` → `High + Max`), none → `Combined`
  - brand: `modelCreators[0].name`; routers: `agentCreator.name`
    (Perplexity / GitHub / Cognition — matches current file)
- `robots.txt` is `Allow: /`. Reuse terms are a residual risk (not checked).

## Approaches considered
1. **Parse the embedded flight JSON with a stdlib Python script** — chosen.
   No dependencies, no browser; fragile only if AA redesigns the payload,
   in which case the script fails loudly and leaves `data.js` untouched.
2. Headless-browser scraping (Playwright) — rejected: heavy, slower CI,
   charts render to canvas; no advantage while JSON is embedded.
3. Official AA API — rejected: needs a paid subscription (user has none).

## Design
- `update_data.py` (stdlib only): fetch page → decode flight chunks → parse
  `benchmarkRows`, resolve the 9 best-row refs → map columns → regenerate
  `data.js` (header comment with fetch date + `dataDate` const).
  Safety: refuse to write unless ≥40 rows parsed, every row has an index score
  and 3 evals; write via temp file + atomic replace.
- `app.js`: footer/export date uses `dataDate` instead of the hardcoded
  `2026-12-26`; brand text "Effort Plot" → "Codemark".
- `index.html`: `<title>` and header → Codemark; PNG filename → `codemark.png`.
- `.github/workflows/update-data.yml`: daily cron + manual dispatch,
  `permissions: contents: write`, runs the script and commits `data.js` only if changed.
- Hosting: GitHub Pages from `main` root (user enables Pages; repo creation/push
  needs the user's GitHub auth — script + workflow are ready-made).

## Out of scope
- Renaming the local folder `Effort-Plot`.
- Extracting the "Index v2.1" version string (still hardcoded in `app.js`).
- Any redesign of charts/UI.
