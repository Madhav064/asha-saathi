# ASHA Saathi · आशा साथी

**Voice-first visit logging for India's ASHA health workers.**
After a home visit the ASHA taps one button and speaks the way she would report to her ANM:

> *"Meena Devi, saatvaan mahina, BP 140 by 90, iron ki goli di, pair mein sujan hai."*

ASHA Saathi turns that into a structured record, reads it back in Hindi, and saves it when she says **"haan"**. No forms, no typing.

<p>
<img src="docs/img/confirm.png" width="200" alt="Read-back and confirm">
<img src="docs/img/danger.png" width="200" alt="Danger alert">
<img src="docs/img/answer.png" width="200" alt="Vaccines due this week">
<img src="docs/img/home.png" width="200" alt="Home screen">
</p>

Theme: **Healthcare access** · Scaler × Wispr Flow hackathon, Round 2

| | |
|---|---|
| **Live demo** | **https://asha-saathi-jf5y.onrender.com** (free Render instance: the first visit after it sleeps takes about a minute; open in Chrome and allow the mic) |
| **Demo video** | _YouTube link added after upload_ (3 min) |
| **Pitch deck** | [docs/ASHA-Saathi-pitch-deck.pdf](docs/ASHA-Saathi-pitch-deck.pdf) |

---

## Run it (one command)

```bash
docker compose up --build
```

Open **http://localhost:3000** in **Chrome** (desktop or Android) and allow the microphone.

- No `.env` file and no API keys are needed. The app starts and works fully offline from AI services:
  speech uses the browser's built-in Hindi recognition, and understanding uses our own Hinglish parser.
- Optional keys only add extra engines. See [`.env.example`](.env.example). Anything without a key reports **"key not set"** at [`/api/status`](http://localhost:3000/api/status).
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
   with the **EN / हिन्दी** button in the top bar.
2. **Create a profile:** name, village, district, state and an optional mobile number.
   Every field has a mic button, so the form can be filled by voice. A new profile gets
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
| "Meena Devi, BP 150 by 100, sir dard aur pair mein sujan" | **Danger alert**: spoken and shown in red, *"ध्यान दें: बीपी ज़्यादा और सिर दर्द। आज ही PHC भेजें।"*; she is marked high risk |
| "Pari doodh nahi pee rahi" | Danger alert for a baby not feeding |
| "Is hafte kiska teeka baaki hai?" | Answers by voice and lists each child with the doses due (national schedule), overdue ones in amber |
| "Is mahine mera incentive kitna bana?" | Visits this month and an estimated incentive (example rates) |
| "Meena Devi ka record batao" | Reads out her last visit |
| "High risk kaun hai?" | Lists high-risk people and why |
| During read-back: "haan" | Saves |
| During read-back: "nahi, BP 130 by 80" | Corrects just that field and reads back again |

Or press **लिखकर बताएँ / Type instead** and type the same sentences. The three tiles on the home screen
(visits this month, vaccines due, high risk) open the same answers with a tap.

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
| No network | The phone understands the visit itself (same parser, shared code), saves it in a queue, and sends it when the network is back. Vaccines-due and high-risk answers work offline too |

### Danger signs (advisory only)

`shared/danger.js` checks every visit before saving: high BP (and high BP with headache, blurred
vision or swelling), bleeding, fits, reduced baby movement, severe abdominal pain, severe anaemia,
fever in a young baby, a baby not feeding, diarrhoea with vomiting. Each gives one clear action:
call 108, refer to the PHC today, show to the ANM soon, or give ORS. The server re-checks on save
and marks the person **high risk**.

### Optional AI engines (free tier, off by default)

| Key in `.env` | What it adds |
|---|---|
| `GROQ_API_KEY` | Groq **Whisper** speech-to-text (records audio, better on dialects) and Groq LLM extraction |
| `GEMINI_API_KEY` | Gemini extraction |

The AI only **fills gaps** the built-in parser left. Its numbers go through the same range checks and
show as "unsure" until the ASHA confirms them. If the AI fails or times out, the built-in result is
used unchanged. Model names are configurable (`GROQ_LLM_MODEL`, `GROQ_STT_MODEL`, `GEMINI_MODEL`)
because providers retire models often.

---

## Project structure

```
server/        Express API + static hosting (port 3000), SQLite via node:sqlite
shared/        Parser, normaliser, numbers, glossary, read-back, danger signs, answers, vaccine schedule
               (used by server and phone, which is what makes offline mode possible)
client/        React + Vite + Tailwind mobile-first web app
test/          59 tests: parser, corrections, danger signs, answers, AI merge (node --test)
docs/          Pitch deck (PDF + HTML source), demo video script, screenshots
Dockerfile     Multi-stage build → small runtime image
docker-compose.yml
render.yaml    Free live deploy on Render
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
| POST | `/api/visits` | Save a confirmed visit (validated, danger re-checked, idempotent by `client_id`) |
| GET | `/api/answer/:id` | `vaccines_due` · `incentive` · `high_risk` · `record` |
| GET | `/api/summary` | Numbers for the home tiles |
| POST | `/api/transcribe` | Audio → text with Groq Whisper (only with `GROQ_API_KEY`, else "key not set") |
| POST | `/api/demo/reset` | Restore the sample data |

---

## Deploy a free live demo (Render)

The repo includes a [`render.yaml`](render.yaml) Blueprint.

1. Sign in at [render.com](https://render.com) with GitHub.
2. **New → Blueprint**, pick this repository, and click **Apply**. Leave the optional keys empty.
3. When the deploy is green, open the `https://….onrender.com` URL. HTTPS means the microphone works on phones too.

On the free plan the service sleeps after about 15 minutes idle, and there is no persistent disk, so the
sample data resets whenever it restarts. That is fine for a demo. A GitHub Actions workflow
([`keep-awake.yml`](.github/workflows/keep-awake.yml)) pings it every 5 minutes so it stays awake.

## Roadmap

- **Next:** supervisor (ANM) dashboard, anganwadi and ANM workflows, Bhashini / IndicASR models.

*Sample data is fictional. Incentive amounts and danger rules in this prototype are simplified
placeholders, not official guidance, and alerts are advisory only.*

License: MIT
