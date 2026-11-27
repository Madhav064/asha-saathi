# ASHA Saathi · आशा साथी

**Voice-first visit logging for India's ASHA health workers.**
After a home visit the ASHA taps one button and speaks the way she would report to her ANM:

> *"Meena Devi, saatvaan mahina, BP 140 by 90, iron ki goli di, pair mein sujan hai."*

ASHA Saathi turns that into a structured record, reads it back in Hindi, and saves it when she says **"haan"**. No forms, no typing.

Theme: **Healthcare access** · Scaler × Wispr Flow hackathon, Round 2

---

## Run it (one command)

```bash
docker compose up --build
```

Open **http://localhost:3000** in **Chrome** (desktop or Android) and allow the microphone.

- No `.env` file and no API keys are needed. The app starts and works fully offline from AI services:
  speech uses the browser's built-in Hindi recognition, and understanding uses our own Hinglish parser.
- Optional keys only add extra engines. See [`.env.example`](.env.example). Anything without a key shows **"key not set"**.
- Sample data (one ASHA, 10 households in Rampur, Sitapur, UP) loads on first start.

> The microphone only works on `http://localhost` or `https://`. If you open the app from another device by IP address, use the text box, or put it behind HTTPS.

### Without Docker (development)

```bash
npm install
npm run dev      # API on :3000, web app with hot reload on :5173
npm test         # parser tests
```

Requires Node.js 22.13+ (uses the built-in `node:sqlite`).

---

## First launch

1. **Choose a language:** हिन्दी or English. This sets every label, the spoken prompts,
   the speech recognition language (`hi-IN` / `en-IN`) and the read-back. Switch any time
   with the **EN / हि** button in the top bar.
2. **Create a profile:** name, village, district, state and an optional mobile number.
   Every field has a 🎙 button, so the form can be filled by voice. A new profile gets
   10 sample families so the app can be tried right away.
3. Or tap **Try the demo profile (Kamla Devi, Rampur)** to skip signup.

> Profiles are a prototype: the app remembers which ASHA is using the phone. There are no
> passwords. Real login (mobile OTP) is planned for the full version.

## Try these

Tap the mic and say (Hindi, Hinglish or English numbers all work):

| Say | What happens |
|---|---|
| "Meena Devi, saatvaan mahina, BP 140 by 90, iron ki goli di, pair mein sujan hai" | Full pregnancy visit is filled in and read back |
| "Meena ko calcium di" | Two Meenas exist, so it asks **"मीना देवी या मीना कुमारी?"** |
| "Meena, Dinesh ki patni, BP 110 by 70" | Husband's name picks the right Meena |
| "Golu ko penta aur polio ki dava di" | Child vaccination visit |
| "Sunita Yadav ka BP 140 tha" | Only half a BP: it asks again for just the BP |
| "Pooja Kumari BP 400 by 90" | Impossible value: refused, asked again. Never guessed |
| "Seema Rani, BP 120 by 60, severe headache, medicine given, recommended to a hospital" | Seema Rani is not on the list, so it offers **Add "Seema Rani" as a new family** (name pre-filled), then continues the same visit with BP, headache, medicine and the hospital referral |
| During read-back: "haan" | Saves |
| During read-back: "nahi, BP 130 by 80" | Corrects just that field and reads back again |

Or press **⌨ लिखकर बताएँ** and type the same sentences.

---

## How it works

```
 🎙 Speech  ──►  Normalise  ──►  Understand  ──►  Confirm  ──►  Save
 (browser      Devanagari ⇄     Hinglish         Hindi read-    SQLite
  hi-IN STT)   Roman, number    parser: name,    back + "haan"  (Docker
               words → digits   BP, month, meds,  / "nahi" /     volume)
                                 vaccines, symptoms correction
```

- **`shared/normalize.js`**: folds Devanagari and Roman spellings into one form
  (`"मीना देवी सातवां महीना"` → `mina devi satvan mahina`).
- **`shared/numbers.js`**: Hindi and English number words to digits
  (`"ek sau chalis bata nabbe"` → `140 bata 90`, `"one forty by ninety"` → `140 by 90`),
  without breaking words like *"goli do"* (give) or *"ke saath"* (with).
- **`shared/glossary.js`**: how ASHAs actually name medicines, vaccines and symptoms
  (*pet se, tika, sui, goli, sujan, khoon ki kami, doodh nahi pee raha*).
- **`shared/parser.js`**: fuzzy name matching (Meena/Mina/Meenu, Vinod/Binod), plus the
  husband's or mother's name to tell people apart, negation (*"sir dard nahi hai"*),
  and range checks. **It never guesses a medical number**: unclear or impossible values
  are left empty and asked again.
- **`client/src/hooks/useVisitFlow.js`**: the voice conversation as a state machine
  (prompt → listen → understand → choose person → ask unclear field → read back → confirm → save).

### Handling real-world speech

| Problem | What the app does |
|---|---|
| Noise / nothing heard | "आवाज़ साफ़ नहीं आई, फिर से बोलिए". After 2 failures it offers typing |
| Mixed Hindi, Bhojpuri, Awadhi and English | One normalised vocabulary, Roman or Devanagari input |
| Numbers said as words | "ek sau chalis", "140", "one forty" all become 140 |
| Two people with the same name | Asks which one, with both as buttons. Answer by voice or tap |
| Missing or impossible value | Yellow row, asks only for that field, never saves a guess |
| Wrong value after read-back | Say the correction, or tap **बदलें** and edit |
| No mic permission / unsupported browser | Falls back to the text box with the same parser |

---

## Project structure

```
server/        Express API + static hosting (port 3000), SQLite via node:sqlite
shared/        Parser, normaliser, numbers, glossary, Hindi read-back (used by server and client)
client/        React + Vite + Tailwind mobile-first web app
test/          Parser tests (node --test)
Dockerfile     Multi-stage build → small runtime image
docker-compose.yml
```

### API

All household and visit endpoints are scoped to the ASHA in the `X-Asha-Id` header (demo ASHA = 1).

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/ashas` | Sign up: `{ name, village, district?, state?, phone?, language }` |
| GET / PATCH | `/api/ashas/:id` | Read a profile / change its language |
| GET | `/api/status` | ASHA profile and which engines are active / "key not set" |
| GET | `/api/beneficiaries` | Households with pregnancy month / child age |
| POST | `/api/beneficiaries` | Add a family member: `{ name, type, relation_name?, pregnancy_month?, age_months?, age? }` |
| GET | `/api/beneficiaries/:id` | One record with visit history |
| POST | `/api/parse` | `{ text, lang }` → structured fields + read-back in Hindi or English |
| POST | `/api/visits` | Save a confirmed visit (validated, idempotent by `client_id`) |
| POST | `/api/demo/reset` | Restore the sample data |

---

## Roadmap

- **Next:** danger-sign alerts (high BP + swelling → "आज ही PHC भेजें"), voice questions
  ("is hafte kiska teeka baaki hai?", "mera incentive kitna bana?"), offline queue with sync,
  optional Groq Whisper / Gemini engines for harder dialects.
- **Later:** supervisor (ANM) dashboard, anganwadi and ANM workflows, Bhashini / IndicASR models.

*Sample data is fictional. Incentive amounts and danger rules in this prototype are simplified
placeholders, not official guidance, and alerts are advisory only.*

License: MIT
