// The verdict stored in an ELI5 sidecar — its shape, and the only answer to "is it still valid?".
//
// Shared by eli5-judge.mjs, which writes it, and check-eli5-freshness.mjs, which reports it.
//
// The verdict lives inside the sidecar, under `judge`, next to `model` and `generated`. The
// generators rewrite the whole file, so a regenerated sidecar loses its verdict and is judged
// again without anyone having to invalidate anything. A hand-edited explanation keeps the block,
// which is why the stamp hashes the judged text and not only the source.

import { hashSource } from "./eli5-hash.mjs";

/**
 * `wrong`: contradicts the code. `vague`: says nothing about this line in particular.
 * Only the exceptions are stored: a line absent from `judge.explanations` was found `ok`.
 */
export const VERDICTS = ["ok", "wrong", "vague"];

/**
 * Bump when the prompt changes in a way that would change a verdict: every older stamp stops
 * matching and the next run judges the corpus again.
 */
export const JUDGE_PROMPT_VERSION = 1;

/** `<source>.eli5.json` (English) or `<source>.eli5.<locale>.json`. */
export const SIDECAR_RE = /\.eli5(?:\.([a-z]{2}))?\.json$/;

/** Fingerprint of everything the judge reads: the code and the two texts describing it. */
export function judgedHash(sourceContent, record) {
  return hashSource(
    JSON.stringify([
      hashSource(sourceContent),
      record.summary ?? null,
      record.explanations ?? {},
    ]),
  );
}

/** Whether the stored verdict still describes this code and this text. */
export function isJudged(sourceContent, record) {
  return (
    record.judge?.promptVersion === JUDGE_PROMPT_VERSION &&
    record.judge?.hash === judgedHash(sourceContent, record)
  );
}

/** The stored non-`ok` verdicts, flattened: `line` is null for the summary. */
export function suspectsOf(record) {
  const judge = record.judge;
  if (!judge) return [];
  const suspects = [];
  if (judge.summary && judge.summary.verdict !== "ok") {
    suspects.push({ line: null, ...judge.summary });
  }
  for (const [line, finding] of Object.entries(judge.explanations ?? {})) {
    suspects.push({ line, ...finding });
  }
  return suspects;
}
