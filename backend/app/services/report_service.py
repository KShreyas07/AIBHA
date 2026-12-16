import io
from xml.sax.saxutils import escape  # Paragraph parses mini-HTML, so user/LLM text must be escaped
from datetime import datetime

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from sqlalchemy.orm import Session

from app.ml.feature_engineering import summarize_features
from app.models.company import Company
from app.models.forecast import Forecast
from app.models.recommendation import Recommendation
from app.models.report import Report
from app.services.agent_service import run_briefing
from app.services.cash_runway_service import get_cash_runway
from app.services.data_processing_service import get_company_financial_dataframe
from app.services.goal_service import list_goals
from app.services.prediction_service import get_latest_prediction
from app.utils.money import format_money

PRIORITY_ORDER = {"high": 0, "medium": 1, "low": 2}


def _fmt(value, spec: str, suffix: str = "") -> str:
    # A figure the company never uploaded prints as "Not uploaded", not 0.
    return "Not uploaded" if value is None else format(value, spec) + suffix


def generate_report(db: Session, company: Company) -> Report:
    df = get_company_financial_dataframe(db, company.id)
    if df.empty:
        raise ValueError("No processed financial data available for this company yet")

    features = summarize_features(df)
    prediction = get_latest_prediction(db, company.id)
    recommendations = (
        sorted(db.query(Recommendation).filter(Recommendation.company_id == company.id).all(),
               key=lambda r: PRIORITY_ORDER.get(r.priority, 1))
    )
    forecasts = (
        db.query(Forecast).filter(Forecast.company_id == company.id, Forecast.metric == "revenue").order_by(Forecast.period).limit(6).all()
    )

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=2 * cm, bottomMargin=2 * cm,
                            title=f"BizPulse Health Report — {company.name}", author="BizPulse")
    styles = getSampleStyleSheet()
    story = []

    story.append(Paragraph(f"BizPulse Health Report — {company.name}", styles["Title"]))
    story.append(Paragraph(f"Generated {datetime.utcnow().strftime('%Y-%m-%d')} · {company.industry} · {company.country} · amounts in {company.currency}", styles["Normal"]))
    story.append(Spacer(1, 0.5 * cm))

    story.append(Paragraph("Executive Summary", styles["Heading2"]))
    health_class = prediction.health_class if prediction else "N/A"
    health_score = float(prediction.health_score) if prediction else 0
    story.append(Paragraph(
        f"{company.name} is currently classified as <b>{health_class}</b> with a Business Health Score of "
        f"<b>{health_score}/100</b>. Latest monthly revenue is {_fmt(features['revenue'], ',.2f')} with a profit margin of "
        f"{_fmt(features['profit_margin_pct'], '.1f', '%')} and revenue growth of {_fmt(features['revenue_growth_pct'], '.1f', '%')}.",
        styles["Normal"],
    ))
    story.append(Spacer(1, 0.4 * cm))

    story.append(Paragraph("Financial Summary", styles["Heading2"]))
    fin_table_data = [["Metric", "Value"]] + [
        [k.replace("_", " ").title(), _fmt(v, ",.2f")] for k, v in features.items()
    ]
    fin_table = Table(fin_table_data, colWidths=[8 * cm, 8 * cm])
    fin_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1f2937")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
    ]))
    story.append(fin_table)
    story.append(Spacer(1, 0.4 * cm))

    story.append(Paragraph("Health Score Breakdown", styles["Heading2"]))
    breakdown = (prediction.health_score_breakdown or {}).get("points", {}) if prediction else {}
    hs_table_data = [["Component", "Points"]] + [[k.replace("_", " ").title(), "Not uploaded" if v is None else v] for k, v in breakdown.items()]
    hs_table = Table(hs_table_data, colWidths=[8 * cm, 8 * cm])
    hs_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1f2937")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
    ]))
    story.append(hs_table)
    story.append(Spacer(1, 0.4 * cm))

    story.append(Paragraph("Risk Analysis", styles["Heading2"]))
    risks = prediction.risks if prediction else []
    if risks:
        for r in risks:
            story.append(Paragraph(f"• <b>{r['type']}</b> ({r['severity']}): {r['description']}", styles["Normal"]))
    else:
        story.append(Paragraph("No significant risks detected.", styles["Normal"]))
    story.append(Spacer(1, 0.4 * cm))

    story.append(Paragraph("Revenue Forecast (Next 6 Months)", styles["Heading2"]))
    if forecasts:
        fc_data = [["Period", "Predicted Revenue"]] + [
            [f.period.strftime("%Y-%m"), f"{float(f.predicted_value):,.2f}"] for f in forecasts
        ]
        fc_table = Table(fc_data, colWidths=[8 * cm, 8 * cm])
        fc_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1f2937")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ]))
        story.append(fc_table)
    else:
        story.append(Paragraph("No forecast generated yet.", styles["Normal"]))
    story.append(Spacer(1, 0.4 * cm))

    story.append(Paragraph("AI Recommendations", styles["Heading2"]))
    if recommendations:
        for rec in recommendations:
            story.append(Paragraph(f"• [{rec.priority.upper()}] {escape(rec.text)}", styles["Normal"]))
    else:
        story.append(Paragraph("No recommendations generated yet.", styles["Normal"]))
    story.append(Spacer(1, 0.4 * cm))

    story.append(Paragraph("Cash Runway", styles["Heading2"]))
    try:
        runway = get_cash_runway(db, company.id)
        months = ("stable or growing, with no runway limit" if runway["runway_months"] is None
                  else f"{runway['runway_months']} months ({runway['severity']})")
        story.append(Paragraph(
            f"Cash {format_money(runway['current_cash'], company.currency)}; average monthly burn "
            f"{format_money(runway['avg_monthly_burn'], company.currency)}; runway {months}.", styles["Normal"]))
    except ValueError as exc:  # e.g. no cash balance uploaded
        story.append(Paragraph(f"{escape(str(exc))}.", styles["Normal"]))
    story.append(Spacer(1, 0.4 * cm))

    story.append(Paragraph("Goals", styles["Heading2"]))
    goals = list_goals(db, company.id)
    for g in goals:
        status = ("achieved" if g["achieved"] else "on track" if g["on_track"]
                  else "off track" if g["on_track"] is False else "progress can't be projected yet")
        story.append(Paragraph(
            f"• {escape(g['label'])}: {g['progress_pct']:.0f}% of the way to {format_money(g['target_value'], company.currency)}, "
            f"{status} for {g['target_date']}.", styles["Normal"]))
    if not goals:
        story.append(Paragraph("No goals set yet.", styles["Normal"]))
    story.append(Spacer(1, 0.4 * cm))

    story.append(Paragraph("AI Briefing", styles["Heading2"]))
    briefing = run_briefing(db, company)
    story.append(Paragraph(f"<b>{briefing['overall_verdict']}.</b> {escape(briefing['executive_summary'])}", styles["Normal"]))

    doc.build(story)

    report = Report(company_id=company.id, content=buffer.getvalue(), report_type="full")
    db.add(report)
    db.commit()
    db.refresh(report)
    return report
