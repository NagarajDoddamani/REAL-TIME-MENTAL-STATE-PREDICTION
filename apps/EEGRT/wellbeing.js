function hasSustainedRisingScoreTrend(history) {
  const windowCount = 4;
  const minimumRise = 0.1;
  const recent = history.slice(-windowCount);
  if (recent.length !== windowCount) return false;
  const scores = recent.map(item => item && item.stress_probability);
  if (scores.some(score => score == null || !Number.isFinite(Number(score)) ||
      Number(score) < 0 || Number(score) > 1)) return false;
  const values = scores.map(Number);
  const consistentlyRising = values.slice(1).every((score, index) => score > values[index]);
  return consistentlyRising && values[values.length - 1] - values[0] >= minimumRise;
}

function shouldAutoStartRemediation(stressProbability) {
  const score = Number(stressProbability);
  return Number.isFinite(score) && score >= 0.7 && score <= 1;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { hasSustainedRisingScoreTrend, shouldAutoStartRemediation };
} else {
  window.eegWellbeing = { hasSustainedRisingScoreTrend, shouldAutoStartRemediation };
}
