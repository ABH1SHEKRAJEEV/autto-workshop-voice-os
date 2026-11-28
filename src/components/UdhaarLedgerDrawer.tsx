"use client";

import React, { useEffect, useMemo } from "react";
import {
  AdvisoryHazardIcon,
  CheckStampIcon,
  KhataLedgerIcon,
  UpiShieldIcon,
  WhatsAppTicketIcon
} from "@/components/icons/AuttoIcons";
import { RtoNumberPlate } from "@/components/RtoNumberPlate";
import { buildLockedUpiPaymentPayload } from "@/lib/upiGenerator";
import { JobCard, VehicleRecord } from "@/types/autto";

export interface UdhaarLedgerDrawerProps {
  isOpen: boolean;
  vehicles: VehicleRecord[];
  jobCards: Record<string, JobCard>;
  merchantVpa: string;
  merchantName: string;
  onSelectBay: (vehicleRegNormalized: string) => Promise<void>;
  onClose: () => void;
}

/**
 * Daily shop khata: billed, collected, pending udhaar and one-tap UPI reminders.
 * All money comes from the deterministic billing engine snapshot, never from
 * client-side arithmetic on spoken prices.
 */
export function UdhaarLedgerDrawer({
  isOpen,
  vehicles,
  jobCards,
  merchantVpa,
  merchantName,
  onSelectBay,
  onClose
}: UdhaarLedgerDrawerProps) {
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

  const ledger = useMemo(() => {
    const allJobs = Object.values(jobCards);
    const todayBilledInr = allJobs.reduce(
      (sum, job) => sum + job.grandTotalInr,
      0
    );
    const todayCollectedInr = allJobs.reduce(
      (sum, job) => sum + job.amountPaidInr,
      0
    );
    const totalPendingUdhaarInr = vehicles.reduce(
      (sum, vehicle) => sum + vehicle.totalCumulativeUdhaarInr,
      0
    );
    const settledCount = allJobs.filter(
      (job) => job.status === "COMPLETED_SENT"
    ).length;
    const openCount = allJobs.length - settledCount;

    const sortedVehicles = [...vehicles].sort(
      (a, b) => b.totalCumulativeUdhaarInr - a.totalCumulativeUdhaarInr
    );

    return {
      todayBilledInr,
      todayCollectedInr,
      totalPendingUdhaarInr,
      settledCount,
      openCount,
      sortedVehicles
    };
  }, [vehicles, jobCards]);

  if (!isOpen) return null;

  const buildReminderLink = (vehicle: VehicleRecord): string => {
    const upiPayload = buildLockedUpiPaymentPayload({
      amountInr: vehicle.totalCumulativeUdhaarInr,
      vehicleRegDisplay: vehicle.vehicleRegDisplay,
      jobId: vehicle.activeJobCardId || "UDHAAR",
      serverMerchantVpa: merchantVpa,
      serverMerchantName: merchantName
    });

    const reminderText = [
      `*${merchantName} - Pending Repair Balance*`,
      `Vehicle: *${vehicle.vehicleRegDisplay}* (${vehicle.makeModel})`,
      `Customer: ${vehicle.customerName}`,
      ``,
      `*Pending Udhaar:* Rs ${vehicle.totalCumulativeUdhaarInr}`,
      `*Pay via UPI:* ${upiPayload.upiUri}`,
      ``,
      `Please settle at the counter or scan the UPI link above.`
    ].join("\n");

    const cleanDigits = vehicle.customerWhatsappE164.replace(/\D/g, "");
    return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(reminderText)}`;
  };

  const debtorCount = ledger.sortedVehicles.filter(
    (vehicle) => vehicle.totalCumulativeUdhaarInr > 0
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Daily shop khata and udhaar ledger"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-pit-slate border-l border-pit-line h-full overflow-y-auto p-5 flex flex-col justify-between"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <div className="no-print flex items-center justify-between pb-3 mb-4 border-b border-pit-line">
            <div className="flex items-center gap-2">
              <KhataLedgerIcon size={18} className="text-signal-amber" />
              <div>
                <h2 className="text-sm font-mono font-bold uppercase text-ticket-ivory">
                  Shop Khata | Daily Udhaar Ledger
                </h2>
                <p className="text-[11px] text-ticket-grey">
                  {debtorCount} open credit {debtorCount === 1 ? "account" : "accounts"} on the floor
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

          <div className="grid grid-cols-2 gap-2.5 mb-4 font-mono">
            <div className="p-3 rounded-[2px] bg-pit-black border border-pit-line">
              <span className="block text-[10px] uppercase text-ticket-grey">
                Billed Today
              </span>
              <strong className="text-base text-ticket-ivory tabular-nums">
                Rs {ledger.todayBilledInr}
              </strong>
            </div>
            <div className="p-3 rounded-[2px] bg-pit-black border border-pit-line">
              <span className="block text-[10px] uppercase text-ticket-grey">
                Collected Today
              </span>
              <strong className="text-base text-signal-emerald tabular-nums">
                Rs {ledger.todayCollectedInr}
              </strong>
            </div>
            <div className="p-3 rounded-[2px] bg-signal-amberDim border border-signal-amber/45">
              <span className="block text-[10px] uppercase text-signal-amber">
                Pending Udhaar
              </span>
              <strong className="text-base text-signal-amber tabular-nums">
                Rs {ledger.totalPendingUdhaarInr}
              </strong>
            </div>
            <div className="p-3 rounded-[2px] bg-pit-black border border-pit-line">
              <span className="block text-[10px] uppercase text-ticket-grey">
                Job Cards
              </span>
              <strong className="text-xs text-ticket-ivory tabular-nums">
                {ledger.openCount} open | {ledger.settledCount} settled
              </strong>
            </div>
          </div>

          <div className="flex items-center gap-1.5 mb-2 text-[10px] font-mono uppercase tracking-wider text-ticket-grey">
            <AdvisoryHazardIcon size={12} className="text-signal-amber" />
            <span>Debtors Sorted By Pending Amount</span>
          </div>

          <div className="space-y-2">
            {ledger.sortedVehicles.map((vehicle) => {
              const isDebtor = vehicle.totalCumulativeUdhaarInr > 0;
              return (
                <div
                  key={vehicle.vehicleRegNormalized}
                  className={`rounded-[3px] border p-2.5 flex items-center justify-between gap-3 ${
                    isDebtor
                      ? "bg-pit-black border-signal-amber/40"
                      : "bg-pit-black border-pit-line"
                  }`}
                >
                  <button
                    type="button"
                    onClick={async () => {
                      await onSelectBay(vehicle.vehicleRegNormalized);
                      onClose();
                    }}
                    className="flex items-center gap-2.5 text-left min-w-0"
                    title="Switch the shop floor to this vehicle bay"
                  >
                    <RtoNumberPlate
                      plateDisplay={vehicle.vehicleRegDisplay}
                      category={vehicle.vehicleCategory}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-xs text-ticket-ivory truncate">
                        {vehicle.customerName}
                      </p>
                      <p className="text-[10px] font-mono text-ticket-grey tabular-nums">
                        {vehicle.customerPhoneDisplay} |{" "}
                        <span
                          className={
                            isDebtor
                              ? "text-signal-amber font-bold"
                              : "text-signal-emerald"
                          }
                        >
                          Rs {vehicle.totalCumulativeUdhaarInr}
                        </span>
                      </p>
                    </div>
                  </button>

                  {isDebtor ? (
                    <a
                      href={buildReminderLink(vehicle)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] text-[11px] font-mono font-semibold bg-signal-emeraldDim text-signal-emerald border border-signal-emerald/40 hover:bg-pit-elevated transition-colors"
                    >
                      <WhatsAppTicketIcon size={12} />
                      <span>Send UPI Reminder</span>
                    </a>
                  ) : (
                    <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-mono uppercase text-signal-emerald">
                      <CheckStampIcon size={12} />
                      <span>Settled</span>
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="no-print pt-4 mt-4 border-t border-pit-line flex items-center justify-between gap-2 text-[10px] font-mono text-ticket-grey">
          <span className="inline-flex items-center gap-1.5">
            <UpiShieldIcon size={12} className="text-signal-emerald" />
            <span>Locked Shop UPI: {merchantVpa}</span>
          </span>
          <span>Balances computed in billingEngine.ts</span>
        </div>
      </div>
    </div>
  );
}
