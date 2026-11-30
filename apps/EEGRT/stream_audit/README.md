# EEGRT LSL stream audit

This standalone utility inspects available LSL outlets, then connects to one
explicitly selected stream and audits its connected-inlet metadata and live
samples. It does not save raw EEG values, filter signals, resample, or run the
stress model. A plain-text report is saved under `reports/` beside the script.

Run from the repository root while EEGStudio's LSL Outlet is active:

```powershell
py -3.10 .\apps\EEGRT\stream_audit\lsl_stream_audit.py
```

If EEGRT uses its local environment, run the same script with:

```powershell
.\apps\EEGRT\.venv\Scripts\python.exe .\apps\EEGRT\stream_audit\lsl_stream_audit.py
```

The first run lists the discovered streams and saves a discovery report. Review
the stream indexes, then select the EEG outlet explicitly and capture 15 seconds:

```powershell
py -3.10 .\apps\EEGRT\stream_audit\lsl_stream_audit.py --stream-index 0 --duration 15
```

Use the selected index shown by the first run; do not assume it is `0` if there
are multiple entries. The script captures connected inlet labels (not only
resolver labels), channel order, nominal and timestamp-derived rates, timestamp
gaps, sample counts, and per-channel finite-value summaries. It compares rate
against 500 Hz as a reference but never changes the stream rate. Blank channel
labels are reported as unresolved; the tool will not guess electrode identities.
The report also assigns anonymous one-based display names (`Signal 1`, `Signal 2`, ...).
`Signal 1` means LSL channel index `0`; this numbering does not identify electrodes or
prove that LSL order matches EEGStudio's numbered electrode layout.

Send the resulting `lsl_stream_audit_*.txt` report for review. If `pylsl` is not
available in the selected Python environment, run it with EEGRT's Python 3.10
environment or install the existing `apps/EEGRT/requirements.txt` there.



py -3.10 .\apps\EEGRT\stream_audit\lsl_stream_audit.py

py -3.10 .\apps\EEGRT\stream_audit\lsl_stream_audit.py --stream-index 0 --duration 20


cd .\apps\EEGRT
python .\eeg_cli.py discover --resolve-wait 2
npm start

.\setup_env.ps1
npm start