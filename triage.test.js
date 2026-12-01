// node triage.test.js  — fails loudly if a referral rule breaks.
const assert = require('assert');
const { triage, whoSuspect, prophylaxis, vaccines, AGES } = require('./triage.js');
const L = (age, sym, contact = 'no') => triage({ age, sym, contact }).level;

// Rule (user, 1 Dec 2026): 2+ signs + contact = red; 2+ signs = orange; 1 sign + contact = orange;
// 1 routine sign alone = green; 1 danger sign alone (rash, drowsy, seizure, focal, breath) = orange; 1 danger sign + contact = red.
for (const k of ['neck', 'fever', 'headache', 'light', 'vomit']) assert.equal(L('15-59', [k]), 'green', k + ' alone');
for (const k of ['rash', 'drowsy', 'seizure', 'focal', 'breath']) assert.equal(L('15-59', [k]), 'orange', k + ' alone');
assert.equal(L('5-14', ['rash']), 'orange');
assert.deepEqual(triage({ age: '15-59', sym: ['rash'], contact: 'no' }).why, ['rash_only']);
assert.deepEqual(triage({ age: '15-59', sym: ['fever'], contact: 'no' }).why, ['one_sign_low']);
assert.equal(L('3-11m', ['fever']), 'green');
assert.equal(L('3-11m', ['feed']), 'green');
assert.equal(L('3-11m', ['irritable']), 'green');
assert.equal(L('15-59', ['rash', 'other']), 'orange', "'other' is not a sign");
assert.equal(L('15-59', ['fever', 'other']), 'green', "'other' is not a sign");

// two or more signs, no contact: orange
for (const [age, sym] of [['15-59', ['rash', 'fever']], ['15-59', ['neck', 'fever']], ['5-14', ['neck', 'headache']], ['15-59', ['fever', 'headache']],
  ['15-59', ['fever', 'vomit']], ['15-59', ['drowsy', 'seizure']], ['1-4', ['fever', 'vomit']], ['15-59', ['seizure', 'fever']], ['15-59', ['fever', 'headache', 'neck']]])
  assert.equal(L(age, sym), 'orange', age + ' ' + sym);
assert.deepEqual(triage({ age: '15-59', sym: ['fever', 'headache'], contact: 'no' }).why, ['two_signs']);

// contact (any timing): 2+ signs = red; 1 routine sign = orange; 1 danger sign = red (kept); no signs = orange
const CS = (sym, age = '15-59') => triage({ age, sym, contact: 'yes' });
assert.equal(CS(['fever', 'headache']).level, 'red');
assert.deepEqual(CS(['fever', 'headache']).why, ['two_signs', 'contact_sym']);
assert.equal(CS(['neck', 'fever']).level, 'red');
assert.equal(CS(['fever']).level, 'orange');
assert.deepEqual(CS(['fever']).why, ['sign_contact']);
assert.equal(CS(['vomit']).level, 'orange');
assert.equal(CS(['rash']).level, 'red', 'danger sign + contact stays red');
assert.equal(CS(['seizure']).level, 'red');
assert.equal(CS([]).level, 'orange', 'contact without symptoms: get checked');
assert.equal(CS(['other']).level, 'orange');
assert.equal(CS(['fever', 'other']).level, 'orange', "'other' is not a sign");
assert.equal(triage({ age: '15-59', sym: ['fever'], contact: 'unsure' }).level, 'green', 'unsure contact adds nothing');

// babies: their own rules are kept
for (const k of ['fontanelle', 'cry', 'floppy']) assert.equal(L('3-11m', [k]), 'red', k);
assert.equal(L('<3m', ['fever']), 'red', 'any fever (or low temperature) under 3 months');
assert.equal(L('3-11m', ['fever', 'feed']), 'red');

// low
assert.equal(L('15-59', []), 'green');
assert.equal(L('15-59', ['other']), 'green');
assert.equal(L('15-59', [], 'unsure'), 'green');

// seizures (NHS: a first-time seizure counts): known epilepsy / earlier seizures = ignored completely
const E = (age, sym, epilepsy) => triage({ age, sym, contact: 'no', epilepsy });
assert.equal(E('15-59', ['seizure'], false).level, 'orange', 'first-time seizure alone');
assert.equal(E('15-59', ['seizure'], undefined).level, 'orange', 'unknown history counts as first-time');
assert.equal(E('15-59', ['seizure'], true).level, 'green', 'known epilepsy: ignored');
assert.equal(E('15-59', ['seizure', 'fever'], true).level, 'green', 'ignored seizure + one routine sign = one sign');
assert.equal(E('15-59', ['seizure', 'rash'], true).level, 'orange', 'one danger sign left');
assert.equal(E('15-59', ['seizure', 'fever', 'headache'], true).level, 'orange', 'two signs left');
assert.equal(E('15-59', ['seizure', 'fever'], false).level, 'orange');
assert.equal(E('3-11m', ['seizure'], true).level, 'green');
assert.equal(triage({ age: '15-59', sym: ['seizure'], contact: 'yes', when: 'd7', epilepsy: true }).level, 'orange', 'ignored seizure + contact: get checked');
assert.equal(E('15-59', ['fever'], true).level, 'green', 'the flag alone changes nothing without a seizure');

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
assert.equal(C('viral', ['home'], ['fever']), 'orange', 'one routine sign after a contact: orange');
assert.equal(C('viral', ['home'], ['fever', 'headache']), 'red', 'two signs after a contact: red');

// 'other' symptoms: never raise the level alone, but count as symptoms after a contact
assert.equal(L('15-59', ['other']), 'green');
assert.equal(L('15-59', ['other', 'fever', 'headache']), 'orange', 'two signs, other not counted');
assert.equal(C('viral', ['home'], ['other']), 'orange', 'symptoms after a contact, even unlisted ones');
assert.equal(whoSuspect({ age: '15-59', sym: ['other', 'fever'] }), false);

// contact timing
const W = (when, sym = []) => triage({ age: '15-59', sym, contact: 'yes', when, pathogen: 'meningo', ctype: ['home'] }).level;
assert.equal(W('d7'), 'orange');
assert.equal(W('d14'), 'orange');
assert.equal(W('old'), 'orange', 'timing no longer asked: any contact gets checked');
assert.equal(W('old', ['fever']), 'orange');
assert.equal(W('old', ['fever', 'vomit']), 'red');
assert.equal(W('old', ['fever', 'headache']), 'red', 'symptoms still judged on their own');
assert.equal(W('old', ['fever']), 'orange', 'one sign plus a contact, however old: orange');
assert.equal(prophylaxis({ contact: 'yes', when: 'old', pathogen: 'meningo', ctype: ['home'] }), 'yes', 'timing no longer withholds prophylaxis');
assert.equal(prophylaxis({ contact: 'yes', when: 'd7', pathogen: 'meningo', ctype: ['home'] }), 'yes');

// vaccines
assert.deepEqual(vaccines({ age: '1-4', risk: ['unvax'] }), ['child_schedule']);
assert.deepEqual(vaccines({ age: '15-59', risk: ['unvax'] }), [], 'child schedule only for children');
assert.deepEqual(vaccines({ age: '15-59', risk: ['hajj'] }), ['menacwy_hajj']);
for (const age of ['<3m', '3-11m', '1-4', '5-14']) assert.deepEqual(vaccines({ age, risk: ['hajj'] }), [], 'no Hajj question under 15');
assert.deepEqual(vaccines({ age: '60+', risk: ['hajj'] }), ['menacwy_hajj', 'pcv']);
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

// sweep: the rule holds for every age and symptom set; babies keep their own red rules
const pool = ['rash', 'drowsy', 'focal', 'breath', 'seizure', 'neck', 'fever', 'headache', 'light', 'vomit', 'feed', 'irritable', 'fontanelle', 'floppy', 'cry', 'other'];
const subs = arr => arr.reduce((o, x) => o.concat(o.map(s => [...s, x])), [[]]);
const { isInfant, INFANT_SIGNS } = require('./triage.js');
for (const age of AGES) for (const sym of subs(pool)) for (const epilepsy of [false, true]) {
  const eff = sym.filter(k => (isInfant(age) || !INFANT_SIGNS.includes(k)) && k !== 'other' && !(epilepsy && k === 'seizure'));
  const babyRed = (isInfant(age) && ['fontanelle', 'cry', 'floppy'].some(k => eff.includes(k))) || (age === '<3m' && eff.includes('fever')) || (isInfant(age) && eff.includes('fever') && eff.includes('feed'));
  const lv = triage({ age, sym, contact: 'no', epilepsy }).level;
  const dng = eff.some(k => ['rash', 'drowsy', 'seizure', 'focal', 'breath'].includes(k));
  const want = babyRed ? 'red' : eff.length >= 2 ? 'orange' : eff.length === 1 ? (dng ? 'orange' : 'green') : 'green';
  assert.equal(lv, want, `${age} ${sym} epilepsy=${epilepsy}`);
  const withContact = triage({ age, sym, contact: 'yes', when: 'd7', epilepsy }).level;
  assert.equal(withContact, babyRed || eff.length >= 2 || (eff.length === 1 && dng) ? 'red' : 'orange', `contact ${age} ${sym} epilepsy=${epilepsy}`);
}

console.log('triage: all checks passed');

