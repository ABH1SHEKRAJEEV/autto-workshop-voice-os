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
  const events = [];
  const mark = (name, extra = {}) => {
    events.push({ name, at: Math.round((Date.now() - t0) / 100) / 10, ...extra });
  };

  await page.goto("https://auttolab.vercel.app", { waitUntil: "networkidle" });
  mark("landing");
  await sleep(4500);
  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });
  await sleep(1500);
  mark("app");

  const input = page.getByLabel("Hands-Free Voice Dictation Stream");
  for (let i = 0; i < STEPS.length; i += 1) {
    await input.click();
    await input.type(STEPS[i], { delay: 6 });
    mark(`typed${i + 1}`);
    await input.press("Enter");
    mark(`submit${i + 1}`);
    await sleep(5200);
    const body = await page.locator("body").innerText();
    const reply = (body.split("SPOKEN REPLY")[1] || "").split("Edit Last")[0].trim();
    mark(`readback${i + 1}`, { readback: reply.slice(0, 400) });
    await sleep(400);
  }

  await page.getByRole("button", { name: /WhatsApp/i }).first().click().catch(() => {});
  mark("receipt");
  await sleep(4500);
  mark("end");

  fs.writeFileSync("pitch/video-raw/timeline-raw.json", JSON.stringify({ events }, null, 2));
  const video = page.video();
  await page.close();
  await context.close();
  await sleep(1500);
  const saved = await video.path();
  fs.copyFileSync(saved, "pitch/video-raw/autto-demo-raw.webm");
  console.log("recorded", events[events.length - 1].at + "s");
  await browser.close();
})();
