# التهاب السحايا — تعلّم وافحص نفسك
**Meningitis: learn and check symptoms (Iraqi Arabic)** · prepared for the Iraqi Ministry of Health

- Site: https://maytham-altaan.github.io/meningitis-iq/
- Idea: Dr. Ihab Mudher (د. إيهاب مضر)
- Programming: Dr. Maytham Altaan (د. ميثم الطعّان)

A helping tool for public awareness, **not a diagnostic tool**. It cannot tell viral from bacterial meningitis; the doctor decides.

## What it does
1. **Learn** — what meningitis is, viral vs bacterial, symptoms in adults and infants, danger signs, the glass test, spread, prevention, **who needs which vaccine** (`#learn/vaccines`: meningococcal ACWY for Hajj/Umrah and asplenia, pneumococcal, Hib, MMR, BCG; no vaccine for the common enteroviruses) and **who needs contact prophylaxis** (`#learn/pep`: close contacts of meningococcal disease within 7 days of onset, Hib households with an under-4 not fully vaccinated or an immunocompromised member; not for viral or pneumococcal).
2. **Check** — one question per screen. Age → symptoms now?
   - **No symptoms** → contact with a diagnosed case? *No* → "no problem" (stops here). *Don't know* → "watch for the main symptoms" (stops here). *Yes* → the symptom checklist anyway → when was the contact (≤7 d / 8–14 d / >2 weeks) → type of meningitis and kind of contact → vaccine questions → governorate and sex.
   - **Symptoms** → danger signs (with "غير ما ذكر") → other symptoms (with "غير ما ذكر") → contact → (yes) when → contact details → vaccine questions → governorate and sex.
   - Result: low / medium / high likelihood with a referral (stay home and watch / see a doctor today / emergency now, **ambulance 911**), plus whether a contact needs preventive antibiotics and which vaccines are advised (not shown on a high result, where the only message is go now).
   - Every result ends with a good-health wish and "check again whenever a symptom appears".
3. **Admin numbers** (`admin.html`, not linked from the public site) — totals by level, day, governorate, age, symptom, and how many match the WHO suspected-case definition. Self-reported, not laboratory-confirmed. Opens only from the private admin link (`admin.html#k=<key>`); the public never logs in.

## Rules (`triage.js`, checked by `node triage.test.js`)
Based on the WHO guidelines on meningitis diagnosis, treatment and care (2025, §1.5) and NICE NG240 (2024).
- **High:** non-blanching rash, drowsiness/confusion, seizure, focal weakness or speech difficulty, breathing difficulty, infant bulging fontanelle / floppiness / abnormal cry, neck stiffness with fever or headache, any fever (or low temperature) under 3 months, infant with fever who is not feeding.
- **Medium:** neck stiffness alone, fever with headache, fever with vomiting or light sensitivity, fever in an infant, infant not feeding or irritable, contact with a case (prophylaxis advice).
- **Low:** everything else, with home care and the danger signs to watch for.

## Data
Anonymous: no name, phone, IP or exact location is stored. The browser keeps unsent answers and retries, each with a random id so a retry is never counted twice. The API (`api/`, a Cloudflare Worker + D1) re-checks every answer and recomputes the level itself.

- `GET /stats` answers only the secret admin key (Cloudflare secret `ADMIN_KEY`, compared in constant time). The key rides in the link's `#fragment`, so it never reaches GitHub's servers. New key (old link stops working): `cd api && npx wrangler secret put ADMIN_KEY`.
- Full anonymous export for the ministry:
  `npx wrangler d1 execute meningitis-iq --remote --command "SELECT * FROM r" --json > answers.json`
- Deploy API changes: `cd api && npx wrangler deploy`
- Site changes: bump the `?v=` on `style.css` and `triage.js` in `index.html` and `admin.html`, so phones do not mix an old cached file with the new page.
