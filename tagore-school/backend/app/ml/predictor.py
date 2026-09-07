"""
AI/ML Prediction Engine — v2 (Advanced Multi-Factor Model)
===========================================================
Uses: Weighted Linear Regression, Exponential Smoothing,
Consistency Scoring, Subject Hotspot Analysis, Smart Clamping.
"""
from dataclasses import dataclass, field
from typing import List, Optional, Dict

import numpy as np


@dataclass
class PredictionResult:
    predicted_min_pct: float
    predicted_max_pct: float
    confidence: str          # LOW / MEDIUM / HIGH
    trend: str               # IMPROVING / DECLINING / STABLE
    model_version: str = "advanced-v2"
    insights: List[str] = field(default_factory=list)
    projected_pct: float = 0.0


class AdvancedPredictor:
    """
    Multi-factor weighted prediction engine.
    Produces a realistic score range with actionable insights.
    """

    def predict(
        self,
        percentage_history: List[float],
        subject_averages: Optional[Dict[str, float]] = None,
        board_max: float = 500.0,
    ) -> Optional[PredictionResult]:
        if not percentage_history:
            return None

        n = len(percentage_history)
        y = np.array(percentage_history, dtype=float)
        x = np.arange(n, dtype=float)

        # 1. Weighted Linear Regression (recent exams count more)
        decay = 0.7 ** np.arange(n - 1, -1, -1)
        weights = decay / decay.sum()

        if n == 1:
            projected = y[0]
            slope = 0.0
            residual_std = 0.0
        else:
            w_mean_x = np.average(x, weights=weights)
            w_mean_y = np.average(y, weights=weights)
            cov_xy = np.sum(weights * (x - w_mean_x) * (y - w_mean_y))
            var_x = np.sum(weights * (x - w_mean_x) ** 2)
            slope = cov_xy / var_x if var_x > 0 else 0.0
            intercept = w_mean_y - slope * w_mean_x
            projected = slope * n + intercept

            y_hat = slope * x + intercept
            residuals = y - y_hat
            residual_std = float(np.sqrt(np.average(residuals ** 2, weights=weights)))

        projected = float(np.clip(projected, 0, 100))

        # 2. Consistency Score
        if n < 2:
            consistency_std = 15.0
        else:
            consistency_std = float(np.std(y, ddof=1))

        # 3. Confidence Calibration
        if n >= 5 and consistency_std < 8:
            confidence = "HIGH"
            base_band = max(4.0, residual_std * 1.5)
        elif n >= 3 or (n == 2 and consistency_std < 10):
            confidence = "MEDIUM"
            base_band = max(8.0, residual_std * 2.0 + consistency_std * 0.3)
        else:
            confidence = "LOW"
            base_band = max(14.0, consistency_std * 0.8 + 10.0)

        # 4. Trend via Exponential Smoothing
        alpha = 0.4
        smoothed = [y[0]]
        for val in y[1:]:
            smoothed.append(alpha * val + (1 - alpha) * smoothed[-1])
        smoothed = np.array(smoothed)

        if n >= 2:
            smoothed_slope = float(np.polyfit(x, smoothed, 1)[0])
        else:
            smoothed_slope = slope

        if smoothed_slope > 1.5:
            trend = "IMPROVING"
            projected = min(100.0, projected + 1.5)
        elif smoothed_slope < -1.5:
            trend = "DECLINING"
            projected = max(0.0, projected - 1.5)
        else:
            trend = "STABLE"

        # 5. Smart Clamping
        historical_min = float(y.min())
        historical_max = float(y.max())
        low  = max(historical_min - 5.0, projected - base_band, 0.0)
        high = min(historical_max + 5.0, projected + base_band, 100.0)
        if high < low:
            high = min(low + 5.0, 100.0)

        # 6. Insights
        insights = _generate_insights(
            trend, n, confidence, consistency_std,
            historical_max, subject_averages, board_max
        )

        return PredictionResult(
            predicted_min_pct=round(low, 1),
            predicted_max_pct=round(high, 1),
            confidence=confidence,
            trend=trend,
            projected_pct=round(projected, 1),
            insights=insights,
        )


def _generate_insights(
    trend: str,
    n: int,
    confidence: str,
    std: float,
    historical_max: float,
    subject_averages: Optional[Dict[str, float]],
    board_max: float,
) -> List[str]:
    insights = []

    if trend == "IMPROVING":
        insights.append("Your scores are improving — keep this momentum going into the board exam!")
    elif trend == "DECLINING":
        insights.append("Your recent scores show a decline. Focus on revision and seek teacher support now.")
    else:
        insights.append("Your performance is steady. Push for consistent improvement in every subject.")

    if n >= 2:
        if std < 5:
            insights.append("Excellent consistency — you perform reliably across all exams.")
        elif std > 15:
            insights.append("High score variation detected. Work on being consistently prepared.")

    if confidence == "LOW":
        insights.append(f"Only {n} exam(s) recorded. More internal tests will increase prediction accuracy.")
    elif confidence == "HIGH":
        insights.append("Prediction confidence is HIGH based on your strong exam history.")

    if subject_averages:
        weak = {s: v for s, v in subject_averages.items() if v < 60}
        if weak:
            worst = min(weak, key=weak.get)
            insights.append(f"Focus on {worst} ({weak[worst]:.1f}%) — it is bringing your total down the most.")
        strong = {s: v for s, v in subject_averages.items() if v >= 90}
        if strong:
            best = max(strong, key=strong.get)
            insights.append(f"{best} is your strongest subject ({strong[best]:.1f}%) — great work!")

    insights.append(f"Predicted range is out of {int(board_max)} marks (TN State Board standard for your class).")

    return insights


# Keep backward-compatible alias
HeuristicPredictor = AdvancedPredictor
