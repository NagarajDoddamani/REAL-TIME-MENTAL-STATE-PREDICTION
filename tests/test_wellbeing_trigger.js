const assert = require('node:assert/strict');
const { hasSustainedRisingScoreTrend } = require('../apps/EEGRT/wellbeing.js');

const scores = values => values.map(stress_probability => ({ stress_probability }));

assert.equal(hasSustainedRisingScoreTrend(scores([0.3, 0.34, 0.39, 0.42])), true);
assert.equal(hasSustainedRisingScoreTrend(scores([0.3, 0.34, 0.38, 0.39])), false);
assert.equal(hasSustainedRisingScoreTrend(scores([0.3, 0.4, 0.38, 0.45])), false);
assert.equal(hasSustainedRisingScoreTrend(scores([0.3, 0.4, 0.5])), false);
assert.equal(hasSustainedRisingScoreTrend(scores([0.3, null, 0.45, 0.5])), false);
assert.equal(hasSustainedRisingScoreTrend(scores([-0.1, 0.1, 0.2, 0.3])), false);


console.log('Wellbeing rising-score trigger checks passed.');
