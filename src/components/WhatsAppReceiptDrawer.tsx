"use client";

import React, { useEffect, useMemo } from "react";
import {
  CheckStampIcon,
  UpiShieldIcon,
  WhatsAppTicketIcon
} from "@/components/icons/AuttoIcons";
import {
  buildLockedUpiPaymentPayload,
  generateUpiQrSvg
} from "@/lib/upiGenerator";
import {
  JobCard,
  VehicleRecord,
  WhatsAppDispatchRecord
} from "@/types/autto";

export interface WhatsAppReceiptDrawerProps {
  isOpen: boolean;
  workshopName: string;
  vehicle: VehicleRecord;
  jobCard: JobCard;
  latestDispatch: WhatsAppDispatchRecord | null;
  merchantVpa: string;
  merchantName: string;
  onClose: () => void;
  onTriggerLiveDispatch: () => Promise<void>;
}

export function WhatsAppReceiptDrawer({
  isOpen,
  workshopName,
  vehicle,
  jobCard,
  latestDispatch,
  merchantVpa,
  merchantName,
  onClose,
  onTriggerLiveDispatch
}: WhatsAppReceiptDrawerProps) {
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

  // A paid job owes nothing. Falling back to the grand total put a payable QR
  // on a receipt that was already settled, which invites a double payment.
  const amountDueForUpi = Math.max(0, jobCard.udhaarLoggedThisJobInr);

  const upiPayload = useMemo(
    () =>
      buildLockedUpiPaymentPayload({
        amountInr: amountDueForUpi,
        vehicleRegDisplay: vehicle.vehicleRegDisplay,
        jobId: jobCard.jobId,
        serverMerchantVpa: merchantVpa || latestDispatch?.merchantVpaLocked,
        serverMerchantName: merchantName
      }),
    [
      amountDueForUpi,
      vehicle.vehicleRegDisplay,
      jobCard.jobId,
      latestDispatch?.merchantVpaLocked,
      merchantVpa,
      merchantName
    ]
  );

  const qrSvg = useMemo(
    () => generateUpiQrSvg(upiPayload.upiUri),
    [upiPayload.upiUri]
  );

  if (!isOpen) return null;

  const formattedMessage =
    latestDispatch?.formattedWhatsAppMessage ||
    [
      `*${workshopName} - Digital Job Card & Diagnostic Report*`,
      `Vehicle: *${vehicle.vehicleRegDisplay}* (${vehicle.makeModel})`,
      `Customer: ${vehicle.customerName}`,
      ``,
      `*1. Diagnostic Findings:*`,
      ...jobCard.reportedSymptoms.map((s) => `- Issue: ${s}`),
      ...jobCard.diagnosticFindings.map((d) => `- Work Done: ${d}`),
      ``,
      `*2. Parts & Labour Billed:*`,
      ...jobCard.lineItems.map(
        (i) => `- ${i.canonicalName} (x${i.quantity}): Rs ${i.lineTotalInr}`
      ),
      ``,
      `*3. Advisory for Next Service:*`,
      ...jobCard.advisoriesForNextVisit.map((a) => `- Alert: ${a}`),
      ``,
      `*Total Bill:* Rs ${jobCard.grandTotalInr} (incl. GST Rs ${jobCard.totalGstInr})`,
      `*Pay via UPI:* ${upiPayload.upiUri}`
    ].join("\n");

  const cleanDigitsPhone = vehicle.customerWhatsappE164.replace(/\D/g, "");
  const waMeDeepLink = `https://wa.me/${cleanDigitsPhone}?text=${encodeURIComponent(
    formattedMessage
  )}`;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Customer WhatsApp Diagnostic Report and UPI Receipt"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-pit-slate border-l border-pit-line h-full overflow-y-auto p-5 flex flex-col justify-between"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <div className="no-print flex items-center justify-between pb-3 mb-4 border-b border-pit-line">
            <div className="flex items-center gap-2">
              <WhatsAppTicketIcon size={18} className="text-signal-emerald" />
              <div>
                <h2 className="text-sm font-mono font-bold uppercase text-ticket-ivory">
                  Customer WhatsApp Report &amp; UPI QR
                </h2>
                <p className="text-[11px] text-ticket-grey">
                  Delivered to {vehicle.customerName} ({vehicle.customerPhoneDisplay})
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 rounded-[2px] text-xs font-mono text-ticket-grey hover:text-ticket-ivory bg-pit-black border border-pit-line"
            >
              Close [ESC]
            </button>
          </div>

          <div className="mb-4 p-3 rounded-[2px] bg-pit-black border border-signal-emerald/40 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckStampIcon size={16} className="text-signal-emerald" />
              <div className="text-xs font-mono">
                <span className="text-signal-emerald font-bold">
                  {vehicle.customerPhoneDisplay}
                </span>
                <span className="block text-[11px] text-ticket-grey">
                  {vehicle.vehicleRegDisplay} · {vehicle.makeModel}
                </span>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-[2px] text-[10px] font-mono uppercase bg-signal-emeraldDim text-signal-emerald border border-signal-emerald/30">
              {latestDispatch?.deliveryMode === "LIVE_API_SENT"
                ? "Sent via WhatsApp"
                : "Ready on WhatsApp"}
            </span>
          </div>

          {/* Customer WhatsApp Message View */}
          <div className="mb-4 rounded-[3px] bg-[#0B141A] border border-pit-line p-4">
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-white/10 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-signal-emerald" />
                <strong className="text-ticket-ivory font-medium">
                  {workshopName}
                </strong>
              </div>
              <span className="text-[10px] font-mono text-ticket-grey">
                WhatsApp Business
              </span>
            </div>

            <div className="rounded-[3px] bg-[#1F2C34] border border-white/10 p-3.5 text-xs text-ticket-ivory font-mono whitespace-pre-wrap leading-relaxed">
              {formattedMessage}
            </div>
          </div>

          {/* Dynamic UPI QR Payment Card */}
          <div className="p-4 rounded-[3px] bg-pit-black border border-pit-line grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-5 flex flex-col items-center justify-center rounded-[2px] bg-ticket-ivory p-3">
              {amountDueForUpi > 0 ? (
                <>
                  {/* Real QR from qrcode-generator: only numeric SVG attributes. */}
                  <div
                    role="img"
                    aria-label="UPI payment QR code"
                    className="w-36 h-36 [&>svg]:w-full [&>svg]:h-full"
                    dangerouslySetInnerHTML={{ __html: qrSvg }}
                  />
                  <span className="mt-1.5 text-[10px] font-mono font-bold text-pit-black uppercase">
                    Scan With Any UPI App
                  </span>
                </>
              ) : (
                <div className="w-36 h-36 flex flex-col items-center justify-center border-2 border-dashed border-pit-line/40 rounded-[2px]">
                  <span className="text-[11px] font-mono font-bold text-pit-black uppercase">
                    Paid In Full
                  </span>
                  <span className="mt-1 text-[9px] font-mono text-pit-black/60">
                    No balance due
                  </span>
                </div>
              )}
            </div>

            <div className="sm:col-span-7 space-y-2 text-xs font-mono">
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] text-[10px] bg-signal-emeraldDim text-signal-emerald border border-signal-emerald/30">
                <UpiShieldIcon size={12} />
                <span>Verified Shop UPI</span>
              </div>
              <div>
                <span className="block text-[10px] text-ticket-grey">
                  Shop UPI ID
                </span>
                <strong className="text-ticket-ivory">
                  {upiPayload.merchantVpa}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] text-ticket-grey">
                  Amount Due
                </span>
                <strong className="text-base text-signal-orange tabular-nums">
                  Rs {upiPayload.amountInr.toFixed(2)}
                </strong>
              </div>
            </div>
          </div>
        </div>

        <div className="no-print pt-4 mt-4 border-t border-pit-line flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onTriggerLiveDispatch}
            className="flex-1 py-2.5 px-4 rounded-[2px] text-xs font-mono font-bold uppercase bg-signal-emerald text-pit-black hover:bg-signal-emerald/90 transition-colors"
          >
            Resend Report
          </button>

          <a
            href={waMeDeepLink}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2.5 px-3.5 rounded-[2px] text-xs font-mono font-semibold bg-pit-black hover:bg-pit-elevated text-signal-orange border border-signal-orange/40 transition-colors"
          >
            Open in WhatsApp
          </a>

          <button
            type="button"
            onClick={() => window.print()}
            className="py-2.5 px-3.5 rounded-[2px] text-xs font-mono text-ticket-ivory bg-pit-elevated hover:bg-pit-muted border border-pit-line transition-colors"
          >
            Print Job Card
          </button>
        </div>
      </div>
    </div>
  );
}