# Manuscript draft — EEG baseline/stress experimental-condition classification

> **Working draft; not ready for submission.** This document reports only values
> verified in the repository artifacts. Replace every `[AUTHOR INPUT REQUIRED]`
> item using the approved study protocol and records. Do not describe these
> labels as clinical stress diagnoses, and do not present the replay as a
> physical-device validation.

## Proposed title

**Participant-Wise Evaluation of EEG Features for Distinguishing Baseline and
Stress-Task Experimental Conditions: A Preliminary Study**

## Authors and affiliations

**[AUTHOR INPUT REQUIRED: complete author names, affiliations, corresponding
author, and contribution statements.]**

## Abstract

**Background:** EEG-based classifiers are often evaluated on short, overlapping
windows. When windows from the same participant occur in both training and test
sets, performance can overstate generalization to unseen participants. This
preliminary study evaluates a conventional feature-based pipeline using
participant-wise cross-validation.

**Methods:** The project pipeline extracted 4-s windows with a 2-s step from
19 scalp EEG channels. Each window was represented by 304 features comprising
five time-domain statistics per channel, Welch power and relative power in five
frequency bands, and normalized spectral entropy. Baseline and stress labels
were assigned from recorded experimental-condition intervals. Thirteen
participants with valid, ordered, non-overlapping condition markers contributed
1,103 windows (385 baseline and 718 stress). Logistic regression, random forest,
and radial-basis-function support vector machine (RBF-SVM) pipelines were
compared using leave-one-participant-out (LOPO) evaluation. The SVM was selected
by mean participant-level macro-F1.

**Results:** On pooled out-of-fold predictions, RBF-SVM achieved 53.4% accuracy,
53.2% macro-F1, and 56.7% balanced accuracy. Its mean participant-level macro-F1
was 42.7%. Logistic regression achieved 48.8% pooled accuracy and 48.2%
macro-F1; random forest achieved 46.0% pooled accuracy and 45.4% macro-F1.
Performance varied substantially between held-out participants.

**Conclusion:** Under participant-wise evaluation, the selected model showed
limited discrimination of the dataset's baseline and stress experimental
conditions. These findings are preliminary and do not establish detection of
clinical stress or readiness for real-world deployment. Signal units remain
unverified, the stress-induction protocol and ethics documentation must be
provided by the authors, and the newly audited 105-file collection was not the
training cohort summarized here.

**Keywords:** electroencephalography; EEG; experimental condition
classification; stress task; participant-wise validation; support vector
machine; Welch power spectral density

## 1. Introduction

Electroencephalography provides a non-invasive measurement of scalp electrical
activity and is used in research on cognitive and affective states. A
machine-learning classifier can distinguish recorded task conditions without
necessarily measuring a participant's subjective or clinical stress. The
distinction between experimental labels and a validated psychological construct
is important when interpreting classifier outputs.

Reported results in EEG stress classification depend on the dataset, task,
label definition, preprocessing, participant split, and feature construction.
For example, the SAM40 dataset describes EEG collected during Stroop,
arithmetic, mirror-image, and relaxation tasks and includes participant stress
ratings [1]. Other studies have examined feature-based and channel-selection
methods on different EEG datasets [2]. These results are not directly
comparable with the present study because datasets, labeling protocols, and
evaluation procedures differ.

This work presents an auditable baseline-versus-stress experimental-condition
classification pipeline developed for 19-channel recordings. The central
question is whether standard statistical and spectral EEG features can
distinguish the two recorded conditions for participants excluded entirely
from each training fold. The contribution is a reproducible participant-wise
evaluation and an explicit account of its limitations, rather than a claim of
clinical diagnosis or deployment-ready stress recognition.

## 2. Materials and methods

### 2.1 Study design and participants

The model artifact records 13 participants in its training cohort. Their
identifiers are retained in the project metadata and should be replaced by
approved pseudonyms for publication.

**[AUTHOR INPUT REQUIRED: recruitment setting and dates; eligibility criteria;
age summary and gender distribution where collected and ethically reportable;
whether each CSV is one session per participant; consent process; ethics
committee name, approval identifier and date, or the institution's documented
determination if approval was not required.]**

The available repository does not document enough information to describe these
items. They must not be inferred from filenames.

### 2.2 EEG acquisition and experimental conditions

Project configuration specifies 19 channels in this order: Fp1, Fp2, F7, F3,
Fz, F4, F8, T3, C3, Cz, C4, T4, T5, P3, Pz, P4, T6, O1, and O2. A sampling rate
of 500 Hz is stored for the original training cohort as user-confirmed. The
physical signal units and export scaling are unverified. No unit conversion was
applied.

**[AUTHOR INPUT REQUIRED: exact EEG amplifier/device configuration used for the
13 training participants; electrode montage and reference; acquisition date;
software version; whether exported values are raw or processed; filter and
notch behavior in the exported data; and the stress-induction task, baseline
instruction, task duration, ordering, rest intervals, counterbalancing, and
participant-level subjective stress measures.]**

The repository contains later-added recordings. A separate audit of 105 CSV
files found explicit baseline start/end markers in 18 files and stress start/
end markers in 16 files, and did not establish a sampling frequency or physical
units for that collection. Those 105 files are **not** the cohort represented
by the results below. They must not be counted as training participants or
windows in this manuscript unless a future, documented analysis uses them.

### 2.3 Condition-marker validation and cohort selection

Condition labels were assigned from the recorded `Baseline_start`,
`Baseline_end`, `stress_start`, and `stress_end` markers. Marker intervals were
validated for uniqueness, order, bounds, and non-overlap. A window was assigned
to a condition only if all its samples fell within that condition's validated
interval. Windows crossing condition boundaries were excluded. The marker
validation artifact reports 21 inspected original recordings, 13 valid for
windowing, and 8 blocked for missing, duplicate, invalid-order, out-of-bounds,
or overlapping markers.

The labels are experimental task-condition labels (0 = recorded baseline
condition; 1 = recorded stress condition). They are not clinical diagnoses and
do not establish a participant's subjective stress state.

### 2.4 Preprocessing and windowing

The feature-generation configuration uses the 500-Hz rate, 4-s windows
(2,000 samples per channel), and a 2-s step (50% overlap). The 19 configured
EEG channels are retained in the order above. The documented pipeline applies
no additional filtering and no unit conversion. The behavior of acquisition
software filters on the exported data is unverified; therefore, this analysis
does not claim that the recorded signals were unfiltered at acquisition.

Invalid feature windows are rejected when their EEG values contain NaN or
infinity. **[AUTHOR INPUT REQUIRED: report any separate artifact-rejection,
visual inspection, bad-channel, or noisy-window procedures used in producing
the exact feature table; the current pipeline documentation does not establish
that ocular, muscle, or other EEG artifacts were removed.]**

### 2.5 Feature extraction

Each channel contributed 16 features, giving a 304-feature vector per window:

1. Mean, sample standard deviation, sample variance, root-mean-square (RMS),
   and peak-to-peak amplitude.
2. Absolute and relative Welch power in delta (0.5–4 Hz), theta (4–8 Hz), alpha
   (8–13 Hz), beta (13–30 Hz), and gamma (30–80 Hz) bands.
3. Normalized Shannon spectral entropy from the Welch power spectrum over the
   configured frequency range.

Welch estimation used a periodic Hann window, 2-s segments, 50% segment
overlap, constant detrending, density scaling, and mean averaging. With a
500-Hz sampling rate, the 250-Hz Nyquist frequency exceeds the configured
80-Hz upper band edge. Because physical units are unverified, absolute
amplitude and power are uncalibrated numerical features, not calibrated
microvolt or microvolt-squared measurements. Relative band powers are
dimensionless ratios under the implemented feature definition.

### 2.6 Classification and validation

The evaluated algorithms were logistic regression, random forest, and RBF-SVM.
The saved selected artifact is an RBF-SVM pipeline. The scaler is included in
the fitted pipeline; model metadata records that preprocessing was fit inside
each training fold. Evaluation used leave-one-participant-out cross-validation:
one participant was held out for testing in each of 13 folds, with the
remaining participants used for training. Overlapping windows from a held-out
participant were never used to fit that fold's model. No separate external
validation cohort was available.

Model selection used mean participant-level macro-F1. Reported pooled
out-of-fold metrics aggregate predictions from all held-out participants and
are distinct from the unweighted mean of participant-level metrics. Metrics
are descriptive estimates from this small cohort; confidence intervals and
statistical comparisons were not produced in the saved evaluation artifacts.
The same LOPO results were used both to choose among the three algorithms and
to report the selected algorithm's performance. Therefore, the selected-model
score is selection-internal and may be optimistic; it is not an unbiased
post-selection performance estimate. A nested participant-wise evaluation or
an untouched external cohort is needed for a selection-independent estimate.

### 2.7 Statistical analysis and software

Accuracy, macro precision, macro recall, macro-F1, balanced accuracy, ROC-AUC
where defined, per-participant metrics, and confusion matrices were saved by
the training pipeline. The model metadata records Python 3.10.0, NumPy 2.2.6,
SciPy 1.15.3, scikit-learn 1.7.2, joblib 1.6.0, and Matplotlib 3.10.8.

**[AUTHOR INPUT REQUIRED: state whether a formal statistical comparison,
uncertainty interval, or multiple-comparison correction will be added. None is
present in the saved evaluation.]**

## 3. Results

### 3.1 Cohort and windows

The model metadata identifies 13 participants and 1,103 valid windows: 385
baseline windows and 718 stress-condition windows. The class distribution was
therefore imbalanced (34.9% baseline; 65.1% stress). Window count is not the
independent sample size: the participant count is 13, and windows overlap
within recordings.

### 3.2 Participant-wise model comparison

| Model | Mean participant macro-F1 | Mean participant accuracy | Pooled OOF accuracy | Pooled OOF macro-F1 | Pooled balanced accuracy |
|---|---:|---:|---:|---:|---:|
| Logistic regression | 0.410 | 0.514 | 0.488 | 0.482 | 0.502 |
| Random forest | 0.367 | 0.446 | 0.460 | 0.454 | 0.473 |
| RBF-SVM (selected) | **0.427** | 0.497 | **0.534** | **0.532** | **0.567** |

The RBF-SVM was selected because it had the highest mean participant-level
macro-F1 among these saved comparisons. Its pooled out-of-fold confusion matrix
was `[[261, 124], [390, 328]]`, with rows representing true baseline/stress
classes and columns representing predicted baseline/stress classes. Thus, the
pooled baseline recall was 261/385 (67.8%) and stress recall was 328/718
(45.7%).

The 53.4% pooled accuracy is not a held-out external-test score and should not
be called independent validation. Each participant was held out in turn, and
the selected model's pooled out-of-fold macro-F1 was 53.2%. The saved metadata
does not support a claim of at least 80% generalization accuracy. Because the
same folds selected the algorithm and supplied this score, it is
selection-internal and may overestimate performance; nested participant-wise
selection or an untouched external cohort is required to estimate performance
after model selection.

## 4. Discussion

In this 13-participant evaluation, the RBF-SVM had the strongest saved
participant-level macro-F1 among the three evaluated algorithms, but overall
performance remained modest and participant-level performance varied. The
stress class had lower pooled recall than the baseline class. This result
indicates that the current feature set and recorded data do not yet support a
reliable general-purpose stress detector.

The participant-wise split is a relevant strength because it tests transfer to
participants excluded from model fitting, unlike random window splitting.
However, 13 participants provide limited evidence about population
generalization. The overlapping windows are correlated observations and do not
increase the number of independent participants. Class imbalance, possible
recording/session effects, limited protocol details, unverified physical
units, and unknown artifact handling further constrain interpretation.

The labels encode experimental conditions. Without the task protocol,
participant reports, or a validated stress measure, they cannot be interpreted
as ground-truth clinical or subjective stress. The later-audited collection of
105 files contains varied recording names and incomplete marker coverage; it
requires its own protocol/label audit before it can be pooled with the earlier
13-participant cohort. Filename terms such as “happy,” “sad,” “peace,” or
“suspense” must not be converted into stress labels without a prespecified,
validated labeling procedure.

The live application and CSV-to-LSL replay demonstrate software plumbing only.
Replay is not physical EEG acquisition validation. For hardware inference, the
outlet's channel labels, actual sampling rate, signal scale, filter behavior,
and model-input compatibility must first be verified. A live probability from
the current SVM is an uncalibrated experimental-condition model output, not a
clinical stress score.

### 4.1 Limitations

- Small cohort: 13 participants in the saved model evaluation.
- No independent external test cohort.
- Modest LOPO performance: 53.4% pooled accuracy and 53.2% pooled macro-F1.
- Class imbalance: 385 baseline versus 718 stress windows.
- Overlap creates correlated windows; participant is the unit of held-out
  evaluation.
- Stress induction, participant characteristics, consent, and ethics details
  are not recorded sufficiently in the repository for publication.
- EEG physical units/export scaling and application of acquisition filters are
  unverified.
- Artifact-rejection details are insufficiently documented.
- A separate audit snapshot of 105 CSV files does not establish sampling rate
  or units, and only a subset contains complete condition markers; it is not
  included in the reported 13-participant results.
- Live EEGStudio-to-application predictions have not been established as
  laboratory-validated stress measurements; simulated replay is software
  testing only.

## 5. Conclusion

The project implements a reproducible 19-channel EEG feature and classification
pipeline with participant-wise evaluation of baseline and stress experimental
conditions. Among logistic regression, random forest, and RBF-SVM, the RBF-SVM
was selected by mean participant-level macro-F1. Its pooled LOPO performance
was 53.4% accuracy and 53.2% macro-F1 across 1,103 windows from 13 participants.
The result is preliminary and does not establish clinically valid or
deployment-ready stress detection. Additional protocol documentation, verified
acquisition metadata, artifact handling, more participants, and independent
validation are needed before stronger claims are justified.

## Ethics, consent, and data availability statements

**Ethics approval:** [AUTHOR INPUT REQUIRED. Insert committee, approval number,
and date, or the applicable documented determination. Do not guess.]

**Informed consent:** [AUTHOR INPUT REQUIRED. State what participants were told
and how consent was obtained, in accordance with institutional records.]

**Data availability:** [AUTHOR INPUT REQUIRED. State whether de-identified EEG
and code can be shared, where, under what access restrictions, and subject to
which ethics/consent constraints. Participant recordings and names are
sensitive data; do not publish raw identifiable files without authorization.]

**Funding/conflicts/contributions/acknowledgments:** [AUTHOR INPUT REQUIRED.]

## References

1. Ghosh R, Deb N, Sengupta K, Phukan A, Choudhury N, Kashyap S, et al. SAM 40:
   Dataset of 40 subject EEG recordings to monitor the induced-stress while
   performing Stroop color-word test, arithmetic task, and mirror image
   recognition task. *Data in Brief*. 2022;40:107772.
   https://doi.org/10.1016/j.dib.2021.107772
2. Hag A, Al-Shargie F, Handayani D, Asadi H. Mental Stress Classification
   Based on Selected Electroencephalography Channels Using Correlation
   Coefficient of Hjorth Parameters. *Brain Sciences*. 2023;13(9):1340.
   https://doi.org/10.3390/brainsci13091340

## Repository evidence used for this draft

- `data/processed/marker_validation_report.md`
- `data/features/training_500Hz_19ch/feature_manifest.json`
- `data/features/training_500Hz_19ch/window_coverage.csv`
- `models/evaluation/model_comparison.json`
- `models/evaluation/cross_validation_results.csv`
- `models/model_metadata.json`
- `docs/TRAINING_PIPELINE.md`
- `data/audit/retrain_105_20261123/dataset_audit.json` (used only to delimit
  the separate 105-file audit; not as training results)
