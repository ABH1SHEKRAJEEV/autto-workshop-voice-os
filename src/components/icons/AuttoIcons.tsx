"use client";

import React from "react";

export interface AuttoIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

const DEFAULT_SVG_PROPS = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "square" as const,
  strokeLinejoin: "miter" as const
};

/** Brand mark: an ink waveform inside an orange workshop ticket. */
export function AuttoMark({ size = 32, className = "", ...rest }: AuttoIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={className}
      aria-hidden="true"
      {...rest}
    >
      <rect x="1" y="1" width="30" height="30" rx="7" fill="#FF6B00" />
      <rect x="9.8" y="12" width="3" height="8" rx="1.5" fill="#0B0C0E" />
      <rect x="14.5" y="8.5" width="3" height="15" rx="1.5" fill="#0B0C0E" />
      <rect x="19.2" y="12" width="3" height="8" rx="1.5" fill="#0B0C0E" />
    </svg>
  );
}

export function NeckbandMicIcon({
  size = 20,
  className = "",
  ...rest
}: AuttoIconProps) {
  return (
    <svg width={size} height={size} className={className} {...DEFAULT_SVG_PROPS} {...rest}>
      <path d="M9 5.5L10.5 4h3L15 5.5v6L13.5 13h-3L9 11.5v-6Z" />
      <path d="M5.5 10.5v1.5L8 15.5h8l2.5-3.5v-1.5" />
      <path d="M12 15.5V20" />
      <path d="M8.5 20h7" />
    </svg>
  );
}

export function WaveformPulseIcon({
  size = 20,
  className = "",
  ...rest
}: AuttoIconProps) {
  return (
    <svg width={size} height={size} className={className} {...DEFAULT_SVG_PROPS} {...rest}>
      <path d="M3 12h2.5l2-5.5 2.5 11 2.5-8.5 2 6.5 2-3.5H21" />
    </svg>
  );
}

export function SpeakerReadbackIcon({
  size = 20,
  className = "",
  ...rest
}: AuttoIconProps) {
  return (
    <svg width={size} height={size} className={className} {...DEFAULT_SVG_PROPS} {...rest}>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z" />
      <path d="M15.5 9.25l1.5 1.5v2.5l-1.5 1.5" />
      <path d="M18.25 6.75L20.5 9v6l-2.25 2.25" />
    </svg>
  );
}

export function WrenchSpannerIcon({
  size = 20,
  className = "",
  ...rest
}: AuttoIconProps) {
  return (
    <svg width={size} height={size} className={className} {...DEFAULT_SVG_PROPS} {...rest}>
      <path d="M14.5 5.5l2-2 3.5 3.5-2 2-2.5-.5-7 7 .5 2.5-2 2L3.5 16.5l2-2 2.5.5 7-7-.5-2.5Z" />
      <path d="M15.5 8.5l2 2" />
    </svg>
  );
}

export function EngineBayIcon({
  size = 20,
  className = "",
  ...rest
}: AuttoIconProps) {
  return (
    <svg width={size} height={size} className={className} {...DEFAULT_SVG_PROPS} {...rest}>
      <path d="M7 5h8v2.5h3.5l2 2V16l-2 2H6.5L4 15.5v-6L6.5 7H7V5Z" />
      <path d="M9 5V3h4v2" />
      <path d="M4 11H2.5v3H4" />
      <path d="M9.5 11.5h5v3h-5v-3Z" />
    </svg>
  );
}

export function HistoryClockIcon({
  size = 20,
  className = "",
  ...rest
}: AuttoIconProps) {
  return (
    <svg width={size} height={size} className={className} {...DEFAULT_SVG_PROPS} {...rest}>
      <path d="M4 8.5V4.5h4" />
      <path d="M4.5 8.5L7.5 5.5h8L20 10v5.5L16.5 19h-9L4 15.5V13" />
      <path d="M12 8.5V12l2.75 2" />
    </svg>
  );
}

export function WhatsAppTicketIcon({
  size = 20,
  className = "",
  ...rest
}: AuttoIconProps) {
  return (
    <svg width={size} height={size} className={className} {...DEFAULT_SVG_PROPS} {...rest}>
      <path d="M5 4h14l1.5 1.5v11L19 18h-9l-5 2.5V18L3.5 16.5v-11L5 4Z" />
      <path d="M8 9h8" />
      <path d="M8 13h5.5" />
    </svg>
  );
}

export function UpiShieldIcon({
  size = 20,
  className = "",
  ...rest
}: AuttoIconProps) {
  return (
    <svg width={size} height={size} className={className} {...DEFAULT_SVG_PROPS} {...rest}>
      <path d="M12 3l7.5 3v6.25L16.5 18 12 21l-4.5-3-3-5.75V6L12 3Z" />
      <path d="M9 12l2 2 4-4.5" />
    </svg>
  );
}

export function UndoRewindIcon({
  size = 20,
  className = "",
  ...rest
}: AuttoIconProps) {
  return (
    <svg width={size} height={size} className={className} {...DEFAULT_SVG_PROPS} {...rest}>
      <path d="M8 6L4 10l4 4" />
      <path d="M4.5 10H16l3.5 3.5V16L16 19.5H9.5" />
    </svg>
  );
}

export function AdvisoryHazardIcon({
  size = 20,
  className = "",
  ...rest
}: AuttoIconProps) {
  return (
    <svg width={size} height={size} className={className} {...DEFAULT_SVG_PROPS} {...rest}>
      <path d="M12 3.5L21 19.5H3L12 3.5Z" />
      <path d="M12 9.5v4.5" />
      <path d="M12 16.75h.01" />
    </svg>
  );
}

export function CheckStampIcon({
  size = 20,
  className = "",
  ...rest
}: AuttoIconProps) {
  return (
    <svg width={size} height={size} className={className} {...DEFAULT_SVG_PROPS} {...rest}>
      <path d="M6 3.5h12l2.5 2.5v12L18 20.5H6L3.5 18V6L6 3.5Z" />
      <path d="M8.5 12.25l2.25 2.25 4.75-5" />
    </svg>
  );
}

export function ResetBayIcon({
  size = 20,
  className = "",
  ...rest
}: AuttoIconProps) {
  return (
    <svg width={size} height={size} className={className} {...DEFAULT_SVG_PROPS} {...rest}>
      <path d="M19.5 6.5v4h-4" />
      <path d="M19 10.5L16.5 7H8L4.5 10.5v3L8 17h8.5l2-2" />
    </svg>
  );
}

export function SparkTerminalIcon({
  size = 20,
  className = "",
  ...rest
}: AuttoIconProps) {
  return (
    <svg width={size} height={size} className={className} {...DEFAULT_SVG_PROPS} {...rest}>
      <path d="M4 5.5L5.5 4h13L20 5.5v13L18.5 20h-13L4 18.5v-13Z" />
      <path d="M8 9.5l2.75 2.5L8 14.5" />
      <path d="M12.5 14.5H16" />
    </svg>
  );
}
export function KhataLedgerIcon({
  size = 20,
  className = "",
  ...rest
}: AuttoIconProps) {
  return (
    <svg width={size} height={size} className={className} {...DEFAULT_SVG_PROPS} {...rest}>
      <path d="M5 3.5h13L20.5 6v14.5L18 23H5L3.5 20.5V6L5 3.5Z" />
      <path d="M7.5 8h9" />
      <path d="M7.5 12h4.5" />
      <path d="M7.5 16h4.5" />
      <path d="M15 11.5v5.5l2-1.25 2 1.25v-5.5" />
    </svg>
  );
}
