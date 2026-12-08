#!/usr/bin/env python3
"""Evaluate frequency-only EEG features with participant-held-out folds.

This prespecified profile removes amplitude/time-domain features and absolute
band powers, retaining relative band power and normalized spectral entropy.
The source training table is read-only; results are written to a separate run.
"""
from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path

import numpy as np

from src.training.train_models import (
    balance_indices_by_participant,
    evaluate_loso,
    model_factories,
)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--features", type=Path, required=True)
    parser.add_argument("--feature-manifest", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--balance-seed", type=int, default=42)
    args = parser.parse_args()

    manifest = json.loads(args.feature_manifest.read_text(encoding="utf-8"))
    with args.features.open("r", encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    all_features = list(manifest["feature_names"])
    selected = [name for name in all_features
                if name.endswith("_relative_power") or name.endswith("_spectral_entropy")]
    if not selected:
        parser.error("feature manifest has no relative-power or spectral-entropy features")

    y = np.asarray([int(row["label"]) for row in rows], dtype=int)
    groups = np.asarray([row["participant_id"] for row in rows], dtype=object)
    X = np.asarray([[float(row[name]) for name in selected] for row in rows], dtype=np.float64)
    if not np.isfinite(X).all():
        parser.error("selected frequency features contain non-finite values")

    kept, balance_report = balance_indices_by_participant(y, groups, args.balance_seed)
    X, y, groups = X[kept], y[kept], groups[kept]
    selected_rows = [rows[i] for i in kept]
    factories = model_factories()
    candidates = {name: factories[name] for name in ("logistic_regression", "mlp_neural_net")}
    comparison, folds, predictions = evaluate_loso(X, y, groups, selected_rows, candidates)

    args.output_dir.mkdir(parents=True, exist_ok=True)
    (args.output_dir / "frequency_profile_results.json").write_text(json.dumps({
        "profile": "relative_band_power_plus_normalized_spectral_entropy",
        "features": selected,
        "feature_count": len(selected),
        "participants": sorted(set(groups.tolist()), key=str.casefold),
        "window_count": int(len(y)),
        "class_window_counts": {str(label): int(np.sum(y == label)) for label in (0, 1)},
        "balancing": "deterministic per-participant undersampling; seed=" + str(args.balance_seed),
        "evaluation": "leave-one-participant-out; scaling and MLP early stopping fit within training participants",
        "models": comparison,
        "interpretation": "exploratory comparison; not external validation or clinical accuracy",
    }, indent=2, allow_nan=False), encoding="utf-8")
    for filename, fieldnames, output_rows in (
        ("fold_metrics.csv", list(folds[0]), folds),
        ("out_of_fold_predictions.csv", list(predictions[0]), predictions),
        ("balance_summary.csv", list(balance_report[0]), balance_report),
    ):
        with (args.output_dir / filename).open("w", encoding="utf-8", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=fieldnames, lineterminator="\n")
            writer.writeheader()
            writer.writerows(output_rows)
    print(f"Compared {len(candidates)} models on {len(selected)} frequency features, "
          f"{len(set(groups.tolist()))} participants, {len(y)} balanced windows.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
