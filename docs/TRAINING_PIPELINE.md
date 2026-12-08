# Offline EEG condition-classifier training

The training workflow uses the prepared normalized recordings under `data/processed/eligible`, the current manifest, and the marker validation report. It does not edit files under `data/raw`.

## Rebuild features

```powershell
python -m src.features.build_feature_dataset
```

The default output is `data/features/training_500Hz_19ch/`. It contains all 19 configured scalp channels, 4-second windows (2,000 samples), a 1,000-sample step, event-derived labels, 5 time-domain features per channel, configured Welch absolute/relative band powers, and normalized spectral entropy. Invalid marker participants are listed as skipped in `window_coverage.csv`.

The configured bands are delta 0.5–4 Hz, theta 4–8 Hz, alpha 8–13 Hz, beta 13–30 Hz and gamma 30–80 Hz. Welch uses a 2-second Hann segment, 50% segment overlap, constant detrending, density scaling and mean averaging. No additional filters or unit conversions are applied.

## Train and compare

```powershell
python -m src.training.train_models
```

This compares Logistic Regression, Random Forest and RBF-SVM using leave-one-participant-out folds. Scalers are fitted inside each training fold. Model selection uses mean participant-level macro F1. The selected pipeline is then fitted on all marker-valid participants and saved under `models/`.

XGBoost is included only if `xgboost` is already installed. Install core packages from `requirements.txt` if needed. No package is installed automatically by these scripts.

## Fixed all-model ensemble

When XGBoost is installed, the trainer evaluates Logistic Regression, Random
Forest, RBF-SVM, a compact regularized multilayer perceptron (MLP), and
XGBoost. Add `--force-soft-voting-ensemble` to fit and save an equal-weight
soft-voting ensemble of all available base classifiers. Each contributes its
stress probability, and those probabilities are averaged with fixed equal
weights. The weights are not fitted to held-out participants. The evaluation
CSVs include separate out-of-fold results for each base classifier and the
ensemble. The MLP is a neural classifier on the extracted window features; it
is not a deep network trained directly on raw EEG samples.

Two exploratory evaluations are available for the refreshed raw collection:
`src.training.compare_oof_ensembles` recomputes fixed blend sizes from the
same saved fold-local probabilities, and
`src.training.evaluate_frequency_profile` compares Logistic Regression and
the MLP on relative band power plus spectral entropy only,
`src.training.nested_participant_tuning` selects Logistic Regression
regularization in grouped inner folds, and
`src.training.evaluate_personal_calibration` evaluates a within-person
calibration scenario with a temporal gap. These are distinct evaluation
questions; none replaces an untouched external test cohort.

## Session-by-session learning

The live app records predictions; a prediction is not a verified training
label. Updating weights from the model's own predicted class would teach it to
repeat its errors. Retraining is appropriate only after new windows have
reliable baseline/stress labels from event markers or reviewed annotations.
The session report must include those ground-truth markers; prediction-only
sessions cannot update a supervised model. New labeled data should be
reprocessed, evaluated with participant-held-out folds, saved as a versioned
candidate, and compared with the current model before promotion. Keep the prior
artifact for rollback.

Example:

```powershell
python -m src.training.train_models `
  --features data/features/balanced_500Hz_19ch_20261130/training_features.csv `
  --window-index data/features/balanced_500Hz_19ch_20261130/window_index.csv `
  --feature-manifest data/features/balanced_500Hz_19ch_20261130/feature_manifest.json `
  --config configs/eeg_config.json `
  --marker-report <validated-marker-report.json> `
  --output-dir models/ensemble_all_raw_YYYYMMDD `
  --force-soft-voting-ensemble
```

The ensemble is a candidate, not a guarantee of higher accuracy. The selected
run must be judged by participant-wise macro-F1, balanced accuracy, per-person
results, and preferably an untouched external cohort; pooled accuracy alone
can be misleading. Do not tune ensemble weights using the same held-out folds
whose scores are reported.

The numerical evaluation and model saving do not require Matplotlib. If it is
not installed, the confusion-matrix PNG is omitted and the metadata records a
null plot path; the confusion matrix remains in the JSON and CSV evaluation
outputs.

## Balanced participant-wise training run

For a class-balanced analysis, first audit and prepare the current raw collection
into a separate processed directory, validate its event markers, and build
features from only valid intervals. The sampling-frequency provenance is
recorded explicitly; do not copy the example provenance below unless it matches
the actual cohort.

The balanced training option deterministically undersamples **within each
participant** to that participant's smaller baseline/stress window count. This
prevents participants with longer intervals from contributing more windows to
one class. It balances both the held-out participant's evaluation windows and
the training windows; therefore, reported metrics describe this balanced
cohort, not the natural class prevalence. `balance_summary.csv` records counts
before and after sampling. LOSO still keeps every participant wholly in one
fold. The same LOSO folds select the model and estimate its results, so these
scores are not independent external validation.

Example for the 116-file audit snapshot confirmed at 500 Hz on 2026-11-30:

```powershell
python -m src.features.build_feature_dataset `
  --config configs/eeg_config.json `
  --marker-report data/processed/balanced_candidate_20261130/marker_validation.json `
  --manifest data/processed/balanced_candidate_20261130/dataset_manifest.csv `
  --eligible-dir data/processed/balanced_candidate_20261130/eligible `
  --output-dir data/features/balanced_500Hz_19ch_20261130 `
  --sampling-frequency-status verified_by_user_for_all_116_raw_recordings_on_2026-11-30

python -m src.training.train_models `
  --features data/features/balanced_500Hz_19ch_20261130/training_features.csv `
  --window-index data/features/balanced_500Hz_19ch_20261130/window_index.csv `
  --feature-manifest data/features/balanced_500Hz_19ch_20261130/feature_manifest.json `
  --config configs/eeg_config.json `
  --marker-report data/processed/balanced_candidate_20261130/marker_validation.json `
  --output-dir models/balanced_all_raw_20261130 `
  --balance-per-participant --balance-seed 42
```

The model is saved separately from the original `models/stress_model.pkl`.
When XGBoost is selected, its version is recorded in model metadata and must be
available in the inference environment.

## Replay a recorded segment at the configured rate

The recorded replay feeds source samples in order as small chunks and paces them using the configured rate. For example, to replay 12 seconds starting at the validated baseline marker for `ananya_d`:

```powershell
python -m src.realtime.recorded_replay `
  --input data/processed/eligible/ananya_d.csv `
  --start-sample 7780 `
  --duration-seconds 12 `
  --chunk-samples 64 `
  --replay-speed 1 `
  --model models/stress_model.pkl `
  --training-metadata models/model_metadata.json `
  --allow-exploratory-model `
  --output data/processed/replay_test_500Hz/ananya_d_baseline_12s.csv
```

Use the source sample index for the desired interval. Replay verifies the model feature/channel order and writes a CSV plus JSON run metadata. This exercises local buffering, feature extraction and model inference; it does not publish or receive an LSL stream. The current model remains marked not deployment-ready while signal units/export scaling are unverified.

Labels represent the recorded baseline and stress experimental conditions, not clinical diagnoses. The 500 Hz rate is recorded as user-confirmed for the existing recordings; the live LSL rate still needs independent verification. Physical units and export scaling remain unknown, so absolute amplitude and power values are not calibrated physical measurements. EEGStudio's displayed filter settings are not assumed to have been applied to the exported raw data.
