// Assembles the final video: screen recording + ElevenLabs narration + the
// app's own Hindi readbacks, placed at the timestamps the recorder logged.
const fs = require("fs");
const { execFileSync } = require("child_process");

const env = Object.fromEntries(
  fs.readFileSync(".env.local", "utf8").split(/\r?\n/).filter(Boolean)
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)])
);
const VOICE = "EXAVITQu4vr4xnSDxMaL";

const NARRATION = [
  ["s1", 0.6, "This is a two wheeler garage counter. The mechanic's hands are covered in grease, so he never touches the keyboard or the phone. He speaks, and the job card writes itself."],
  ["s2", null, "Three bikes are in the shop today, and the khata shows three hundred and fifty rupees."],
  ["s3", null, "He opens a bay by voice."],
  ["s3b", null, "The answer comes back in Hindi, with the last visit and the old balance, so he never has to look at the screen."],
  ["s4", null, "Then the repair, spoken as one sentence. Two parts, one repair, and a warning for the next visit. The card updates itself, and nothing was typed."],
  ["s5", null, "He corrects himself the way he would to an apprentice."],
  ["s5b", null, "The oil goes from four twenty to three ninety. The total drops by thirty rupees, without wiping a screen."],
  ["s6", null, "Then the money."],
  ["s6b", null, "Six hundred paid by UPI, the rest left as udhaar, and a receipt the customer can open on WhatsApp with a UPI code that actually scans."],
  ["s7", null, "One command runs it. No keys are needed. If every cloud service is switched off, it still bills, using the local Hindi voice. The repository is public, and the pitch page is live."]
];

const duration = (file) =>
  Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file]).toString().trim());

(async () => {
  const timeline = JSON.parse(fs.readFileSync("pitch/video-raw/timeline-raw.json", "utf8"));
  const ev = Object.fromEntries(timeline.events.map((e) => [e.name, e]));
  fs.mkdirSync("pitch/audio", { recursive: true });

  // Narration, regenerated so the words match the numbers the app actually said.
  const narration = [];
  for (const [id, fixedAt, text] of NARRATION) {
    const file = `pitch/audio/${id}.mp3`;
    if (!fs.existsSync(file) || fixedAt !== null || id === "s4" || id === "s5b" || id === "s6b") {
      const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}?output_format=mp3_44100_128`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "xi-api-key": env.ELEVENLABS_API_KEY },
        body: JSON.stringify({ text, model_id: "eleven_multilingual_v2", voice_settings: { stability: 0.45, similarity_boost: 0.75 } })
      });
      if (!res.ok) throw new Error(`${id} ${res.status}`);
      fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    }
    narration.push({ id, file, seconds: duration(file) });
  }
  const n = Object.fromEntries(narration.map((x) => [x.id, x]));

  // Readbacks: the exact sentences the app spoke on screen, re-synthesised from
  // the same endpoint so they are the same bytes the shop would hear.
  const readbacks = [];
  for (let i = 1; i <= 4; i += 1) {
    const entry = ev[`speakingEnd${i}`];
    const text = (entry?.readback || "").trim();
    if (!text) continue;
    const res = await fetch("http://localhost:3000/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
      body: JSON.stringify({ text })
    });
    if (!res.ok) throw new Error(`readback ${i} ${res.status}`);
    const file = `pitch/audio/readback${i}.mp3`;
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    readbacks.push({ id: `readback${i}`, file, at: ev[`speakingStart${i}`].at, seconds: duration(file) });
  }

  // Timeline. Narration is anchored to real events instead of guessed offsets.
  const plan = [];
  const place = (item, at) => plan.push({ file: item.file, at: Math.max(0, at) });

  place(n.s1, 0.6);
  place(n.s2, ev.app.at + 0.2);
  place(n.s3, Math.max(ev.app.at + 4, ev.typed1.at - 2.2));
  for (const r of readbacks) place({ file: r.file }, r.at - 0.2);
  place(n.s3b, ev.speakingEnd1.at + 0.4);
  place(n.s4, ev.submit2.at - n.s4.seconds - 0.6);
  place(n.s5, ev.submit3.at - n.s5.seconds - 0.5);
  place(n.s5b, ev.speakingEnd3.at + 0.4);
  place(n.s6, ev.submit4.at - n.s6.seconds - 0.5);
  place(n.s6b, ev.speakingEnd4.at + 0.4);
  place(n.s7, ev.speakingEnd4.at + 0.4 + n.s6b.seconds + 0.4);

  const audioEnd = Math.max(...plan.map((p) => p.at + duration(p.file)));
  const videoSeconds = duration("pitch/video-raw/autto-demo-raw.webm");
  const total = Math.max(audioEnd + 1.5, videoSeconds);
  console.log("narration end", audioEnd.toFixed(1), "video", videoSeconds.toFixed(1), "total", total.toFixed(1));

  const inputs = ["-i", "pitch/video-raw/autto-demo-raw.webm"];
  for (const p of plan) inputs.push("-i", p.file);
  const filters = plan.map((p, i) => `[${i + 1}:a]adelay=${Math.round(p.at * 1000)}|${Math.round(p.at * 1000)},volume=1.0[a${i}]`);
  const mix = plan.map((_, i) => `[a${i}]`).join("") + `amix=inputs=${plan.length}:normalize=0:dropout_transition=0[mix]`;

  const args = [
    "-y", ...inputs,
    "-filter_complex", [...filters, mix].join(";"),
    "-map", "0:v", "-map", "[mix]",
    "-vf", `scale=1280:720:flags=lanczos,fps=30,tpad=stop_mode=clone:stop_duration=${Math.max(0, total - videoSeconds).toFixed(2)}`,
    "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "160k", "-ar", "48000",
    "-t", total.toFixed(2),
    "pitch/AUTTO-demo.mp4"
  ];
  execFileSync("ffmpeg", args, { stdio: "inherit" });
  fs.writeFileSync("pitch/audio/plan.json", JSON.stringify({ plan, total }, null, 2));
  console.log("written pitch/AUTTO-demo.mp4");
})();
