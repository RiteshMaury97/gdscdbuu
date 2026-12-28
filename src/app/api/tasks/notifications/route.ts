import { NextResponse } from "next/server";
import { getAdminFirestore, verifyRequestUser } from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import { gdgPaths } from "@/lib/firestore-paths";
import { canReceiveTaskNotifications } from "@/lib/role-access";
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
    const role = isSuperadmin(user.uid)
      ? "superadmin"
      : String(
          (
            await getAdminFirestore().doc(gdgPaths.access(user.uid)).get()
          ).data()?.organizations?.gdg?.role ?? "member",
        );
    if (!canReceiveTaskNotifications(role))
      return NextResponse.json(
        { notifications: [] },
        { headers: { "Cache-Control": "private, no-store" } },
      );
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
