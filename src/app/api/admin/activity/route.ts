import { NextResponse } from "next/server";
import { getAdminFirestore, requireUser } from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import { globalActivityPath, PLATFORM_IDS } from "@/lib/firestore-paths";

export const dynamic = "force-dynamic";

function parseDate(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
    ? null
    : value;
}

function timestampDate(value: unknown) {
  if (value instanceof Date) return value;
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof value.toDate === "function"
  ) {
    return (value.toDate as () => Date)();
  }
  return null;
}

export async function GET(request: Request) {
  try {
    const actor = await requireUser();
    if (!isSuperadmin(actor.uid))
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const params = new URL(request.url).searchParams;
    const page = Math.max(
      1,
      Number.parseInt(params.get("page") ?? "1", 10) || 1,
    );
    const fromInput = params.get("from");
    const toInput = params.get("to");
    const from = parseDate(fromInput);
    const to = parseDate(toInput);
    if ((fromInput && !from) || (toInput && !to))
      return NextResponse.json(
        { error: "Enter valid date filters." },
        { status: 400 },
      );
    if (from && to && from > to)
      return NextResponse.json(
        { error: "The start date must be on or before the end date." },
        { status: 400 },
      );

    const requestedPlatform = params.get("platform") ?? "all";
    const platform =
      requestedPlatform === "all"
        ? "all"
        : PLATFORM_IDS.find((id) => id === requestedPlatform);
    if (!platform)
      return NextResponse.json(
        { error: "Choose a valid platform." },
        { status: 400 },
      );

    const query = (params.get("q") ?? "").trim().slice(0, 100).toLowerCase();
    const type = (params.get("type") ?? "").trim().slice(0, 50).toLowerCase();
    const snapshot = await getAdminFirestore()
      .collection(globalActivityPath())
      .orderBy("createdAt", "desc")
      .get();
    const items = snapshot.docs
      .map((doc) => {
        const data = doc.data();
        const createdAt = timestampDate(data.createdAt);
        return {
          id: doc.id,
          uid: String(data.uid ?? ""),
          memberName: String(data.memberName ?? "Member"),
          memberEmail: String(data.memberEmail ?? ""),
          platform: String(data.platform ?? "unknown"),
          website: String(data.website ?? ""),
          type: String(data.activityType ?? "ACTIVITY"),
          description: String(data.description ?? ""),
          targetType: String(data.targetType ?? ""),
          targetId: String(data.targetId ?? ""),
          success: data.success === true,
          createdAt: createdAt?.toISOString() ?? null,
        };
      })
      .filter((item) => {
        if (!item.createdAt) return !from && !to;
        const date = item.createdAt.slice(0, 10);
        return (!from || date >= from) && (!to || date <= to);
      })
      .filter((item) => platform === "all" || item.platform === platform)
      .filter((item) => !type || item.type.toLowerCase() === type)
      .filter(
        (item) =>
          !query ||
          `${item.memberName} ${item.memberEmail} ${item.uid} ${item.platform} ${item.website} ${item.type} ${item.description} ${item.targetType} ${item.targetId}`
            .toLowerCase()
            .includes(query),
      )
      .sort(
        (a, b) =>
          (b.createdAt ?? "").localeCompare(a.createdAt ?? "") ||
          b.id.localeCompare(a.id),
      );

    const limit = 10;
    const start = (page - 1) * limit;
    return NextResponse.json({
      items: items.slice(start, start + limit),
      page,
      limit,
      total: items.length,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not load central activity." },
      { status: 500 },
    );
  }
}
