"use server";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  toFieldErrors,
  type ActionState,
} from "@/lib/definitions";
import { candidateRequestAllowed } from "@/lib/candidate-rate-limit";
import { candidateVerificationPending } from "@/lib/candidate-verification";
import { prisma } from "@/lib/db";
import { sendCandidateActivationEmail } from "@/lib/email/candidate-activation-email";
import { schedulePasswordResetEmail } from "@/lib/email/password-reset-email";
import { env } from "@/lib/env";
import { flashFeedback } from "@/lib/flash-feedback";
import { roleHome } from "@/lib/navigation";
import { hashPassword, verifyPassword } from "@/lib/password";
import { rateLimit } from "@/lib/rate-limit";
import { createSession, deleteSession } from "@/lib/session";
import { handleSignInFailure, readForSignIn } from "@/lib/sign-in-availability";

function formValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function hashToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

const ACTIVATION_TTL_MS = 24 * 60 * 60 * 1000;
const ACTIVATION_RESEND_DELAY_MS = 60_000;

function issueActivationLink() {
  const origin = new URL(env.appUrl);
  if (env.isProduction && (origin.protocol !== "https:" || origin.username || origin.password)) {
    throw new Error("APP_URL must be an HTTPS origin for candidate activation.");
  }
  const token = randomBytes(32).toString("hex");
  const url = new URL("/activate-account", origin.origin);
  url.searchParams.set("token", token);
  return {
    url: url.toString(),
    data: {
      activationTokenHash: hashToken(token),
      activationExpiresAt: new Date(Date.now() + ACTIVATION_TTL_MS),
    },
  };
}

/** Only allow same-site absolute paths to prevent open redirects. */
function safeNextPath(value: string): string | null {
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) {
    return value;
  }
  return null;
}

export async function registerAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = registerSchema.safeParse({
    name: formValue(formData, "name"),
    email: formValue(formData, "email"),
    password: formValue(formData, "password"),
    confirmPassword: formValue(formData, "confirmPassword"),
  });

  if (!parsed.success) {
    return { errors: toFieldErrors(parsed.error) };
  }

  const { name, email, password } = parsed.data;

  // Registration is always a Candidate account. The role is never read from
  // client input, so users cannot self-assign privileged roles.
  if (!(await candidateRequestAllowed("register", email, 5))) {
    return { message: "Too many attempts. Please try again shortly." };
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) redirect("/check-email");

  const activation = issueActivationLink();
  try {
    const passwordHash = await hashPassword(password);
    await prisma.user.create({
      data: { name, email, passwordHash, role: "CANDIDATE", ...activation.data },
    });
  } catch (error) {
    if ((error as { code?: string })?.code === "P2002") redirect("/check-email");
    return { message: "Could not create your account. Please try again." };
  }

  await sendCandidateActivationEmail(email, activation.url);
  redirect("/check-email");
}

export async function activateCandidateAction(formData: FormData): Promise<void> {
  const token = formValue(formData, "token");
  if (!/^[0-9a-f]{64}$/.test(token)) redirect("/activate-account/invalid");

  const activationTokenHash = hashToken(token);
  if (!(await candidateRequestAllowed("confirm", activationTokenHash, 10))) {
    redirect("/activate-account/invalid");
  }

  const where = {
    role: "CANDIDATE" as const,
    isActive: true,
    deletedAt: null,
    emailVerifiedAt: null,
    activationTokenHash,
  };
  const user = await prisma.user.findFirst({
    where,
    select: { id: true, passwordHash: true, activationExpiresAt: true, accessVersion: true },
  });
  if (!user?.activationExpiresAt) redirect("/activate-account/invalid");
  if (user.activationExpiresAt <= new Date()) redirect("/activate-account/expired");

  const password = formValue(formData, "password");
  if (!password || password.length > 128 || !(await verifyPassword(password, user.passwordHash))) {
    await flashFeedback("activation-password-invalid");
    redirect(`/activate-account?token=${token}`);
  }

  const now = new Date();
  const activated = await prisma.user.updateMany({
    where: {
      ...where,
      id: user.id,
      passwordHash: user.passwordHash,
      accessVersion: user.accessVersion,
      activationExpiresAt: { gt: now },
    },
    data: { emailVerifiedAt: now, activationTokenHash: null, activationExpiresAt: null },
  });
  if (!activated.count) {
    const current = await prisma.user.findFirst({ where, select: { activationExpiresAt: true } });
    redirect(current?.activationExpiresAt && current.activationExpiresAt <= new Date()
      ? "/activate-account/expired" : "/activate-account/invalid");
  }
  (await cookies()).set("candidate_activation_success", "1", {
    httpOnly: true,
    secure: env.isProduction || env.cookieSecure,
    sameSite: "lax",
    path: "/activate-account/success",
    maxAge: 120,
  });
  redirect("/activate-account/success");
}

export async function loginAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const result = await handleSignInFailure("password sign-in", () => signIn(formData));
  if (typeof result === "string") redirect(result);
  return result;
}

async function signIn(formData: FormData): Promise<ActionState | string> {
  const parsed = loginSchema.safeParse({
    email: formValue(formData, "email"),
    password: formValue(formData, "password"),
  });

  if (!parsed.success) {
    return { errors: toFieldErrors(parsed.error) };
  }

  const { email, password } = parsed.data;

  const resend = formValue(formData, "intent") === "resend-activation";
  if (resend && !(await candidateRequestAllowed("resend", email, 5))) {
    return { message: "Too many requests. Please try again shortly." };
  }
  const limit = rateLimit(`login:${email}`, 10, 60_000);
  if (!limit.ok) {
    return {
      message: "Too many login attempts. Please wait a moment and try again.",
    };
  }

  const user = await readForSignIn(() => prisma.user.findUnique({ where: { email } }));

  // Always run a comparison to keep timing similar whether or not the account
  // exists, then return a generic error so we never reveal account existence.
  const passwordMatches =
    user !== null && (await verifyPassword(password, user.passwordHash));

  if (!user || !passwordMatches || user.role === "ADMIN") {
    return { message: "Invalid email or password." };
  }

  if (!user.isActive || user.deletedAt) {
    return { message: "This account has been deactivated." };
  }

  if (candidateVerificationPending(user)) {
    if (!resend) {
      return { message: "Activate your account using the link in your email before signing in." };
    }

    const activation = issueActivationLink();
    const renewed = await prisma.user.updateMany({
      where: {
        id: user.id,
        role: "CANDIDATE",
        isActive: true,
        deletedAt: null,
        emailVerifiedAt: null,
        activationTokenHash: user.activationTokenHash,
        accessVersion: user.accessVersion,
        passwordHash: user.passwordHash,
        OR: [
          { activationExpiresAt: null },
          { activationExpiresAt: { lte: new Date(Date.now() + ACTIVATION_TTL_MS - ACTIVATION_RESEND_DELAY_MS) } },
        ],
      },
      data: activation.data,
    });
    if (!renewed.count) {
      return { message: "Check your inbox or wait a minute before requesting another activation link." };
    }
    const { delivered } = await sendCandidateActivationEmail(user.email, activation.url);
    return delivered
      ? { ok: true, message: "A new activation link has been sent. Check your email." }
      : { message: "We could not send the activation email. Please try again in a minute." };
  }

  if (resend) {
    return { message: "Your account is already active. Select Sign in to continue." };
  }

  const nextPath = user.role === "CANDIDATE"
    ? null
    : safeNextPath(formValue(formData, "next"));

  const created = await createSession({ userId: user.id, role: user.role }, async (tx) => {
    const current = await tx.user.findUnique({
      where: { id: user.id },
      select: { accessVersion: true, passwordHash: true },
    });
    return current?.accessVersion === user.accessVersion && current.passwordHash === user.passwordHash;
  });
  if (created === "rejected") return { message: "Sign-in could not be completed. Please try again." };
  await flashFeedback("signed-in");
  return nextPath ?? roleHome(user.role);
}

export async function logoutAction(): Promise<void> {
  await deleteSession();
  await flashFeedback("signed-out");
  redirect("/login");
}

export async function forgotPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formValue(formData, "email"),
  });

  if (!parsed.success) {
    return { errors: toFieldErrors(parsed.error) };
  }

  const { email } = parsed.data;

  if (!(await candidateRequestAllowed("forgot", email, 5))) {
    return { message: "Too many requests. Please try again shortly." };
  }

  const user = await prisma.user.findUnique({ where: { email } });

  let resetLink: string | undefined;

  if (user?.isActive && !user.deletedAt) {
    const rawToken = randomBytes(32).toString("hex");
    const issued = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM User WHERE id = ${user.id} FOR UPDATE`;
      const current = await tx.user.findUnique({ where: { id: user.id } });
      if (!current?.isActive || current.deletedAt || current.accessVersion !== user.accessVersion) {
        return false;
      }
      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(rawToken),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
      return true;
    });

    if (issued) {
      const url = new URL("/reset-password", env.appUrl);
      url.searchParams.set("token", rawToken);
      if (env.resendApiKey) {
        schedulePasswordResetEmail(user.email, url.toString());
      } else if (!env.isProduction) {
        resetLink = url.toString();
      }
    }
  }

  return {
    ok: true,
    message:
      "If there is an active account for that email, check your inbox for a password reset link.",
    resetLink,
  };
}

export async function resetPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = resetPasswordSchema.safeParse({
    token: formValue(formData, "token"),
    password: formValue(formData, "password"),
    confirmPassword: formValue(formData, "confirmPassword"),
  });

  if (!parsed.success) {
    return { errors: toFieldErrors(parsed.error) };
  }

  const { token, password } = parsed.data;

  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
  });

  if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
    return {
      errors: { token: ["This reset link is invalid or has expired."] },
    };
  }

  const passwordHash = await hashPassword(password);

  const reset = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM User WHERE id = ${record.userId} FOR UPDATE`;
    const user = await tx.user.findUnique({ where: { id: record.userId } });
    if (!user?.isActive || user.deletedAt) return false;
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (claimed.count === 0) return false;
    const activation = candidateVerificationPending(user) ? issueActivationLink() : undefined;
    await tx.user.update({
      where: { id: record.userId },
      data: { passwordHash, ...activation?.data },
    });
    await tx.userSession.deleteMany({ where: { userId: record.userId } });
    return { email: user.email, activationUrl: activation?.url };
  });
  if (!reset) {
    return { errors: { token: ["This reset link is invalid or has expired."] } };
  }

  if (reset.activationUrl) {
    const { delivered } = await sendCandidateActivationEmail(reset.email, reset.activationUrl);
    await flashFeedback(delivered ? "activation-sent" : "activation-delivery-failed");
    redirect("/check-email");
  }
  await flashFeedback("password-reset");
  redirect("/login?reset=1");
}
