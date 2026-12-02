"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";

import { ActionState, registerSchema, toFieldErrors } from "@/lib/definitions";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/dal";
import { ROLE_LABELS, STAFF_ROLES } from "@/lib/roles";
import { hashPassword } from "@/lib/password";

function toObject(formData: FormData): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") result[key] = value;
  }
  return result;
}

async function requireAdmin(): Promise<
  { ok: true; adminId: string } | { ok: false; state: ActionState }
> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, state: { message: "You must be signed in." } };
  }
  if (user.role !== "ADMIN") {
    return {
      ok: false,
      state: { message: "You are not authorized to perform this action." },
    };
  }
  return { ok: true, adminId: user.id };
}

const updateRoleSchema = z.object({
  userId: z.string().min(1, "User is required."),
  role: z.enum(STAFF_ROLES),
});

const createStaffSchema = registerSchema.safeExtend({ role: z.enum(STAFF_ROLES) });

export async function createStaffAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.state;
  const parsed = createStaffSchema.safeParse(toObject(formData));
  if (!parsed.success) return { errors: toFieldErrors(parsed.error) };
  const { name, email, password, role } = parsed.data;
  try {
    const passwordHash = await hashPassword(password);
    const created = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM User WHERE id = ${auth.adminId} FOR UPDATE`;
      const actor = await tx.user.findUnique({ where: { id: auth.adminId } });
      if (!actor?.isActive || actor.deletedAt || actor.role !== "ADMIN") return false;
      const user = await tx.user.create({ data: { name, email, passwordHash, role } });
      await tx.userAccountEvent.create({
        data: { actorId: actor.id, subjectId: user.id, type: "CREATED", newRole: role },
      });
      return true;
    });
    if (!created) return { message: "You are not authorized to perform this action." };
  } catch (error) {
    if ((error as { code?: string })?.code === "P2002") {
      return { errors: { email: ["An account with this email already exists."] } };
    }
    return { message: "Could not create the staff account. Please try again." };
  }
  revalidatePath("/admin");
  revalidatePath("/admin/users");
  return { ok: true, message: `${ROLE_LABELS[role]} account created.` };
}

export async function updateUserRoleAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.state;

  const parsed = updateRoleSchema.safeParse(toObject(formData));
  if (!parsed.success) {
    return { errors: toFieldErrors(parsed.error) };
  }

  const { userId, role } = parsed.data;
  if (userId === auth.adminId) {
    return { message: "You cannot change your own role." };
  }

  return changeAccount(auth.adminId, userId, { role });
}

const setActiveSchema = z.object({
  userId: z.string().min(1, "User is required."),
  isActive: z.enum(["true", "false"]),
});

export async function setUserActiveAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.state;

  const parsed = setActiveSchema.safeParse(toObject(formData));
  if (!parsed.success) return { errors: toFieldErrors(parsed.error) };

  const { userId, isActive } = parsed.data;
  if (userId === auth.adminId) {
    return { message: "You cannot deactivate your own account." };
  }
  return changeAccount(auth.adminId, userId, { isActive: isActive === "true" });
}

export async function deleteUserAccountAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.state;

  const userId = formData.get("userId");
  if (typeof userId !== "string" || !userId) return { message: "User is required." };
  if (userId === auth.adminId) return { message: "You cannot delete your own account." };
  return changeAccount(auth.adminId, userId, { deleteAccount: true });
}

type AccountChange = { role: (typeof STAFF_ROLES)[number] }
  | { isActive: boolean }
  | { deleteAccount: true };

async function changeAccount(
  adminId: string,
  userId: string,
  change: AccountChange,
): Promise<ActionState> {
  let result: ActionState;
  try {
    result = await prisma.$transaction(async (tx) => {
      // Use current locking reads so concurrent changes cannot remove both admins.
      const admins = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM User WHERE role = 'ADMIN' AND isActive = TRUE AND deletedAt IS NULL
        ORDER BY id FOR UPDATE
      `;
      if (!admins.some(({ id }) => id === adminId)) {
        return { message: "You are not authorized to perform this action." };
      }

      await tx.$queryRaw`SELECT id FROM User WHERE id = ${userId} FOR UPDATE`;
      const target = await tx.user.findUnique({ where: { id: userId } });
      if (!target) return { message: "User not found." };
      if (target.deletedAt) return { message: "This account has been deleted." };
      if ("role" in change && target.role === "CANDIDATE") {
        return { message: "Candidate roles cannot be changed." };
      }
      if (("role" in change && target.role === change.role)
        || ("isActive" in change && target.isActive === change.isActive)) {
        return { ok: true, message: "Account already has the requested settings." };
      }

      const losesAdminAccess = "role" in change ? change.role !== "ADMIN"
        : "isActive" in change ? !change.isActive : true;
      if (target.role === "ADMIN" && target.isActive && losesAdminAccess && admins.length <= 1) {
        return { message: "At least one administrator must remain active." };
      }

      const event = "role" in change
        ? { type: "ROLE_CHANGED" as const, previousRole: target.role, newRole: change.role }
        : { type: "deleteAccount" in change ? "DELETED" as const
          : change.isActive ? "REACTIVATED" as const : "DEACTIVATED" as const };
      const data: Prisma.UserUpdateInput = "deleteAccount" in change
        ? { isActive: false, deletedAt: new Date() }
        : change;
      await tx.user.update({
        where: { id: userId },
        data: { ...data, accessVersion: { increment: 1 } },
      });
      await tx.userSession.deleteMany({ where: { userId } });
      await tx.passwordResetToken.deleteMany({ where: { userId } });
      await tx.adminSignInChallenge.deleteMany({ where: { userId } });
      await tx.userAccountEvent.create({ data: { actorId: adminId, subjectId: userId, ...event } });

      const messages = {
        ROLE_CHANGED: "User role updated.",
        DEACTIVATED: "User account deactivated. Active sessions have been revoked.",
        REACTIVATED: "User account reactivated.",
        DELETED: "User account deleted. Recruitment records have been retained.",
      };
      return { ok: true, message: messages[event.type] };
    });
  } catch (error) {
    console.error("Could not update the user account", error);
    return { message: "Could not update the user account. Please try again." };
  }

  if (result?.ok) {
    revalidatePath("/admin");
    revalidatePath("/admin/users");
  }
  return result;
}

const assignRecruiterSchema = z.object({
  jobId: z.string().min(1, "Job is required."),
  recruiterEmail: z
    .string()
    .trim()
    .transform((value) => value.toLowerCase()),
});

export async function assignRecruiterAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.state;

  const parsed = assignRecruiterSchema.safeParse(toObject(formData));
  if (!parsed.success) {
    return { errors: toFieldErrors(parsed.error) };
  }

  const { jobId, recruiterEmail } = parsed.data;

  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) {
    return { message: "Job vacancy not found." };
  }

  if (recruiterEmail === "") {
    await prisma.job.update({
      where: { id: jobId },
      data: { recruiterId: null },
    });
    revalidatePath("/admin/jobs");
    revalidatePath(`/recruiter/jobs/${jobId}`);
    return { ok: true, message: "Recruiter assignment cleared." };
  }

  const recruiter = await prisma.user.findUnique({
    where: { email: recruiterEmail },
  });
  if (!recruiter || recruiter.role !== "RECRUITER" || !recruiter.isActive || recruiter.deletedAt) {
    return {
      message: "No active recruiter account matches that email address.",
    };
  }

  await prisma.job.update({
    where: { id: jobId },
    data: { recruiterId: recruiter.id },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/jobs");
  revalidatePath("/recruiter/jobs");
  revalidatePath(`/recruiter/jobs/${jobId}`);
  return { ok: true, message: `Assigned to ${recruiter.name}.` };
}
