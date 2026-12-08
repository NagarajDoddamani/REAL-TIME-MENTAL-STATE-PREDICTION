#!/usr/bin/env python3
"""Nested participant-wise tuning for Logistic Regression feature profiles."""
from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path

import numpy as np
from sklearn.model_selection import GridSearchCV, GroupKFold
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from src.training.train_models import balance_indices_by_participant, metric_bundle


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
    names = list(manifest["feature_names"])
    profiles = {
        "all_304_features": names,
        "relative_spectrum_114_features": [n for n in names
            if n.endswith("_relative_power") or n.endswith("_spectral_entropy")],
    }
    y_all = np.asarray([int(row["label"]) for row in rows], dtype=int)
    groups_all = np.asarray([row["participant_id"] for row in rows], dtype=object)
    selected_indices, balance_report = balance_indices_by_participant(y_all, groups_all, args.balance_seed)
    rows = [rows[i] for i in selected_indices]
    y = y_all[selected_indices]
    groups = groups_all[selected_indices]
    participants = sorted(set(groups.tolist()), key=str.casefold)
    if len(participants) < 5:
        parser.error("nested group tuning requires at least five participants")

    outputs: dict[str, object] = {}
    prediction_rows: list[dict[str, object]] = []
    fold_rows: list[dict[str, object]] = []
    for profile_name, feature_names in profiles.items():
        X = np.asarray([[float(row[name]) for name in feature_names] for row in rows], dtype=float)
        if not np.isfinite(X).all():
            parser.error(f"non-finite values in profile {profile_name}")
        oof_pred = np.full(len(y), -1, dtype=int)
        oof_score = np.full(len(y), np.nan, dtype=float)
        for held_out in participants:
            test_mask = groups == held_out
            train_mask = ~test_mask
            inner_groups = groups[train_mask]
            inner_splits = min(4, len(set(inner_groups.tolist())))
            search = GridSearchCV(
                Pipeline([
                    ("scaler", StandardScaler()),
                    ("classifier", LogisticRegression(
                        max_iter=4000, class_weight="balanced", random_state=42,
                    )),
                ]),
                {"classifier__C": [0.01, 0.1, 1.0, 10.0, 100.0]},
                scoring="balanced_accuracy",
                cv=GroupKFold(n_splits=inner_splits),
                n_jobs=1,
                refit=True,
            )
            search.fit(X[train_mask], y[train_mask], groups=inner_groups)
            best = search.best_estimator_
            prediction = np.asarray(best.predict(X[test_mask]), dtype=int)
            class_order = list(best.classes_)
            score = np.asarray(best.predict_proba(X[test_mask])[:, class_order.index(1)], dtype=float)
            oof_pred[test_mask] = prediction
            oof_score[test_mask] = score
            fold_metric = metric_bundle(y[test_mask], prediction, score)
            fold_rows.append({
                "profile": profile_name,
                "held_out_participant": held_out,
                "selected_C": float(search.best_params_["classifier__C"]),
                "inner_group_balanced_accuracy": float(search.best_score_),
                "window_count": int(np.sum(test_mask)),
                "accuracy": fold_metric["accuracy"],
                "macro_f1": fold_metric["f1_macro"],
                "balanced_accuracy": fold_metric["balanced_accuracy"],
            })
        pooled = metric_bundle(y, oof_pred, oof_score)
        per_person = []
        for participant in participants:
            mask = groups == participant
            pm = metric_bundle(y[mask], oof_pred[mask], oof_score[mask])
            per_person.append({"participant_id": participant,
                               "accuracy": pm["accuracy"], "macro_f1": pm["f1_macro"]})
        outputs[profile_name] = {
            "feature_count": len(feature_names),
            "pooled_out_of_fold": pooled,
            "mean_participant_accuracy": float(np.mean([p["accuracy"] for p in per_person])),
            "mean_participant_macro_f1": float(np.mean([p["macro_f1"] for p in per_person])),
            "per_participant": per_person,
        }
        for index, row in enumerate(rows):
            prediction_rows.append({
                "profile": profile_name, "participant_id": row["participant_id"],
                "condition": row["condition"], "start_sample_index": row["start_sample_index"],
                "true_label": int(y[index]), "predicted_label": int(oof_pred[index]),
                "probability_stress": float(oof_score[index]),
            })

    args.output_dir.mkdir(parents=True, exist_ok=True)
    report = {
        "selection_protocol": "nested participant-group CV: inner GroupKFold selects C by balanced accuracy; outer LeaveOneGroupOut provides OOF estimates",
        "inner_C_candidates": [0.01, 0.1, 1.0, 10.0, 100.0],
        "participants": participants,
        "participant_count": len(participants),
        "balanced_window_count": int(len(y)),
        "class_counts": {str(label): int(np.sum(y == label)) for label in (0, 1)},
        "profiles": outputs,
        "warning": "internal nested estimates; no external cohort, no clinical validation",
    }
    (args.output_dir / "nested_tuning_results.json").write_text(
        json.dumps(report, indent=2, allow_nan=False), encoding="utf-8")
    for filename, fields, data in (
        ("nested_fold_metrics.csv", list(fold_rows[0]), fold_rows),
        ("nested_oof_predictions.csv", list(prediction_rows[0]), prediction_rows),
        ("balance_summary.csv", list(balance_report[0]), balance_report),
    ):
        with (args.output_dir / filename).open("w", encoding="utf-8", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=fields, lineterminator="\n")
            writer.writeheader()
            writer.writerows(data)
    for name, result in outputs.items():
        print(name, result["pooled_out_of_fold"]["accuracy"], result["pooled_out_of_fold"]["f1_macro"])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
