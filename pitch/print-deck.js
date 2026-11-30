const { chromium } = require("C:/Users/abhis/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright");
const path = require("path");

(async () => {
  const browser = await chromium.launch({
    executablePath: "C:/Users/abhis/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe"
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  const file = "file://" + path.resolve("pitch/autto-pitch.html").split(path.sep).join("/");
  await page.goto(file, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.pdf({
    path: "pitch/AUTTO-pitch-deck.pdf",
    width: "13.333in",
    height: "7.5in",
    printBackground: true,
    margin: { top: "0", right: "0", bottom: "0", left: "0" },
    preferCSSPageSize: false
  });
  await browser.close();
  console.log("pdf written");
})();
