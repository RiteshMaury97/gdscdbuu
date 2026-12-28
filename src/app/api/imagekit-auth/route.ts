import { NextResponse } from "next/server";

export const runtime = "nodejs";

/** Prevent old clients from receiving unscoped client upload credentials. */
export async function POST() {
  return NextResponse.json(
    { error: "Direct upload credentials are no longer issued." },
    { status: 410 },
  );
}
