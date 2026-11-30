// node triage.test.js  — fails loudly if a referral rule breaks.
const assert = require('assert');
const { triage, whoSuspect } = require('./triage.js');
const L = (age, sym, contact = 'no') => triage({ age, sym, contact }).level;

// high: danger signs on their own, any age
for (const k of ['rash', 'drowsy', 'seizure', 'focal', 'breath']) assert.equal(L('15-59', [k]), 'red', k);
for (const k of ['fontanelle', 'cry', 'floppy']) assert.equal(L('3-11m', [k]), 'red', k);
assert.equal(L('15-59', ['neck', 'fever']), 'red');
assert.equal(L('5-14', ['neck', 'headache']), 'red');
assert.equal(L('<3m', ['fever']), 'red', 'any fever (or low temperature) under 3 months');
assert.equal(L('3-11m', ['fever', 'feed']), 'red');

// medium: see a doctor today
assert.equal(L('15-59', ['neck']), 'orange');
assert.equal(L('15-59', ['fever', 'headache']), 'orange');
assert.equal(L('15-59', ['fever', 'headache', 'vomit', 'light']), 'orange', 'no neck/AMS: same-day doctor, not ED');
assert.equal(L('1-4', ['fever', 'vomit']), 'orange');
assert.equal(L('3-11m', ['fever']), 'orange');
assert.equal(L('3-11m', ['irritable']), 'orange');
assert.equal(L('15-59', [], 'yes'), 'orange', 'contact without symptoms needs prophylaxis advice');
assert.deepEqual(triage({ age: '15-59', sym: [], contact: 'yes' }).why, ['contact']);

// low
assert.equal(L('15-59', []), 'green');
assert.equal(L('15-59', ['fever']), 'green');
assert.equal(L('15-59', ['headache', 'light']), 'green', 'migraine pattern without fever');
assert.equal(L('5-14', ['vomit']), 'green');
assert.equal(L('15-59', ['fever'], 'unsure'), 'green');

// infant-only signs are ignored for older ages (a stale checkbox must not escalate an adult)
assert.equal(L('15-59', ['fontanelle', 'floppy', 'cry', 'feed', 'irritable']), 'green');

// WHO suspected-case definition
assert.equal(whoSuspect({ age: '15-59', sym: ['fever', 'neck'] }), true);
assert.equal(whoSuspect({ age: '60+', sym: ['fever', 'drowsy'] }), true);
assert.equal(whoSuspect({ age: '3-11m', sym: ['fever', 'fontanelle'] }), true);
assert.equal(whoSuspect({ age: '15-59', sym: ['fever', 'fontanelle'] }), false);
assert.equal(whoSuspect({ age: '15-59', sym: ['neck', 'headache'] }), false);

console.log('triage: all checks passed');
