"use client";

import { useActionState } from "react";

import { confirmForm, notifyAction, useFeedbackAction } from "@/components/action-feedback";
import { SubmitButton } from "@/components/submit-button";
import { Select } from "@/components/ui";
import { deleteUserAccountAction, setUserActiveAction, updateUserRoleAction } from "@/lib/actions/admin";
import { STAFF_ROLES, ROLE_LABELS } from "@/lib/roles";
import type { AppRole } from "@/lib/roles";
import type { ActionState } from "@/lib/definitions";

function withLifecycleFeedback(
  action: (previous: ActionState, data: FormData) => Promise<ActionState>,
) {
  return async (previous: ActionState, data: FormData) => {
    const state = await action(previous, data);
    // A successful update can remove this row from the current status filter.
    const message = state?.message ?? Object.values(state?.errors ?? {}).flat()[0];
    if (message) notifyAction(message, Boolean(state?.ok));
    return state;
  };
}

const setActive = withLifecycleFeedback(setUserActiveAction);
const deleteAccount = withLifecycleFeedback(deleteUserAccountAction);

export function UserManagementRow({
  user,
  isSelf,
}: {
  user: {
    id: string;
    name: string;
    email: string;
    role: AppRole;
    isActive: boolean;
    isDeleted: boolean;
    verificationPending: boolean;
    assignedVacancies: number;
    createdAtLabel: string;
  };
  isSelf: boolean;
}) {
  const [, roleAction, rolePending] = useFeedbackAction(updateUserRoleAction, undefined);
  const [, activeAction, activePending] = useActionState(setActive, undefined);
  const [, deleteAction, deletePending] = useActionState(deleteAccount, undefined);
  const pending = rolePending || activePending || deletePending;
  const status = user.isDeleted ? "Deleted"
    : !user.isActive ? "Deactivated"
    : user.verificationPending ? "Pending email verification"
    : "Active";
  const actionLabel = user.isActive ? "Deactivate" : "Reactivate";

  return (
    <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-medium text-zinc-900 dark:text-zinc-50">
            {user.name}
            {isSelf && (
              <span className="ml-2 text-xs font-normal text-zinc-500">
                (you)
              </span>
            )}
          </p>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {user.email}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {ROLE_LABELS[user.role]} · Joined {user.createdAtLabel} ·{" "}
            <span
              className={
                status === "Active"
                  ? "text-emerald-600 dark:text-emerald-400"
                  : status === "Pending email verification"
                    ? "text-amber-700 dark:text-amber-400"
                  : "text-red-600 dark:text-red-400"
              }
            >
              {status}
            </span>
          </p>
          {user.assignedVacancies > 0 && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Assigned vacancies: {user.assignedVacancies}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          {!user.isDeleted && user.role !== "CANDIDATE" && (
            <form
              action={roleAction}
              onSubmit={(event) =>
                confirmForm(
                  event,
                  `Change the role for ${user.name}?`,
                  "Change role",
                )
              }
              className="flex items-end gap-2"
            >
              <input type="hidden" name="userId" value={user.id} />
              <label className="text-xs text-zinc-500 dark:text-zinc-400">
                <span className="mb-1 block font-medium">Role</span>
                <Select
                  name="role"
                  defaultValue={user.role}
                  disabled={isSelf || pending}
                  aria-label={`Role for ${user.name}`}
                >
                  {STAFF_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </option>
                  ))}
                </Select>
              </label>
              <SubmitButton
                pendingLabel="Saving…"
                disabled={isSelf || pending}
                className="px-3 py-2"
              >
                Save
              </SubmitButton>
            </form>
          )}

          {!user.isDeleted && (
            <form
              action={activeAction}
              onSubmit={(event) =>
                confirmForm(event, `${actionLabel} ${user.name}’s account?`, actionLabel)
              }
              className="pb-0.5"
            >
              <input type="hidden" name="userId" value={user.id} />
              <input type="hidden" name="isActive" value={(!user.isActive).toString()} />
              <SubmitButton
                pendingLabel="Updating…"
                disabled={isSelf || pending}
                className={
                  user.isActive
                    ? "bg-red-700 hover:bg-red-600 dark:bg-red-600 dark:text-white dark:hover:bg-red-500"
                    : "bg-emerald-700 hover:bg-emerald-600 dark:bg-emerald-600 dark:text-white dark:hover:bg-emerald-500"
                }
              >
                {actionLabel}
              </SubmitButton>
            </form>
          )}
          {!user.isDeleted && !isSelf && (
            <form
              action={deleteAction}
              onSubmit={(event) => confirmForm(
                event,
                `Delete ${user.name}’s account? They will lose access permanently. Their recruitment records will be retained.`,
                "Delete account",
              )}
              className="pb-0.5"
            >
              <input type="hidden" name="userId" value={user.id} />
              <SubmitButton
                pendingLabel="Deleting…"
                disabled={pending}
                className="bg-red-700 hover:bg-red-600 dark:bg-red-600 dark:text-white dark:hover:bg-red-500"
              >
                Delete account
              </SubmitButton>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
