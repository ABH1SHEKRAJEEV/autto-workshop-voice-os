import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  buildSpokenHistoryRecallBriefing,
  loadDatabaseState,
  resetDatabaseToSeed,
  saveDatabaseState,
  upsertVehicleAndOpenBay
} from "@/lib/db";
import { WORKSHOP_CATALOG } from "@/data/workshopCatalog";
import {
  CROSS_SITE_REJECTION,
  createRateLimiter,
  isTrustedBrowserRequest
} from "@/lib/requestGuard";
import {
  assertNever,
  RuntimeCapabilities,
  VehiclesApiResponse
} from "@/types/autto";

// Mirrors the exact key check used by src/lib/intentParser.ts (LOX-01).
// Returns booleans only, never the secret value itself.
function readRuntimeCapabilities(): RuntimeCapabilities {
  const geminiKey = process.env.GEMINI_API_KEY;
  const hasGeminiKey = Boolean(
    geminiKey &&
      geminiKey !== "your_server_side_gemini_api_key_here" &&
      geminiKey.length > 15
  );

  const groqKey = process.env.GROQ_API_KEY;
  const hasGroqKey = Boolean(
    groqKey &&
      groqKey !== "your_optional_groq_key_here" &&
      groqKey.length > 20
  );

  const hasTwilioConfig = Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_WHATSAPP_FROM &&
      process.env.TWILIO_ACCOUNT_SID !== "your_optional_twilio_sid"
  );

  return {
    hasGeminiKey,
    hasGroqKey,
    hasCloudVoice: hasGroqKey,
    hasTwilioConfig,
    modeLabel: hasGeminiKey
      ? "Gemini NLU Live"
      : hasGroqKey
      ? "Groq configured (deterministic fallback)"
      : "Local Hinglish Engine (API Key Not Set)",
    merchantVpa: process.env.MERCHANT_UPI_VPA || "autocraftgarage@okaxis",
    merchantName:
      process.env.MERCHANT_DISPLAY_NAME || "AutoCraft Garage & Service"
  };
}

export async function GET(): Promise<NextResponse<VehiclesApiResponse>> {
  try {
    const state = loadDatabaseState();
    return NextResponse.json({
      ok: true,
      state,
      catalogCount: WORKSHOP_CATALOG.length,
      catalog: WORKSHOP_CATALOG,
      runtimeCapabilities: readRuntimeCapabilities()
    });
  } catch (err: unknown) {
    // A corrupt file is refused on purpose. Say so in the shape the console
    // already renders, instead of a 500 the user reads as "server is down".
    const message =
      err instanceof Error ? err.message : "Workshop database is unreadable.";
    return NextResponse.json({ ok: false, error: message }, { status: 503 });
  }
}

const withinRateLimit = createRateLimiter(30);

const VehicleActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("SWITCH_BAY"),
    vehicleRegNormalized: z.string().min(4).max(32)
  }),
  z.object({
    action: z.literal("UPSERT_VEHICLE"),
    spokenIdentifier: z.string().min(3).max(32),
    makeModelHint: z.string().max(60).optional(),
    customerPhoneSpoken: z.string().max(24).optional(),
    customerNameSpoken: z.string().max(60).optional()
  }),
  z.object({
    action: z.literal("RESET_DEMO_SEED")
  })
]);

export async function POST(
  req: NextRequest
): Promise<NextResponse<VehiclesApiResponse>> {
  if (!isTrustedBrowserRequest(req)) {
    return NextResponse.json(CROSS_SITE_REJECTION, { status: 403 });
  }

  const clientKey =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!withinRateLimit(clientKey)) {
    return NextResponse.json(
      { ok: false, error: "Too many workshop requests. Wait a minute." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const payload = VehicleActionSchema.parse(body);

    switch (payload.action) {
      case "RESET_DEMO_SEED": {
        const freshState = resetDatabaseToSeed();
        return NextResponse.json({
          ok: true,
          state: freshState,
          spokenFeedback: {
            hindiReadback:
              "Workshop demo database reset ho gaya. Gaadi 4821, 1904 aur 8812 tayyar hain.",
            englishReadback:
              "Workshop database reset to clean 3-vehicle floor state."
          }
        });
      }

      case "SWITCH_BAY": {
        const state = loadDatabaseState();
        const target = state.vehicles[payload.vehicleRegNormalized];
        if (!target) {
          return NextResponse.json(
            { ok: false, error: "Vehicle bay not found" },
            { status: 404 }
          );
        }
        state.activeBayVehicleReg = target.vehicleRegNormalized;
        const recall = buildSpokenHistoryRecallBriefing(target);
        const saved = saveDatabaseState(state);

        return NextResponse.json({
          ok: true,
          state: saved,
          spokenFeedback: {
            hindiReadback: recall.hindiReadback,
            englishReadback: recall.englishReadback
          }
        });
      }

      case "UPSERT_VEHICLE": {
        const state = loadDatabaseState();
        const { vehicle, isReturningVehicle } = upsertVehicleAndOpenBay(state, {
          spokenIdentifier: payload.spokenIdentifier,
          makeModelHint: payload.makeModelHint,
          customerPhoneSpoken: payload.customerPhoneSpoken,
          customerNameSpoken: payload.customerNameSpoken
        });

        const recall = buildSpokenHistoryRecallBriefing(vehicle);
        const saved = saveDatabaseState(state);

        return NextResponse.json({
          ok: true,
          isReturningVehicle,
          state: saved,
          spokenFeedback: {
            hindiReadback: recall.hindiReadback,
            englishReadback: recall.englishReadback
          }
        });
      }

      default:
        return assertNever(payload);
    }
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to update vehicle bay";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}