import { test } from "node:test";
import assert from "node:assert/strict";
import { validateFiles } from "../lib/api.ts";
test("valid multiple PDF selection", () => assert.equal(validateFiles([{name:"a.pdf",size:8},{name:"B.PDF",size:9}], 2, 20), null));
test("reject invalid types and empty files", () => {
  assert.ok(validateFiles([{name:"a.exe",size:8}], 2, 20));
  assert.ok(validateFiles([{name:"a.pdf",size:0}], 2, 20));
});
test("enforce total upload bytes and document capacity", () => {
  assert.ok(validateFiles([{name:"a.pdf",size:12},{name:"b.pdf",size:12}], 2, 20));
  assert.ok(validateFiles([{name:"a.pdf",size:1}], 0, 20));
});
