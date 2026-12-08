#!/usr/bin/env python3
"""Compare fixed ensemble sizes using already-computed fold-local OOF scores."""
from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path

import numpy as np

from src.training.train_models import metric_bundle


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--predictions", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()

    keys = ("participant_id", "condition", "start_sample_index", "end_sample_index_exclusive")
    windows: dict[tuple[str, ...], dict[str, float | int]] = {}
    with args.predictions.open("r", encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            key = tuple(row[name] for name in keys)
            record = windows.setdefault(key, {"true_label": int(row["true_label"])})
            if int(record["true_label"]) != int(row["true_label"]):
                parser.error(f"conflicting labels for window {key}")
            model = row["model"]
            if model in record:
                parser.error(f"duplicate {model} prediction for window {key}")
            record[model] = float(row["probability_stress"])

    members = {
        "four_model_blend": ["logistic_regression", "random_forest", "svm_rbf", "xgboost"],
        "five_model_blend": ["logistic_regression", "random_forest", "svm_rbf", "xgboost", "mlp_neural_net"],
    }
    result: dict[str, object] = {
        "method": "average fold-local out-of-fold stress probabilities; threshold 0.5; same LOSO folds",
        "selection_warning": "comparison is internal to this cohort; selecting among blends on the same OOF results requires independent confirmation",
        "window_count": len(windows),
        "participant_count": len({key[0] for key in windows}),
        "blends": {},
    }
    for name, model_names in members.items():
        absent = [model for model in model_names if any(model not in row for row in windows.values())]
        if absent:
            parser.error(f"missing fold-local scores for {absent}")
        y = np.asarray([int(row["true_label"]) for row in windows.values()], dtype=int)
        score = np.asarray([np.mean([float(row[model]) for model in model_names])
                            for row in windows.values()], dtype=float)
        prediction = (score > 0.5).astype(int)
        pooled = metric_bundle(y, prediction, score)
        participant_results = []
        for participant in sorted({key[0] for key in windows}, key=str.casefold):
            idx = np.asarray([key[0] == participant for key in windows], dtype=bool)
            metrics = metric_bundle(y[idx], prediction[idx], score[idx])
            participant_results.append({"participant_id": participant, **{
                k: metrics[k] for k in ("accuracy", "f1_macro", "balanced_accuracy")
            }})
        result["blends"][name] = {
            "base_models": model_names,
            "pooled_out_of_fold": pooled,
            "mean_participant_accuracy": float(np.mean([m["accuracy"] for m in participant_results])),
            "mean_participant_macro_f1": float(np.mean([m["f1_macro"] for m in participant_results])),
            "per_participant": participant_results,
        }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2, allow_nan=False), encoding="utf-8")
    print(f"Saved fixed four- and five-model blend comparison for {len(windows)} OOF windows.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
