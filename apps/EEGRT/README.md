# EEGRT desktop application

EEGRT is a standalone Electron application for LSL stream discovery, local EEG
recording, model inference, and downloadable session reports. It does not use a
database. Session metadata and predictions are kept in local JSON/CSV files.

## Run

From this directory, install the Python dependencies into the supported Python
environment, then launch Electron:

```powershell
python -m pip install -r requirements.txt
npm start
```

Start the EEGStudio LSL Outlet first, then use **Refresh streams**. Select the
stream explicitly, enter participant details, and start the live session. Stop
the session to finalize its local archive and enable the PDF report.

## Local files

Sessions are written under `data/live/combined-app/`:

- `recordings/`: original received channel values and LSL timestamps.
- `metadata/`: stream, participant, validation, model, and summary metadata.
- `predictions/`: one row per model window.
- `events/`: optional separately selected event stream.
- `logs/`: acquisition diagnostics.

The Session Reports view reads these local files. It does not depend on a
network connection or database.

## Simulate an EEGStudio LSL outlet from the project CSV

This uses the first 19 EEG columns of `data/raw/Hema_sunkad.csv`, preserves their
sample order and values, and publishes a stream named `EEGdume` at 500 samples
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
normalization, or resampling. It requires a compatible observed rate and a
verified mapping for model inference. If labels are absent, generic `Ch 01`-style
columns are used only to preserve and display the recording. The setup panel
then provides a manual channel mapper: assign each of the 19 electrodes to a
distinct `Ch NN` only after checking the actual EEGStudio/device channel order.
The map is saved locally by stream source and channel count, checked against
any labels that are present, and included in session metadata. Do not guess the
first 19 channels; leave inference blocked until the map is verified. Rate
estimation uses total received samples divided by their timestamp span, while
each model window is still formed from exactly 2,000 ordered samples and its
timestamp span is validated. Original timestamps are never changed. Signal
units and whether EEGStudio's configured filters affect the LSL signal remain
unverified.
Predictions estimate experimental conditions and are not clinical diagnoses.

The live trend redraws whenever the model emits a completed-window prediction:
after the first 4-second window, then once per 2-second step. Between predictions,
the latest score is held while the live time axis advances. The plotted value is
the saved SVM's class-1 `predict_proba` output. Class 0 means the dataset's
experimental baseline label; it does not establish that a participant is calm.
Class 1 means the experimental stress-condition label; neither is a clinical
or directly measured mental state.

LSL discovery confirms only that a stream is visible. A physical acquisition
test is still required to verify received channel metadata, timestamps, values,
and end-to-end predictions with the Mitsar device.
