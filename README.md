# التهاب السحايا — تعلّم وافحص نفسك
**Meningitis: learn and check symptoms (Iraqi Arabic)** · prepared for the Iraqi Ministry of Health

- Site: https://maytham-altaan.github.io/meningitis-iq/
- Idea: Dr. Ihab Mudher (د. إيهاب مضر)
- Programming: Dr. Maytham Altaan (د. ميثم الطعّان)

A helping tool for public awareness, **not a diagnostic tool**. It cannot tell viral from bacterial meningitis; the doctor decides.

## What it does
1. **Learn** — what meningitis is, viral vs bacterial, symptoms in adults and infants, danger signs, the glass test, spread, prevention, what to do if a household member is ill.
2. **Check** — one question per screen: age → danger signs → other symptoms → contact with a case → governorate and sex. Result: low / medium / high likelihood with a referral (stay home and watch / see a doctor today / emergency now, ambulance 122).
3. **Admin numbers** (`admin.html`, not linked from the public site) — totals by level, day, governorate, age, symptom, and how many match the WHO suspected-case definition. Self-reported, not laboratory-confirmed. Opens only after "Sign in with Google" with an email on the admin list; the public never logs in.

## Rules (`triage.js`, checked by `node triage.test.js`; sign-in checked by `node api/auth.test.mjs`)
Based on the WHO guidelines on meningitis diagnosis, treatment and care (2025, §1.5) and NICE NG240 (2024).
- **High:** non-blanching rash, drowsiness/confusion, seizure, focal weakness or speech difficulty, breathing difficulty, infant bulging fontanelle / floppiness / abnormal cry, neck stiffness with fever or headache, any fever (or low temperature) under 3 months, infant with fever who is not feeding.
- **Medium:** neck stiffness alone, fever with headache, fever with vomiting or light sensitivity, fever in an infant, infant not feeding or irritable, contact with a case (prophylaxis advice).
- **Low:** everything else, with home care and the danger signs to watch for.

## Data
Anonymous: no name, phone, IP or exact location is stored. The browser keeps unsent answers and retries, each with a random id so a retry is never counted twice. The API (`api/`, a Cloudflare Worker + D1) re-checks every answer and recomputes the level itself.

- `GET /stats` answers only a valid Google ID token (signature, expiry, our client id, verified email) whose email is in the `ADMIN_EMAILS` secret. Change the list (comma-separated) with `cd api && npx wrangler secret put ADMIN_EMAILS`.
- Full anonymous export for the ministry:
  `npx wrangler d1 execute meningitis-iq --remote --command "SELECT * FROM r" --json > answers.json`
- Deploy API changes: `cd api && npx wrangler deploy`
