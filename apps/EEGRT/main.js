const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');

const appRoot = __dirname;
const activeLiveSessions = new Map();
const diagnosticLogPath = path.join(appRoot, 'data', 'live', 'combined-app', 'logs', 'eeg_rt_runtime.log');
const auditReportsDir = path.join(appRoot, 'stream_audit', 'reports');
const textServerLogPath = path.join(auditReportsDir, 'eeg_rt_electron_log.txt');
let diagnosticLogPaths = [diagnosticLogPath, textServerLogPath];
let diagnosticWrites = Promise.resolve();

function writeDiagnostic(level, event, details = {}) {
  const entry = `${new Date().toISOString()} ${level} ${event} ${JSON.stringify(details)}`;
  diagnosticWrites = diagnosticWrites
    .then(async () => {
      const results = await Promise.allSettled(diagnosticLogPaths.map(async logPath => {
        await fs.mkdir(path.dirname(logPath), { recursive: true });
        await fs.appendFile(logPath, `${entry}\n`, 'utf8');
      }));
      if (results.every(result => result.status === 'rejected')) {
        console.error('Could not write EEGRT diagnostic logs:', results.map(result => result.reason?.message));
      }
    })
    .catch(error => { console.error('Could not queue EEGRT diagnostic log:', error); });
  return diagnosticWrites;
}

process.on('uncaughtExceptionMonitor', error => {
  void writeDiagnostic('ERROR', 'electron_uncaught_exception', {
    message: error?.message, stack: error?.stack
  });
});
process.on('unhandledRejection', reason => {
  void writeDiagnostic('ERROR', 'electron_unhandled_rejection', {
    message: reason?.message || String(reason), stack: reason?.stack
  });
});


function pythonExecutable() {
  // Prefer the actual EEGRT virtual environment.
  const venvCandidates = [
    path.join(appRoot, 'venv', 'Scripts', 'python.exe'),
    path.join(appRoot, '.venv', 'Scripts', 'python.exe'),
    path.resolve(appRoot, '..', '..', '.venv', 'Scripts', 'python.exe')
  ];
  const fsSync = require('node:fs');
  const bundledVenv = venvCandidates.find(candidate =>
    fsSync.existsSync(candidate)
  );
  if (bundledVenv) {
    console.log('[EEGRT] Using Python:', bundledVenv);
    return bundledVenv;
  }
  if (process.env.EEG_PYTHON && fsSync.existsSync(process.env.EEG_PYTHON)) {
    return process.env.EEG_PYTHON;
  }
  if (process.platform === 'win32') {
    const probe = spawnSync(
      'py',
      ['-3.10', '-c', 'import sys; print(sys.executable)'],
      { encoding: 'utf8', windowsHide: true }
    );
    const executable = probe.status === 0
      ? probe.stdout.trim().split(/\r?\n/).pop()
      : '';
    if (executable && fsSync.existsSync(executable)) {
      return executable;
    }
    throw new Error(
      'EEGRT Python environment not found. Create apps\\EEGRT\\venv and install requirements.'
    );
  }
  return 'python3.10';
}


function runPythonScript(scriptName, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(pythonExecutable(), [path.join(appRoot, scriptName), ...args], {
      cwd: appRoot,
      windowsHide: true,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk; });
    child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', code => {
      const outputLines = stdout.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      let payload;
      for (let index = outputLines.length - 1; index >= 0; index -= 1) {
        try { payload = JSON.parse(outputLines[index]); break; }
        catch { /* Ignore non-JSON diagnostic lines, such as liblsl startup logs. */ }
      }
      if (!payload) return reject(new Error(stderr.trim() || stdout.trim() || `Python exited ${code}`));
      if (code !== 0 || !payload.ok) return reject(new Error(payload.error || stderr.trim() || `Python exited ${code}`));
      resolve(payload);
    });
  });
}

function runService(args) {
  return runPythonScript('eeg_service.py', args);
}

async function flushWellbeingInteractions(liveSession) {
  if (!liveSession?.interactionWrites) return;
  try {
    await liveSession.interactionWrites;
  } catch (error) {
    await writeDiagnostic('ERROR', 'wellbeing_interaction_flush_failed', {
      session_id: liveSession.sessionId || null, message: error.message
    });
  }
}

ipcMain.handle('sessions:list', async (_event, limit) => {
  const safeLimit = Number.isInteger(limit) ? Math.min(100, Math.max(1, limit)) : 50;
  return runService(['sessions', '--limit', String(safeLimit)]);
});

ipcMain.handle('lsl:discover', async () => runPythonScript('eeg_cli.py', ['discover', '--json']));

ipcMain.handle('session:report', async (_event, sessionId) => {
  if (typeof sessionId !== 'string' || !/^[a-zA-Z0-9-]{8,80}$/.test(sessionId)) {
    throw new Error('Select a valid session ID first.');
  }
  return runService(['session-report', '--session-id', sessionId]);
});

ipcMain.handle('diagnostic:write', async (_event, payload) => {
  const safe = payload && typeof payload === 'object' ? payload : {};
  const event = String(safe.event || 'renderer_diagnostic').slice(0, 120);
  const level = String(safe.level || 'INFO').slice(0, 12);
  const details = safe.details && typeof safe.details === 'object' ? safe.details : {};
  await writeDiagnostic(level, event, details);
  return { written: true };
});

ipcMain.handle('live:start', async (event, details) => {
  const participantId = String(details?.participantId || '').trim();
  const participantName = String(details?.participantName || '').trim();
  const streamUid = String(details?.streamUid || '').trim();
  if (!participantId || participantId.length > 100) {
    void writeDiagnostic('WARN', 'live_start_rejected', { reason: 'invalid participant ID' });
    throw new Error('Enter a participant ID (up to 100 characters).');
  }
  if (!participantName || participantName.length > 160) {
    void writeDiagnostic('WARN', 'live_start_rejected', { reason: 'invalid participant name' });
    throw new Error('Enter the participant full name (up to 160 characters).');
  }
  if (!streamUid || streamUid.length > 512) {
    void writeDiagnostic('WARN', 'live_start_rejected', { reason: 'no LSL stream selected' });
    throw new Error('Select an available EEGStudio LSL stream.');
  }
  const owner = event.sender.id;
  if (activeLiveSessions.has(owner)) {
    void writeDiagnostic('WARN', 'live_start_rejected', { reason: 'session already active' });
    throw new Error('A live EEG session is already active.');
  }
  let executable;
  try {
    executable = pythonExecutable();
    await writeDiagnostic('INFO', 'live_start_requested', {
      python_executable: executable, stream_uid: streamUid,
      participant_id_present: Boolean(participantId), participant_name_present: Boolean(participantName)
    });
  } catch (error) {
    await writeDiagnostic('ERROR', 'python_runtime_selection_failed', {
      message: error.message, stack: error.stack
    });
    throw error;
  }
  const controlDir = path.join(appRoot, 'data', 'live', 'control');
  await fs.mkdir(controlDir, { recursive: true });
  const stopFile = path.join(controlDir, `stop_${Date.now()}_${Math.random().toString(16).slice(2)}.flag`);
  try { await fs.unlink(stopFile); } catch { /* unique filename */ }
  const child = spawn(executable, [path.join(appRoot, 'eeg_cli.py'), 'live',
    '--stream-uid', streamUid,
    '--participant-id', participantId,
    '--participant-name', participantName,
    '--output', path.join(appRoot, 'data', 'live', 'combined-app'),
    '--stop-file', stopFile,
    '--json-events', '--allow-unmapped'], {
    cwd: appRoot,
    windowsHide: true,
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  activeLiveSessions.set(owner, {
    child, stopFile, sessionId: null, interactionsPath: null,
    interactionWrites: Promise.resolve()
  });
  const sendLiveEvent = (channel, payload) => {
    if (!event.sender.isDestroyed()) event.sender.send(channel, payload);
  };
  let stdoutBuffer = '';
  let reportedError = '';
  child.stdout.setEncoding('utf8').on('data', chunk => {
    stdoutBuffer += chunk;
    const lines = stdoutBuffer.split(/\r?\n/);
    stdoutBuffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const payload = JSON.parse(line);
        if (payload.type === 'session_started' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(payload.session?.session_id || '')) {
          const liveSession = activeLiveSessions.get(owner);
          if (liveSession?.child === child) {
            liveSession.sessionId = payload.session.session_id;
            liveSession.interactionsPath = path.join(appRoot, 'data', 'live', 'combined-app',
              'interactions', `${liveSession.sessionId}.jsonl`);
          }
        }
        if (payload.type === 'error' && payload.error) reportedError = payload.error;
        const diagnostic = { ...payload };
        if (diagnostic.session) diagnostic.session = { ...diagnostic.session };
        if (diagnostic.type === 'sample_chunk') {
          diagnostic.samples = undefined;
          diagnostic.timestamps = undefined;
        }
        if (diagnostic.session) {
          diagnostic.session.participant_id = undefined;
          diagnostic.session.participant_name = undefined;
        }
        if (diagnostic.type === 'session_stopped') {
          diagnostic.predictions = undefined;
        }
        void writeDiagnostic(payload.type === 'error' || payload.type === 'inference_blocked' ? 'ERROR' : 'INFO',
          `python_event_${payload.type || 'unknown'}`, diagnostic);
        sendLiveEvent('live:event', payload);
      } catch (error) {
        void writeDiagnostic('WARN', 'python_stdout_non_json', { line, parse_error: error.message });
      }
    }
  });
  let stderr = '';
  child.stderr.setEncoding('utf8').on('data', chunk => {
    stderr += chunk;
    const level = /error|exception|traceback|fatal/i.test(chunk) ? 'ERROR'
      : /warn/i.test(chunk) ? 'WARN' : 'INFO';
    void writeDiagnostic(level,
      'python_stderr', { text: chunk.trimEnd() });
  });
  child.on('error', error => {
    void writeDiagnostic('ERROR', 'python_process_spawn_error', { message: error.message, stack: error.stack });
    sendLiveEvent('live:event', { type: 'error', error: error.message });
  });
  child.on('close', async code => {
    await flushWellbeingInteractions(activeLiveSessions.get(owner));
    if (stdoutBuffer.trim()) {
      try {
        const payload = JSON.parse(stdoutBuffer);
        if (payload.type === 'error' && payload.error) reportedError = payload.error;
        sendLiveEvent('live:event', payload);
      }
      catch { /* Suppress unstructured diagnostics so they cannot flood the dashboard. */ }
    }
    activeLiveSessions.delete(owner);
    try { await fs.unlink(stopFile); } catch { /* already removed */ }
    const conciseStderr = stderr.split(/\r?\n/).map(line => line.trim())
      .filter(line => /fatal|error|exception|traceback|unable|failed/i.test(line))
      .slice(-5).join('\n');
    sendLiveEvent('live:exit', {
      exitCode: code,
      detail: code === 0 ? '' : (reportedError || conciseStderr || `Acquisition process exited with code ${code}.`)
    });
    await writeDiagnostic(code === 0 ? 'INFO' : 'ERROR', 'python_process_closed', {
      exit_code: code, reported_error: reportedError || null,
      stderr_tail: stderr.split(/\r?\n/).filter(Boolean).slice(-20)
    });
  });
  event.sender.once('render-process-gone', (_event, info) => {
    void writeDiagnostic('ERROR', 'renderer_process_gone', info || {});
  });
  event.sender.once('destroyed', async () => {
    if (activeLiveSessions.get(owner)?.child === child) {
      try { await fs.writeFile(stopFile, 'stop\n', 'utf8'); } catch { child.kill(); }
    }
  });
  return { started: true };
});

ipcMain.handle('live:stop', async event => {
  const active = activeLiveSessions.get(event.sender.id);
  if (!active) return { stopped: false };
  void writeDiagnostic('INFO', 'live_stop_requested', { owner_web_contents_id: event.sender.id });
  await fs.writeFile(active.stopFile, 'stop\n', 'utf8');
  await flushWellbeingInteractions(active);
  return { stopped: true };
});

ipcMain.handle('wellbeing:record-interaction', async (event, payload) => {
  const liveSession = activeLiveSessions.get(event.sender.id);
  if (!liveSession?.sessionId || !liveSession.interactionsPath) {
    throw new Error('Wellbeing interactions can only be saved during an active live session.');
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('A wellbeing interaction record is required.');
  }
  const allowedTypes = new Set([
    'support_opened', 'support_dismissed', 'rating_skipped', 'self_rating',
    'support_prompted', 'check_in_response', 'support_intention',
    'activity_started', 'activity_completed', 'activity_stopped'
  ]);
  const allowedActivities = new Set(['breathing', 'grounding', 'movement_break']);
  const allowedResponses = new Set([
    'okay', 'a_little_tense', 'quite_stressed', 'prefer_not_to_say',
    'try_activity', 'not_now'
  ]);
  const interactionType = typeof payload?.type === 'string' ? payload.type : '';
  if (!allowedTypes.has(interactionType)) throw new Error('Invalid wellbeing interaction type.');

  const record = {
    timestamp_utc: new Date().toISOString(),
    session_id: liveSession.sessionId,
    type: interactionType
  };
  if (payload.activityId !== undefined) {
    if (!allowedActivities.has(payload.activityId)) throw new Error('Invalid wellbeing activity.');
    record.activity_id = payload.activityId;
  }
  if (interactionType.startsWith('activity_') && !record.activity_id) {
    throw new Error('An activity must be selected for this interaction.');
  }
  if (payload.phase !== undefined) {
    if (!['before', 'after'].includes(payload.phase)) throw new Error('Invalid self-rating phase.');
    record.phase = payload.phase;
  }
  if (interactionType === 'check_in_response' || interactionType === 'support_intention') {
    if (!allowedResponses.has(payload.response)) throw new Error('Invalid check-in response.');
    if (interactionType === 'check_in_response' && ![
      'okay', 'a_little_tense', 'quite_stressed', 'prefer_not_to_say'
    ].includes(payload.response)) throw new Error('Invalid check-in response.');
    if (interactionType === 'support_intention' &&
        !['try_activity', 'not_now'].includes(payload.response)) {
      throw new Error('Invalid support choice.');
    }
    record.response = payload.response;
  }
  if (interactionType === 'self_rating') {
    if (!Number.isInteger(payload.rating) || payload.rating < 1 || payload.rating > 5 ||
        !record.phase) throw new Error('Self-ratings must be an integer from 1 to 5 with a phase.');
    record.rating = payload.rating;
  }
  if (interactionType === 'rating_skipped' && !record.phase) {
    throw new Error('A skipped rating must identify its phase.');
  }
  if (payload.durationSeconds !== undefined) {
    if (!Number.isFinite(payload.durationSeconds) || payload.durationSeconds < 0 ||
        payload.durationSeconds > 86400) throw new Error('Invalid activity duration.');
    record.duration_seconds = payload.durationSeconds;
  }
  if (payload.elapsedSeconds !== undefined) {
    if (!Number.isFinite(payload.elapsedSeconds) || payload.elapsedSeconds < 0 ||
        payload.elapsedSeconds > 604800) throw new Error('Invalid session elapsed time.');
    record.session_elapsed_seconds = payload.elapsedSeconds;
  }
  await fs.mkdir(path.dirname(liveSession.interactionsPath), { recursive: true });
  liveSession.interactionWrites = liveSession.interactionWrites.then(() =>
    fs.appendFile(liveSession.interactionsPath, `${JSON.stringify(record)}\n`, 'utf8'));
  await liveSession.interactionWrites;
  await writeDiagnostic('INFO', 'wellbeing_interaction_saved', {
    type: record.type, activity_id: record.activity_id || null,
    session_id: record.session_id
  });
  return record;
});

function htmlEscape(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

ipcMain.handle('report:pdf', async (_event, report) => {
  if (!report || typeof report !== 'object' || !report.session || !Array.isArray(report.predictions)) {
    throw new Error('There is no completed monitoring report to export.');
  }
  const safeId = String(report.session.session_id || 'session').replace(/[^a-zA-Z0-9_-]/g, '_');
  const choice = await dialog.showSaveDialog({
    title: 'Save EEG session report',
    defaultPath: path.join(app.getPath('downloads'), `EEG_Report_${safeId}.pdf`),
    filters: [{ name: 'PDF document', extensions: ['pdf'] }]
  });
  if (choice.canceled || !choice.filePath) return { canceled: true };
  const session = report.session;
  const summary = report.summary || {};
  const rows = report.predictions.map(item => `<tr><td>${htmlEscape(item.window_index)}</td><td>${htmlEscape(Number(item.elapsed_seconds || 0).toFixed(1))}</td><td>${htmlEscape(item.predicted_condition)}</td><td>${item.stress_probability == null ? 'Not available' : htmlEscape(Number(item.stress_probability).toFixed(4))}</td></tr>`).join('');
  const interactionRows = (report.wellbeing_interactions || []).map(item =>
    `<tr><td>${htmlEscape(item.type || 'unknown')}</td><td>${htmlEscape(item.response || '—')}</td><td>${htmlEscape(item.activity_id || '—')}</td><td>${htmlEscape(item.phase || '—')}</td><td>${item.rating == null ? '—' : htmlEscape(`${item.rating} / 5`)}</td><td>${htmlEscape(Number(item.session_elapsed_seconds || 0).toFixed(1))}</td></tr>`
  ).join('') || '<tr><td colspan="6">No support activity events recorded.</td></tr>';
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    body{font:12px Arial,sans-serif;color:#172033;margin:28px}h1{margin:0 0 5px;color:#10203c}h2{margin:24px 0 9px;color:#234}p{color:#566276;line-height:1.5}.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.cell{padding:9px;border:1px solid #dbe2ec;border-radius:5px}.label{font-size:9px;text-transform:uppercase;color:#65748b;letter-spacing:1px}.value{font-weight:bold;margin-top:4px}.explain{padding:12px 14px;background:#f4f7fb;border-left:3px solid #5476a8;margin:10px 0;line-height:1.55}.formula{font-family:Arial,sans-serif;font-weight:bold;padding:7px;background:#fff;border:1px solid #dbe2ec;display:inline-block}a{color:#245c99}table{border-collapse:collapse;width:100%;font-size:10px}th,td{text-align:left;padding:6px;border-bottom:1px solid #e1e6ef}th{background:#eef2f7}footer{margin-top:24px;color:#768196;font-size:9px}
    </style></head><body><h1>EEG Session Report</h1><p>Baseline/stress experimental-condition model estimates. These are not clinical diagnoses and the model has no external validation.</p>
    <h2>Participant and session</h2><div class="grid">
    <div class="cell"><div class="label">Participant ID</div><div class="value">${htmlEscape(session.participant_id || 'Not recorded')}</div></div>
    <div class="cell"><div class="label">Participant name / label</div><div class="value">${htmlEscape(session.participant_name || 'Not recorded')}</div></div>
    <div class="cell"><div class="label">Session ID</div><div class="value">${htmlEscape(session.session_id)}</div></div>
    <div class="cell"><div class="label">Session started</div><div class="value">${htmlEscape(session.started_at_utc || 'Unknown')}</div></div>
    <div class="cell"><div class="label">Processed duration</div><div class="value">${htmlEscape(Number(summary.processed_duration_seconds ?? summary.duration_seconds ?? 0).toFixed(1))} seconds</div></div>
    <div class="cell"><div class="label">Samples / rate</div><div class="value">${htmlEscape(summary.sample_count || 0)} / ${htmlEscape(session.nominal_sampling_rate_hz || 500)} Hz</div></div>
    <div class="cell"><div class="label">Channels</div><div class="value">${htmlEscape((session.channel_labels_used || []).join(', '))}</div></div>
    <div class="cell"><div class="label">Training-set leave-one-participant-out cross-validation</div><div class="value">${htmlEscape(report.model_algorithm || 'Saved model')} / CV accuracy ${report.model?.validation_accuracy == null ? 'not reported' : htmlEscape((Number(report.model.validation_accuracy) * 100).toFixed(1) + '%')} / macro-F1 ${report.model?.validation_macro_f1 == null ? 'not reported' : htmlEscape(Number(report.model.validation_macro_f1).toFixed(3))} / training participants ${htmlEscape(report.model?.training_participant_count ?? 'not recorded')}</div></div>
    <div class="cell"><div class="label">External validation</div><div class="value">${report.model?.external_validation ? 'Available' : 'Not performed'}</div></div>
    <div class="cell"><div class="label">Accuracy for this session</div><div class="value">${Number(session.event_sample_count || 0) > 0 ? 'Event samples were recorded; this report does not yet calculate a session accuracy unless validated labels are aligned to each prediction window.' : 'Not measurable: no ground-truth condition markers were recorded for this session.'}</div></div>
    </div><h2>Summary</h2><div class="grid">
    <div class="cell"><div class="label">Most frequent window class</div><div class="value">${htmlEscape(summary.majority_window_condition || 'None')}</div></div>
    <div class="cell"><div class="label">Mean model stress score</div><div class="value">${summary.average_stress_score == null ? 'Not available' : htmlEscape((Number(summary.average_stress_score) * 100).toFixed(1) + '%')}</div></div>
    <div class="cell"><div class="label">Stress / baseline windows</div><div class="value">${htmlEscape(summary.stress_window_count || 0)} / ${htmlEscape(summary.baseline_window_count || 0)}</div></div>
    <div class="cell"><div class="label">Samples processed</div><div class="value">${htmlEscape(summary.sample_count || 0)}</div></div></div>
    <h2>How to interpret accuracy</h2><div class="explain"><p><b>Model cross-validation accuracy (${report.model?.validation_accuracy == null ? 'not reported' : htmlEscape((Number(report.model.validation_accuracy) * 100).toFixed(1) + '%')})</b> estimates performance across held-out participants in the model evaluation. It is not this participant’s session accuracy, and it does not mean the participant was in baseline for that percentage of the session.</p><p><b>Session accuracy</b> can be calculated only when independent ground-truth condition labels (for example, documented task-phase markers or time-stamped participant reports) are recorded and aligned to the same prediction windows. A prediction is counted only where a reliable label covers that window; ambiguous or unlabeled windows are excluded.</p><div class="formula">Session accuracy = correctly classified labeled windows ÷ all labeled windows × 100%</div><p>Task-phase labels describe the experimental protocol; self-reports describe perceived stress. These are different targets and neither alone establishes a clinical diagnosis. This report’s mean stress score and predicted window counts are model outputs, not verified ground truth.</p><p>For this session: ${htmlEscape(Number(session.event_sample_count || 0))} event samples were recorded. ${Number(session.event_sample_count || 0) === 0 ? 'Therefore no per-person accuracy can be computed from this recording.' : 'Recorded events still need review and alignment to condition labels before they can support an accuracy calculation.'}</p><p>Reference: <a href="https://pubmed.ncbi.nlm.nih.gov/40056845/">Systematic review of stress monitoring using low-cost EEG devices</a>; <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC4631393/">cStress study using time-stamped self-reports as stress ground truth</a>.</p></div>
    <h2>Optional wellbeing check-in and activity log</h2><p>Participant responses and self-ratings are optional and separate from model estimates.</p>
    <table><thead><tr><th>Event</th><th>Response</th><th>Activity</th><th>Rating phase</th><th>Self-rating</th><th>Elapsed (s)</th></tr></thead><tbody>${interactionRows}</tbody></table>
    <h2>Window-by-window results</h2><table><thead><tr><th>Window</th><th>Elapsed (s)</th><th>Predicted condition</th><th>Stress score*</th></tr></thead><tbody>${rows}</tbody></table>
    <footer>* The model output score is not a calibrated clinical probability. Data units are unverified. Generated ${htmlEscape(new Date().toISOString())}.</footer></body></html>`;
  const reportWindow = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  try {
    await reportWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    const pdf = await reportWindow.webContents.printToPDF({ pageSize: 'A4', printBackground: true });
    await fs.writeFile(choice.filePath, pdf);
    return { canceled: false, filePath: choice.filePath };
  } finally { reportWindow.destroy(); }
});

function createWindow() {
  const window = new BrowserWindow({
    title: 'EEGRT | Real-Time EEG',
    width: 1480,
    height: 980,
    minWidth: 1000,
    minHeight: 740,
    backgroundColor: '#0b1020',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  window.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(async () => {
  const userDataLogPath = path.join(app.getPath('userData'), 'logs', 'eeg_rt_runtime.log');
  diagnosticLogPaths = [...new Set([diagnosticLogPath, textServerLogPath, userDataLogPath])];
  await writeDiagnostic('INFO', 'electron_app_started', {
    app_version: app.getVersion(), platform: process.platform,
    electron_version: process.versions.electron, node_version: process.versions.node,
    diagnostic_log_paths: diagnosticLogPaths
  });
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
}).catch(async error => {
  await writeDiagnostic('ERROR', 'electron_startup_failed', {
    message: error?.message, stack: error?.stack, diagnostic_log_path: diagnosticLogPath
  });
  dialog.showErrorBox('EEGRT startup failed', `${error.message}\n\nDiagnostic log: ${diagnosticLogPath}`);
  app.quit();
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
let finalQuitStarted = false;
app.on('before-quit', event => {
  if (finalQuitStarted) return;
  event.preventDefault();
  finalQuitStarted = true;
  const stopRequests = [...activeLiveSessions.values()].map(({ child, stopFile }) =>
    fs.writeFile(stopFile, 'stop\n', 'utf8').catch(() => child.kill()));
  void Promise.allSettled(stopRequests)
    .then(() => writeDiagnostic('INFO', 'electron_app_stopping', {
      active_sessions: activeLiveSessions.size, diagnostic_log_paths: diagnosticLogPaths
    }))
    .then(() => diagnosticWrites)
    .finally(() => app.quit());
});
