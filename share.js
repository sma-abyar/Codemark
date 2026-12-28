// Public links point to the deployed site even when opened from a local file.
// Model names and efforts survive changes in the ordering of daily snapshots.
function comparisonUrl() {
  const base = location.protocol === "file:" || ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
    ? "https://sma-abyar.github.io/Codemark/" : location.origin + location.pathname;
  const p = new URLSearchParams({
    v: 1, bench: isModel ? benchmark : "agents", lang: fa ? "fa" : "en",
    score: boardView ? boardMetric : y,
  });
  if (!light) p.set("theme", "dark");
  if (boardView) {
    p.set("view", "board");
    p.set("sort", boardSortDir * boardSortCol);
    if (boardSearch) p.set("q", boardSearch);
    if (boardDetailIdx != null) p.set("detail", JSON.stringify(rows[boardDetailIdx].slice(0,3)));
  } else {
    p.set("x", x);
    p.set("mode", mode);
    p.set("flags", [showNames,linkLines,log,showPareto,classic].map(Number).join(""));
    if (zoom !== 1) p.set("zoom",[zoom,ox,oy].map(n=>Number(n.toFixed(5))).join(","));
    if (pin) p.set("focus",pin);
    for (const i of sel) {
      p.append("m", names[i]);
      const all = rows.filter(r=>idx(r)===i);
      if (all.some(r=>excluded.has(r))) {
        for (const r of all.filter(r=>!excluded.has(r))) p.append("only",JSON.stringify(r.slice(0,3)));
      }
    }
    p.set("colors",[...sel].map(i=>colorIds[i]).join(","));
  }
  return base + "#" + p;
}

function readComparison() {
  const p = new URLSearchParams(location.hash.slice(1));
  if (p.get("v") !== "1") return;
  const key = p.get("bench");
  if (key !== "agents" && !Object.hasOwn(modelMetrics,key)) return;
  if (key !== "agents" && !coverage[key]) return;
  isModel = key !== "agents";
  if (isModel) benchmark = key;
  loadRows();
  const choice = (key, valid, fallback) => {
    const n = Number(p.get(key));
    return p.has(key) && valid.includes(n) ? n : fallback;
  };
  fa = p.get("lang") !== "en";
  light = p.get("theme") !== "dark";
  boardView = p.get("view") === "board";
  y = choice("score",isModel ? [3] : boardView ? [3,4,5,6] : [3,4,5,6,7,9,11],3);
  boardMetric = boardSortCol = y < 7 ? y : 3;
  x = primaryAxis();
  if (boardView) {
    const col = Number(p.get("sort"));
    const valid = isModel ? [1,2,3,7,9,11,...(isIndex()?[12]:[])] : [1,2,boardMetric,7,9,11];
    if (valid.includes(Math.abs(col))) {
      boardSortDir = Math.sign(col);
      boardSortCol = Math.abs(col);
    }
    boardSearch = $("boardQuery").value = (p.get("q") || "").slice(0,500);
    const detail = rows.findIndex(r=>JSON.stringify(r.slice(0,3))===p.get("detail"));
    boardDetailIdx = detail < 0 ? null : detail;
    return;
  }
  mode = choice("mode",isModel ? [0,1,2] : [0,1,2,3],0);
  x = choice("x",[2,7,9,11,...(isIndex()?[12]:[])],primaryAxis());
  if (x === y && mode !== 3) x = 2;
  const flags = p.get("flags");
  if (/^[01]{5}$/.test(flags)) {
    [showNames,linkLines,log,showPareto,classic] = [...flags].map(c=>c==="1");
  }
  const pos = (p.get("zoom") || "").split(",").map(Number);
  if (pos.length===3 && pos[0]>=1 && pos[0]<=16 &&
      pos.slice(1).every(n=>n<=0 && n>=1-pos[0])) [zoom,ox,oy]=pos;
  const chosen = p.getAll("m");
  const only = new Map();
  for (const text of p.getAll("only")) {
    try {
      const row = JSON.parse(text);
      if (!Array.isArray(row) || row.length !== 3) continue;
      if (!only.has(row[1])) only.set(row[1], new Set());
      only.get(row[1]).add(text);
    } catch { /* Ignore incomplete parameters. */ }
  }
  const palette = (p.get("colors") || "").split(",").map(Number);
  sel.clear();
  excluded.clear();
  chosen.forEach((name,j)=>{
    const i = names.indexOf(name);
    if (i<0 || sel.has(i)) return;
    const variants = only.get(name);
    const matches = rows.filter(r=>idx(r)===i);
    if (variants) {
      for (const r of matches) if (!variants.has(JSON.stringify(r.slice(0,3)))) excluded.add(r);
      if (matches.every(r=>excluded.has(r))) return;
    }
    sel.add(i);
    const id = palette[j];
    if (Number.isInteger(id) && id>=0 && id<colors.length) {
      const other = colorIds.indexOf(id);
      if (other !== -1) colorIds[other] = colorIds[i];
      colorIds[i] = id;
    }
  });
  if (chosen.length !== sel.size) $("missing").hidden = false;
  if ([...sel].some(i=>brand(i)===p.get("focus"))) pin = p.get("focus");
}

async function copyComparison() {
  const field = $("shareUrl");
  field.select();
  try {
    await navigator.clipboard.writeText(field.value);
    $("shareStatus").textContent = t("لینک کپی شد","Link copied");
  } catch {
    $("shareStatus").textContent = t("لینک را از کادر بالا کپی کن","Copy the link from the field above");
  }
}

function openShare() {
  $("shareTitle").textContent = t("اشتراک‌گذاری مقایسه","Share comparison");
  $("copyUrl").textContent = t("کپی لینک","Copy link");
  $("shareUrl").value = comparisonUrl();
  $("shareStatus").textContent = "";
  $("shared").showModal();
  copyComparison();
}
