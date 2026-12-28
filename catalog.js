// Group the public leaderboard fields for the bilingual benchmark picker.
// A missing result is different from a measured zero.
const catalog = [
  ["شاخص‌ها و دانش", "Indices & knowledge", {
    intelligenceIndex: "Intelligence Index",
    omniscience: "AA-Omniscience",
    "omniscience-accuracy": "Omniscience Accuracy",
    "omniscience-non-hallucination": "Omniscience Non-Hallucination",
    "humanitys-last-exam": "Humanity’s Last Exam",
    "hle-diamond": "HLE Diamond",
    "gpqa-diamond": "GPQA Diamond",
    mka: "MKA",
  }],
  ["کدنویسی و ترمینال", "Coding & terminal", {
    "frontiercode-2-0": "FrontierCode 2.0",
    frontiercode: "FrontierCode",
    "terminalbench-4-1": "Terminal-Bench 4.1",
    "terminalbench-4-0": "Terminal-Bench 4.0",
    "terminalbench-2-1": "Terminal-Bench 2.1",
    "terminalbench-hard": "Terminal-Bench Hard",
    "terminal-bench-science": "Terminal-Bench Science",
    livecodebench: "LiveCodeBench",
    scicode: "SciCode",
    "itbench-aa": "ITBench-AA",
  }],
  ["استدلال و علوم", "Reasoning & science", {
    "artificial-analysis-long-context-reasoning": "AA Long Context Reasoning",
    "mlcr-aa": "MLCR-AA",
    ifbench: "IFBench",
    "aime-2025": "AIME 2025",
    frontierphysics: "FrontierPhysics",
    critpt: "CritPt",
    "critpt-v2-hard": "CritPt v2 Hard",
    deeprsi: "DeepRSI",
    "tinkerbench-aa": "TinkerBench-AA",
  }],
  ["کار حرفه‌ای و ایجنت‌ها", "Professional work & agents", {
    "aa-briefcase": "AA-Briefcase",
    "aa-analyst-agent": "AA Analyst Agent",
    "aa-calendarbench": "AA-CalendarBench",
    "aa-inboxbench": "AA-InboxBench",
    "apex-agents-aa": "APEX-Agents-AA",
    "atlas-finance-aa": "Atlas Finance-AA",
    "automationbench-aa": "AutomationBench-AA",
    "enterprise-ops-gym-aa": "Enterprise Ops Gym-AA",
    "gdpval-aa-normalized": "GDPval-AA (normalized)",
    "harvey-lab-aa": "Harvey LAB-AA",
    "tau2-bench": "τ²-Bench",
    "tau3-banking": "τ³-Banking",
    healthbench: "HealthBench",
    "healthbench-professional": "HealthBench Professional",
    "vials-aa": "VIALS-AA",
  }],
  ["چندوجهی", "Multimodal", {
    "mmmu-pro": "MMMU Pro",
    "gdp-pdf": "GDP PDF",
    "aa-3d": "AA-3D",
    "code2video-aa": "Code2Video-AA",
  }],
];
const modelMetrics = Object.assign({}, ...catalog.map(group => group[2]));
const coverage = Object.fromEntries(Object.keys(modelMetrics).map(key =>
  [key, modelData.filter(m => m.scores[key] != null).length]
));
const icons = {
  link: "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 5M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19",
  search: "M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0M15 15l6 6",
  layout: "M3 4h18v16H3zM15 4v16",
  wide: "M3 4h18v16H3zM3 9h18",
  code: "M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18",
  box: "M12 2 2.8 7v10l9.2 5 9.2-5V7L12 2ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5",
  moon: "M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z",
  sun: "M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  globe: "M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20Z",
  chart: "M3 3v18h18M6 15l4-5 4 3 7-8",
  board: "M4 20v-8h4v8zm6 0V4h4v16zm6 0V8h4v12z",
  save: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  trend: "M3 17 9 11l4 4 8-10m-6 0h6v6",
  scatter: "M4 19h.1M6 11h.1M12 14h.1M11 6h.1M18 10h.1M20 4h.1",
  multi: "M3 4h18v6H3zM3 14h18v6H3z",
  reset: "M3 11a9 9 0 1 1 2 7M3 4v7h7",
  down: "m6 9 6 6 6-6",
  plus: "M5 12h14M12 5v14",
  close: "m6 6 12 12M6 18 18 6",
  info: "M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M12 11v5m0-9v.5",
  table: "M3 4h18v16H3zM3 9h18M3 14h18M10 9v11",
  external: "M6 18 18 6M7 6h11v11",
  date: "M3 5h18v16H3zM3 10h18M7 3v4M17 3v4",
};
function icon(key) {
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${key === "scatter" ? 4 : 1.8}" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
}
