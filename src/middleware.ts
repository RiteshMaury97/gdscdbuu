import { NextRequest, NextResponse } from "next/server";
import { clientEnv } from "@/lib/env";
import { contentSecurityPolicy } from "@/lib/security-headers";

function buildPageSecurityPolicy() {
  const nonce = btoa(crypto.randomUUID());
  const imageKitOrigin = clientEnv.imageKitUrlEndpoint
    ? new URL(clientEnv.imageKitUrlEndpoint).origin
    : "https://ik.imagekit.io";
  const firebaseAuthOrigin = clientEnv.firebaseAuthDomain
    ? `https://${clientEnv.firebaseAuthDomain}`
    : undefined;
  const policy = contentSecurityPolicy({
    nonce,
    imageKitOrigin,
    firebaseAuthOrigin,
    development: process.env.NODE_ENV !== "production",
  });
  return { nonce, policy };
}

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const protectedRoute = [
    "/dashboard",
    "/profile",
    "/my-events",
    "/my-certificates",
    "/settings",
    "/team/tasks",
    "/team/todo",
    "/team/productivity",
    "/admin",
  ].some((path) => pathname === path || pathname.startsWith(`${path}/`));
  if (protectedRoute && !request.cookies.has("gdg_session")) {
    const login = new URL("/login", request.url);
    login.searchParams.set(
      "next",
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
    );
    const response = NextResponse.redirect(login);
    response.headers.set("Content-Security-Policy", buildPageSecurityPolicy().policy);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
  const requestHeaders = new Headers(request.headers);
  const { nonce, policy } = buildPageSecurityPolicy();
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policy);
  if (protectedRoute)
    requestHeaders.set("x-gdg-path", `${pathname}${request.nextUrl.search}`);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  if (protectedRoute)
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)",
  ],
};
