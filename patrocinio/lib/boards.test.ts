import { test } from "node:test";
import assert from "node:assert/strict";
import { slugsFor, verifyBoard } from "./boards.ts";

// Real cases from the Nov 2026 discovery runs.
test("a first-word guess is kept when the board reports the full company name", () => {
  assert.equal(verifyBoard("CHIME FINANCIAL", "prefix", "Chime Financial, Inc"), true);
});
test("a first-word guess is dropped when the board is a different company", () => {
  // greenhouse:charles is "charles", a commerce startup, not Charles Schwab.
  assert.equal(verifyBoard("CHARLES SCHWAB AND", "prefix", "charles"), false);
});
test("a first-word guess with no name to check (Lever, Ashby) is dropped", () => {
  // ashby:leland was found from "The Leland Stanford, Jr University".
  assert.equal(verifyBoard("LELAND STANFORD JR UNIVERSITY", "prefix", null), false);
});
test("a full-name guess is kept, with or without a name to check", () => {
  assert.equal(verifyBoard("IMC", "exact", "IMC"), true);
  assert.equal(verifyBoard("BEYOND FINANCE", "exact", null), true);
  assert.equal(verifyBoard("STRIPE", "exact", "Stripe"), true);
});
test("a full-name guess is dropped when the board reports another company", () => {
  assert.equal(verifyBoard("INSIGHT GLOBAL", "exact", "Totally Different Co"), false);
});

test("slugsFor tries the full name first, and the first word only when it's distinctive", () => {
  assert.deepEqual(slugsFor("CHIME FINANCIAL").map((s) => s.slug), ["chimefinancial", "chime-financial", "chime"]);
  assert.deepEqual(slugsFor("AMERICAN AIRLINES").map((s) => s.slug), ["americanairlines", "american-airlines"]);
});
