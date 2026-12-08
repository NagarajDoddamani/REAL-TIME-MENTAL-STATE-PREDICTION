# How one EEG window becomes a prediction

This guide follows the saved model and current prediction code. It explains
what the system calculates, what those calculations mean, and what the result
can reasonably tell us.

## In one sentence

For every four-second segment, the program summarizes the shape and frequency
content of the EEG at each of 19 electrodes, passes those numbers to a trained
fixed equal-weight ensemble, and reports which recorded condition the numbers resemble more:
baseline or stress-task.

## 1. Select a window

The configured sample rate is 500 samples per second. Each window contains
4 seconds, or 2,000 samples, from each of 19 channels. The next window begins
2 seconds later, so adjacent windows share half their samples.

| Item | Project setting | Meaning |
|---|---:|---|
| Sample rate | 500 Hz | 500 readings per channel each second |
| Window duration | 4 seconds | The time span used for one prediction |
| Samples per channel | 2,000 | 500 x 4 |
| Step between windows | 2 seconds | A new estimate every 2 seconds |
| Overlap | 50% | Neighboring windows share 1,000 samples |
| EEG channels | 19 | Fp1 through O2, in the configured channel order |

The online pipeline checks the LSL stream's sample rate and electrode labels;
it can resample timestamps onto the required 500-Hz grid. A live prediction is
only meaningful if the stream contains the expected electrodes in the expected
order and the recording setup matches the trained model. See
[`eeg_pipeline.py`](../apps/EEGRT/eeg_pipeline.py) and
[`eeg_config.json`](../configs/eeg_config.json).

**Live code path:** `eeg_cli.py` receives LSL samples and timestamps →
`RollingWindowBuffer` builds/resamples a window → `TrainedModel.predict_window`
calls `extract_window_features` → the ordered 304 values go to the saved
soft-voting model's `predict`/`predict_proba` methods → the prediction is written
to the session's predictions CSV. The raw channel samples are separately
written to the session's recordings CSV, and session metadata records the
stream/model details. Together these are the audit trail for a particular
window.

## 2. Turn each channel into 16 numbers

The feature extractor makes 16 measurements per channel. With 19 channels,
that gives 19 x 16 = **304 numbers per window**. These numbers are the model's
inputs; none is itself a stress diagnosis.

### Time-domain measurements: 5 per channel

For one channel, let the window samples be \(x_1, x_2, \ldots, x_N\), where
\(N=2000\), and let \(\bar{x}\) be their mean.

| Feature | Equation | Plain-language interpretation |
|---|---|---|
| Mean | \(\bar{x}=\frac{1}{N}\sum_i x_i\) | Average recorded level in this window |
| Sample standard deviation | \(s=\sqrt{\frac{1}{N-1}\sum_i(x_i-\bar{x})^2}\) | Typical spread around the average |
| Sample variance | \(s^2=\frac{1}{N-1}\sum_i(x_i-\bar{x})^2\) | Spread, expressed on a squared scale |
| RMS | \(\sqrt{\frac{1}{N}\sum_i x_i^2}\) | Overall signal magnitude, including its offset |
| Peak-to-peak | \(\max_i(x_i)-\min_i(x_i)\) | Full range from the lowest to highest sample |

These summarize level and amplitude variation. They do not identify why the
signal changed; eye movement, muscle activity, electrode contact, and brain
activity can all affect recorded EEG.

### Frequency measurements: 10 per channel

The code estimates a power spectrum with Welch's method: it divides the signal
into 2-second pieces, applies a Hann taper, overlaps neighboring pieces by
50%, removes each piece's mean, calculates their spectra, and averages them.
At 500 Hz, each 2-second piece contains 1,000 samples.

The five configured ranges are:

| Band name | Frequency range |
|---|---:|
| Delta | 0.5–4 Hz |
| Theta | 4–8 Hz |
| Alpha | 8–13 Hz |
| Beta | 13–30 Hz |
| Gamma | 30–80 Hz |

For band \(b\), with spectrum \(P(f)\), band power is the area under the
spectrum inside that range:

\[
P_b = \int_{f_{b,low}}^{f_{b,high}} P(f)\,df
\]

The implementation approximates this area from the discrete Welch frequency
bins using trapezoids. Relative band power compares one band with the total of
the five configured bands:

\[
R_b = \frac{P_b}{P_\delta + P_\theta + P_\alpha + P_\beta + P_\gamma}
\]

Relative power is a proportion (normally between 0 and 1). It answers “what
share of the measured 0.5–80 Hz band power is in this range?” Absolute power
retains the input signal scale. The source signal units are unverified, so
absolute power and amplitude are not calibrated microvolts or
microvolt-squared values.

### Spectral entropy: 1 per channel

Entropy summarizes how concentrated or spread out the estimated spectral
power is across frequency bins from 0.5 to 80 Hz. For each included bin \(k\),
the code makes a normalized power share \(p_k\), then calculates:

\[
H_{norm} = \frac{-\sum_k p_k\ln(p_k)}{\ln(K)}
\]

Here \(K\) is the number of included bins. A value closer to zero means power
is concentrated in fewer bins; a value closer to one means it is more evenly
spread. This is a mathematical description of the spectrum, not a stress
severity scale.

The offline implementation and feature order are in
[`window_features.py`](../src/features/window_features.py). The real-time app
packages a copy at [`eeg_features.py`](../apps/EEGRT/eeg_features.py); at this
review, both files had the same SHA-256 digest:
`85f8cdefa29111101abdfce89523db71ab7bc404585f3d8ab31a958cda344a14`.
This is a checkable snapshot showing that training and live inference currently
use byte-identical feature code. The live model loader also rejects a feature
count or order that differs from the saved model contract.

## 3. Apply the trained classifier

The 304 feature values, in the saved order, form one input vector \(z\). The
saved ensemble averages stress probability outputs from Logistic Regression,
Random Forest, RBF-SVM, and XGBoost:

\[
p_{\mathrm{blend}}(\mathrm{stress}\mid z)=\frac{1}{4}\sum_{j=1}^{4}p_j(\mathrm{stress}\mid z),\qquad
\hat y=1\ \mathrm{if}\ p_{\mathrm{blend}}>0.5,\ \mathrm{otherwise}\ 0
\]

Each \(p_j\) is the probability estimate from one classifier. The four
probabilities have equal weight; weights were not tuned on held-out
participants. The models learned patterns from labeled feature windows; they
do not apply a hand-written EEG rule. See
[`train_models.py`](../src/training/train_models.py).

The application returns a predicted label and, when available, the model's
baseline and stress probability outputs. The predicted label is produced by
the classifier's `predict` method. The probability output is a model score; it
has not been shown to be calibrated as a real-world chance that a person is
stressed. It should not be read as “the person is 80% stressed.”

All 304 features are available to the classifier. The dashboard's displayed
average relative band powers are summaries for viewing; they are calculated
after the prediction and do not independently decide the label. The current
prediction event also does not include a feature-by-feature explanation for
why this particular window received its label. A future explainability report
could attach XGBoost tree contributions (for example, SHAP values) to a window,
but those contributions would describe this model's learned rules, not prove a
medical cause.

## 4. What labels taught the model

Training labels come from validated recording markers: `baseline` is label 0,
and `stress` is label 1. Therefore, what the model learned to distinguish is
**the recorded baseline interval versus the recorded stress-task interval**.
The markers alone do not prove subjective stress, a clinical condition, or
stress severity. A task can be stressful for one person and not another.

The original live candidate was trained from a balanced 19-participant table.
Within each participant, it retained equal numbers of baseline and stress
windows. A newer raw-data refresh has 27 marker-valid participants and its own
separately evaluated candidate artifacts; results from different cohorts are
not directly comparable. See the accuracy audit for model-by-model
out-of-fold results and the MLP comparison.

## 5. What the validation score proves

In leave-one-participant-out evaluation, the model is trained on 18
participants and predicts windows from the remaining participant. This is
repeated until every participant has held-out predictions. It tests transfer
to people excluded from that fold's training data.

For the earlier balanced XGBoost run, the pooled held-out confusion matrix is:

| Actual / predicted | Baseline | Stress |
|---|---:|---:|
| Baseline | 518 | 193 |
| Stress | 433 | 278 |

Accuracy is the share of all predictions that matched the recorded label:

\[
Accuracy = \frac{TP+TN}{TP+TN+FP+FN}
 = \frac{518+278}{1422} = 55.98\%\; (56.0\%\; rounded)
\]

The stress recall is \(278/(433+278)=39.1\%\), meaning the model identified
about 39 of every 100 held-out stress-task windows as stress-task in this
evaluation. The baseline recall is \(518/(518+193)=72.9\%\). These are
experimental-condition results, not medical sensitivity/specificity for a
diagnosed condition.

Windows overlap, so adjacent predictions are related. There are 19
independent participants, not 1,422 independent people. Model selection and
score reporting use the same cross-validation folds, so 56.0% is not an
untouched post-selection test result. An independent participant cohort and
prespecified nested validation would provide stronger evidence.

## 6. Scientific and medical meaning

EEG studies use statistical and frequency features like these to explore
differences between tasks or mental states. A closely related peer-reviewed
study recorded 33 volunteers, assigned long-term stress/control labels from
PSS questionnaires and psychologist interviews, and extracted Welch spectral
features. It is useful evidence that these are established research methods
and that psychological labels need their own supporting evidence. Its reported
85.2% result came from random 10-fold instance-level validation, with a
different device, channel set, and long-term stress target; it is not a fair
benchmark for this participant-held-out, task-marker model and cannot validate
our score. [Hag et al. (2023)](https://doi.org/10.3390/brainsci13091340) study
DEAP-derived labels and EEG features, while [SAM 40](https://www.nemar.org/dataset/nm001217)
is a separate 40-person task-stress dataset. Welch's power-spectrum method is
documented in the original [Welch paper](https://doi.org/10.1109/TAU.1967.1161901)
and the [SciPy implementation reference](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.welch.html).

Studies use different participants, devices, preprocessing, labels, frequency
bounds, and evaluation splits. Therefore, no paper can be used as a certificate
that our saved accuracy is correct. Participant-held-out evaluation matters
because random EEG window splits can inflate apparent performance; see this
[clinical EEG validation study](https://pmc.ncbi.nlm.nih.gov/articles/PMC13658158/).

**Safe interpretation:** “For this four-second EEG window, the model predicts
baseline-like or stress-task-like features based on the marker-labeled
recordings used in training.” Do not present the output as a clinical
diagnosis, a validated stress measurement, or a treatment decision.

## Checkable project evidence

- Window and model settings: [`eeg_config.json`](../configs/eeg_config.json)
- Feature equations and ordering: [`window_features.py`](../src/features/window_features.py)
- Model candidates and XGBoost settings: [`train_models.py`](../src/training/train_models.py)
- Live feature extraction and prediction: [`eeg_pipeline.py`](../apps/EEGRT/eeg_pipeline.py)
- Live default model settings and validation metrics: [`soft_voting_model_metadata.json`](../apps/EEGRT/soft_voting_model_metadata.json)
- Held-out prediction rows: [`out_of_fold_predictions.csv`](../models/balanced_all_raw_20261130/evaluation/out_of_fold_predictions.csv)
- Refreshed 27-participant candidate metrics: [`model_comparison.json`](../models/raw_refresh_allmodels_20261207/evaluation/model_comparison.json)
- Four-versus-five-model OOF blend comparison: [`blend_size_comparison.json`](../models/raw_refresh_allmodels_20261207/evaluation/blend_size_comparison.json)
- This dataset's score/reference audit: [`accuracy_and_reference_audit.md`](accuracy_and_reference_audit.md)
