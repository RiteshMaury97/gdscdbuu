export const STEP_UP_MAX_AGE_SECONDS = 5 * 60;

export function requiresAdminMfa(role: string) {
  return role === "admin" || role === "lead" || role === "superadmin";
}

export function hasSecondFactor(secondFactor: unknown) {
  return secondFactor === "totp";
}

export function isRecentAuthentication(
  authTime: unknown,
  nowSeconds = Math.floor(Date.now() / 1000),
  maxAgeSeconds = STEP_UP_MAX_AGE_SECONDS,
) {
  return (
    typeof authTime === "number" &&
    Number.isFinite(authTime) &&
    authTime <= nowSeconds &&
    nowSeconds - authTime <= maxAgeSeconds
  );
}
