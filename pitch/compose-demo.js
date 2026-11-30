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
  ["n1", "A garage counter in Trivandrum. His hands are covered in grease, so he never touches the screen."],
  ["n2", "He opens a bay by voice."],
  ["n3", "Then the repair, as one sentence."],
  ["n4", "He corrects himself out loud."],
  ["n5", "Then the money, and a receipt on WhatsApp."],
  ["n6", "One command, no keys, and a local Hindi voice if the cloud is gone."]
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

  // Audio follows the real recording, so every readback lands under the screen
  // moment that produced it and is allowed to finish its sentence.
  const plan = [];
  let free = 0;
  const add = (file, at, gap = 0.3) => {
    const seconds = dur(file);
    const startAt = Math.max(at, free + gap);
    plan.push({ file, at: startAt, duration: seconds });
    free = startAt + seconds;
    return startAt;
  };

  add(n.n1.file, 0.6);
  for (let i = 0; i < reads.length; i += 1) {
    const spoken = add(reads[i], ev["submit" + (i + 1)].at + 0.9, 0.35);
    void spoken;
    const nextNarr = [null, n.n2.file, n.n3.file, n.n4.file, n.n5.file][i + 1];
    if (nextNarr) add(nextNarr, free + 0.4, 0.4);
  }
  add(n.n6.file, free + 0.6, 0.4);
  const audioTotal = free + 0.9;
  const videoTotal = dur("pitch/video-raw/autto-demo-raw.webm");

  const trim = "";
  const concat = "";
  const fig = (() => {
    const src = fs.existsSync("pitch/audio/title.png") ? "pitch/audio/title.png" : null;
    return src;
  })();

  const inputs = ["-i", "pitch/video-raw/autto-demo-raw.webm"];
  if (fig) inputs.push("-loop", "1", "-t", "2", "-i", fig);
  for (const p of plan) inputs.push("-i", p.file);

  const chains = [];
  if (fig) chains.push(`[1:v]scale=1280:720,setsar=1[tc]`, `[0:v]scale=1280:720,setsar=1[mainv]`, `[tc][mainv]concat=n=2:v=1:a=0[vcat]`);
  const baseLabel = fig ? "vcat" : "0:v";
  // Stretch the capture to the audio instead of freezing on the last frame.
  const factor = Math.max(1, audioTotal / videoTotal);
  chains.push(`[${baseLabel}]setpts=PTS*${factor.toFixed(3)},tpad=stop_mode=clone:stop_duration=0.6,fps=30,format=yuv420p[vout]`);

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
