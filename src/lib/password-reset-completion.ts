export type PasswordResetCompletionDependencies = {
  updatePassword: (uid: string, password: string) => Promise<void>;
  revokeSessions: (uid: string) => Promise<void>;
};

/** Update the credential, then invalidate sessions established with the old credential. */
export async function completePasswordReset(
  uid: string,
  password: string,
  dependencies: PasswordResetCompletionDependencies,
) {
  await dependencies.updatePassword(uid, password);
  await dependencies.revokeSessions(uid);
}
