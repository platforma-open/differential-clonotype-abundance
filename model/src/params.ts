import type { BlockParams } from "@platforma-open/milaboratories.differential-clonotype-abundance.kind";
import type { BlockData } from "./types";

/** The log2 fold change threshold until the user or the params set one. */
export const DEFAULT_LOG2FC_THRESHOLD = 1;

/** The adjusted p-value threshold until the user or the params set one. */
export const DEFAULT_PADJ_THRESHOLD = 0.05;

/**
 * Derives the params a project exported as a template hands the block it seeds -- the inverse
 * of {@link applyParams}. Every field a user sets by hand. `defaultBlockLabel` is not among them:
 * the model derives it from the comparison itself in `.args`, it is never stored.
 */
export function deriveTemplateParams(data: BlockData): BlockParams {
  return {
    countsRef: data.countsRef,
    filterRef: data.filterRef,
    covariateRefs: data.covariateRefs,
    contrastFactor: data.contrastFactor,
    numerators: data.numerators,
    denominator: data.denominator,
    log2FcThreshold: data.log2FcThreshold,
    pAdjThreshold: data.pAdjThreshold,
    customBlockLabel: data.customBlockLabel,
  };
}

/**
 * Puts params onto block data -- the inverse of {@link deriveTemplateParams}. A block created
 * from params gets them on top of its defaults; a block reconfigured by them gets them on top of
 * its current data.
 *
 * Every field of the params is projected, so each is written from the params: an absent one is
 * unset, or its default where the block has one. The table, volcano and alignment view state are
 * not in the params and are kept.
 */
export function applyParams(data: BlockData, params: BlockParams): BlockData {
  return {
    ...data,
    countsRef: params.countsRef,
    filterRef: params.filterRef,
    covariateRefs: params.covariateRefs ?? [],
    contrastFactor: params.contrastFactor,
    numerators: params.numerators ?? [],
    denominator: params.denominator,
    log2FcThreshold: params.log2FcThreshold ?? DEFAULT_LOG2FC_THRESHOLD,
    pAdjThreshold: params.pAdjThreshold ?? DEFAULT_PADJ_THRESHOLD,
    customBlockLabel: params.customBlockLabel ?? "",
  };
}
