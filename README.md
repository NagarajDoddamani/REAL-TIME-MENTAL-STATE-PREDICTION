# Real-Time EEG Baseline and Stress-Task Classification

Python and Electron project for analyzing Mitsar EEG recordings and testing a live EEGStudio LSL workflow. The classifier predicts the **recorded experimental condition** (baseline or stress task); it is an experimental prototype, not a clinical stress detector.

## Project highlights

- Audited and prepared CSV EEG recordings with semicolon or comma delimiters, marker validation, malformed-row checks, and participant-level provenance.
- Built a reproducible 19-channel feature pipeline for baseline and stress-task event intervals.
- Compared Logistic Regression, Random Forest, RBF-SVM, MLP, and XGBoost, plus a predeclared equal-weight soft-voting ensemble.
- Developed an Electron desktop interface with Python LSL discovery/receiver, local recording, live inference, signal and band-power charts, diagnostic logs, session history, and downloadable PDF reports.
- Added a CSV-to-LSL replay publisher so the live acquisition path can be exercised without Mitsar hardware.
- Session data and reports are stored locally. Neo4j is not required by the current EEGRT workflow.

## Latest offline evaluation

The newest saved raw-refresh evaluation is in `models/raw_refresh_allmodels_20261207/`. It used 27 participant identifiers and a balanced set of 2,332 windows (1,166 baseline and 1,166 stress-task). The pre-balance pool contained 2,820 windows: 1,216 baseline and 1,604 stress-task.

| Evaluation item | Saved result |
| --- | ---: |
| Classifier | Predeclared equal-weight soft-voting ensemble |
| Participant-wise method | Leave-One-Participant-Out (LOPO) cross-validation |
| Accuracy | **56.35%** |
| Macro F1 | 56.18% |
| ROC-AUC | 58.08% |
| Evaluation windows | 2,332 balanced windows |
| Participant identifiers | 27 |

These are internal cross-validation results. They are not independent external validation, and the same LOPO folds were used for model comparison. They should not be presented as clinical performance or guaranteed live accuracy.

### Model bundled in EEGRT

The current Electron app loads `apps/EEGRT/soft_voting_stress_model.pkl` with `apps/EEGRT/soft_voting_model_metadata.json`. This is an earlier 19-participant ensemble snapshot, not the newer 27-participant raw-refresh artifact above. Its saved LOPO metrics are **56.75% accuracy**, **56.13% macro F1**, and **58.93% ROC-AUC**. The current offline evaluation artifact is available separately at `models/raw_refresh_allmodels_20261207/stress_model.pkl`; it is not the file selected by the EEGRT live CLI defaults.

## EEG and feature configuration

- **Channels:** 19 scalp EEG channels in a fixed order: Fp1, Fp2, F7, F3, Fz, F4, F8, T3, C3, Cz, C4, T4, T5, P3, Pz, P4, T6, O1, O2.
- **Sampling rate:** 500 Hz for the existing training recordings, as confirmed for the dataset. The live LSL rate must still be checked against the stream timestamps.
- **Windowing:** 4 seconds (2,000 samples) with a 2-second step (50% overlap).
- **Features:** 304 total: five time-domain statistics, absolute and relative Welch power for five frequency bands, and spectral entropy for each channel.
- **Bands:** delta 0.5–4 Hz, theta 4–8 Hz, alpha 8–13 Hz, beta 13–30 Hz, gamma 30–80 Hz.
- **Labels:** 0 = baseline event interval; 1 = stress-task event interval. These labels reflect the study protocol.
- **Units:** EEG physical units and export scaling remain unverified. Absolute signal features are not calibrated physical measurements.

## Architecture

```text
Mitsar SmartBCI x24 -> EEGStudio LSL Outlet
                              |
                              v
Electron UI -> Python LSL receiver -> channel/rate checks -> rolling 4 s windows
                                                        -> shared feature extraction
                                                        -> saved ensemble -> predictions
                              |                                  |
                              +-> local EEG/metadata/prediction files
                                                                 v
                                         live charts, session history, PDF report
```

The LSL path and replay path use the EEGRT Python pipeline. The receiver retains raw samples and source timestamps; inference uses the configured 19-channel mapping and model feature contract. For streams without channel labels, the configured 23-channel positional map is provisional and has not been independently confirmed against the live EEGStudio stream. A physical end-to-end acquisition and prediction check is still required.

## Run EEGRT

Requirements: Windows, Node.js/npm, Python 3.10, and EEGStudio with an active LSL Outlet for hardware use.

```powershell
cd apps\EEGRT
.\setup_env.ps1
npm start
```

The setup script creates the dedicated Python environment, installs pinned Python dependencies, and checks that the bundled model loads. In EEGRT, refresh and select the EEG stream, enter participant details, and start a session. Stop and save the session to finalize local files and enable the PDF report.

## Replay a CSV as an LSL stream

From the repository root, start the clearly simulated publisher:

```powershell
python .\apps\EEGRT\eeg_csv_lsl_publisher.py --csv "data\raw\Hema_sunkad.csv"
```

Choose a different CSV by changing the `--csv` path. Start EEGRT in another terminal, refresh streams, and select the stream named `EEGdume`. The publisher preserves CSV sample order and replays at its configured 500 samples/second. This is a software simulation, not a Mitsar hardware test.

## Main files

| Path | Purpose |
| --- | --- |
| `src/data/audit_dataset.py` | Inspect source CSV structure and data quality. |
| `src/data/prepare_dataset.py` | Validate required EEG channels, rows, and condition markers. |
| `src/data/validate_markers.py` | Validate baseline and stress-task event intervals. |
| `src/data/create_windows.py` | Create labeled windows that stay inside event intervals. |
| `src/features/` | Offline statistical and frequency feature extraction. |
| `src/training/train_models.py` | Participant-wise model comparison and artifact export. |
| `models/raw_refresh_allmodels_20261207/` | Latest saved 27-participant evaluation and model artifact. |
| `apps/EEGRT/eeg_cli.py` | LSL discovery, recording, prediction, and continuous live commands. |
| `apps/EEGRT/eeg_pipeline.py` | Stream validation, rolling windows, model loading, and inference. |
| `apps/EEGRT/eeg_features.py` | EEGRT feature calculation used by the live model pipeline. |
| `apps/EEGRT/eeg_csv_lsl_publisher.py` | Replay a selected project CSV as a simulated LSL outlet. |
| `apps/EEGRT/main.js`, `renderer.js`, `index.html`, `styles.css` | Electron desktop process and interface. |

## Current limitations

- Recorded baseline/stress-task labels do not establish a participant's clinical or directly measured mental state.
- Cross-validation results are modest and do not establish generalization to new sites, devices, or protocols.
- The latest 27-participant offline model is separate from the older model currently bundled in EEGRT.
- Live unlabeled-channel mapping is provisional. Verify actual channel order, timestamp behavior, and sampling rate with EEGStudio/Mitsar before relying on live predictions.
- Signal units and whether EEGStudio filters affect the exported or LSL data are not confirmed.
- Music intervention and music-impact analysis are not part of the current validated prediction pipeline.

## Further documentation

- `apps/EEGRT/README.md` — EEGRT setup, session files, replay instructions, and live safeguards.
- `apps/EEGRT/stream_audit/README.md` — LSL stream audit procedure.
