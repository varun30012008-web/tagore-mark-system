"""
AI/ML Prediction Module (v1 - heuristic + linear trend).

This module is intentionally isolated from the core marks-management system:
if it is disabled or fails, the rest of the application keeps working. It
consumes only already-computed internal exam percentages and produces an
ESTIMATED score range plus a confidence label - never a guaranteed result.

Swap-out path for a future, better model: implement a new class with the
same `predict(history: list[float]) -> PredictionResult` interface and wire
it into `services/prediction_service.py` in place of `HeuristicPredictor`.
"""
from dataclasses import dataclass
from typing import List, Optional

import numpy as np


@dataclass
class PredictionResult:
    predicted_min_pct: float
    predicted_max_pct: float
    confidence: str  # LOW / MEDIUM / HIGH
    trend: str  # IMPROVING / DECLINING / STABLE
    model_version: str = "heuristic-v1"


class HeuristicPredictor:
    """
    Fits a simple linear trend line over the student's historical internal
    exam percentages and projects forward, widening the uncertainty band
    when fewer data points are available.
    """

    def predict(self, percentage_history: List[float]) -> Optional[PredictionResult]:
        if not percentage_history:
            return None

        n = len(percentage_history)
        x = np.arange(n)
        y = np.array(percentage_history, dtype=float)

        if n == 1:
            projected = y[0]
            slope = 0.0
        else:
            slope, intercept = np.polyfit(x, y, 1)
            projected = slope * n + intercept  # project one step beyond the last exam

        projected = float(np.clip(projected, 0, 100))

        if n >= 5:
            confidence, band = "HIGH", 6.0
        elif n >= 3:
            confidence, band = "MEDIUM", 10.0
        else:
            confidence, band = "LOW", 15.0

        if slope > 1.0:
            trend = "IMPROVING"
        elif slope < -1.0:
            trend = "DECLINING"
        else:
            trend = "STABLE"

        low = max(0.0, projected - band)
        high = min(100.0, projected + band)

        return PredictionResult(
            predicted_min_pct=round(low, 1),
            predicted_max_pct=round(high, 1),
            confidence=confidence,
            trend=trend,
        )
