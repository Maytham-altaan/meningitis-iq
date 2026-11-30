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
const SYMPTOMS = [...DANGER, ...INFANT_DANGER, ...MAIN, ...INFANT_MAIN];
const AGES = ['<3m', '3-11m', '1-4', '5-14', '15-59', '60+'];
const SEXES = ['m', 'f'];
const CONTACT = ['yes', 'no', 'unsure', 'na'];   // na = skipped after a danger sign
const GOVS = ['بغداد', 'البصرة', 'نينوى', 'أربيل', 'السليمانية', 'دهوك', 'حلبجة', 'كركوك', 'صلاح الدين', 'ديالى',
  'الأنبار', 'بابل', 'كربلاء', 'النجف', 'القادسية', 'واسط', 'ميسان', 'ذي قار', 'المثنى'];

const isInfant = age => age === '<3m' || age === '3-11m';
const symSet = a => new Set((a.sym || []).filter(k => isInfant(a.age) || !INFANT_SIGNS.includes(k)));

// a = { age, sym: [...SYMPTOMS], contact }  ->  { level: 'red'|'orange'|'green', why: [codes] }
function triage(a) {
  const infant = isInfant(a.age);
  const s = symSet(a);
  const has = k => s.has(k);
  const red = [], orange = [];

  for (const k of DANGER) if (has(k)) red.push(k);
  if (INFANT_DANGER.some(has)) red.push('infant');
  if (has('neck') && (has('fever') || has('headache'))) red.push('neck');
  if (a.age === '<3m' && has('fever')) red.push('young_infant_fever');
  if (infant && has('fever') && has('feed')) red.push('infant_fever_feed');
  if (red.length) return { level: 'red', why: red };

  if (has('neck')) orange.push('neck_only');
  if (has('fever') && has('headache')) orange.push('fever_headache');
  if (has('fever') && (has('vomit') || has('light'))) orange.push('fever_vomit_light');
  if (infant && has('fever')) orange.push('infant_fever');
  if (has('feed') || has('irritable')) orange.push('infant_signs');
  if (a.contact === 'yes') orange.push(s.size ? 'contact_sym' : 'contact');
  if (orange.length) return { level: 'orange', why: orange };

  return { level: 'green', why: [] };
}

// WHO surveillance definition of a suspected meningitis case (for the statistics, not shown as a diagnosis):
// fever + neck stiffness or altered consciousness; under 1 year: fever + bulging fontanelle.
function whoSuspect(a) {
  const s = symSet(a);
  return s.has('fever') && (s.has('neck') || s.has('drowsy') || s.has('fontanelle'));
}

if (typeof module === 'object') module.exports = { triage, whoSuspect, isInfant, SYMPTOMS, DANGER, INFANT_DANGER, MAIN, INFANT_MAIN, INFANT_SIGNS, AGES, SEXES, CONTACT, GOVS };
