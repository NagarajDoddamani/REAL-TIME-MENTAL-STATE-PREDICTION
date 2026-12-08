# EEG model accuracy and reference audit

**Audit date:** 2026-12-08
**Scope:** Review of the saved evaluation directories and feature CSVs, plus a
new equal-weight all-model ensemble run. Raw EEG recordings were not changed.

## What the CSVs show

The headline metric below is pooled out-of-fold accuracy. Macro-F1 and
balanced accuracy are included because accuracy alone can obscure class
imbalance. “Mean participant” metrics average results across held-out people,
giving each participant equal weight. The model comparison JSON files were
read alongside the CSVs to establish cohort sizes and model-selection rules.

| Evaluation folder | Participants | OOF windows | Class counts (baseline / stress) | Best saved model | Pooled accuracy | Macro-F1 | Balanced accuracy | Mean participant accuracy |
|---|---:|---:|---:|---|---:|---:|---:|---:|
| `models/evaluation` | 13 | 1,103 | 385 / 718 | RBF-SVM | 53.4% | 53.2% | 56.7% | 49.7% |
| `models/comparison_run_20261123/evaluation` | 13 | 1,103 | 385 / 718 | RBF-SVM | 53.4% | 53.2% | 56.7% | 49.7% |
| `models/balanced_all_raw_20261130/evaluation` | 19 | 1,422 | 711 / 711 | XGBoost | 56.0% | 54.7% | 56.0% | 55.8% |
| `models/ensemble_all_windows_20261207/evaluation` | 19 | 1,845 | 750 / 1,095 | Equal-weight soft vote | 54.4% | 54.3% | 57.0% | 54.8% |
| `models/ensemble_balanced_20261207/evaluation` | 19 | 1,422 | 711 / 711 | Equal-weight soft vote | 56.8% | 56.1% | 56.8% | 57.2% |

The first two folders report matching headline scores for the shared
classifiers; they are not independent replications. Their prediction CSVs are
not byte-identical, so this review does not claim their window-level outputs
are exact duplicates. The original XGBoost run used within-person
undersampling. It scored 56.0% (796/1,422 correct, as shown by its
out-of-fold prediction rows), not 80%. The balanced set increases the cohort
from 13 to 19 participants and equalizes window counts, but the improvements
are small. Individual fold results vary substantially, so the pooled score
does not describe a consistently performing model for every participant.

The 2026-12-07 run uses the full 1,845-window feature table from the
19-participant, 19-channel dataset without undersampling. The candidate is a
fixed equal-probability average of Logistic Regression, Random Forest,
RBF-SVM, and XGBoost. Its leave-one-participant-out accuracy is 54.4%
(1,003/1,845), macro-F1 is 54.3%, and balanced accuracy is 57.0%. RBF-SVM was
the strongest individual model in this run at 56.7% accuracy. A
majority-class-only prediction would score 59.4% accuracy on this class
distribution, so the ensemble does not beat that simple accuracy reference.
The balanced 2026-12-07 ensemble uses the exact same selected windows and
participant folds as the 2026-11-30 XGBoost run. It scored 56.75% pooled
accuracy, 56.13% macro-F1, 56.75% balanced accuracy, 57.23% mean participant
accuracy, and 51.81% mean participant macro-F1. Against XGBoost on those same
windows, the differences are +0.77, +1.44, +0.77, +1.40, and +4.81 percentage
points respectively. The blend is now the EEGRT default candidate, while the
prior XGBoost artifact is retained for rollback. These are internal
cross-validation comparisons, not independent validation; neither supports
an 80% claim.

## Refreshed raw collection and neural-model comparison

The refresh re-read all **57 raw CSV files** without modifying them. The
preparation stage found 34 files with usable 19-channel numeric data and
annotation fields; marker validation accepted **27 recordings** with complete,
unambiguous baseline/stress intervals. Duplicate or missing markers were
blocked rather than inferred. Rebuilding the feature table from those raw
intervals produced **2,820 windows** (1,216 baseline, 1,604 stress) from 27
marker-valid participant IDs. Deterministic within-participant balancing
retained **2,332 windows** (1,166 per class) for evaluation.

| Refreshed candidate | Accuracy | Macro-F1 | Balanced accuracy | Mean participant accuracy | Mean participant macro-F1 |
|---|---:|---:|---:|---:|---:|
| Logistic Regression, 304 features | 56.00% | 55.95% | 56.00% | 55.98% | 47.47% |
| Random Forest, 304 features | 50.69% | 49.78% | 50.69% | 49.96% | 41.15% |
| RBF-SVM, 304 features | 52.27% | 51.99% | 52.27% | 52.64% | 45.54% |
| Regularized MLP, 304 features | 55.45% | 55.44% | 55.45% | 55.86% | 49.24% |
| XGBoost, 304 features | 52.36% | 50.74% | 52.36% | 51.49% | 42.21% |
| Four-model fixed blend, 304 features | **57.03%** | 56.17% | **57.03%** | **57.21%** | 49.04% |
| Five-model blend including MLP | 56.35% | **56.18%** | 56.35% | 55.98% | 48.40% |

The four- and five-model blend rows are recomputed from the same fold-local
out-of-fold probabilities. Adding the neural model changed accuracy by
−0.68 percentage points and mean participant accuracy by −1.23 points; its
macro-F1 changed by only +0.01 points and mean participant macro-F1 decreased
by 0.64 points. The frequency-only experiment (114 relative-power and entropy
features) scored 55.40% accuracy / 55.34% macro-F1 for Logistic Regression
and 55.23% / 55.23% for the MLP. Neither the MLP nor frequency-only model
improved the main result. The 57.03% four-model result is still far below 80%.

A separate **personalized calibration experiment** used the first half of
each person's marker-labeled baseline/stress windows for calibration, inserted
a 20% temporal gap (and at least one full non-overlapping 4-second window),
then tested on the later 30%. It evaluated 26 of 27 participants. Accuracy was
62.70% for Logistic Regression, 62.58% for RBF-SVM, and 64.42% for the MLP;
the MLP macro-F1 was 61.91%. The MLP emitted convergence warnings in this
small-calibration setting, so this is exploratory and not a usable accuracy
claim. This personalized split answers a different question from held-out
participant LOSO and is not interchangeable with the 57.03% score.

A nested tuning check selected Logistic Regression regularization from
`C={0.01, 0.1, 1, 10, 100}` using grouped inner folds inside each held-out
participant fold. On all 304 features it scored 57.12% accuracy and 56.95%
macro-F1, but mean participant accuracy was 56.61% and mean participant
macro-F1 was 47.84%, both below the fixed four-model blend's 57.21% and
49.04%. The 114-feature frequency-only tuned model scored 53.43% accuracy /
53.31% macro-F1. This nested check does not establish a clear promotion
candidate or 80% performance.

The PDF for session `11ecf100-4fb8-4331-8d9b-3d3a42bbb9d5` records
`soft_voting_ensemble`, model version `2026-12-07T16:34:17Z`, and 60 windows.
That model version is the bundled 19-participant candidate; its saved LOSO CV
accuracy is 56.751%, displayed as 56.8%, with macro-F1 56.131%. This is a
training-cohort metric copied into the report, not an accuracy calculation
for that session. The session has `event_sample_count=0` and its source is a
simulated test publisher, not EEG hardware; it has no per-window ground-truth
labels and cannot establish live accuracy. Repeated
sessions must not train on their own predicted labels. Safe updating requires
validated markers or reviewed labels, then a versioned candidate and
participant-wise validation before promotion.

The five-model refreshed artifact is saved under
`models/raw_refresh_allmodels_20261207/` and passed a local app inference
smoke-check, but it was **not promoted**: its cross-validation scores do not
show a clear improvement over the four-model blend or justify an 80% claim.
The 18-channel exploratory table remains excluded from the 19-channel refresh;
its manifest has a different feature contract and unverified sampling-rate
status. The raw preparation manifest, marker report, and report snapshots are
preserved under `models/raw_refresh_allmodels_20261207/provenance/`.

The original marker-validation JSON under the ignored `data/processed/`
directory was not present in the workspace. For this run, participant
eligibility was reconstructed from included baseline and stress rows in
`data/features/balanced_500Hz_19ch_20261130/window_coverage.csv`. The snapshot
is preserved at
`models/ensemble_all_windows_20261207/marker_validation_evidence_from_coverage.json`;
it is not represented as a fresh audit of raw marker files.

The cross-person model comparisons use leave-one-participant-out folds. The
personal-calibration experiment uses a separate time-ordered within-person
holdout. LOSO estimates transfer to unseen participants because a
participant's windows are kept together. The windows overlap by 50%, however,
so their predictions are correlated. The evaluated cohorts contain 13, 19,
or 27 participant IDs, not 1,103, 1,422, 1,845, or 2,332 independent people.
The saved selected-model score
also reuses these folds for model selection, so it is selection-internal rather
than an unbiased post-selection estimate.

The balanced feature folder contains 1,845 feature rows, while its evaluation
contains 1,422 rows after per-participant balancing. At least one held-out
participant contributes only four test windows after balancing (two per
class), which makes participant-level scores highly unstable for that person.
The discarded rows are
expected from the stated undersampling policy; preserve the source feature CSV
and use the balance summary to account for the selection. The feature coverage
CSVs also contain skipped recordings with missing, duplicate, or invalid
condition markers. These rows should remain excluded until marker/label
problems are resolved from acquisition records, not guessed from filenames.

The separate `exploratory_500Hz_18ch` feature table was not combined into the
new run. It has 18 channels instead of 19, a different feature schema, and its
manifest calls 500 Hz a hypothesis. Combining its existing rows would mix
incompatible features and unverified sampling provenance. It needs reprocessing
with a verified rate and one common feature pipeline before it can be included
in a comparable model.

## What medical references establish

The existing research draft cites the SAM 40 dataset paper and a 2023
*Brain Sciences* EEG stress-classification paper. The latter uses DEAP data,
self-reported valence/arousal-derived labels, Hjorth/time-frequency features,
and 4-second segments. This supports the use of EEG feature families as
research methods; it does not show that those features diagnose stress, that
the current labels are medically validated, or that this project's accuracy
is correct. Its reported split is segment-based, so its scores are not a
valid direct benchmark for unseen-participant generalization here.

SAM 40 is a separate public dataset of 40 people recorded during relaxing music
and cognitive tasks. It provides useful context for stress-task EEG research,
but it is not this team's raw collection and does not validate this model.

Recent clinical EEG validation work specifically warns that random window
splits can substantially inflate results when windows from one person cross
train/test folds. This repository's participant-held-out split avoids that
particular error. That is methodological evidence about evaluation design,
not clinical certification of the model.

**Conclusion on the requested proof:** Medical/research references are present
in `docs/research_paper_draft.md`, but references do not make a score accurate
by themselves. The score is supported by the repository's saved
out-of-fold predictions and metrics, subject to the cohort, labeling,
selection, and correlation limitations above. No cited source independently
reproduces or certifies any score in this repository, and these results must
not be described as medical diagnostic accuracy.

## Evidence-based next work to improve performance

1. Audit marker correctness and study protocol for all 27 marker-valid
   recordings, including a verified mapping from file IDs to real participants,
   retaining only labels supported by the actual acquisition/task records.
   Confirm participant identity mapping, sampling frequency, channel order,
   units, and whether separate files/sessions belong to the same person.
2. Establish an agreed target label. Current labels mean “recorded baseline
   interval” and “recorded stress-task interval”; they do not establish
   subjective stress or a clinical state. If collected, participant ratings
   should be retained as a distinct validated target.
3. Add artifact and signal-quality review with documented thresholds and
   channel handling. Confirm the device's actual filters and physical scaling
   before interpreting absolute power or amplitude features.
4. Compare a prespecified set of features and models inside nested,
   participant-wise validation. Keep all feature selection, tuning, and
   threshold choice inside training folds. Report per-person metrics and
   participant-clustered uncertainty, not only pooled windows.
5. Treat a target of 80% as a hypothesis, not a promise. If the intended use is
   personalized monitoring, separately evaluate a prespecified within-person
   calibration protocol. For generalization to new people, the decisive check
   is a locked, untouched cohort collected under the same protocol.

Changing the decision threshold or reporting a window-random split can raise
an accuracy number without improving reliable unseen-person performance and
must not be used to claim success.

The new equal-weight ensemble is the EEGRT default, and the prior XGBoost
artifact remains available. The raw dataset and previous model artifacts remain unchanged. Matplotlib is
not installed in the available Python environment, so the confusion-matrix
PNG is omitted; the confusion matrix remains in the JSON and CSV outputs.

## References

1. Saeed SMU, Anwar SM, Khalid H, Majid M, Bagci U. *EEG Based Classification
   of Long-Term Stress Using Psychological Labeling.* Sensors. 2020;20(7):1886.
   [Full text](https://pmc.ncbi.nlm.nih.gov/articles/PMC7180785/),
   [DOI: 10.3390/s20071886](https://doi.org/10.3390/s20071886). This study
   combines EEG Welch spectral features with PSS and psychologist-interview
   labels. Its random 10-fold instance split, different target, and different
   acquisition make its 85.2% result non-comparable to this participant-held-out
   task-condition evaluation. It supports method context, not this model's
   performance claim.
2. Welch PD. *The Use of Fast Fourier Transform for the Estimation of Power
   Spectra: A Method Based on Time Averaging Over Short, Modified Periodograms.*
   IEEE Trans. Audio Electroacoust. 1967;15(2):70–73.
   [DOI: 10.1109/TAU.1967.1161901](https://doi.org/10.1109/TAU.1967.1161901).
   This is the signal-processing basis for the PSD estimation approach, not a
   medical stress-validation study. The parameter behavior in this code is
   documented by the [SciPy Welch reference](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.welch.html).
3. Ghosh R, et al. *SAM 40: Dataset of 40 Subject EEG Recordings to Monitor the
   Induced-Stress while performing Stroop Color-Word Test, Arithmetic Task, and
   Mirror Image Recognition Task.* Data in Brief. 2022;40:107772.
   [DOI: 10.1016/j.dib.2021.107772](https://doi.org/10.1016/j.dib.2021.107772).
   The [NEMAR dataset record](https://www.nemar.org/dataset/nm001217) documents
   40 participants, relaxing-music baseline, and the cognitive tasks.
4. Hag A, Al-Shargie F, Handayani D, Asadi H. *Mental Stress Classification
   Based on Selected Electroencephalography Channels Using Correlation
   Coefficient of Hjorth Parameters.* Brain Sciences. 2023;13(9):1340.
   [DOI: 10.3390/brainsci13091340](https://doi.org/10.3390/brainsci13091340).
   It studies DEAP-derived labels and EEG features; its methods and cohort are
   not interchangeable with this collection.
5. Das et al. *Window leakage in clinical EEG machine learning: matched
   subject-independent evaluation across ADHD and Parkinson cohorts.* 2026.
   [Full text](https://pmc.ncbi.nlm.nih.gov/articles/PMC13658158/). This work
   demonstrates why subject-disjoint evaluation and participant-level
   interpretation matter; it is methodological context, not a stress-label
   validation study.

## Repository evidence

- `models/evaluation/cross_validation_results.csv`
- `models/evaluation/out_of_fold_predictions.csv`
- `models/comparison_run_20261123/evaluation/cross_validation_results.csv`
- `models/comparison_run_20261123/evaluation/out_of_fold_predictions.csv`
- `models/balanced_all_raw_20261130/evaluation/cross_validation_results.csv`
- `models/balanced_all_raw_20261130/evaluation/out_of_fold_predictions.csv`
- `models/balanced_all_raw_20261130/evaluation/balance_summary.csv`
- `models/ensemble_all_windows_20261207/model_metadata.json`
- `models/ensemble_all_windows_20261207/evaluation/model_comparison.json`
- `models/ensemble_all_windows_20261207/evaluation/cross_validation_results.csv`
- `models/ensemble_all_windows_20261207/evaluation/out_of_fold_predictions.csv`
- `models/ensemble_all_windows_20261207/marker_validation_evidence_from_coverage.json`
- `models/ensemble_balanced_20261207/model_metadata.json`
- `models/ensemble_balanced_20261207/evaluation/model_comparison.json`
- `apps/EEGRT/soft_voting_model_metadata.json` and `apps/EEGRT/soft_voting_stress_model.pkl`
- `data/features/training_500Hz_19ch/window_coverage.csv`
- `data/features/balanced_500Hz_19ch_20261130/window_coverage.csv`
- `docs/research_paper_draft.md`
