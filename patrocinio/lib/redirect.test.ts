import { test } from "node:test";
import assert from "node:assert/strict";
import { safeBackPath } from "./redirect.ts";

test("paths on this site come back unchanged", () => {
  assert.equal(safeBackPath("/?save=greenhouse:1"), "/?save=greenhouse:1");
  assert.equal(safeBackPath("/my-jobs"), "/my-jobs");
  assert.equal(safeBackPath("/about#counts"), "/about#counts");
});

// The bypasses from the Nov 29 security review, and the usual ones.
for (const bad of [
  "/\\evil.example", "/\t/evil.example", "/\n/evil.example", "//evil.example",
  "https://evil.example", "javascript:alert(1)", "\\\\evil.example", " //evil.example",
]) {
  test(`${JSON.stringify(bad)} goes home instead of leaving the site`, () => assert.equal(safeBackPath(bad), "/"));
}

test("missing or repeated values", () => {
  assert.equal(safeBackPath(undefined), "/");
  assert.equal(safeBackPath(""), "/");
  assert.equal(safeBackPath(["/my-jobs", "//evil.example"]), "/my-jobs");
});
