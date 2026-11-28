"use client";

import React, { useState } from "react";
import {
  CheckStampIcon,
  KhataLedgerIcon,
  NeckbandMicIcon,
  ResetBayIcon,
  SpeakerReadbackIcon
} from "@/components/icons/AuttoIcons";
import { RtoNumberPlate } from "@/components/RtoNumberPlate";
import { JobCard, RuntimeCapabilities, VehicleRecord } from "@/types/autto";

export interface BayStoriesRailProps {
  workshopName: string;
  vehicles: VehicleRecord[];
  jobCards: Record<string, JobCard>;
  activeVehicleReg: string;
  ttsLanguage: "HINDI" | "ENGLISH";
  audioMuted: boolean;
  isBusy: boolean;
  runtimeCapabilities?: RuntimeCapabilities;
  totalPendingUdhaarInr?: number;
  onOpenKhata?: () => void;
  onSelectBay: (vehicleRegNormalized: string) => Promise<void>;
  onRegisterNewBay: (params: {
    spokenIdentifier: string;
    makeModelHint: string;
    customerPhoneSpoken: string;
    customerNameSpoken: string;
  }) => Promise<void>;
  onToggleLanguage: () => void;
  onToggleMute: () => void;
  onResetDemoSeed: () => Promise<void>;
}

export function BayStoriesRail({
  workshopName,
  vehicles,
  jobCards,
  activeVehicleReg,
  ttsLanguage,
  audioMuted,
  isBusy,
  runtimeCapabilities,
  totalPendingUdhaarInr = 0,
  onOpenKhata,
  onSelectBay,
  onRegisterNewBay,
  onToggleLanguage,
  onToggleMute,
  onResetDemoSeed
}: BayStoriesRailProps) {
  const [showQuickCheckIn, setShowQuickCheckIn] = useState(false);
  const [showFloorTools, setShowFloorTools] = useState(false);
  const [plateInput, setPlateInput] = useState("");
  const [modelInput, setModelInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [nameInput, setNameInput] = useState("");

  const handleQuickCheckInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plateInput.trim() || isBusy) return;
    await onRegisterNewBay({
      spokenIdentifier: plateInput.trim(),
      makeModelHint: modelInput.trim() || "Two-Wheeler Bay",
      customerPhoneSpoken: phoneInput.trim() || "9847011223",
      customerNameSpoken: nameInput.trim() || "Walk-In Customer"
    });
    setPlateInput("");
    setModelInput("");
    setPhoneInput("");
    setNameInput("");
    setShowQuickCheckIn(false);
  };

  return (
    <header className="no-print bg-pit-slate/95 border-b border-pit-line backdrop-blur-sm">
      <div className="max-w-[1440px] mx-auto px-4 py-3">
        {/* Top Garage Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-pit-line">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-9 h-9 rounded-[3px] bg-signal-orange text-pit-black font-mono font-extrabold text-sm tracking-tighter">
              AU
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-ticket-ivory font-mono">
                  AUTTO
                </h1>
                <span className="px-1.5 py-0.5 rounded-[2px] text-[10px] font-mono uppercase bg-pit-black text-ticket-grey border border-pit-line">
                  Hands-Free Voice OS
                </span>
                <span
                  className="px-1.5 py-0.5 rounded-[2px] text-[10px] font-mono bg-pit-black text-ticket-grey border border-pit-line"
                  title="Runtime capability detected from server environment at request time"
                >
                  {runtimeCapabilities?.modeLabel ||
                    "Local Hinglish Engine (API Key Not Set)"}
                </span>
              </div>
              <p className="text-xs text-ticket-grey">
                {workshopName} · Shop Floor Voice Register
                {runtimeCapabilities?.hasTwilioConfig
                  ? " · WhatsApp Cloud Live"
                  : " · wa.me Drawer"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleLanguage}
              className="px-2.5 py-1.5 rounded-[2px] text-xs font-mono bg-pit-black hover:bg-pit-elevated text-ticket-ivory border border-pit-line transition-colors"
              title="Switch spoken confirmation voice between Hindi and English"
            >
              Voice:{" "}
              <strong className="text-ticket-ivory">
                {ttsLanguage === "HINDI" ? "Hindi" : "English"}
              </strong>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] text-xs font-mono border transition-colors ${
                audioMuted
                  ? "bg-signal-crimsonDim text-signal-crimson border-signal-crimson/40"
                  : "bg-pit-black hover:bg-pit-elevated text-signal-emerald border-pit-line"
              }`}
            >
              <SpeakerReadbackIcon size={14} />
              <span>{audioMuted ? "Muted" : "Audio On"}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenKhata?.()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] text-xs font-mono font-semibold text-signal-amber bg-signal-amberDim hover:bg-pit-elevated border border-signal-amber/45 transition-colors"
              title="Open the shop udhaar ledger and send UPI payment reminders"
            >
              <KhataLedgerIcon size={14} />
              <span>
                Shop Khata:{" "}
                <span className="tabular-nums">Rs {totalPendingUdhaarInr}</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowFloorTools((prev) => !prev)}
              aria-expanded={showFloorTools}
              className="px-2.5 py-1.5 rounded-[2px] text-xs font-mono text-ticket-grey hover:text-ticket-ivory bg-pit-black hover:bg-pit-elevated border border-pit-line transition-colors"
              title="Add a vehicle or reset the demo floor"
            >
              {showFloorTools ? "floor -" : "floor +"}
            </button>

            {showFloorTools && (
            <button
              type="button"
              onClick={() => setShowQuickCheckIn((prev) => !prev)}
              className="px-2.5 py-1.5 rounded-[2px] text-xs font-mono font-semibold bg-pit-elevated hover:bg-pit-muted text-ticket-ivory border border-pit-line transition-colors"
            >
              + New Vehicle
            </button>
            )}

            {showFloorTools && (
            <button
              type="button"
              disabled={isBusy}
              onClick={onResetDemoSeed}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] text-xs font-mono text-ticket-grey hover:text-ticket-ivory bg-pit-black hover:bg-pit-elevated border border-pit-line disabled:opacity-40 transition-colors"
              title="Reset shop floor to the 3 starter vehicles"
            >
              <ResetBayIcon size={13} />
              <span>Reset Floor</span>
            </button>
            )}
          </div>
        </div>

        {/* Optional Quick Manual Vehicle Check-In */}
        {showQuickCheckIn && (
          <form
            onSubmit={handleQuickCheckInSubmit}
            className="mt-3 p-3 rounded-[3px] bg-pit-black border border-signal-orange/50 grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end"
          >
            <div>
              <label className="block text-[10px] font-mono uppercase text-ticket-grey mb-1">
                Vehicle Number
              </label>
              <input
                type="text"
                required
                value={plateInput}
                onChange={(e) => setPlateInput(e.target.value)}
                placeholder="KL-07-AB-9012"
                className="w-full px-2.5 py-1.5 rounded-[2px] text-xs font-mono bg-pit-slate text-ticket-ivory border border-pit-line focus:border-signal-orange focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-ticket-grey mb-1">
                Make &amp; Model
              </label>
              <input
                type="text"
                value={modelInput}
                onChange={(e) => setModelInput(e.target.value)}
                placeholder="Hero Splendor Plus"
                className="w-full px-2.5 py-1.5 rounded-[2px] text-xs font-sans bg-pit-slate text-ticket-ivory border border-pit-line focus:border-signal-orange focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-ticket-grey mb-1">
                WhatsApp Number
              </label>
              <input
                type="text"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="9847011223"
                className="w-full px-2.5 py-1.5 rounded-[2px] text-xs font-mono bg-pit-slate text-ticket-ivory border border-pit-line focus:border-signal-orange focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-ticket-grey mb-1">
                Owner Name
              </label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Vikram Menon"
                className="w-full px-2.5 py-1.5 rounded-[2px] text-xs font-sans bg-pit-slate text-ticket-ivory border border-pit-line focus:border-signal-orange focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={isBusy}
                className="flex-1 py-1.5 px-3 rounded-[2px] text-xs font-mono font-bold uppercase bg-signal-orange text-pit-black hover:bg-signal-orange/90"
              >
                Open Bay
              </button>
              <button
                type="button"
                onClick={() => setShowQuickCheckIn(false)}
                className="py-1.5 px-2.5 rounded-[2px] text-xs font-mono text-ticket-grey bg-pit-slate border border-pit-line"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Active Shop Floor Bay Rail with Embossed Indian HSRP Plates */}
        {/* Wraps below sm so bays never clip at phone width */}
        <div className="pt-3 flex flex-wrap sm:flex-nowrap items-center gap-3 sm:overflow-x-auto pb-1">
          <div className="shrink-0 pr-3 border-r border-pit-line">
            <span className="block text-[10px] font-mono uppercase tracking-wider text-ticket-grey">
              Floor Bays
            </span>
            <span className="text-xs font-mono font-semibold text-ticket-ivory tabular-nums">
              {vehicles.length} Vehicles
            </span>
          </div>

          {vehicles.map((vehicle, bayIndex) => {
            const isSelected =
              vehicle.vehicleRegNormalized === activeVehicleReg;
            const job = vehicle.activeJobCardId
              ? jobCards[vehicle.activeJobCardId]
              : undefined;
            const isCompleted = job?.status === "COMPLETED_SENT";
            const completionPct = job?.completionPercent ?? 20;
            const runningTotal = job?.grandTotalInr ?? 0;

            const bayCardClasses = isSelected
              ? "border border-signal-orange/70 shadow-activeBay bg-pit-elevated"
              : isCompleted
              ? "border border-signal-emerald/55 bg-pit-black hover:bg-pit-elevated"
              : "border border-pit-line hover:border-ticket-dim bg-pit-black hover:bg-pit-elevated";

            const ringClasses = isSelected
              ? "border-2 border-signal-orange text-signal-orange"
              : isCompleted
              ? "border-2 border-signal-emerald text-signal-emerald"
              : "border-2 border-pit-muted text-ticket-grey";

            return (
              <button
                key={vehicle.vehicleRegNormalized}
                type="button"
                disabled={isBusy}
                onClick={() => onSelectBay(vehicle.vehicleRegNormalized)}
                className={`group shrink-0 flex items-center gap-3 px-3 py-2 rounded-[3px] transition-all duration-150 ${bayCardClasses}`}
              >
                {/* Peripheral-Vision Stories Status Ring */}
                <div
                  className={`relative flex flex-col items-center justify-center w-11 h-11 rounded-full bg-pit-black font-mono tabular-nums ${ringClasses}`}
                >
                  <span className="text-[8px] uppercase opacity-75 leading-none">
                    B{String(bayIndex + 1).padStart(2, "0")}
                  </span>
                  <span className="text-xs font-bold leading-tight">
                    {vehicle.shortCode}
                  </span>
                  {isSelected && (
                    <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-signal-orange text-pit-black flex items-center justify-center">
                      <NeckbandMicIcon size={10} />
                    </span>
                  )}
                  {!isSelected && isCompleted && (
                    <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-signal-emerald text-pit-black flex items-center justify-center">
                      <CheckStampIcon size={10} />
                    </span>
                  )}
                </div>

                <div className="text-left space-y-1">
                  <div className="flex items-center gap-2">
                    <RtoNumberPlate
                      plateDisplay={vehicle.vehicleRegDisplay}
                      category={vehicle.vehicleCategory}
                      size="sm"
                    />
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] uppercase ${
                        isSelected
                          ? "bg-signal-orange text-pit-black font-bold"
                          : isCompleted
                          ? "bg-signal-emeraldDim text-signal-emerald"
                          : "bg-signal-amberDim text-signal-amber"
                      }`}
                    >
                      {isSelected
                        ? "Live"
                        : isCompleted
                        ? "Billed"
                        : `${completionPct}%`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 text-[11px]">
                    <span className="text-ticket-grey truncate max-w-[140px]">
                      {vehicle.makeModel}
                    </span>
                    <span className="font-mono font-semibold text-ticket-ivory tabular-nums">
                      Rs {runningTotal}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}