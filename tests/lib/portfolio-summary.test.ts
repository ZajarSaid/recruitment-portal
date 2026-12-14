import { expect, it } from "vitest";

import { candidatePortfolioCompletion, summarizeCandidateApplications } from "@/lib/portfolio-summary";

it("combines submitted and under-review applications as pending", () => {
  expect(summarizeCandidateApplications([])).toEqual({ total: 0, pending: 0, shortlisted: 0, rejected: 0 });
  expect(summarizeCandidateApplications([
    { status: "SUBMITTED", _count: { _all: 3 } },
    { status: "UNDER_REVIEW", _count: { _all: 2 } },
    { status: "SHORTLISTED", _count: { _all: 1 } },
    { status: "REJECTED", _count: { _all: 1 } },
  ])).toEqual({ total: 7, pending: 5, shortlisted: 1, rejected: 1 });
});

const filled = {
  hasLocation: true, hasEducation: true, hasRequiredDocuments: true,
  summary: "Experienced in hospital ICT support.", languages: "Swahili", hasComputerLiteracy: true,
};

it.each([true, null])("caps completed profiles at 99 with document status %s", (hasRequiredDocuments) => {
  expect(candidatePortfolioCompletion({ ...filled, hasRequiredDocuments }).percentage).toBe(99);
});

it.each([null, "", "   "])("does not reward a missing summary (%s)", (summary) => {
  const partial = candidatePortfolioCompletion({ ...filled, summary });
  expect(partial.percentage).toBe(83);
  expect(partial.checklist).toContainEqual(expect.objectContaining({ label: "Professional summary", complete: false }));
  expect(candidatePortfolioCompletion({ ...filled, summary, hasRequiredDocuments: null }).percentage).toBe(79);
});

it("gives no points for an empty profile", () => {
  expect(candidatePortfolioCompletion({
    hasLocation: false, hasEducation: false, hasRequiredDocuments: false,
    summary: null, languages: " ", hasComputerLiteracy: false,
  }).percentage).toBe(0);
});
