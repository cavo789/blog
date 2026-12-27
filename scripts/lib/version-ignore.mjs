/**
 * Accepted alerts of the version watch: old versions an article keeps on purpose.
 *
 * A rule silences one kind of alert, for one version, in the listed files only. So a new
 * vulnerability, an end of support, or another article pinning the same version still shows up.
 * What is ignored is always counted in the output: hidden on purpose, never silently.
 */

import { existsSync, readFileSync } from "node:fs";

export const IGNORE_FILE = "scripts/version-watch-ignore.json";
const KINDS = ["advisory", "archived", "eol", "major"];

/** Reads and validates the rules. A malformed rule stops the run: it could hide too much. */
export function loadIgnores(file = IGNORE_FILE) {
  if (!existsSync(file)) return [];
  const rules = JSON.parse(readFileSync(file, "utf8"));
  if (!Array.isArray(rules)) throw new Error(`${file}: a list is expected`);
  rules.forEach((rule, i) => {
    const text = (v) => typeof v === "string" && v.trim() !== "";
    const list = (v) => Array.isArray(v) && v.length > 0 && v.every(text);
    const problem =
      (!text(rule?.subject) && "subject is missing") ||
      (!text(rule.version) && "version is missing") ||
      (!list(rule.kinds) && "kinds must be a non-empty list") ||
      (!rule.kinds.every((k) => KINDS.includes(k)) &&
        `kinds must be among ${KINDS.join(", ")}`) ||
      (!list(rule.files) && "files must be a non-empty list") ||
      (!text(rule.reason) && "reason is missing");
    if (problem) throw new Error(`${file}, rule ${i + 1}: ${problem}`);
  });
  return rules;
}

/** Splits the alerts. An alert keeps the files no rule covers, and disappears without any. */
export function applyIgnores(alerts, rules) {
  const used = new Set();
  const kept = [];
  const ignored = [];
  for (const alert of alerts) {
    const matching = rules.filter(
      (r) =>
        r.subject === alert.subject &&
        r.version === alert.version &&
        r.kinds.includes(alert.kind),
    );
    const files = alert.files.filter((file) => {
      const rule = matching.find((r) => r.files.includes(file));
      if (rule) used.add(rule);
      return !rule;
    });
    if (files.length) kept.push({ ...alert, files });
    else ignored.push({ ...alert, reason: matching[0].reason });
  }
  return { kept, ignored, unused: rules.filter((r) => !used.has(r)) };
}
