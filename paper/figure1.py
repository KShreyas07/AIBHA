import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

fig, ax = plt.subplots(figsize=(11, 5.6))
ax.set_xlim(0, 110); ax.set_ylim(0, 52.5); ax.axis("off")

def box(x, y, w, h, text, fill="#FFFFFF", edge="#2B2621", size=7.8, bold=False):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.25,rounding_size=1.2",
                                fc=fill, ec=edge, lw=1.1))
    ax.text(x + w / 2, y + h / 2, text, ha="center", va="center", fontsize=size,
            fontweight="bold" if bold else "normal", color="#1C1917", wrap=True)

def group(x, y, w, h, title):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.3,rounding_size=1.8",
                                fc="#F5F1E8", ec="#948A78", lw=1.0, ls="--"))
    ax.text(x + w / 2, y + h - 3.0, title, ha="center", va="center", fontsize=9, fontweight="bold", color="#453D31")

def arrow(x1, y1, x2, y2):
    ax.add_patch(FancyArrowPatch((x1, y1), (x2, y2), arrowstyle="-|>", mutation_scale=11, lw=1.1, color="#2B2621"))

# Ingestion column
group(0.5, 8, 21, 43.5, "Ingestion")
box(2.5, 36, 17, 6, "Upload\nCSV / Excel / PDF")
box(2.5, 25, 17, 6, "Cleaning\nmissing values, FX,\nduplicates, dates")
box(2.5, 14, 17, 6, "Feature engineering\n12 financial ratios")
arrow(11, 36, 11, 31); arrow(11, 25, 11, 20)

# Validated core
group(24, 8, 26, 43.5, "Validated ML core\n(Secs. 4-5)")
core = [("Classifier\nLightGBM + SHAP", 37), ("Forecaster\nauto-select ARIMA /\nProphet / linear", 28),
        ("Risk detection\nrules + robust outlier check", 19), ("Health score\n6 weighted components", 10)]
for text, y in core:
    box(26, y, 22, 6.5, text)
arrow(20, 17, 25.5, 17)

# Decision-support layer
group(54, 8, 34, 43.5, "Decision-support layer\n(Sec. 6)")
ds = [("Action Planner", 56, 37), ("Cash Runway\nwarning", 72, 37),
      ("Goal Tracking", 56, 28), ("Business DNA +\nDigital Twin", 72, 28),
      ("AI CFO chat\n(with memory)", 56, 19), ("Multi-agent\nbriefing", 72, 19)]
for text, x, y in ds:
    box(x, y, 14, 6.5, text, size=8)
ax.text(71, 12.2, "Every alert and what-if reuses the\nvalidated core's own code paths", ha="center",
        va="center", fontsize=7.5, style="italic", color="#453D31")
arrow(50.5, 28, 53.5, 28)

# Dashboard + store
box(92, 25, 16, 8, "React dashboard", fill="#2B2621", size=9, bold=True)
ax.texts[-1].set_color("#FFFFFF")
arrow(88.5, 29, 91.5, 29)
box(30, 0.5, 52, 4.5, "PostgreSQL: users, companies, financial data, predictions, forecasts,\nrecommendations, goals, chat messages, reports", fill="#FFFFFF", size=7.5)
arrow(37, 8, 37, 5.3); arrow(71, 8, 71, 5.3)

plt.savefig(__import__("os").path.join(__import__("os").path.dirname(__file__), "figure1_architecture.png"), dpi=220, bbox_inches="tight", facecolor="white")
print("ok")
