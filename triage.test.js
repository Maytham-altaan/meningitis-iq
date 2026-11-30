// node triage.test.js  — fails loudly if a referral rule breaks.
const assert = require('assert');
const { triage, whoSuspect, prophylaxis, vaccines } = require('./triage.js');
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

// preventive antibiotics for contacts
const P = (pathogen, ctype) => prophylaxis({ contact: 'yes', pathogen, ctype });
assert.equal(prophylaxis({ contact: 'no' }), null);
assert.equal(prophylaxis({ contact: 'yes' }), 'ask', 'no details: health centre decides');
assert.equal(P('meningo', ['home']), 'yes');
assert.equal(P('meningo', ['kiss']), 'yes');
assert.equal(P('meningo', ['hcw']), 'yes');
assert.equal(P('meningo', ['nursery']), 'ask');
assert.equal(P('meningo', ['casual']), 'no');
assert.equal(P('hib', ['home']), 'no', 'Hib household with no vulnerable member');
assert.equal(P('hib', ['home', 'home_child']), 'yes');
assert.equal(P('unknown', ['home']), 'ask');
assert.equal(P('unknown', ['casual']), 'no');
assert.equal(P('viral', ['home', 'kiss']), 'no');
assert.equal(P('pneumo', ['home']), 'no');

// any contact with a diagnosed case goes to get checked, even without symptoms (the prophylaxis box says whether antibiotics are needed)
const C = (pathogen, ctype, sym = []) => triage({ age: '15-59', sym, contact: 'yes', pathogen, ctype }).level;
assert.equal(C('meningo', ['home']), 'orange');
assert.equal(C('viral', ['home']), 'orange');
assert.equal(C('meningo', ['casual']), 'orange');
assert.equal(L('15-59', [], 'unsure'), 'green', 'unsure contact, no symptoms: watch for the main symptoms');
assert.equal(C('viral', ['home'], ['fever']), 'orange', 'symptoms after any contact: doctor today');

// 'other' symptoms: never raise the level alone, but count as symptoms after a contact
assert.equal(L('15-59', ['other']), 'green');
assert.equal(L('15-59', ['other', 'fever', 'headache']), 'orange');
assert.equal(C('viral', ['home'], ['other']), 'orange', 'symptoms after a contact, even unlisted ones');
assert.equal(whoSuspect({ age: '15-59', sym: ['other', 'fever'] }), false);

// contact timing
const W = (when, sym = []) => triage({ age: '15-59', sym, contact: 'yes', when, pathogen: 'meningo', ctype: ['home'] }).level;
assert.equal(W('d7'), 'orange');
assert.equal(W('d14'), 'orange');
assert.equal(W('old'), 'green', 'over 2 weeks, no symptoms: no problem');
assert.equal(W('old', ['fever', 'headache']), 'orange', 'symptoms still judged on their own');
assert.equal(prophylaxis({ contact: 'yes', when: 'old', pathogen: 'meningo', ctype: ['home'] }), 'no');
assert.equal(prophylaxis({ contact: 'yes', when: 'd7', pathogen: 'meningo', ctype: ['home'] }), 'yes');

// vaccines
assert.deepEqual(vaccines({ age: '1-4', risk: ['unvax'] }), ['child_schedule']);
assert.deepEqual(vaccines({ age: '15-59', risk: ['unvax'] }), [], 'child schedule only for children');
assert.deepEqual(vaccines({ age: '15-59', risk: ['hajj'] }), ['menacwy_hajj']);
assert.deepEqual(vaccines({ age: '1-4', risk: ['hajj'] }), ['menacwy_hajj'], 'children 1 year and over going with family');
assert.deepEqual(vaccines({ age: '3-11m', risk: ['hajj'] }), [], 'no Hajj question for babies under 1 year');
assert.deepEqual(vaccines({ age: '15-59', risk: ['spleen'] }), ['menacwy_risk', 'pcv']);
assert.deepEqual(vaccines({ age: '15-59', risk: ['chronic'] }), ['pcv']);
assert.deepEqual(vaccines({ age: '60+', risk: [] }), ['pcv']);
assert.deepEqual(vaccines({ age: '15-59', risk: [] }), []);

// "other" on danger signs and "other" on symptoms, then no / don't know contact: stop, no vaccine or antibiotic questions
const { shortAfterOther } = require('./triage');
assert.equal(shortAfterOther(['other'], ['other'], 'no'), true);
assert.equal(shortAfterOther(['other'], ['other'], 'unsure'), true);
assert.equal(shortAfterOther(['other'], ['other'], 'yes'), false, 'contact = yes goes on to get checked');
assert.equal(shortAfterOther(['other'], [], 'no'), false);
assert.equal(shortAfterOther([], ['other'], 'no'), false);
assert.equal(shortAfterOther(['other'], ['other', 'fever'], 'no'), false);
assert.equal(shortAfterOther(['rash', 'other'], ['other'], 'no'), false, 'danger signs unchanged');
assert.equal(L('15-59', ['other']), 'green');

console.log('triage: all checks passed');
