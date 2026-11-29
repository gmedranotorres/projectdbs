import { test } from "node:test";
import assert from "node:assert/strict";
import { familyOfFiling, familyOfTitle, levelOfTitle } from "./families.ts";

// Real job titles from the Nov 17, 2026 job boards.
const family: [string, string | null][] = [
  ["Data Scientist, Dispute Risk", "data-science"],
  ["Lead Data Scientist, Credit Risk", "data-science"],
  ["AMER Data Analyst - Sales Strategy and Operations", "analytics"],
  ["Senior Optimization Data Analyst", "analytics"],
  ["Manager, Marketing Analytics", "analytics"],
  ["Business Analytics Associate", "analytics"],
  ["Data Engineer - Infrastructure", "data-engineering"],
  ["Data & AI Engineer – Equities Technology", "data-engineering"],
  ["Senior AI Data & Analytics Engineer II", "data-engineering"],
  ["Data Architect | US", "data-engineering"],
  ["Software Engineer - Data Engineering", "data-engineering"],
  ["Staff Machine Learning Engineer, ML Platform", "ml-ai"],
  ["AI/ML Engineer", "ml-ai"],
  ["Applied Scientist III - Shipper Pricing", "ml-ai"],
  ["Lead Software Engineer, AI (P4577)", "ml-ai"],
  ["Junior Quantitative Researcher", "quant"],
  ["Quantitative Developer - Python", "quant"],
  // Shown in v1, and not data jobs.
  ["Collections Analyst", null],
  ["Consumer Affairs Analyst", null],
  ["2027 Investment Banking Full-Time Analyst, Life Sciences - MedTech", null],
  ["Specialist Seller, Enterprise Core (AI Products)", null],
  ["Digital Customer Success Manager, AI & Automation", null],
  ["Lead Product Manager - APPLIED AI (P4560)", null],
  ["Technical Program Manager – Data Foundations", null],
  ["Solutions Architect, AI", null],
  ["Full Stack Engineer, GTM Systems (Built with and powered by AI)", null],
  ["Compliance Analyst – Trade Surveillance", null],
  ["Senior Analyst, FP&A", null],
  ["Strategy & Operations Analyst", null],
  ["AI Enablement Lead", null],
];

for (const [title, expected] of family) {
  test(`familyOfTitle(${JSON.stringify(title)}) is ${expected}`, () => assert.equal(familyOfTitle(title), expected));
}

// The TA's examples (Nov 2026 feedback): filing titles that looked like non-data jobs.
test("a filing with a non-data title counts by the occupation code the employer chose", () => {
  assert.equal(familyOfFiling("Transaction Risk Software Engineer", "15-2051.00"), "data-science");
  assert.equal(familyOfFiling("Consultant", "15-2051.01"), "analytics");
});
test("a filing with a non-data title and a non-data code is left out", () => {
  assert.equal(familyOfFiling("Transaction Risk Software Engineer", "15-1252.00"), null);
});
test("a filing's title wins over its code when it names the work", () => {
  assert.equal(familyOfFiling("Business Intelligence Manager", "11-3021.00"), "analytics");
  assert.equal(familyOfFiling("Quantitative Researcher", "15-2051.00"), "quant");
});

const levels: [string, string][] = [
  ["Quantitative Research Intern (PhD) - Summer 2027", "internship"],
  ["Analytics Internship Summer 2027 (Hybrid)", "internship"],
  ["Junior Quantitative Researcher", "entry"],
  ["Business Analytics Associate", "entry"],
  ["Graduate Quantitative Researcher (BS/MS)", "entry"],
  ["Data Engineer", "mid"],
  ["AI/ML Engineer", "mid"],
  ["Senior Data Engineer (P1754) (P1752)", "senior"],
  ["Lead Data Scientist (Hybrid)", "senior"],
  ["Staff Applied Scientist", "senior"],
  ["Applied Scientist III - Shipper Pricing", "senior"],
  ["Manager, Marketing Analytics", "senior"],
];
for (const [title, expected] of levels) {
  test(`levelOfTitle(${JSON.stringify(title)}) is ${expected}`, () => assert.equal(levelOfTitle(title), expected));
}
