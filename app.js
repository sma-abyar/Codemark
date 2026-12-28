let isModel = false, benchmark = "intelligenceIndex";
let rows, names, brandsByName, routers, colorIds, levels, sel, excluded;
const selections = new Map(), customColors = new Map();
const isIndex = () => isModel && benchmark === "intelligenceIndex";
const primaryAxis = () => isIndex() ? 12 : 7;
const money = k => k === 7 || (isModel && (k === 9 || k === 12));
const sourceURL = () => "https://artificialanalysis.ai/" +
  (isModel ? "leaderboards/models" : "agents/coding-agents");
const escapeHTML = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const colors = [
    ["#4058de", "#92acff"], ["#e06723", "#ffab6d"],
    ["#018b78", "#50dac0"], ["#9650ce", "#c89cfb"],
    ["#d33e75", "#ff90bb"], ["#097fab", "#6ed4ff"],
    ["#71529d", "#b39ce4"], ["#466277", "#98b2bb"],
    ["#b22f47", "#ef8994"], ["#805841", "#c9ac95"],
    ["#267452", "#80c7a2"], ["#006c94", "#69c7e9"],
    ["#4849a2", "#a4a8f8"], ["#97460c", "#f7b466"],
    ["#375b24", "#91c47b"], ["#803080", "#de97de"],
    ["#753343", "#d6a4ad"], ["#17605a", "#97dfce"],
    ["#756c20", "#d6d478"], ["#293d69", "#aecbf2"],
    ["#ad2663", "#f58dbc"], ["#54463c", "#ddd0bb"],
    ["#477636", "#c4df99"], ["#673c89", "#d5b9fc"],
    ["#98322a", "#ffb6a8"], ["#35505a", "#c2d6dc"],
    ["#66577a", "#c1b2ce"], ["#895128", "#e7bb93"],
    ...Array.from({ length: Math.max(agentRows.length, modelData.length) }, (_, i) => {
      const hue = (i * 137.5 + 15) % 360;
      return [`hsl(${hue} 52% 36%)`, `hsl(${hue} 56% 74%)`];
    }),
  ],
  $ = (id) => document.getElementById(id),
  t = (a, b) => (fa ? a : b),
  idx = (r) => names.indexOf(r[1]),
  level = (r) => r[2].split(" (")[0],
  selected = () => rows.filter(r => sel.has(idx(r)) && !excluded.has(r)),
  hasCostAxis = () => money(x) || (mode !== 3 && money(y)),
  plottedRows = () => selected().filter(r => r[x] != null && (mode === 3 || r[y] != null)),
  fmt = (v, k) =>
    v == null ? "—" : money(k)
      ? "$" + (+v).toFixed(+v < 0.1 ? 4 : 2)
      : !isModel && k == 11
        ? +Number(v).toFixed(2) + "M"
        : String(+Number(v).toFixed(2));
let fa = true,
  y = 3,
  x = 7,
  points = [],
  metrics,
  axes;

const digits = (v) =>
  fa
    ? String(v)
        .replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d])
        .replace(/(\d|[۰-۹])\./g, "$1٫")
    : String(v);
const levelName = l => {
  const values = {Low:"کم", Medium:"متوسط", High:"زیاد", Xhigh:"خیلی زیاد", Max:"حداکثر",
    "High + Max":"زیاد + حداکثر", Combined:"ترکیبی", Default:"نامشخص",
    Reasoning:"با استدلال", "Non-reasoning":"بدون استدلال", Minimal:"حداقلی"};
  return fa ? values[l] || l : l === "Default" ? "Unspecified" : l;
};
let light = true,
  classic = true,
  mode = 0,
  showNames = true,
  linkLines = true,
  showPareto = true,
  log = true,
  hot = "",
  pin = "",
  zoom = 1,
  ox = 0,
  oy = 0,
  drag = null,
  views = [],
  hover = null;
let boardView = false,
  boardMetric = 3,
  boardSortCol = 3,
  boardSortDir = -1,
  boardSearch = "",
  boardDetailIdx = null;
const brand = (i) => brandsByName[names[i]],
  swatch = (id) => colors[id][light ? 0 : 1],
  cl = (i) => swatch(colorIds[i]);


function loadRows() {
  // Keep the chart's agent column positions. Model price and latency axes
  // have their own units. Column 12 applies only to the Intelligence Index.
  rows = isModel ? modelData.filter(m => m.scores[benchmark] != null)
    .map(m => [m.creator, m.name, m.effort, m.scores[benchmark],
      null, null, null, m.output, null, m.input, null, m.latency, m.cost]) : agentRows;
  brandsByName = isModel ? Object.fromEntries(rows.map(r => [r[1], r[0]])) : agentBrands;
  routers = isModel ? [] : agentRouters;
  names = [...new Set(rows.map(r => r[1]))];
  const order = ["Non-reasoning", "Minimal", "Low", "Medium", "High", "Xhigh", "Max", "Reasoning"];
  levels = [...new Set([...order, ...rows.map(level)])];
  const key = isModel ? benchmark : "agents";
  if (!selections.has(key)) {
    const defaults = ["GPT-6.3 Astra", "Claude Sonnet 5.6", "Claude Opus 5.6", "Gemini 4 Neon", "GPT-6.2 Sol"];
    const ranked = rows.filter(r => r[primaryAxis()] != null).sort((a,b) => b[3] - a[3]);
    const options = new Set(ranked.map(r => r[1]));
    const initial = [...new Set([...defaults.filter(n => options.has(n)), ...options, ...names])].slice(0,4);
    selections.set(key, {sel:new Set(initial.map(n => names.indexOf(n))), excluded:new Set(),
      rows});
  }
  ({sel, excluded, rows} = selections.get(key));
  const colorOrder = [...sel, ...names.map((_,i) => i).filter(i => !sel.has(i))];
  if (!customColors.has(key)) customColors.set(key, names.map((_,i) => colorOrder.indexOf(i)));
  colorIds = customColors.get(key);
}
let agentMetric = 3;
function switchSource(models, key = benchmark) {
  if (isModel === models && key === benchmark) return;
  $("missing").hidden = true;
  if (!isModel) agentMetric = boardMetric;
  isModel = models;
  benchmark = key;
  loadRows();
  boardDetailIdx = null;
  boardSearch = $("boardQuery").value = "";
  boardMetric = boardSortCol = y = models ? 3 : agentMetric;
  boardSortDir = -1;
  mode = 0;
  x = primaryAxis();
  linkLines = true;
  hot = pin = "";
  reset();
  render();
}
function showBoard(on) {
  boardView = on;
  boardDetailIdx = null;
  hot = pin = "";
  reset();
  render();
}
function pickColor(i) {
  $("colorTitle").textContent = names[i];
  $("colorGrid").replaceChildren(...colors.slice(0, Math.max(names.length, 28)).map((_, id) => {
    const button = document.createElement("button");
    const other = colorIds.indexOf(id);
    const swap = other >= 0 && other !== i;
    button.style.backgroundColor = swatch(id);
    button.title = swap ? t("تعویض با ", "Swap with ") + names[other] : swatch(id);
    button.setAttribute("aria-label", button.title);
    button.setAttribute("aria-pressed", id === colorIds[i]);
    button.onclick = () => {
      if (swap) colorIds[other] = colorIds[i];
      colorIds[i] = id;
      $("palette").close();
      const scroll = $("models").scrollTop;
      render();
      $("models").scrollTop = scroll;
      $("models").querySelector("#color-" + i).focus({preventScroll: true});
    };
    return button;
  }));
  $("colorHint").textContent = t(
    "با انتخاب رنگ یک مدل دیگر، رنگ دو مدل جابه‌جا می‌شود.",
    "Choosing another model’s color swaps the two colors.",
  );
  $("palette").showModal();
}
function reset() {
  zoom = 1;
  ox = oy = 0;
  hover = null;
  $("tip").hidden = true;
}
function change(m) {
  mode = m;
  reset();
  if (!m) {
    x = primaryAxis();
    if (y >= 7) y = 3;
    log = true;
  } else if (m == 1) x = 2;
  else if (m == 2) {
    if (y == 7) y = 3;
    x = primaryAxis();
    linkLines = false;
  }
  if (m != 2) linkLines = true;
  render();
}
function highlight(b) {
  hot = b;
  paint();
}
function paint() {
  let b = hot || pin;
  document.querySelectorAll("[data-b]").forEach((n) => {
    n.classList.toggle("muted", !!b && b != n.dataset.b);
    n.classList.toggle("focus", b == n.dataset.b);
  });
  draw();
}
function group(b) {
  let ids = names.map((n, i) => i).filter((i) => brand(i) == b);
  if (pin === b) pin = "";
  else {
    pin = b;
    ids.forEach((i) => setModel(i, true));
  }
  hot = "";
  reset();
  render();
}

function setButton(id, glyph, label, active, iconOnly=false) {
  const button = $(id);
  button.innerHTML = icon(glyph) + (iconOnly ? "" : `<span>${label}</span>`);
  button.setAttribute("aria-label", label);
  if (active != null) button.setAttribute("aria-pressed", active);
  if (iconOnly) button.title = label;
}
function toggleLayout() {
  classic = !classic;
  render();
}
function chooseBenchmark(key) {
  if (isModel) switchSource(true, key);
  else if (boardView) boardTab(+key);
  else setY(+key);
}
function quickBenchmarks() {
  const current = isModel ? benchmark : String(boardView ? boardMetric : y);
  const keys = isModel
    ? ["intelligenceIndex","gpqa-diamond","humanitys-last-exam","livecodebench","omniscience","aime-2025","mmmu-pro"].filter(k => coverage[k])
    : ["3","4","5","6",...(!boardView ? ["7","9","11"] : [])];
  if (!keys.includes(current)) keys.unshift(current);
  $("shortcuts").hidden = boardView && boardDetailIdx !== null;
  $("quick").replaceChildren(...keys.map(k=>{
    const item = document.createElement("button");
    item.textContent = isModel ? modelMetrics[k] : metrics[k];
    item.setAttribute("aria-pressed",k === current && (boardView || mode !== 3));
    item.onclick = () => chooseBenchmark(k);
    return item;
  }));
  const active = $("quick").querySelector('[aria-pressed=true]');
  if (active) {
    const panel = $("quick").getBoundingClientRect();
    const rect = active.getBoundingClientRect();
    if (rect.left < panel.left) $("quick").scrollLeft += rect.left - panel.left;
    if (rect.right > panel.right) $("quick").scrollLeft += rect.right - panel.right;
  }
}
function renderBenchmarks() {
  const query = $("benchQuery").value.toLowerCase().trim().replace(/[^\p{L}\p{N}]/gu,"");
  const groups = isModel ? catalog : [
    ["بنچ‌مارک‌ها", "Benchmarks", Object.fromEntries([3,4,5,6].map(k => [k, metrics[k]]))],
    ...(!boardView ? [["مصرف منابع", "Resources", Object.fromEntries([7,9,11].map(k => [k, metrics[k]]))]] : []),
  ];
  const current = isModel ? benchmark : String(boardView ? boardMetric : y);
  const list = $("benchList");
  list.replaceChildren();
  for (const [faName,enName,group] of groups) {
    const title = t(faName,enName);
    const matches = Object.entries(group).filter(([key,name]) =>
      (!isModel || coverage[key]) &&
      [key,name,title].some(v => v.toLowerCase().replace(/[^\p{L}\p{N}]/gu,"").includes(query)));
    if (!matches.length) continue;
    const h = document.createElement("h3");
    h.textContent = title;
    list.append(h);
    for (const [key,label] of matches) {
      const button = document.createElement("button");
      button.innerHTML = `<bdi>${label}</bdi><small>${digits(isModel ? coverage[key] : rows.length)} ${t("پیکربندی","configs")}</small>`;
      button.setAttribute("aria-pressed",key===current);
      button.onclick = () => {
        $("benchmarks").close();
        chooseBenchmark(key);
      };
      list.append(button);
    }
  }
  if (!list.children.length) list.textContent = t("آزمونی پیدا نشد", "No benchmarks found");
}
function toolsUI() {
  document.body.classList.toggle("light", light);
  document.body.classList.toggle("classic", classic);
  setButton("layout",classic?"layout":"wide", classic?t("نمای کناری","Side panel"):t("نمای عریض","Wide chart"),null,true);
  setButton("share","link",t("اشتراک","Share"));
  setButton("browse","search",t("همهٔ آزمون‌ها","All benchmarks"));
  $("browse").title = t("جست‌وجو با کلید /","Press / to search");
  $("missing").textContent = t("بعضی مدل‌های این لینک دیگر در داده‌ها نیستند.","Some linked models are no longer in the data.");
  quickBenchmarks();
  setButton("theme",light?"moon":"sun",light?t("حالت تیره","Dark mode"):t("حالت روشن","Light mode"),null,true);
  setButton("lang","globe",t("English","فارسی"));
  setButton("help","book",t("راهنما","Guide"));
  setButton("agents","code",t("ایجنت‌های کدنویسی","Coding agents"),!isModel);
  setButton("llms","box",t("مدل‌های زبانی","Language models"),isModel);
  setButton("chartView","chart",t("نمودار","Chart"),!boardView);
  setButton("viewToggle","board",t("رتبه‌بندی","Leaderboard"),boardView);
  setButton("save","save",t("خروجی PNG","Export PNG"));
  setButton("home","reset",t("بازنشانی","Reset"),null,true);
  setButton("pick","plus",t("انتخاب مدل","Select models"));
  setButton("why","info",t("راهنمای نمودار","Chart guide"),null,true);
  setButton("view","table",t("جدول داده‌ها","Data table"));
  $("minus").setAttribute("aria-label",t("کوچک‌نمایی","Zoom out"));
  $("plus").setAttribute("aria-label",t("بزرگ‌نمایی","Zoom in"));
  $("modes").innerHTML = [
    t("امتیاز و هزینه", "Score vs cost"),
    t("روند تلاش", "Effort trends"),
    t("پراکندگی", "Scatter"),
    ...(!isModel ? [t("سه آزمون", "Small multiples")] : []),
  ].map((n,i) => `<button aria-pressed="${mode===i}" onclick="change(${i})">${icon(["chart","trend","scatter","multi"][i])}${n}</button>`).join("");
  const canLog = hasCostAxis() && !plottedRows().some(r => r[money(x) ? x : y] === 0);
  $("opts").innerHTML = ["showNames", "linkLines", "log", "showPareto"]
    .map((k, i) =>
      (i == 2 && !canLog) || (i == 3 && x == 2)
        ? ""
        : "<label><input type=checkbox " +
          ([showNames, linkLines, log, showPareto][i] ? "checked" : "") +
          ' onchange="' +
          k +
          '=this.checked;reset();render()">' +
          [
            t("نام مدل‌ها", "Model names"),
            t("اتصال نقاط", "Connect points"),
            t("هزینه لگاریتمی", "Log cost"),
            '<span class="frontier">' + t("مرز پارتو", "Pareto frontier") + "</span>",
          ][i] +
          "</label>",
    )
    .join("");

  $("axisLabel").textContent = t("محور افقی", "Horizontal axis");
  $("brandTitle").textContent = t("افزودن همهٔ مدل‌های یک سازنده", "Add all models by creator");
  $("metricLabel").textContent = t("بنچ‌مارک", "Benchmark");
  $("benchTitle").textContent = t("انتخاب بنچ‌مارک", "Select benchmark");
  $("benchQuery").placeholder = t("جست‌وجوی بنچ‌مارک", "Search benchmarks");
  $("metric").innerHTML = `<bdi>${mode===3 ? t("سه آزمون","Three benchmarks") : metrics[y]}</bdi>${icon("down")}`;
  $("seriesTitle").innerHTML = t("مدل‌ها","Models") + ` <small>${digits(sel.size)}</small>`;
}
function scale(f, u = 0.5, v = 0.5) {
  let z = Math.min(16, Math.max(1, f * zoom));
  ox = Math.max(1 - z, Math.min(0, u - ((u - ox) * z) / zoom));
  oy = Math.max(1 - z, Math.min(0, v - ((v - oy) * z) / zoom));
  zoom = z;
  $("tip").hidden = true;
  hover = null;
  draw();
}

function render() {
  applyView();
  document.documentElement.dir = fa ? "rtl" : "ltr";
  document.documentElement.lang = fa ? "fa" : "en";
  metrics = isModel ? {3: modelMetrics[benchmark]} : {
    3: t("امتیاز کلی", "Coding Agent Index"),
    4: "FrontierCode-AA 2.0",
    5: "Terminal-Bench 4.1",
    6: "SWE-Atlas-QnA-AA",
    7: t("هزینه", "Cost"),
    9: t("زمان", "Time"),
    11: t("توکن", "Tokens"),
  };
  axes = {
    2: t("سطح تلاش مدل", "Reasoning effort"),
    ...(isModel ? {
      7: t("دلار / میلیون توکن خروجی","USD / 1M output tokens"),
      9: t("دلار / میلیون توکن ورودی","USD / 1M input tokens"),
      11: t("اولین توکن (ثانیه)","First token (s)"),
      ...(isIndex() ? {12:t("هزینهٔ هر تسک (دلار)","Cost per task (USD)")} : {}),
    } : {
      7: t("هزینهٔ هر تسک (دلار)", "Cost per task (USD)"),
      9: t("زمان هر تسک (دقیقه)", "Runtime per task (min)"),
      11: t("میلیون توکن در هر تسک", "Million tokens per task"),
    }),
  };
  const subject = isModel ? t("مدل‌های زبانی","language models") : t("ایجنت‌های کدنویسی","coding agents");
  $("title").textContent = (boardView ? t("رتبه‌بندی ","Leaderboard for ") : t("مقایسهٔ ","Compare ")) + subject;
  document.title = "Codemark | " + $("title").textContent;
  $("meta").innerHTML = `<span>${digits(names.length)} ${t("مدل","models")}</span><span>${digits(rows.length)} ${t("پیکربندی","configurations")}</span><span>${icon("date")}${t("به‌روزرسانی","Updated")} <bdi dir="ltr">${digits(dataDate)}</bdi></span>`;
  $("chartTitle").innerHTML = `<bdi>${mode === 3 ? t("سه آزمون","Three benchmarks") : metrics[y]}</bdi> ${t("بر اساس","by")} ${axes[x]}`;
  $("plot").setAttribute("aria-label",$("chartTitle").textContent);
  $("axis").innerHTML = Object.keys(axes).filter(k => mode === 3 || k != y)
    .map(k => `<option value="${k}" ${x == k ? "selected" : ""}>${axes[k]}</option>`).join("");
  const activeRows = selected();
  const omitted = activeRows.length - plottedRows().length;
  $("unit").textContent = (mode === 3 || y < 7 ? t("امتیاز بالاتر بهتر است", "Higher is better") :
    axes[y] + t(" · کمتر بهتر است", " · Lower is better")) +
    (omitted ? t(` · ${digits(omitted)} پیکربندی برای این محور داده ندارد`, ` · ${omitted} configurations missing axis data`) : "");
  $("legend").innerHTML = [...sel].map(i => {
    const variants = activeRows.filter(r => idx(r) === i);
    const title = escapeHTML(names[i]), creator = escapeHTML(brand(i));
    const label = t("حذف ", "Remove ") + title;
    return `<div data-b="${creator}" onpointerenter="highlight(this.dataset.b)" onpointerleave="highlight('')">
      <button class="remove" aria-label="${label}" onclick="toggleModel(${i})">${icon("close")}</button>
      <button class="seriesName" onclick="openD('panel',${i})">
        <i style="background:${cl(i)}"></i><span>${title}<small>${creator} · <bdi>${digits(variants.length)} ${t("پیکربندی","configs")}</bdi></small></span>
      </button></div>`;
  }).join("");
  $("foot").href = sourceURL();
  $("foot").innerHTML = "Artificial Analysis / " + (isModel ? "Model Leaderboard" : "Coding Agent Index") + icon("external");
  $("count").textContent = t("جدول داده‌ها", "Data table") + " · " + digits(selected().length);
  $("gt").textContent = t("راهنمای بنچ‌مارک‌ها", "Benchmark guide");
  $("mt").textContent = t("انتخاب مدل‌ها", "Select models") + " · " + digits(selected().length) + " / " + digits(rows.length);
  $("done").textContent = t("تأیید", "Done");
  $("copy").innerHTML = (isModel ?
    `<h3>${metrics[3]}</h3><p>${t(
      "هر نقطه یک پیکربندی از یک مدل است. فقط نتایج ثبت‌شده برای آزمون انتخابی نمایش داده می‌شوند. امتیازهای کسری از ۱۰۰ نمایش داده شده‌اند و شاخص‌ها و رتبه‌های خام مقیاس اصلی خود را دارند. امتیازها را در یک آزمون با هم مقایسه کن.",
      "Each point represents a configuration with a published result. Fractional scores are shown out of 100. Indices and ratings keep their original scale. Compare scores within the same benchmark."
    )}</p><p>${t(
      "قیمت ورودی و خروجی به ازای یک میلیون توکن است. هزینهٔ هر تسک فقط برای شاخص هوش گزارش می‌شود. در صورت وجود قیمت صفر، محور هزینه خطی است.",
      "Input and output prices are per million tokens. Per-task cost is specific to the Intelligence Index. Prices use a linear scale when zero is present."
    )}</p>` :
    [
      t(
        "میانگین سه آزمون زیر با وزن برابر است. اختلاف یک امتیاز در این شاخص لزوماً به معنی یک درصد تغییر در تعداد تسک‌های موفق نیست.",
        "Equally weighted average of the three benchmarks below. One index point does not necessarily mean one percentage point of task success.",
      ),
      t(
        "توانایی ایجاد تغییر در یک پروژهٔ نرم‌افزاری را می‌سنجد. مثلاً وقتی برای اضافه کردن یک قابلیت باید چند بخش مرتبط از کد تغییر کنند، این آزمون به کار نزدیک‌تر است.",
        "Assesses software changes in a repository, such as implementing a feature that spans multiple files.",
      ),
      t(
        "توانایی انجام کارهای چندمرحله‌ای در ترمینال را می‌سنجد. مثلاً مدل باید خطای ساخت پروژه را پیدا کند، آن را رفع کند و نتیجه را با اجرای دستورها بررسی کند.",
        "Measures multi-step work in a terminal, such as diagnosing a build failure, fixing it and checking the result.",
      ),
      t(
        "درک کد و ارتباط میان فایل‌ها را با سؤال‌هایی دربارهٔ مخزن می‌سنجد. مثلاً یک داده از کجا وارد برنامه می‌شود و کدام تابع آن را تغییر می‌دهد؟",
        "Tests repository understanding through questions about code, such as tracing how data moves between functions.",
      ),
    ]
      .map((p, i) => "<h3>" + metrics[i + 3] + "</h3><p>" + p + "</p>")
      .join("") +
    "<hr><p>" +
    t(
      "هزینه، زمان و توکن برای هر تسک گزارش شده‌اند. هزینهٔ دلاری معادل مصرف سهمیهٔ اشتراک نیست. برای بررسی اثر Effort، مدل و محیط اجرا را ثابت نگه دار.",
      "Cost, time and tokens are per task. Dollar cost does not measure subscription quota. Keep the model and harness fixed when comparing effort levels.",
    ) +
    "</p>") + "<h3>" + t("مرز پارتو", "Pareto frontier") + "</h3><p>" +
    t("خط‌چین، بهترین ترکیب‌های امتیاز و مصرف منابع را بین نقاط انتخابی نشان می‌دهد. برای محور سطح تلاش، مرز رسم نمی‌شود.",
      "The dashed frontier connects configurations with the best trade-offs among visible results. It is unavailable on the effort axis.") +
    "</p><p>" + t("با چرخ ماوس بزرگ‌نمایی کن و برای جابه‌جایی بکش. برای افزودن گروهی مدل‌ها، در پنجرهٔ انتخاب مدل یک سازنده را انتخاب کن.",
      "Scroll to zoom and drag to pan. Use the creator list in the model picker to add a group.") +
    `</p><a href="${sourceURL()}" target="_blank" rel="noopener">Artificial Analysis ↗</a>`;
  $("save").disabled = !plottedRows().length;
  toolsUI();
  if ($("panel").open) renderModels();
  if (boardView) {
    if (boardDetailIdx == null) renderBoard();
    else renderBoardDetail();
  } else paint();
}

function openD(id, model) {
  if (id === "benchmarks") {
    $("benchQuery").value = "";
    renderBenchmarks();
    $("benchList").scrollTop = 0;
  }
  if (id === "tableBox") {
    const keys = isModel ? [0,1,2,3,7,9,11,...(isIndex()?[12]:[])] : [0,1,2,3,4,5,6,7,9,11];
    const headings = {0:isModel?t("سازنده","Creator"):t("ایجنت","Agent"),1:t("مدل","Model"),...metrics,...axes};
    $("grid").innerHTML = '<table dir="ltr"><thead><tr>' + keys.map(k=>`<th>${headings[k]}</th>`).join("") +
      '</tr></thead><tbody>' + selected().map(r => '<tr>' + keys.map(k=>`<td>${escapeHTML(r[k] ?? "—")}</td>`).join("") + '</tr>').join("") + '</tbody></table>';
  }
  if (id === "panel") {
    $("query").value = model == null ? "" : names[model];
    $("scope").value = "all";
    $("brandMenu").open = false;
    $("brands").replaceChildren(...[...new Set(names.map((_,i)=>brand(i)))].sort().map(b => {
      const button = document.createElement("button");
      button.textContent = b;
      button.onclick = () => { $("panel").close(); group(b); };
      return button;
    }));
    renderModels();
    $("models").scrollTop = 0;
  }
  $(id).showModal();
}
function setModel(i, on) {
  on ? sel.add(i) : sel.delete(i);
  rows.filter(r => idx(r) === i).forEach(r => excluded.delete(r));
}
function updateSelection() {
  pin = hot = "";
  reset();
  const scroll = $("models").scrollTop;
  const focus = document.activeElement.id;
  render();
  $("models").scrollTop = scroll;
  if (focus) $(focus)?.focus({ preventScroll: true });
}
function toggleModel(i) {
  setModel(i, !sel.has(i));
  updateSelection();
}
function setVariant(r, on) {
  const i = idx(r);
  if (!sel.has(i)) {
    rows.filter(v => idx(v) === i).forEach(v => excluded.add(v));
    sel.add(i);
  }
  on ? excluded.delete(r) : excluded.add(r);
  if (!selected().some(v => idx(v) === i)) sel.delete(i);
}
function renderModels() {
  const query = $("query"), scope = $("scope");
  query.placeholder = isModel ? t("جست‌وجوی مدل یا سازنده","Search model or creator") :
    t("جست‌وجوی مدل، سازنده یا ایجنت", "Search model, creator or agent");
  scope.options[2].hidden = isModel;
  const terms = query.value.toLowerCase().trim().split(/\s+/);
  const active = new Set(selected());
  const labels = [t("همه", "All"), t("انتخاب‌شده", "Selected"), "Router", t("دارای قیمت", "Priced")];
  labels.forEach((v,i) => scope.options[i].textContent = v);
  const results = rows.filter(r => {
    const haystack = [r[0],r[1],r[2],brand(idx(r)),levelName(level(r))].join(" ").toLowerCase();
    return terms.every(q => haystack.includes(q)) &&
      [true, active.has(r), routers.includes(r[1]), r[primaryAxis()] != null][scope.selectedIndex];
  });
  $("addMatches").textContent = t("انتخاب نتایج", "Select results") + " (" + digits(results.length) + ")";
  $("clearMatches").textContent = t("حذف از انتخاب", "Deselect results");
  for (const [id,on] of [["addMatches",true],["clearMatches",false]]) {
    $(id).disabled = !results.length;
    $(id).onclick = () => {
      results.forEach(r => setVariant(r,on));
      updateSelection();
    };
  }
  const list = $("models");
  list.replaceChildren();
  if (!results.length) list.textContent = t("نتیجه‌ای پیدا نشد", "No matches");
  const groups = [...new Set(results.map(r => r[0]))].sort();
  for (const agent of groups) {
    const heading = document.createElement("h3");
    heading.textContent = agent;
    list.append(heading);
    const ids = [...new Set(results.filter(r => r[0] === agent).map(idx))];
    for (const i of ids) {
      const variants = results.filter(r => r[0] === agent && idx(r) === i).sort((a,b) => levels.indexOf(level(a))-levels.indexOf(level(b)));
      const count = variants.filter(r => active.has(r)).length;
      const item = document.createElement("div");
      item.style.setProperty("--c", cl(i));
      item.className = "modelItem";
      item.innerHTML = '<div class="modelRow"><label><input type="checkbox"><span></span></label><button class="colorButton"></button></div><div class="efforts"></div>';
      const check = item.querySelector("input");
      check.id = "model-" + i;
      check.checked = count === variants.length;
      check.indeterminate = count > 0 && !check.checked;
      check.onchange = () => {
        variants.forEach(r => setVariant(r,check.checked));
        updateSelection();
      };
      item.querySelector("span").textContent = names[i];
      const color = item.querySelector("button");
      color.id = "color-" + i;
      color.textContent = t("رنگ", "Color");
      color.onclick = () => pickColor(i);
      for (const r of variants) {
        const button = document.createElement("button");
        button.id = "effort-" + rows.indexOf(r);
        button.textContent = levelName(level(r));
        button.setAttribute("aria-pressed",active.has(r));
        button.onclick = () => {
          setVariant(r,!active.has(r));
          updateSelection();
        };
        item.lastChild.append(button);
      }
      const note = document.createElement("small");
      note.textContent = brand(i) + (variants[0][2].includes("Fallback") ? " · Default Fallback" : "") + (routers.includes(names[i]) ? " · Router" : "") +
        (variants[0][primaryAxis()] == null ? t(" · بدون قیمت", " · No price") : "");
      item.lastChild.append(note);
      list.append(item);
    }
  }
}
function applyView() {
  const detail = boardView && boardDetailIdx != null;
  $("boardDetail").hidden = !detail;
  $("leaderboard").hidden = !boardView || detail;
  $("chartCard").hidden = boardView;
  $("view").hidden = boardView;
  $("save").hidden = boardView;
}
function boardRows() {
  const terms = boardSearch.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const list = rows.filter((r) =>
    terms.every((q) =>
      [r[0], r[1], r[2], brand(idx(r))].join(" ").toLowerCase().includes(q),
    ),
  );
  list.sort((a, b) => {
    const va = a[boardSortCol],
      vb = b[boardSortCol];
    if (va == null || vb == null) return va == null ? (vb == null ? 0 : 1) : -1;
    return (typeof va === "string" ? va.localeCompare(vb) : va - vb) * boardSortDir;
  });
  return list;
}

function boardTab(k) {
  boardMetric = boardSortCol = y = k;
  if (mode === 3) mode = 0;
  boardSortDir = -1;
  render();
}
function boardSort(col) {
  if (col == null) {
    boardSortCol = boardMetric;
    boardSortDir = -1;
  } else if (col === boardSortCol) boardSortDir *= -1;
  else {
    boardSortCol = col;
    boardSortDir = col < 3 || col >= 7 ? 1 : -1;
  }
  renderBoard();
}
function boardOpen(i) {
  boardDetailIdx = i;
  if (typeof scrollTo === "function") scrollTo(0, 0);
  render();
}
function boardBack() {
  boardDetailIdx = null;
  render();
}
function renderBoard() {
  $("boardQuery").placeholder = isModel ? t("جست‌وجوی مدل یا سازنده","Search model or creator") : t(
    "جست‌وجوی مدل، برند یا ایجنت",
    "Search model, brand or agent",
  );

  $("boardMetric").innerHTML = `<bdi>${metrics[boardMetric]}</bdi>${icon("down")}`;
  const costKey = primaryAxis();
  const pareto = new Set(paretoFront(rows.filter(r => r[costKey] != null),costKey,boardMetric));
  const cols = [
    ["#", null],
    [t("مدل", "Model"), 1],
    [t("سطح تلاش", "Effort"), 2],
    [metrics[boardMetric], boardMetric],
    ...(isModel ? [7,9,11,...(isIndex()?[12]:[])].map(k=>[axes[k],k]) : [
      [t("هزینه/تسک", "Cost per task"), 7],
      [t("زمان/تسک", "Time per task"), 9],
      [t("توکن/تسک", "Tokens per task"), 11],
    ]),
  ];
  const head = cols.map(([label,col]) => {
    const arrow = col === boardSortCol ? boardSortDir < 0 ? " ↓" : " ↑" : "";
    return `<th><button onclick="boardSort(${col})">${label}${arrow}</button></th>`;
  }).join("");
  const list = boardRows();
  const scores = rows.map(r => r[boardMetric]);
  const min = Math.min(0,...scores), range = Math.max(...scores) - min || 1;
  const body = list.map(r => {
    const idxRow = rows.indexOf(r);
    const rank = 1 + scores.filter(score => score > r[boardMetric]).length;
    const effort = escapeHTML(r[2] === "Default" ? levelName(r[2]) : r[2]);
    const detail = [brand(idx(r)),...(!isModel?[r[0]]:[]),...(routers.includes(r[1])?["Router"]:[])];
    return `<tr onclick="boardOpen(${idxRow})">
      <td class="rank">${digits(rank)}</td>
      <td><button class="modelLink"><i class="chip" style="background:${cl(idx(r))}"></i>${escapeHTML(r[1])}</button>
      <small>${detail.map(escapeHTML).join(" · ")}<span class="compactEffort"> · ${effort}</span> ${pareto.has(r) ? `<span class="frontierBadge"> · ${t("مرز پارتو","Pareto")}</span>` : ""}</small></td>
      <td>${effort}</td>
      <td class="scoreCell"><span class="scoreBar"><i style="width:${100*(r[boardMetric]-min)/range}%;background:${cl(idx(r))}"></i></span><b>${digits(fmt(r[boardMetric],boardMetric))}</b></td>
      ${cols.slice(4).map(([,k])=>`<td>${digits(fmt(r[k],k))}${!isModel && k === 9 ? t(" دقیقه"," min") : ""}</td>`).join("")}</tr>`;
  }).join("");
  $("boardTable").innerHTML = `<thead><tr>${head}</tr></thead><tbody>${body ||
    `<tr><td colspan="${cols.length}">${t("نتیجه‌ای پیدا نشد","No matches")}</td></tr>`}</tbody>`;
  $("boardHint").textContent = digits(list.length) + "/" + digits(rows.length) + " · " +
    t("برای مشاهدهٔ جزئیات روی ردیف کلیک کن", "Click a row to view model details");
}
function renderBoardDetail() {
  const r = rows[boardDetailIdx];
  const cards = [];
  if (isModel) {
    const model = modelData.find(m => m.name === r[1] && m.effort === r[2]);
    for (const [k,name] of Object.entries(modelMetrics)) {
      if (model.scores[k] == null) continue;
      cards.push([name,model.scores[k],modelData.map(m=>m.scores[k]).filter(n=>n!=null),k===benchmark]);
    }
  } else {
    for (const k of [3,4,5,6]) cards.push([metrics[k],r[k],rows.map(m=>m[k]),k===boardMetric]);
  }
  const variants = rows.filter(v=>v[1]===r[1]).sort((a,b)=>b[boardMetric]-a[boardMetric]);
  $("boardDetail").innerHTML = `
    <button class="done" onclick="boardBack()">${t("→ بازگشت به رتبه‌بندی","← Back to leaderboard")}</button>
    <h2 dir="ltr">${escapeHTML(r[1])}</h2>
    <p class="dim" dir="ltr">${escapeHTML(r[0])} · ${escapeHTML(r[2])}</p>
    <div class="detailMeta">${Object.keys(axes).filter(k=>k!=2).map(k=>
      `<span>${axes[k]} <b dir="ltr">${digits(fmt(r[k],+k))}</b></span>`).join("")}</div>
    <div class="detailCards">${cards.sort((a,b)=>b[3]-a[3]).map(([name,value,values,active])=>
      `<div class="dcard${active?" active":""}"><small>${name}</small>
      <b dir="ltr">${digits(fmt(value,3))}</b><small>${t("رتبه","Rank")} ${digits(values.filter(v=>v>value).length+1)} / ${digits(values.length)}</small></div>`).join("")}</div>
    <h3>${t("پیکربندی‌های این مدل","Model configurations")} · ${metrics[boardMetric]}</h3>
    <div dir="ltr">${variants.map(v=>
      `<button class="variantRow${v===r?" active":""}" onclick="boardOpen(${rows.indexOf(v)})">
      <span>${escapeHTML(v[0])} · ${escapeHTML(v[2])}</span><b>${digits(fmt(v[boardMetric],boardMetric))}</b></button>`).join("")}</div>`;
}
function setY(k) {
  reset();
  y = k;
  if (k < 7) {
    boardMetric = boardSortCol = k;
    boardSortDir = -1;
  }
  if (y == x) x = 2;
  mode = x == 2 ? 1 : x == primaryAxis() && y < 7 ? 0 : 2;
  render();
}
$("axis").onchange = (e) => {
  reset();
  x = +e.target.value;
  if (mode != 3) mode = x == 2 ? 1 : x == primaryAxis() && y < 7 ? 0 : 2;
  render();
};
$("lang").onclick = () => {
  fa = !fa;
  render();
};
// Numeric X axes are all resources. At equal X, consider the best Y first.
function paretoFront(rows, xKey, yKey) {
  const objective = (r) => (yKey < 7 ? 1 : -1) * Number(r[yKey]);
  const sorted = [...rows].sort(
    (a, b) => a[xKey] - b[xKey] || objective(b) - objective(a),
  );
  let best = -Infinity;
  return sorted.filter((row) => {
    if (objective(row) <= best) return false;
    best = objective(row);
    return true;
  });
}

function draw(out = false) {
  if (!out && boardView) return;
  const theme = getComputedStyle(document.body);
  const bg = theme.getPropertyValue("--paper").trim(),
    ink = theme.color,
    muted = theme.getPropertyValue("--muted").trim(),
    grid = theme.getPropertyValue("--grid").trim(),
    frontier = showPareto && x != 2;
  if (!out) {
    views = [];
    $("plot").style.height = mode == 3 ? "990px" : "";
  }
  let c = out ? document.createElement("canvas") : $("plot"),
    w = out ? 1200 : c.clientWidth,
    h = out ? +$("format").value * 0.75 : c.clientHeight,
    s = out ? 4/3 : devicePixelRatio,
    top = 0,
    a = plottedRows();
  c.width = Math.round(w * s);
  c.height = Math.round(h * s);
  let g = c.getContext("2d");
  g.scale(s, s);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, c.height / s);
  function txt(
    v,
    X,
    Y,
    size = 13,
    color = muted,
    align = "center",
    bold = false,
    max = w,
  ) {
    g.font = (bold ? "bold " : "") + size + "px Manrope, Vazir";
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(v, X, Y, max);
  }
  function dot(X, Y, r, color) {
    g.beginPath();
    g.arc(X, Y, r, 0, 7);
    g.fillStyle = color;
    g.fill();
  }
  if (out) {
    top = frameExport(g,w,h,a,theme,txt,dot);
    h -= top + 64;
  } else points = [];
  if (!a.length)
    return txt(sel.size ? t("برای این محور داده‌ای نیست", "No data for this axis.") : t("یک مدل انتخاب کن", "Select a model"), w / 2, h / 2, 18);
  g.translate(0, top);
  let keys = mode == 3 ? [4, 5, 6] : [y],
    hh = h / keys.length;
  for (let [ki, k] of keys.entries()) {
    g.save();
    g.translate(0, ki * hh);
    let L = out ? 104 : w < 500 ? 38 : 54,
      R = w - (out ? 72 : w < 500 ? 25 : 35),
      T = mode == 3 ? 58 : 32,
      B = hh - (w < 500 ? 61 : 49),
      W = R - L,
      H = B - T,
      F = out ? 19 : w < 500 ? 10 : 13,
      lv = levels.filter((v, i) => (!isModel && i >= 2 && i <= 6) || a.some((r) => level(r) == v));
    if (mode == 3) txt(metrics[k], L, 25, F + 3, ink, "left", true);
    if (!out) views.push({ L, T: T + ki * hh, W, H, k });
    function domain(key, count) {
      if (key == 2)
        return {
          f: (r) => lv.length === 1 ? 0.5 : lv.indexOf(level(r)) / (lv.length - 1),
          ticks: lv.map((l, i) => [lv.length === 1 ? 0.5 : i / (lv.length - 1), levelName(l)]),
        };
      let vals = a.map((r) => +r[key]),
        lo = Math.min(...vals),
        hi = Math.max(...vals),
        lg = log && money(key) && lo > 0;
      if (lg) {
        let l = Math.log10(lo) - 0.09,
          u = Math.log10(hi) + 0.09;
        if (u - l < 0.65) {
          l -= 0.28;
          u += 0.28;
        }
        let ticks = [];
        if (zoom > 2)
          for (let z = 0; z <= 5; z++) {
            let q = key == x ? (z / 5 - ox) / zoom : 1 - (z / 5 - oy) / zoom;
            ticks.push([
              q,
              digits("$" + +(10 ** (l + q * (u - l))).toPrecision(3)),
              0,
            ]);
          }
        for (let p = Math.floor(l); p <= Math.ceil(u); p++)
          for (let m of [1, 1.5, 2, 3, 4, 5, 6, 7, 8, 9]) {
            let v = m * 10 ** p;
            ticks.push([
              (Math.log10(v) - l) / (u - l),
              digits("$" + +v.toPrecision(4)),
              [1, 2, 5].includes(m) ? 0 : 1,
            ]);
          }
        return {
          f: (r) => (Math.log10(+r[key]) - l) / (u - l),
          ticks: ticks.sort((a, b) => a[2] - b[2]),
        };
      }
      let span = Math.max(hi - lo, Math.abs(hi) * 0.12, 0.001),
        low = lo < 0 ? lo - span * 0.1 : Math.max(0, lo - span * 0.1),
        high = hi + span * 0.1;
      let raw = (high - low) / count / zoom,
        m = 10 ** Math.floor(Math.log10(raw)),
        step = ([1, 2, 2.5, 5, 10].find((v) => v * m >= raw) || 10) * m,
        ticks = [];
      for (let j = Math.ceil(low / step); j * step <= high; j++)
        ticks.push([
          (j * step - low) / (high - low),
          digits((money(key) ? "$" : "") + +(j * step).toFixed(5)),
        ]);
      return { f: (r) => (+r[key] - low) / (high - low), ticks };
    }
    let sx = domain(x, Math.max(3, Math.floor(W / 95))),
      sy = domain(k, 7),
      X = (u) => L + W * (ox + zoom * u),
      Y = (v) => T + H * (oy + zoom * (1 - v));
    for (let horiz of [true, false]) {
      let seen = [];
      for (let [q, val] of (horiz ? sx : sy).ticks) {
        let p = horiz ? X(q) : Y(q);
        if (
          p < (horiz ? L : T) - 0.1 ||
          p > (horiz ? R : B) + 0.1 ||
          seen.some(
            (v) => Math.abs(p - v) < (horiz ? (x == 2 ? 1 : F * 4.8) : F * 2.7),
          )
        )
          continue;
        seen.push(p);
        g.fillStyle = grid;
        if (horiz) {
          g.save();
          g.globalAlpha = 0.68;
          g.fillRect(p, T, 1, H);
          g.restore();
          g.save();
          g.translate(p, B + 26);
          if (w < 500) g.rotate(-0.53);
          txt(val, 0, 0, F, muted, "center", false, x === 2 ? Math.min(W / lv.length + 10, 106) : w);
          g.restore();
        } else {
          g.fillRect(L, p, W, 1);
          txt(val, L - 10, p + 4, F, muted, "right", false, L - 12);
        }
      }
    }
    let segments = [],
      plotted = [],
      visible = [],
      active = out ? "" : hot || pin;
    g.save();
    g.beginPath();
    g.rect(L - 8, T - 9, W + 16, H + 18);
    g.clip();
    for (let i of [...sel].sort(
      (a, b) => Number(brand(a) == active) - Number(brand(b) == active),
    )) {
      let arr = a
        .filter((r) => idx(r) == i)
        .sort((a, b) => levels.indexOf(level(a)) - levels.indexOf(level(b)))
        .map((r) => ({ r, i, k, X: X(sx.f(r)), Y: Y(sy.f(r)) }));
      let dim = active && brand(i) != active;
      if (linkLines && arr.length > 1) {
        for (let j = 1; j < arr.length; j++)
          segments.push([arr[j - 1], arr[j]]);
        g.beginPath();
        arr.forEach((p) => g.lineTo(p.X, p.Y));
        g.strokeStyle = cl(i);
        g.lineWidth = out ? 4 : active && !dim ? 4 : 2.8;
        g.globalAlpha = dim ? 0.12 : 0.94;
        g.lineJoin = "round";
        g.stroke();
      }
      plotted.push(...arr);
    }
    if (frontier) {
      const path = paretoFront(a, x, k).map((r) => ({
        X: X(sx.f(r)), Y: Y(sy.f(r)),
      }));
      g.save();
      g.globalAlpha = 1;
      g.beginPath();
      path.forEach((p, j) => {
        if (j) segments.push([path[j - 1], p]);
        g.lineTo(p.X, p.Y);
      });
      g.setLineDash(out ? [12, 8] : [7, 5]);
      g.strokeStyle = bg;
      g.lineWidth = out ? 6 : 4;
      g.stroke();
      g.strokeStyle = ink;
      g.lineWidth = out ? 3 : 2;
      g.stroke();
      g.setLineDash([]);
      for (const p of path) {
        g.beginPath();
        g.arc(p.X, p.Y, out ? 12 : 9, 0, 2 * Math.PI);
        g.stroke();
      }
      g.restore();
    }
    for (const p of plotted) {
      const { i } = p;
      const dim = active && brand(i) != active;
      if (p.X < L - 0.1 || p.X > R + 0.1 || p.Y < T - 0.1 || p.Y > B + 0.1)
        continue;
      let rad = out ? 8 : active && !dim ? 7 : 5.7;
      g.globalAlpha = dim ? 0.18 : 1;
      dot(p.X, p.Y, rad + 1.6, bg);
      dot(p.X, p.Y, rad, cl(i));
      if (classic) dot(p.X, p.Y, rad * 0.43, bg);

      visible.push(p);
      if (!out) points.push({ ...p, Y: p.Y + ki * hh });
    }
    g.restore();
    let boxes = visible.map((p) => [p.X - 8, p.Y - 8, p.X + 8, p.Y + 8]),
      tagged = new Set();
    function label(p, name) {
      let size = F + (name ? 1 : 0),
        score = digits(fmt(p.r[k], k)),
        v = name ? names[p.i] + (compact ? "  ·  " + score : "") : score;
      g.font = "bold " + size + "px Manrope,Vazir";
      let width = Math.min(W - 8, g.measureText(v).width + 14),
        height = size + 9;
      for (let strict of [true, false])
        for (let d of name ? [0, 22, -22, 44, -44, 67, -67, 90, -90] : [0])
          for (let [dx, dy] of [
            [-width / 2, -height - 10],
            [-width / 2, 10],
            [13, -height / 2],
            [-width - 13, -height / 2],
          ]) {
            let l = Math.max(L, Math.min(R - width, p.X + dx)),
              t = p.Y + dy + d,
              r = l + width,
              b = t + height;
            if (
              t < T - 23 ||
              b > B + 14 ||
              boxes.some(
                ([a, c, e, f]) =>
                  l < e + 2 && r > a - 2 && t < f + 2 && b > c - 2,
              )
            )
              continue;
            if (
              strict &&
              segments.some(([a, c]) => {
                let start = Math.max(l, Math.min(a.X, c.X)),
                  end = Math.min(r, Math.max(a.X, c.X));
                if (end < start) return false;
                let line = (z) =>
                  a.Y + ((c.Y - a.Y) * (z - a.X)) / (c.X - a.X || 0.001);
                return (
                  Math.max(line(start), line(end)) >= t &&
                  Math.min(line(start), line(end)) <= b
                );
              })
            )
              continue;
            boxes.push([l, t, r, b]);
            if (name) {
              g.strokeStyle = cl(p.i);
              g.lineWidth = 1;
              g.beginPath();
              g.moveTo(p.X, p.Y);
              g.lineTo(Math.max(l, Math.min(r, p.X)), t + height / 2);
              g.stroke();
            }
            g.fillStyle = bg;
            g.fillRect(l, t, width, height);
            txt(
              v,
              l + width / 2,
              t + height / 2 + size * 0.35,
              size,
              cl(p.i),
              "center",
              true,
              width - 8,
            );
            return true;
          }
    }
    let eligible = visible.filter((p) => !active || brand(p.i) == active);
    // Keep exports legible at feed size, especially for dense effort curves.
    const compact = out && eligible.length > 8;
    const order = compact
      ? [...eligible].sort((a,b) => (k<7 ? 1 : -1)*(b.r[k]-a.r[k]))
      : [...eligible].sort((a,b) => b.X - a.X);
    if (showNames)
      for (let p of order)
        if (!tagged.has(p.i) && label(p, true)) tagged.add(p.i);
    if (!compact && sel.size <= 4 && w > 480 && (!out || mode !== 3))
      for (const p of order) label(p, false);
    g.restore();
  }
  return c;
}
let canvas = $("plot");
function hit(e) {
  let view = views.find(
    (v) => e.offsetY >= v.T - 15 && e.offsetY <= v.T + v.H + 15,
  );
  if (!view) return;
  return {
    u: (e.offsetX - view.L) / view.W,
    v: (e.offsetY - view.T) / view.H,
    ...view,
  };
}
canvas.onwheel = (e) => {
  let v = hit(e);
  if (!v || v.u < 0 || v.u > 1) return;
  e.preventDefault();
  scale(e.deltaY < 0 ? 1.2 : 1 / 1.2, v.u, v.v);
};
canvas.onpointerdown = (e) => {
  let v = hit(e);
  if (!v) return;
  canvas.setPointerCapture(e.pointerId);
  drag = { ...v, x: e.clientX, y: e.clientY, ox, oy };
};
canvas.onpointermove = (e) => {
  if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4) {
    drag.moved = true;
    ox = Math.max(
      1 - zoom,
      Math.min(0, drag.ox + (e.clientX - drag.x) / drag.W),
    );
    oy = Math.max(
      1 - zoom,
      Math.min(0, drag.oy + (e.clientY - drag.y) / drag.H),
    );
    $("tip").hidden = true;
    draw();
    return;
  }
  let el = $("tip"),
    q = points
      .filter((p) => Math.hypot(p.X - e.offsetX, p.Y - e.offsetY) < 13)
      .sort(
        (a, b) =>
          Math.hypot(a.X - e.offsetX, a.Y - e.offsetY) -
          Math.hypot(b.X - e.offsetX, b.Y - e.offsetY),
      );
  hover = q[0];
  let b = hover ? brand(hover.i) : "";
  if (b != hot) highlight(b);
  el.hidden = !q.length;
  el.innerHTML = q
    .map(
      ({ r, k }) =>
        "<b>" +
        escapeHTML(r[1]) +
        " · " +
        escapeHTML(levelName(r[2])) +
        "</b><br>" +
        (axes[k] || metrics[k]) +
        " " +
        fmt(r[k], k) +
        " · " +
        (x === 2 ? (isModel ? axes[7] : metrics[k === 7 ? 3 : 7]) + " " + fmt(r[k === 7 ? 3 : 7], k === 7 ? 3 : 7) : axes[x] + " " + fmt(r[x], x)),
    )
    .join("<hr>");
  el.style.left =
    Math.max(0, Math.min(innerWidth - el.offsetWidth - 6, e.clientX + 16)) +
    "px";
  el.style.top =
    Math.max(0, Math.min(innerHeight - el.offsetHeight - 6, e.clientY + 12)) +
    "px";
};
canvas.onpointerup = (e) => {
  if (drag && !drag.moved) {
    let p = points.find(
      (p) => Math.hypot(p.X - e.offsetX, p.Y - e.offsetY) < 12,
    );
    pin = p && pin != brand(p.i) ? brand(p.i) : "";
    hot = "";
    paint();
  }
  drag = null;
};
canvas.onpointercancel = () => (drag = null);
canvas.onpointerleave = () => {
  $("tip").hidden = true;
  highlight("");
};
canvas.ondblclick = () => {
  pin = "";
  reset();
  paint();
};
$("save").onclick = previewPng;
$("format").onchange = refreshPng;
$("caption").oninput = refreshPng;
$("copyPng").onclick = copyImage;
$("share").onclick = openShare;
$("copyUrl").onclick = copyComparison;
document.addEventListener("keydown", e => {
  if (e.key !== "/" || e.ctrlKey || e.altKey || e.metaKey || document.querySelector("dialog[open]") ||
      e.target.matches("input,textarea,select") || boardDetailIdx != null) return;
  e.preventDefault();
  openD("benchmarks");
});
loadRows();
readComparison();
window.addEventListener("hashchange", () => location.reload());
render();
document.fonts.onloadingdone = () => draw();
document.fonts.ready.then(() => draw());
new ResizeObserver(() => draw()).observe($("plot"));
