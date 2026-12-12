import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRecordId } from "../src/lib/record-id.ts";

test("record URLs accept positive decimal IDs without rounding or alternate numeric syntax", () => {
  assert.equal(parseRecordId("19944308"), 19944308);
  assert.equal(parseRecordId("1"), 1);
  for (const value of ["", "0", "-1", "+1", "1e2", "0x10", "1.0", " 1", "9007199254740993"]) {
    assert.equal(parseRecordId(value), null, value);
  }
});
