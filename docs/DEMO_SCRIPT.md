# Demo video script (3:00 max)

**Setup before recording**

- Use **desktop Chrome** at `http://localhost:3000` (or the live https link) with DevTools device mode
  set to a phone (e.g. Pixel 7), or a real Android phone on the live link. Allow the microphone.
- Menu (⋮) → **Restore sample data**, so Meena Devi has no visits yet.
- Language: **हिन्दी**. Profile: **Try the demo profile (Kamla Devi)**.
- Say each line once before recording. If a line mishears, use **लिखकर बताएँ** (type) for that line.
- Record with OBS or Windows Game Bar (`Win + Alt + R`). Sound on, so the Hindi read-back is heard.
- Upload to YouTube as **Unlisted**. Check the length is under 3:00.

| Time | On screen | You say / do |
|---|---|---|
| **0:00–0:20** | Title slide or your face | "India has about 10 lakh ASHA workers. Each one looks after about 1,000 people and keeps 7 to 15 paper registers, about two hours of writing every day. Data reaches the system late or never. ASHA Saathi lets her just *speak* the visit." |
| **0:20–0:30** | Open the app | Pick **हिन्दी**, tap **demo profile**. "It works in Hindi or English, on any Android phone with Chrome." |
| **0:30–1:00** | Tap the mic | Say: **"Meena Devi, saatvaan mahina, BP 120 by 80, iron aur calcium ki goli di."** Let the read-back play. Say **"haan"**. Point at the visit in *Recent visits*. "Name, month, BP and medicines, filled in and confirmed by voice. No typing." |
| **1:00–1:20** | Mic | Say: **"Meena ko calcium di."** It asks *"मीना देवी या मीना कुमारी?"*. Say **"Dinesh wali."** "Two Meenas in the village. It asks, and understands *the one married to Dinesh*." Say **"haan"**. |
| **1:20–1:35** | Mic | Say: **"Pooja Kumari BP 400 by 90."** It refuses and asks again. Say **"120 by 80"**, then **"haan"**. "It never guesses a medical number." |
| **1:35–2:00** | Mic | Say: **"Sunita Yadav, BP 150 by 100, sir dard aur pair mein sujan."** The warning is spoken and shown in red. "High BP with headache in pregnancy is a danger sign. It tells her to refer to the PHC today and marks Sunita high risk." Say **"haan"**. |
| **2:00–2:20** | Mic | Ask: **"Is hafte kiska teeka baaki hai?"** The list of children and doses appears and is read out. "She can ask too: whose vaccine is due, who is high risk, how much incentive she has earned." |
| **2:20–2:40** | Optional: DevTools → Network → Offline | Log one short visit offline. Point at *"1 visit waiting"*. Switch back online and it syncs. "No network in the village? It understands on the phone and sends later." (Skip if over time.) |
| **2:40–3:00** | README / terminal | "One command, `docker compose up`, no API keys needed. Our own Hinglish parser does the understanding; free Groq or Gemini keys are optional extras. Next: a pilot with 100 ASHAs in one block. ASHA Saathi: the ASHA speaks, the record writes itself." |

**If something goes wrong on camera:** keep going. Type the sentence instead and say "same thing works by typing,
for noisy places". That is a feature, not a failure.
