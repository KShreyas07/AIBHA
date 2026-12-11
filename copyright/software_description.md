# AIBHA – AI Business Health Analyzer: description of the work

**Class:** Literary work — computer software (source code)
**Version deposited:** commit `d56dd47`, 11 December 2026
**Developed:** 30 August – 11 December 2026, as a B.E. final-year project, Ramrao Adik Institute of Technology
**Author(s):** Shreyas Khandekar [FILL: co-authors, if any]

## Purpose

AIBHA helps a small or medium business understand its financial health. The owner uploads monthly financial
records (CSV, Excel or PDF), and the software cleans them, computes financial ratios, scores the business's
health out of 100, forecasts the coming months, flags risks with the reasons behind them, and recommends what
to do next.

## Functions

1. **Data ingestion and cleaning:** parses CSV, Excel and PDF statements; recognises column names and date
   formats; converts amounts into the company's currency; merges an income statement and a balance sheet into
   one record per month; treats figures that were never uploaded as unknown, not zero.
2. **Feature engineering:** revenue growth, profit and operating margins, cash, current and debt ratios,
   inventory turnover and customer growth, recomputed across the full history whenever new data arrives.
3. **Health score:** an interpretable weighted score (0–100) over six components, rescaled over the components
   whose data is known, mapped to a Healthy / Warning / Critical verdict.
4. **Risk detection and explanation:** rule-based risk checks, a robust outlier check on month-over-month
   changes, and SHAP explanations from a LightGBM bankruptcy-risk model.
5. **Forecasting:** selects ARIMA, Prophet or a linear model per metric for revenue, profit, expenses and cash
   flow over 6–12 months.
6. **Decision support:** action planner, Business DNA radar chart, cash-runway early warning, goal tracking, a
   digital-twin what-if simulator, an AI CFO chat assistant, and a multi-agent briefing in which specialist
   agents report to an orchestrator.
7. **Reports and benchmarks:** downloadable PDF reports and comparison with industry benchmarks.
8. **Accounts and security:** registration, sign-in with tokens, password change, failed-login lockout, and
   per-owner data isolation.

## Structure

- **Backend** (`backend/app`, Python): a FastAPI web API with SQLAlchemy models, database migrations, the
  services above and the machine-learning modules.
- **Frontend** (`frontend/src`, JavaScript/React): a responsive single-page application with dashboards and
  charts for each function.
- **Deployment:** Docker containers with a PostgreSQL database; publicly hosted since 11 December 2026.

## What is original

All 95 source files listed in the deposit (6,678 lines) were written for this project: the data pipeline, the
health-score formula and its validation approach, the risk rules, the forecasting selection logic, the
decision-support features, the multi-agent briefing and the user interface. Open-source libraries and the
public datasets used for training and validation are not claimed.
