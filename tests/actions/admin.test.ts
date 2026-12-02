import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  assignRecruiterAction,
  createStaffAction,
  deleteUserAccountAction,
  setUserActiveAction,
  updateUserRoleAction,
} from "@/lib/actions/admin";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/dal";
import { resetRateLimits } from "@/lib/rate-limit";
import { loginAction, resetPasswordAction } from "@/lib/actions/auth";
import { createHash } from "node:crypto";
import { createSession, getSession } from "@/lib/session";
import { SESSION_COOKIE_NAME } from "@/lib/session-core";
import {
  createTestJob,
  createTestApplication,
  createTestProfile,
  createTestUser,
  formData,
  toCurrentUser,
  uniqueEmail,
} from "../harness/fixtures";
import { getCookie, resetCookies, setCookie } from "../harness/cookies";

vi.mock("@/lib/dal", () => ({ getCurrentUser: vi.fn() }));

const currentUser = vi.mocked(getCurrentUser);

function signIn(user: {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt: Date;
}): void {
  currentUser.mockResolvedValue(toCurrentUser(user));
}

beforeEach(() => {
  resetCookies();
  resetRateLimits();
  currentUser.mockReset();
});

it("retains history and revokes credentials across deactivation, reactivation and deletion", async () => {
  const admin = await createTestUser({ role: "ADMIN" });
  const recruiter = await createTestUser({ role: "RECRUITER" });
  const candidate = await createTestUser();
  const profile = await createTestProfile({ userId: candidate.id });
  const job = await createTestJob({ createdById: admin.id, recruiterId: recruiter.id });
  const application = await createTestApplication({ candidateId: candidate.id, jobId: job.id });
  const history = await prisma.applicationStatusHistory.create({
    data: { actorId: recruiter.id, applicationId: application.id, toStatus: "UNDER_REVIEW" },
  });
  await createSession({ userId: recruiter.id, role: recruiter.role });
  const previousCookie = getCookie(SESSION_COOKIE_NAME)!;
  const resetToken = "a".repeat(64);
  await prisma.passwordResetToken.create({
    data: {
      userId: recruiter.id,
      tokenHash: createHash("sha256").update(resetToken).digest("hex"),
      expiresAt: new Date(Date.now() + 60_000),
    },
  });

  const fields = { userId: recruiter.id };
  const credentials = formData({ email: recruiter.email, password: recruiter.plainPassword });
  signIn(candidate);
  expect(await deleteUserAccountAction(undefined, formData(fields))).toMatchObject({
    message: "You are not authorized to perform this action.",
  });
  signIn(admin);
  expect(await setUserActiveAction(undefined, formData({ ...fields, isActive: "false" })))
    .toMatchObject({ ok: true });
  expect(await loginAction(undefined, credentials)).toMatchObject({
    message: "This account has been deactivated.",
  });
  expect(await getSession()).toBeNull();
  expect(await prisma.applicationStatusHistory.findUnique({ where: { id: history.id } }))
    .toEqual(history);

  expect(await setUserActiveAction(undefined, formData({ ...fields, isActive: "true" })))
    .toMatchObject({ ok: true });
  setCookie(SESSION_COOKIE_NAME, previousCookie);
  expect(await getSession()).toBeNull();
  expect(await resetPasswordAction(undefined, formData({
    token: resetToken,
    password: "NewPassword123!",
    confirmPassword: "NewPassword123!",
  }))).toMatchObject({ errors: { token: expect.any(Array) } });
  await expect(loginAction(undefined, credentials)).rejects.toThrow("NEXT_REDIRECT:");
  expect(await getSession()).toMatchObject({ userId: recruiter.id });

  expect(await deleteUserAccountAction(undefined, formData(fields))).toMatchObject({ ok: true });
  expect(await getSession()).toBeNull();
  expect(await loginAction(undefined, credentials)).toMatchObject({
    message: "This account has been deactivated.",
  });
  expect(await setUserActiveAction(undefined, formData({ ...fields, isActive: "true" })))
    .toMatchObject({ message: "This account has been deleted." });
  expect(await prisma.job.findUnique({ where: { id: job.id } }))
    .toMatchObject({ recruiterId: recruiter.id });
  expect(await prisma.applicationStatusHistory.findUnique({ where: { id: history.id } }))
    .toEqual(history);
  expect(await prisma.userAccountEvent.findMany({ where: { subjectId: recruiter.id } }))
    .toEqual(expect.arrayContaining(["DEACTIVATED", "REACTIVATED", "DELETED"].map((type) =>
      expect.objectContaining({ type, actorId: admin.id }),
    )));

  expect(await deleteUserAccountAction(undefined, formData({ userId: candidate.id })))
    .toMatchObject({ ok: true });
  expect(await prisma.candidateProfile.findUnique({ where: { id: profile.id } }))
    .toEqual(profile);
  expect(await prisma.application.findUnique({ where: { id: application.id } }))
    .toEqual(application);
});

it("allows only one of two administrators to remove the other's access concurrently", async () => {
  const first = await createTestUser({ role: "ADMIN" });
  const second = await createTestUser({ role: "ADMIN" });
  currentUser.mockResolvedValueOnce(toCurrentUser(first))
    .mockResolvedValueOnce(toCurrentUser(second));

  const results = await Promise.all([
    setUserActiveAction(undefined, formData({ userId: second.id, isActive: "false" })),
    updateUserRoleAction(undefined, formData({ userId: first.id, role: "RECRUITER" })),
  ]);

  expect(results.filter((result) => result?.ok)).toHaveLength(1);
  expect(await prisma.user.count({
    where: { id: { in: [first.id, second.id] }, role: "ADMIN", isActive: true },
  })).toBe(1);
});

it("lets administrators create staff accounts only", async () => {
  const recruiter = await createTestUser({ role: "RECRUITER" });
  const admin = await createTestUser({ role: "ADMIN" });
  const fields = { name: "New Staff", email: uniqueEmail(), password: "StaffPass123", confirmPassword: "StaffPass123" };
  signIn(recruiter);
  expect(await createStaffAction(undefined, formData({ ...fields, role: "ADMIN" }))).toMatchObject({ message: "You are not authorized to perform this action." });
  signIn(admin);
  expect(await createStaffAction(undefined, formData({ ...fields, role: "CANDIDATE" }))).toMatchObject({ errors: { role: expect.any(Array) } });
  for (const role of ["RECRUITER", "ADMIN"]) {
    const email = uniqueEmail();
    expect(await createStaffAction(undefined, formData({ ...fields, email, role }))).toMatchObject({ ok: true });
    const created = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(created.role).toBe(role);
    expect(created.passwordHash).not.toBe(fields.password);
    expect(await prisma.userAccountEvent.findFirst({ where: { subjectId: created.id } }))
      .toMatchObject({ actorId: admin.id, type: "CREATED", newRole: role });
  }
});

describe("updateUserRoleAction", () => {
  it("rejects role changes from a recruiter", async () => {
    const recruiter = await createTestUser({ role: "RECRUITER" });
    const target = await createTestUser({ role: "CANDIDATE" });
    signIn(recruiter);

    const state = await updateUserRoleAction(
      undefined,
      formData({ userId: target.id, role: "ADMIN" }),
    );

    expect(state?.message).toBe(
      "You are not authorized to perform this action.",
    );
    const unchanged = await prisma.user.findUnique({ where: { id: target.id } });
    expect(unchanged?.role).toBe("CANDIDATE");
  });

  it("rejects role changes from a candidate", async () => {
    const candidate = await createTestUser({ role: "CANDIDATE" });
    signIn(candidate);

    const state = await updateUserRoleAction(
      undefined,
      formData({ userId: candidate.id, role: "RECRUITER" }),
    );

    expect(state?.message).toBe(
      "You are not authorized to perform this action.",
    );
  });

  it("lets an administrator change another user's role", async () => {
    const admin = await createTestUser({ role: "ADMIN" });
    const target = await createTestUser({ role: "RECRUITER" });
    signIn(admin);

    const state = await updateUserRoleAction(
      undefined,
      formData({ userId: target.id, role: "ADMIN" }),
    );

    expect(state?.ok).toBe(true);
    const updated = await prisma.user.findUnique({ where: { id: target.id } });
    expect(updated?.role).toBe("ADMIN");
  });

  it("rejects candidate role changes even from an administrator", async () => {
    const admin = await createTestUser({ role: "ADMIN" });
    const candidate = await createTestUser({ role: "CANDIDATE" });
    signIn(admin);

    const result = await updateUserRoleAction(undefined, formData({ userId: candidate.id, role: "RECRUITER" }));
    expect(result?.message).toBe("Candidate roles cannot be changed.");
    expect(await prisma.user.findUnique({ where: { id: candidate.id } })).toMatchObject({ role: "CANDIDATE" });
  });

  it("stops an administrator from changing their own role", async () => {
    const admin = await createTestUser({ role: "ADMIN" });
    signIn(admin);

    const state = await updateUserRoleAction(
      undefined,
      formData({ userId: admin.id, role: "RECRUITER" }),
    );

    expect(state?.message).toBe("You cannot change your own role.");
    const unchanged = await prisma.user.findUnique({ where: { id: admin.id } });
    expect(unchanged?.role).toBe("ADMIN");
  });

  it("rejects an unknown role value", async () => {
    const admin = await createTestUser({ role: "ADMIN" });
    const target = await createTestUser({ role: "CANDIDATE" });
    signIn(admin);

    const state = await updateUserRoleAction(
      undefined,
      formData({ userId: target.id, role: "SUPERADMIN" }),
    );

    expect(state?.errors?.role).toBeDefined();
    const unchanged = await prisma.user.findUnique({ where: { id: target.id } });
    expect(unchanged?.role).toBe("CANDIDATE");
  });

  it("reports a missing user", async () => {
    const admin = await createTestUser({ role: "ADMIN" });
    signIn(admin);

    const state = await updateUserRoleAction(
      undefined,
      formData({ userId: "no-such-user", role: "RECRUITER" }),
    );

    expect(state?.message).toBe("User not found.");
  });
});

describe("setUserActiveAction", () => {
  it("deactivates another user's account", async () => {
    const admin = await createTestUser({ role: "ADMIN" });
    const target = await createTestUser({ role: "CANDIDATE" });
    signIn(admin);

    const state = await setUserActiveAction(
      undefined,
      formData({ userId: target.id, isActive: "false" }),
    );

    expect(state?.ok).toBe(true);
    const updated = await prisma.user.findUnique({ where: { id: target.id } });
    expect(updated?.isActive).toBe(false);
  });

  it("reactivates a deactivated account", async () => {
    const admin = await createTestUser({ role: "ADMIN" });
    const target = await createTestUser({ role: "RECRUITER", isActive: false });
    signIn(admin);

    const state = await setUserActiveAction(
      undefined,
      formData({ userId: target.id, isActive: "true" }),
    );

    expect(state?.ok).toBe(true);
    const updated = await prisma.user.findUnique({ where: { id: target.id } });
    expect(updated?.isActive).toBe(true);
  });

  it("stops an administrator from deactivating themselves", async () => {
    const admin = await createTestUser({ role: "ADMIN" });
    signIn(admin);

    const state = await setUserActiveAction(
      undefined,
      formData({ userId: admin.id, isActive: "false" }),
    );

    expect(state?.message).toBe(
      "You cannot deactivate your own account.",
    );
    const unchanged = await prisma.user.findUnique({ where: { id: admin.id } });
    expect(unchanged?.isActive).toBe(true);
  });

  it("rejects activation requests from non-administrators", async () => {
    const recruiter = await createTestUser({ role: "RECRUITER" });
    const target = await createTestUser({ role: "CANDIDATE" });
    signIn(recruiter);

    const state = await setUserActiveAction(
      undefined,
      formData({ userId: target.id, isActive: "false" }),
    );

    expect(state?.message).toBe(
      "You are not authorized to perform this action.",
    );
  });
});

describe("assignRecruiterAction", () => {
  it("assigns an active recruiter to a job", async () => {
    const admin = await createTestUser({ role: "ADMIN" });
    const recruiter = await createTestUser({ role: "RECRUITER" });
    const job = await createTestJob({ createdById: admin.id });
    signIn(admin);

    const state = await assignRecruiterAction(
      undefined,
      formData({ jobId: job.id, recruiterEmail: recruiter.email }),
    );

    expect(state?.ok).toBe(true);
    const updated = await prisma.job.findUnique({ where: { id: job.id } });
    expect(updated?.recruiterId).toBe(recruiter.id);
  });

  it("normalises the recruiter email before matching", async () => {
    const admin = await createTestUser({ role: "ADMIN" });
    const recruiter = await createTestUser({ role: "RECRUITER" });
    const job = await createTestJob({ createdById: admin.id });
    signIn(admin);

    const state = await assignRecruiterAction(
      undefined,
      formData({ jobId: job.id, recruiterEmail: `  ${recruiter.email.toUpperCase()}  ` }),
    );

    expect(state?.ok).toBe(true);
    const updated = await prisma.job.findUnique({ where: { id: job.id } });
    expect(updated?.recruiterId).toBe(recruiter.id);
  });

  it("rejects an email that does not match an active recruiter", async () => {
    const admin = await createTestUser({ role: "ADMIN" });
    const candidate = await createTestUser({ role: "CANDIDATE" });
    const job = await createTestJob({ createdById: admin.id });
    signIn(admin);

    const state = await assignRecruiterAction(
      undefined,
      formData({ jobId: job.id, recruiterEmail: candidate.email }),
    );

    expect(state?.message).toBe(
      "No active recruiter account matches that email address.",
    );
    const updated = await prisma.job.findUnique({ where: { id: job.id } });
    expect(updated?.recruiterId).toBeNull();
  });

  it("rejects a deactivated recruiter", async () => {
    const admin = await createTestUser({ role: "ADMIN" });
    const recruiter = await createTestUser({ role: "RECRUITER", isActive: false });
    const job = await createTestJob({ createdById: admin.id });
    signIn(admin);

    const state = await assignRecruiterAction(
      undefined,
      formData({ jobId: job.id, recruiterEmail: recruiter.email }),
    );

    expect(state?.message).toBe(
      "No active recruiter account matches that email address.",
    );
  });

  it("clears the assignment when the email is empty", async () => {
    const admin = await createTestUser({ role: "ADMIN" });
    const recruiter = await createTestUser({ role: "RECRUITER" });
    const job = await createTestJob({
      createdById: admin.id,
      recruiterId: recruiter.id,
    });
    signIn(admin);

    const state = await assignRecruiterAction(
      undefined,
      formData({ jobId: job.id, recruiterEmail: "" }),
    );

    expect(state?.ok).toBe(true);
    expect(state?.message).toBe("Recruiter assignment cleared.");
    const updated = await prisma.job.findUnique({ where: { id: job.id } });
    expect(updated?.recruiterId).toBeNull();
  });

  it("rejects assignment requests from non-administrators", async () => {
    const recruiter = await createTestUser({ role: "RECRUITER" });
    const other = await createTestUser({ role: "RECRUITER" });
    const job = await createTestJob({ createdById: recruiter.id });
    signIn(recruiter);

    const state = await assignRecruiterAction(
      undefined,
      formData({ jobId: job.id, recruiterEmail: other.email }),
    );

    expect(state?.message).toBe(
      "You are not authorized to perform this action.",
    );
    const updated = await prisma.job.findUnique({ where: { id: job.id } });
    expect(updated?.recruiterId).toBeNull();
  });
});
