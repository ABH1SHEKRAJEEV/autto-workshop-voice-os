// Drives the real app and records the screen. No microphone: every command is
// typed into the same field Wispr Flow fills, so the recording can be replayed
// exactly. Readback audio is muxed afterwards from the app's own TTS endpoint,
// which keeps the Hindi in the video byte-identical to what the shop hears.
const { chromium } = require("C:/Users/abhis/AppData/Local/Temp/pwdeck/node_modules/playwright");
const fs = require("fs");

const STEPS = [
  "Gaadi KL-07-CD-4821 check karo",
  "4821 mein carburettor jam tha, clean kiya, rear brake shoe 280 rupaye, do spark plug 180 rupaye aur mobil oil 420 daala, agli baar chain sprocket badalna padega",
  "Arre galat, mobil oil 420 nahi 390 karo",
  "4821 ka report aur bill WhatsApp karo, 600 UPI aaya baaki udhaar"
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync("pitch/video-raw", { recursive: true });
  const browser = await chromium.launch({ args: ["--force-device-scale-factor=1"] });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: "pitch/video-raw", size: { width: 1280, height: 720 } }
  });
  const page = await context.newPage();
  const t0 = Date.now();
  const at = () => Math.round((Date.now() - t0) / 100) / 10;
  const log = { events: [] };
  const mark = (name, extra = {}) => {
    log.events.push({ name, at: at(), ...extra });
    console.log(name, at() + "s");
  };

  page.on("console", () => {});
  await page.goto("https://auttolab.vercel.app", { waitUntil: "networkidle" });
  mark("landing");
  await sleep(8000);

  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });
  await sleep(2500);
  mark("app");

  const input = page.getByLabel("Hands-Free Voice Dictation Stream");

  for (let i = 0; i < STEPS.length; i += 1) {
    const before = await page.locator("body").innerText();
    await input.click();
    await input.type(STEPS[i], { delay: 18 });
    mark(`typed${i + 1}`);
    await sleep(400);
    await input.press("Enter");
    mark(`submit${i + 1}`);

    // The app disables the field while it speaks. That is the only reliable
    // clock: wait for speech to start, then for it to finish.
    let spoke = false;
    for (let guard = 0; guard < 80; guard += 1) {
      if (await input.isDisabled().catch(() => false)) { spoke = true; break; }
      await sleep(150);
    }
    mark(`speakingStart${i + 1}`, { spoke });
    for (let guard = 0; guard < 240; guard += 1) {
      if (!(await input.isDisabled().catch(() => false))) break;
      await sleep(150);
    }
    mark(`speakingEnd${i + 1}`);

    const after = await page.locator("body").innerText();
    const reply = after.split("SPOKEN REPLY")[1] || "";
    log.events[log.events.length - 1].readback = reply.split("Edit Last")[0].trim().slice(0, 400);
    await sleep(900);
  }

  // Show the customer-facing moment: the receipt with the real QR.
  await page.getByRole("button", { name: /WhatsApp/i }).first().click().catch(() => {});
  mark("receipt");
  await sleep(14000);
  mark("end");

  fs.writeFileSync("pitch/video-raw/timeline-raw.json", JSON.stringify(log, null, 2));
  const video = page.video();
  await page.close();
  await context.close();
  await new Promise((r) => setTimeout(r, 1500));
  const saved = await video.path();
  const target = "pitch/video-raw/autto-demo-raw.webm";
  fs.copyFileSync(saved, target);
  console.log("video:", "pitch/video-raw/autto-demo-raw.webm");
  await browser.close();
})();
