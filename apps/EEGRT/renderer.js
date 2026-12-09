let EXPECTED_CHANNELS = [
  'Fp1','Fp2','F7','F3','Fz','F4','F8','T3','C3','Cz','C4','T4','T5','P3','Pz','P4','T6','O1','O2'
];
let MODEL_RATE_HZ = 500;
const palette = ['#64e2c3','#8bb8ff','#d4a6ff','#ffbc79','#ff8298','#6ed7ef','#b6e573','#f18bc9',
  '#8bdb99','#bba7ff','#e0cf77','#68b4ba','#f19f72','#a9c2e8','#d1869d','#78d2ae','#b9a0e8','#d1a36d','#78a6d1'];
const bandPalette = { delta: '#8bb8ff', theta: '#d4a6ff', alpha: '#64e2c3', beta: '#ffbc79', gamma: '#ff8298' };
const ui = {
  stream: document.getElementById('streamSelect'),
  streamInfo: document.getElementById('streamInfo'),
  participantId: document.getElementById('participantIdInput'),
  participantName: document.getElementById('participantNameInput'),
  refreshStreams: document.getElementById('refreshStreamsButton'),
  refreshSessions: document.getElementById('refreshSessionsButton'),
  start: document.getElementById('startButton'), stop: document.getElementById('stopButton'),
  report: document.getElementById('reportButton'), status: document.getElementById('statusMessage'),
  sessionList: document.getElementById('sessionList'),
  predictionList: document.getElementById('predictionList'),
  eegCanvas: document.getElementById('eegCanvas'),
  stressCanvas: document.getElementById('stressCanvas'),
  bandCanvas: document.getElementById('bandCanvas')
};

let streams = [];
let active = false;
let listings = false;
let samples = [];
let labels = [];
let predictions = [];
let builtWindowCount = 0;
let activeSession = null;
let activeModel = null;
let finalReport = null;
let wellbeingInteractions = [];
let wellbeingSaveFailureCount = 0;
let wellbeingLastSaveError = '';
let wellbeingPendingWrites = new Set();
let wellbeingTimer = null;
let wellbeingActivityStartedAt = 0;
let wellbeingActivityId = null;
let wellbeingActivitySource = null;
let wellbeingCycleCount = 0;
let wellbeingEligible = false;
let wellbeingAutoTriggered = false;
/* ===== AUTO-REMEDIATION STATE MACHINE START (pure logic, no DOM) =====
 * Automatic remediation policy (thresholds configurable below):
 *   START — when a window's stress_probability reaches >= startThreshold (0.70),
 *     guided breathing remediation starts automatically.
 *   CHECK — while remediation runs, every new prediction window is checked and
 *     the UI monitor shows the live change vs. start/peak.
 *   STOP  — when the estimate falls below stopThreshold (0.70) and stays there
 *     for stopConfirmationWindows consecutive windows, remediation stops
 *     automatically and the measured decrease is logged (support_auto_stopped).
 *   RE-ARM — after an automatic stop the machine re-arms; a manual stop blocks
 *     re-triggering until the estimate has fallen below the threshold once.
 */
const DEFAULT_AUTO_REMEDIATION_OPTIONS = {
  startThreshold: 0.70,             // 70% — auto-start remediation at or above this
  stopThreshold: 0.70,              // 70% — auto-stop once the estimate falls below this
  startConfirmationWindows: 1,      // 1 = start immediately on the threshold crossing
  stopConfirmationWindows: 2,       // 2 = confirm the decrease (ignore one-window dips)
  now: null                         // clock injection point for tests
};

function createAutoRemediationController(options = {}) {
  const config = { ...DEFAULT_AUTO_REMEDIATION_OPTIONS, ...options };
  const clock = typeof config.now === 'function' ? config.now : () => Date.now();

  let state = 'armed'; // armed | active | suspended | blocked
  let suspensionReason = null;
  let blockReason = null;
  let aboveStreak = 0;
  let belowStreak = 0;
  let startProbability = null;
  let peakProbability = null;
  let startedAtMs = null;
  let windowsInRemediation = 0;

  function stats(probability, extra = {}) {
    return {
      probability,
      state,
      threshold: config.startThreshold,
      stopThreshold: config.stopThreshold,
      startProbability,
      peakProbability,
      decreaseFromStart: startProbability == null || probability == null
        ? null : startProbability - probability,
      belowStreak,
      aboveStreak,
      requiredStopStreak: config.stopConfirmationWindows,
      requiredStartStreak: config.startConfirmationWindows,
      windowsInRemediation,
      durationSeconds: startedAtMs == null ? 0 : Math.max(0, (clock() - startedAtMs) / 1000),
      ...extra
    };
  }

  function onPrediction(stressProbability) {
    // Reject missing/empty scores explicitly: Number(null) === 0 would otherwise
    // masquerade as a below-threshold window and falsely confirm a decrease.
    const probability = stressProbability == null || stressProbability === '' ? NaN : Number(stressProbability);
    if (!Number.isFinite(probability)) {
      return { action: 'none', reason: 'invalid_probability' };
    }
    if (state === 'suspended') {
      return { action: 'none', reason: 'suspended', detail: suspensionReason };
    }
    if (state === 'blocked') {
      if (probability < config.stopThreshold) {
        state = 'armed';
        blockReason = null;
        aboveStreak = 0;
        belowStreak = 0;
        return { action: 'none', reason: 'rearmed_after_manual_stop', ...stats(probability) };
      }
      return { action: 'none', reason: 'blocked_after_manual_stop', detail: blockReason, ...stats(probability) };
    }
    if (state === 'armed') {
      if (probability >= config.startThreshold) {
        aboveStreak += 1;
        if (aboveStreak >= config.startConfirmationWindows) {
          state = 'active';
          startProbability = probability;
          peakProbability = probability;
          startedAtMs = clock();
          windowsInRemediation = 1;
          aboveStreak = 0;
          belowStreak = 0;
          return { action: 'start', ...stats(probability) };
        }
        return { action: 'none', reason: 'awaiting_start_confirmation', ...stats(probability) };
      }
      aboveStreak = 0;
      return { action: 'none', reason: 'within_threshold', ...stats(probability) };
    }
    // state === 'active' — monitor the estimate during remediation.
    windowsInRemediation += 1;
    if (peakProbability == null || probability > peakProbability) {
      peakProbability = probability;
    }
    if (probability < config.stopThreshold) {
      belowStreak += 1;
      if (belowStreak >= config.stopConfirmationWindows) {
        const finalStats = stats(probability);
        state = 'armed';
        aboveStreak = 0;
        belowStreak = 0;
        startProbability = null;
        peakProbability = null;
        startedAtMs = null;
        windowsInRemediation = 0;
        return {
          action: 'stop',
          reason: 'stress_probability_below_threshold',
          confirmedWindows: config.stopConfirmationWindows,
          ...finalStats
        };
      }
      return { action: 'update', reason: 'below_threshold_confirming', ...stats(probability) };
    }
    belowStreak = 0;
    return { action: 'update', reason: 'still_above_threshold', ...stats(probability) };
  }

  function suspend(reason = 'user_engaged') {
    if (state === 'armed') {
      state = 'suspended';
      suspensionReason = reason;
    }
    return state;
  }

  function resume() {
    if (state === 'suspended') {
      state = 'armed';
      suspensionReason = null;
    }
    return state;
  }

  function forceStop(reason = 'user_stopped') {
    state = 'blocked';
    blockReason = reason;
    aboveStreak = 0;
    belowStreak = 0;
    startProbability = null;
    peakProbability = null;
    startedAtMs = null;
    windowsInRemediation = 0;
    return state;
  }

  function reset() {
    state = 'armed';
    suspensionReason = null;
    blockReason = null;
    aboveStreak = 0;
    belowStreak = 0;
    startProbability = null;
    peakProbability = null;
    startedAtMs = null;
    windowsInRemediation = 0;
    return state;
  }

  function getState() {
    return {
      state,
      suspensionReason,
      blockReason,
      startProbability,
      peakProbability,
      belowStreak,
      aboveStreak,
      windowsInRemediation,
      durationSeconds: startedAtMs == null ? 0 : Math.max(0, (clock() - startedAtMs) / 1000),
      thresholds: {
        start: config.startThreshold,
        stop: config.stopThreshold,
        startConfirmationWindows: config.startConfirmationWindows,
        stopConfirmationWindows: config.stopConfirmationWindows
      }
    };
  }

  return { onPrediction, suspend, resume, forceStop, reset, getState };
}
/* ===== AUTO-REMEDIATION STATE MACHINE END ===== */

const autoRemediation = createAutoRemediationController();
const defaultStressTrendNote = 'Updates live as EEG samples arrive; the score changes after each complete 4 s window, then every 2 s.';

function setStatus(message, kind = '') {
  ui.status.textContent = message;
  ui.status.className = `status-message ${kind}`;
}
function logUiDiagnostic(level, event, details = {}) {
  window.eegApp.writeDiagnostic({ level, event, details }).catch(() => {});
}
function setDot(id, state) { document.getElementById(id).className = state; }
function shortUid(value) { return value ? `${value.slice(0, 8)}…${value.slice(-6)}` : 'UID unavailable'; }
function clockText(seconds) {
  const n = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60;
  return h ? `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}` : `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}
function selectedStream() { return streams.find(item => item.stream_id === ui.stream.value) || null; }
function canonicalChannelLabel(label) {
  const normalized = String(label || '').trim().toLowerCase();
  const tokens = normalized.match(/[a-z0-9]+/g) || [];
  const matches = [...new Set(tokens.filter(token =>
    EXPECTED_CHANNELS.some(channel => channel.toLowerCase() === token)))];
  return matches.length === 1 ? matches[0] : normalized;
}
function updateStartState() {
  ui.start.disabled = active || !selectedStream() || !ui.participantId.value.trim() || !ui.participantName.value.trim();
}

function renderStreamInfo() {
  const stream = selectedStream();
  ui.streamInfo.className = 'stream-info';
  if (!stream) {
    ui.streamInfo.textContent = 'Start EEGStudio’s LSL Outlet, then discover and select its EEG stream.';
    updateStartState(); return;
  }
  const labelSet = new Set((stream.channel_labels || []).map(canonicalChannelLabel).filter(Boolean));
  const missing = EXPECTED_CHANNELS.filter(channel => !labelSet.has(channel.toLowerCase()));
  const labelsKnown = missing.length === 0;
  const rateCompatible = Number(stream.nominal_srate) > 0 && Math.abs(Number(stream.nominal_srate) - MODEL_RATE_HZ) / MODEL_RATE_HZ <= 0.02;
  const values = [
    `${stream.name || 'Unnamed stream'} · ${stream.stream_type || 'type unknown'}`,
    `Source ${stream.source_id || 'unknown'} · UID ${shortUid(stream.stream_id)}`,
    `${stream.channel_count} channels · nominal ${Number(stream.nominal_srate || 0).toFixed(1)} Hz · ${stream.channel_format || 'format unknown'}`
  ];
  const labelsSummary = (stream.channel_labels || []).some(Boolean)
    ? `Labels: ${(stream.channel_labels || []).map(label => String(label || 'unnamed')).join(', ')}`
    : 'Channel labels are not exposed by the resolver';
  if (labelsKnown && rateCompatible) {
    values.push(`${labelsSummary}. All 19 model channels are present; connected inlet metadata is checked again before inference.`);
    ui.streamInfo.classList.add('ready');
  } else {
    const warnings = [];
    if (!rateCompatible) warnings.push(`nominal rate is not compatible with the model’s verified ${MODEL_RATE_HZ} Hz`);
    if (missing.length) warnings.push((stream.channel_labels || []).some(Boolean)
      ? `missing model labels: ${missing.join(', ')}`
      : 'channel labels are not exposed by the resolver; connected inlet metadata will be checked');
    values.push(`${labelsSummary}. ${warnings.join(' · ')}. Predictions stop if rate or channel mapping is invalid.`);
    ui.streamInfo.classList.add('warning');
  }
  ui.streamInfo.textContent = values.join('  |  ');
  updateStartState();
}

async function discoverStreams() {
  ui.refreshStreams.disabled = true;
  setDot('lslDot', '');
  document.getElementById('lslStatus').textContent = 'Searching LSL…';
  try {
    const response = await window.eegApp.discoverStreams();
    streams = response.streams || [];
    if (response.model_input?.channels?.length) EXPECTED_CHANNELS = response.model_input.channels;
    if (Number(response.model_input?.sampling_frequency_hz) > 0) MODEL_RATE_HZ = Number(response.model_input.sampling_frequency_hz);
    const previous = ui.stream.value;
    ui.stream.replaceChildren(new Option('Select the EEGStudio outlet', ''));
    streams.forEach((stream, index) => {
      const text = `${index + 1}. ${stream.name || 'Unnamed'} · ${stream.stream_type || 'unknown'} · ${stream.channel_count} ch · ${Number(stream.nominal_srate || 0).toFixed(0)} Hz · ${shortUid(stream.stream_id)}`;
      ui.stream.add(new Option(text, stream.stream_id || ''));
    });
    if (streams.some(item => item.stream_id === previous)) ui.stream.value = previous;
    document.getElementById('lslStatus').textContent = streams.length ? `${streams.length} stream${streams.length === 1 ? '' : 's'} found` : 'No LSL streams found';
    setDot('lslDot', streams.length ? 'online' : 'offline');
    renderStreamInfo();
    if (!streams.length) setStatus('No LSL outlet found. Start EEGStudio’s LSL Outlet and refresh streams.', 'error');
  } catch (error) {
    document.getElementById('lslStatus').textContent = 'LSL discovery failed';
    setDot('lslDot', 'offline');
    setStatus(error.message, 'error');
  } finally { ui.refreshStreams.disabled = false; }
}

function resetDisplay() {
  samples = []; labels = []; predictions = []; builtWindowCount = 0; finalReport = null;
  document.getElementById('sampleMetric').textContent = '0';
  document.getElementById('sampleSub').textContent = 'Waiting for session';
  document.getElementById('rateMetric').innerHTML = '-- <em>Hz</em>';
  document.getElementById('elapsedMetric').textContent = '00:00';
  document.getElementById('windowMetric').textContent = '0';
  document.getElementById('latestPrediction').textContent = 'Waiting for EEG window';
  document.getElementById('latestPrediction').className = '';
  document.getElementById('latestPredictionTime').textContent = 'A complete 4-second window is required.';
  document.getElementById('latestScore').textContent = '--%';
  document.getElementById('scoreBar').style.width = '0%';
  document.getElementById('historyCount').textContent = '0';
  document.getElementById('predictionList').innerHTML = '<div class="empty-state">Predictions will appear after the first complete window.</div>';
  document.getElementById('waveformStatus').textContent = 'NO SIGNAL';
  document.getElementById('waveDot').className = '';
  document.getElementById('waveStart').textContent = '--';
  document.getElementById('waveEnd').textContent = '--';
  document.getElementById('trendEnd').textContent = '00:00';
  const trendNote = document.getElementById('stressTrendNote');
  trendNote.textContent = defaultStressTrendNote;
  trendNote.classList.remove('warning');
  drawEeg(); drawStress(); drawBands();
  document.getElementById('bandTrendEnd').textContent = '00:00';
}

function setWellbeingStage(stage) {
  document.querySelectorAll('[data-wellbeing-stage]').forEach(element => {
    element.hidden = element.dataset.wellbeingStage !== stage;
  });
}

function resetWellbeing() {
  if (wellbeingTimer) clearInterval(wellbeingTimer);
  wellbeingTimer = null;
  wellbeingInteractions = [];
  wellbeingSaveFailureCount = 0;
  wellbeingLastSaveError = '';
  wellbeingPendingWrites.clear();
  wellbeingActivityStartedAt = 0;
  wellbeingActivityId = null;
  wellbeingActivitySource = null;
  wellbeingCycleCount = 0;
  wellbeingEligible = false;
  wellbeingAutoTriggered = false;
  autoRemediation.reset();
  renderWellbeingMonitor();
  document.getElementById('wellbeingPanel').hidden = true;
  setWellbeingStage('check-in');
}

async function saveWellbeingInteraction(type, details = {}) {
  const entry = {
    type,
    elapsedSeconds: Math.max(0, Number(activeSession?.latest_elapsed_seconds) || 0),
    ...details
  };
  try {
    const saved = await window.eegApp.recordWellbeingInteraction(entry);
    wellbeingInteractions.push(saved);
    return true;
  } catch (error) {
    wellbeingSaveFailureCount += 1;
    wellbeingLastSaveError = error.message;
    logUiDiagnostic('ERROR', 'wellbeing_interaction_save_failed', {
      type, activity_id: details.activityId || null, message: error.message
    });
    setStatus(`Could not save this support interaction: ${error.message}`, 'error');
    return false;
  }
}

function recordWellbeingInteraction(type, details = {}) {
  const pending = saveWellbeingInteraction(type, details);
  wellbeingPendingWrites.add(pending);
  pending.then(() => wellbeingPendingWrites.delete(pending));
  return pending;
}

function currentWellbeingStage() {
  const el = document.querySelector('#wellbeingPanel [data-wellbeing-stage]:not([hidden])');
  return el ? el.dataset.wellbeingStage : null;
}

function isUserEngagedWithWellbeing() {
  // While automation owns the panel (auto-started remediation), predictions must
  // keep reaching the controller so it can confirm the decrease and auto-stop.
  if (wellbeingAutoTriggered) return false;
  const panel = document.getElementById('wellbeingPanel');
  if (panel.hidden) return false;
  const stage = currentWellbeingStage();
  // "finished" / "dismissed" screens are safe to take over; anything else means
  // the user is mid-flow and automation waits for them.
  return !(stage === 'finished' || stage === 'dismissed' || stage == null);
}

function latestStressProbability() {
  for (let index = predictions.length - 1; index >= 0; index -= 1) {
    const value = Number(predictions[index]?.stress_probability);
    if (Number.isFinite(value)) return value;
  }
  return null;
}

function percentText(probability) {
  return Number.isFinite(Number(probability)) ? `${(Number(probability) * 100).toFixed(1)}%` : '--%';
}

function renderWellbeingMonitor(result = null) {
  const monitor = document.getElementById('wellbeingAutoMonitor');
  if (!monitor) return;
  const state = autoRemediation.getState();
  const thresholds = state.thresholds || {};
  const startPct = Math.round((Number(thresholds.start) || 0.7) * 100);
  const stopPct = Math.round((Number(thresholds.stop) || 0.7) * 100);
  if (result && result.action === 'update') {
    const confirming = result.reason === 'below_threshold_confirming';
    monitor.dataset.state = confirming ? 'confirming' : 'active';
    const delta = Number.isFinite(Number(result.decreaseFromStart))
      ? `${(Number(result.decreaseFromStart) >= 0 ? '−' : '+')}${Math.abs(Number(result.decreaseFromStart) * 100).toFixed(1)} pts vs start`
      : 'measuring change';
    monitor.textContent = confirming
      ? `AUTO-MONITOR · NOW ${percentText(result.probability)} · BELOW ${stopPct}% THRESHOLD · CONFIRMING DECREASE ${result.belowStreak}/${result.requiredStopStreak}`
      : `AUTO-MONITOR · THRESHOLD ${startPct}% · NOW ${percentText(result.probability)} · START ${percentText(result.startProbability)} · PEAK ${percentText(result.peakProbability)} · ${delta} · CYCLE ${wellbeingCycleCount + 1} · WINDOW ${result.windowsInRemediation}`;
    return;
  }
  if (wellbeingAutoTriggered || state.state === 'active') {
    monitor.dataset.state = 'active';
    monitor.textContent = `AUTO-MONITOR · THRESHOLD ${startPct}% · CHECKING ESTIMATE EVERY 2 s`;
    return;
  }
  if (state.state === 'blocked') {
    monitor.dataset.state = 'idle';
    monitor.textContent = `AUTO-MONITOR · PAUSED UNTIL ESTIMATE FALLS BELOW ${stopPct}% (MANUAL STOP)`;
    return;
  }
  if (wellbeingActivityId && wellbeingActivitySource === 'user') {
    monitor.dataset.state = 'idle';
    monitor.textContent = `AUTO-MONITOR · MANUAL ACTIVITY · AUTOMATIC THRESHOLD REMAINS ${startPct}%`;
    return;
  }
  monitor.dataset.state = 'idle';
  monitor.textContent = `AUTO-MONITOR · ARMED · REMEDIATION STARTS AT ${startPct}% · STOPS BELOW ${stopPct}%`;
}

function maybeSuspendAutomationForUserFlow() {
  if (isUserEngagedWithWellbeing() || (wellbeingActivityId && wellbeingActivitySource === 'user')) {
    autoRemediation.suspend('user_flow_open');
    return true;
  }
  return false;
}

function beginAutomaticRemediation(prediction, result) {
  wellbeingAutoTriggered = true;
  wellbeingCycleCount = 0;
  const panel = document.getElementById('wellbeingPanel');
  panel.hidden = false;
  setWellbeingStage('activity');
  document.getElementById('wellbeingNote').textContent =
    `The model estimate reached ${percentText(result.probability)} (automatic threshold ${percentText(result.threshold)}). ` +
    'It can be wrong and does not diagnose stress. A guided reset started automatically and keeps checking the estimate; ' +
    `it stops on its own once the estimate stays below ${percentText(result.stopThreshold)}. Follow the breathing cue only if comfortable; you can stop at any time.`;
  document.getElementById('wellbeingStopButton').focus();
  renderWellbeingMonitor({ ...result, action: 'update', reason: 'still_above_threshold' });
  void recordWellbeingInteraction('support_auto_started', {
    trigger: 'stress_probability_threshold',
    stressProbability: Number(result.probability),
    threshold: Number(result.threshold),
    windowIndex: prediction?.window_index ?? null
  });
  startWellbeingActivity('breathing', { source: 'auto' });
  setStatus(`Automatic remediation started: model estimate ${percentText(result.probability)} reached the ${percentText(result.threshold)} threshold. Monitoring for a decrease below ${percentText(result.stopThreshold)}.`, 'working');
}

function updateAutomaticRemediationNote(prediction, result) {
  renderWellbeingMonitor(result);
  const note = document.getElementById('wellbeingNote');
  if (result.reason === 'below_threshold_confirming') {
    note.textContent =
      `The model estimate dropped to ${percentText(result.probability)}, below the ${percentText(result.stopThreshold)} threshold ` +
      `(${result.belowStreak} of ${result.requiredStopStreak} confirming windows). The guided reset stops automatically once the decrease is confirmed. ` +
      'The estimate can be wrong and does not diagnose stress.';
  } else {
    const change = Number.isFinite(Number(result.decreaseFromStart))
      ? `${(Number(result.decreaseFromStart) >= 0 ? 'down' : 'up')} ${Math.abs(Number(result.decreaseFromStart) * 100).toFixed(1)} points from ${percentText(result.startProbability)}`
      : 'collecting the change';
    note.textContent =
      `Automatic remediation is running and checking that the estimate decreases. Now ${percentText(result.probability)} (${change}; peak ${percentText(result.peakProbability)}). ` +
      `It stops on its own below ${percentText(result.stopThreshold)}. The estimate can be wrong and does not diagnose stress.`;
  }
}

async function completeAutomaticRemediation(prediction, result) {
  void recordWellbeingInteraction('support_auto_stopped', {
    reason: 'stress_probability_below_threshold',
    stressProbability: Number(result.probability),
    startStressProbability: Number(result.startProbability),
    peakStressProbability: Number(result.peakProbability),
    decreaseFromStart: Number(result.decreaseFromStart),
    threshold: Number(result.threshold),
    confirmedWindows: Number(result.confirmedWindows || result.requiredStopStreak),
    durationSeconds: Number(result.durationSeconds),
    cycles: wellbeingCycleCount + 1,
    windowIndex: prediction?.window_index ?? null
  });
  renderWellbeingMonitor({ ...result, action: 'update', reason: 'below_threshold_confirming' });
  const monitor = document.getElementById('wellbeingAutoMonitor');
  if (monitor) {
    monitor.dataset.state = 'stopped';
    monitor.textContent = `AUTO-MONITOR · REMEDIATION STOPPED · ${percentText(result.startProbability)} → ${percentText(result.probability)} · BELOW ${percentText(result.stopThreshold)} THRESHOLD`;
  }
  const finishedPrompt = document.getElementById('wellbeingFinishedPrompt');
  if (finishedPrompt) {
    finishedPrompt.textContent =
      `Automatic remediation complete: the model estimate decreased from ${percentText(result.startProbability)} to ${percentText(result.probability)}, ` +
      `below the ${percentText(result.stopThreshold)} threshold (peak was ${percentText(result.peakProbability)}). The guided reset has stopped. ` +
      'Return to your live session when you’re ready.';
  }
  await finishWellbeingActivity(true, true, { source: 'auto' });
  wellbeingAutoTriggered = false;
  renderWellbeingMonitor();
  setStatus(`Automatic remediation complete: the model estimate decreased from ${percentText(result.startProbability)} to ${percentText(result.probability)}, below the ${percentText(result.stopThreshold)} threshold.`, 'success');
}

function evaluateAutomaticRemediation(prediction) {
  if (!active || !wellbeingEligible) return;
  if (maybeSuspendAutomationForUserFlow()) return;
  const result = autoRemediation.onPrediction(prediction?.stress_probability);
  if (result.action === 'start') {
    beginAutomaticRemediation(prediction, result);
  } else if (result.action === 'stop') {
    void completeAutomaticRemediation(prediction, result);
  } else if (result.action === 'update') {
    updateAutomaticRemediationNote(prediction, result);
  } else if (result.reason === 'rearmed_after_manual_stop') {
    renderWellbeingMonitor();
  }
}

async function answerWellbeingCheckIn(response) {
  if (document.getElementById('wellbeingCheckIn').hidden) return;
  autoRemediation.suspend('user_check_in');
  setWellbeingStage('offer');
  await recordWellbeingInteraction('check_in_response', { response });
}

async function chooseSupportIntention(intention) {
  if (document.getElementById('wellbeingOffer').hidden) return;
  autoRemediation.suspend('user_support_flow');
  setWellbeingStage(intention === 'try_activity' ? 'before-rating' : 'dismissed');
  await recordWellbeingInteraction('support_intention', { response: intention });
}

async function openSupportTools() {
  if (!active) return;
  autoRemediation.suspend('user_support_flow');
  await recordWellbeingInteraction('support_opened');
  setWellbeingStage('before-rating');
}

function closeWellbeingPanel() {
  document.getElementById('wellbeingPanel').hidden = true;
  document.getElementById('latestPrediction').focus?.();
  autoRemediation.resume();
  renderWellbeingMonitor();
}

async function dismissWellbeing() {
  if (document.getElementById('wellbeingBeforeRating').hidden &&
      document.getElementById('wellbeingChoices').hidden) return;
  if (wellbeingTimer) clearInterval(wellbeingTimer);
  wellbeingTimer = null;
  await recordWellbeingInteraction('support_dismissed', wellbeingActivityId
    ? { activityId: wellbeingActivityId } : {});
  wellbeingActivityId = null;
  wellbeingActivitySource = null;
  setWellbeingStage('dismissed');
  autoRemediation.resume();
  renderWellbeingMonitor();
}

async function skipWellbeingRating(phase) {
  const stageId = phase === 'before' ? 'wellbeingBeforeRating' : 'wellbeingAfterRating';
  if (document.getElementById(stageId).hidden) return;
  setWellbeingStage(phase === 'before' ? 'choices' : 'finished');
  await recordWellbeingInteraction('rating_skipped', { phase });
}

async function recordWellbeingRating(rating) {
  const phase = document.querySelector('[data-wellbeing-stage="before-rating"]:not([hidden])')
    ? 'before' : 'after';
  const stageId = phase === 'before' ? 'wellbeingBeforeRating' : 'wellbeingAfterRating';
  if (document.getElementById(stageId).hidden) return;
  setWellbeingStage(phase === 'before' ? 'choices' : 'finished');
  await recordWellbeingInteraction('self_rating', { phase, rating });
}

const wellbeingActivities = {
  breathing: {
    title: 'Comfortable breathing',
    instructions: 'For about one minute, breathe gently: inhale for 4 seconds and exhale for 6. Do not hold your breath. Return to your normal breathing or stop if this feels uncomfortable.',
    durationSeconds: 60
  },
  grounding: {
    title: 'Grounding',
    instructions: 'At your own pace, notice things around you: 5 you can see, 4 you can feel, 3 you can hear, 2 you can smell, and 1 you can taste. Skip any step that does not feel right.',
    durationSeconds: null
  },
  movement_break: {
    title: 'Short break or stretch',
    instructions: 'Take a comfortable break for up to 2 minutes. You can stay seated, gently stretch if you want, or simply rest. Avoid any movement that feels uncomfortable.',
    durationSeconds: 120
  }
};

function updateWellbeingActivityCue(remainingSeconds) {
  const cue = document.getElementById('wellbeingActivityCue');
  if (wellbeingActivityId === 'breathing' && remainingSeconds != null) {
    const elapsed = wellbeingActivities.breathing.durationSeconds - remainingSeconds;
    const phaseSecond = elapsed % 10;
    const inhale = phaseSecond < 4;
    const phase = document.getElementById('breathingVisual');
    phase.dataset.phase = inhale ? 'inhale' : 'exhale';
    phase.setAttribute('aria-label', inhale ? 'Breathing in' : 'Breathing out');
    phase.style.setProperty('--breath-duration', inhale ? '4s' : '6s');
    const count = inhale ? phaseSecond + 1 : phaseSecond - 3;
    cue.textContent = `${inhale ? 'Breathe in gently' : 'Breathe out slowly'} · ${count} · ${remainingSeconds}s remaining`;
  } else if (remainingSeconds != null) {
    cue.textContent = `${remainingSeconds} seconds remaining`;
  } else {
    cue.textContent = 'Take the time you need, then choose “I’m done”.';
  }
}

function startWellbeingActivity(activityId, options = {}) {
  const activity = wellbeingActivities[activityId];
  const source = options.source || 'user';
  if (!activity || (document.getElementById('wellbeingChoices').hidden && source !== 'auto') || wellbeingActivityId) return;
  wellbeingActivityId = activityId;
  wellbeingActivitySource = source;
  wellbeingActivityStartedAt = Date.now();
  wellbeingCycleCount = 0;
  document.getElementById('wellbeingActivityTitle').textContent = activity.title;
  document.getElementById('wellbeingActivityInstructions').textContent = activity.instructions;
  document.getElementById('wellbeingCompleteButton').textContent = 'I’m done';
  const finishedPrompt = document.getElementById('wellbeingFinishedPrompt');
  if (finishedPrompt) finishedPrompt.textContent = 'Guided breathing is complete. Return to your live session when you’re ready.';
  setWellbeingStage('activity');
  if (source === 'user') autoRemediation.suspend('user_activity_running');
  renderWellbeingMonitor();
  void recordWellbeingInteraction('activity_started', { activityId, source });
  if (activity.durationSeconds != null) startWellbeingCountdown(activity.durationSeconds);
  else { updateWellbeingActivityCue(null); renderWellbeingMonitor(); }
}

function startWellbeingCountdown(durationSeconds) {
  if (wellbeingTimer) clearInterval(wellbeingTimer);
  let remaining = durationSeconds;
  updateWellbeingActivityCue(remaining);
  wellbeingTimer = setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      void handleWellbeingTimerComplete();
    } else {
      updateWellbeingActivityCue(remaining);
    }
  }, 1000);
}

async function handleWellbeingTimerComplete() {
  const autoState = autoRemediation.getState();
  const autoStillChecking = wellbeingActivitySource === 'auto' && wellbeingActivityId === 'breathing' &&
    active && wellbeingEligible && autoState.state === 'active';
  if (autoStillChecking) {
    // One breathing cycle finished but the estimate has not fallen below the
    // threshold yet: continue with another cycle and keep checking each new
    // 2-second prediction window until the decrease is confirmed.
    if (wellbeingTimer) clearInterval(wellbeingTimer);
    wellbeingTimer = null;
    wellbeingCycleCount += 1;
    void recordWellbeingInteraction('activity_cycle_completed', {
      activityId: wellbeingActivityId, cycle: wellbeingCycleCount,
      stressProbability: latestStressProbability()
    });
    const stopPct = percentText(autoState.thresholds?.stop ?? 0.7);
    document.getElementById('wellbeingNote').textContent =
      `The model estimate is still at or above the automatic threshold after breathing cycle ${wellbeingCycleCount}. ` +
      `Continuing the guided reset and checking every new window; it stops automatically once the estimate stays below ${stopPct}. ` +
      'The estimate can be wrong and does not diagnose stress.';
    renderWellbeingMonitor();
    startWellbeingCountdown(wellbeingActivities.breathing.durationSeconds);
    return;
  }
  await finishWellbeingActivity(true, true, { source: wellbeingActivitySource || 'user' });
}

async function finishWellbeingActivity(completed, continueSession = true, options = {}) {
  if (!wellbeingActivityId) return;
  if (wellbeingTimer) clearInterval(wellbeingTimer);
  wellbeingTimer = null;
  const activityId = wellbeingActivityId;
  const source = options.source || 'user';
  const durationSeconds = Math.max(0, (Date.now() - wellbeingActivityStartedAt) / 1000);
  wellbeingActivityId = null;
  wellbeingActivitySource = null;
  await recordWellbeingInteraction(completed ? 'activity_completed' : 'activity_stopped', {
    activityId, durationSeconds, source, ...(options.details || {})
  });
  if (source === 'user') {
    // Manual end: block auto-restart until the estimate falls below the threshold,
    // so a still-high score cannot immediately re-trigger against the user's wish.
    autoRemediation.forceStop(completed ? 'user_completed' : 'user_stopped');
  }
  if (continueSession && active) {
    setWellbeingStage(source === 'auto' ? 'finished' : 'after-rating');
    if (source === 'auto') document.querySelector('#wellbeingFinished [data-wellbeing-close]').focus();
  } else {
    document.getElementById('wellbeingPanel').hidden = true;
    document.getElementById('latestPrediction').focus?.();
    autoRemediation.resume();
  }
  wellbeingAutoTriggered = false;
  if (source !== 'auto') renderWellbeingMonitor();
}

async function startLive() {
  const stream = selectedStream();
  if (!stream || active) return;
  if (!ui.participantId.value.trim() || !ui.participantName.value.trim()) {
    setStatus('Enter both the participant ID and full name before starting.', 'error'); return;
  }
  resetDisplay();
  resetWellbeing();
  active = true;
  activeSession = null;
  setDot('sideDot', 'side-live');
  document.getElementById('sideStatus').textContent = 'STARTING';
  ui.stop.disabled = false; ui.start.disabled = true;
  ui.stream.disabled = true; ui.participantId.disabled = true; ui.participantName.disabled = true;
  setStatus('Connecting to the selected LSL stream and validating channel metadata…', 'working');
  try {
    await window.eegApp.startLive({ streamUid: stream.stream_id,
      participantId: ui.participantId.value.trim(), participantName: ui.participantName.value.trim() });
  } catch (error) {
    active = false; resetWellbeing(); restoreControls(); setStatus(error.message, 'error');
  }
}

async function stopLive() {
  if (!active) return;
  ui.stop.disabled = true;
  if (wellbeingActivityId) await finishWellbeingActivity(false, false, { source: 'session' });
  await Promise.all([...wellbeingPendingWrites]);
  document.getElementById('wellbeingPanel').hidden = true;
  setStatus('Stopping acquisition safely and saving the session summary and predictions…', 'working');
  try { await window.eegApp.stopLive(); }
  catch (error) {
    ui.stop.disabled = false;
    document.getElementById('wellbeingPanel').hidden = false;
    setWellbeingStage('invite');
    setStatus(error.message, 'error');
  }
}

function restoreControls() {
  active = false;
  ui.stream.disabled = false; ui.participantId.disabled = false; ui.participantName.disabled = false;
  ui.stop.disabled = true;
  document.getElementById('sideStatus').textContent = 'READY';
  setDot('sideDot', 'side-ready');
  document.getElementById('waveformStatus').textContent = samples.length ? 'SESSION COMPLETE' : 'NO SIGNAL';
  ui.report.disabled = !finalReport;
  updateStartState();
}

function handleLiveEvent(event) {
  try {
  if (!event) return;
  if (event.type === 'error') {
    const logPaths = event.diagnostic_log_paths?.length
      ? ` Check logs: ${event.diagnostic_log_paths.join(' | ')}`
      : event.diagnostic_log_path ? ` Check log: ${event.diagnostic_log_path}` : '';
    setStatus(`${event.error || 'Live acquisition failed.'}${logPaths}`, 'error');
    return;
  }
  if (event.type === 'log') { setStatus(event.message, 'working'); return; }
  if (event.type === 'session_started') {
    activeSession = event.session;
    wellbeingEligible = Boolean(event.inference_enabled);
    labels = (event.session.channel_labels || []).map((label, index) => String(label || `Ch ${String(index + 1).padStart(2,'0')}`));
    for (const [channel, index] of Object.entries(event.session.channel_mapping || {})) {
      if (Number.isInteger(index) && index >= 0 && index < labels.length) labels[index] = channel;
    }
    document.getElementById('waveformStatus').textContent = `${event.session.channel_count} CHANNELS · LIVE`;
    document.getElementById('waveDot').className = 'online';
    document.getElementById('sideStatus').textContent = 'LIVE';
    if (!event.inference_enabled) {
      const inferenceReason = event.inference_block_reason || 'model input validation failed.';
      const modelDependencyMissing = /xgboost .*required|not installed/i.test(inferenceReason);
      const setupHint = modelDependencyMissing
        ? ' Close EEGRT, run `powershell -ExecutionPolicy Bypass -File .\\setup_env.ps1` from apps\\EEGRT, then restart.'
        : '';
      setStatus(`Live signal is being recorded locally. Model predictions are disabled: ${inferenceReason}${setupHint}`, 'error');
    } else if (event.session.channel_mapping_warning) {
      setStatus(`Live session started for ${event.session.participant_name}. The 19 model inputs are selected using a provisional EEGStudio layout-to-LSL index map; verify the mapping before interpreting predictions.`, 'working');
    } else {
      setStatus(`Live session started for ${event.session.participant_name}. EEGRT auto-selected the required electrodes from LSL labels; first prediction follows a complete 4-second window.`, 'success');
    }
    return;
  }
  if (event.type === 'status' || event.type === 'notice') {
    if (!activeSession || event.type === 'notice') setStatus(event.message, event.type === 'notice' ? '' : 'working');
    return;
  }
  if (event.type === 'inference_blocked') {
    wellbeingEligible = false;
    setStatus(`Signal acquisition continues, but model inference has stopped: ${event.reason}`, 'error');
    return;
  }
  if (event.type === 'signal_quality_warning') {
    setStatus(event.message, 'error');
    return;
  }
  if (event.type === 'window_ready') {
    builtWindowCount = Math.max(builtWindowCount, Number(event.window_index) || 0);
    document.getElementById('windowMetric').textContent = String(builtWindowCount);
    const inputRate = Number.isFinite(Number(event.input_window_rate_hz))
      ? `${Number(event.input_window_rate_hz).toFixed(1)} Hz input resampled to ${Number(event.resampled_to_rate_hz).toFixed(0)} Hz`
      : `resampled to ${Number(event.resampled_to_rate_hz).toFixed(0)} Hz`;
    setStatus(`Window ${event.window_index} built (${event.sample_count} model samples; ${inputRate}).`, 'working');
    logUiDiagnostic('INFO', 'window_ready_rendered', {
      window_index: event.window_index,
      start_sample: event.start_sample,
      sample_count: event.sample_count,
      nominal_rate_hz: event.nominal_rate_hz,
      observed_rate_hz: event.observed_rate_hz,
      input_window_rate_hz: event.input_window_rate_hz,
      resampled_to_rate_hz: event.resampled_to_rate_hz,
      rate_compatible: event.rate_compatible
    });
    return;
  }
  if (event.type === 'sample_chunk') {
    if (activeSession && activeSession.first_timestamp == null && event.timestamps?.length) activeSession.first_timestamp = event.timestamps[0];
    samples.push(...event.samples);
    if (samples.length > 2500) samples.splice(0, samples.length - 2500);
    const total = Number(event.first_sample_index || 0) + Number(event.sample_count || 0);
    document.getElementById('sampleMetric').textContent = total.toLocaleString();
    document.getElementById('sampleSub').textContent = `${event.sample_count} new samples received`;
    const timestamps = event.timestamps || [];
    if (timestamps.length > 1) {
      const elapsed = Math.max(0, timestamps[timestamps.length - 1] - (activeSession?.first_timestamp ?? timestamps[0]));
      if (activeSession) activeSession.latest_elapsed_seconds = elapsed;
      if (elapsed > 0 && total > 1) {
        const observedRate = (total - 1) / elapsed;
        document.getElementById('rateMetric').innerHTML = `${observedRate.toFixed(1)} <em>Hz</em>`;
      }
      document.getElementById('elapsedMetric').textContent = clockText(elapsed);
      document.getElementById('waveEnd').textContent = clockText(elapsed);
      document.getElementById('waveStart').textContent = clockText(Math.max(0, elapsed - 5));
      document.getElementById('trendEnd').textContent = clockText(elapsed);
    }
    drawEeg();
    drawStress();
    drawBands();
    return;
  }
  if (event.type === 'prediction') {
    predictions.push(event.prediction);
    renderPrediction(event.prediction);
    evaluateAutomaticRemediation(event.prediction);
    updateStressTrendNote();
    drawStress();
    drawBands();
    logUiDiagnostic('INFO', 'prediction_rendered', {
      window_index: event.prediction?.window_index,
      predicted_condition: event.prediction?.predicted_condition,
      stress_probability: event.prediction?.stress_probability ?? null,
      baseline_probability: event.prediction?.baseline_probability ?? null,
      displayed_stress_percent: Number.isFinite(Number(event.prediction?.stress_probability))
        ? Number(event.prediction.stress_probability) * 100 : null
    });
    return;
  }
  if (event.type === 'session_stopped') {
    if (wellbeingTimer) clearInterval(wellbeingTimer);
    wellbeingTimer = null;
    wellbeingActivityId = null;
    wellbeingActivitySource = null;
    wellbeingAutoTriggered = false;
    autoRemediation.reset();
    renderWellbeingMonitor();
    document.getElementById('wellbeingPanel').hidden = true;
    activeSession = event.session;
    finalReport = { session: event.session, summary: event.summary || {},
      predictions: event.predictions || predictions, model: event.model || null,
      wellbeing_interactions: wellbeingInteractions,
      model_algorithm: event.model?.algorithm || 'unknown' };
    restoreControls();
    document.getElementById('archiveStatus').textContent = 'Local archive'; setDot('archiveDot', 'online');
    setStatus(event.summary?.window_count
      ? `Session saved locally. ${event.summary.window_count} prediction windows; report is ready to download.`
      : `Session saved locally. ${event.summary?.windows_built_count || 0} windows built; no predictions were produced.${event.inference_block_reason ? ` ${event.inference_block_reason}` : ''}`,
      event.summary?.window_count ? 'success' : '');
    if (wellbeingSaveFailureCount) {
      setStatus(`Session saved, but ${wellbeingSaveFailureCount} support interaction${wellbeingSaveFailureCount === 1 ? '' : 's'} could not be saved: ${wellbeingLastSaveError}`, 'error');
    }
    refreshSessions();
  }
  } catch (error) {
    logUiDiagnostic('ERROR', 'live_event_render_failed', {
      event_type: event?.type, message: error?.message, stack: error?.stack,
      window_index: event?.prediction?.window_index
    });
    setStatus(`Dashboard update failed: ${error?.message || error}`, 'error');
  }
}

function renderPrediction(prediction) {
  const condition = prediction.predicted_condition || 'unknown';
  const title = document.getElementById('latestPrediction');
  title.textContent = condition === 'stress' ? 'Predicted stress condition' : 'Predicted baseline condition';
  title.className = condition;
  document.getElementById('latestPredictionTime').textContent = `Window ${prediction.window_index} · ${clockText(prediction.elapsed_seconds)} into session`;
  const score = prediction.stress_probability;
  if (score == null || !Number.isFinite(Number(score))) {
    document.getElementById('latestScore').textContent = 'Not available';
    document.getElementById('scoreBar').style.width = '0%';
  } else {
    const percent = Math.max(0, Math.min(100, Number(score) * 100));
    document.getElementById('latestScore').textContent = `${percent.toFixed(1)}%`;
    document.getElementById('scoreBar').style.width = `${percent}%`;
  }
  document.getElementById('windowMetric').textContent = String(prediction.window_index);
  document.getElementById('historyCount').textContent = String(predictions.length);
  const items = predictions.slice(-10).reverse();
  ui.predictionList.replaceChildren(...items.map(item => {
    const row = document.createElement('div'); row.className = 'prediction-row';
    const index = document.createElement('span'); index.textContent = `#${String(item.window_index).padStart(3,'0')}`;
    const label = document.createElement('strong'); label.className = item.predicted_condition;
    label.textContent = item.predicted_condition === 'stress' ? 'STRESS CONDITION' : 'BASELINE CONDITION';
    const time = document.createElement('time'); time.textContent = clockText(item.elapsed_seconds);
    row.append(index, label, time); return row;
  }));
}

function updateStressTrendNote() {
  const recent = predictions.slice(-5)
    .map(item => Number(item.stress_probability))
    .filter(Number.isFinite);
  const note = document.getElementById('stressTrendNote');
  if (recent.length >= 3 && Math.max(...recent) - Math.min(...recent) < 1e-8) {
    note.textContent = `Model score unchanged across ${recent.length} consecutive windows (${(recent[recent.length - 1] * 100).toFixed(1)}%). The chart is receiving predictions; check whether the incoming signal scale matches the data used to train the model.`;
    note.classList.add('warning');
  } else {
    note.textContent = defaultStressTrendNote;
    note.classList.remove('warning');
  }
}

async function refreshSessions() {
  if (listings) return;
  listings = true; ui.refreshSessions.disabled = true;
  try {
    const result = await window.eegApp.listSessions(100);
    const sessions = result.sessions || [];
    document.getElementById('archiveStatus').textContent = `Local archive · ${sessions.length} sessions`;
    setDot('archiveDot', 'online');
    if (!sessions.length) {
      ui.sessionList.innerHTML = '<div class="empty-state">No saved sessions yet. Completed sessions will appear here.</div>';
      return;
    }
    ui.sessionList.replaceChildren(...sessions.map(session => {
      const item = document.createElement('article'); item.className = 'archive-item';
      const details = document.createElement('div');
      const name = document.createElement('strong'); name.textContent = session.participant_name || session.participant_id || 'Participant not identified';
      const meta = document.createElement('small');
      meta.textContent = `${session.participant_id || 'No participant ID'} · ${Number(session.sample_count || 0).toLocaleString()} samples · ${session.prediction_count_already_stored || 0} windows · ${session.started_at_utc || 'time unknown'}`;
      details.append(name, meta);
      const actions = document.createElement('div'); actions.className = 'archive-actions';
      const view = document.createElement('button'); view.className = 'button secondary'; view.textContent = 'View results';
      view.disabled = false;
      view.addEventListener('click', () => loadSavedSession(session.session_id));
      const download = document.createElement('button'); download.className = 'button secondary'; download.textContent = 'PDF';
      download.disabled = false;
      download.addEventListener('click', () => downloadSavedReport(session.session_id));
      actions.append(view, download);
      item.append(details, actions); return item;
    }));
  } catch (error) {
    document.getElementById('archiveStatus').textContent = 'Local archive error'; setDot('archiveDot','offline');
    const message = document.createElement('div'); message.className = 'empty-state'; message.textContent = error.message;
    ui.sessionList.replaceChildren(message);
  } finally { listings = false; ui.refreshSessions.disabled = false; }
}

function reportFromSaved(record) {
  const session = record.session || {};
  const summary = {
    sample_count: session.sample_count || 0,
    processed_duration_seconds: session.sample_count && session.nominal_sampling_rate_hz
      ? session.sample_count / session.nominal_sampling_rate_hz : 0,
    stress_window_count: session.stress_window_count || 0,
    baseline_window_count: session.baseline_window_count || 0,
    average_stress_score: session.average_stress_score ?? null,
    majority_window_condition: session.majority_window_condition || 'not available'
  };
  return { session, summary, predictions: record.predictions || [],
    wellbeing_interactions: record.wellbeing_interactions || [],
    model_algorithm: session.model_algorithm || 'saved model',
    model: { validation_accuracy: session.model_validation_accuracy ?? null,
      validation_macro_f1: session.model_validation_macro_f1 ?? null,
      validation_method: session.model_validation_method || null,
      training_participant_count: session.model_training_participant_count ?? null,
      external_validation: session.model_external_validation ?? false },
    session_accuracy_available: false };
}

async function saveReport(report) {
  const result = await window.eegApp.savePdfReport(report);
  if (!result.canceled) setStatus(`Report saved to ${result.filePath}`, 'success');
}
async function downloadSavedReport(sessionId) {
  try {
    setStatus('Reading saved participant results from this computer…', 'working');
    const record = await window.eegApp.getSessionReport(sessionId);
    await saveReport(reportFromSaved(record));
  } catch (error) { setStatus(error.message, 'error'); }
}

async function loadSavedSession(sessionId) {
  if (active) { setStatus('Stop the live session before loading an archived result.', 'error'); return; }
  try {
    setStatus('Loading locally saved participant results…', 'working');
    const record = await window.eegApp.getSessionReport(sessionId);
    const report = reportFromSaved(record);
    const session = report.session;
    resetDisplay();
    predictions = report.predictions;
    updateStressTrendNote();
    finalReport = report;
    activeSession = session;
    labels = session.channel_labels_in_stream_order || session.channel_labels || [];
    ui.participantId.value = session.participant_id || '';
    ui.participantName.value = session.participant_name || '';
    document.getElementById('sampleMetric').textContent = Number(report.summary.sample_count || 0).toLocaleString();
    document.getElementById('sampleSub').textContent = 'Saved session samples; EEG remains local';
    document.getElementById('rateMetric').innerHTML = `${Number(session.observed_sampling_rate_hz || session.nominal_sampling_rate_hz || 0).toFixed(1)} <em>Hz</em>`;
    document.getElementById('elapsedMetric').textContent = clockText(report.summary.processed_duration_seconds);
    document.getElementById('windowMetric').textContent = String(predictions.length);
    document.getElementById('waveformStatus').textContent = 'ARCHIVED · EEG LOCAL';
    document.getElementById('waveDot').className = '';
    document.getElementById('latestPrediction').textContent = 'Saved session results';
    document.getElementById('latestPrediction').className = '';
    document.getElementById('latestPredictionTime').textContent = `${session.participant_name || session.participant_id || 'Participant'} · ${session.started_at_utc || 'time unknown'}`;
    document.getElementById('historyCount').textContent = String(predictions.length);
    const last = predictions[predictions.length - 1];
    if (last) renderPrediction(last);
    else document.getElementById('predictionList').innerHTML = '<div class="empty-state">No predictions were saved for this session.</div>';
    drawEeg(); drawStress(); drawBands();
    ui.report.disabled = false;
    setStatus(`Loaded ${predictions.length} saved prediction windows for ${session.participant_name || session.participant_id}. Raw waveform data is only available in the local recording.`, 'success');
  } catch (error) { setStatus(error.message, 'error'); }
}

function canvasSize(canvas) {
  const ratio = window.devicePixelRatio || 1, rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  canvas.width = Math.floor(rect.width * ratio); canvas.height = Math.floor(rect.height * ratio);
  const ctx = canvas.getContext('2d'); ctx.setTransform(ratio,0,0,ratio,0,0);
  return { ctx, width: rect.width, height: rect.height };
}
function drawEeg() {
  const result = canvasSize(ui.eegCanvas); if (!result) return;
  const {ctx,width,height}=result; ctx.clearRect(0,0,width,height); ctx.fillStyle='#091320';ctx.fillRect(0,0,width,height);
  if (!samples.length) { ctx.fillStyle='#71839a';ctx.font='12px Segoe UI';ctx.fillText('Waiting for LSL samples',18,height/2);return; }
  const channelCount = Math.min(samples[samples.length-1].length, 32), left=62, right=width-10, plotH=height/channelCount;
  for(let channel=0;channel<channelCount;channel++) {
    const yTop=channel*plotH, mid=yTop+plotH/2, label=labels[channel] || `Ch ${String(channel+1).padStart(2,'0')}`;
    ctx.strokeStyle='#1d2c3f';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(left,mid);ctx.lineTo(right,mid);ctx.stroke();
    ctx.fillStyle=palette[channel%palette.length];ctx.font='9px Consolas';ctx.fillText(label.slice(0,9),5,mid+3);
    const values=samples.map(row=>Number(row[channel])).filter(Number.isFinite);if(values.length<2)continue;
    let low=Math.min(...values),high=Math.max(...values);if(high-low<1e-12){low-=1;high+=1;}
    const center=(high+low)/2, scale=(plotH*.36)/((high-low)/2);
    ctx.strokeStyle=palette[channel%palette.length];ctx.lineWidth=1;ctx.beginPath();
    values.forEach((value,index)=>{const x=left+index*(right-left)/Math.max(values.length-1,1),y=mid-(value-center)*scale;if(index===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.stroke();
  }
}
function drawStress() {
  const result=canvasSize(ui.stressCanvas);if(!result)return;
  const {ctx,width,height}=result;ctx.clearRect(0,0,width,height);ctx.fillStyle='#091320';ctx.fillRect(0,0,width,height);
  const pad={left:36,right:10,top:12,bottom:20},plotW=width-pad.left-pad.right,plotH=height-pad.top-pad.bottom;
  ctx.font='8px Consolas';ctx.fillStyle='#74859c';ctx.strokeStyle='#26364a';
  [0,.5,1].forEach(value=>{const y=pad.top+(1-value)*plotH;ctx.beginPath();ctx.moveTo(pad.left,y);ctx.lineTo(width-pad.right,y);ctx.stroke();ctx.fillText(`${Math.round(value*100)}%`,4,y+3);});
  const valid=predictions.filter(item=>Number.isFinite(Number(item.stress_probability)));
  const latestElapsed=Number(activeSession?.latest_elapsed_seconds)||0;
  if(!valid.length){
    ctx.fillStyle='#77889f';ctx.font='10px Segoe UI';
    const progress=Math.min(4,latestElapsed).toFixed(1);
    ctx.fillText(active?'Collecting first window · '+progress+' / 4 s':'Trend appears after the first complete window',pad.left+8,height/2);
    return;
  }
  const lastPrediction=valid[valid.length-1];
  const lastPredictionTime=Number(lastPrediction.elapsed_seconds)||0;
  const maxTime=Math.max(4,latestElapsed,lastPredictionTime);
  ctx.strokeStyle='#f2ad7a';ctx.lineWidth=2;ctx.beginPath();
  valid.forEach((item,index)=>{const x=pad.left+(Number(item.elapsed_seconds)/maxTime)*plotW,y=pad.top+(1-Math.max(0,Math.min(1,Number(item.stress_probability))))*plotH;if(index===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});
  if(active && latestElapsed>lastPredictionTime){
    const lastY=pad.top+(1-Math.max(0,Math.min(1,Number(lastPrediction.stress_probability))))*plotH;
    ctx.lineTo(width-pad.right,lastY);
  }
  ctx.stroke();
}

function drawBands() {
  const result = canvasSize(ui.bandCanvas); if (!result) return;
  const { ctx, width, height } = result;
  ctx.clearRect(0, 0, width, height); ctx.fillStyle = '#091320'; ctx.fillRect(0, 0, width, height);
  const bands = Object.keys(bandPalette);
  document.getElementById('bandLegend').innerHTML = bands.map(band =>
    `<span><i style="background:${bandPalette[band]}"></i>${band[0].toUpperCase()}${band.slice(1)}</span>`).join('');
  const pad = { left: 42, right: 10, top: 12, bottom: 20 };
  const plotW = width - pad.left - pad.right, plotH = height - pad.top - pad.bottom;
  ctx.font = '8px Consolas'; ctx.fillStyle = '#74859c'; ctx.strokeStyle = '#26364a';
  [0, .5, 1].forEach(value => {
    const y = pad.top + (1 - value) * plotH;
    ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(width - pad.right, y); ctx.stroke();
    ctx.fillText(`${Math.round(value * 100)}%`, 4, y + 3);
  });
  const points = predictions.filter(item => item.relative_band_power &&
    bands.some(band => Number.isFinite(Number(item.relative_band_power[band]))));
  if (!points.length) {
    ctx.fillStyle = '#77889f'; ctx.font = '10px Segoe UI';
    ctx.fillText('Band power appears after the first complete EEG window', pad.left + 8, height / 2);
    return;
  }
  const latestElapsed = Number(activeSession?.latest_elapsed_seconds) || 0;
  const lastTime = Number(points[points.length - 1].elapsed_seconds) || 0;
  const maxTime = Math.max(4, latestElapsed, lastTime);
  for (const band of bands) {
    const valid = points.filter(item => Number.isFinite(Number(item.relative_band_power[band])));
    if (!valid.length) continue;
    ctx.strokeStyle = bandPalette[band]; ctx.lineWidth = 1.8; ctx.beginPath();
    valid.forEach((item, index) => {
      const value = Math.max(0, Math.min(1, Number(item.relative_band_power[band])));
      const x = pad.left + (Number(item.elapsed_seconds) / maxTime) * plotW;
      const y = pad.top + (1 - value) * plotH;
      if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    if (active && latestElapsed > lastTime) {
      const lastValue = Math.max(0, Math.min(1, Number(valid[valid.length - 1].relative_band_power[band])));
      const y = pad.top + (1 - lastValue) * plotH;
      ctx.lineTo(width - pad.right, y);
    }
    ctx.stroke();
  }
  document.getElementById('bandTrendEnd').textContent = clockText(maxTime);
}

ui.refreshStreams.addEventListener('click', discoverStreams);
ui.refreshSessions.addEventListener('click', refreshSessions);
ui.stream.addEventListener('change', renderStreamInfo);
ui.participantId.addEventListener('input', updateStartState);
ui.participantName.addEventListener('input', updateStartState);
ui.start.addEventListener('click', startLive);
ui.stop.addEventListener('click', stopLive);
document.getElementById('wellbeingAgainButton').addEventListener('click', openSupportTools);
document.querySelectorAll('[data-wellbeing-close]').forEach(button => {
  button.addEventListener('click', closeWellbeingPanel);
});
document.querySelectorAll('[data-checkin-response]').forEach(button => {
  button.addEventListener('click', () => answerWellbeingCheckIn(button.dataset.checkinResponse));
});
document.querySelectorAll('[data-support-intention]').forEach(button => {
  button.addEventListener('click', () => chooseSupportIntention(button.dataset.supportIntention));
});
document.querySelectorAll('[data-wellbeing-dismiss]').forEach(button => {
  button.addEventListener('click', dismissWellbeing);
});
document.querySelectorAll('[data-skip-rating]').forEach(button => {
  button.addEventListener('click', () => skipWellbeingRating(button.dataset.skipRating));
});
document.querySelectorAll('[data-rating]').forEach(button => {
  button.addEventListener('click', () => recordWellbeingRating(Number(button.dataset.rating)));
});
document.querySelectorAll('[data-activity]').forEach(button => {
  button.addEventListener('click', () => startWellbeingActivity(button.dataset.activity));
});
document.getElementById('wellbeingCompleteButton').addEventListener('click', () => {
  void finishWellbeingActivity(true, true, { source: 'user' });
});
document.getElementById('wellbeingStopButton').addEventListener('click', () => {
  void finishWellbeingActivity(false, !wellbeingAutoTriggered, { source: 'user' });
});
document.getElementById('wellbeingPanel').addEventListener('keydown', event => {
  if (event.key !== 'Tab') return;
  const focusable = [...event.currentTarget.querySelectorAll('button:not(:disabled):not([hidden])')]
    .filter(button => button.closest('[hidden]') == null);
  if (!focusable.length) return;
  const first = focusable[0], last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault(); last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault(); first.focus();
  }
});
ui.report.addEventListener('click', async () => { if (finalReport) { try { await saveReport(finalReport); } catch (error) { setStatus(error.message,'error'); } } });
window.eegApp.onLiveEvent(handleLiveEvent);
window.eegApp.onLiveExit(result => {
  if (active && result.exitCode !== 0) {
    if (wellbeingTimer) clearInterval(wellbeingTimer);
    wellbeingTimer = null;
    wellbeingActivityId = null;
    wellbeingActivitySource = null;
    wellbeingAutoTriggered = false;
    autoRemediation.reset();
    renderWellbeingMonitor();
    document.getElementById('wellbeingPanel').hidden = true;
    restoreControls();
    setStatus(result.detail || `Acquisition process exited with code ${result.exitCode}.`, 'error');
  }
});
window.addEventListener('error', event => {
  logUiDiagnostic('ERROR', 'renderer_uncaught_error', {
    message: event.message, filename: event.filename, line: event.lineno,
    column: event.colno, stack: event.error?.stack
  });
});
window.addEventListener('unhandledrejection', event => {
  logUiDiagnostic('ERROR', 'renderer_unhandled_rejection', {
    message: event.reason?.message || String(event.reason), stack: event.reason?.stack
  });
});
window.addEventListener('resize', () => { drawEeg(); drawStress(); drawBands(); });
discoverStreams(); refreshSessions();
