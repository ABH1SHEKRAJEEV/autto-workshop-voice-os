// Generates the narration for the demo from ElevenLabs and measures it, so the
// recording can be timed to the voice instead of guessing.
const fs = require("fs");
const { execFileSync } = require("child_process");

const env = Object.fromEntries(
  fs.readFileSync(".env.local", "utf8").split(/\r?\n/).filter(Boolean)
    .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)])
);

const VOICE = "EXAVITQu4vr4xnSDxMaL";
const MODEL = "eleven_multilingual_v2";

const SEGMENTS = [
  { id: "s1", text: "This is a two wheeler garage counter. The mechanic's hands are covered in grease, so he never touches the keyboard or the phone. He speaks, and the job card writes itself." },
  { id: "s2", text: "Three bikes are in the shop today, and the khata shows three hundred and fifty rupees." },
  { id: "s3", text: "He opens a bay by voice." },
  { id: "s3b", text: "The answer comes back in Hindi, with the last visit and the old balance, so he never has to look at the screen." },
  { id: "s4", text: "Then the repair, spoken as one sentence. Two parts, one repair, and a warning for the next visit. Twelve hundred and forty rupees, and nothing was typed." },
  { id: "s5", text: "He corrects himself the way he would to an apprentice." },
  { id: "s5b", text: "The oil goes from four twenty to three ninety. The total drops to twelve hundred and ten, without wiping a screen." },
  { id: "s6", text: "Then the money." },
  { id: "s6b", text: "Six hundred paid by UPI, six hundred and ten left as udhaar, and a receipt the customer can open on WhatsApp with a UPI code that actually scans." },
  { id: "s7", text: "One command runs it. No keys are needed. If every cloud service is switched off, it still bills, using the local Hindi voice. The repository is public, and the pitch page is live." }
];

(async () => {
  fs.mkdirSync("pitch/audio", { recursive: true });
  const rows = [];
  for (const seg of SEGMENTS) {
    const out = `pitch/audio/${seg.id}.mp3`;
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${VOICE}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "xi-api-key": env.ELEVENLABS_API_KEY },
        body: JSON.stringify({ text: seg.text, model_id: MODEL, voice_settings: { stability: 0.45, similarity_boost: 0.75 } })
      }
    );
    if (!res.ok) throw new Error(`${seg.id} ${res.status}: ${await res.text()}`);
    fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()));
    const seconds = Number(
      execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", out]).toString().trim()
    );
    rows.push({ ...seg, file: out, seconds });
    console.log(seg.id, seconds.toFixed(2) + "s");
  }
  fs.writeFileSync("pitch/audio/segments.json", JSON.stringify(rows, null, 2));
  console.log("total narration:", rows.reduce((a, r) => a + r.seconds, 0).toFixed(1) + "s");
})();
