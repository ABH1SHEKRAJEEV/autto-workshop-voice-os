import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { loadDatabaseState, saveDatabaseState } from "@/lib/db";
import { settleJobCardAndArchiveHistory } from "@/lib/billingEngine";
import { normalizeIndianPhoneE164 } from "@/lib/plateNormalizer";
import { buildLockedUpiPaymentPayload } from "@/lib/upiGenerator";
import {
  CROSS_SITE_REJECTION,
  createRateLimiter,
  isTrustedBrowserRequest
} from "@/lib/requestGuard";

const withinRateLimit = createRateLimiter(20);
import {
  SendWhatsAppApiResponse,
  WhatsAppDispatchRecord
} from "@/types/autto";

const whatsappRateBuckets = new Map<string, number[]>();
const MAX_WHATSAPP_PER_MINUTE = Number(
  process.env.RATE_LIMIT_MAX_REQ_PER_MIN || 20
);

function checkWhatsAppRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const timestamps = (whatsappRateBuckets.get(clientKey) || []).filter(
    (t) => t > windowStart
  );
  if (timestamps.length >= MAX_WHATSAPP_PER_MINUTE) {
    return false;
  }
  timestamps.push(now);
  whatsappRateBuckets.set(clientKey, timestamps);
  return true;
}

const SendWhatsAppRequestSchema = z.object({
  vehicleRegNormalized: z.string().min(4).max(32),
  overrideCustomerPhone: z.string().max(24).optional(),
  paymentCollectedInr: z.number().min(0).max(500000).optional(),
  paymentMode: z.enum(["UPI", "CASH", "MIXED", "UDHAAR_ONLY"]).optional()
});

export async function POST(
  req: NextRequest
): Promise<NextResponse<SendWhatsAppApiResponse>> {
  if (!isTrustedBrowserRequest(req)) {
    return NextResponse.json(CROSS_SITE_REJECTION, { status: 403 });
  }

  const clientKey =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!withinRateLimit(clientKey)) {
    return NextResponse.json(
      { ok: false, error: "Too many dispatch requests. Wait a minute." },
      { status: 429 }
    );
  }

  const clientIp =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local-shop-bay";

  if (!checkWhatsAppRateLimit(clientIp)) {
    return NextResponse.json(
      {
        ok: false,
        error: "WhatsApp dispatch rate limit reached. Please wait a minute."
      },
      { status: 429 }
    );
  }

  try {
    const rawBody = await req.json();
    const payload = SendWhatsAppRequestSchema.parse(rawBody);

    const state = loadDatabaseState();
    const vehicle = state.vehicles[payload.vehicleRegNormalized];

    if (!vehicle) {
      return NextResponse.json(
        { ok: false, error: "Vehicle not found in workshop database" },
        { status: 404 }
      );
    }

    if (payload.overrideCustomerPhone) {
      const validatedPhone = normalizeIndianPhoneE164(
        payload.overrideCustomerPhone
      );
      if (!validatedPhone) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Invalid Indian mobile number (LOX-03). Must be a valid 10-digit number starting with 6-9."
          },
          { status: 400 }
        );
      }
      vehicle.customerWhatsappE164 = validatedPhone.e164;
      vehicle.customerPhoneDisplay = validatedPhone.display;
    }

    const activeJob = vehicle.activeJobCardId
      ? state.jobCards[vehicle.activeJobCardId]
      : undefined;

    if (!activeJob) {
      return NextResponse.json(
        { ok: false, error: "No active job card found for this vehicle" },
        { status: 404 }
      );
    }

    const settlement = settleJobCardAndArchiveHistory(vehicle, activeJob, {
      rawUtterance: `${vehicle.shortCode} ka report aur bill WhatsApp karo`,
      paymentCollectedInr:
        payload.paymentCollectedInr !== undefined
          ? payload.paymentCollectedInr
          : activeJob.amountPaidInr > 0
          ? activeJob.amountPaidInr
          : activeJob.grandTotalInr,
      paymentMode: payload.paymentMode || "UPI"
    });

    const amountDueForUpi =
      activeJob.udhaarLoggedThisJobInr > 0
        ? activeJob.udhaarLoggedThisJobInr
        : activeJob.grandTotalInr;

    const upiPayload = buildLockedUpiPaymentPayload({
      amountInr: amountDueForUpi,
      vehicleRegDisplay: vehicle.vehicleRegDisplay,
      jobId: activeJob.jobId,
      serverMerchantVpa: process.env.MERCHANT_UPI_VPA,
      serverMerchantName: process.env.MERCHANT_DISPLAY_NAME
    });

    const replacedPartsLines = activeJob.lineItems.map(
      (item) =>
        `- ${item.canonicalName} (x${item.quantity}): Rs ${item.lineTotalInr}`
    );

    const formattedWhatsAppMessage = [
      `*${state.workshopName} - Digital Job Card & Diagnostic Report*`,
      `Vehicle: *${vehicle.vehicleRegDisplay}* (${vehicle.makeModel})`,
      `Customer: ${vehicle.customerName}`,
      ``,
      `*1. Diagnostic Findings:*`,
      ...(activeJob.reportedSymptoms.length > 0
        ? activeJob.reportedSymptoms.map((s) => `- Issue: ${s}`)
        : []),
      ...(activeJob.diagnosticFindings.length > 0
        ? activeJob.diagnosticFindings.map((d) => `- Work Done: ${d}`)
        : ["- Standard workshop inspection completed"]),
      ``,
      `*2. Parts & Labour Billed:*`,
      ...(replacedPartsLines.length > 0
        ? replacedPartsLines
        : ["- Workshop inspection"]),
      ``,
      `*3. Advisory for Next Service:*`,
      ...(activeJob.advisoriesForNextVisit.length > 0
        ? activeJob.advisoriesForNextVisit.map((a) => `- Alert: ${a}`)
        : ["- No pending warnings"]),
      ``,
      `*Total Bill:* Rs ${activeJob.grandTotalInr} (incl. GST Rs ${activeJob.totalGstInr})`,
      `*Paid Now:* Rs ${activeJob.amountPaidInr} (${activeJob.paymentMode})`,
      `*Balance Udhaar:* Rs ${activeJob.udhaarLoggedThisJobInr}`,
      ...(activeJob.udhaarLoggedThisJobInr > 0
        ? [`*Pay via UPI:* ${upiPayload.upiUri}`]
        : [])
    ].join("\n");

    const dispatchRecord: WhatsAppDispatchRecord = {
      dispatchId: `WA-${vehicle.shortCode}-${crypto.randomUUID().slice(0, 8)}`,
      jobId: activeJob.jobId,
      vehicleRegDisplay: vehicle.vehicleRegDisplay,
      makeModel: vehicle.makeModel,
      customerName: vehicle.customerName,
      customerWhatsappE164: vehicle.customerWhatsappE164,
      diagnosticSummaryLines: [
        ...activeJob.reportedSymptoms,
        ...activeJob.diagnosticFindings
      ],
      replacedPartsLines,
      nextVisitAdvisories: activeJob.advisoriesForNextVisit,
      grandTotalInr: activeJob.grandTotalInr,
      amountPaidInr: activeJob.amountPaidInr,
      balanceUdhaarInr: activeJob.udhaarLoggedThisJobInr,
      upiIntentUri: upiPayload.upiUri,
      merchantVpaLocked: upiPayload.merchantVpa,
      formattedWhatsAppMessage,
      deliveryMode: "SANDBOX_PREVIEW_READY",
      dispatchedAtIso: new Date().toISOString()
    };

    state.dispatches.unshift(dispatchRecord);
    const savedState = saveDatabaseState(state);

    // Send after saving. Twilio can take four seconds, and holding an unsaved
    // snapshot across that await lets a concurrent bill or undo overwrite it.
    const twilioSid = process.env.TWILIO_ACCOUNT_SID;
    const twilioToken = process.env.TWILIO_AUTH_TOKEN;
    const twilioFrom = process.env.TWILIO_WHATSAPP_FROM;
    let deliveredLive = false;

    if (
      twilioSid &&
      twilioToken &&
      twilioFrom &&
      twilioSid !== "your_optional_twilio_sid"
    ) {
      try {
        const formData = new URLSearchParams();
        formData.append("To", `whatsapp:${vehicle.customerWhatsappE164}`);
        formData.append("From", twilioFrom);
        formData.append("Body", formattedWhatsAppMessage);

        const twilioRes = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
          {
            method: "POST",
            headers: {
              Authorization:
                "Basic " +
                Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64"),
              "Content-Type": "application/x-www-form-urlencoded"
            },
            body: formData.toString(),
            signal: AbortSignal.timeout(4000)
          }
        );
        deliveredLive = twilioRes.ok;
      } catch {
        deliveredLive = false;
      }
    }

    if (deliveredLive) {
      dispatchRecord.deliveryMode = "LIVE_API_SENT";
      const persisted = loadDatabaseState();
      const stored = persisted.dispatches.find(
        (entry) => entry.dispatchId === dispatchRecord.dispatchId
      );
      if (stored) stored.deliveryMode = "LIVE_API_SENT";
      saveDatabaseState(persisted);
    }

    return NextResponse.json({
      ok: true,
      dispatch: dispatchRecord,
      spokenFeedback: {
        hindiReadback: settlement.hindiReadback,
        englishReadback: settlement.englishReadback
      },
      state: deliveredLive ? loadDatabaseState() : savedState
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to dispatch WhatsApp report";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}