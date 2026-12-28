const credentialFailureMessage =
  "Email or password is incorrect. Please try again.";
const temporaryFailureMessage =
  "Sign-in is temporarily unavailable. Please try again shortly.";

function firebaseAuthErrorCode(error: unknown) {
  if (
    typeof error !== "object" ||
    error === null ||
    !("code" in error) ||
    typeof error.code !== "string"
  )
    return "";
  return error.code;
}

export function getLoginErrorMessage(error: unknown) {
  const code = firebaseAuthErrorCode(error);
  if (
    code === "auth/user-not-found" ||
    code === "auth/user-disabled" ||
    code === "auth/wrong-password" ||
    code === "auth/invalid-credential" ||
    code === "auth/invalid-login-credentials"
  )
    return credentialFailureMessage;

  if (code === "auth/invalid-email") return "Enter a valid email address.";
  if (code === "auth/network-request-failed")
    return "Could not connect. Check your internet connection and try again.";
  if (code === "auth/internal-error" || code === "auth/too-many-requests")
    return temporaryFailureMessage;

  return "Could not sign in. Please try again.";
}
