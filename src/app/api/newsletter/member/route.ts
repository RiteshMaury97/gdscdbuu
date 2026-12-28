import { NextResponse } from "next/server";
import { verifyRequestUser } from "@/lib/auth/server";
import {
  removeMemberSubscriber,
  setMemberSubscription,
} from "@/lib/mail/subscriptions";
import {
  hasSameOrigin,
  readJsonBody,
  requestIdentity,
} from "@/lib/request-security";

export async function POST(request: Request) {
  if (!hasSameOrigin(request))
    return NextResponse.json({ message: "Request rejected." }, { status: 403 });
  const user = await verifyRequestUser(request);
  if (!user)
    return NextResponse.json(
      { message: "Sign in to update this setting." },
      { status: 401 },
    );
  const parsed = await readJsonBody(request, 2048);
  if (
    !parsed.ok ||
    !parsed.value ||
    typeof parsed.value !== "object" ||
    Array.isArray(parsed.value)
  )
    return NextResponse.json(
      { message: "Invalid preference." },
      { status: parsed.ok ? 400 : parsed.status },
    );
  const body = parsed.value as Record<string, unknown>;
  if (Object.keys(body).length !== 1 || !Object.hasOwn(body, "active"))
    return NextResponse.json(
      { message: "Invalid preference." },
      { status: 400 },
    );
  if (typeof body.active !== "boolean")
    return NextResponse.json(
      { message: "Invalid preference." },
      { status: 400 },
    );
  try {
    const ip = requestIdentity(request);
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
  if (!hasSameOrigin(request))
    return NextResponse.json({ message: "Request rejected." }, { status: 403 });
  const user = await verifyRequestUser(request);
  if (!user)
    return NextResponse.json(
      { message: "Sign in to update this setting." },
      { status: 401 },
    );
  await removeMemberSubscriber(user.email ?? "", user.uid);
  return NextResponse.json({ ok: true });
}
