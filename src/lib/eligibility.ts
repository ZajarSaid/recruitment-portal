import { EDUCATION_LEVEL_LABELS, JOB_CATEGORY_LABELS, type EducationLevelValue, type JobCategoryValue } from "./profile-documents";

export type VacancyCriteria = {
  category: JobCategoryValue;
  requiredEducationLevel: EducationLevelValue | null;
};

export function eligibilityIssue(
  job: VacancyCriteria,
  profile: { category: JobCategoryValue; educationLevel: EducationLevelValue | null } | null,
): string | null {
  if (!job.requiredEducationLevel) {
    return "Applications are paused until the recruiter sets the education level.";
  }
  if (!profile?.educationLevel) {
    return "Select your highest education level and professional category in your profile.";
  }
  const issues = [];
  if (job.category !== profile.category) {
    issues.push("Required category: " + JOB_CATEGORY_LABELS[job.category] + ".");
  }
  if (job.requiredEducationLevel !== profile.educationLevel) {
    issues.push("Required highest education level: " + EDUCATION_LEVEL_LABELS[job.requiredEducationLevel] + ".");
  }
  return issues.length ? "Your profile does not match this vacancy. " + issues.join(" ") : null;
}
