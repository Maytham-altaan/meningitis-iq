// Meningitis triage rules, shared by the page (browser) and the API (Cloudflare Worker),
// so the level stored in the statistics is always the level the person was shown.
// A helping tool, not a diagnosis: conservative, refers up when in doubt, never claims viral vs bacterial.
// Sources: WHO guidelines on meningitis diagnosis, treatment and care (2025) §1.5 clinical presentation;
// NICE NG240 (2024) red flags; WHO VPD surveillance standard for the suspected-case definition.

const DANGER = ['rash', 'drowsy', 'seizure', 'focal', 'breath'];      // any age
const INFANT_DANGER = ['fontanelle', 'cry', 'floppy'];                  // under 1 year
const MAIN = ['fever', 'headache', 'neck', 'light', 'vomit'];
const INFANT_MAIN = ['feed', 'irritable'];
const INFANT_SIGNS = [...INFANT_DANGER, ...INFANT_MAIN];
const OTHER = ['other'];                                                // symptoms not on the list (cold, cough, diarrhoea...)
const SYMPTOMS = [...DANGER, ...INFANT_DANGER, ...MAIN, ...INFANT_MAIN, ...OTHER];
const AGES = ['<3m', '3-11m', '1-4', '5-14', '15-59', '60+'];
const SEXES = ['m', 'f'];
const CONTACT = ['yes', 'no', 'unsure', 'na'];   // na = skipped after a danger sign
// contact details (asked only when contact = yes) and vaccine risk factors
const WHEN = ['d7', 'd14', 'old'];                                     // last contact: within 7 days, 8-14 days, over 2 weeks
const PATHOGENS = ['meningo', 'hib', 'pneumo', 'viral', 'unknown'];
const CONTACT_DETAILS = ['home', 'kiss', 'nursery', 'hcw', 'casual', 'home_child'];   // home_child: under-4 not fully vaccinated, or immunocompromised, at home (Hib)
const RISKS = ['unvax', 'hajj', 'spleen', 'immuno', 'chronic'];
const CHILD_AGES = ['<3m', '3-11m', '1-4', '5-14'];
const GOVS = ['بغداد', 'البصرة', 'نينوى', 'أربيل', 'السليمانية', 'دهوك', 'حلبجة', 'كركوك', 'صلاح الدين', 'ديالى',
  'الأنبار', 'بابل', 'كربلاء', 'النجف', 'القادسية', 'واسط', 'ميسان', 'ذي قار', 'المثنى'];

const isInfant = age => age === '<3m' || age === '3-11m';
const symSet = a => new Set((a.sym || []).filter(k => isInfant(a.age) || !INFANT_SIGNS.includes(k)));

// a = { age, sym: [...SYMPTOMS], contact, epilepsy? }  ->  { level: 'red'|'orange'|'green', why: [codes] }
// epilepsy = known epilepsy or earlier seizures: a seizure is then not an emergency by itself.
// NHS meningitis page: call emergency services for a seizure (fit) for the FIRST time.
function triage(a) {
  const infant = isInfant(a.age);
  const s = symSet(a);
  const has = k => s.has(k);
  const red = [], orange = [];

  for (const k of DANGER) if (k !== 'seizure' && has(k)) red.push(k);
  if (has('seizure') && !a.epilepsy) red.push('seizure');   // unknown history counts as first-time
  if (INFANT_DANGER.some(has)) red.push('infant');
  if (has('neck') && (has('fever') || has('headache'))) red.push('neck');
  if (a.age === '<3m' && has('fever')) red.push('young_infant_fever');
  if (infant && has('fever') && has('feed')) red.push('infant_fever_feed');
  if (red.length) return { level: 'red', why: red };

  if (has('seizure')) orange.push('seizure_known');   // only reached with epilepsy: still see a doctor today
  if (has('neck')) orange.push('neck_only');
  if (has('fever') && has('headache')) orange.push('fever_headache');
  if (has('fever') && (has('vomit') || has('light'))) orange.push('fever_vomit_light');
  if (infant && has('fever')) orange.push('infant_fever');
  if (has('feed') || has('irritable')) orange.push('infant_signs');
  // Dr Ihab Mudher: anyone in contact with a diagnosed case goes to get checked, with or without symptoms
  // a contact over 2 weeks ago is past the incubation period and too late for prophylaxis
  if (a.contact === 'yes' && a.when !== 'old') orange.push(s.size ? 'contact_sym' : 'contact');
  if (orange.length) return { level: 'orange', why: orange };

  return { level: 'green', why: [] };
}

// Preventive antibiotics for a well contact -> 'yes' | 'ask' (health centre / public health decides) | 'no' | null (no contact).
// Meningococcal: close contacts in the 7 days before onset. Hib: household with an under-4 not fully vaccinated or an
// immunocompromised member. Never for viral or pneumococcal meningitis. (CDC, NICE NG240, WHO 2025.)
function prophylaxis(a) {
  if (a.contact !== 'yes') return null;
  if (a.when === 'old') return 'no';                  // over 2 weeks: no longer useful
  if (!a.pathogen) return 'ask';                      // details not given: let the health centre decide
  const c = new Set(a.ctype || []);
  const close = c.has('home') || c.has('kiss') || c.has('hcw');
  if (a.pathogen === 'meningo') return close ? 'yes' : c.has('nursery') ? 'ask' : 'no';
  if (a.pathogen === 'hib') return c.has('home') && c.has('home_child') ? 'yes' : c.has('nursery') ? 'ask' : 'no';
  if (a.pathogen === 'unknown') return close || c.has('nursery') ? 'ask' : 'no';
  return 'no';                                         // viral, pneumococcal
}

// Vaccines to suggest -> codes. Not given to someone acutely ill (the page shows them only for medium/low results).
function vaccines(a) {
  const r = new Set(a.risk || []), out = [];
  if (CHILD_AGES.includes(a.age) && r.has('unvax')) out.push('child_schedule');   // Hib, pneumococcal, MMR, BCG
  if (r.has('hajj') && !isInfant(a.age)) out.push('menacwy_hajj');   // Saudi rule: pilgrims aged 1 year and over
  if (r.has('spleen') || r.has('immuno')) out.push('menacwy_risk');
  if (r.has('spleen') || r.has('immuno') || r.has('chronic') || a.age === '60+') out.push('pcv');
  return out;
}

// WHO surveillance definition of a suspected meningitis case (for the statistics, not shown as a diagnosis):
// fever + neck stiffness or altered consciousness; under 1 year: fever + bulging fontanelle.
function whoSuspect(a) {
  const s = symSet(a);
  return s.has('fever') && (s.has('neck') || s.has('drowsy') || s.has('fontanelle'));
}

// Ends the check early, with no vaccine / antibiotic questions: the person has symptoms but ticked only "other" on the
// danger-sign page and only "other" on the symptom page, and contact is no / don't know (contact = yes goes on as before).
function shortAfterOther(danger, symptoms, contact) {
  const only = l => l.length === 1 && l[0] === 'other';
  return only(danger) && only(symptoms) && (contact === 'no' || contact === 'unsure');
}

if (typeof module === 'object') module.exports = { shortAfterOther, triage, whoSuspect, prophylaxis, vaccines, WHEN, PATHOGENS, CONTACT_DETAILS, RISKS, isInfant, SYMPTOMS, DANGER, INFANT_DANGER, MAIN, INFANT_MAIN, INFANT_SIGNS, AGES, SEXES, CONTACT, GOVS };
