const names = [...new Set(rows.map((r) => r[1]))],
  // Each pair keeps the same hue in light and dark mode.
  colors = [
    ["#225aa5", "#89b9fa"], ["#924374", "#d495bb"],
    ["#60751e", "#b4c777"], ["#b7451c", "#ff9972"],
    ["#007778", "#71caca"], ["#936611", "#dabb74"],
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
    ...Array.from({ length: Math.max(0, names.length - 28) }, (_, i) => {
      const hue = (i * 137.5 + 15) % 360;
      return [`hsl(${hue} 46% 32%)`, `hsl(${hue} 48% 74%)`];
    }),
  ],
  colorIds = names.map((_, i) => i % colors.length),
  levels = ["Low", "Medium", "High", "Xhigh", "Max", "High + Max", "Combined", "Default"],
  sel = new Set([0, 2, 3]),
  $ = (id) => document.getElementById(id),
  t = (a, b) => (fa ? a : b),
  idx = (r) => names.indexOf(r[1]),
  level = (r) => r[2].split(" (")[0],
  excluded = new Set(),
  selected = () => rows.filter((r) => sel.has(idx(r)) && !excluded.has(r)),
  hasCostAxis = () => x === 7 || (mode !== 3 && y === 7),
  plottedRows = () => selected().filter(r => !hasCostAxis() || r[7] != null),
  fmt = (v, k) =>
    v == null ? "—" : k == 7
      ? "$" + (+v).toFixed(+v < 0.1 ? 4 : 2)
      : k == 11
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
const levelName = (l) =>
  fa
    ? ["کم", "متوسط", "زیاد", "خیلی زیاد", "حداکثر", "زیاد + حداکثر", "ترکیبی", "نامشخص"][
        levels.indexOf(l)
      ]
    : l === "Default" ? "Unspecified" : l;
let light = true,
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

function pickColor(i) {
  $("colorTitle").textContent = names[i];
  $("colorGrid").replaceChildren(...colors.map((_, id) => {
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
    x = 7;
    if (y >= 7) y = 3;
    log = true;
  } else if (m == 1) x = 2;
  else if (m == 2) {
    if (y == 7) y = 3;
    x = 7;
    linkLines = false;
  }
  if (m != 2) linkLines = true;
  render();
}
function highlight(b) {
  hot = b;
  paint();
}
function previewBrand(b) {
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
function toolsUI() {
  document.body.classList.toggle("light", light);
  $("theme").textContent = light
    ? t("☾ تیره", "☾ Dark")
    : t("☀ روشن", "☀ Light");
  $("modes").innerHTML = [
    t("امتیاز و هزینه", "Score vs cost"),
    t("روند تلاش", "Effort trends"),
    t("پراکندگی", "Scatter"),
    t("سه آزمون", "Small multiples"),
  ]
    .map(
      (n, i) =>
        '<button class="' +
        (mode == i ? "active" : "") +
        '" onclick="change(' +
        i +
        ')">' +
        n +
        "</button>",
    )
    .join("");
  $("brands").innerHTML = [...new Set(names.map((_, i) => brand(i)))]
    .map(
      (b) =>
        '<button data-b="' +
        b +
        '" onpointerenter="previewBrand(this.dataset.b)" onpointerleave="highlight(\'\')" onclick="group(this.dataset.b)">' +
        b +
        "</button>",
    )
    .join("");
  $("opts").innerHTML = ["showNames", "linkLines", "log", "showPareto"]
    .map((k, i) =>
      (i == 2 && x != 7 && (mode == 3 || y != 7)) || (i == 3 && x == 2)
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
  $("hint2").textContent = t(
    "برای زوم از چرخ ماوس یا ± استفاده کن. برای جابه‌جایی بکش. کلیک روی برند، همهٔ مدل‌هاش رو اضافه و برجسته می‌کنه.",
    "Scroll or use ± to zoom. Drag to pan. Click a brand to add and highlight its models.",
  );
  $("axis").setAttribute("aria-label", t("محور افقی", "X axis"));
  if (mode == 3 && !boardView)
    $("title").textContent =
      t("مقایسهٔ سه بنچمارک", "Benchmark comparison") + " · " + axes[x];
  $("home").textContent = t("بازنشانی", "Reset");
  $("brandTitle").textContent = t("برندها", "Brands");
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
  metrics = {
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
    7: t("هزینه (دلار)", "Cost (USD)"),
    9: t("زمان اجرای ایجنت (دقیقه)", "Agent runtime (min)"),
    11: t("توکن (میلیون)", "Tokens (millions)"),
  };
  $("lang").textContent = t("English", "فارسی");
  $("viewToggle").textContent = boardView
    ? t("نمودار", "Chart")
    : t("لیدربورد", "Leaderboard");
  $("export").textContent = t("خروجی PNG", "Export PNG");
  $("pick").textContent = t("＋ انتخاب مدل", "＋ Models");
  renderModels();
  $("pick").textContent += " (" + digits(selected().length) + "/" + digits(rows.length) + ")";
  $("title").textContent = boardView
    ? t("لیدربورد ایجنت‌های کدنویسی", "Coding Agent Leaderboard")
    : metrics[y] + " " + t("بر اساس ", "by ") + axes[x];
  $("tabs").innerHTML = [3, 4, 5, 6, 7, 9, 11]
    .map((k) => {
      const current = mode == 3 ? k >= 4 && k <= 6 : y == k;
      return `<button class="${current ? "active" : ""}" aria-pressed="${current}" onclick="setY(${k})"><bdi>${metrics[k]}</bdi></button>`;
    })
    .join("");
  $("axis").innerHTML = Object.keys(axes)
    .filter((k) => mode == 3 || k != y)
    .map(
      (k) =>
        "<option value=" +
        k +
        " " +
        (x == k ? "selected" : "") +
        ">" +
        t("محور افقی · ", "X axis · ") +
        axes[k] +
        "</option>",
    )
    .join("");
  $("unit").textContent =
    mode == 3 || y < 7
      ? t("امتیاز بالاتر بهتر است", "Higher is better")
      : axes[y] + t(" برای هر تسک · کمتر بهتر است", " per task · Lower is better");
  if (log && hasCostAxis())
    $("unit").textContent += t(" · هزینه به مقیاس لگاریتمی", " · Log cost axis");
  if (selected().length !== plottedRows().length)
    $("unit").textContent += t(" · مدل بدون قیمت نمایش داده نمی‌شود", " · Models without pricing omitted");
  $("legend").innerHTML = [...sel]
    .map(
      (i) =>
        '<button data-b="' +
        brand(i) +
        '" onpointerenter="highlight(this.dataset.b)" onpointerleave="highlight(&quot;&quot;)" onclick="toggleModel(' +
        i +
        ')"><i style="background:' +
        cl(i) +
        '"></i>' +
        names[i] +
        "</button>",
    )
    .join("");
  $("foot").textContent =
    dataDate +
    " · Artificial Analysis / Coding Agent Index v2.1";
  $("count").textContent =
    t("مشاهده جدول", "View table") + " · " + digits(selected().length);
  $("help").textContent = $("gt").textContent = t(
    "راهنمای بنچمارک‌ها",
    "Benchmark guide",
  );
  $("why").textContent = t(
    "این معیار چی رو می‌سنجه؟",
    "What does this measure?",
  );
  $("mt").textContent =
    t("انتخاب مدل‌ها", "Select models") + " · " + digits(selected().length) + " / " + digits(rows.length);
  $("done").textContent = t("تأیید", "Done");
  $("view").textContent = t("جدول داده‌ها", "Data table") + "  ↗";
  $("copy").innerHTML =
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
    "</p><h3>" + t("مرز پارتو", "Pareto frontier") + "</h3><p>" +
    t(
      "خط‌چین بهترین گزینه‌ها را بین مدل‌های انتخاب‌شده به هم وصل می‌کند. هیچ گزینهٔ دیگری در هر دو محور به همان خوبی یا بهتر و در دست‌کم یک محور بهتر نیست. امتیاز بیشتر و هزینه، زمان و توکن کمتر بهتر است. برای محور دسته‌ای سطح تلاش، مرز رسم نمی‌شود.",
      "The dashed line connects selected configurations for which no alternative is at least as good on both axes and better on one. Higher scores and lower cost, time and token use are better. The categorical effort axis has no frontier.",
    ) +
    '</p><a href="https://artificialanalysis.ai/agents/coding-agents" target="_blank" rel="noopener">Artificial Analysis ↗</a>';
  $("grid").innerHTML =
    "<table dir=ltr>" +
    [
      [
        "Agent / Harness",
        "Model",
        "Reasoning Effort",
        "Coding Agent Index",
        "FrontierCode-AA 2.0",
        "Terminal-Bench 4.1",
        "SWE-Atlas-QnA-AA",
        "Cost per Task (USD)",
        "Time per Task (as displayed)",
        "Time per Task (minutes)",
        "Tokens per Task (as displayed)",
        "Tokens per Task (millions)",
      ],
      ...selected(),
    ]
      .map(
        (r, i) =>
          "<tr>" +
          r
            .map((v, k) =>
              i
                ? "<td>" + (v == null ? "—" : k == 2 && v === "Default" ? "Unspecified" : v) + "</td>"
                : "<th>" + v + "</th>",
            )
            .join("") +
          "</tr>",
      )
      .join("") +
    "</table>";
  $("save").disabled = !plottedRows().length;
  toolsUI();
  renderBoard();
  renderBoardDetail();
  if (!boardView) paint();
}
function openD(id) {
  if (id === "panel") {
    $("query").value = "";
    $("scope").value = "all";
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
  query.placeholder = t("جست‌وجوی مدل، سازنده یا ایجنت", "Search model, creator or agent");
  const terms = query.value.toLowerCase().trim().split(/\s+/);
  const active = new Set(selected());
  const labels = [t("همه", "All"), t("انتخاب‌شده", "Selected"), "Router", t("دارای قیمت", "Priced")];
  labels.forEach((v,i) => scope.options[i].textContent = v);
  const results = rows.filter(r => {
    const haystack = [r[0],r[1],r[2],brand(idx(r)),levelName(level(r))].join(" ").toLowerCase();
    return terms.every(q => haystack.includes(q)) &&
      [true, active.has(r), routers.includes(r[1]), r[7] != null][scope.selectedIndex];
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
      const variants = results.filter(r => idx(r) === i).sort((a,b) => levels.indexOf(level(a))-levels.indexOf(level(b)));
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
        (variants[0][7] == null ? t(" · بدون قیمت", " · No price") : "");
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
  $("modes").hidden = boardView;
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
  boardMetric = k;
  boardSortCol = k;
  boardSortDir = -1;
  renderBoard();
}
function boardSort(col) {
  if (col == null) {
    boardSortCol = boardMetric;
    boardSortDir = -1;
  } else if (col === boardSortCol) boardSortDir *= -1;
  else {
    boardSortCol = col;
    boardSortDir = col < 3 || col === 7 || col === 9 || col === 11 ? 1 : -1;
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
  $("boardQuery").placeholder = t(
    "جست‌وجوی مدل، برند یا ایجنت",
    "Search model, brand or agent",
  );
  $("boardTabs").innerHTML = [3, 4, 5, 6]
    .map(
      (k) =>
        `<button class="${k === boardMetric ? "active" : ""}" aria-pressed="${k === boardMetric}" onclick="boardTab(${k})">${metrics[k]}</button>`,
    )
    .join("");
  const pareto = new Set(paretoFront(rows.filter((r) => r[7] != null), 7, 3));
  const cols = [
    ["#", null],
    [t("مدل", "Model"), 1],
    [t("سطح تلاش", "Effort"), 2],
    [metrics[boardMetric], boardMetric],
    [t("هزینه/تسک", "Cost per task"), 7],
    [t("زمان/تسک", "Time per task"), 9],
    [t("توکن/تسک", "Tokens per task"), 11],
  ];
  const head = cols
    .map(([label, col]) => {
      const arrow =
        col !== null && col === boardSortCol
          ? boardSortDir < 0
            ? " ↓"
            : " ↑"
          : "";
      const cls = col === 9 ? "col-time" : col === 11 ? "col-tokens" : "";
      return `<th${cls ? ` class="${cls}"` : ""} onclick="boardSort(${col})">${label}${arrow}</th>`;
    })
    .join("");
  const list = boardRows();
  const maxScore = Math.max(...rows.map((r) => r[boardMetric]));
  const body = list
    .map(
      (r, i) =>
        `<tr onclick="boardOpen(${rows.indexOf(r)})">` +
        `<td class="rank r${i < 3 ? i + 1 : ""}">${digits(i + 1)}</td>` +
        `<td><i class="chip" style="background:${cl(idx(r))}"></i><b>${r[1]}</b><small>${brand(idx(r))} · ${r[0]}${pareto.has(r) ? ` · <span class="frontierBadge">${t("مرز پارتو", "Pareto frontier")}</span>` : ""}${routers.includes(r[1]) ? ` · ${t("روتر", "Router")}` : ""}</small></td>` +
        `<td>${r[2] === "Default" ? t("نامشخص", "Unspecified") : r[2]}</td>` +
        `<td class="scoreCell"><span class="scoreBar"><i style="width:${((r[boardMetric] / maxScore) * 100).toFixed(1)}%;background:${cl(idx(r))}"></i></span><b>${digits(fmt(r[boardMetric], boardMetric))}</b></td>` +
        `<td>${r[7] == null ? "—" : digits(fmt(r[7], 7))}</td>` +
        `<td class="col-time">${digits(fmt(r[9], 9))} ${t("دقیقه", "min")}</td>` +
        `<td class="col-tokens">${digits(fmt(r[11], 11))}</td></tr>`,
    )
    .join("");
  $("boardTable").innerHTML =
    `<thead><tr>${head}</tr></thead><tbody>` +
    (body || `<tr><td colspan="8">${t("نتیجه‌ای پیدا نشد", "No matches")}</td></tr>`) +
    `</tbody>`;
  $("boardHint").textContent =
    digits(list.length) +
    "/" +
    digits(rows.length) +
    " · " +
    t("کلیک روی ردیف: مشاهده جزئیات مدل", "Click a row to view model details");
}
function renderBoardDetail() {
  const el = $("boardDetail");
  if (boardDetailIdx == null || rows[boardDetailIdx] == null) {
    el.innerHTML = "";
    return;
  }
  const r = rows[boardDetailIdx];
  $("title").textContent = r[1];
  const rankBy = (k) => [...rows].sort((a, b) => b[k] - a[k]).indexOf(r) + 1;
  const pareto = paretoFront(rows.filter((x) => x[7] != null), 7, 3).includes(r);
  const cards = [3, 4, 5, 6]
    .map(
      (k) =>
        `<div class="dcard${k === boardMetric ? " active" : ""}"><small>${metrics[k]}</small><b>${digits(fmt(r[k], k))}</b><small>${t("رتبه", "Rank")} ${digits(rankBy(k))} / ${digits(rows.length)}</small></div>`,
    )
    .join("");
  const effortText = r[2] === "Default" ? t("نامشخص", "Unspecified") : r[2];
  const summary = t(
    `کانفیگ «${r[0]}» با مدل «${r[1]}» و سطح تلاش «${effortText}» در شاخص کلی امتیاز ${digits(fmt(r[3], 3))} دارد و رتبه‌اش ${digits(rankBy(3))} از ${digits(rows.length)} کانفیگ است.${r[7] == null ? " برای این کانفیگ قیمت دلاری ثبت نشده است." : ` هزینه‌اش به‌ازای هر تسک ${digits(fmt(r[7], 7))} دلار است.`}`,
    `This configuration (${r[0]} + ${r[1]}, effort ${effortText}) scores ${fmt(r[3], 3)} on the Coding Agent Index, ranking ${rankBy(3)} of ${rows.length}.${r[7] == null ? " No dollar price is recorded for it." : ` It costs ${fmt(r[7], 7)} per task.`}`,
  );
  const variants = rows
    .map((x, i) => [x, i])
    .filter(([x]) => x[1] === r[1])
    .sort((a, b) => b[0][3] - a[0][3])
    .map(
      ([x, i]) =>
        `<button class="variantRow${i === boardDetailIdx ? " active" : ""}" onclick="boardOpen(${i})"><span>${x[0]} · ${x[2] === "Default" ? t("نامشخص", "Unspecified") : x[2]}</span><span><b>${digits(fmt(x[3], 3))}</b> · ${x[7] == null ? "—" : digits(fmt(x[7], 7))}</span></button>`,
    )
    .join("");
  el.innerHTML =
    `<button class="done" onclick="boardBack()">${t("→ بازگشت به لیدربورد", "← Back to leaderboard")}</button>` +
    `<h2 dir="ltr">${r[1]}</h2>` +
    `<p class="dim" dir="ltr">${brand(idx(r))} · ${r[0]} · ${effortText}${pareto ? ` · <span class="frontierBadge">${t("مرز پارتو", "Pareto frontier")}</span>` : ""}${routers.includes(r[1]) ? ` · ${t("روتر", "Router")}` : ""}</p>` +
    `<p>${summary}</p>` +
    `<div class="detailCards">${cards}</div>` +
    `<div class="detailMeta">` +
    `<span>${t("هزینه/تسک", "Cost per task")}: <b>${r[7] == null ? "—" : digits(fmt(r[7], 7))}</b></span>` +
    `<span>${t("زمان/تسک", "Time per task")}: <b>${digits(fmt(r[9], 9))} ${t("دقیقه", "min")}</b></span>` +
    `<span>${t("توکن/تسک", "Tokens per task")}: <b>${digits(fmt(r[11], 11))}</b></span>` +
    `</div>` +
    `<button onclick="openD('guide')">${t("راهنمای بنچمارک‌ها", "Benchmark guide")}</button>` +
    `<h3>${t("همه کانفیگ‌های این مدل", "All configurations of this model")}</h3>` +
    `<div dir="ltr">${variants}</div>`;
}
function setY(k) {
  reset();
  y = k;
  if (y == x) x = 2;
  mode = x == 2 ? 1 : x == 7 && y < 7 ? 0 : 2;
  render();
}
$("axis").onchange = (e) => {
  reset();
  x = +e.target.value;
  if (mode != 3) mode = x == 2 ? 1 : x == 7 && y < 7 ? 0 : 2;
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
    h = out ? (mode == 3 ? 1380 : 635) : c.clientHeight,
    s = out ? 2 : devicePixelRatio,
    top = out ? 135 + Math.ceil(sel.size / 2) * 32 : 0,
    a = plottedRows();
  c.width = w * s;
  c.height = (h + top + (out ? 75 : 0)) * s;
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
    g.direction = fa ? "rtl" : "ltr";
    txt($("title").textContent, 600, 56, 35, ink, "center", true, 1120);
    txt($("unit").textContent + (frontier ? t(" · خط‌چین مرز پارتو", " · Dashed Pareto frontier") : ""), 600, 95, 20);
    g.direction = "ltr";
    [...sel].filter(i => a.some(r => idx(r) === i)).forEach((i, j) => {
      let X = 65 + (j % 2) * 575,
        Y = 140 + 32 * Math.floor(j / 2);
      dot(X, Y - 6, 7, cl(i));
      txt(names[i], X + 18, Y, 20, ink, "left", false, 524);
    });
    txt(
      "Codemark    /    Artificial Analysis   ·   Coding Agent Index v2.1    /    " + dataDate,
      600,
      h + top + 42,
      18,
    );
  } else points = [];
  if (!a.length)
    return txt(sel.size ? t("هزینه موجود نیست؛ محور را تغییر بده", "No price available. Change axis.") : t("یک مدل انتخاب کن", "Select a model"), w / 2, h / 2, 18);
  g.translate(0, top);
  let keys = mode == 3 ? [4, 5, 6] : [y],
    hh = h / keys.length;
  for (let [ki, k] of keys.entries()) {
    g.save();
    g.translate(0, ki * hh);
    let L = out ? 115 : w < 500 ? 48 : 72,
      R = w - (out ? 78 : w < 500 ? 30 : 48),
      T = mode == 3 ? 58 : 32,
      B = hh - (w < 500 ? 61 : 49),
      W = R - L,
      H = B - T,
      F = out ? 19 : w < 500 ? 10 : 13,
      lv = levels.filter((v, i) => i < 5 || a.some((r) => level(r) == v));
    if (mode == 3) txt(metrics[k], L, 25, F + 3, ink, "left", true);
    if (!out) views.push({ L, T: T + ki * hh, W, H, k });
    function domain(key, count) {
      if (key == 2)
        return {
          f: (r) => lv.indexOf(level(r)) / (lv.length - 1),
          ticks: lv.map((l, i) => [i / (lv.length - 1), levelName(l)]),
        };
      let vals = a.map((r) => +r[key]),
        lo = Math.min(...vals),
        hi = Math.max(...vals),
        lg = log && key == 7;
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
      let span = Math.max(hi - lo, hi * 0.12, 0.001),
        low = Math.max(0, lo - span * 0.1),
        high = hi + span * 0.1;
      let raw = (high - low) / count / zoom,
        m = 10 ** Math.floor(Math.log10(raw)),
        step = ([1, 2, 2.5, 5, 10].find((v) => v * m >= raw) || 10) * m,
        ticks = [];
      for (let j = Math.ceil(low / step); j * step <= high; j++)
        ticks.push([
          (j * step - low) / (high - low),
          digits((key == 7 ? "$" : "") + +(j * step).toFixed(5)),
        ]);
      return { f: (r) => (+r[key] - low) / (high - low), ticks };
    }
    let sx = domain(x, Math.max(3, Math.floor(W / 95))),
      sy = domain(k, 6),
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
          g.globalAlpha = 0.48;
          g.fillRect(p, T, 1, H);
          g.restore();
          g.save();
          g.translate(p, B + 26);
          if (w < 500) g.rotate(-0.53);
          txt(val, 0, 0, F);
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
      active = hot || pin;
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
        g.lineWidth = out ? 4 : active && !dim ? 3.7 : 2.4;
        g.globalAlpha = dim ? 0.12 : 0.79;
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
      dot(p.X, p.Y, rad * 0.42, bg);
      visible.push(p);
      if (!out) points.push({ ...p, Y: p.Y + ki * hh });
    }
    g.restore();
    let boxes = visible.map((p) => [p.X - 8, p.Y - 8, p.X + 8, p.Y + 8]),
      tagged = new Set();
    function label(p, name) {
      let size = F + (name ? 1 : 0),
        v = name ? names[p.i] : digits(fmt(p.r[k], k));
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
    if (showNames)
      for (let p of [...eligible].sort((a, b) => b.X - a.X))
        if (!tagged.has(p.i) && label(p, true)) tagged.add(p.i);
    if (sel.size <= 4 && w > 480) for (let p of eligible) label(p, false);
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
        r[1] +
        " · " +
        (r[2] === "Default" ? levelName(r[2]) : r[2]) +
        "</b><br>" +
        (axes[k] || metrics[k]) +
        " " +
        fmt(r[k], k) +
        " · " +
        (x === 2 ? metrics[k === 7 ? 3 : 7] + " " + fmt(r[k === 7 ? 3 : 7], k === 7 ? 3 : 7) : axes[x] + " " + fmt(r[x], x)),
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
$("save").onclick = async () => {
  await Promise.all([
    document.fonts.load("700 35px Vazir", "فارسی"),
    document.fonts.load("400 19px Vazir", "فارسی"),
    document.fonts.ready,
  ]);
  let link = $("download");
  link.textContent = t("ذخیرهٔ PNG", "Save PNG");
  $("hint").textContent = t(
    "می‌تونی تصویر رو با راست‌کلیک یا نگه‌داشتن انگشت هم ذخیره کنی.",
    "You can also right-click or long-press the image to save.",
  );
  link.href = $("picture").src = draw(true).toDataURL();
  $("preview").showModal();
};
render();
document.fonts.onloadingdone = () => draw();
document.fonts.ready.then(() => draw());
new ResizeObserver(() => draw()).observe($("plot"));
