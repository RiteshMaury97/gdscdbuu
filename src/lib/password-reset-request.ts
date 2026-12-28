export type PasswordResetAccount = { uid: string };
export type PasswordResetFailureStage =
  | "rate-limit"
  | "account-lookup"
  | "delivery";

export type PasswordResetRequestDependencies = {
  requesterIdentity: (request: Request) => string;
  checkRequesterLimit: (identity: string) => Promise<boolean>;
  hashEmail: (email: string) => string;
  checkEmailLimit: (emailHash: string) => Promise<boolean>;
  findAccount: (email: string) => Promise<PasswordResetAccount | null>;
  deliverResetLink: (
    account: PasswordResetAccount,
    email: string,
  ) => Promise<void>;
  onFailure: (stage: PasswordResetFailureStage) => void;
};

const genericResponse = {
  message:
    "If an account uses this email, we will email a link to set or reset its password.",
};

function respondWithGenericMessage() {
  return Response.json(genericResponse);
}

export async function handlePasswordResetRequest(
  request: Request,
  dependencies: PasswordResetRequestDependencies,
) {
  let email = "";
  try {
    const body: unknown = await request.json();
    if (
      typeof body !== "object" ||
      body === null ||
      !("email" in body) ||
      typeof body.email !== "string"
    )
      throw new Error("Invalid request body.");
    email = body.email.trim().toLowerCase();
  } catch {
    return Response.json(
      { error: "Enter a valid email address." },
      { status: 400 },
    );
  }

  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 320)
    return Response.json(
      { error: "Enter a valid email address." },
      { status: 400 },
    );

  try {
    const requesterAllowed = await dependencies.checkRequesterLimit(
      dependencies.requesterIdentity(request),
    );
    if (!requesterAllowed) return respondWithGenericMessage();

    const emailHash = dependencies.hashEmail(email);
    const emailAllowed = await dependencies.checkEmailLimit(emailHash);
    if (!emailAllowed) return respondWithGenericMessage();

    let account: PasswordResetAccount | null;
    try {
      account = await dependencies.findAccount(email);
    } catch {
      dependencies.onFailure("account-lookup");
      return respondWithGenericMessage();
    }
    if (!account) return respondWithGenericMessage();

    try {
      await dependencies.deliverResetLink(account, email);
    } catch {
      dependencies.onFailure("delivery");
    }
  } catch {
    dependencies.onFailure("rate-limit");
  }

  return respondWithGenericMessage();
}
