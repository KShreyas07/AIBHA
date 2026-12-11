import uuid

from sqlalchemy.orm import Session

from app.ml.classification import get_classifier
from app.ml.feature_engineering import apply_industry, summarize_features
from app.ml.health_score import calculate_health_score
from app.ml.risk_detection import detect_risks
from app.models.company import Company
from app.models.prediction import Prediction
from app.services.data_processing_service import get_company_financial_dataframe


# From the paper's Study D (real bankruptcy rate by band): Average 0.30%, Poor 1.53% (5x Average),
# Critical 9.08% (about 3x the 3.2% base rate).
HEALTH_CLASS_BY_LABEL = {"Excellent": "Healthy", "Good": "Healthy", "Average": "Healthy",
                         "Poor": "Warning", "Critical": "Critical"}


def run_prediction(db: Session, company_id: uuid.UUID) -> Prediction:
    df = get_company_financial_dataframe(db, company_id)
    if df.empty:
        raise ValueError("No processed financial data available for this company yet")

    features = apply_industry(summarize_features(df), db.get(Company, company_id).industry)
    health = calculate_health_score(features)
    # The verdict comes from the health score: it's the metric validated against real bankruptcy outcomes
    # (AUC 0.81). The bankruptcy classifier, trained on listed Taiwanese firms, can't be calibrated to small
    # businesses' figures, so it's kept only to explain which factors drive the risk.
    health_class = HEALTH_CLASS_BY_LABEL[health["label"]]
    risks = detect_risks(df, features)

    classifier = get_classifier()
    if hasattr(classifier, "explain") and health_class != "Healthy":
        # Only surface model-driven "reasons" when there's actually elevated risk to
        # explain — for a Healthy company these SHAP contributions are individually
        # tiny and not a meaningful "why", just noise around a near-zero prediction.
        for factor in classifier.explain(features):
            risks.append({
                "type": f"Key Risk Factor: {factor['label']}",
                "severity": "high" if factor["increases_risk"] else "low",
                "description": (
                    f"{factor['label']} is one of the strongest drivers of this "
                    f"risk assessment (SHAP contribution "
                    f"{factor['shap_contribution']:+.3f})."
                ),
            })

    prediction = Prediction(
        company_id=company_id,
        health_class=health_class,
        health_score=health["score"],
        health_score_breakdown={"label": health["label"], "points": health["breakdown"]},
        model_used="health_score",
        model_confidence=None,
        risks=risks,
    )
    db.add(prediction)
    db.commit()
    db.refresh(prediction)
    return prediction


def get_latest_prediction(db: Session, company_id: uuid.UUID) -> Prediction | None:
    return (
        db.query(Prediction)
        .filter(Prediction.company_id == company_id)
        .order_by(Prediction.created_at.desc())
        .first()
    )
