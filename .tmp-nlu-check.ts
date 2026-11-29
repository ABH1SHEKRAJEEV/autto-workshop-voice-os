import { parseWorkshopVoiceCommand } from "./src/lib/intentParser";

(async () => {
  const r = await parseWorkshopVoiceCommand(
    "gaadi KL-07-CD-4821 check karo, 4821 mein carburador ka problem tha, rear brake shoe 280 rupaye aur do spark plug 180 rupaye daala"
  );
  console.log("engine:", r.engineUsed, "latency:", r.latencyMs);
  console.log(JSON.stringify(r.parsed).slice(0, 800));
})();
