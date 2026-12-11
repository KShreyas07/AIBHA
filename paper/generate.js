const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType,
  LevelFormat, PageBreak, ExternalHyperlink, VerticalAlign, ImageRun, SectionType,
} = require("docx");
const fs = require("fs");

// `IEEE=1 node generate.js` builds the IEEE conference version (US Letter, two columns, Times 10 pt) from the same
// text; plain `node generate.js` builds the single-column draft.
const IEEE = process.env.IEEE === "1";
const SIZE = IEEE ? 20 : 22;
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const LETTER = (n) => String.fromCharCode(64 + Number(n));
// IEEE numbers sections I, II... and subsections A, B...; rewrite "Section 6.7" / "Sections 4–5" to match.
function fixRefs(text) {
  if (!IEEE) return text;
  return text.replace(/(Sections? )(\d+)(?:\.(\d+))?(?:–(\d+))?/g,
    (m, w, a, b, c) => w + ROMAN[a] + (b ? "-" + LETTER(b) : "") + (c ? "–" + ROMAN[c] : ""));
}

// ---------- helpers ----------

// Figure 1 scaled to the 6.5" text width, keeping the PNG's own aspect ratio.
const FIG1_PNG = fs.readFileSync(__dirname + "/figure1_architecture.png");
const FIG1_W = IEEE ? 600 : 620; // IEEE: spans both columns (7.25" text width); draft: 6.5" text width
const FIG1_SIZE = { width: FIG1_W, height: Math.round(FIG1_W * FIG1_PNG.readUInt32BE(20) / FIG1_PNG.readUInt32BE(16)) };

const FULL_WIDTH = IEEE ? 5040 : 9360; // IEEE column (3.5"), or US Letter with 1" margins

function h1(text) {
  if (!IEEE) return new Paragraph({ text, heading: HeadingLevel.HEADING_1, spacing: { before: 360, after: 160 } });
  const m = text.match(/^(\d+)\.\s+(.*)$/);
  return new Paragraph({
    heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER, spacing: { before: 160, after: 80 }, keepNext: true,
    children: [new TextRun({ text: m ? `${ROMAN[m[1]]}. ${m[2]}` : text, smallCaps: true, size: SIZE, color: "000000" })],
  });
}
function h2(text) {
  if (!IEEE) return new Paragraph({ text, heading: HeadingLevel.HEADING_2, spacing: { before: 260, after: 120 } });
  const m = text.match(/^\d+\.(\d+)\s+(.*)$/);
  return new Paragraph({
    heading: HeadingLevel.HEADING_2, spacing: { before: 120, after: 60 }, keepNext: true,
    children: [new TextRun({ text: m ? `${LETTER(m[1])}. ${m[2]}` : text, italics: true, size: SIZE, color: "000000" })],
  });
}
function h3(text) {
  if (!IEEE) return new Paragraph({ text, heading: HeadingLevel.HEADING_3, spacing: { before: 200, after: 100 } });
  const m = text.match(/^\d+\.\d+\.(\d+)\s+(.*)$/);
  return new Paragraph({
    heading: HeadingLevel.HEADING_3, spacing: { before: 80, after: 40 }, indent: { firstLine: 288 }, keepNext: true,
    children: [new TextRun({ text: m ? `${m[1]}) ${m[2]}:` : text, italics: true, size: SIZE, color: "000000" })],
  });
}
// IEEE body text: justified, first-line indent, no gap between paragraphs.
const BODY = IEEE
  ? { alignment: AlignmentType.BOTH, indent: { firstLine: 288 }, spacing: { after: 0, line: 240 } }
  : { spacing: { after: 160, line: 276 } };
function p(text, opts = {}) {
  const runs = Array.isArray(text) ? text : [new TextRun({ text: fixRefs(text), size: SIZE })];
  return new Paragraph({ children: runs, ...BODY, ...opts });
}
function bold(text) {
  return new TextRun({ text: fixRefs(text), bold: true, size: SIZE });
}
function reg(text) {
  return new TextRun({ text: fixRefs(text), size: SIZE });
}
function ital(text) {
  return new TextRun({ text: fixRefs(text), italics: true, size: SIZE });
}
function code(text) {
  return new TextRun({ text, font: "Consolas", size: SIZE - 2 });
}
function caption(text) {
  if (!IEEE) {
    return new Paragraph({
      children: [new TextRun({ text, italics: true, size: 20 })],
      spacing: { before: 60, after: 240 },
    });
  }
  const table = text.match(/^Table ([IVXL]+)\.\s*([\s\S]*)$/);
  if (!table) {  // figure: 8 pt, below the figure
    const fig = new Paragraph({ alignment: AlignmentType.BOTH, spacing: { before: 60, after: 280 },
      children: [new TextRun({ text: fixRefs(text), size: 16 })] });
    fig.isFigureCaption = true;
    return fig;
  }
  // table: "TABLE V" over its title in small caps, placed above the table (see ieeeOrder)
  const para = new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 160, after: 80 }, keepNext: true,
    children: [new TextRun({ text: `Table ${table[1]}`, smallCaps: true, size: 16 }),
               new TextRun({ text: fixRefs(table[2]), smallCaps: true, size: 16, break: 1 })] });
  para.isTableCaption = true;
  return para;
}
// IEEE puts table captions above tables; the draft's arrays list them after.
function ieeeOrder(items) {
  if (!IEEE) return items;
  const out = [...items];
  for (let i = 0; i < out.length - 1; i++) {
    if (out[i] instanceof Table && out[i + 1].isTableCaption) [out[i], out[i + 1]] = [out[i + 1], out[i]];
  }
  return out;
}
function bulletPara(runsOrText) {
  const children = typeof runsOrText === "string" ? [reg(runsOrText)] : runsOrText;
  return new Paragraph({ children, numbering: { reference: "bullets", level: 0 }, spacing: { after: IEEE ? 40 : 100 },
    alignment: IEEE ? AlignmentType.BOTH : undefined });
}

function cellText(text, opts = {}) {
  const { bold: b = false, size = IEEE ? 16 : 18, shade = null, align = AlignmentType.LEFT } = opts;
  return new TableCell({
    width: { size: opts.width || 1000, type: WidthType.DXA },
    verticalAlign: VerticalAlign.CENTER,
    shading: shade ? { type: ShadingType.CLEAR, fill: shade } : undefined,
    margins: IEEE ? { top: 20, bottom: 20, left: 50, right: 50 } : { top: 60, bottom: 60, left: 80, right: 80 },
    children: [new Paragraph({ alignment: align, children: [new TextRun({ text: fixRefs(String(text)), bold: b, size })] })],
  });
}

function dataTable(headers, rows, colWidths) {
  const total = colWidths.reduce((a, b) => a + b, 0);
  const scaled = colWidths.map((w) => Math.round((w / total) * FULL_WIDTH));
  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map((hd, i) => cellText(hd, { bold: true, size: 18, shade: "1C1917", width: scaled[i], align: AlignmentType.CENTER })),
  });
  const headerRowFixed = new TableRow({
    tableHeader: true,
    children: headers.map((hd, i) =>
      new TableCell({
        width: { size: scaled[i], type: WidthType.DXA },
        verticalAlign: VerticalAlign.CENTER,
        shading: IEEE ? undefined : { type: ShadingType.CLEAR, fill: "2B2621" },
        margins: IEEE ? { top: 20, bottom: 20, left: 50, right: 50 } : { top: 60, bottom: 60, left: 80, right: 80 },
        children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: String(hd), bold: true, size: IEEE ? 14 : 18, color: IEEE ? "000000" : "FFFFFF" })] })],
      })
    ),
  });
  const bodyRows = rows.map(
    (row, ri) =>
      new TableRow({
        children: row.map((cell, ci) =>
          cellText(cell, { size: IEEE ? 16 : 18, width: scaled[ci], shade: !IEEE && ri % 2 === 1 ? "F5F1E8" : null, align: ci === 0 ? AlignmentType.LEFT : AlignmentType.CENTER })
        ),
      })
  );
  return new Table({
    width: { size: FULL_WIDTH, type: WidthType.DXA },
    columnWidths: scaled,
    borders: IEEE ? {
      top: { style: BorderStyle.SINGLE, size: 6, color: "000000" },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: "000000" },
      left: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
      right: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: "000000" },
      insideVertical: { style: BorderStyle.SINGLE, size: 2, color: "000000" },
    } : {
      top: { style: BorderStyle.SINGLE, size: 4, color: "999999" },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: "999999" },
      left: { style: BorderStyle.SINGLE, size: 4, color: "999999" },
      right: { style: BorderStyle.SINGLE, size: 4, color: "999999" },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: "CCCCCC" },
      insideVertical: { style: BorderStyle.SINGLE, size: 2, color: "CCCCCC" },
    },
    rows: [headerRowFixed, ...bodyRows],
  });
}

// ---------- title page ----------

const ieeeTitleBlock = [
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 },
    children: [new TextRun({ text: "AIBHA: An AI-Powered Business Health Analyzer for SMEs", size: 48 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Shreyas Khandekar", size: 22 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Ramrao Adik Institute of Technology", size: 20, italics: true })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 360 }, children: [new TextRun({ text: "shreyaskhandekar10@gmail.com", size: 20 })] }),
];

const titleBlock = [
  new Paragraph({ spacing: { before: 1800 }, children: [] }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "AIBHA: An AI-Powered Business Health Analyzer for SMEs", bold: true, size: 40 })],
    spacing: { after: 200 },
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "Real-Data-Validated Financial Health Classification, Forecasting, and Explainable Risk Assessment", bold: true, size: 30 })],
    spacing: { after: 600 },
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "Shreyas Khandekar", size: 24 })],
    spacing: { after: 80 },
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "Ramrao Adik Institute of Technology", size: 22, italics: true })],
    spacing: { after: 80 },
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "shreyaskhandekar10@gmail.com", size: 22, italics: true })],
    spacing: { after: 800 },
  }),
];

const ABSTRACT =
  "Small and medium enterprises (SMEs) frequently lack the tooling and in-house financial expertise to " +
      "interpret their own financial statements, monitor business health, and anticipate risk before it becomes " +
      "critical. Existing accounting software records transactions but rarely synthesizes them into actionable " +
      "judgments, and academic bankruptcy-prediction research typically evaluates classifiers in isolation, " +
      "without validating the simpler, more interpretable scoring rubrics that practitioners actually prefer. " +
      "We present AIBHA, a full-stack platform that ingests financial statements, engineers standard financial " +
      "ratios, classifies business health, forecasts key metrics, detects risk, and generates explainable, " +
      "data-grounded recommendations. Distinctively, every predictive component — a bankruptcy-risk classifier, " +
      "a 0–100 weighted health score, and a multi-model forecasting engine — is empirically validated against " +
      "real-world data rather than only synthetic benchmarks: the Taiwanese Bankruptcy Prediction dataset " +
      "(6,819 companies, 95 financial ratios) and six multi-decade FRED retail-trade time series. We compare four " +
      "ensemble classifiers (Random Forest, XGBoost, LightGBM, CatBoost), quantify the accuracy cost of reducing " +
      "from a full 95-ratio accounting panel to a 7-feature set collectible from routine monthly uploads, and " +
      "cross-validate SHAP explanations against permutation importance to separate genuinely reliable feature " +
      "attributions from artifacts. A rolling-origin backtest across three forecasting models informs a " +
      "per-company auto-selection strategy. Two real defects — a data-corruption-handling gap affecting up to " +
      "88% of a source column, and a seasonality-estimation instability in Prophet at exactly 12 months of " +
      "history — were discovered during this validation and corrected in the production system, not merely " +
      "reported. The resulting health score achieves an AUC of 0.812 in predicting real bankruptcy outcomes " +
      "(p = 5.7×10⁻⁵¹), and the validated forecasting strategy closes most of the gap to an oracle " +
      "model-selection upper bound (3.77% vs. 2.82% MAPE at a 12-month horizon). On top of this validated core, " +
      "AIBHA adds a decision-support layer — action planning with impact estimates, a cash-runway early warning, " +
      "goal tracking, a digital-twin what-if simulator, a conversational CFO assistant with persistent memory, and " +
      "a specialist/orchestrator multi-agent briefing — in which every alert and simulation is computed by the same " +
      "validated code paths rather than by a separate model. End-to-end testing and a code audit of the deployed " +
      "system found four further defects — figures a user had not uploaded scored as zero, an outlier detector " +
      "that flagged 73% of steadily growing simulated businesses, simultaneous uploads splitting each month into " +
      "two rows, and the classifier receiving inputs on a different scale from its training data — all fixed in " +
      "production; the user-facing health verdict now comes from the validated health score.";
const INDEX_TERMS = "business health scoring, bankruptcy prediction, explainable AI, SHAP, financial forecasting, SME analytics, decision support systems, digital twin, multi-agent systems, LightGBM, Prophet, ARIMA";

const abstractBlock = [
  new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "Abstract", bold: true, size: 24 })],
    spacing: { after: 160 },
  }),
  p(ABSTRACT),
  p([ital("Index Terms—"), reg(" " + INDEX_TERMS)]),
];

const ieeeAbstractBlock = [
  new Paragraph({ alignment: AlignmentType.BOTH, spacing: { after: 120 }, children: [
    new TextRun({ text: "Abstract", bold: true, italics: true, size: 18 }),
    new TextRun({ text: "—" + ABSTRACT, bold: true, size: 18 })] }),
  new Paragraph({ alignment: AlignmentType.BOTH, spacing: { after: 160 }, children: [
    new TextRun({ text: "Index Terms", bold: true, italics: true, size: 18 }),
    new TextRun({ text: "—" + INDEX_TERMS, bold: true, size: 18 })] }),
];

// ---------- numbering config ----------
const numbering = {
  config: [
    {
      reference: "bullets",
      levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 420, hanging: 260 } } } }],
    },
  ],
};

// ============================================================
// 1. INTRODUCTION
// ============================================================
const introSection = [
  h1("1. Introduction"),
  p(
    "Small and medium enterprises (SMEs) form the economic backbone of most economies, yet they are " +
      "systematically underserved by business intelligence tooling relative to large enterprises. Commercial " +
      "accounting platforms excel at recording transactions but offer little interpretation of what those " +
      "transactions mean for the underlying health of the business; a small business owner is left to manually " +
      "compute financial ratios, notice a worrying trend, or seek a professional accountant’s opinion — all " +
      "options that are costly, slow, or simply skipped."
  ),
  p(
    "A large body of academic work addresses pieces of this problem — bankruptcy and financial-distress " +
      "classification, time-series forecasting of business metrics, and explainable AI for financial decisions " +
      "— but rarely as an integrated, validated, end-to-end system. Bankruptcy-prediction papers typically report " +
      "classifier accuracy on a benchmark dataset without embedding the model in a usable product; commercial " +
      "SME dashboards (e.g. Fathom, Float, Pulse) surface descriptive charts but make no predictive or " +
      "explanatory claims, and are not validated against real outcome data at all. Practitioners overwhelmingly " +
      "prefer simple, interpretable scoring rubrics over black-box classifiers, yet such rubrics are rarely " +
      "validated with the same rigor applied to the classifiers they are compared against."
  ),
  p("This paper makes the following contributions:"),
  bulletPara([reg("An end-to-end architecture integrating automated financial-data ingestion (CSV/Excel/PDF), data cleaning and feature engineering, validated health scoring with ML risk explanations, multi-model forecasting, explainable risk detection, and LLM-based recommendation generation, deployed as a containerized, tested, production web application.")]),
  bulletPara([reg("The first (to our knowledge) empirical validation of an "), bold("interpretable, weighted financial health-score rubric"), reg(" — not merely a black-box classifier — against a real bankruptcy-outcome dataset, achieving an AUC of 0.812.")]),
  bulletPara([reg("A systematic comparison of Random Forest, XGBoost, LightGBM, and CatBoost for SME-relevant bankruptcy classification, together with a quantified accuracy cost (26.5% relative PR-AUC) of reducing from a full 95-ratio accounting panel to a 7-feature set realistically collectible from routine monthly business uploads.")]),
  bulletPara([reg("A cross-validation methodology for SHAP explanations — reconciling them against permutation importance and raw correlation — that identifies which “important” features are genuinely reliable versus SHAP artifacts, directly informing which factors are safe to surface to end users as explanations.")]),
  bulletPara([reg("A rolling-origin backtest of ARIMA, Prophet, and linear-trend forecasting across six real, multi-decade monthly business-revenue series, leading to a validated per-company auto-selection strategy that closes most of the gap to an oracle upper bound.")]),
  bulletPara([reg("Two production defects — a data-corruption-handling gap and a forecasting-model instability — discovered as a direct consequence of validating against real data, and fixed in the deployed system, illustrating the practical value of empirical validation beyond model-accuracy reporting.")]),
  bulletPara([reg("A decision-support layer built on the validated core — an action planner with confidence, impact, and difficulty estimates; a cash-runway early warning; baseline-relative goal tracking; a digital-twin what-if simulator; a conversational CFO assistant with persistent memory; and a specialist/orchestrator multi-agent briefing — designed so that every alert and simulation reuses the same validated code paths rather than a separate model.")]),
  bulletPara([reg("An end-to-end developer and user test and a code audit of the deployed system that found, quantified, and fixed four further defects: un-uploaded figures treated as zero, which raised critical false alarms for a healthy company; an outlier detector that flagged 72.6% of steadily growing 12-month businesses in simulation (4.4% after the fix); simultaneous uploads that split every month into two half-empty rows; and a classifier fed inputs on a different scale from its training data, which led to basing the user-facing verdict on the validated health score.")]),
  p(
    "The remainder of this paper is organized as follows. Section 2 reviews related work. Section 3 describes " +
      "the system architecture. Section 4 details the datasets and methodology for each validated component, and " +
      "Section 5 presents results. Section 6 describes the decision-support layer built on the validated core. " +
      "Section 7 discusses implications and limitations, Section 8 outlines future work, and Section 9 concludes."
  ),
];

// ============================================================
// 2. RELATED WORK
// ============================================================
const relatedWorkSection = [
  h1("2. Related Work"),
  p(
    "Financial distress prediction has a long history beginning with Altman’s Z-score [9], a linear " +
      "discriminant model over five accounting ratios. Subsequent work has largely shifted toward machine " +
      "learning classifiers — Random Forests [8], gradient boosting frameworks such as XGBoost [5], LightGBM " +
      "[6], and CatBoost [7] — evaluated on benchmark datasets such as the Taiwanese Bankruptcy Prediction " +
      "dataset used in this work [1], [10]. This literature consistently reports classifier accuracy metrics but " +
      "rarely embeds the resulting model in a deployed, end-user-facing system, and almost never validates a " +
      "simpler, interpretable alternative (such as a weighted rubric) against the same outcome data."
  ),
  p(
    "Explainable AI for tabular models is dominated by SHAP [3], which attributes a prediction to individual " +
      "feature contributions using Shapley values from cooperative game theory. SHAP is widely adopted, but its " +
      "attributions are not immune to spurious signal, particularly on small or imbalanced datasets; permutation " +
      "importance — which measures the actual drop in held-out performance when a feature is shuffled — offers " +
      "an independent, model-agnostic cross-check that is comparatively under-used alongside SHAP in applied " +
      "financial-ML work."
  ),
  p(
    "Time-series forecasting for business metrics commonly uses classical statistical models (ARIMA) or " +
      "structural/additive models such as Prophet [4], which decomposes a series into trend, seasonality, and " +
      "holiday effects. Prophet’s seasonality components require sufficient historical depth to estimate " +
      "reliably; this requirement is not always enforced in applied deployments, a gap this paper directly " +
      "addresses (Section 5.4)."
  ),
  p(
    "Commercial SME analytics tools (e.g. Fathom, Float, Pulse, and similar dashboard products) provide " +
      "descriptive visualization of uploaded financial data but do not, to our knowledge, publish empirical " +
      "validation of any predictive or scoring component against real outcome data. AIBHA differs from both " +
      "strands of prior work by integrating classification, forecasting, and explainability into one deployed " +
      "system and subjecting every predictive component — including the interpretable health-score rubric, " +
      "which prior classifier-focused literature does not evaluate — to real-data validation."
  ),
  p(
    "Beyond prediction, decision-support systems aim to turn analysis into action, and two ideas inform AIBHA’s " +
      "decision-support layer. Digital twins — virtual counterparts of a physical system used to simulate its " +
      "behavior [12] — originated in engineering and manufacturing; AIBHA applies the idea to a business’s " +
      "financial state, simulating the effect of hypothetical decisions on its health score. Multi-agent LLM " +
      "frameworks such as AutoGen [11] divide a task among cooperating agents with distinct roles; AIBHA adopts a " +
      "constrained supervisor/specialist variant in which each specialist sees only its own domain’s data."
  ),
];

// ============================================================
// 3. SYSTEM ARCHITECTURE
// ============================================================
const archSection = [
  h1("3. System Architecture"),
  p(
    "AIBHA follows a linear analysis pipeline: financial data is uploaded, cleaned, and transformed into " +
      "engineered features; these features feed a classification model, a forecasting engine, a rule-based and " +
      "statistical risk-detection module, and a weighted health-score calculator; an LLM recommendation engine " +
      "then generates data-grounded, natural-language advice; a decision-support layer (Section 6) builds alerts, " +
      "goals, simulations, and briefings on top of these validated outputs; and all results are surfaced on an " +
      "interactive dashboard. Fig. 1 summarizes this architecture."
  ),
  h2("3.1 Pipeline"),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 120, after: 60 },
    children: [new ImageRun({ type: "png", data: fs.readFileSync(__dirname + "/figure1_architecture.png"), transformation: FIG1_SIZE })],
  }),
  caption("Fig. 1. AIBHA architecture. Uploaded data is cleaned and turned into financial ratios, which feed the validated ML core (Sections 4–5); the decision-support layer (Section 6) reuses the core’s own code paths rather than a separate model."),
  p("Upload (CSV / Excel / PDF) → Cleaning (missing values, duplicates, currency normalization, date parsing) → Feature Engineering (12 financial ratios) → Classification → Forecasting → Risk Detection → Health Score → LLM Recommendations → Decision-Support Layer → Dashboard."),
  h2("3.2 Technology Stack"),
  dataTable(
    ["Layer", "Technology"],
    [
      ["Frontend", "React, Tailwind CSS, Chart.js, Axios, React Router"],
      ["Backend", "FastAPI (Python 3.12), SQLAlchemy ORM"],
      ["Database", "PostgreSQL"],
      ["Authentication", "JSON Web Tokens (JWT)"],
      ["Classification / Risk", "scikit-learn, XGBoost, LightGBM, CatBoost, SHAP; robust (median/MAD) outlier check"],
      ["Forecasting", "Prophet, statsmodels (ARIMA), scikit-learn (linear trend)"],
      ["LLM features", "OpenAI GPT API (recommendations, CFO assistant, multi-agent briefing), each with a rule-based fallback"],
      ["Testing", "pytest (70 automated tests)"],
      ["Deployment", "Docker, Docker Compose"],
    ],
    [1600, 4200]
  ),
  caption("Table I. AIBHA technology stack."),
  h2("3.3 Data Model"),
  p(
    "The relational schema comprises ten tables: Users, Companies, Uploads, FinancialData (cleaned monthly " +
      "records with engineered ratios), Forecasts, Predictions (classification + risk output), Recommendations, " +
      "Reports, Goals, and ChatMessages; the last two support the decision-support layer (Section 6), whose " +
      "simulations and briefings are computed on request and not stored. A single company may have many monthly FinancialData records, many Forecast records " +
      "(one per metric × horizon), and a history of Predictions and Recommendations, supporting longitudinal " +
      "tracking of a business over time."
  ),
  h2("3.4 Engineered Features"),
  p(
    "From raw uploaded fields (revenue, cost of goods sold, operating expenses, net profit, cash balance, " +
      "current assets/liabilities, total debt/equity, inventory value/sold, customer count), the system derives " +
      "twelve features: revenue growth %, profit margin %, operating margin %, cash ratio, current ratio, debt " +
      "ratio, inventory turnover, customer growth rate, average monthly revenue, monthly expenses, net profit, " +
      "and revenue. Seven of these — current ratio, debt ratio, cash ratio, inventory turnover, operating " +
      "margin, profit margin, and revenue growth — form the canonical feature set used by the classification " +
      "model (Section 4.3)."
  ),
];

// ============================================================
// 4. METHODOLOGY
// ============================================================
const methodSection = [
  h1("4. Datasets and Methodology"),
  h2("4.1 Datasets"),
  h3("4.1.1 Taiwanese Bankruptcy Prediction Dataset"),
  p(
    "We use the Taiwanese Bankruptcy Prediction dataset from the UCI Machine Learning Repository (ID 572, " +
      "DOI 10.24432/C5004D) [1], collected from the Taiwan Economic Journal for fiscal years 1999–2009, with " +
      "bankruptcy status defined per Taiwan Stock Exchange business regulations. It contains 6,819 companies, " +
      "95 financial-ratio features, and a binary target with severe class imbalance: 220 bankrupt companies " +
      "(3.23%) versus 6,599 solvent companies (96.77%). This imbalance is treated explicitly throughout — all " +
      "models are trained with class-balanced weighting, and evaluation emphasizes Precision, Recall, F1, " +
      "ROC-AUC, and PR-AUC over raw accuracy, which would be misleadingly high for a trivial always-negative " +
      "classifier (96.77%)."
  ),
  h3("4.1.2 FRED Retail Trade Time Series"),
  p(
    "The Taiwan dataset is cross-sectional (one snapshot per company) and cannot validate time-series " +
      "forecasting models. For that purpose we use six monthly retail-trade sub-sector series published by the " +
      "US Census Bureau via the Federal Reserve Bank of St. Louis’ FRED service: general retail trade (RSXFS), " +
      "food services (RSFSDP), clothing stores (RSCCAS), gasoline stations (RSGASS), furniture stores (RSFHFS), " +
      "and electronics stores (RSEAS). Each spans 414 months (January 1992 to June 2026), giving real, seasonal, " +
      "trending monthly revenue-style data across six distinct industry verticals, standing in for six SME " +
      "industry types."
  ),
  h2("4.2 Data Quality: Sentinel-Value Correction"),
  p(
    "A systematic scan of all 95 feature columns — not a hand-picked subset — found that 24 columns contain a " +
      "small number of extreme, round-number values in the billions (e.g. 9.99×10⁹), almost certainly a " +
      "sentinel placeholder the original compilers used for undefined ratios (e.g. division by zero when " +
      "inventory or receivables is zero). Critically, the corruption rate varies from 0.01% to 88.24% of rows " +
      "depending on the column, so naive percentile-based winsorization (clipping to the 1st/99th percentile) " +
      "silently fails whenever more than roughly 1% of a column is corrupted, since the percentile itself " +
      "remains in the billions. Table II shows the four worst-affected columns."
  ),
  dataTable(
    ["Column", "Sentinel Values", "% of Rows"],
    [
      ["Total Asset Growth Rate", "6,017", "88.24%"],
      ["Cash Turnover Rate", "4,239", "62.16%"],
      ["R&D Expense Rate", "4,033", "59.14%"],
      ["Inventory Turnover Rate", "2,946", "43.20%"],
    ],
    [3600, 1800, 1400]
  ),
  caption("Table II. Worst-affected columns by sentinel-value corruption rate (24 of 95 columns affected in total)."),
  p(
    "The corrected approach treats any value above a fixed threshold (1000, chosen because no financial ratio " +
      "in this dataset’s already-normalized scale plausibly reaches this range) as missing, and imputes it with " +
      "the column’s median computed from the remaining clean values, applied uniformly across all 95 columns via " +
      "automated detection. Three columns remain majority-sentinel even after correction and are retained only " +
      "for completeness in the full-feature study, where 94 other features can compensate; none are part of the " +
      "7-feature production subset. Notably, of the seven production features, only inventory_turnover was " +
      "affected (43.20%) — the same feature independently flagged as unreliable by the permutation-importance " +
      "check in Section 5.2, a reassuring cross-validation of both findings."
  ),
  h2("4.3 Feature Mapping: Production Subset"),
  p(
    "AIBHA’s deployed classifier operates on seven features computable from a company’s monthly financial " +
      "uploads, rather than the full 95-ratio panel available only from complete accounting statements. Table " +
      "III maps each canonical feature to its Taiwan-dataset source column."
  ),
  dataTable(
    ["Canonical Feature", "Source Column", "Match Quality"],
    [
      ["current_ratio", "Current Ratio", "Direct"],
      ["debt_ratio", "Debt ratio %", "Direct"],
      ["cash_ratio", "Cash/Current Liability", "Direct (corrected)"],
      ["inventory_turnover", "Inventory Turnover Rate", "Direct (corrected)"],
      ["operating_margin_pct", "Operating Profit Rate", "Proxy"],
      ["profit_margin_pct", "After-tax net Interest Rate", "Approximate proxy"],
      ["revenue_growth_pct", "Realized Sales Gross Profit Growth Rate", "Approximate proxy"],
      ["customer_growth_rate", "— no equivalent —", "Not available"],
    ],
    [2200, 3800, 1700]
  ),
  caption("Table III. Mapping from AIBHA’s canonical feature set to Taiwan dataset columns. customer_growth_rate has no equivalent in this financial-statement-only dataset and is honestly excluded from validation rather than approximated."),
  h2("4.4 Classification Models"),
  p(
    "Four ensemble classifiers — Random Forest [8], XGBoost [5], LightGBM [6], and CatBoost [7] — are trained " +
      "on an 80/20 stratified train–test split (random_state = 42) with class-balanced weighting (class_weight " +
      "= “balanced” for Random Forest and LightGBM; scale_pos_weight for XGBoost; auto_class_weights = " +
      "“Balanced” for CatBoost). Models are compared on Accuracy, Precision, Recall, F1, ROC-AUC, and PR-AUC. " +
      "PR-AUC is used as the selection criterion because ROC-AUC can remain misleadingly high under severe class " +
      "imbalance while PR-AUC directly reflects performance on the minority (bankrupt) class."
  ),
  h2("4.5 Explainability Cross-Validation"),
  p(
    "SHAP TreeExplainer [3] is applied to the winning model to attribute individual predictions to feature " +
      "contributions. Because SHAP attributions on tree models can overstate the importance of a near-constant " +
      "or spuriously-split feature — particularly with a small positive class (220 companies) — we cross-" +
      "validate every SHAP ranking against two independent signals: permutation importance (20 repeats per " +
      "feature, scored on held-out PR-AUC) and raw point-biserial correlation with the target. A feature is " +
      "treated as a trustworthy explanation only when SHAP rank and at least one independent signal agree; " +
      "disagreements are reported explicitly rather than resolved in SHAP’s favor by default."
  ),
  h2("4.6 Business Health Score"),
  p(
    "AIBHA computes a transparent, weighted 0–100 health score as an interpretable alternative to the " +
      "black-box classifier, combining six components (Table IV). Each component is linearly scaled between a " +
      "defined “worst” and “best” bound and clamped to its point allocation."
  ),
  dataTable(
    ["Component", "Points", "Worst → Best Range"],
    [
      ["Revenue Growth", "20", "‒20% → +20%"],
      ["Profit Margin", "20", "−10% → +25%"],
      ["Cash Flow (cash ratio)", "20", "0 → 2"],
      ["Inventory Turnover", "15", "0 → 4"],
      ["Debt Ratio", "15", "1 → 0 (lower is better)"],
      ["Customer Growth", "10", "−10% → +15%"],
    ],
    [2600, 1200, 3900]
  ),
  caption("Table IV. Business Health Score component weights and scaling ranges (total 100 points)."),
  p(
    "To validate this score against the Taiwan dataset, revenue_growth_pct and profit_margin_pct — whose " +
      "source columns are pre-normalized by the original dataset authors into a narrow band incompatible with " +
      "the score’s assumed percentage ranges — are rank-quantile-mapped onto the score formula’s own bounds, " +
      "preserving each company’s relative standing within the population. The remaining mapped features are " +
      "used as-is, since their raw scale is already dimensionally compatible. customer_growth_rate, which has no " +
      "equivalent in the dataset, is set to 0% growth for every company, adding the same 4 of its 10 points to " +
      "each score; the validation therefore exercises 90 of the formula’s 100 points, a limitation reported " +
      "explicitly rather than hidden. The deployed system now handles an un-uploaded component differently: it " +
      "leaves the component out and rescales the total over the known ones (Section 6.7). For this dataset that " +
      "replaces a constant offset with a constant scale factor (100/90), so the rank and correlation statistics " +
      "in Section 5.3 (ROC-AUC, point-biserial r, and the t statistic) are unchanged, while mean scores and " +
      "band membership (Tables VIII–IX) would shift."
  ),
  h2("4.7 Forecasting Models"),
  p(
    "Three forecasting approaches are compared: ARIMA (auto order selection by AIC over four candidate orders), " +
      "Prophet [4], and a linear-regression trend baseline. A rolling-origin (walk-forward) backtest is used: " +
      "for each of six FRED series, at four training-window lengths (6, 12, 24, and 60 months — spanning both " +
      "“new company” short-history and “established company” long-history regimes) and three start offsets per " +
      "length, each model is fit on the training window only and forecast 12 months ahead; forecasts are " +
      "compared against actual observed values at 6- and 12-month horizons using MAE, RMSE, and MAPE (432 total " +
      "evaluations). A per-company auto-selection strategy is then validated: for a given company’s data, the " +
      "last few months are held out, every viable candidate model is fit on the remainder, and whichever " +
      "predicts the holdout best is refit on the full history for the deployed forecast."
  ),
];

// ============================================================
// 5. RESULTS
// ============================================================
const resultsSection = [
  h1("5. Results"),
  h2("5.1 Classification: Full Feature Panel vs. Production Subset"),
  p("Table V reports the four-model comparison on the full 95-feature panel, sorted by PR-AUC (the selection criterion)."),
  dataTable(
    ["Model", "Accuracy", "Precision", "Recall", "F1", "ROC-AUC", "PR-AUC"],
    [
      ["LightGBM", "0.9758", "0.7037", "0.4318", "0.5352", "0.9582", "0.5732"],
      ["XGBoost", "0.9685", "0.5128", "0.4545", "0.4819", "0.9526", "0.5353"],
      ["Random Forest", "0.9707", "0.5526", "0.4773", "0.5122", "0.9469", "0.5032"],
      ["CatBoost", "0.9611", "0.4151", "0.5000", "0.4536", "0.9468", "0.5021"],
    ],
    [1600, 1200, 1200, 1000, 1000, 1200, 1000]
  ),
  caption("Table V. Study A — Full 95-feature classifier comparison (n = 6,819; 20% held-out test set). LightGBM wins on the selection criterion (PR-AUC) and is used for all subsequent studies."),
  p(
    "Retraining the winning algorithm (LightGBM) on only the seven production-subset features quantifies the " +
      "practical accuracy cost of AIBHA’s lightweight data-collection design (Table VI)."
  ),
  dataTable(
    ["Metric", "Full 95-Feature", "Production 7-Feature", "Relative Gap"],
    [
      ["PR-AUC", "0.5732", "0.4213", "−26.5%"],
      ["ROC-AUC", "0.9582", "0.8777", "−8.4%"],
      ["F1", "0.5352", "0.4304", "−19.6%"],
    ],
    [1600, 2400, 2400, 1400]
  ),
  caption("Table VI. Study B — Accuracy cost of reducing from 95 accounting ratios to the 7 features realistically collectible from monthly business uploads."),
  p(
    "Reducing to the practical feature set costs 26.5% relative PR-AUC while retaining a still-substantial " +
      "ROC-AUC of 0.878. This is an explicit, quantified trade-off between data-collection burden (a full " +
      "accounting-ratio panel vs. lightweight monthly summaries) and predictive accuracy, made transparent " +
      "rather than left implicit in the system’s design."
  ),
  h2("5.2 Explainability: SHAP Cross-Validated Against Permutation Importance"),
  p(
    "Table VII compares SHAP rank, permutation importance, and raw correlation for the seven production " +
      "features, revealing two informative disagreements."
  ),
  dataTable(
    ["Feature", "SHAP Rank", "Perm. Importance", "Raw Correlation"],
    [
      ["profit_margin_pct", "1", "0.2975 ± 0.0202", "−0.0090"],
      ["debt_ratio", "2", "0.2940 ± 0.0210", "+0.2607"],
      ["cash_ratio", "3", "0.0912 ± 0.0330", "−0.0681"],
      ["operating_margin_pct", "4", "0.0672 ± 0.0298", "−0.0007"],
      ["current_ratio", "5", "0.0314 ± 0.0145", "−0.0643"],
      ["inventory_turnover", "6", "−0.0083 ± 0.0237", "−0.0095"],
      ["revenue_growth_pct", "7", "0.0526 ± 0.0184", "−0.0072"],
    ],
    [2600, 1400, 2400, 1600]
  ),
  caption("Table VII. Study C — SHAP rank vs. permutation importance vs. raw correlation for the production classifier’s seven features."),
  p(
    "debt_ratio is corroborated across all three measures — the strongest raw correlation, near-top " +
      "permutation importance, and SHAP rank 2 — and is financially sensible (higher debt load, higher " +
      "bankruptcy risk); it is the single most trustworthy driver. profit_margin_pct presents a subtler case: " +
      "near-zero linear correlation would, taken alone, suggest noise, but its permutation importance " +
      "(0.2975 ± 0.0202) is tight and substantial, on par with debt_ratio, indicating genuine non-linear or " +
      "threshold-based signal invisible to a linear correlation coefficient. By contrast, inventory_turnover’s " +
      "permutation importance is negative (−0.0083 ± 0.0237, an interval straddling zero) even after correcting " +
      "its sentinel-value corruption (Section 4.2) — shuffling this feature does not hurt held-out performance, " +
      "meaning SHAP’s non-trivial ranking for it is not corroborated and should not be surfaced to users as a " +
      "reliable explanation. AIBHA’s deployed explanation layer excludes inventory_turnover from user-facing " +
      "risk-factor explanations on this basis, while still using it internally as a model input."
  ),
  h2("5.3 Business Health Score Validation"),
  p(
    "Applying the production calculate_health_score() function directly — the same code path deployed in the " +
      "live system, not a reimplementation — to all 6,819 Taiwan-dataset companies and comparing against real " +
      "bankruptcy outcomes yields the results in Table VIII."
  ),
  dataTable(
    ["Group", "Mean Health Score", "N"],
    [
      ["Bankrupt", "26.37", "220"],
      ["Solvent", "37.81", "6,599"],
    ],
    [2600, 3200, 1200]
  ),
  caption("Table VIII. Study D — Mean health score by real outcome. Welch's t-test t = 19.430, p = 5.74×10⁻⁵¹; point-biserial correlation r = −0.2088, p = 4.63×10⁻⁶⁸; ROC-AUC (score, inverted, as a bankruptcy-risk predictor) = 0.8121."),
  p(
    "Bankrupt companies score, on average, 11.4 points lower than solvent companies, a highly statistically " +
      "significant difference. Table IX shows the real bankruptcy rate stratified by the score’s own qualitative " +
      "label, confirming monotonic, practically meaningful separation."
  ),
  dataTable(
    ["Health Score Label", "Bankruptcy Rate", "N Companies"],
    [
      ["Critical", "9.08%", "1,641"],
      ["Poor", "1.53%", "4,511"],
      ["Average", "0.30%", "667"],
    ],
    [2400, 2400, 2200]
  ),
  caption("Table IX. Study D — Real bankruptcy rate by health-score label. No Taiwan-dataset company scored in the Good or Excellent bands, consistent with the dataset’s composition."),
  p(
    "An AUC of 0.812 indicates the health score has genuine, meaningful discriminative power for real bankruptcy " +
      "outcomes — well above the 0.5 no-skill baseline — despite being a fully transparent, linearly-weighted " +
      "rubric rather than a black-box model. This is, to our knowledge, the first such validation of an " +
      "interpretable SME health-scoring formula against real outcome data, and the caveat that only 90 of the " +
      "formula’s 100 points were exercised (Section 4.6) is reported rather than smoothed over."
  ),
  h2("5.4 Forecast Model Comparison"),
  p(
    "The first backtest run exposed a real production defect: Prophet’s 12-month-horizon MAPE spiked to 97% on " +
      "average (max 324%) specifically and only at exactly 12 months of training history, while behaving " +
      "normally at 6, 24, and 60 months. This traced to app/ml/forecasting.py’s yearly-seasonality toggle, " +
      "previously enabled whenever ≥ 12 months of data were available — with exactly one year of data, Prophet " +
      "attempts to fit a yearly seasonal curve from a single cycle, a known-unstable estimation problem. " +
      "Reproduced directly on one series: with the seasonality toggle enabled at 12 months of history, Prophet " +
      "predicted 946,770 against an actual value of 152,329 (a greater than 6× error, with some forecast points " +
      "going negative); with the toggle disabled on identical data, MAPE dropped to 0.61%. This was corrected in " +
      "production by raising the threshold to 24 months (two full cycles, the minimum needed to estimate a " +
      "seasonal pattern reliably) — the results below are post-fix."
  ),
  dataTable(
    ["Model", "Horizon (mo.)", "MAE", "RMSE", "MAPE"],
    [
      ["ARIMA", "6", "1,558.76", "1,686.76", "2.36%"],
      ["ARIMA", "12", "2,900.93", "3,413.14", "3.77%"],
      ["Linear Regression", "6", "3,209.60", "3,432.42", "5.09%"],
      ["Linear Regression", "12", "5,089.19", "5,743.17", "7.68%"],
      ["Prophet", "6", "3,249.84", "3,503.64", "5.06%"],
      ["Prophet", "12", "5,266.82", "6,006.68", "7.54%"],
    ],
    [2200, 1600, 1600, 1600, 1200]
  ),
  caption("Table X. Study E — Rolling-origin forecast comparison across six real FRED series (432 evaluations total; post seasonality-bug fix). ARIMA is the strongest single fixed model at both horizons."),
  p(
    "ARIMA outperforms both Prophet and linear-trend forecasting at every horizon and in both the short-history " +
      "(< 12 months) and long-history (≥ 12 months) regimes, but no single model wins universally: an oracle " +
      "selecting the best model per origin achieves 2.82% MAPE at the 12-month horizon, versus 3.77% for the " +
      "best single fixed model (ARIMA) — a 0.95 percentage-point gap representing genuine headroom for " +
      "per-company selection. ARIMA, Prophet, and linear regression are each the best choice for a meaningful " +
      "share of origins (28, 23, and 21 of 72 twelve-month-horizon cases respectively), motivating AIBHA’s " +
      "deployed strategy of validating candidate models against a held-out slice of each company’s own history " +
      "rather than committing to one fixed model."
  ),
];

// ============================================================
// 6. DECISION-SUPPORT LAYER
// ============================================================
const decisionSection = [
  h1("6. Decision-Support Layer"),
  p(
    "The validated components of Sections 4–5 answer how healthy a business is and where it is heading. An SME " +
      "owner also needs to know what to do, and what would happen if they did it. AIBHA layers six decision-support " +
      "features on top of the validated core (Table XI). One design rule governs all of them: no feature introduces " +
      "a second model of the business. Every alert, projection, and what-if is computed by the same " +
      "feature-engineering, health-score, and forecasting code validated in Sections 4–5, so a decision-support " +
      "output cannot quietly disagree with the validated numbers shown elsewhere on the dashboard."
  ),
  dataTable(
    ["Feature", "Builds On", "Stored", "LLM Path"],
    [
      ["Action Planner", "Recommendation rules, health-score thresholds", "Yes", "Yes, with rule-based fallback"],
      ["Cash Runway Early Warning", "Cash-balance history, auto-select forecaster", "No", "No"],
      ["Goal Tracking", "Feature summary, auto-select forecaster", "Yes", "No"],
      ["Business DNA", "Health-score breakdown", "No", "No"],
      ["Digital Twin", "Ratio formulas, health score, burn-rate rule", "No", "No"],
      ["AI CFO Assistant", "All of the above, as context", "Yes (chat history)", "Yes, with rule-based fallback"],
      ["Multi-Agent Briefing", "Runway, risks, benchmarks, goals", "No", "Yes (per agent), with rule-based fallback"],
    ],
    [2200, 3200, 1300, 2400]
  ),
  caption("Table XI. Decision-support features, the validated components each one reuses, whether its output is stored, and whether it has an LLM path."),

  h2("6.1 Action Planner"),
  p(
    "Each recommendation carries a confidence (0–1), an estimated annualized monetary impact, and an " +
      "implementation difficulty (low, medium, or high), and the dashboard ranks recommendations by absolute " +
      "impact. In the rule-based path, a metric’s gap is how far it sits into its unhealthy range, scaled to 0–1 " +
      "(for operating margin below 10%, gap = (10 − margin) / 10). Confidence rises linearly with the gap from a " +
      "per-rule floor, and impact is a fixed fraction of the gap applied to annualized revenue or expenses (for " +
      "operating margin, 15% of the gap × annual expenses). These are deliberately order-of-magnitude estimates and " +
      "are presented to the user as estimates, not forecasts. When an LLM is available, it is prompted to return " +
      "the same three fields, grounded in the company’s own figures."
  ),

  h2("6.2 Cash Runway Early Warning"),
  p(
    "The monthly burn rate is the negative of the mean month-on-month change in cash balance over the trailing " +
      "three months, or zero when cash is flat or growing; runway is current cash divided by burn. A runway of " +
      "three months or less is critical and six months or less is a warning, and a dashboard banner appears only " +
      "in those two cases, so healthy companies are not shown a standing alert. As an independent cross-check, the " +
      "auto-select forecaster (Section 4.7) projects cash balance twelve months ahead and reports the first month " +
      "in which the projection is no longer positive. This projection is computed read-only, so it never " +
      "overwrites forecasts the user has saved."
  ),

  h2("6.3 Goal Tracking"),
  p(
    "A goal is a target value for revenue, profit, expenses, or cash balance by a chosen date. The metric’s value " +
      "when the goal is created is stored as its baseline, and progress is the share of the baseline-to-target " +
      "distance already covered, clamped to 0–100% and inverted for expenses, where lower is better. A raw " +
      "current-to-target ratio was rejected because it is meaningless for reduction goals and misleading when the " +
      "baseline already sits near the target. Whether a goal is on track is decided by forecasting the metric to " +
      "the target month with the same auto-select forecaster; beyond its twelve-month horizon, or with too little " +
      "history, the system reports that it cannot project instead of guessing."
  ),

  h2("6.4 Business DNA and Digital Twin"),
  p(
    "Business DNA plots the six health-score components (Table IV) on a radar chart, each normalized to a share " +
      "of its own point allocation so that components with different weights are comparable. The Digital Twin " +
      "lets an owner apply four hypothetical levers to the latest month: a revenue change (−50% to +100%), an " +
      "expense change (−50% to +100%, applied to both cost of goods sold and operating expenses), a debt change " +
      "(−100% to +100%), and a one-time cash injection. The levered month is passed through the production ratio " +
      "formulas and calculate_health_score() — the same function validated in Section 5.3 — and the simulated " +
      "runway applies the burn-rate rule of Section 6.2, reduced by the change in monthly operating profit. " +
      "Revenue growth and customer growth carry over unchanged, since a single hypothetical month has no new trend " +
      "from which to derive them, and nothing is stored. Table XII shows the twin applied to a synthetic " +
      "struggling test company."
  ),
  dataTable(
    ["Scenario", "Health Score", "Label", "Cash Runway"],
    [
      ["Baseline (no levers)", "6.92", "Critical", "0.2 months"],
      ["Expenses −30%", "16.55", "Critical", "No burn"],
      ["Expenses −20%, one-time cash injection of 5,000", "26.69", "Critical", "No burn"],
      ["Revenue +40%, expenses −30%", "36.27", "Poor", "No burn"],
    ],
    [3800, 1500, 1300, 1600]
  ),
  caption("Table XII. Digital Twin scenarios on a synthetic test company with declining revenue, costs above revenue, and about 0.2 months of cash (monthly burn of 108 in its reporting currency). Values were observed in the running system; they illustrate behavior and are not a validation."),

  h2("6.5 AI CFO Assistant"),
  p(
    "The conversational assistant answers questions using the company’s metrics, health score, risks, forecasts, " +
      "recommendations, cash runway, and goal progress as context. Every turn is stored, and the ten most recent " +
      "turns are sent to the LLM as conversation history, so follow-up questions resolve against what was just " +
      "discussed. The system prompt asks the assistant to act as a CFO — to explain what a number means and " +
      "recommend a next step — and to say plainly when the data needed to answer, such as a goal or a forecast, has " +
      "not been set up, rather than invent a figure. Without an API key, a rule-based fallback answers the same " +
      "question types, including runway and goal progress, from the same context."
  ),

  h2("6.6 Multi-Agent Briefing"),
  p(
    "The briefing follows a supervisor/specialist pattern [11]. Four specialist agents — Cash Flow, Risk, Growth, " +
      "and Goals — each receive only the data relevant to their domain (runway figures; detected risks and the " +
      "health score; revenue and customer growth with the industry percentile; goal progress) and each return a " +
      "severity (low, medium, or high), a short summary, and one recommended action. Because they share no state, " +
      "the specialists run concurrently. An orchestrator agent then receives only the four findings, never the " +
      "underlying figures, and writes a short executive briefing naming the most urgent issue and the next step. The " +
      "overall verdict is the worst severity among the specialists: high maps to Urgent, medium to Watch, and low to " +
      "Healthy. Bounding each agent’s context keeps its reasoning focused and makes every finding attributable to a " +
      "specific slice of data. Each agent, and the orchestrator, has an LLM path and a rule-based fallback. On the " +
      "test company of Table XII, the Cash Flow, Risk, and Growth agents each return high severity and the verdict " +
      "is Urgent; on a test company with growing revenue and cash, the verdict is not Urgent and the Cash Flow agent " +
      "returns low severity."
  ),

  h2("6.7 Defects Found in End-to-End Testing and Code Audit"),
  p(
    "A developer-side and user-side end-to-end test of the deployed system — API probes covering empty data, " +
      "malformed uploads, and cross-user access (78 of 80 checks passed, and all 20 cross-user access attempts " +
      "were refused), followed by a browser walk-through of every page as a new user — surfaced two defects in how " +
      "the system handled real uploads, and a follow-up code audit found two more. All four were fixed in the " +
      "deployed system."
  ),
  p([
    bold("Missing data read as zero. "),
    reg("The upload page invites an income statement on its own (revenue, costs, and profit). Fields a file " +
      "lacked were stored as 0, so a synthetic test company growing about 5% a month at a 28% profit margin " +
      "received a “critical, 0 months” cash-runway warning, a high-severity cash-flow risk, recommendations " +
      "built on a 0.00 cash ratio, and an “Urgent” briefing advising emergency financing, while the classifier " +
      "rated it Healthy. Its health score was 51.6 because missing cash scored 0 of 20 points while missing debt " +
      "scored the full 15. Un-uploaded figures are now unknown throughout: they are stored as NULL; risk rules, " +
      "recommendations, and benchmarks skip them; the classifier fills an unknown input with its training-set " +
      "median and never cites it as a reason; the runway warning reports that no cash balance has been uploaded; " +
      "and the health score leaves out unknown components and rescales the total over the known ones. The same " +
      "company now scores 81.5 and, with the outlier fix below, receives a Healthy briefing with no risk flags."),
  ]),
  p([
    bold("Outlier detector flagging growth. "),
    reg("The risk module’s Isolation Forest scored monthly levels with a fixed contamination of 0.15, which " +
      "forces about 15% of months to be labelled outliers. In a growing business the latest month is the most " +
      "extreme level, so it was flagged routinely, and more history made it worse. It was replaced by a robust " +
      "check on month-over-month changes: the latest month is flagged only if its change is unusual against the " +
      "company’s own history of changes by a modified z-score (median and median absolute deviation) above 3.5 " +
      "[13], and also differs from the typical change by more than 10 percentage points, and only once at least " +
      "12 months of history exist. Below that, the rule-based revenue-drop and expense checks still apply. " +
      "Table XIII compares the two detectors on simulated businesses."),
  ]),
  dataTable(
    ["Scenario (latest month)", "Previous: Isolation Forest", "Deployed: Robust Change Check"],
    [
      ["Steady growth, 6 months of history", "39.2%", "0.0%"],
      ["Steady growth, 12 months", "72.6%", "4.4%"],
      ["Steady growth, 24 months", "99.0%", "2.8%"],
      ["40% revenue drop, 12 months", "100%", "100%"],
      ["60% cost spike, 12 months", "100%", "100%"],
      ["60% cash drain, 12 months", "77.6%", "100%"],
    ],
    [3600, 2600, 2600]
  ),
  caption("Table XIII. Share of simulated businesses whose latest month is flagged as an outlier (500 per row; steady 3% monthly growth with 3% noise; shocks applied to the final month). For steady growth a flag is a false alarm; for a shock it is a correct detection. The 0.0% at 6 months reflects the deployed check’s 12-month minimum history, not detection skill."),

  p([
    bold("Simultaneous uploads splitting months. "),
    reg("Uploads are processed in the background, and nothing required one row per company and month. When an " +
      "income statement and a balance sheet were uploaded a moment apart — the natural way to use the upload page " +
      "— both were processed at once, neither saw the other’s rows, and each created its own: in five of five " +
      "trials, twelve months became twenty-four half-empty rows. Each company’s uploads are now merged one after " +
      "another under a database row lock, a unique constraint enforces one row per company and month, and a " +
      "migration merged the duplicates already stored. The same trial now yields twelve complete rows every time."),
  ]),
  p([
    bold("Classifier inputs on the wrong scale. "),
    reg("The deployed LightGBM classifier (Section 5.1) was trained on the Taiwan dataset’s normalized ratios — " +
      "both margin proxies lie between about 0.81 and 0.999, and the current ratio between 0.002 and 0.07, at the " +
      "1st–99th percentiles — but was passed the app’s plain percentages and ratios, such as a margin of 15 or a " +
      "current ratio of 2. Almost every real input therefore fell outside its training range: any profitable " +
      "company was rated Healthy at near-zero risk regardless of debt or cash, and any negative margin was rated " +
      "Critical. Inputs are now mapped onto the training scale by placing each value within a plausible range " +
      "(the health score’s own worst–best bounds where it has the feature) and taking the same quantile of the " +
      "training distribution, the inverse of the rank-quantile mapping in Section 4.6. The classifier then " +
      "responds to every input — an average business with 90% debt, almost no cash, and a current ratio of 0.5 " +
      "moves from Healthy to Warning — but it stays conservative: a clearly distressed test company (losses, 85% " +
      "debt, minimal cash, revenue down 15%) scored a risk of 0.0037, below the 0.008 Warning threshold, because " +
      "bankrupt firms sit in the extreme tails of the training population of listed companies, and no " +
      "small-business outcome data exist to calibrate the mapping. The user-facing Healthy/Warning/Critical " +
      "verdict therefore now comes from the health score, mapped by Study D’s own bankruptcy rates (Table IX): " +
      "Average → Healthy (0.30%), Poor → Warning (1.53%), and Critical → Critical (9.08%), with the higher Good and " +
      "Excellent bands also Healthy. The classifier is kept only to explain which factors drive risk (Section 5.2)."),
  ]),

  h2("6.8 Verification"),
  p(
    "The decision-support layer and these fixes are covered by automated tests (70 in the full suite). They " +
      "create healthy, struggling, and partial-data synthetic companies through the real HTTP API and upload " +
      "pipeline, and check runway severity, goal-progress arithmetic, lever effects, missing-data handling, " +
      "outlier behavior, report storage, chat persistence and per-owner privacy, and briefing verdicts. These " +
      "tests confirm that each feature behaves as designed; they do not show that its outputs improve decisions, " +
      "which is left to future work (Section 8)."
  ),
];

// ============================================================
// 7. DISCUSSION
// ============================================================
const discussionSection = [
  h1("7. Discussion"),
  h2("7.1 Practical Implications"),
  p(
    "The central practical finding is that AIBHA’s interpretable health score — not just its classifier — " +
      "carries real predictive validity (AUC 0.812) against actual business-failure outcomes. This matters " +
      "because SME owners and lenders consistently prefer explainable rubrics over opaque model scores; " +
      "demonstrating that an interpretable formula need not sacrifice much discriminative power relative to a " +
      "black-box classifier (whose production-subset ROC-AUC is 0.878) supports deploying the transparent score " +
      "as the user-facing headline metric, with the classifier and SHAP explanations as supporting detail — " +
      "which, after the scale defect described in Section 6.7, is exactly how the deployed system now works."
  ),
  p(
    "The SHAP/permutation-importance cross-validation methodology (Section 5.2) generalizes beyond this " +
      "application: any system that surfaces “why” explanations to end users from a tree-based model should " +
      "cross-check SHAP rankings against an independent, model-agnostic signal before trusting them, particularly " +
      "under small positive-class sizes where spurious splits are more likely."
  ),
  p(
    "The decision-support layer shows how a validated analytical core can be extended without diluting it. " +
      "Because every alert and what-if routes through validated code, the transparency of the health score " +
      "carries over to the simulator: an owner can trace a simulated score change to specific component shifts " +
      "on the Business DNA chart, rather than trusting a separate, unvalidated simulation model."
  ),
  h2("7.2 Limitations"),
  bulletPara("Single-country, single-decade source. The Taiwan dataset spans 1999–2009 in one economy; generalization of the classifier and health-score validation to modern SMEs in other markets is untested."),
  bulletPara("Cross-sectional, not longitudinal, classification data. The Taiwan dataset provides one snapshot per company, not the monthly time series AIBHA collects from real users, so the classifier and health score are validated on point-in-time financial ratios, not on the trajectories the deployed system actually tracks."),
  bulletPara("customer_growth_rate is unvalidated. No equivalent exists in the source dataset; this component (10 of the health score's 100 points) is excluded from Study D rather than approximated."),
  bulletPara("Small positive class. Only 220 bankrupt companies limit statistical power for detecting genuine signal in weaker features, and increase the risk of spurious SHAP attributions — the motivation for Section 4.5's cross-validation methodology."),
  bulletPara("National aggregates, not individual SME series. The FRED forecasting data are US national retail sub-sector aggregates, not individual company data; they validate relative model performance (which forecasting approach handles trend and seasonality better) rather than the absolute accuracy AIBHA would achieve on a specific uploaded company's noisier, more idiosyncratic series."),
  bulletPara("Approximate proxy features. Two of the seven production features (profit_margin_pct, revenue_growth_pct) are approximate proxies rather than exact matches to the source dataset's columns, documented explicitly in Table III."),
  bulletPara("Decision-support outputs are not outcome-validated. Runway thresholds (3 and 6 months), impact estimates, and agent severities are heuristics; unlike the classifier and health score, they have not been tested against real outcomes such as cash crises or realized savings. Likewise, the outlier check’s thresholds were chosen on simulated businesses (Table XIII), not on real company histories."),
  bulletPara("Classifier scale mapping is uncalibrated. Mapping the app’s inputs onto the Taiwan training scale assumes each feature is spread evenly across a plausible range; without small-business outcome data this cannot be checked, which is why the classifier explains risk but no longer decides the verdict (Section 6.7)."),
  bulletPara("LLM paths are not evaluated. The automated tests run without an API key, so only the rule-based fallbacks are verified; the quality of LLM-generated recommendations, chat answers, and briefings is unmeasured, as is the latency benefit of running specialist agents concurrently."),
  bulletPara("Simplified twin accounting. The Digital Twin recomputes net profit as revenue minus COGS and operating expenses, ignoring other items in reported net profit, and holds growth metrics fixed; with all levers at zero this produces a small discrepancy from the baseline score (6.93 vs. 6.92 on the test company in Table XII)."),
];

// ============================================================
// 7. FUTURE WORK & CONCLUSION
// ============================================================
const futureConclusionSection = [
  h1("8. Future Work"),
  p(
    "Three extensions planned in an earlier draft — a what-if digital twin, a multi-agent architecture, and a " +
      "cash early-warning system — are now implemented (Section 6). Remaining work includes: a user study measuring " +
      "whether the decision-support layer changes owners’ decisions; evaluating LLM versus rule-based outputs for " +
      "recommendations, chat, and briefings, including the latency and quality effects of the multi-agent design; " +
      "validating the runway warning against real cash-crisis outcomes; industry-specific KPI schemas beyond the " +
      "current generic financial-ratio set; and validation against real, anonymized SME financial data — rather " +
      "than a public bankruptcy-prediction benchmark — to address the external-validity limitation noted in " +
      "Section 7.2."
  ),
  h1("9. Conclusion"),
  p(
    "We presented AIBHA, an AI-powered business health analyzer for SMEs whose classification, forecasting, and " +
      "health-scoring components are validated against real-world data rather than only reported on synthetic " +
      "benchmarks. Beyond standard classifier benchmarking, we validated an interpretable health-score rubric " +
      "against real bankruptcy outcomes (AUC 0.812), cross-checked SHAP explanations against permutation " +
      "importance to separate reliable from spurious feature attributions, and used a rolling-origin forecast " +
      "backtest to both select a superior forecasting strategy and uncover a real production defect in Prophet’s " +
      "seasonality estimation — fixed in the deployed system as a direct consequence of this validation " +
      "methodology. On top of this validated core, a decision-support layer — action planning, a cash-runway " +
      "early warning, goal tracking, a digital-twin simulator, a conversational CFO assistant, and a multi-agent " +
      "briefing — turns validated measurements into recommended actions while routing every alert and what-if " +
      "through the same validated code paths. These results argue that empirical validation against real data, applied not just to a " +
      "system’s headline classifier but to every predictive and explanatory component, surfaces defects and " +
      "builds justified confidence that accuracy metrics reported on a held-out split alone do not."
  ),
];

// ============================================================
// REFERENCES
// ============================================================
function refPara(num, text) {
  const size = IEEE ? 16 : 20;
  return new Paragraph({
    alignment: IEEE ? AlignmentType.BOTH : undefined,
    children: [new TextRun({ text: `[${num}]  `, size }), new TextRun({ text, size })],
    spacing: { after: IEEE ? 40 : 120 },
    indent: { left: 360, hanging: 360 },
  });
}

const referencesSection = [
  h1("References"),
  refPara(1, "Taiwan Economic Journal, “Taiwanese Bankruptcy Prediction,” UCI Machine Learning Repository, 2020. DOI: 10.24432/C5004D."),
  refPara(2, "Federal Reserve Bank of St. Louis, “Advance Monthly Retail Trade Survey,” FRED Economic Data, US Census Bureau. https://fred.stlouisfed.org/"),
  refPara(3, "S. M. Lundberg and S.-I. Lee, “A Unified Approach to Interpreting Model Predictions,” in Advances in Neural Information Processing Systems 30 (NeurIPS), 2017."),
  refPara(4, "S. J. Taylor and B. Letham, “Forecasting at Scale,” The American Statistician, vol. 72, no. 1, pp. 37–45, 2018."),
  refPara(5, "T. Chen and C. Guestrin, “XGBoost: A Scalable Tree Boosting System,” in Proc. 22nd ACM SIGKDD Int. Conf. on Knowledge Discovery and Data Mining, 2016, pp. 785–794."),
  refPara(6, "G. Ke et al., “LightGBM: A Highly Efficient Gradient Boosting Decision Tree,” in Advances in Neural Information Processing Systems 30 (NeurIPS), 2017."),
  refPara(7, "A. V. Dorogush, V. Ershov, and A. Gulin, “CatBoost: Gradient Boosting with Categorical Features Support,” arXiv:1810.11363, 2018."),
  refPara(8, "L. Breiman, “Random Forests,” Machine Learning, vol. 45, no. 1, pp. 5–32, 2001."),
  refPara(9, "E. I. Altman, “Financial Ratios, Discriminant Analysis and the Prediction of Corporate Bankruptcy,” The Journal of Finance, vol. 23, no. 4, pp. 589–609, 1968."),
  refPara(10, "[Verify before submission] Original Taiwan Economic Journal dataset study — commonly cited as D. Liang, C.-F. Tsai, and H.-T. Wu, or C.-F. Liang et al., on financial ratios and corporate governance indicators in bankruptcy prediction; confirm exact authors/venue/year against the UCI dataset page before citing."),
  refPara(11, "Q. Wu et al., “AutoGen: Enabling Next-Gen LLM Applications via Multi-Agent Conversation,” arXiv:2308.08155, 2023."),
  refPara(12, "M. Grieves and J. Vickers, “Digital Twin: Mitigating Unpredictable, Undesirable Emergent Behavior in Complex Systems,” in Transdisciplinary Perspectives on Complex Systems, F.-J. Kahlen, S. Flumerfelt, and A. Alves, Eds. Springer, 2017, pp. 85–113."),
  refPara(13, "B. Iglewicz and D. C. Hoaglin, How to Detect and Handle Outliers, ASQC Basic References in Quality Control, vol. 16. Milwaukee, WI: ASQC Quality Press, 1993."),
  ...(IEEE ? [] : [p(""), p([ital("Note to author: "), reg("citations [1]–[9] are for well-established, widely-cited sources and are believed accurate, but should be checked against the target venue's exact citation style (IEEE/Springer) before submission. Reference [10] specifically needs verification — I was not fully certain of the exact author list/venue for the original paper introducing this dataset and have flagged it rather than guess. References [11]–[13] were added in later revisions (Section 6); all are well-known works, but check their details against the venue's style too.")])]),
];

// ---------- assemble document ----------

const body = [
  ...introSection,
  ...relatedWorkSection,
  ...archSection,
  ...methodSection,
  ...resultsSection,
  ...decisionSection,
  ...discussionSection,
  ...futureConclusionSection,
  ...referencesSection,
];
const LETTER_PAGE = { width: 12240, height: 15840 };
// IEEE conference template, US Letter: margins 0.75" top, 1" bottom, 0.625" sides; two 3.5" columns 0.25" apart.
const IEEE_MARGIN = { top: 1080, bottom: 1440, left: 900, right: 900 };

// Fig. 1 is too detailed for one column, so it sits in a full-width block between two-column sections.
const ieeeBody = ieeeOrder(body);
const figCap = ieeeBody.findIndex((x) => x.isFigureCaption);
const twoCol = (children) => ({
  properties: { type: SectionType.CONTINUOUS, page: { size: LETTER_PAGE, margin: IEEE_MARGIN }, column: { count: 2, space: 360 } },
  children,
});
const sections = IEEE
  ? [
      { properties: { page: { size: LETTER_PAGE, margin: IEEE_MARGIN } }, children: ieeeTitleBlock },
      twoCol([...ieeeAbstractBlock, ...ieeeBody.slice(0, figCap - 1)]),
      { properties: { type: SectionType.CONTINUOUS, page: { size: LETTER_PAGE, margin: IEEE_MARGIN } },
        children: ieeeBody.slice(figCap - 1, figCap + 1) },
      twoCol(ieeeBody.slice(figCap + 1)),
    ]
  : [
      {
        properties: { page: { size: LETTER_PAGE, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
        children: [...titleBlock, ...abstractBlock, new Paragraph({ children: [new PageBreak()] }), ...body],
      },
    ];

const doc = new Document({
  numbering,
  sections,
  styles: {
    default: {
      document: { run: IEEE ? { font: "Times New Roman", size: SIZE } : { font: "Calibri", size: 22 } },
    },
    heading1: IEEE ? { run: { font: "Times New Roman", size: SIZE, bold: false, color: "000000" } } : {
      run: { size: 28, bold: true, color: "1C1917" },
      paragraph: { spacing: { before: 360, after: 160 } },
    },
    heading2: IEEE ? { run: { font: "Times New Roman", size: SIZE, bold: false, italics: true, color: "000000" } } : {
      run: { size: 24, bold: true, color: "2B2621" },
    },
    heading3: IEEE ? { run: { font: "Times New Roman", size: SIZE, bold: false, italics: true, color: "000000" } } : {
      run: { size: 22, bold: true, italics: true, color: "453D31" },
    },
  },
});

const OUT = IEEE ? "AIBHA_paper_IEEE.docx" : "AIBHA_paper_draft.docx";
Packer.toBuffer(doc).then((buffer) => {
  fs.writeFileSync(__dirname + "/" + OUT, buffer);
  console.log("Wrote " + OUT);
});
