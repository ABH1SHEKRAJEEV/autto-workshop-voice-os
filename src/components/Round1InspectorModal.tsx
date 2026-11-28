"use client";

import React, { useEffect, useState } from "react";
import {
  CheckStampIcon,
  NeckbandMicIcon,
  SparkTerminalIcon,
  UndoRewindIcon,
  UpiShieldIcon
} from "@/components/icons/AuttoIcons";
import { AUTTO_NLU_SYSTEM_PROMPT } from "@/lib/intentParser";

export interface Round1InspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type InspectorTab = "ACTIVITY_2_PROMPT" | "ACTIVITY_3_IMPACT" | "WISPR_PRO_SETUP";

const ACTIVITY_2_PORTAL_READY_TEXT = `Build AUTTO, a single-screen hands-free workshop job-card, vehicle history database, and WhatsApp billing web prototype for Wispr Flow.

Your users and their languages:
Independent two-wheeler, auto-rickshaw, and car mechanics in noisy, grease-heavy Indian garages. With oil-coated hands inside engines, they cannot touch screens or keyboards mid-repair. Wearing Bluetooth neckbands, they speak rapid Hinglish with regional accents (Hindi, Tamil, Malayalam, Marathi plus English slang): "guddi pad" (disc pads), "mobil oil" (engine oil), "klach taar" (clutch cable), "shocker seal" (fork seal), "tapit setting" (valve clearance), and "udhaar" (credit).

The voice flow, step by step:
Place an always-focused Wispr Flow bar at the top that auto-submits after 1.2s of silence with a countdown ring (no Enter key), plus test buttons:
Step 1 (Check-in and recall): For a new bike, the mechanic says, "Gaadi KL 07 CD 4821, customer number 98470 12345, black Pulsar." AUTTO normalizes the plate, saves the WhatsApp number, and indexes "4821". On repeat visits, "Gaadi 4821 check karo" recalls past faults, replaced parts, warnings, and udhaar.
Step 2 (Mid-repair logging): Mechanic says, "4821 mein carburettor jam tha, clean kiya, rear brake shoe 280 rupaye, do spark plug 180 rupaye aur mobil oil 420 daala, agli baar chain sprocket badalna padega." AUTTO logs onto Job Card 4821: faults ("carburettor jam tha"), work ("Carburettor Clean: Rs 180"), parts ("Brake Shoe x1: Rs 280", "Spark Plug x2: Rs 360", "4T Oil x1: Rs 420"), and warnings ("Replace chain sprocket").
Step 3 (Voice undo): "Arre galat, mobil oil 420 nahi 390 karo" updates oil to Rs 390; "4821 mein pichla item hata do" deletes the last item and recalculates.
Step 4 (WhatsApp bill and udhaar): "4821 ka report aur bill WhatsApp karo, 600 UPI aaya baaki udhaar" settles the job, archives it in 4821's history, adds Rs 610 to the Rs 200 prior udhaar (total Rs 810), and builds a WhatsApp report, GST bill, and UPI link.`;

const ACTIVITY_3_PORTAL_READY_TEXT = `Who benefits, and roughly how many:
Two groups see their daily routine change directly. First are independent two-wheeler, auto-rickshaw, and car mechanics running roadside and neighbourhood garages across India. Roughly 5 to 8 lakh small unorganised workshops operate nationwide, employing an estimated 15 to 20 lakh mechanics and apprentices who repair 15 to 25 vehicles daily with grease-coated hands. Second are the 10 crore plus two-wheeler commuters, gig delivery riders, and auto drivers who rely on local garages instead of expensive dealerships.

What changes compared with today:
Today, a mechanic holding an oily wrench inside an engine cannot wash their hands twenty times a day to tap a phone or type English part names. Small items like Rs 40 brake cables, Rs 80 oil top-ups, and partial udhaar (credit) stay in memory or on greasy cardboard slips. At closing time, mechanics spend 30 to 45 minutes guessing what they fitted, small parts go unbilled, credit slips away, and when a bike returns months later, nobody remembers what broke last time or what repair was postponed. With AUTTO and Wispr Flow, the mechanic talks in Hinglish through a basic Bluetooth neckband while working. Every fault, spare part, price fix, and credit entry saves under the vehicle number in real time. Evening guesswork disappears, apprentices log jobs without English typing, and returning bikes recall their past service history by voice. For customers, a vague verbal total becomes a clear WhatsApp repair report, itemized bill, next-service warning, and UPI link with no new app needed.

How you'd know it worked:
We would test AUTTO in a 90-day pilot across 25 neighbourhood garages with three clear targets:
1. Daily hands-free use: At least 75% of vehicles serviced each day get a voice-logged job card and WhatsApp bill without manual typing.
2. Recovered billables and credit: Garages record at least 12% more itemized small parts and labour charges per vehicle than their baseline week, and recover at least 80% of udhaar balances within 14 days via WhatsApp UPI links.
3. Repeat-visit memory and accuracy: Over 90 days, at least 50% of returning vehicles trigger a spoken history recall before work starts, and fewer than 5% of bills need manual edits after customer handoff.

The main risk:
The biggest risk is speech failure and habit drop-off during loud evening rush hours. Air compressors, revving exhausts, honking traffic, and heavy regional accents can cause misheard prices or vehicle digits. If a mechanic has to repeat themselves twice while customers wait, they will switch the tool off and return to memory. Informal shops with patchy mobile data or reluctance to record cash digitally may also hesitate unless voice logging stays visibly faster than paper.`;

export function Round1InspectorModal({
  isOpen,
  onClose
}: Round1InspectorModalProps) {
  const [activeTab, setActiveTab] =
    useState<InspectorTab>("ACTIVITY_2_PROMPT");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Under the Hood Technical Architecture and Round 1 Specs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-pit-slate border border-pit-line rounded-[3px] shadow-card max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-pit-line bg-pit-black">
          <div className="flex items-center gap-2.5">
            <SparkTerminalIcon size={18} className="text-signal-orange" />
            <div>
              <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-ticket-ivory">
                AUTTO | Under the Hood Architecture &amp; Round 1 Specs
              </h2>
              <p className="text-[11px] font-mono text-ticket-grey">
                Live production NLU prompt, security controls &amp; Wispr Flow Pro setup
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded-[2px] text-xs font-mono text-ticket-grey hover:text-ticket-ivory bg-pit-slate border border-pit-line"
          >
            Close [ESC]
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 border-b border-pit-line bg-pit-black text-xs font-mono">
          <button
            type="button"
            onClick={() => setActiveTab("ACTIVITY_2_PROMPT")}
            className={`py-2.5 px-3 text-center border-b-2 transition-colors ${
              activeTab === "ACTIVITY_2_PROMPT"
                ? "border-signal-orange text-signal-orange bg-pit-slate font-bold"
                : "border-transparent text-ticket-grey hover:text-ticket-ivory"
            }`}
          >
            1. Activity 2: Prompt
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("ACTIVITY_3_IMPACT")}
            className={`py-2.5 px-3 text-center border-b-2 transition-colors ${
              activeTab === "ACTIVITY_3_IMPACT"
                ? "border-signal-orange text-signal-orange bg-pit-slate font-bold"
                : "border-transparent text-ticket-grey hover:text-ticket-ivory"
            }`}
          >
            2. Activity 3: Impact
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("WISPR_PRO_SETUP")}
            className={`py-2.5 px-3 text-center border-b-2 transition-colors ${
              activeTab === "WISPR_PRO_SETUP"
                ? "border-signal-orange text-signal-orange bg-pit-slate font-bold"
                : "border-transparent text-ticket-grey hover:text-ticket-ivory"
            }`}
          >
            3. Wispr Flow Pro Setup
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {activeTab === "ACTIVITY_2_PROMPT" && (
            <>
              <div className="p-3.5 rounded-[2px] bg-pit-black border border-pit-line space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold uppercase text-signal-orange">
                    Activity 2 Prototype Prompt Summary
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText("act2-copy", ACTIVITY_2_PORTAL_READY_TEXT)
                    }
                    className="px-2.5 py-1 rounded-[2px] font-mono text-[11px] bg-signal-orange text-pit-black font-bold hover:bg-signal-orange/90"
                  >
                    {copiedKey === "act2-copy" ? "Copied" : "Copy Text"}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-ticket-ivory leading-relaxed bg-pit-slate p-3 rounded-[2px] border border-pit-line">
                  {ACTIVITY_2_PORTAL_READY_TEXT}
                </pre>
              </div>

              <div className="p-3.5 rounded-[2px] bg-pit-black border border-pit-line space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold uppercase text-signal-emerald">
                    Live Production NLU System Prompt (src/lib/intentParser.ts)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText("sys-prompt", AUTTO_NLU_SYSTEM_PROMPT)
                    }
                    className="px-2.5 py-1 rounded-[2px] font-mono text-[11px] bg-pit-elevated text-ticket-ivory border border-pit-line hover:bg-pit-muted"
                  >
                    {copiedKey === "sys-prompt" ? "Copied" : "Copy System Prompt"}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-mono text-[11px] text-ticket-grey leading-relaxed bg-pit-slate p-3 rounded-[2px] border border-pit-line">
                  {AUTTO_NLU_SYSTEM_PROMPT}
                </pre>
              </div>
            </>
          )}

          {activeTab === "ACTIVITY_3_IMPACT" && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-[2px] bg-pit-black border border-pit-line space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold uppercase text-signal-orange">
                    Activity 3 Audited Impact Submission (446 Words)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText("act3-copy", ACTIVITY_3_PORTAL_READY_TEXT)
                    }
                    className="px-2.5 py-1 rounded-[2px] font-mono text-[11px] bg-signal-orange text-pit-black font-bold hover:bg-signal-orange/90"
                  >
                    {copiedKey === "act3-copy" ? "Copied" : "Copy Impact Text"}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-ticket-ivory leading-relaxed bg-pit-slate p-3 rounded-[2px] border border-pit-line">
                  {ACTIVITY_3_PORTAL_READY_TEXT}
                </pre>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono">
                <div className="p-3 rounded-[2px] bg-pit-black border border-pit-line">
                  <span className="block text-[10px] text-ticket-grey uppercase">
                    Hands-Free Commit
                  </span>
                  <strong className="text-sm text-signal-emerald">
                    2.8s Auto-Commit
                  </strong>
                </div>
                <div className="p-3 rounded-[2px] bg-pit-black border border-pit-line">
                  <span className="block text-[10px] text-ticket-grey uppercase">
                    Workshop Slang Coverage
                  </span>
                  <strong className="text-sm text-signal-orange">
                    26 SKUs / 160+ Aliases
                  </strong>
                </div>
                <div className="p-3 rounded-[2px] bg-pit-black border border-pit-line">
                  <span className="block text-[10px] text-ticket-grey uppercase">
                    Billing Math Engine
                  </span>
                  <strong className="text-sm text-ticket-ivory">
                    100% Deterministic
                  </strong>
                </div>
              </div>
            </div>
          )}

          {activeTab === "WISPR_PRO_SETUP" && (
            <div className="space-y-3 font-mono">
              <div className="p-3.5 rounded-[2px] bg-pit-black border border-signal-orange/40 space-y-2">
                <div className="flex items-center gap-2 text-signal-orange font-bold">
                  <NeckbandMicIcon size={16} />
                  <span>1. How AUTTO Proves Dictation Happened</span>
                </div>
                <p className="text-ticket-ivory font-sans text-xs leading-relaxed">
                  Wispr Flow has no public API. It types into whatever field holds
                  focus, so AUTTO integrates at the dictation contract: the voice bar
                  stays focused and the 2.8s silence ring submits with no Enter key. The Round 1 spec asked for 1.2s; real use cut people off mid-thought, so the shipped default is longer.
                  Instead of a hardcoded badge, the console measures the input itself.
                </p>
                <ul className="list-disc list-inside space-y-1 text-ticket-ivory font-sans text-xs">
                  <li>
                    <strong className="text-signal-emerald">OS dictation burst</strong>:
                    text arrives with 0 or 1 physical keystrokes and 8+ characters in one
                    insertion. Clipboard and accessibility injection both qualify.
                  </li>
                  <li>
                    <strong className="text-ticket-ivory">Manual keyboard input</strong>:
                    2 or more physical keystrokes were counted by onKeyDown.
                  </li>
                  <li>
                    <strong className="text-signal-orange">Browser mic</strong>: Chrome or
                    Edge Recognition API, locked to en-IN so Hinglish stays in Latin script.
                  </li>
                </ul>
                <p className="text-[11px] text-ticket-grey font-sans">
                  Every command shows a live telemetry line: source, keystroke count,
                  burst characters, word count and server latency.
                </p>
              </div>

              <div className="p-3.5 rounded-[2px] bg-pit-black border border-signal-orange/40 space-y-2">
                <div className="flex items-center gap-2 text-signal-orange font-bold">
                  <NeckbandMicIcon size={16} />
                  <span>2. Import the Workshop Vocabulary Pack</span>
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-ticket-ivory font-sans text-xs">
                  <li>
                    Open <strong>Wispr Flow</strong>, go to <strong>Dictionary</strong>, and
                    use <strong>Import</strong> (Mac or Windows desktop only).
                  </li>
                  <li>
                    Import <code className="font-mono text-signal-orange">wispr-flow-dictionary.csv</code>.
                    It is headerless and one entry per line in Flow's
                    misspelling,correction order (19 correction rows plus 3 single-term
                    vocabulary rows), so Hinglish shop terms land without English autocorrect drift.
                  </li>
                  <li>
                    Optional: import <code className="font-mono text-signal-orange">wispr-flow-snippets.json</code>{" "}
                    as Snippets, where each trigger phrase expands into a full job-card sentence.
                  </li>
                  <li>
                    Map the Bluetooth neckband play/call button to Flow&apos;s hands-free
                    toggle, then dictate into the focused AUTTO bar.
                  </li>
                </ol>
                <p className="text-[11px] text-ticket-grey font-sans">
                  Both files are reference packs you import yourself. AUTTO does not call
                  a Flow API, because none exists.
                </p>
              </div>

              <div className="p-3.5 rounded-[2px] bg-pit-black border border-pit-line space-y-2">
                <div className="flex items-center gap-2 text-signal-emerald font-bold">
                  <UndoRewindIcon size={16} />
                  <span>3. Command Mode Corrections via Edit Last</span>
                </div>
                <p className="text-ticket-ivory font-sans text-xs leading-relaxed">
                  Select a logged utterance with <strong>Edit Last</strong>. AUTTO reloads
                  the last sentence, pauses the silence commit and highlights the text, so
                  you can invoke Flow Command Mode, say
                  {" "}<code className="font-mono text-signal-orange">change 420 to 390</code>{" "}
                  and press Enter to resubmit the corrected sentence.
                </p>
              </div>

              <div className="p-3.5 rounded-[2px] bg-pit-black border border-pit-line flex items-center justify-between">
                <div className="flex items-center gap-2 text-signal-emerald">
                  <UpiShieldIcon size={16} />
                  <span>
                    LOX-01 to LOX-05 &amp; PAT-01 to PAT-05 Controls Active
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-ticket-ivory">
                  <CheckStampIcon size={14} className="text-signal-emerald" />
                  <span>Configured</span>
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}