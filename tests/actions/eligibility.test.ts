import { expect, it, vi } from "vitest";
import { applyToJobAction } from "@/lib/actions/applications";
import { uploadStagedDocumentAction } from "@/lib/actions/documents";

const { profile, job } = vi.hoisted(() => ({
  profile: { category: "IT", educationLevel: "BACHELOR" },
  job: { category: "IT", requiredEducationLevel: "BACHELOR" },
}));

vi.mock("@/lib/dal", () => ({ getCurrentUser: () => ({ role: "CANDIDATE", id: "candidate" }) }));
vi.mock("@/lib/db", () => ({ prisma: {
  job: { findUnique: () => job },
  candidateProfile: { findUnique: () => profile },
  application: { findUnique: () => null },
} }));
vi.mock("@/lib/profile", () => ({ getProfileReadiness: () => ({ profile, applicationRequirement: null }) }));
vi.mock("@/lib/jobs", () => ({ isAcceptingApplications: () => true }));
vi.mock("@/lib/evaluation", () => ({}));
vi.mock("@/lib/application-documents", () => ({}));
vi.mock("@/lib/flash-feedback", () => ({}));
vi.mock("@/lib/email/application-emails", () => ({}));
vi.mock("@/lib/cloud-storage", () => ({}));
vi.mock("@/lib/uploads", () => ({}));

it.each([
  ["MEDICINE", "BACHELOR"],
  ["IT", "DIPLOMA"],
  ["IT", "MASTER"],
])("blocks uploads and direct submissions for %s / %s", async (category, level) => {
  job.category = category;
  job.requiredEducationLevel = level;
  const form = new FormData();
  form.set("jobId", "vacancy");
  form.set("category", category);
  form.set("educationLevel", level);
  form.set("documentKey", "APPLICATION_LETTER");
  form.set("file", new File(["letter"], "letter.pdf"));
  expect((await uploadStagedDocumentAction(undefined, form))?.message).toContain("does not match");
  expect((await applyToJobAction(undefined, form))?.message).toContain("does not match");
});
