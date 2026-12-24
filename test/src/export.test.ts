import { ML, awaitStableState, tplTest } from "@platforma-sdk/test";
import { deepStrictEqual } from "node:assert";

const axis = (name: string, label: string) => ({
  type: "String",
  name,
  annotations: { "pl7.app/label": label },
});
const sample = axis("pl7.app/sampleId", "Sample");
const feature = axis("test/feature", "Feature ID");
const column = (label: string, valueType: string, ...axesSpec: (typeof sample)[]) => ({
  kind: "PColumn",
  name: "test/" + label,
  annotations: { "pl7.app/label": label },
  valueType,
  axesSpec,
});

tplTest(
  "counts and metadata CSV exports preserve labels, subset and missing values",
  { timeout: 300000 },
  async ({ helper, driverKit }) => {
    const specs = {
      counts: column("Count", "Int", sample, feature),
      subset: column("Subset", "Int", feature),
      group: column("Group", "String", sample),
      batch: column("Batch", "String", sample),
    };
    const expected = {
      plain: ["Sample,Feature ID,Count", '01,"a,b",5', "01,c,3", "1,c,7", "2,d,9"],
      filtered: ["Sample,Feature ID,Count", "01,c,3", "1,c,7"],
      covariates: ["Sample,Group,Batch", "01,A,X", "1,B,"],
    };
    const result = await helper.renderTemplate(
      false,
      { type: "from-file", path: "../workflow/dist/tengo/tpl/test.export.test.plj.gz" },
      ["plain", "filtered", "covariates", "plainDimensions", "filteredDimensions"],
      (tx) => {
        const data = (keyLength: number, values: Record<string, string | number>) => {
          const ref = tx.createStruct(
            { name: "PColumnData/Json", version: "1" },
            JSON.stringify({ keyLength, data: values }),
          );
          tx.lockInputs(ref);
          return ref;
        };
        return {
          specs: tx.createValue(ML.Pl.JsonObject, JSON.stringify(specs)),
          counts: data(2, { '["01","a,b"]': 5, '["01","c"]': 3, '["1","c"]': 7, '["2","d"]': 9 }),
          subset: data(1, { '["c"]': 1 }),
          group: data(1, { '["01"]': "A", '["1"]': "B" }),
          batch: data(1, { '["01"]': "X" }),
        };
      },
    );
    // The subset drops the only observation of sample 2.
    for (const [name, dimensions] of [
      ["plainDimensions", { samples: 3, features: 3 }],
      ["filteredDimensions", { samples: 2, features: 1 }],
    ] as const) {
      const actual = await awaitStableState(
        result.computeOutput(name, (acc) => acc?.getDataAsJson()),
        285000,
      );
      deepStrictEqual(actual, dimensions, name);
    }
    for (const name of Object.keys(expected) as (keyof typeof expected)[]) {
      const handle = await awaitStableState(
        result.computeOutput(name, (acc, ctx) =>
          acc ? driverKit.blobDriver.getOnDemandBlob(acc.persist(), ctx).handle : undefined,
        ),
        285000,
      );
      const csv = (await driverKit.blobDriver.getContent(handle!)).toString().trimEnd();
      const [header, ...rows] = csv.split(/\r?\n/);
      deepStrictEqual([header, ...rows.sort()], expected[name], name);
    }
  },
);
