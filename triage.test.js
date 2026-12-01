// node triage.test.js  — fails loudly if a referral rule breaks.
const assert = require('assert');
const { triage, whoSuspect, prophylaxis, vaccines, AGES } = require('./triage.js');
const L = (age, sym, contact = 'no') => triage({ age, sym, contact }).level;

// Rule: two or more signs = red; one sign + recent contact = red; one sign alone = orange (rash, confusion, first-time seizure too).
// one sign alone: orange
for (const k of ['rash', 'drowsy', 'seizure', 'focal', 'breath', 'neck', 'fever', 'headache', 'light', 'vomit']) assert.equal(L('15-59', [k]), 'orange', k + ' alone');
assert.equal(L('5-14', ['rash']), 'orange');
assert.deepEqual(triage({ age: '15-59', sym: ['rash'], contact: 'no' }).why, ['rash_only']);
assert.deepEqual(triage({ age: '15-59', sym: ['fever'], contact: 'no' }).why, ['one_sign']);
assert.equal(L('3-11m', ['fever']), 'orange');
assert.equal(L('3-11m', ['irritable']), 'orange');
assert.equal(L('3-11m', ['feed']), 'orange');
assert.equal(L('15-59', ['rash', 'other']), 'orange', "'other' is not a sign");

// two or more signs: red
assert.equal(L('15-59', ['rash', 'fever']), 'red');
assert.equal(L('15-59', ['neck', 'fever']), 'red');
assert.equal(L('5-14', ['neck', 'headache']), 'red');
assert.equal(L('15-59', ['fever', 'headache']), 'red');
assert.equal(L('15-59', ['fever', 'vomit']), 'red');
assert.equal(L('15-59', ['drowsy', 'seizure']), 'red');
assert.equal(L('1-4', ['fever', 'vomit']), 'red');
assert.equal(L('15-59', ['seizure', 'fever']), 'red', 'first-time seizure counts as a sign');

// one sign + recent contact with a diagnosed case: red
const CS = (sym, when = 'd7') => triage({ age: '15-59', sym, contact: 'yes', when, pathogen: 'meningo', ctype: ['home'] });
assert.equal(CS(['fever']).level, 'red');
assert.equal(CS(['rash']).level, 'red');
assert.deepEqual(CS(['fever']).why, ['sign_contact']);
assert.equal(CS(['fever'], 'old').level, 'red', 'a contact counts whenever it happened');
assert.equal(CS([]).level, 'orange', 'contact without symptoms: get checked');
assert.equal(CS(['other']).level, 'orange');

// babies: their own rules are kept
for (const k of ['fontanelle', 'cry', 'floppy']) assert.equal(L('3-11m', [k]), 'red', k);
assert.equal(L('<3m', ['fever']), 'red', 'any fever (or low temperature) under 3 months');
assert.equal(L('3-11m', ['fever', 'feed']), 'red');

// low
assert.equal(L('15-59', []), 'green');
assert.equal(L('15-59', ['other']), 'green');
assert.equal(L('15-59', [], 'unsure'), 'green');
assert.equal(L('15-59', ['fever'], 'unsure'), 'orange', 'unsure contact adds nothing: one sign is orange');

// seizures (NHS: a first-time seizure counts): known epilepsy / earlier seizures = ignored completely
const E = (age, sym, epilepsy) => triage({ age, sym, contact: 'no', epilepsy });
assert.equal(E('15-59', ['seizure'], false).level, 'orange', 'first-time seizure alone');
assert.equal(E('15-59', ['seizure'], undefined).level, 'orange', 'unknown history counts as first-time');
assert.equal(E('15-59', ['seizure'], true).level, 'green', 'known epilepsy: ignored');
assert.equal(E('15-59', ['seizure', 'fever'], true).level, 'orange', 'ignored seizure + one sign = one sign');
assert.equal(E('15-59', ['seizure', 'rash'], true).level, 'orange');
assert.equal(E('15-59', ['seizure', 'fever', 'headache'], true).level, 'red');
assert.equal(E('15-59', ['seizure', 'fever'], false).level, 'red');
assert.equal(E('3-11m', ['seizure'], true).level, 'green');
assert.equal(triage({ age: '15-59', sym: ['seizure'], contact: 'yes', when: 'd7', epilepsy: true }).level, 'orange', 'ignored seizure + contact: get checked');
assert.equal(E('15-59', ['fever'], true).level, 'orange', 'the flag alone changes nothing without a seizure');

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
assert.equal(C('viral', ['home'], ['fever']), 'red', 'one sign after a contact: red');

// 'other' symptoms: never raise the level alone, but count as symptoms after a contact
assert.equal(L('15-59', ['other']), 'green');
assert.equal(L('15-59', ['other', 'fever', 'headache']), 'red', 'two signs, other not counted');
assert.equal(C('viral', ['home'], ['other']), 'orange', 'symptoms after a contact, even unlisted ones');
assert.equal(whoSuspect({ age: '15-59', sym: ['other', 'fever'] }), false);

// contact timing
const W = (when, sym = []) => triage({ age: '15-59', sym, contact: 'yes', when, pathogen: 'meningo', ctype: ['home'] }).level;
assert.equal(W('d7'), 'orange');
assert.equal(W('d14'), 'orange');
assert.equal(W('old'), 'orange', 'timing no longer asked: any contact gets checked');
assert.equal(W('old', ['fever', 'headache']), 'red', 'symptoms still judged on their own');
assert.equal(W('old', ['fever']), 'red', 'one sign plus a contact, however old: red');
assert.equal(prophylaxis({ contact: 'yes', when: 'old', pathogen: 'meningo', ctype: ['home'] }), 'yes', 'timing no longer withholds prophylaxis');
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

// sweep: the count rule holds for every age and symptom set; babies keep their own red rules
const pool = ['rash', 'drowsy', 'focal', 'breath', 'seizure', 'neck', 'fever', 'headache', 'light', 'vomit', 'feed', 'irritable', 'fontanelle', 'floppy', 'cry', 'other'];
const subs = arr => arr.reduce((o, x) => o.concat(o.map(s => [...s, x])), [[]]);
const { isInfant, INFANT_SIGNS } = require('./triage.js');
for (const age of AGES) for (const sym of subs(pool)) for (const epilepsy of [false, true]) {
  const eff = sym.filter(k => (isInfant(age) || !INFANT_SIGNS.includes(k)) && k !== 'other' && !(epilepsy && k === 'seizure'));
  const babyRed = (isInfant(age) && ['fontanelle', 'cry', 'floppy'].some(k => eff.includes(k))) || (age === '<3m' && eff.includes('fever')) || (isInfant(age) && eff.includes('fever') && eff.includes('feed'));
  const lv = triage({ age, sym, contact: 'no', epilepsy }).level;
  const want = babyRed || eff.length >= 2 ? 'red' : eff.length === 1 ? 'orange' : 'green';
  assert.equal(lv, want, `${age} ${sym} epilepsy=${epilepsy}`);
  const withContact = triage({ age, sym, contact: 'yes', when: 'd7', epilepsy }).level;
  assert.equal(withContact, babyRed || eff.length >= 1 ? 'red' : 'orange', `contact ${age} ${sym} epilepsy=${epilepsy}`);
}

console.log('triage: all checks passed');

