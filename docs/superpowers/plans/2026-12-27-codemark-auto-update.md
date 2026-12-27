# Codemark Auto-Update Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rename the site to Codemark and auto-refresh `data.js` daily from artificialanalysis.ai via a free GitHub Action.

**Architecture:** One stdlib Python script fetches the Next.js page, decodes the embedded flight JSON, maps `benchmarkRows` (+9 resolved best-row refs) to the existing `data.js` column format, and atomically rewrites `data.js` only after sanity checks pass. A GitHub Actions cron runs it and commits changes; GitHub Pages serves the static site.

**Tech Stack:** Python 3 stdlib only (`urllib`, `json`, `re`), vanilla JS (existing files), GitHub Actions, GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-27-codemark-auto-update-design.md`

## Global Constraints
- No new dependencies; no API key; fetch URL is `https://artificialanalysis.ai/agents/coding-agents` (overridable via env `AA_URL` for the failure test).
- On any parse/validation failure: exit non-zero, `data.js` byte-identical to before.
- Site name is exactly `Codemark` everywhere user-visible.
- `data.js` row format and column order unchanged (12 columns as today).

## Review Focus
- Payload redesign / missing `benchmarkRows` → script must fail without touching `data.js` (Task 1, Step 4 test).
- Router rows (4) → efforts `High + Max`, `Max`, `Combined`, `Combined`; brands from `agentCreator` (Task 1, Step 3 asserts).
- The 9 `$…best…rows:N` refs → resolved, total 79 rows incl. Muse Wonder Full (Task 1).
- Null cost rows → `null` preserved, not dropped (Task 1).
- Workflow must not commit when `data.js` unchanged (Task 3).

---

### Task 1: `update_data.py` — fetch, map, rewrite `data.js`

**Files:**
- Create: `update_data.py`
- Modify (generated): `data.js`

**Interfaces:**
- Produces: `const dataDate = "YYYY-MM-DD"`, `brandsByName`, `routers`, `rows` in `data.js` (consumed by `app.js` lines 1, 73, 420, 289–291).
- Env: `AA_URL` overrides source URL (default the AA coding-agents page).

- [ ] **Step 1:** Write `update_data.py`: fetch with UA header → extract `self.__next_f.push([1,"…"])` chunks → `json.loads` each quoted chunk → join → `JSONDecoder().raw_decode` at `"benchmarkRows":[` → resolve string refs `$…:rows:N` from the first `"rows":[` array of dicts → map per spec (scores ×100 round 5; evals keyed by `datasetIndexName` in order frontiercode-v2.0, terminal-bench-v4, swe-atlas-qna; cost `mean.costUsd` round 5 or null; minutes `agentWallTimeSec/60`; tokensM `totalTokens/1e6`; display strings trimmed `%.5f`; effort suffix/`Default`/router rules; brand `modelCreators[0]` or `agentCreator` for routers) → assert ≥40 rows, every row has index + 3 evals → write temp + `os.replace`.
- [ ] **Step 2:** Run `python update_data.py`; expect printout `rows=79 routers=4` (counts may drift ±few as AA updates; <40 must abort).
- [ ] **Step 3:** Verify one known row: Claude Code / Claude Fable 5.2 / `Max (Default Fallback)` = index 55.73955, FrontierCode 43.60346, Terminal-Bench 63.13131, SWE-Atlas 60.48387, cost 44.2245, 129.46004 min, 24.03107M tokens (values as of probe; allow drift if AA updated) and `node --check data.js` passes.
- [ ] **Step 4:** Failure test: `AA_URL=https://example.com python update_data.py` → non-zero exit, `data.js` unchanged (compare hash before/after).
- [ ] **Step 5:** Commit `update_data.py`, `data.js`, spec, plan.

### Task 2: Rename to Codemark + `dataDate`

**Files:**
- Modify: `index.html` (title, header brand, `download="codemark.png"`)
- Modify: `app.js` (line 565 export credit → `Codemark … / " + dataDate`; line 290 footer date → `dataDate`)
- Modify: `README.md` (one line: name + auto-update note)

- [ ] **Step 1:** Apply the edits above; grep `Effort Plot|effort-plot|2026-12-26` in `index.html`/`app.js` → no hits except the intentional `Index v2.1` text.
- [ ] **Step 2:** `node --check app.js && node --check data.js` → OK. Open-check `index.html` loads `data.js` before `app.js` (already true) so `dataDate` exists.
- [ ] **Step 3:** Commit.

### Task 3: GitHub Actions + repo bootstrap

**Files:**
- Create: `.github/workflows/update-data.yml` — `schedule: cron "23 6 * * *"`, `workflow_dispatch`, `permissions: contents: write`, steps: checkout → setup-python 3.12 → `python update_data.py` → `git add data.js` → commit+push only if staged diff non-empty (`git diff --cached --quiet || …`).

- [ ] **Step 1:** Write workflow; `git init`, baseline commit of all files.
- [ ] **Step 2:** Tell user the 3 manual steps that need their GitHub login (create repo, push, enable Pages from `main`) — `gh` is not authenticated in this environment.
- [ ] **Step 3:** Commit workflow.
