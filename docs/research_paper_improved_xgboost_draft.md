# Participant-Wise Evaluation of EEG Features for Baseline and Stress-Task Condition Classification

**Manuscript status:** Full research-paper draft for author and supervisor review. The study is presented as a reproducible preliminary evaluation; finalize the marked author inputs and verify the study records before selecting a journal or submitting.

## Title page

### Proposed title

**A Reproducible Participant-Wise EEG Feature Pipeline for Baseline and Stress-Task Condition Classification: Comparison of XGBoost and Conventional Machine Learning**

### Authors and affiliations

**[AUTHOR INPUT REQUIRED]** Add all authors in the approved order, department and institution, corresponding-author email, and author contributions. Do not infer authorship from repository history.

### Short title

Participant-Wise EEG Condition Classification

## Abstract

### Background

EEG-based machine-learning studies can report overly optimistic performance when segments from the same person occur in both training and evaluation data. This study presents a reproducible 19-channel feature pipeline and evaluates its ability to distinguish two recorded experimental conditions using leave-one-participant-identifier-out validation.

### Objective

To compare logistic regression, random forest, radial-basis-function support vector machine (RBF-SVM), and XGBoost for classifying EEG windows labelled as baseline or stress-task experimental conditions, while holding out one participant identifier at a time.

### Methods

The saved feature dataset contained 1,845 valid 4-s windows from 19 participant identifiers, sampled at a user-confirmed 500 Hz and represented using 19 scalp channels. Each window was represented by 304 time- and frequency-domain features. Labels were assigned from validated baseline and stress event intervals; windows were not permitted to cross condition boundaries. Before cross-validation, deterministic within-identifier undersampling produced 1,422 windows with equal class counts (711 per class). Models were compared using leave-one-participant-identifier-out (LOPO) cross-validation, with the mean participant-level macro-F1 used for model selection.

### Results

XGBoost ranked first by mean participant-level macro-F1 (47.00%) among the four evaluated models. Its pooled out-of-fold accuracy was **55.98% (56.0% rounded)**, macro-F1 was 54.69%, balanced accuracy was 55.98%, and ROC-AUC was 53.83%. On the balanced evaluation set, baseline recall was 72.86% and stress-condition recall was 39.10%, identifying stress sensitivity as a priority for follow-up. The same LOPO folds were used for model selection and comparison, and the evaluation set was class-balanced before fold assignment.

### Conclusion

The saved analysis establishes a reproducible baseline for comparing conventional classifiers on marker-defined experimental conditions, with XGBoost ranking first under the selected participant-wise metric. The results identify promising methodological groundwork and specific next steps—nested participant-wise selection, stronger stress-class sensitivity, confirmed participant mapping, and independent validation—before real-world or clinical claims can be considered.

### Keywords

Electroencephalography; EEG; experimental-condition classification; stress-task; participant-wise validation; XGBoost; Welch power spectral density; machine learning

## 1. Introduction

Stress is a complex psychophysiological construct. A recording collected during a task intended to induce stress is not itself proof that a participant experienced a particular level of subjective or clinical stress. Accordingly, this work treats the available annotations as **experimental-condition labels**: baseline condition and stress-task condition. It does not interpret them as a clinical diagnosis or a direct measurement of subjective stress.

EEG offers a non-invasive measure of scalp electrical activity and has been explored for affective and stress-related classification. EEG stress literature spans different devices, electrode layouts, experimental stressors, participant populations, labeling methods, and validation protocols. These differences make headline accuracy values across studies difficult to compare. A systematic review of low-cost EEG stress monitoring also notes variation in preprocessing and validation practices and limited use of independent validation in the literature [1].

Short-window classification creates an additional methodological concern. EEG windows from one person share person-specific and session-specific characteristics. Randomly splitting windows can therefore place highly related data in both training and test partitions. Recent analyses of translational EEG describe segment-level leakage and show why evaluation must match the intended deployment population [2]. Here, the intended evaluation question is whether a classifier trained on other participant identifiers can classify windows from an identifier excluded from that fold.

This study documents the project’s updated balanced-window comparison of four conventional machine-learning algorithms. Its contributions are: (1) a transparent event-marker-based labeling process that excludes boundary-crossing windows; (2) a fixed 19-channel, 304-feature schema with documented PSD parameters; (3) participant-identifier-wise out-of-fold comparison of logistic regression, random forest, RBF-SVM, and XGBoost; and (4) reproducibility artifacts that make model selection, class-wise behavior, and follow-up requirements inspectable. The study is positioned as a method-development baseline that can support a stronger confirmatory study.

## 2. Related work

Public EEG datasets have used diverse task protocols and labels for stress research. For example, SAM40 contains EEG recorded during relaxation and cognitive tasks such as Stroop, arithmetic, and mirror-image recognition [3]. Such datasets illustrate that task condition and perceived stress are related but not interchangeable labels. In addition, recent work on EEG evaluation warns that window-level splitting can inflate estimated performance when participant identity is shared across partitions [2].

The feature choices are grounded in published biomedical literature. A 2024 scoping review found that EEG stress studies commonly use frequency-band power, windowed average and standard deviation, and entropy-related features [6]. Arsalan et al. studied perceived-stress classification from a commercial EEG headband and evaluated PSD-derived features across frequency bands with several classifiers [7]. Hag et al. investigated EEG channel selection and stress/calm classification using a different dataset, montage, feature design, and evaluation setup [8]. These papers support the relevance of the feature families and the need to evaluate channel configurations; they do not validate this project’s exact band edges, 4-s window, 19-channel arrangement, event labels, or achieved performance.

The present study is not a direct benchmark against SAM40 or other published datasets. Hardware, sampling frequency, channel coverage, signal processing, task instructions, stress validation, and split definitions differ. The paper therefore compares algorithms only within the same saved feature table and LOPO folds. XGBoost is a gradient-boosted tree method [4]; its inclusion here is an empirical model comparison and does not imply that it is generally superior for EEG stress research.

### 2.1 Literature-to-implementation alignment

| Implemented choice | Biomedical literature context | Scope of support and difference |
|---|---|---|
| Windowed EEG statistics, band power, relative band power, and spectral entropy | A scoping review reports band powers, windowed mean/standard deviation, and entropy among EEG feature families used in stress-related ML studies [6]. A perceived-stress EEG study also evaluated band-wise PSD features [7]. | Supports using these as established candidate features. It does not establish that these features are optimal for this cohort or that the source signal’s units/filtering are verified. |
| Nineteen scalp channels | A study of EEG stress/calm classification evaluated multiple channel subsets, including a 19-channel configuration, and examined channel selection [8]. | Supports the general use of multi-channel EEG and channel-count evaluation. Its electrode set and dataset differ; the current 19-channel order is fixed by the project’s Mitsar recordings, not selected as an optimal montage by that paper. |
| Logistic regression, random forest, SVM and XGBoost comparison | Stress/mental-state ML studies and reviews include classical classifiers such as logistic regression, random forest and SVM [6,7,9]; XGBoost is a gradient-boosting algorithm [4]. | The literature motivates comparing candidate model families. The saved experiment selects XGBoost empirically on this feature dataset; no publication is treated as proof it must perform best here. |
| Participant-wise cross-validation | EEG methodological research documents inflation from subject-overlapping segment splits and recommends holding out participants for evaluation [2]. A stress-classification study using wearable physiological signals also reports leave-one-subject-out evaluation [9]. | Supports choosing participant-disjoint folds for a cross-person question. The wearable study’s signal modality is not EEG, and the current run still needs nested model selection and fold-local balancing for a stronger estimate. |
| Marker-defined baseline/stress-task labels | EEG stress research includes both task-based and questionnaire-based label definitions [3,7]. | Makes the label source explicit. This project’s operator-inserted event markers define experimental conditions; unlike questionnaire-anchored labels in [7], they do not quantify perceived stress. |

The implementation is therefore **literature-informed, not literature-validated**. The studies above justify candidate feature families and evaluation principles; only the project’s own data and a stronger independent validation can establish its performance.

## 3. Materials and methods

### 3.1 Study design and source recordings

This retrospective analysis used Mitsar EEG CSV recordings with manually recorded condition markers. The project’s marker-validation report for the relevant analysis snapshot lists 116 recordings inspected, with 19 identifiers passing marker validation and 97 blocked because of missing, duplicated, out-of-order, out-of-bounds, or overlapping markers. The saved feature manifest contains 19 participant identifiers. **The repository does not establish whether each identifier corresponds to one unique individual, one session, or a recording group. The authors must confirm the participant-to-file mapping before submission.**

The current checked-out `data/raw/` directory contains 23 CSV files, whereas the saved audit and model metadata refer to a 116-recording snapshot. The manuscript’s analyzed counts below are taken from the saved artifacts for the model run, not from a fresh training run on the current raw folder. The source snapshot and its checksums should be archived and made available to permit reproduction.

**[AUTHOR INPUT REQUIRED]** Add recruitment setting and dates, inclusion/exclusion criteria, participant demographics only where collected and ethically approved for reporting, number of sessions per person, and the exact data collection protocol. Confirm whether the 19 identifiers represent 19 independent participants. Replace identifying names with approved pseudonymous IDs in any supplementary tables or shared artifacts.

### 3.2 EEG acquisition and channel configuration

The model metadata records a sampling frequency of 500 Hz, which was user-confirmed for the 116 recordings in the referenced dataset snapshot. It records the following 19 channels in fixed order: Fp1, Fp2, F7, F3, Fz, F4, F8, T3, C3, Cz, C4, T4, T5, P3, Pz, P4, T6, O1, and O2. Auxiliary inputs such as REF, A1, A2, X1, and X2 are not part of the model feature input.

Physical signal units and export scaling are not verified in the project metadata. No unit conversion was performed, and absolute amplitude or power values must not be interpreted as calibrated microvolts or microvolt-squared quantities. The acquisition software displayed filtering settings in project notes, but whether those settings were applied to the exported source CSVs has not been established. The feature pipeline applied no additional digital filters.

**[AUTHOR INPUT REQUIRED]** Confirm the device and amplifier configuration actually used for the analyzed recordings, electrode layout, montage/reference, recording software/version, physical units and scaling, whether source CSV data are raw or processed, and the export filter/artifact settings. The device’s reported channel capacity is not used as evidence that more than the 19 listed channels entered this model.

### 3.3 Condition annotations, label assignment, and exclusions

The two target classes were derived only from event annotations: baseline interval bounded by `Baseline_start` and `Baseline_end`, and stress-task interval bounded by `stress_start` and `stress_end`. The marker-validation step checked marker uniqueness, order, recording bounds, and interval overlap. A 4-s window was assigned a class only when it fell wholly within that condition’s validated interval. Windows spanning a condition transition were not assigned either class. The class map was baseline = 0 and stress-task = 1.

These are operator-recorded experimental conditions. No EEG measurement was used to create labels, and the labels are not a validated clinical stress measure. Files lacking valid condition intervals were excluded from supervised window generation; additional windows with invalid or non-finite EEG features were not accepted by the feature pipeline.

### 3.4 Windowing and class balancing

At 500 Hz, each 4-s window contained 2,000 samples per channel. The step was 1,000 samples (2 s), corresponding to 50% overlap. Windows preserved sample order and were constrained to condition intervals.

Before evaluation, the saved training process applied deterministic within-participant-identifier undersampling with random seed 42. For each identifier, the number of retained windows from each class was set to the smaller of its baseline and stress-task counts. This reduced the feature table from 1,845 windows (750 baseline and 1,095 stress-task) to 1,422 windows (711 per class), removing 39 baseline and 384 stress-task windows. One identifier contributed only two windows per class after balancing, showing that per-identifier data volume varied considerably.

The balancing operation was applied to the full feature table before LOPO folds were created. Although the selection used class counts rather than feature values, this means held-out evaluation was performed on a balanced, undersampled subset, not on all windows at their observed natural prevalence. This procedure must be considered when interpreting the results. A follow-up analysis should perform any training-set balancing inside each outer training fold and evaluate on every eligible held-out window.

### 3.5 Feature extraction

Each window produced 304 features: 16 features for each of 19 channels. Per-channel features comprised mean, sample standard deviation, sample variance, root-mean-square amplitude, peak-to-peak amplitude, absolute and relative power in five bands, and normalized spectral entropy. These feature families were selected as conventional candidates used in EEG stress-related studies and reviews [6,7]; the exact 16-feature schema is this project’s implementation and was not copied as a complete published feature set.

| Band | Frequency range |
|---|---:|
| Delta | 0.5–4 Hz |
| Theta | 4–8 Hz |
| Alpha | 8–13 Hz |
| Beta | 13–30 Hz |
| Gamma | 30–80 Hz |

Power was estimated using Welch’s method [5] with a periodic Hann window, 2-s segments (1,000 samples), 50% segment overlap, constant detrending, one-sided density scaling, and mean averaging. Band power was obtained by numerical integration of the PSD bins, with adjacent band boundaries handled as half-open intervals except the final upper edge. Relative band power was each band’s power divided by the sum of the five configured band powers. Spectral entropy was the normalized Shannon entropy of PSD values from 0.5 Hz to the highest configured band edge.

At 500 Hz, the Nyquist frequency is 250 Hz, above the configured 80-Hz maximum. This sampling-theory check does not establish that the recorded data contain reliable activity through 80 Hz. The displayed EEGStudio low-pass setting in the project notes is 30 Hz, but its application to the exports is unknown. Thus, the gamma band and any high-frequency spectral interpretation require acquisition/export verification. The code applies no new filters, ICA, ocular-artifact correction, or explicit artifact rejection. The project feature code rejects malformed windows and non-finite values; it does not establish that physiological artifacts were removed.

Features were emitted in deterministic channel-major order, with the five time-domain features first, then power and relative power for each ordered band, then entropy. The feature names and full ordering are stored in `models/balanced_all_raw_20261130/feature_names.json` and the metadata.

### 3.6 Classifiers and model fitting

The saved comparison evaluated:

1. **Logistic regression:** standardized features; class-weighted logistic classifier (`C=1`, maximum 4,000 iterations).
2. **Random forest:** 300 trees, square-root feature sampling, minimum leaf size 2, balanced-subsample class weights.
3. **RBF-SVM:** standardized features; `C=1`, `gamma=scale`, balanced class weights, probability estimates enabled.
4. **XGBoost:** 300 estimators, maximum depth 4, learning rate 0.05, row and feature subsampling 0.8, L2 regularization 1.0, log-loss evaluation metric.

The saved training implementation fits each classifier inside each LOPO training fold. Scaling is used for logistic regression and SVM through scikit-learn pipelines; tree methods are not scaled. No feature selection or hyperparameter search is documented in the saved run. Candidate model selection used the highest unweighted mean participant-level macro-F1. XGBoost was then refit on the complete balanced feature dataset for the saved inference artifact. The cross-validation results—not the refitted artifact’s training predictions—are the reported performance evidence.

### 3.7 Participant-wise validation and metrics

LOPO validation generated one fold per participant identifier. In each fold, the held-out identifier’s windows were reserved for prediction and did not enter model fitting; all other identifiers were used for training. This design addresses subject-overlap leakage concerns raised in EEG methodology research [2] and aligns with subject-wise stress-model evaluation used in related physiological studies [9]. The saved evaluation checks that the held-out identifier is absent from the training partition. As noted above, balancing occurred before folds were constructed, and the same set of LOPO results was used to select the model and report its comparison. Therefore, the selected model’s reported result is not a selection-independent estimate.

Metrics included accuracy, macro precision, macro recall, macro-F1, balanced accuracy, ROC-AUC, confusion matrices, and per-identifier metrics. Because the pooled evaluation set was class-balanced, pooled accuracy and balanced accuracy are numerically equal. The 1,422 overlapping windows are correlated observations; the independent grouping unit for evaluation is the participant identifier, not the window. No confidence intervals, formal paired model-comparison tests, calibration analysis, or external validation were included in the saved report.

### 3.8 Software and reproducibility

The saved metadata records Python 3.10.0, NumPy 2.2.6, SciPy 1.15.3, scikit-learn 1.7.2, joblib 1.6.0, Matplotlib 3.10.8, and XGBoost 3.2.0. Model artifact creation time is recorded as 2026-11-30 UTC in `models/balanced_all_raw_20261130/model_metadata.json`.

**[AUTHOR INPUT REQUIRED]** Provide the final public/private code location, the exact immutable source-data snapshot and checksum manifest, and the complete environment lockfile if the journal requires computational reproducibility.

## 4. Results

### 4.1 Dataset flow

The marker-validation report lists 116 source recordings screened in the referenced snapshot: 19 passed marker validation and 97 were blocked. The feature manifest contains 1,845 valid windows from 19 participant identifiers before balancing. The balanced evaluation retained 1,422 windows: 711 baseline and 711 stress-task windows. Because participant/recording identity mapping is not documented, these counts should be described as identifiers until the authors confirm they correspond to unique participants.

### 4.2 Comparative model performance

| Model | Pooled OOF accuracy | Macro precision | Macro recall | Macro-F1 | Balanced accuracy | ROC-AUC | Mean identifier-level macro-F1 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Logistic regression | 53.66% | 53.69% | 53.66% | 53.57% | 53.66% | 56.16% | 45.23% |
| Random forest | 52.53% | 52.98% | 52.53% | 50.66% | 52.53% | 58.47% | 42.74% |
| RBF-SVM | 54.08% | 54.08% | 54.08% | 54.07% | 54.08% | 54.76% | 46.19% |
| **XGBoost (selected)** | **55.98%** | **56.75%** | **55.98%** | **54.69%** | **55.98%** | **53.83%** | **47.00%** |

The selection metric was mean participant-identifier-level macro-F1; XGBoost ranked highest at 0.46996, followed by RBF-SVM at 0.46186. The difference between these mean values was small, and no statistical test of the difference was performed. XGBoost also produced the highest pooled accuracy and macro-F1 in the saved comparison, but its ROC-AUC was lower than logistic regression and random forest. The model should not be characterized as superior on every metric.

**Accuracy clarification:** the saved XGBoost result is 0.5597749648, or **55.98%**. It rounds to **56.0%** at one decimal place, not 58%. Do not state “58% accuracy” unless a separate, verifiable evaluation artifact supports that exact value and its protocol is reported.

### 4.3 Selected-model confusion matrix and class-wise results

Confusion matrix, with rows as true class and columns as predicted class, ordered baseline then stress-task:

|  | Predicted baseline | Predicted stress-task |
|---|---:|---:|
| **True baseline** | 518 | 193 |
| **True stress-task** | 433 | 278 |

| Class | Precision | Recall | F1-score | Support |
|---|---:|---:|---:|---:|
| Baseline (0) | 54.47% | 72.86% | 62.33% | 711 |
| Stress-task condition (1) | 59.02% | 39.10% | 47.04% | 711 |
| Macro average | 56.75% | 55.98% | 54.69% | 1,422 |

Class-wise results show an opportunity to improve recognition of the stress-task condition: 278 of 711 held-out stress-task windows were correctly identified. This finding guides the next model-development phase toward stronger stress sensitivity and participant-level consistency. The existing confusion-matrix image is available at `models/balanced_all_raw_20261130/evaluation/confusion_matrix.png`; before publication, regenerate or confirm that this image visualizes the XGBoost selected model rather than another run.

### 4.4 Participant-identifier variation

Saved per-identifier XGBoost accuracy ranges widely. Some identifiers show high window accuracy, while multiple identifiers have near-chance performance or a model that predicts almost exclusively one class. The number of windows also varies sharply: after balancing, one identifier has only four held-out windows total, while several have over 100. Therefore, the pooled score is influenced by identifiers with more retained windows, and per-identifier estimates with very small support are unstable. The project artifacts should be converted to approved pseudonyms before any participant-level table is shared.

## 5. Discussion

### 5.1 Principal findings

In the saved balanced evaluation, XGBoost was selected among four candidates by mean identifier-level macro-F1 and achieved 55.98% pooled LOPO accuracy with a pooled macro-F1 of 54.69%. Accuracy was 5.98 percentage points above the 50% reference associated with a majority-class rule on this exactly balanced evaluation set; this is a descriptive comparison, because a separately implemented and cross-validated dummy classifier was not included. The results also identify a clear optimization target: stress-task recall was 39.10%, compared with 72.86% for baseline. Reporting both classes makes this limitation visible and provides a specific direction for improving the next study rather than relying on accuracy alone.

An important design strength is that each held-out participant identifier was excluded from model fitting. This avoids the common window-random split and keeps overlapping windows from a held-out identifier out of training, making the evaluation more relevant to transfer across identifiers. The study also provides a deterministic feature schema, explicit class counts, and fold-level outputs for independent inspection. The estimates remain preliminary: the number of identifiers limits population inference, windows within a recording are correlated, balancing was performed before fold formation, and the same folds were used both to choose and report the winning model. EEG-specific methodological work emphasizes that evaluation must avoid subject overlap and match the intended generalization question [2].

### 5.2 Meaning of the experimental labels

The target class is the condition marked by the operator as stress-task, not a verified clinical or subjective stress state. The available repository does not document the induction protocol, self-report instruments, physiological corroboration, or manipulation checks. Until these details are provided, the scientific outcome is classification of marker-defined experimental conditions. If the task involved music, emotion, arithmetic, or other content, the paper must state it precisely and must not call a condition “stress” solely because a filename or task label suggests stress.

### 5.3 Feature and acquisition interpretation

The deterministic 304-feature schema facilitates repeatable offline-to-streaming implementation. However, physical units and exported signal scaling are unverified. Absolute features therefore describe numerical scale only. Relative power is dimensionless but can still be affected by acquisition filters, artifacts, electrode contact, and the denominator definition. In particular, the configured 30–80-Hz gamma band extends above the 30-Hz low-pass setting displayed in EEGStudio project notes. The exported CSV/LSL filtering behavior was not confirmed; gamma-band conclusions are therefore not physiologically interpretable until that acquisition path is clarified.

No new filtering or ICA was applied in the analyzed pipeline. This avoids silently imposing assumptions on unknown units or prior hardware processing, but it also leaves ocular, muscle, movement, and electrode artifacts insufficiently characterized. A future protocol should define artifact handling before training and preserve identical preprocessing for evaluation and deployment.

### 5.4 Why the measured score is not evidence of real-time validity

The saved estimate comes from offline CSV-derived features and participant-wise cross-validation. It is not an independent test of continuous Mitsar LSL acquisition, observed live sampling rate, LSL channel mapping, streaming buffer operation, or latency. The real-time application may visualize data or run inference, but such software behavior does not change the offline accuracy estimate. Physical-device testing and an independent, protocol-labeled evaluation are separate requirements.

### 5.5 Practical next steps for research validity

The results provide a concrete agenda for the next phase: (1) verify that each split group is a unique person and keep all sessions from one person in the same fold; (2) perform participant-wise nested cross-validation, with balancing and model selection confined to inner training folds; (3) evaluate every eligible window from held-out participants without undersampling the test set; (4) report participant-clustered confidence intervals and participant-level metrics; (5) include prespecified majority and simple feature baselines; (6) document the task and collect subjective stress/manipulation-check measures; (7) establish device scaling, filter behavior, reference, artifact criteria, and event alignment; and (8) evaluate the frozen pipeline prospectively on new participants. These steps extend the current reproducible pipeline toward a stronger and more clinically meaningful evidence base.

## 6. Limitations

1. **Limited independent groups:** the evaluation uses 19 participant identifiers, and unique human identity per identifier is not established by repository documentation.
2. **Selection and evaluation reuse:** the same LOPO folds selected XGBoost and supplied its reported result, so post-selection performance may be optimistic.
3. **Pre-fold balancing:** windows were undersampled per identifier before fold assignment. The test folds therefore represent a selected balanced subset rather than natural event prevalence.
4. **Unequal support:** retained windows per identifier vary substantially, and very small folds yield unstable per-identifier metrics.
5. **Overlapping windows:** 50% overlap creates within-recording dependence; window count must not be presented as an independent sample size.
6. **Modest class-specific performance:** stress-task recall is 39.10%, and pooled ROC-AUC is 53.83%.
7. **Label validity:** marker labels represent experimental condition, with no repository evidence of clinical diagnosis or validated subjective stress ratings.
8. **Acquisition metadata gaps:** signal units, scaling, export-time filtering, actual filter effects, reference behavior, and artifact handling remain unverified.
9. **Gamma-band uncertainty:** configured 30–80-Hz power may not be meaningful if a 30-Hz low-pass was applied upstream.
10. **Data snapshot discrepancy:** model artifacts describe a 116-recording snapshot, while the checked-out raw folder currently contains 23 CSV files; source data for exact reproduction must be archived.
11. **No external validation:** no independent cohort or prospective device test is represented in the saved model comparison.
12. **No uncertainty or inferential testing:** confidence intervals, formal paired model comparisons, calibration evaluation, and a prespecified statistical analysis are absent.

## 7. Conclusion

The saved project comparison provides a reproducible participant-wise benchmark for classifying marker-defined baseline and stress-task conditions from 19-channel EEG. Among four conventional models, XGBoost ranked first by mean identifier-level macro-F1 (47.00%) and achieved 55.98% pooled LOPO accuracy (56.0% rounded) across 1,422 balanced, overlapping windows. The results establish a useful development baseline, reveal class-specific opportunities for improvement, and provide a deterministic feature and evaluation record for follow-up research. They do not establish 58% accuracy, clinical stress detection, or real-time performance. Nested participant-wise assessment, verified protocol and acquisition details, and prospective independent validation are the logical next steps toward a stronger claim.

## Declarations

Complete each statement from institutional and study records. Do not leave placeholders in a submission.

- **Ethics approval:** [AUTHOR INPUT REQUIRED: committee/institution, approval identifier and date, or documented exemption/determination.]
- **Consent to participate:** [AUTHOR INPUT REQUIRED: consent procedure and scope, particularly data reuse/publication.]
- **Consent for publication:** [AUTHOR INPUT REQUIRED where applicable.]
- **Funding:** [AUTHOR INPUT REQUIRED: funding source or “no specific funding” only if confirmed.]
- **Competing interests:** [AUTHOR INPUT REQUIRED: disclose or state none only after author confirmation.]
- **Author contributions:** [AUTHOR INPUT REQUIRED: use the target venue’s contribution taxonomy.] 
- **Data availability:** [AUTHOR INPUT REQUIRED: describe controlled access, de-identification, and any consent/ethics restrictions. Do not publish identifiable EEG or names without authorization.]
- **Code availability:** [AUTHOR INPUT REQUIRED: repository URL, commit hash, license, and environment details.]
- **Acknowledgments:** [AUTHOR INPUT REQUIRED.]

## Suggested tables and figures for a full journal submission

1. **Figure 1:** Study/data-flow diagram showing recordings screened, marker-valid recordings, exclusions by reason, windows generated, class balancing, and participant-wise folds. Counts must reconcile with the archived dataset snapshot.
2. **Figure 2:** Example anonymized baseline and stress-task EEG traces with acquisition units marked unknown until verified; do not plot identifying labels.
3. **Figure 3:** XGBoost pooled out-of-fold confusion matrix and per-participant metric distribution. Clearly distinguish participant-level points from window-level counts.
4. **Table 1:** Participant characteristics and recording/session protocol, populated only from approved source records.
5. **Table 2:** Channel montage, reference, sampling rate, units/scaling, filtering, artifact handling, and verification status.
6. **Table 3:** Feature definitions and PSD settings (summarized in Section 3.5).
7. **Table 4:** Model comparison (Section 4.2), with nested-validation results added before submission if available.

## References

1. Vos G, Ebrahimpour M, van Eijk L, Sarnyai Z, Rahimi Azghadi M. Stress monitoring using low-cost electroencephalogram devices: A systematic literature review. *International Journal of Medical Informatics*. 2025;198:105859. doi: [10.1016/j.ijmedinf.2025.105859](https://doi.org/10.1016/j.ijmedinf.2025.105859).
2. Brookshire G, Kasper J, Blauch NM, Wu YC, Glatt R, Merrill DA, et al. Data leakage in deep learning studies of translational EEG. *Frontiers in Neuroscience*. 2024;18:1373515. doi: [10.3389/fnins.2024.1373515](https://doi.org/10.3389/fnins.2024.1373515).
3. Ghosh R, Deb N, Sengupta K, Phukan A, Choudhury N, Kashyap S, et al. SAM 40: Dataset of 40 subject EEG recordings to monitor the induced-stress while performing Stroop color-word test, arithmetic task, and mirror image recognition task. *Data in Brief*. 2022;40:107772. doi: [10.1016/j.dib.2021.107772](https://doi.org/10.1016/j.dib.2021.107772).
4. Chen T, Guestrin C. XGBoost: A scalable tree boosting system. In: *Proceedings of the 22nd ACM SIGKDD International Conference on Knowledge Discovery and Data Mining*. 2016:785–794. doi: [10.1145/2939672.2939785](https://doi.org/10.1145/2939672.2939785).
5. Welch PD. The use of fast Fourier transform for the estimation of power spectra: A method based on time averaging over short, modified periodograms. *IEEE Transactions on Audio and Electroacoustics*. 1967;15(2):70–73. doi: [10.1109/TAU.1967.1161901](https://doi.org/10.1109/TAU.1967.1161901).
6. Razavi M, Ziyadidegan S, Mahmoudzadeh A, Kazeminasab S, Baharlouei E, Janfaza V, et al. Machine Learning, Deep Learning, and Data Preprocessing Techniques for Detecting, Predicting, and Monitoring Stress and Stress-Related Mental Disorders: Scoping Review. *JMIR Mental Health*. 2024;11:e53714. doi: [10.2196/53714](https://doi.org/10.2196/53714).
7. Arsalan A, Majid M, Butt AR, Anwar SM. Classification of Perceived Mental Stress Using a Commercially Available EEG Headband. *IEEE Journal of Biomedical and Health Informatics*. 2019;23(6):2257–2264. doi: [10.1109/JBHI.2019.2926407](https://doi.org/10.1109/JBHI.2019.2926407).
8. Hag A, Al-Shargie F, Handayani D, Asadi H. Mental Stress Classification Based on Selected Electroencephalography Channels Using Correlation Coefficient of Hjorth Parameters. *Brain Sciences*. 2023;13(9):1340. doi: [10.3390/brainsci13091340](https://doi.org/10.3390/brainsci13091340).
9. Kim H, Kim M, Park K, Kim J, Yoon D, Kim W, Park CH. Machine learning-based classification analysis of knowledge worker mental stress. *Frontiers in Public Health*. 2023;11:1302794. doi: [10.3389/fpubh.2023.1302794](https://doi.org/10.3389/fpubh.2023.1302794). This study used wearable heart-rate/photoplethysmography signals; it is cited only as an example of participant-wise stress-model evaluation, not as EEG evidence.

## Repository provenance for the reported numbers

- Dataset screen and marker coverage: `data/processed/balanced_candidate_20261130/marker_validation_report.md` and `preparation_report.md`.
- Feature definition and feature counts: `data/features/balanced_500Hz_19ch_20261130/feature_manifest.json`.
- Model comparison, selected algorithm, and pooled metrics: `models/balanced_all_raw_20261130/evaluation/model_comparison.json`.
- Per-fold results: `models/balanced_all_raw_20261130/evaluation/cross_validation_results.csv`.
- Per-window held-out predictions: `models/balanced_all_raw_20261130/evaluation/out_of_fold_predictions.csv`.
- Class balancing details: `models/balanced_all_raw_20261130/evaluation/balance_summary.csv`.
- Model, training cohort IDs, configuration, and package versions: `models/balanced_all_raw_20261130/model_metadata.json`.
- Implemented feature equations/order: `src/features/window_features.py`.
- LOPO training and balancing implementation: `src/training/train_models.py`.
