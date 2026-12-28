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
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > 4096)
    return Response.json({ error: "Request is too large." }, { status: 413 });
  if (
    request.headers
      .get("content-type")
      ?.split(";", 1)[0]
      .trim()
      .toLowerCase() !== "application/json"
  )
    return Response.json(
      { error: "Enter a valid email address." },
      { status: 400 },
    );
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new Error("Request body is missing.");
    const chunks: Uint8Array[] = [];
    let length = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 4096) {
        await reader.cancel();
        return Response.json(
          { error: "Request is too large." },
          { status: 413 },
        );
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const body: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (
      typeof body !== "object" ||
      body === null ||
      !("email" in body) ||
      typeof body.email !== "string" ||
      Object.keys(body).some((key) => key !== "email")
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
