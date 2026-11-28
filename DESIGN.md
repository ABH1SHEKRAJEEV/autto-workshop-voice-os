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

## Overview

**Creative North Star: "The Job Card Bench"**

AUTTO looks like the clipboard that hangs on a workshop wall: a dense paper job ticket, stamped by hand, pinned to a dark steel bench. The interface is not a dashboard that happens to be dark. It is a document that happens to be software. Every surface carries the marks of a physical shop: hairline metal seams, stencilled labels, plate-shaped badges, and rupee figures set in tabular figures so a total never shifts sideways while a mechanic reads it with oily hands.

Density is the point. Labels sit at 10px with wide tracking, body copy at 16px, and money at 14px extra-bold in tabular monospace. The hierarchy is built from three things only: type case, hairline borders, and a single saturated accent. Nothing is decorative. A colour appears because it means something (action, settled, warning, fault), never because a section needed visual interest.

The one creative rejection: no soft, rounded, airy SaaS chrome. Corners stop at 3px, shadows are a 1px lip of light, and the only curves in the system are the 44px bay avatar, 6 to 10px status dots, and meter bars.

**Key Characteristics:**
- Job-ticket density: 10px to 16px type scale, 4px spacing rhythm, hairline 1px seams.
- Two typefaces with strict jobs: sans for prose, monospace for anything a mechanic might read a number from.
- One accent (`#FF6B00`) plus a four-colour semantic signal set. Colour is data, not decoration.
- Flat at rest: depth comes from tonal layering (`#0B0C0E` under `#13161B` under `#181C23`) and a single inset lip, not from drop shadows.
- Physical artefacts as components: RTO number plates, stamped status chips, right-side receipt drawers.

## Colors

A near-black steel bench with one hot orange signal, paper ivory text, and four status hues used only as small signals.

### Primary
- **Signal Orange** (`#FF6B00`): the armed action. The `Log` submit button, the active bay ring, the job total when it is the number that matters, and focus emphasis. Its dim form (`rgba(255, 107, 0, 0.14)`) fills small badges and countdown rings, never a card.
- **Signal Orange Dim** (`rgba(255, 107, 0, 0.14)`): tinted fill behind orange text at 10 to 12px, paired with a `rgba(255, 107, 0, 0.4)` border.

### Secondary
The status set. Each hue owns one meaning and never swaps.
- **Settled Emerald** (`#10B981`): paid, settled, verified, catalog matched, mic live.
- **Pending Amber** (`#F59E0B`): waiting on a price, paused readback, a value that needs a human.
- **Fault Crimson** (`#EF4444`): undo, rejection, error, uncollected credit.

### Neutral
- **Pit Black** (`#0B0C0E`): page ground, and the inverse fill for ghost buttons, deck cards and the primary button's text.
- **Pit Slate** (`#13161B`): card and drawer body, at 95% opacity where it overlaps the dot texture.
- **Pit Elevated** (`#181C23`): hover state for any dark surface.
- **Pit Muted** (`#262B35`): scrollbar thumb and meter track.
- **Pit Line** (`#1C2027`): the 1px hairline that carries almost every boundary in the app.
- **Ticket Ivory** (`#F4F1EA`): primary text. Never pure white; white exists only in print mode.
- **Ticket Grey** (`#9BA3B0`): secondary text, labels, timestamps.
- **Ticket Dim** (`#646D7C`): placeholders and disabled glyphs.

**The Bench Rule.** Signal Orange covers at most one primary action per view, plus the active bay. It never becomes a background wash, a gradient, or a second button colour.
**The Colour Means Something Rule.** A signal hue is chosen by meaning, not by section index. Emerald never decorates; amber never celebrates.

## Typography

**Display Font:** ui-monospace stack (SFMono-Regular, Cascadia Mono, JetBrains Mono, Consolas, Menlo)
**Body Font:** ui-sans-serif stack (system-ui, Segoe UI, Roboto, Helvetica Neue, Arial)
**Label/Mono Font:** the same mono stack, always uppercase with 0.08em tracking

**Character:** a stencil-and-receipt pairing. Monospace carries anything a shop would write on a ticket (plates, quantities, rupees, status), sans carries the sentences a person reads. No webfont is loaded at runtime, so the interface renders identically in an offline container.

### Hierarchy
- **Display** (mono 700, 16px/24px, -0.4px): the app title in the top bar. The largest type in the product.
- **Headline** (sans 700, 16px/24px, -0.4px): card and section headings, sentence case.
- **Title** (mono 700, 13px/18px, 0.05em, uppercase): drawer titles and panel headers, e.g. `SHOP KHATA | DAILY UDHAAR LEDGER`.
- **Data** (mono 800, 14px/20px, -0.7px, tabular): rupee totals, plate numbers, countdown seconds. The single loudest element on a card when it is money.
- **Body** (sans 400, 16px/24px): readback sentences, explanations, help text. Keep prose inside 60 to 75ch when it wraps.
- **Label** (mono 600, 10px/14px, 0.08em, uppercase): field labels, telemetry strips, chip text, step tags. The workhorse of the density.

**The Tabular Money Rule.** Every rupee figure, quantity and plate uses `font-mono tabular-nums`. Proportional digits on a changing total are a defect, not a preference.
**The Stencilled Label Rule.** Labels are uppercase mono at 10px with 0.08em tracking. A label in sentence-case sans is no longer a label.

## Layout

A fixed left rail of bay cards, a voice console above, and a two-column bento board of the active job card on the right. The shell is `max-width: 1440px`, centred, with `16px` page padding and a `16px` vertical gap between major surfaces (`space-y-4`). The rail is narrow enough to keep three bays visible without scrolling at 1440px, and drops below the console on small screens.

Internal rhythm is `4px`, `6px`, `8px`, `10px`, `16px`, `24px`. Cards use `16px` padding, deck buttons use `10px`, chips use `2px 6px`. Two-up total cards inside a job card use an 8px gap. Borders, not whitespace, do the separating: adjacent cards are `1px` apart with a `#1C2027` seam, which keeps the ticket-density look at 1280px as well as 1440px. The body carries a 20px dot grid at 4.5% ivory, which reads as a rubber workshop mat rather than a gradient.

## Elevation & Depth

Flat by default, layered by tone. The page ground is `#0B0C0E`, cards sit at `#13161B` (95% opacity), hover lifts to `#181C23`. There are exactly two shadows in the system, both barely perceptible by design.

### Shadow Vocabulary
- **Card lip** (`box-shadow: 0 1px 2px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.03)`): the standard ticket card. It reads as a paper edge catching light, not a floating panel.
- **Active bay glow** (`box-shadow: 0 0 0 1px rgba(255, 107, 0, 0.35), 0 0 18px rgba(255, 107, 0, 0.18)`): the selected bay and the armed voice bar. This is the only glow in the product.

Modals and drawers do not use elevation at all. They use a full-bleed `rgba(0, 0, 0, 0.75)` to `0.8` scrim with `backdrop-filter: blur(4px)`, so the shop floor recedes instead of stacking.

**The Paper Edge Rule.** Nothing floats. A surface is separated by a 1px hairline and one tone step, and the card lip is the most shadow any element may carry at rest.

## Shapes

Near-square. `2px` is the default radius (91 uses) for buttons, chips, badges, inputs and inner tiles; `3px` (18 uses) is reserved for larger shells: cards, drawers, and modal frames. Borders are always `1px solid #1C2027`, with `rgba(255, 107, 0, 0.4)` for orange-tinted chips and `rgba(16, 185, 129, 0.3)` for emerald ones.

Circles are reserved for three things only: the 44px bay avatar ring in the rail, 6 to 10px status dots, and 6px meter bars. No pill buttons, no pill chips, no capsule nav.

The plate badge is the one borrowed silhouette: an ivory rectangle with a stencilled mono plate string, 0.08em tracking, and a 1px darker edge, deliberately resembling the pressed aluminium number plate on the vehicle being repaired.

**The Two-Millimetre Rule.** Radius never exceeds 3px. If a component feels too sharp, the fix is a border or a tone shift, never a rounder corner.

## Components

### Buttons
- **Shape:** 2px radius, 1px hairline border, mono 12px uppercase with 0.05em tracking.
- **Primary:** `#FF6B00` fill, `#0B0C0E` text, `8px 16px` padding, bold. One per view: `Log` in the voice bar, `SEND REPORT & BILL` in the receipt drawer.
- **Hover:** primary shifts to `rgba(255, 107, 0, 0.9)` with a 150ms colour transition. Ghost buttons fill with `#181C23` and their text moves grey to ivory.
- **Secondary / Ghost:** `#0B0C0E` fill with `#1C2027` border and `#9BA3B0` text, `4px 10px` padding: `Test Noise`, `Edit Last`, `Close [ESC]`.
- **Disabled:** `opacity: 0.35` to `0.45` with `cursor: not-allowed`. Never a colour swap.

### Chips
- **Style:** dim tinted fill (`rgba(hue, 0.14)`), matching hue for text at 10px mono uppercase, border at `rgba(hue, 0.3)`, 2px radius, `2px 6px` padding.
- **State:** static status only. A chip never acts as a filter toggle.

### Cards / Containers
- **Corner Style:** 3px.
- **Background:** `rgba(19, 22, 27, 0.95)` over the page dot texture.
- **Shadow Strategy:** the card lip, nothing else.
- **Border:** `1px solid #1C2027`.
- **Internal Padding:** 16px, with 8px gaps between inner blocks and 10px to 12px between label and value.

### Inputs / Fields
- **Style:** the voice bar is a bordered shell (`#1C2027`, 3px radius, 16px padding) holding a transparent `input` at body size with `#F4F1EA` text and `#646D7C` placeholder. A countdown ring sits at the shell edge.
- **Focus:** the shell border becomes `rgba(255, 107, 0, 0.4)` and the countdown ring animates; the input itself never draws a browser outline.
- **Error:** the value stays, the shell adopts crimson text on a `rgba(239, 68, 68, 0.14)` strip above the field. Nothing is cleared silently.

### Navigation
- **Style:** the bay rail is a vertical stack of 44px avatar tiles with a plate badge and customer name beneath. The active bay takes the orange glow and a `#FF6B00` count badge; other bays stay on `#0B0C0E`.
- **States:** hover lifts the tile to `#181C23`. Selecting a bay updates the bento board rather than pushing a route.
- **Mobile:** the rail moves below the console and scrolls horizontally, tiles stay 44px.

### Signature Components
- **Voice Console:** an armed bar with a 1.2s silence commit, a 2.2s `ringPulse` countdown on the shell edge, a 6-card hands-free deck of 2px tiles, and a 10px mono telemetry strip that reports the measured input source after every command.
- **Receipt Drawer:** a right-side 36rem sheet (`max-width: 40rem`) with the customer WhatsApp report, a server-locked UPI QR, and a full-bleed dark scrim. Escape closes. It is the only place emerald is allowed to dominate.
- **Bento Board:** the active job card as a tessellation of ticket cards: visit history, what went wrong, replaced and repaired, carry-forward warning, totals, and the payment panel.

## Do's and Don'ts

### Do:
- **Do** set every number that can change in `font-mono tabular-nums`, and give money the `data` size (14px, 800).
- **Do** separate surfaces with a 1px `#1C2027` hairline plus one tone step, and keep radius at 2px or 3px.
- **Do** keep labels uppercase mono at 10px with 0.08em tracking, and let body copy stay at 16px.
- **Do** use one primary orange action per view and reserve the orange glow for the single active bay.
- **Do** carry physical artefacts: plate badges for registrations, stamped chips for status, drawers for receipts.

### Don't:
- **Don't** use pure white text, gradients, glassmorphism, or a coloured card background.
- **Don't** exceed 3px radius, and don't introduce pill buttons or capsule chips.
- **Don't** add a third typeface, a webfont, or an icon library; icons are bespoke 24x24 SVGs at 1.75 stroke.
- **Don't** use emerald, amber or crimson decoratively, and don't stack more than one status hue in a single component.
- **Don't** add shadows beyond the card lip and the active-bay glow, and never float a modal on a drop shadow.
