"""Regenerate data.js from the public Artificial Analysis agent and model pages.

The page is server-rendered Next.js: the full leaderboard sits in its HTML as
embedded flight (RSC) JSON, so no API key or browser is needed. On any
parse/validation failure this exits non-zero and leaves data.js untouched.
"""
import json
import math
import os
import re
import sys
import tempfile
import urllib.request
from datetime import date

URL = os.environ.get("AA_URL", "https://artificialanalysis.ai/agents/coding-agents")
MODEL_URL = os.environ.get("AA_MODEL_URL", "https://artificialanalysis.ai/leaderboards/models")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.js")
EVAL_ORDER = ["frontiercode-v2.0", "terminal-bench-v4", "swe-atlas-qna"]


def r5(v):
    return None if v is None else round(v, 5)


def fmt(v):
    return ("%.5f" % v).rstrip("0").rstrip(".") or "0"


def fetch_blob(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    html = urllib.request.urlopen(req, timeout=60).read().decode("utf-8", "replace")
    return decode_flight(html)


def decode_flight(html):
    chunks = re.findall(r'self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)', html)
    if not chunks:
        raise ValueError("no flight chunks found (page structure changed?)")
    # The stream can split a JSON string or number at a chunk boundary.
    return "".join(json.loads(f'"{c}"') for c in chunks)


def parse_array_at(blob, marker):
    i = blob.find(marker)
    if i < 0:
        raise ValueError(f"marker not found: {marker}")
    arr, _ = json.JSONDecoder().raw_decode(blob[i + len(marker) - 1:])
    return arr


def resolve_rows(blob):
    bench = parse_array_at(blob, '"benchmarkRows":[')
    refs = [x for x in bench if isinstance(x, str)]
    rows = [x for x in bench if isinstance(x, dict)]
    ordered = list(bench)
    if refs:
        # The 9 best-effort rows live in an earlier "rows" array in the payload.
        best = None
        for m in re.finditer(r'"rows":\[', blob):
            try:
                cand, _ = json.JSONDecoder().raw_decode(blob[m.start() + 7:])
            except json.JSONDecodeError:
                continue
            if cand and all(isinstance(x, dict) and "agentName" in x for x in cand):
                best = cand
                break
        if best is None:
            raise ValueError("could not locate best-effort rows array")
        def resolve(ref):
            m = re.search(r":rows:(\d+)$", ref)
            if not m or int(m.group(1)) >= len(best):
                raise ValueError(f"unresolvable row ref: {ref}")
            return best[int(m.group(1))]

        rows = [resolve(x) if isinstance(x, str) else x for x in ordered]
    seen, out = set(), []
    for r in rows:  # keep benchmarkRows order, drop accidental duplicates
        key = r.get("id") or r.get("displayLabel")
        if key not in seen:
            seen.add(key)
            out.append(r)
    return out


def map_row(r):
    if r.get("indexScore") is None or len(r.get("evals") or []) != 3:
        raise ValueError(f"incomplete row: {r.get('displayLabel')}")
    evals = {e["datasetIndexName"]: e["mean"]["reward"] for e in r["evals"]}
    if any(evals.get(k) is None for k in EVAL_ORDER):
        raise ValueError(f"missing eval scores: {r.get('displayLabel')}")
    display_model = r["display"]["model"]
    if r.get("isRouter"):
        efforts = re.findall(r"\(([^)]*)\)", display_model)
        effort = " + ".join(e.strip().capitalize() for e in efforts) or "Combined"
        model = re.sub(r"\s*\([^)]*\)", "", display_model).strip()
        brand = (r.get("agentCreator") or {}).get("name")
    else:
        model_obj = r.get("model") or {}
        model = (model_obj.get("release") or {}).get("shortName") or re.sub(
            r"\s*\([^)]*\)$", "", display_model
        ).strip()
        suffix = model_obj.get("suffix") or ""
        effort = suffix.replace(", Default Fallback", " (Default Fallback)") or "Default"
        creators = r.get("modelCreators") or []
        brand = creators[0]["name"] if creators else (r.get("agentCreator") or {}).get("name")
    mean = r["mean"]
    minutes = r5(mean["agentWallTimeSec"] / 60)
    tokens_m = r5(mean["totalTokens"] / 1e6)
    row = [
        r["display"]["agent"],
        model,
        effort,
        r5(r["indexScore"] * 100),
        r5(evals["frontiercode-v2.0"] * 100),
        r5(evals["terminal-bench-v4"] * 100),
        r5(evals["swe-atlas-qna"] * 100),
        r5(mean.get("costUsd")),
        fmt(minutes) + "m",
        minutes,
        fmt(tokens_m) + "M",
        tokens_m,
    ]
    return row, brand, bool(r.get("isRouter"))


# Only explicitly recognized fractions are converted to points out of 100.
# Ratings, index scores and other raw values must keep their native scale.
RAW = {"aa-3d", "aa-briefcase", "code2video-aa", "deeprsi",
       "gdpval-aa-normalized", "tinkerbench-aa"}
FRACTIONS = set("""
aa-analyst-agent aa-calendarbench aa-inboxbench aime-2025 apex-agents-aa
artificial-analysis-long-context-reasoning atlas-finance-aa automationbench-aa
critpt critpt-v2-hard enterprise-ops-gym-aa frontiercode frontiercode-2-0
frontierphysics gdp-pdf gpqa-diamond harvey-lab-aa healthbench
healthbench-professional hle-diamond humanitys-last-exam ifbench itbench-aa
livecodebench mka mlcr-aa mmmu-pro omniscience-accuracy
omniscience-non-hallucination scicode tau2-bench tau3-banking
terminal-bench-science terminalbench-2-1 terminalbench-4-0 terminalbench-4-1
terminalbench-hard vials-aa
""".split())


def number(value, *, fraction=False, positive=False):
    if value is None:
        return None
    if (type(value) not in (float, int) or not math.isfinite(value)
            or (fraction and not 0 <= value <= 1) or (positive and value < 0)):
        raise ValueError(f"invalid numeric field: {value!r}")
    return r5(value * 100 if fraction else value)


def model_rows(blob):
    models = parse_array_at(blob, '"initialModels":[')
    seen, results = set(), []
    for model in models:
        name, creator = model["release"]["name"], model["modelCreatorName"]
        effort = (model.get("suffix") or "Default").replace(", Default Fallback", " (Default Fallback)")
        key = (name, effort)
        if not name or not creator or key in seen:
            raise ValueError(f"invalid or duplicate model: {key}")
        seen.add(key)
        scores = {k: number(v, fraction=k in FRACTIONS)
                  for k, v in model["scores"].items()
                  if v is not None and (k in RAW or k in FRACTIONS)}
        for field in ("intelligenceIndex", "omniscience"):
            if model.get(field) is not None:
                scores[field] = number(model[field])
        if scores:
            results.append(dict(
                name=name, creator=creator, effort=effort, scores=scores,
                output=number(model.get("price1mOutputTokens"), positive=True),
                input=number(model.get("price1mInputTokens"), positive=True),
                latency=number(model.get("timeToFirstToken"), positive=True),
                cost=number(model.get("intelligenceIndexCostPerTask"), positive=True),
            ))
    if (len(results) < 150 or sum("intelligenceIndex" in r["scores"] for r in results) < 40
            or sum(r["output"] is not None for r in results) < 60
            or len(set().union(*(r["scores"] for r in results))) < 20):
        raise ValueError("incomplete model leaderboard")
    return results


def main():
    today = date.today().isoformat()
    source_rows = resolve_rows(fetch_blob(URL))
    if len(source_rows) < 40:
        raise ValueError(f"only {len(source_rows)} rows parsed; refusing to write")
    brands, routers, rows = {}, [], []
    for r in source_rows:
        row, brand, is_router = map_row(r)
        rows.append(row)
        brands.setdefault(row[1], brand)
        if is_router and row[1] not in routers:
            routers.append(row[1])
    models = model_rows(fetch_blob(MODEL_URL))
    text = (
        f"// {URL} ({today})\n"
        f'const dataDate = "{today}";\n'
        f"const agentBrands = {json.dumps(brands, ensure_ascii=False, indent=2)};\n"
        f"const agentRouters = {json.dumps(routers, ensure_ascii=False)};\n"
        "const agentRows = [\n"
        + ",\n".join(json.dumps(r, ensure_ascii=False) for r in rows)
        + "\n];\n"
        + f"// {MODEL_URL} ({today})\nconst modelData = [\n"
        + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in models)
        + "\n];\n"
    )
    fd, tmp = tempfile.mkstemp(dir=os.path.dirname(OUT), suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(text)
        os.replace(tmp, OUT)
    except BaseException:
        if os.path.exists(tmp):
            os.unlink(tmp)
        raise
    print(f"agents={len(rows)} model configs={len(models)} date={today}")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"update_data failed: {e}", file=sys.stderr)
        sys.exit(1)
