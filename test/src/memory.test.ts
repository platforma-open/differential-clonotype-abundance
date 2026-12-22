import { awaitStableState, tplTest } from "@platforma-sdk/test";
import { deepStrictEqual } from "node:assert";
import { resolve } from "node:path";

const template = {
  type: "from-file",
  path: resolve(import.meta.dirname, "../../workflow/dist/tengo/tpl/test.dimensions.test.plj.gz"),
} as const;

tplTest.for([
  { name: "empty", rows: [], samples: 0, features: 0, request: "32GiB" },
  {
    name: "repeated IDs",
    rows: ['01,"a,b",2', '01,"a,b",1', "1,c,3", "1,d,5"],
    samples: 2,
    features: 3,
    request: "32GiB",
  },
  {
    // A sparse CSV represents a dense matrix large enough to exceed the minimum.
    name: "large matrix",
    rows: Array.from({ length: 10000 }, (_, i) => `${i},f${i},1`),
    samples: 10000,
    features: 10000,
    request: "40GiB",
  },
])("sizes memory from $name counts", { timeout: 300000 }, async (fixture, { helper }) => {
  const csv = ["Sample,Feature ID,Count", ...fixture.rows, ""].join("\n");
  const result = await helper.renderTemplate(false, template, ["dimensions", "request"], (tx) => ({
    csv: helper.createObject(tx, csv),
  }));
  const dimensions = await awaitStableState(
    result.computeOutput("dimensions", (a) => a?.getDataAsJson()),
    285000,
  );
  deepStrictEqual(dimensions, { samples: fixture.samples, features: fixture.features });
  const request = await awaitStableState(
    result.computeOutput("request", (a) => a?.getDataAsJson()),
    10000,
  );
  deepStrictEqual(request, fixture.request);
});
