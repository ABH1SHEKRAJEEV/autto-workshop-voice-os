# AUTTO demo video, three minutes, one take

Record this before rotating any key, so the ElevenLabs voice is the one in the
video. Everything below is written to be read out loud while clicking.

## Before you press record

1. `docker compose restart autto` so the ledger is back at the seeded numbers.
   Do not skip this: the script assumes 350 in the khata and an empty 4821 card.
2. `curl -s localhost:3000/api/tts` and confirm `"activeBackend":"ELEVENLABS_CLOUD"`.
   Also confirm `"localVoice":"piper hi_IN (pratham)"`, because that is your
   fallback and you may need to say so on camera.
3. Close every tab except `http://localhost:3000`. Never show a terminal with
   `.env` open, and never show the Groq or ElevenLabs dashboards.
4. Sound: record desktop audio **and** the microphone. On Windows, OBS with
   Desktop Audio plus your mic is the reliable choice; Game Bar works but
   sometimes drops system audio, which would mute the Hindi readback.
5. 1080p, 30fps, one window, browser zoom at 100 percent.

## The script

**0:00 to 0:20, the problem. Landing page, then the app.**
Say: "This is a garage counter in Trivandrum. The mechanic's hands are covered
in grease, so he does not touch the computer or the phone. He talks, and the job
card writes itself. Everything you see from here happens by voice."

**0:20 to 0:40, the state of the shop.**
Point at the khata and the three bays. Say: "Three bikes in the shop, 350 rupees
in the khata, and one bay has an old balance on it."

**0:40 to 1:00, wake and recall.**
Click the mic once, say clearly: "Hey autto."
Then: "Gaadi KL-07-CD-4821 check karo, customer number 98470-12345."
Let the Hindi readback finish. Say: "It read the bay, the visit history and the
old udhaar back to me in Hindi, so I do not have to look at the screen."

**1:00 to 1:40, log the repair.**
Say the full line, slowly, as one sentence: "4821 mein carburettor jam tha,
clean kiya, rear brake shoe 280 rupaye, do spark plug 180 rupaye aur mobil oil
420 daala, agli baar chain sprocket badalna padega."
Let it speak. Say: "Two parts, one repair, one warning for next time. Total
1,240. I never typed a word."

**1:40 to 2:00, correct it by voice.**
Say: "Arre galat, mobil oil 420 nahi 390 karo."
Say: "Down to 1,210, and I did not touch a thing. This is the correction that
normally gets skipped because it means unlocking a phone with dirty hands."

**2:00 to 2:30, the money.**
Say: "4821 ka report aur bill WhatsApp karo, 600 UPI aaya baaki udhaar."
Then open the WhatsApp receipt drawer and hold on it: "600 paid, 610 on udhaar,
and this QR is a real UPI code with our merchant name in it, not a picture."
If you have a phone, scan it on camera and show the payee name.

**2:30 to 2:50, the close.**
Back to the job card. Say: "810 rupees still owed on this bike, 960 in the shop.
One command runs it, zero keys are required, and if every cloud service is
switched off it still bills, using the local Hindi voice and the local parser.
The repo is public, the pitch page is live, and the rest is here."

## Traps

- Do not say "hey auto". Say "hey autto" and pause half a second before the line.
- Say rupees as numbers, not "two eighty". The parser prefers digits for clarity
  on camera, and the spoken readback converts them to Hindi words itself.
- If the voice falls back to the browser and it sounds wrong, stop and record
  again after checking step 2. Do not ship a video that contradicts your badge.
- Keep the mouse still while it speaks. The readback audio is the proof.
- End under three minutes. 2:50 is the target.

## Upload

- Title: `AUTTO: a job card written by voice, for greasy hands`
- Visibility: **Unlisted** is allowed by the brief and keeps the link from being
  scraped. Public is only better if they explicitly ask for discoverability.
- Description: one paragraph, the repo link, the pitch page, and the line
  "runs with one command and no keys".
- Do not put keys, phone numbers or customer names in the description.
