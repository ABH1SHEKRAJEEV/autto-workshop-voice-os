---
name: AUTTO
description: Hands-free workshop job-card, vehicle diagnostic history and WhatsApp billing OS for Indian garages
colors:
  pit-black: "#0B0C0E"
  pit-slate: "#13161B"
  pit-elevated: "#181C23"
  pit-muted: "#262B35"
  pit-line: "#1C2027"
  ticket-ivory: "#F4F1EA"
  ticket-grey: "#9BA3B0"
  ticket-dim: "#646D7C"
  signal-orange: "#FF6B00"
  signal-orange-dim: "rgba(255, 107, 0, 0.14)"
  signal-emerald: "#10B981"
  signal-emerald-dim: "rgba(16, 185, 129, 0.14)"
  signal-amber: "#F59E0B"
  signal-amber-dim: "rgba(245, 158, 11, 0.14)"
  signal-crimson: "#EF4444"
  signal-crimson-dim: "rgba(239, 68, 68, 0.14)"
  print-paper: "#FFFFFF"
typography:
  display:
    fontFamily: "ui-monospace, SFMono-Regular, Cascadia Mono, JetBrains Mono, Consolas, Menlo, monospace"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: "24px"
    letterSpacing: "-0.4px"
  headline:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: "24px"
    letterSpacing: "-0.4px"
  title:
    fontFamily: "ui-monospace, SFMono-Regular, Cascadia Mono, JetBrains Mono, Consolas, Menlo, monospace"
    fontSize: "13px"
    fontWeight: 700
    lineHeight: "18px"
    letterSpacing: "0.05em"
  data:
    fontFamily: "ui-monospace, SFMono-Regular, Cascadia Mono, JetBrains Mono, Consolas, Menlo, monospace"
    fontSize: "14px"
    fontWeight: 800
    lineHeight: "20px"
    letterSpacing: "-0.7px"
  body:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "24px"
    letterSpacing: "0em"
  label:
    fontFamily: "ui-monospace, SFMono-Regular, Cascadia Mono, JetBrains Mono, Consolas, Menlo, monospace"
    fontSize: "10px"
    fontWeight: 600
    lineHeight: "14px"
    letterSpacing: "0.08em"
  caption:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: "16px"
    letterSpacing: "0em"
  micro:
    fontFamily: "ui-monospace, SFMono-Regular, Cascadia Mono, JetBrains Mono, Consolas, Menlo, monospace"
    fontSize: "8px"
    fontWeight: 600
    lineHeight: "10px"
    letterSpacing: "0.06em"
rounded:
  sm: "2px"
  md: "3px"
spacing:
  "2xs": "4px"
  xs: "6px"
  sm: "8px"
  md: "10px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.signal-orange}"
    textColor: "{colors.pit-black}"
    typography: "{typography.title}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
  button-primary-hover:
    backgroundColor: "rgba(255, 107, 0, 0.9)"
    textColor: "{colors.pit-black}"
    rounded: "{rounded.sm}"
  button-ghost:
    backgroundColor: "{colors.pit-black}"
    textColor: "{colors.ticket-grey}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "4px 10px"
  input-voice-bar:
    backgroundColor: "{colors.pit-slate}"
    textColor: "{colors.ticket-ivory}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "16px"
  card-ticket:
    backgroundColor: "{colors.pit-slate}"
    textColor: "{colors.ticket-ivory}"
    rounded: "{rounded.md}"
    padding: "{spacing.lg}"
  chip-status:
    backgroundColor: "{colors.signal-emerald-dim}"
    textColor: "{colors.signal-emerald}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  plate-badge:
    backgroundColor: "{colors.ticket-ivory}"
    textColor: "{colors.pit-black}"
    typography: "{typography.title}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
---

# Design System: AUTTO

<!-- impeccable:design-map -->
Name: AUTTO
Colors: primary: signal-orange #FF6B00; secondary: signal-emerald #10B981; neutral: pit-black #0B0C0E; secondary: signal-amber #F59E0B; secondary: signal-crimson #EF4444; neutral: pit-slate #13161B (+6 more in the sidecar)
Fonts: ui-monospace (display, title, data, label); ui-sans-serif (headline, body)
Spacing: 2xs 4px, xs 6px, sm 8px, md 10px, lg 16px, xl 24px
Radius: sm 2px, md 3px
North Star: "The Job Card Bench"
Rules:
- The Bench Rule. Signal Orange covers at most one primary action per view, plus the active bay.
- The Colour Means Something Rule. A signal hue is chosen by meaning, not by section index.
- The Tabular Money Rule. Every rupee figure, quantity and plate uses `font-mono tabular-nums`.
- The Stencilled Label Rule. Labels are uppercase mono at 10px with 0.08em tracking.
- The Paper Edge Rule. Nothing floats.
- The Two-Millimetre Rule. Radius never exceeds 3px.
Elevation:
- Card lip: 0 1px 2px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.03)
- Active bay glow: 0 0 0 1px rgba(255, 107, 0, 0.35), 0 0 18px rgba(255, 107, 0, 0.18)
Don't:
- Don't use pure white text, gradients, glassmorphism, or a coloured card background.
- Don't exceed 3px radius, and don't introduce pill buttons or capsule chips.
- Don't add a third typeface, a webfont, or an icon library; icons are bespoke 24x24 SVGs at 1.75 stroke.
- Don't use emerald, amber or crimson decoratively, and don't stack more than one status hue in a single component.
- Don't add shadows beyond the card lip and the active-bay glow, and never float a modal on a drop shadow.
Do:
- Do set every number that can change in `font-mono tabular-nums`, and give money the `data` size (14px, 800).
- Do separate surfaces with a 1px `#1C2027` hairline plus one tone step, and keep radius at 2px or 3px.
- Do keep labels uppercase mono at 10px with 0.08em tracking, and let body copy stay at 16px.
- Do use one primary orange action per view and reserve the orange glow for the single active bay.
- Do carry physical artefacts: plate badges for registrations, stamped chips for status, drawers for receipts.
Full: .impeccable/design-full.md (read a section when you need its detail)
