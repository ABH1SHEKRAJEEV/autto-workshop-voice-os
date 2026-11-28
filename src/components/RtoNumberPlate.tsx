"use client";

import React from "react";
import { VehicleRecord } from "@/types/autto";

export interface RtoNumberPlateProps {
  plateDisplay: string;
  category: VehicleRecord["vehicleCategory"];
  size?: "sm" | "md";
}

/**
 * Authentic Indian HSRP (High Security Registration Plate) badge.
 * Private two-wheelers & cars use warm ivory (#F4F1EA); commercial auto-rickshaws use yellow (#FACC15).
 */
export function RtoNumberPlate({
  plateDisplay,
  category,
  size = "md"
}: RtoNumberPlateProps) {
  const isCommercial = category === "AUTO_RICKSHAW";
  const formattedText = plateDisplay.replace(/-/g, " ");

  const plateBg = isCommercial
    ? "bg-[#FACC15] border-[#CA8A04] text-[#0B0C0E]"
    : "bg-[#F4F1EA] border-[#C8C3B8] text-[#0B0C0E]";

  const dimensions =
    size === "sm"
      ? "h-7 text-[11px] pr-2.5"
      : "h-10 text-sm sm:text-base pr-3.5";

  const indStripWidth = size === "sm" ? "w-5 text-[8px]" : "w-6 text-[8px]";

  return (
    <div
      className={`inline-flex items-stretch rounded-[3px] border-2 shadow-sm select-none overflow-hidden ${plateBg} ${dimensions}`}
      title={
        isCommercial
          ? "Commercial Registration Plate"
          : "Private Registration Plate"
      }
    >
      {/* Iconic Blue IND Strip */}
      <div
        className={`flex flex-col items-center justify-center bg-[#1D4ED8] text-[#F8FAFC] font-mono font-bold tracking-tighter shrink-0 ${indStripWidth}`}
      >
        <span className="w-1.5 h-1.5 rounded-full border border-[#93C5FD] mb-0.5" />
        <span>IND</span>
      </div>

      {/* Embossed Registration Characters with Corner Rivets */}
      <div className="relative flex items-center pl-2 font-mono font-extrabold tracking-[0.09em] tabular-nums leading-none">
        <span className="w-1 h-1 rounded-full bg-black/25 mr-1.5 shrink-0" />
        <span>{formattedText}</span>
        <span className="w-1 h-1 rounded-full bg-black/25 ml-1.5 shrink-0" />
      </div>
    </div>
  );
}