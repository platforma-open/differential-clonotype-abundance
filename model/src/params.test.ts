import type { BlockParams } from "@platforma-open/milaboratories.differential-clonotype-abundance.kind";
import {
  createColumnValueId,
  createGlobalPObjectId,
  createPlDataTableStateV2,
} from "@platforma-sdk/model";
import { describe, expect, test } from "vitest";
import { blockDataModel } from "./data_model";
import { applyParams, deriveTemplateParams } from "./params";
import type { BlockData } from "./types";

const abundance = createGlobalPObjectId("mixcr", "abundance");
const subset = createGlobalPObjectId("labeling", "label.expanded");
const donor = createGlobalPObjectId("samples", "metadata.donor");
const tissue = createGlobalPObjectId("samples", "metadata.tissue");
const timepoint = createGlobalPObjectId("samples", "metadata.timepoint");
const value = (column: typeof tissue, v: string) => createColumnValueId({ column, value: v });

const defaults = (): BlockData => blockDataModel.getDefaultData().data;

/** Params and data as the block receives them: they cross a JSON boundary, which drops undefined keys. */
const viaJson = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** A comparison set up in full, with the view state a user leaves behind. */
function configured(): BlockData {
  return {
    customBlockLabel: "Tumor vs normal",
    countsRef: abundance,
    filterRef: subset,
    covariateRefs: [donor, tissue],
    contrastFactor: tissue,
    numerators: [value(tissue, "tumor"), value(tissue, "metastasis")],
    denominator: value(tissue, "normal"),
    log2FcThreshold: 1.5,
    pAdjThreshold: 0.01,
    // View state is opaque here: only that it is kept matters.
    tableState: {
      ...createPlDataTableStateV2(),
      pTableParams: { sorting: [], filters: [], hiddenColIds: null },
    } as unknown as BlockData["tableState"],
    graphState: {
      title: "Tumor contrast",
      template: "dots",
      currentTab: "settings",
      dataBindAes: { "regulation-direction": { color: { Up: "#e00", Down: "#00e" } } },
    } as unknown as BlockData["graphState"],
    alignmentModel: { widgets: ["consensus", "legend"] } as BlockData["alignmentModel"],
  };
}

/** Another comparison over other columns, with view state of its own. */
function otherComparison(): BlockData {
  return {
    ...defaults(),
    customBlockLabel: "By timepoint",
    countsRef: createGlobalPObjectId("mixcr-2", "abundance"),
    covariateRefs: [timepoint],
    contrastFactor: timepoint,
    numerators: [value(timepoint, "day 30")],
    denominator: value(timepoint, "day 0"),
    log2FcThreshold: 0.5,
    pAdjThreshold: 0.1,
    graphState: { title: "Timepoints", template: "dots", currentTab: null },
    alignmentModel: { widgets: ["legend"] } as BlockData["alignmentModel"],
  };
}

const fullParams = (): BlockParams => deriveTemplateParams(configured());

const someData = (): [string, BlockData][] => [
  ["the defaults", defaults()],
  ["a configured comparison", configured()],
  ["another comparison with its own view state", otherComparison()],
];

const someParams = (): [string, BlockParams][] => [
  ["empty params", {}],
  ["params of a configured comparison", fullParams()],
  ["params naming only the dataset", { countsRef: abundance }],
  [
    "params with the contrast but default thresholds and no label",
    { countsRef: abundance, covariateRefs: [tissue], contrastFactor: tissue },
  ],
];

describe("templateParams(applyParams(d, p)) does not depend on d", () => {
  for (const [dataLabel, data] of someData()) {
    for (const [paramsLabel, params] of someParams()) {
      test(`${paramsLabel} onto ${dataLabel}`, () => {
        const p = viaJson(params);
        expect(viaJson(deriveTemplateParams(applyParams(viaJson(data), p)))).toEqual(
          viaJson(deriveTemplateParams(applyParams(defaults(), p))),
        );
      });
    }
  }
});

describe("applyParams(d, templateParams(d)) gives d back", () => {
  for (const [label, data] of someData()) {
    test(label, () => {
      const d = viaJson(data);
      expect(viaJson(applyParams(d, viaJson(deriveTemplateParams(d))))).toEqual(d);
    });
  }
});

describe("applyParams", () => {
  test("onto the defaults, gives what init built from the same params", () => {
    // `init` took the params before `applyParams` existed; a block created from params must
    // come out as it did then.
    const params = viaJson(fullParams());
    expect(applyParams(defaults(), params)).toEqual({
      customBlockLabel: "Tumor vs normal",
      countsRef: abundance,
      filterRef: subset,
      covariateRefs: [donor, tissue],
      contrastFactor: tissue,
      denominator: value(tissue, "normal"),
      numerators: [value(tissue, "tumor"), value(tissue, "metastasis")],
      log2FcThreshold: 1.5,
      pAdjThreshold: 0.01,
      tableState: createPlDataTableStateV2(),
      graphState: { title: "Differential abundance", template: "dots", currentTab: null },
      alignmentModel: {},
    });
  });

  test("onto the defaults with empty params, gives the defaults", () => {
    expect(applyParams(defaults(), {})).toEqual(defaults());
  });

  test("keeps the table, volcano and alignment view state", () => {
    const data = configured();
    const result = applyParams(data, viaJson(deriveTemplateParams(otherComparison())));
    expect(result.tableState).toEqual(data.tableState);
    expect(result.graphState).toEqual(data.graphState);
    expect(result.alignmentModel).toEqual(data.alignmentModel);
  });

  test("unsets or defaults what the params leave out", () => {
    const result = applyParams(configured(), viaJson({ countsRef: abundance }));
    expect(result).toEqual({
      ...configured(),
      countsRef: abundance,
      filterRef: undefined,
      covariateRefs: [],
      contrastFactor: undefined,
      numerators: [],
      denominator: undefined,
      log2FcThreshold: 1,
      pAdjThreshold: 0.05,
      customBlockLabel: "",
    });
  });
});
