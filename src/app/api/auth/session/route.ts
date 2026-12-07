import { NextResponse } from "next/server";
import {
  createSessionCookie,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
} from "@/lib/auth/server";

export const runtime = "nodejs";
export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token)
    return NextResponse.json(
      { error: "Sign in is required." },
      { status: 401 },
    );
  try {
    const cookie = await createSessionCookie(token);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE, cookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE / 1000,
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: "Could not create a sign-in session." },
      { status: 401 },
    );
  }
}
