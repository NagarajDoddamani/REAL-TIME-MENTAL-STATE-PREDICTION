# EEGRT desktop application

EEGRT is a standalone Electron application for LSL stream discovery, local EEG
recording, model inference, and downloadable session reports. It does not use a
database. Session metadata and predictions are kept in local JSON/CSV files.

## Run

From this directory, prepare the dedicated Python 3.10 model environment and
then launch Electron:

```powershell
.\setup_env.ps1
npm start
```

`setup_env.ps1` installs the pinned requirements into `apps/EEGRT/.venv` and
checks that the saved model artifact loads before the app starts. If the app
reports that XGBoost is missing, close EEGRT, run the setup script, and restart.

Start the EEGStudio LSL Outlet first, then use **Refresh streams**. Select the
stream explicitly, enter participant details, and start the live session. Stop
the session to finalize its local archive and enable the PDF report.

## Local files

Sessions are written under `data/live/combined-app/`:

- `recordings/`: original received channel values and LSL timestamps.
- `metadata/`: stream, participant, validation, model, and summary metadata.
- `predictions/`: one row per model window.
- `events/`: optional separately selected event stream.
- `interactions/`: participant-selected support activity events and optional self-ratings, stored as session-specific JSON Lines files.
- `logs/`: acquisition diagnostics.

## Optional live support tools

During a live session, EEGRT offers an animated check-in after four consecutive
valid model scores rise and the last score is at least 10 percentage points
higher than the first. Prompts have a five-minute cooldown. This is only a
trend-based prompt rule, not a validated stress detector; it asks how the
participant feels rather than making a diagnosis. The participant can decline
or choose an optional reset: comfortable paced breathing, grounding, or a
short break/stretch. Activities can be stopped, and before/after ratings are
optional and kept separate from model output. These activities are not medical
advice. Interaction events are saved locally under
`data/live/combined-app/interactions/` and included in downloaded session
reports.

The live model output remains an experimental condition estimate, not a
clinical diagnosis. Participants can decline or skip any activity or rating.

For diagnosis of a missing or frozen live percentage, send both the app-wide
`data/live/combined-app/logs/eeg_rt_runtime.log` and the matching
`acquisition_<session-id>.log`, plus `eegrt_python_diagnostics.log`. The app-wide
log records Electron/Python events without EEG sample values; the persistent
Python log captures failures before a session log exists; the session log
records sample progress, resampled window creation, predictions, and Python
exceptions. Electron and Python logs are also written under the current Windows
user's application data folder (`%APPDATA%`/`%LOCALAPPDATA%`, in an `EEGRT\logs`
subfolder) so logging still works if the project directory is read-only. The
exact resolved paths are included in the startup and session log entries.

For a single plain-text log location beside the LSL audit reports, use
`stream_audit/reports/eeg_rt_server_log.txt` (Python acquisition and prediction)
and `stream_audit/reports/eeg_rt_electron_log.txt` (Electron/UI delivery). Both
are append-only `.txt` files. The Python log records pipeline stages; the
Electron log records whether those events reached the dashboard renderer.

The server log diagnosis on 2026-11-30 found that EEGStudio delivered 22,886
samples at approximately 500 Hz, but the department laptop's EEGRT `.venv` did
not contain the required `xgboost==3.2.0`. Model loading therefore failed,
inference was disabled, and the pipeline correctly created zero prediction
windows. Run `setup_env.ps1` to install the declared requirements and validate
the model before the next live session.

In the app-wide log, `python_event_sample_chunk` confirms data reached Electron,
`python_event_window_ready` and `window_built` confirm a complete sample-count
window was formed, and `python_event_prediction` confirms inference returned a score.
If the window is built but timestamps fail validation, the log records
`python_event_inference_blocked` and the exact nominal/observed rates. If a prediction
event exists but `prediction_rendered` does not, inspect the renderer error entries.

The Session Reports view reads these local files. It does not depend on a
network connection or database.

## Simulate an EEGStudio LSL outlet from the project CSV

This selects the configured 19 EEG channels by CSV header name from
`data/raw/Hema_sunkad.csv`, preserves their sample order and values, and
publishes a stream named `EEGdume` at 500 samples
per second. The input file has 78,176 samples, so a complete replay takes about
156 seconds. Replay timestamps are generated at the configured rate because
this CSV does not contain a timestamp for every sample. The stream is clearly
marked as simulated and is not a Mitsar hardware test.

Open two PowerShell terminals:

**Terminal 1 — start the simulator** from the repository root:

```powershell
python .\apps\EEGRT\eeg_csv_lsl_publisher.py
```

To choose a different CSV, pass its path (quote paths that contain spaces):

```powershell
python .\apps\EEGRT\eeg_csv_lsl_publisher.py --csv "C:\EEG Data\participant_01.csv"
```

You can also run the script without `--csv` in an interactive terminal and
enter a path at the prompt. Press Enter there to use `Hema_sunkad.csv`.

To run a short 10-second outlet test instead:

```powershell
python .\apps\EEGRT\eeg_csv_lsl_publisher.py --max-samples 5000
```

**Terminal 2 — start EEGRT**:

```powershell
cd .\apps\EEGRT
npm start
```

In the app, click **Refresh streams**, select `EEGdume`, enter a participant
label (for example `SIM001` / `CSV replay test`), and click **Start live
session**. The replay is finite; after it completes, stop/save the session if
the outlet ends before the app stops automatically. Use **Download PDF report**
to export the locally saved session summary.

To inspect only the simulated stream before opening the app, run this in a
third terminal while the publisher is active:

```powershell
cd .\apps\EEGRT
python .\eeg_cli.py discover
```

## Signal and model safeguards

The application preserves incoming samples and timestamps without filtering,
normalization, or resampling. It automatically selects the 19 expected model
channels by their LSL labels, ignores extra channels, and recognizes common
reference suffixes such as `Fp1-Av`. If labels are absent, generic `Ch 01`-style
columns are used for recording and display. For the reported 23-channel stream,
EEGRT now has a **provisional** index map based on the user-provided numbered
SmartDRY layout screenshot: it assumes the REF layout entry is not transmitted
as an LSL sample channel. This map selects only the 19 scalp inputs and ignores
the four auxiliary positions. The mapping has not been independently verified;
the UI and session metadata flag it as provisional. Confirm it against EEGStudio's
export or Mitsar support before treating predictions as valid. If the stream has
a different channel count, positional inference is blocked.
Live windows are defined by LSL timestamp duration (4 s, advancing 2 s) and
linearly interpolated onto the model's uniform 500 Hz grid, so input-rate
variation does not change the model feature rate.
The 480–518 Hz interval is recorded as a reference range, not a hard limit.
Observed rates, time reversals, interruptions, and per-window source rates are
logged; original timestamps in the raw recording are never changed. This
resampling assumes LSL timestamps track acquisition time; verify that with
Mitsar before treating predictions as validated. Signal units and whether
EEGStudio's configured filters affect the LSL signal remain unverified.
Predictions estimate experimental conditions and are not clinical diagnoses.

EEGRT defaults to the fixed equal-weight soft-voting model bundled as
`soft_voting_stress_model.pkl`. It averages the stress probabilities from
Logistic Regression, Random Forest, RBF-SVM, and XGBoost. The previous
`xgboost_stress_model.pkl` and its metadata remain available for rollback.
On the same balanced 19-participant leave-one-participant-out folds, the blend
scored 56.75% accuracy and 56.13% macro-F1, versus 55.98% and 54.69% for the
previous XGBoost model. This is a modest internal cross-validation gain, not
external validation or a guarantee of live accuracy. The output remains an
experimental baseline-versus-stress-task estimate, not a clinical diagnosis.

The live trend redraws whenever the model emits a completed-window prediction:
after the first 4-second window, then once per 2-second step. Between predictions,
the latest score is held while the live time axis advances. The plotted value is
the saved model's class-1 `predict_proba` output. Class 0 means the dataset's
experimental baseline label; it does not establish that a participant is calm.
Class 1 means the experimental stress-condition label; neither is a clinical
or directly measured mental state.

LSL discovery confirms only that a stream is visible. A physical acquisition
test is still required to verify received channel metadata, timestamps, values,
and end-to-end predictions with the Mitsar device.
