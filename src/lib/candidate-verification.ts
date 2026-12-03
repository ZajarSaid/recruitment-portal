import "server-only";

export const enforceCandidateVerification =
  process.env.ENFORCE_CANDIDATE_EMAIL_VERIFICATION === "true";

export function candidateVerificationPending(user: {
  role: string;
  emailVerifiedAt: Date | null;
  activationTokenHash: string | null;
  activationExpiresAt: Date | null;
}): boolean {
  return user.role === "CANDIDATE" && !user.emailVerifiedAt &&
    (enforceCandidateVerification || !!user.activationTokenHash || !!user.activationExpiresAt);
}
