import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  return NextResponse.json(
    { ok: true, service: "autto", timestamp: new Date().toISOString() },
    { status: 200 }
  );
}
