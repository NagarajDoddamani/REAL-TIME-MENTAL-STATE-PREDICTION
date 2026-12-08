#!/usr/bin/env python3
"""Explore supervised per-person calibration with a future-block holdout.

For each participant, early labeled baseline/stress windows train a personal
classifier; later windows test it. A temporal gap prevents overlapping windows
from crossing the train/test boundary. This evaluates personalization, not
unseen-participant performance or clinical accuracy.
"""
from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, balanced_accuracy_score, f1_score, confusion_matrix
from sklearn.neural_network import MLPClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--features", type=Path, required=True)
    parser.add_argument("--feature-manifest", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()

    manifest = json.loads(args.feature_manifest.read_text(encoding="utf-8"))
    with args.features.open("r", encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    features = [name for name in manifest["feature_names"]
                if name.endswith("_relative_power") or name.endswith("_spectral_entropy")]
    models = {
        "personal_logistic_regression": lambda: Pipeline([
            ("scaler", StandardScaler()),
            ("classifier", LogisticRegression(C=1.0, class_weight="balanced", max_iter=3000)),
        ]),
        "personal_rbf_svm": lambda: Pipeline([
            ("scaler", StandardScaler()),
            ("classifier", SVC(C=1.0, kernel="rbf", gamma="scale", class_weight="balanced")),
        ]),
        "personal_mlp": lambda: Pipeline([
            ("scaler", StandardScaler()),
            ("classifier", MLPClassifier(
                hidden_layer_sizes=(16,), alpha=1.0, batch_size=32,
                learning_rate_init=0.001, max_iter=250, early_stopping=False,
                n_iter_no_change=10, random_state=42,
            )),
        ]),
    }
    by_person: dict[str, list[dict[str, str]]] = {}
    for row in rows:
        by_person.setdefault(row["participant_id"], []).append(row)

    outputs: dict[str, list[dict[str, object]]] = {name: [] for name in models}
    fold_summary: list[dict[str, object]] = []
    for participant, person_rows in sorted(by_person.items(), key=lambda item: item[0].casefold()):
        train_rows: list[dict[str, str]] = []
        test_rows: list[dict[str, str]] = []
        for label in (0, 1):
            class_rows = sorted(
                (row for row in person_rows if int(row["label"]) == label),
                key=lambda row: int(row["start_sample_index"]),
            )
            # 50% calibration / 20% temporal gap / 30% later test block.
            train_end = int(len(class_rows) * 0.50)
            test_start = int(np.ceil(len(class_rows) * 0.70))
            train_class = class_rows[:train_end]
            test_class = class_rows[test_start:]
            while train_class and test_class and (
                int(test_class[0]["start_sample_index"])
                - int(train_class[-1]["end_sample_index_exclusive"]) < 2000
            ):
                train_class.pop()
            train_rows.extend(train_class)
            test_rows.extend(test_class)
        if not train_rows or not test_rows or {int(r["label"]) for r in train_rows} != {0, 1}:
            fold_summary.append({"participant_id": participant, "status": "skipped",
                                 "reason": "insufficient labeled windows after temporal gap"})
            continue
        # Equal class weights by deterministic downsampling of calibration rows.
        per_class = {label: [r for r in train_rows if int(r["label"]) == label] for label in (0, 1)}
        keep = min(map(len, per_class.values()))
        train_rows = per_class[0][:keep] + per_class[1][:keep]
        X_train = np.asarray([[float(r[f]) for f in features] for r in train_rows], dtype=float)
        y_train = np.asarray([int(r["label"]) for r in train_rows], dtype=int)
        X_test = np.asarray([[float(r[f]) for f in features] for r in test_rows], dtype=float)
        y_test = np.asarray([int(r["label"]) for r in test_rows], dtype=int)
        if set(y_test.tolist()) != {0, 1}:
            fold_summary.append({"participant_id": participant, "status": "skipped",
                                 "reason": "later test block does not contain both classes"})
            continue
        fold_summary.append({"participant_id": participant, "status": "evaluated",
                             "calibration_windows": int(len(y_train)),
                             "test_windows": int(len(y_test)),
                             "calibration_per_class": int(keep)})
        for name, factory in models.items():
            model = factory().fit(X_train, y_train)
            predicted = np.asarray(model.predict(X_test), dtype=int)
            for index, row in enumerate(test_rows):
                outputs[name].append({
                    "participant_id": participant,
                    "condition": row["condition"],
                    "start_sample_index": row["start_sample_index"],
                    "true_label": int(y_test[index]),
                    "predicted_label": int(predicted[index]),
                })

    summary: dict[str, object] = {
        "profile": "within-person labeled calibration on first half; later 30% block tested",
        "features": features,
        "feature_count": len(features),
        "temporal_gap": "middle 20% plus at least one 4-second window between train and test",
        "warning": "personalized experimental-condition evaluation; not comparable to unseen-participant LOSO and not clinical accuracy",
        "participants_evaluated": sum(row["status"] == "evaluated" for row in fold_summary),
        "participants_skipped": [row for row in fold_summary if row["status"] == "skipped"],
        "models": {},
    }
    args.output_dir.mkdir(parents=True, exist_ok=True)
    for name, output in outputs.items():
        y_true = np.asarray([int(row["true_label"]) for row in output], dtype=int)
        y_pred = np.asarray([int(row["predicted_label"]) for row in output], dtype=int)
        participant_f1 = []
        participant_acc = []
        for participant in sorted({str(row["participant_id"]) for row in output}, key=str.casefold):
            mask = np.asarray([row["participant_id"] == participant for row in output])
            participant_f1.append(float(f1_score(y_true[mask], y_pred[mask], average="macro", zero_division=0)))
            participant_acc.append(float(accuracy_score(y_true[mask], y_pred[mask])))
        summary["models"][name] = {
            "pooled_accuracy": float(accuracy_score(y_true, y_pred)),
            "pooled_macro_f1": float(f1_score(y_true, y_pred, average="macro", zero_division=0)),
            "pooled_balanced_accuracy": float(balanced_accuracy_score(y_true, y_pred)),
            "mean_participant_accuracy": float(np.mean(participant_acc)),
            "mean_participant_macro_f1": float(np.mean(participant_f1)),
            "confusion_matrix": confusion_matrix(y_true, y_pred, labels=(0, 1)).tolist(),
            "participant_count": len(participant_acc),
            "test_window_count": int(len(y_true)),
        }
        with (args.output_dir / f"{name}_predictions.csv").open("w", encoding="utf-8", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=list(output[0]) if output else
                                    ["participant_id", "condition", "start_sample_index", "true_label", "predicted_label"],
                                    lineterminator="\n")
            writer.writeheader()
            writer.writerows(output)
    summary["participant_splits"] = fold_summary
    (args.output_dir / "personal_calibration_results.json").write_text(
        json.dumps(summary, indent=2, allow_nan=False), encoding="utf-8")
    print(f"Personal calibration evaluated {summary['participants_evaluated']} participants.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
