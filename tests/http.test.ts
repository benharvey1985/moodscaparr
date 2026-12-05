import assert from "node:assert/strict"
import test from "node:test"
import { readJson } from "../lib/http"

function post(body: string) {
  return new Request("http://localhost/api", { method: "POST", body })
}

test("readJson rejects malformed JSON with 400", async () => {
  const result = await readJson(post("{"))
  assert.equal(result.ok, false)
  if (!result.ok) assert.equal(result.response.status, 400)
})

test("readJson rejects null, array, and primitive bodies with 400", async () => {
  for (const body of ["null", "[]", '"text"', "42"]) {
    const result = await readJson(post(body))
    assert.equal(result.ok, false, body)
    if (!result.ok) assert.equal(result.response.status, 400, body)
  }
})

test("readJson returns plain objects", async () => {
  const result = await readJson(post('{"value":"x"}'))
  assert.equal(result.ok, true)
  if (result.ok) assert.deepEqual(result.data, { value: "x" })
})
