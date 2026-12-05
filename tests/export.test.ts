import assert from "node:assert/strict";
import { test } from "node:test";
import { unzipSync } from "fflate";
import { buildExportZip } from "../lib/export.ts";

test("export obsahuje data.json a fotky", () => {
  const zip = buildExportZip({ reports: [{ title: "Ortopedie" }] }, [{ path: "u1/r1/1.jpg", file: new Uint8Array([1, 2, 3]) }]);
  const files = unzipSync(zip);
  assert.deepEqual(Object.keys(files).sort(), ["data.json", "fotky/u1/r1/1.jpg"]);
  assert.equal(JSON.parse(new TextDecoder().decode(files["data.json"])).reports[0].title, "Ortopedie");
});
