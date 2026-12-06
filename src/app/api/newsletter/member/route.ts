import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { verifyRequestUser } from "@/lib/auth/server";
import {
  removeMemberSubscriber,
  setMemberSubscription,
} from "@/lib/mail/subscriptions";

export async function POST(request: Request) {
  const user = await verifyRequestUser(request);
  if (!user)
    return NextResponse.json(
      { message: "Sign in to update this setting." },
      { status: 401 },
    );
  const body = await request.json().catch(() => ({}));
  if (typeof body.active !== "boolean")
    return NextResponse.json(
      { message: "Invalid preference." },
      { status: 400 },
    );
  try {
    const ip =
      (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
    const message = await setMemberSubscription(
      user.email ?? "",
      user.uid,
      body.active,
      ip,
    );
    return NextResponse.json({ message });
  } catch (error) {
    return NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Could not update preference.",
      },
      { status: 400 },
    );
  }
}

export async function DELETE(request: Request) {
  const user = await verifyRequestUser(request);
  if (!user)
    return NextResponse.json(
      { message: "Sign in to update this setting." },
      { status: 401 },
    );
  await removeMemberSubscriber(user.email ?? "", user.uid);
  return NextResponse.json({ ok: true });
}
