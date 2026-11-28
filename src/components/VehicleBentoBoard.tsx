"use client";

import React from "react";
import {
  AdvisoryHazardIcon,
  CheckStampIcon,
  EngineBayIcon,
  HistoryClockIcon,
  SpeakerReadbackIcon,
  UndoRewindIcon,
  UpiShieldIcon,
  WhatsAppTicketIcon,
  WrenchSpannerIcon
} from "@/components/icons/AuttoIcons";
import { RtoNumberPlate } from "@/components/RtoNumberPlate";
import {
  JobCard,
  VehicleRecord,
  WhatsAppDispatchRecord
} from "@/types/autto";

export interface VehicleBentoBoardProps {
  vehicle: VehicleRecord;
  jobCard: JobCard;
  latestDispatch: WhatsAppDispatchRecord | null;
  isBusy: boolean;
  onTriggerVoicePhrase: (utterance: string) => Promise<void>;
  onOpenWhatsAppDrawer: () => void;
  onDispatchLiveWhatsApp: () => Promise<void>;
}

export function VehicleBentoBoard({
  vehicle,
  jobCard,
  latestDispatch,
  isBusy,
  onTriggerVoicePhrase,
  onOpenWhatsAppDrawer,
  onDispatchLiveWhatsApp
}: VehicleBentoBoardProps) {
  const isCompleted = jobCard.status === "COMPLETED_SENT";

  const hasDiagnosis =
    jobCard.reportedSymptoms.length > 0 ||
    jobCard.diagnosticFindings.length > 0;
  const hasPartsLogged = jobCard.lineItems.length > 0;
  const hasAdvisory = jobCard.advisoriesForNextVisit.length > 0;

  return (
    <div className="space-y-4">
      {/* Active Job Card Identity & Completion Progress Strip */}
      <div className="bg-pit-slate/95 border border-pit-line rounded-[3px] p-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex flex-wrap items-center gap-3">
            <RtoNumberPlate
              plateDisplay={vehicle.vehicleRegDisplay}
              category={vehicle.vehicleCategory}
              size="md"
            />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-ticket-ivory tracking-tight">
                  {vehicle.makeModel}
                </h2>
                <span className="px-2 py-0.5 rounded-[2px] text-[11px] font-mono bg-pit-black text-ticket-grey border border-pit-line">
                  Callout #{vehicle.shortCode}
                </span>
              </div>
              <p className="text-xs text-ticket-grey mt-0.5">
                Owner:{" "}
                <strong className="text-ticket-ivory font-medium">
                  {vehicle.customerName}
                </strong>{" "}
                · WhatsApp:{" "}
                <strong className="font-mono text-signal-emerald tabular-nums">
                  {vehicle.customerPhoneDisplay}
                </strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {isCompleted ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] text-xs font-mono font-bold uppercase tracking-wider border-2 border-signal-emerald text-signal-emerald bg-signal-emeraldDim -rotate-1 animate-stampLock">
                <CheckStampIcon size={14} />
                <span>Settled &amp; Sent</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] text-xs font-mono uppercase bg-signal-amberDim text-signal-amber border border-signal-amber/40">
                <EngineBayIcon size={14} />
                <span>On the Lift ({jobCard.completionPercent}%)</span>
              </span>
            )}

            <button
              type="button"
              onClick={onOpenWhatsAppDrawer}
              className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] text-xs font-mono font-semibold bg-pit-elevated hover:bg-pit-muted text-ticket-ivory border border-pit-line transition-colors"
            >
              <WhatsAppTicketIcon size={14} className="text-signal-emerald" />
              <span>Customer Bill &amp; QR</span>
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-1.5 bg-pit-black rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              isCompleted ? "bg-signal-emerald" : "bg-signal-orange"
            }`}
            style={{ width: `${jobCard.completionPercent}%` }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-2.5 text-[11px] font-mono">
          <div className="px-2 py-1 rounded-[2px] border border-signal-emerald/35 bg-signal-emeraldDim text-signal-emerald">
            1. Checked In
          </div>
          <div
            className={`px-2 py-1 rounded-[2px] border ${
              hasDiagnosis
                ? "border-signal-emerald/35 bg-signal-emeraldDim text-signal-emerald"
                : "border-pit-line bg-pit-black text-ticket-dim"
            }`}
          >
            2. Faults Logged
          </div>
          <div
            className={`px-2 py-1 rounded-[2px] border ${
              hasPartsLogged
                ? "border-signal-emerald/35 bg-signal-emeraldDim text-signal-emerald"
                : "border-pit-line bg-pit-black text-ticket-dim"
            }`}
          >
            3. Parts Billed
          </div>
          <div
            className={`px-2 py-1 rounded-[2px] border ${
              hasAdvisory
                ? "border-signal-emerald/35 bg-signal-emeraldDim text-signal-emerald"
                : "border-pit-line bg-pit-black text-ticket-dim"
            }`}
          >
            4. Next-Visit Note
          </div>
          <div
            className={`px-2 py-1 rounded-[2px] border ${
              isCompleted
                ? "border-signal-emerald/45 bg-signal-emeraldDim text-signal-emerald font-bold"
                : "border-signal-orange/40 bg-signal-orangeDim text-signal-orange"
            }`}
          >
            5. {isCompleted ? "WhatsApp Sent" : "Ready to Bill"}
          </div>
        </div>
      </div>

      {/* Asymmetric 12-Column Shop Floor Bento Board */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN (5 Cols): Service Memory + Live Inspection Report */}
        <div className="lg:col-span-5 space-y-4">
          {/* Card 1: Past Vehicle History */}
          <article className="bg-pit-slate/95 border border-pit-line rounded-[3px] p-4 shadow-card">
            <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-pit-line">
              <div className="flex items-center gap-2">
                <HistoryClockIcon size={18} className="text-signal-orange" />
                <div>
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-ticket-ivory">
                    Previous Visits · #{vehicle.shortCode}
                  </h3>
                  <p className="text-[11px] text-ticket-grey">
                    Say &ldquo;Gaadi {vehicle.shortCode} check karo&rdquo; to hear history
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isBusy}
                onClick={() =>
                  onTriggerVoicePhrase(`Gaadi ${vehicle.shortCode} check karo`)
                }
                className="no-print inline-flex items-center gap-1 px-2 py-1 rounded-[2px] text-[11px] font-mono bg-pit-black hover:bg-pit-elevated text-signal-orange border border-signal-orange/35 transition-colors"
              >
                <SpeakerReadbackIcon size={12} />
                <span>Read Aloud</span>
              </button>
            </div>

            {vehicle.pastServiceHistory.length === 0 ? (
              <div className="p-3 rounded-[2px] bg-pit-black border border-pit-line text-xs text-ticket-grey">
                First visit on record for {vehicle.vehicleRegDisplay}. Closing
                this job saves the full diagnostic sheet for next time.
              </div>
            ) : (
              <div className="space-y-3">
                {vehicle.pastServiceHistory.slice(0, 2).map((visit, idx) => (
                  <div
                    key={visit.visitId}
                    className="p-3 rounded-[2px] bg-pit-black border border-pit-line space-y-2"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono text-ticket-grey border-b border-pit-line pb-1.5">
                      <span>
                        Visit #{vehicle.pastServiceHistory.length - idx} ·{" "}
                        {new Date(visit.visitDateIso).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric"
                        })}
                      </span>
                      <span className="text-ticket-ivory tabular-nums">
                        Rs {visit.totalBillInr}
                      </span>
                    </div>

                    <div>
                      <span className="block text-[10px] font-mono uppercase text-signal-crimson">
                        What Went Wrong
                      </span>
                      <ul className="mt-0.5 space-y-0.5 text-xs text-ticket-ivory">
                        {visit.whatWentWrong.map((issue, i) => (
                          <li key={i}>- {issue}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <span className="block text-[10px] font-mono uppercase text-signal-emerald">
                        Replaced &amp; Repaired
                      </span>
                      <ul className="mt-0.5 space-y-0.5 text-xs text-ticket-grey">
                        {visit.whatWasFixedAndPartsReplaced.map((fix, i) => (
                          <li key={i}>- {fix}</li>
                        ))}
                      </ul>
                    </div>

                    {visit.advisoriesLoggedForNextVisit.length > 0 && (
                      <div className="p-2 rounded-[2px] bg-signal-amberDim border border-signal-amber/40">
                        <span className="block text-[10px] font-mono font-bold uppercase text-signal-amber">
                          Carry-Forward Warning
                        </span>
                        <ul className="mt-0.5 space-y-0.5 text-xs text-ticket-ivory font-medium">
                          {visit.advisoriesLoggedForNextVisit.map((adv, i) => (
                            <li key={i}>- {adv}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </article>

          {/* Card 2: Today's Inspection & Diagnostic Sheet */}
          <article className="bg-pit-slate/95 border border-pit-line rounded-[3px] p-4 shadow-card space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-pit-line">
              <div className="flex items-center gap-2">
                <EngineBayIcon size={18} className="text-signal-emerald" />
                <div>
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-ticket-ivory">
                    Today&apos;s Diagnostic Sheet
                  </h3>
                  <p className="text-[11px] text-ticket-grey">
                    Captured live while turning the wrench
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-mono text-ticket-dim">
                {jobCard.jobId}
              </span>
            </div>

            <div className="p-3 rounded-[2px] bg-pit-black border border-pit-line">
              <span className="block text-[10px] font-mono uppercase text-ticket-grey mb-1">
                Reported Faults
              </span>
              {jobCard.reportedSymptoms.length === 0 ? (
                <p className="text-xs text-ticket-dim">
                  Say what is wrong, e.g. &ldquo;{vehicle.shortCode} mein carburettor jam tha&rdquo;
                </p>
              ) : (
                <ul className="space-y-1 text-xs text-ticket-ivory">
                  {jobCard.reportedSymptoms.map((symptom, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <span className="text-signal-orange font-mono">*</span>
                      <span>{symptom}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="p-3 rounded-[2px] bg-pit-black border border-pit-line">
              <span className="block text-[10px] font-mono uppercase text-signal-emerald mb-1">
                Work Completed
              </span>
              {jobCard.diagnosticFindings.length === 0 ? (
                <p className="text-xs text-ticket-dim">
                  No inspection work logged yet.
                </p>
              ) : (
                <ul className="space-y-1 text-xs text-ticket-ivory">
                  {jobCard.diagnosticFindings.map((finding, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <span className="text-signal-emerald font-mono">+</span>
                      <span>{finding}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="p-3 rounded-[2px] bg-signal-amberDim border border-signal-amber/40">
              <div className="flex items-center gap-1.5 mb-1">
                <AdvisoryHazardIcon size={14} className="text-signal-amber" />
                <span className="text-[10px] font-mono font-bold uppercase text-signal-amber">
                  Warning for Next Service
                </span>
              </div>
              {jobCard.advisoriesForNextVisit.length === 0 ? (
                <p className="text-xs text-ticket-grey">
                  Say &ldquo;agli baar chain sprocket badalna padega&rdquo; to save a reminder.
                </p>
              ) : (
                <ul className="space-y-1 text-xs text-ticket-ivory font-medium">
                  {jobCard.advisoriesForNextVisit.map((advisory, index) => (
                    <li key={index}>- {advisory}</li>
                  ))}
                </ul>
              )}
            </div>
          </article>
        </div>

        {/* RIGHT COLUMN (7 Cols): Job Card Bill & WhatsApp Settlement */}
        <div className="lg:col-span-7 space-y-4">
          {/* Card 3: Itemized Spare Parts & Labour Ticket */}
          <article className="bg-pit-slate/95 border border-pit-line rounded-[3px] p-4 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-pit-line">
              <div className="flex items-center gap-2">
                <WrenchSpannerIcon size={18} className="text-signal-orange" />
                <div>
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-ticket-ivory">
                    Parts &amp; Labour Job Card
                  </h3>
                  <p className="text-[11px] text-ticket-grey">
                    Exact HSN tax split · All rupee totals calculated deterministically
                  </p>
                </div>
              </div>

              {jobCard.lineItems.length > 0 && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    onTriggerVoicePhrase(
                      `${vehicle.shortCode} mein pichla item hata do`
                    )
                  }
                  className="no-print inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-xs font-mono text-signal-crimson bg-signal-crimsonDim hover:bg-signal-crimson/20 border border-signal-crimson/40 transition-colors"
                >
                  <UndoRewindIcon size={13} />
                  <span>Undo Last Entry</span>
                </button>
              )}
            </div>

            {jobCard.lineItems.length === 0 ? (
              <div className="p-6 text-center rounded-[2px] bg-pit-black border border-pit-line">
                <p className="text-sm text-ticket-ivory font-medium">
                  Job card is empty for #{vehicle.shortCode}.
                </p>
                <p className="text-xs font-mono text-ticket-grey mt-1">
                  Speak parts as you fit them: &ldquo;{vehicle.shortCode} mein rear brake shoe 280 aur mobil oil 420 daala&rdquo;
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-pit-line text-[10px] font-mono uppercase text-ticket-grey bg-pit-black">
                      <th className="py-2.5 px-3">Part / Labour</th>
                      <th className="py-2.5 px-2 text-center">Qty</th>
                      <th className="py-2.5 px-2">HSN</th>
                      <th className="py-2.5 px-2 text-right">GST Incl.</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-pit-line text-xs">
                    {jobCard.lineItems.map((item) => (
                      <tr
                        key={item.itemId}
                        className="hover:bg-pit-elevated/60 transition-colors"
                      >
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-ticket-ivory">
                            {item.canonicalName}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] font-mono text-ticket-grey">
                            <span>Said: &ldquo;{item.spokenTerm}&rdquo;</span>
                            {item.isAdHocFallback ? (
                              <span className="px-1.5 py-0.5 rounded-[2px] bg-signal-amberDim text-signal-amber border border-signal-amber/30 text-[10px]">
                                Custom Entry
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded-[2px] bg-signal-emeraldDim text-signal-emerald border border-signal-emerald/30 text-[10px]">
                                Catalog Match
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 font-mono text-center text-ticket-ivory tabular-nums">
                          x{item.quantity}
                        </td>
                        <td className="py-2.5 px-2 font-mono text-ticket-grey tabular-nums">
                          <div>{item.hsnSacCode}</div>
                          <div className="text-[10px] text-ticket-dim">
                            {item.gstRatePercent}%
                          </div>
                        </td>
                        <td className="py-2.5 px-2 font-mono text-right text-ticket-grey tabular-nums">
                          Rs {item.gstAmountInr.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-right text-ticket-ivory tabular-nums">
                          Rs {item.lineTotalInr.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Physical Receipt Double-Rule Totals */}
            <div className="mt-4 pt-3 border-t-2 border-double border-pit-muted grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-2.5 rounded-[2px] bg-pit-black border border-pit-line">
                <span className="block text-[10px] font-mono uppercase text-ticket-grey">
                  Taxable Base
                </span>
                <span className="text-sm font-mono font-semibold text-ticket-ivory tabular-nums">
                  Rs {jobCard.subtotalTaxableInr.toFixed(2)}
                </span>
              </div>

              <div className="p-2.5 rounded-[2px] bg-pit-black border border-pit-line">
                <span className="block text-[10px] font-mono uppercase text-ticket-grey">
                  GST Included
                </span>
                <span className="text-sm font-mono font-semibold text-ticket-ivory tabular-nums">
                  Rs {jobCard.totalGstInr.toFixed(2)}
                </span>
              </div>

              <div className="p-2.5 rounded-[2px] bg-pit-black border border-signal-orange/50">
                <span className="block text-[10px] font-mono uppercase text-signal-orange">
                  Job Total
                </span>
                <span className="text-base font-mono font-bold text-ticket-ivory tabular-nums">
                  Rs {jobCard.grandTotalInr.toFixed(2)}
                </span>
              </div>

              <div className="p-2.5 rounded-[2px] bg-pit-black border border-signal-amber/50">
                <span className="block text-[10px] font-mono uppercase text-signal-amber">
                  Total Udhaar
                </span>
                <span className="text-base font-mono font-bold text-signal-amber tabular-nums">
                  Rs {vehicle.totalCumulativeUdhaarInr.toFixed(2)}
                </span>
              </div>
            </div>
          </article>

          {/* Card 4: Customer WhatsApp & Udhaar Settlement Dock */}
          <article className="bg-pit-slate/95 border border-pit-line rounded-[3px] p-4 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-pit-line">
              <div className="flex items-center gap-2">
                <WhatsAppTicketIcon size={18} className="text-signal-emerald" />
                <div>
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-ticket-ivory">
                    WhatsApp Report &amp; Payment
                  </h3>
                  <p className="text-[11px] text-ticket-grey">
                    Sends diagnostic report, bill &amp; UPI QR to{" "}
                    <strong className="font-mono text-ticket-ivory tabular-nums">
                      {vehicle.customerPhoneDisplay}
                    </strong>
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] text-[10px] font-mono bg-signal-emeraldDim text-signal-emerald border border-signal-emerald/30">
                <UpiShieldIcon size={12} />
                <span>Verified Shop UPI</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-3 text-xs font-mono">
              <div className="p-2.5 rounded-[2px] bg-pit-black border border-pit-line">
                <span className="block text-[10px] text-ticket-grey">
                  Paid Now
                </span>
                <strong className="text-sm text-signal-emerald tabular-nums">
                  Rs {jobCard.amountPaidInr.toFixed(2)} ({jobCard.paymentMode})
                </strong>
              </div>
              <div className="p-2.5 rounded-[2px] bg-pit-black border border-pit-line">
                <span className="block text-[10px] text-ticket-grey">
                  Added to Udhaar
                </span>
                <strong className="text-sm text-signal-amber tabular-nums">
                  Rs {jobCard.udhaarLoggedThisJobInr.toFixed(2)}
                </strong>
              </div>
              <div className="p-2.5 rounded-[2px] bg-pit-black border border-pit-line">
                <span className="block text-[10px] text-ticket-grey">
                  WhatsApp Ticket
                </span>
                <strong className="text-sm text-ticket-ivory">
                  {latestDispatch ? "Sent to Customer" : "Ready to Send"}
                </strong>
              </div>
            </div>

            <div className="no-print flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={onDispatchLiveWhatsApp}
                className="flex-1 min-w-[220px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[2px] text-xs font-mono font-bold uppercase tracking-wider bg-signal-emerald text-pit-black hover:bg-signal-emerald/90 disabled:opacity-45 transition-colors"
              >
                <WhatsAppTicketIcon size={16} />
                <span>Send Report &amp; Bill to WhatsApp</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() =>
                  onTriggerVoicePhrase(
                    `${vehicle.shortCode} ka report aur bill WhatsApp karo, 600 UPI aaya baaki udhaar`
                  )
                }
                className="px-3.5 py-2.5 rounded-[2px] text-xs font-mono font-semibold bg-pit-black hover:bg-pit-elevated text-signal-orange border border-signal-orange/40 transition-colors"
              >
                Settle Rs 600 UPI + Udhaar
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}