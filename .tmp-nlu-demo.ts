import { parseWorkshopVoiceCommand, parseVoiceUtteranceDeterministically } from "./src/lib/intentParser";

const lines = [
  "4821 mein carburettor jam tha, clean kiya, rear brake shoe 280 rupaye, do spark plug 180 rupaye aur mobil oil 420 daala, agli baar chain sprocket badalna padega",
  "4821 mein guddi pad 340 rupaye aur silencer welding 250 daala",
  "Arre galat, mobil oil 420 nahi 390 karo",
  "4821 ka report aur bill WhatsApp karo, 600 UPI aaya baaki udhaar"
];

(async () => {
  for (const line of lines) {
    const g = await parseWorkshopVoiceCommand(line);
    const d = parseVoiceUtteranceDeterministically(line);
    const fmt = (p: any) =>
      p.itemsToAdd.map((i: any) => `${i.rawSpokenTerm} x${i.quantity} @${i.spokenUnitPriceInr}`).join(" | ") || "-";
    console.log(`\n[${g.engineUsed} ${g.latencyMs}ms] ${line.slice(0, 55)}`);
    console.log("  groq:", fmt(g.parsed), "| action", g.parsed.action);
    console.log("  det :", fmt(d), "| action", d.action);
  }
})();
