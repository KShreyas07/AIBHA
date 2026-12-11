"""Business Health Classification: Healthy / Warning / Critical.

Loads a LightGBM model trained offline on real company outcomes — the Taiwanese
Bankruptcy Prediction dataset (UCI ML Repository 572, DOI 10.24432/C5004D) — selected
after comparing RandomForest, XGBoost, LightGBM, and CatBoost on that real data
(backend/research/train_full_comparison.py, Study A/B; LightGBM won on PR-AUC).
See backend/app/ml/train_bankruptcy_classifier.py to retrain, and
backend/research/DATASET.md for the full data provenance and feature-mapping caveats.
"""
import json
from pathlib import Path

import joblib
import pandas as pd

from app.core.logging import get_logger

logger = get_logger(__name__)

ARTIFACTS_DIR = Path(__file__).parent / "artifacts"
MODEL_PATH = ARTIFACTS_DIR / "bankruptcy_classifier.joblib"
META_PATH = ARTIFACTS_DIR / "bankruptcy_classifier_meta.json"
TRAINING_DATA_PATH = ARTIFACTS_DIR / "bankruptcy_training_data.csv"

FEATURE_LABELS = {
    "current_ratio": "Current Ratio",
    "debt_ratio": "Debt Ratio",
    "cash_ratio": "Cash Ratio",
    "inventory_turnover": "Inventory Turnover",
    "operating_margin_pct": "Operating Margin",
    "profit_margin_pct": "Profit Margin",
    "revenue_growth_pct": "Revenue Growth",
}

# `inventory_turnover` is deliberately excluded from user-facing explanations: Study C
# (research/shap_analysis.py) found it has negative permutation importance — shuffling
# it doesn't hurt held-out performance, meaning the model isn't actually relying on real
# signal from it despite sometimes showing non-trivial SHAP values for a given
# prediction. The model still uses it internally (dropping it would mean retraining),
# but we don't present it to users as a trustworthy "reason".
EXPLANATION_EXCLUDED_FEATURES = {"inventory_turnover"}

# The app's features are plain percentages and ratios (margin 15, current ratio 2.0), but the model was
# trained on the research dataset's normalised ratios (every margin between 0.81 and 0.999), so raw app
# values fall outside anything it saw. Each input is placed within a plausible app range and swapped for
# the value at the same quantile of that feature's training distribution: the inverse of the rank-quantile
# mapping in research/validate_health_score.py. Ranges match the health score's worst..best bounds where it
# has the feature; all seven features are "higher = more of it" in both scales.
APP_RANGES = {
    "current_ratio": (0.0, 3.0),
    "debt_ratio": (0.0, 1.0),
    "cash_ratio": (0.0, 2.0),
    "inventory_turnover": (0.0, 4.0),
    "operating_margin_pct": (-10.0, 30.0),
    "profit_margin_pct": (-10.0, 25.0),
    "revenue_growth_pct": (-20.0, 20.0),
}


class RealDataClassifier:
    """Wraps the LightGBM model trained on real bankruptcy outcomes."""

    def __init__(self) -> None:
        self._model = joblib.load(MODEL_PATH)
        with open(META_PATH) as f:
            self._meta = json.load(f)
        self._model_feature_order = self._meta["feature_order"]
        self._training = pd.read_csv(TRAINING_DATA_PATH, usecols=self._model_feature_order)
        self._warning_threshold = self._meta["warning_threshold"]
        self._critical_threshold = self._meta["critical_threshold"]
        self._shap_explainer = None  # lazy — shap import/init is relatively expensive
        logger.info(
            "Loaded real-data bankruptcy classifier (LightGBM, trained %s, "
            "test ROC-AUC=%.4f, PR-AUC=%.4f)",
            self._meta["trained_at"], self._meta["test_metrics"]["roc_auc"],
            self._meta["test_metrics"]["pr_auc"],
        )

    def _row(self, features: dict) -> pd.DataFrame:
        values = []
        for f in self._model_feature_order:
            value = features.get(f)
            if value is None or pd.isna(value):
                position = 0.5  # never uploaded: the typical (median) training value, not 0
            else:
                lo, hi = APP_RANGES[f]
                position = min(max((value - lo) / (hi - lo), 0.0), 1.0)
            values.append(float(self._training[f].quantile(position)))
        return pd.DataFrame([values], columns=self._model_feature_order)

    def predict(self, features: dict) -> dict:
        row = self._row(features)
        risk_probability = float(self._model.predict_proba(row)[0][1])

        if risk_probability >= self._critical_threshold:
            health_class = "Critical"
            confidence = risk_probability
        elif risk_probability >= self._warning_threshold:
            health_class = "Warning"
            confidence = risk_probability
        else:
            health_class = "Healthy"
            confidence = 1 - risk_probability

        return {
            "health_class": health_class,
            "confidence": round(confidence, 4),
            "risk_probability": round(risk_probability, 5),
            "model_used": "lightgbm",
            "model_comparison": {
                "algorithm": self._meta["algorithm"],
                "validated_on": self._meta["source_dataset"],
                "test_roc_auc": self._meta["test_metrics"]["roc_auc"],
                "test_pr_auc": self._meta["test_metrics"]["pr_auc"],
                "note": "Selected by comparing RandomForest/XGBoost/LightGBM/CatBoost "
                        "on real outcomes — see research/results/full_comparison_report.md",
            },
        }

    def explain(self, features: dict, top_n: int = 3) -> list[dict]:
        """Top SHAP-contributing factors behind this company's risk prediction —
        "Risk Score = 84%, Reasons: ..." instead of a bare label. See
        research/shap_analysis.py (Study C) for the validation behind this."""
        import shap

        if self._shap_explainer is None:
            self._shap_explainer = shap.TreeExplainer(self._model)

        row = self._row(features)
        shap_values = self._shap_explainer.shap_values(row)
        if isinstance(shap_values, list):
            shap_values = shap_values[1]  # positive (at-risk) class contribution
        contributions = shap_values[0]

        ranked = sorted(
            zip(self._model_feature_order, contributions, row.iloc[0].values),
            key=lambda t: abs(t[1]),
            reverse=True,
        )
        factors = [
            {
                "feature": feature,
                "label": FEATURE_LABELS.get(feature, feature),
                "value": round(float(value), 4),
                "shap_contribution": round(float(contribution), 4),
                "increases_risk": bool(contribution > 0),
            }
            for feature, contribution, value in ranked
            # An imputed (never uploaded) feature is not a real reason about this company.
            if feature not in EXPLANATION_EXCLUDED_FEATURES and features.get(feature) is not None
        ]
        return factors[:top_n]


_classifier = None


def get_classifier() -> RealDataClassifier:
    global _classifier
    if _classifier is None:
        _classifier = RealDataClassifier()  # artifacts are committed; retrain with app/ml/train_bankruptcy_classifier.py
    return _classifier
