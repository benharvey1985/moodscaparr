import test from "node:test"
import assert from "node:assert/strict"
import { isUniqueViolation } from "../lib/prisma-errors"

test("isUniqueViolation recognizes P2002 without a Prisma client", () => {
  assert.equal(isUniqueViolation({ code: "P2002" }), true)
  assert.equal(isUniqueViolation({ code: "P2025" }), false)
  assert.equal(isUniqueViolation({ code: 2002 }), false)
  assert.equal(isUniqueViolation(new Error("boom")), false)
  assert.equal(isUniqueViolation("P2002"), false)
  assert.equal(isUniqueViolation(null), false)
  assert.equal(isUniqueViolation(undefined), false)
})
