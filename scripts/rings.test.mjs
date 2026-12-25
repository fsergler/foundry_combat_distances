// Plain-node self-check, no framework, no Foundry runtime needed:
//   node scripts/rings.test.mjs
import assert from 'node:assert/strict';
import { hexToRgba, pickBand, formatRingDistance } from './rings.js';

// hexToRgba
assert.equal(hexToRgba('#ff0000', 0.5), 'rgba(255, 0, 0, 0.5)');
assert.equal(hexToRgba('rgb(1, 2, 3)', 0.15), 'rgba(1, 2, 3, 0.15)');
assert.equal(hexToRgba(null, 0.5), 'rgba(0, 0, 0, 0.5)');

// pickBand: a cell fully inside band 1 (Close) must not leak into band 2
const bands = [
    { rangeKey: 'ring1', maxRadiusPx: 100, prevRadiusPx: 0 },
    { rangeKey: 'ring2', maxRadiusPx: 200, prevRadiusPx: 100 }
];
assert.equal(pickBand([50, 60, 70, 80], bands, 'full').rangeKey, 'ring1');

// cell straddling the ring1/ring2 boundary: 'full' mode requires ALL corners
// inside -> doesn't qualify for ring1, does for ring2 (all corners <= 200)
assert.equal(pickBand([90, 110, 90, 110], bands, 'full').rangeKey, 'ring2');

// same straddling cell in 'partial' mode: ANY corner inside ring1 qualifies,
// and ring1 is checked first (innermost band wins)
assert.equal(pickBand([90, 110, 90, 110], bands, 'partial').rangeKey, 'ring1');

// cell entirely beyond every configured band
assert.equal(pickBand([500, 500, 500, 500], bands, 'full'), null);

// formatRingDistance (issue #13): real grid units instead of hardcoded ',
// no forced .0 on whole numbers, decimal separator respects locale
assert.equal(formatRingDistance(10, 'ft', 'en-US'), '10 ft');
assert.equal(formatRingDistance(2.5, 'ft', 'en-US'), '2.5 ft');
assert.equal(formatRingDistance(2.5, 'ft', 'pt-BR'), '2,5 ft');
assert.equal(formatRingDistance(10, 'm', 'en-US'), '10 m');
assert.equal(formatRingDistance(10, '', 'en-US'), '10');
assert.equal(formatRingDistance(10, undefined, 'en-US'), '10');

console.log('rings.test.mjs: all assertions passed');
