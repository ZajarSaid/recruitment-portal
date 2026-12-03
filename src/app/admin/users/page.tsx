import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState, Select } from "@/components/ui";
import { CreateStaffForm } from "@/components/admin/create-staff-form";
import { UserManagementRow } from "@/components/admin/user-management-row";
import { requireRole } from "@/lib/dal";
import { candidateVerificationPending, enforceCandidateVerification } from "@/lib/candidate-verification";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = {
  title: "Users and roles",
  robots: { index: false, follow: false },
};

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const current = await requireRole("ADMIN");
  const { status } = await searchParams;
  const pending: Prisma.UserWhereInput = {
    role: "CANDIDATE",
    emailVerifiedAt: null,
    ...(!enforceCandidateVerification && {
      OR: [{ activationTokenHash: { not: null } }, { activationExpiresAt: { not: null } }],
    }),
  };
  const filters = {
    active: { isActive: true, deletedAt: null, NOT: pending },
    pending: { isActive: true, deletedAt: null, AND: pending },
    inactive: { isActive: false, deletedAt: null },
    deleted: { deletedAt: { not: null } },
  };
  const filter = status === "active" || status === "inactive" || status === "deleted" || status === "pending"
    ? status : "all";

  const users = await prisma.user.findMany({
    where: filter === "all" ? undefined : filters[filter],
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      deletedAt: true,
      emailVerifiedAt: true,
      activationTokenHash: true,
      activationExpiresAt: true,
      createdAt: true,
      _count: {
        select: { assignedJobs: { where: { status: { not: "CLOSED" }, closesAt: { gte: new Date() } } } },
      },
    },
  });

  function renderUser(user: (typeof users)[number]) {
    return (
      <UserManagementRow
        key={user.id}
        isSelf={user.id === current.id}
        user={{
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          isActive: user.isActive,
          isDeleted: user.deletedAt !== null,
          verificationPending: candidateVerificationPending(user),
          assignedVacancies: user._count.assignedJobs,
          createdAtLabel: formatDate(user.createdAt),
        }}
      />
    );
  }

  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
        Users and roles
      </h1>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
        Manage account access and staff roles.
      </p>

      <section className="mt-6 space-y-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="font-semibold">Add staff account</h2>
        <CreateStaffForm />
      </section>
      <form className="mt-6 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block font-medium">Account status</span>
          <Select name="status" defaultValue={filter}>
            <option value="all">All accounts</option>
            <option value="active">Active</option>
            <option value="pending">Pending email verification</option>
            <option value="inactive">Deactivated</option>
            <option value="deleted">Deleted</option>
          </Select>
        </label>
        <button className="rounded-md border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">
          Apply filter
        </button>
        <Link href="/admin/jobs" className="px-2 py-2 text-sm underline">
          Manage vacancy assignments
        </Link>
      </form>
      <div className="mt-6 space-y-3">
        {users.length === 0 ? (
          <EmptyState title="No accounts match this filter" />
        ) : (
          users.map(renderUser)
        )}
      </div>
    </div>
  );
}
