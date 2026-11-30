const { chromium } = require("C:/Users/abhis/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright");
const path = require("path");

(async () => {
  const b = await chromium.launch({ executablePath: "C:/Users/abhis/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe" });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto("file://" + path.resolve("pitch/autto-pitch.html").split(path.sep).join("/"));
  await p.evaluate(() => document.fonts.ready);
  const report = await p.evaluate(() => {
    return Array.from(document.querySelectorAll(".slide")).map((s, i) => {
      const box = s.getBoundingClientRect();
      const overflowing = Array.from(s.querySelectorAll("*")).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.bottom > box.bottom + 1 || r.right > box.right + 1;
      }).map((el) => el.tagName + "." + (el.className || "").toString().slice(0, 24));
      return { slide: i + 1, h: Math.round(box.height), overflowing: overflowing.slice(0, 4) };
    });
  });
  console.log(JSON.stringify(report, null, 0));
  await b.close();
})();
