// A short cut: title card, six tight clips, narration first and the app's own
// Hindi readbacks faded in underneath, never on top of each other.
const fs = require("fs");
const { execFileSync } = require("child_process");

const env = Object.fromEntries(
  fs.readFileSync(".env.local", "utf8").split(/\r?\n/).filter(Boolean)
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)])
);
const dur = (f) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", f]).toString().trim());

const LINES = [
  ["n1", "A garage counter in Trivandrum. The mechanic's hands are covered in grease, so he never touches the keyboard or the phone. He speaks, and the job card writes itself."],
  ["n2", "He opens a bay by voice."],
  ["n3", "Then the repair, spoken as one sentence. Nothing typed."],
  ["n4", "He corrects himself out loud, the way he would to an apprentice."],
  ["n5", "Then the money. Six hundred by UPI, the rest as udhaar, and a receipt the customer can open on WhatsApp."],
  ["n6", "One command runs it. No keys. If the cloud disappears it still bills, with the local Hindi voice."]
];

(async () => {
  fs.mkdirSync("pitch/audio", { recursive: true });
  const tl = JSON.parse(fs.readFileSync("pitch/video-raw/timeline-raw.json", "utf8"));
  const ev = Object.fromEntries(tl.events.map((e) => [e.name, e]));

  const narr = [];
  for (const [id, text] of LINES) {
    const file = `pitch/audio/${id}.mp3`;
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/EXAVITQu4vr4xnSDxMaL?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "xi-api-key": env.ELEVENLABS_API_KEY },
      body: JSON.stringify({ text, model_id: "eleven_multilingual_v2", voice_settings: { stability: 0.45, similarity_boost: 0.8 } })
    });
    if (!res.ok) throw new Error(`${id} ${res.status}`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    narr.push({ id, file, seconds: dur(file) });
  }
  const n = Object.fromEntries(narr.map((x) => [x.id, x]));

  // Readbacks, cut short and faded, so the app voice is a punctuation mark.
  const reads = [];
  for (let i = 1; i <= 4; i += 1) {
    const text = (ev[`readback${i}`]?.readback || "").trim();
    if (!text) continue;
    const res = await fetch("http://localhost:3000/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
      body: JSON.stringify({ text })
    });
    if (!res.ok) continue;
    const file = `pitch/audio/r${i}.mp3`;
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    reads.push(file);
  }

  // Video: landing, the four typed lines, the receipt. Dead air removed.
  const cuts = [
    [0.8, 6.6], [8.2, 14.2], [30.6, 38.2], [44.2, 51.2], [55.8, 62.6], [91.2, 94.8]
  ];
  const trim = cuts.map(([a, b], i) => `[0:v]trim=${a}:${b},setpts=PTS-STARTPTS[v${i}]`).join(";");
  const concat = cuts.map((_, i) => `[v${i}]`).join("") + `concat=n=${cuts.length}:v=1:a=0[vc]`;

  // Audio: title card hold, then narration -> readback -> narration, never both.
  const plan = [];
  let cursor = 2.2;
  const add = (file, gapBefore = 0.22) => {
    cursor += gapBefore;
    const seconds = Math.min(dur(file), 4.2);
    plan.push({ file, at: cursor, duration: seconds });
    cursor += seconds;
    return plan[plan.length - 1];
  };
  add(n.n1.file, 0.2);
  add(reads[0], 0.25);
  add(n.n2.file, 0.3);
  add(reads[1], 0.25);
  add(n.n3.file, 0.3);
  add(reads[2], 0.25);
  add(n.n4.file, 0.3);
  add(reads[3], 0.25);
  add(n.n5.file, 0.3);
  add(n.n6.file, 0.35);
  const audioTotal = cursor + 0.8;
  const videoTotal = dur("pitch/video-raw/autto-demo-raw.webm");

  const fig = (() => {
    const src = fs.existsSync("pitch/audio/title.png") ? "pitch/audio/title.png" : null;
    return src;
  })();

  const inputs = ["-i", "pitch/video-raw/autto-demo-raw.webm"];
  if (fig) inputs.push("-loop", "1", "-t", "2", "-i", fig);
  for (const p of plan) inputs.push("-i", p.file);

  const chains = [trim, concat];
  if (fig) chains.push(`[1:v]scale=1280:720,setsar=1[tc]`, `[tc][vc]concat=n=2:v=1:a=0[vcat]`);
  const baseLabel = fig ? "vcat" : "vc";
  chains.push(`[${baseLabel}]tpad=stop_mode=clone:stop_duration=${Math.max(0.5, audioTotal - videoTotal).toFixed(2)},fps=30,format=yuv420p[vout]`);

  const offsetIndex = fig ? 2 : 1;
  plan.forEach((p, i) => {
    const idx = i + offsetIndex;
    chains.push(`[${idx}:a]atrim=0:${(p.duration || 4.2).toFixed(2)},afade=t=in:st=0:d=0.18,afade=t=out:st=${Math.max(0.4, (p.duration || 4.2) - 0.28).toFixed(2)}:d=0.28,adelay=${Math.round(p.at * 1000)}|${Math.round(p.at * 1000)},volume=1.0[a${i}]`);
  });
  chains.push(plan.map((_, i) => `[a${i}]`).join("") + `amix=inputs=${plan.length}:normalize=0:dropout_transition=0[mix]`);

  execFileSync("ffmpeg", [
    "-y", ...inputs,
    "-filter_complex", chains.join(";"),
    "-map", "[vout]", "-map", "[mix]",
    "-c:v", "libx264", "-preset", "medium", "-crf", "20",
    "-c:a", "aac", "-b:a", "160k", "-ar", "48000",
    "-t", audioTotal.toFixed(2),
    "pitch/AUTTO-demo.mp4"
  ], { stdio: "inherit" });
  console.log("done", audioTotal.toFixed(1) + "s");
})();
