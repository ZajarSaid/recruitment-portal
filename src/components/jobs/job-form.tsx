"use client";

import { useFeedbackAction } from "@/components/action-feedback";

import Link from "next/link";

import { SubmitButton } from "@/components/submit-button";
import { Field, Select, TextArea, TextInput } from "@/components/ui";
import {
  EDUCATION_LEVELS, EDUCATION_LEVEL_LABELS, type EducationLevelValue,
  JOB_CATEGORIES,
  JOB_CATEGORY_LABELS,
  type JobCategoryValue,
} from "@/lib/profile-documents";
import { createJobAction, updateJobAction } from "@/lib/actions/jobs";

export type JobFormValues = {
  id: string;
  title: string;
  department: string;
  location: string;
  description: string;
  qualifications: string;
  category: JobCategoryValue;
  requiredEducationLevel: EducationLevelValue | null;
  opensAt: string;
  closesAt: string;
};

export function JobForm({ job }: { job?: JobFormValues }) {
  const action = job ? updateJobAction : createJobAction;
  const [state, formAction] = useFeedbackAction(action, undefined);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {job && <input type="hidden" name="id" value={job.id} />}

      <Field label="Job title" htmlFor="title" error={state?.errors?.title}>
        <TextInput
          id="title"
          placeholder="e.g. Registered nurse"
          name="title"
          defaultValue={job?.title}
          required
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Department"
          htmlFor="department"
          error={state?.errors?.department}
        >
          <TextInput
            id="department"
            placeholder="e.g. Outpatient services"
            name="department"
            defaultValue={job?.department}
            required
          />
        </Field>
        <Field
          label="Location"
          htmlFor="location"
          error={state?.errors?.location}
        >
          <TextInput
            id="location"
            placeholder="e.g. Dar es Salaam"
            name="location"
            defaultValue={job?.location}
            required
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Applications open"
          htmlFor="opensAt"
          error={state?.errors?.opensAt}
        >
          <TextInput
            id="opensAt"
            name="opensAt"
            type="date"
            defaultValue={job?.opensAt}
            required
          />
        </Field>
        <Field
          label="Applications close"
          htmlFor="closesAt"
          error={state?.errors?.closesAt}
        >
          <TextInput
            id="closesAt"
            name="closesAt"
            type="date"
            defaultValue={job?.closesAt}
            required
          />
        </Field>
      </div>

      <Field label="Job category" htmlFor="category" error={state?.errors?.category}>
        <Select
          id="category"
          name="category"
          defaultValue={job?.category ?? ""} required
        >
          <option value="">Select a category</option>
          {JOB_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {JOB_CATEGORY_LABELS[category]}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Required education level" htmlFor="requiredEducationLevel" error={state?.errors?.requiredEducationLevel}>
        <Select id="requiredEducationLevel" name="requiredEducationLevel" required
          defaultValue={job?.requiredEducationLevel ?? ""}>
          <option value="">Select an education level</option>
          {EDUCATION_LEVELS.map(level => (
            <option key={level} value={level}>{EDUCATION_LEVEL_LABELS[level]}</option>
          ))}
        </Select>
      </Field>
      <p className="text-sm text-zinc-600 dark:text-zinc-300">
        Only candidates whose professional category and highest education level match both selections exactly can apply.
      </p>

      <Field
        label="Job description"
        htmlFor="description"
        error={state?.errors?.description}
      >
        <TextArea
          id="description"
          placeholder="Describe the role and its main responsibilities"
          name="description"
          rows={6}
          defaultValue={job?.description}
          required
        />
      </Field>

      <Field
        label="Qualifications and requirements"
        htmlFor="qualifications"
        error={state?.errors?.qualifications}
      >
        <TextArea
          id="qualifications"
          placeholder="List the required qualifications, skills, and experience"
          name="qualifications"
          rows={6}
          defaultValue={job?.qualifications}
          required
        />
      </Field>

      {!job && (
        <Field label="Initial status" htmlFor="status">
          <Select id="status" name="status" defaultValue="DRAFT">
            <option value="DRAFT">Save as draft</option>
            <option value="PUBLISHED">Publish immediately</option>
          </Select>
        </Field>
      )}

      <div className="flex items-center gap-4">
        <SubmitButton pendingLabel="Saving…">
          {job ? "Save changes" : "Create vacancy"}
        </SubmitButton>
        <Link
          href={job ? `/recruiter/jobs/${job.id}` : "/recruiter/jobs"}
          className="text-sm text-zinc-600 hover:underline dark:text-zinc-300"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
