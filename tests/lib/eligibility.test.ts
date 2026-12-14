import { expect, it } from "vitest";
import { eligibilityIssue } from "../../src/lib/eligibility";
import { EDUCATION_LEVELS, JOB_CATEGORIES } from "../../src/lib/profile-documents";

it("accepts only exact education and professional category matches", () => {
  for (const category of JOB_CATEGORIES) {
    for (const requiredEducationLevel of EDUCATION_LEVELS) {
      for (const field of JOB_CATEGORIES) {
        for (const educationLevel of EDUCATION_LEVELS) {
          const issue = eligibilityIssue({ category, requiredEducationLevel }, { category: field, educationLevel });
          expect(issue === null).toBe(category === field && requiredEducationLevel === educationLevel);
        }
      }
    }
  }
});

it("blocks missing requirements and incomplete profiles", () => {
  const job = { category: "IT", requiredEducationLevel: "DIPLOMA" } as const;
  expect(eligibilityIssue(job, null)).toBeTruthy();
  expect(eligibilityIssue(job, { category: "IT", educationLevel: null })).toBeTruthy();
  expect(eligibilityIssue({ ...job, requiredEducationLevel: null }, { category: "IT", educationLevel: "DIPLOMA" })).toBeTruthy();
});
