import { NextResponse } from "next/server";
import { verifyRequestUser } from "@/lib/auth/server";
import { listTaskNotifications } from "@/lib/tasks.server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await verifyRequestUser(request);
  if (!user)
    return NextResponse.json(
      { error: "Sign in is required." },
      { status: 401 },
    );
  try {
    const notifications = await listTaskNotifications(user.uid);
    return NextResponse.json(
      { notifications },
      {
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  } catch {
    return NextResponse.json(
      { error: "Task notifications are temporarily unavailable." },
      { status: 500 },
    );
  }
}
