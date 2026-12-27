#!/usr/bin/env node
/**
 * Judge the CONTENT of the ELI5 sidecars with a local model (TODO 0133).
 *
 * check-eli5-freshness.mjs says whether an annotation is up to date and whether it exists. It
 * cannot say whether the explanation of line 12 is about line 12. This asks Ollama, one call per
 * sidecar, for a closed verdict on the summary and on each explanation: ok, wrong or vague.
 *
 * The result is a list of suspects, never a correction. Nothing here regenerates an annotation:
 * a local model overruling a text written by the paid one would be a regression. The report
 * prints the `eli5 <file> --force` command and leaves the decision to the author.
 *
 * Only the `judge` field of a sidecar is ever written. A sidecar whose code and text have not
 * changed since its verdict is skipped, so an interrupted run resumes where it stopped.
 *
 * Not judged: `{"excluded": true}` sidecars, and stale ones. The explanations of a stale sidecar
 * describe older code, so they would be reported for a reason `yarn eli5:check` already gives.
 *
 * Run with --help for the options. In the devcontainer: `eli5 judge …`.
 */

import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";
import { cmd } from "./lib/cheatsheet-hint.mjs";
import { OLLAMA_URL } from "./lib/eli5-backend.mjs";
import { hashSource } from "./lib/eli5-hash.mjs";
import {
  JUDGE_PROMPT_VERSION,
  SIDECAR_RE,
  VERDICTS,
  isJudged,
  judgedHash,
  suspectsOf,
} from "./lib/eli5-verdict.mjs";
import { ELI5_COST_PER_FILE } from "./lib/i18n-eligibility.mjs";
import { resolvePlaceholderDefaults } from "./lib/snippet-lint-normalize.mjs";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const JUDGE_MODEL = process.env.ELI5_JUDGE_MODEL || "code-quality:latest";
// Thinking off, measured on 24 real sidecars, 12 of them with two explanations swapped on purpose:
// all 24 swapped lines were found without it, at ~4 s per sidecar instead of ~27 s.
const THINK = false;
const TIMEOUT_MS = 300_000;
// A stopped daemon fails every remaining file in a second: stop instead of listing 1900 errors.
const MAX_CONSECUTIVE_FAILURES = 3;

const TEXT_LANGUAGES = { en: "English", fr: "French" };

const SYSTEM_PROMPT = `You check explanations of source code written for junior developers.
You receive a file with numbered lines, a summary of the file, and explanations that each
describe one line. Compare each text with the code and return a verdict.

Verdicts:
- "ok": what the text says is true of the code. This is the expected verdict.
- "wrong": the text states something the code contradicts, or describes a different line, or
  gives a command, option or keyword a meaning it does not have. A reader would learn something
  false.
- "vague": the text is so generic that it says nothing about this line in particular.

Rules:
- Judge facts only. Never judge style, tone, wording, length or level of detail. "I would have
  said it differently" and "it could mention more" are both "ok".
- A simplification or an analogy for beginners is "ok" as long as it is not false.
- An omission is "ok".
- An explanation may cover the block or the multi-line statement that its line opens, closes or
  belongs to. That is "ok".
- The file is an extract from an article: files, variables or functions defined elsewhere are
  normal, and a text that infers their purpose from their name is "ok".
- If you are not certain that a statement is false, the verdict is "ok".
- Judge the summary and each explanation independently of one another.

"reason": for "wrong", one short English sentence naming the false statement and what the code
really does. For "vague", what is missing. For "ok", an empty string.`;

/** One required key per explained line, so the grammar itself forbids skipping one. */
function schemaFor(lines, hasSummary) {
  const verdict = {
    type: "object",
    properties: {
      reason: { type: "string" },
      verdict: { type: "string", enum: VERDICTS },
    },
    required: ["reason", "verdict"],
  };
  const properties = {};
  if (hasSummary) properties.summary = verdict;
  if (lines.length > 0) {
    properties.explanations = {
      type: "object",
      properties: Object.fromEntries(lines.map((line) => [line, verdict])),
      required: lines,
    };
  }
  return { type: "object", properties, required: Object.keys(properties) };
}

function readVerdict(value, where) {
  if (!VERDICTS.includes(value?.verdict)) throw new Error(`no verdict for ${where}`);
  const reason = String(value.reason ?? "")
    .replace(/\s+/g, " ")
    .trim();
  return value.verdict === "ok" ? { verdict: "ok" } : { verdict: value.verdict, reason };
}

async function judgeSidecar({ relSource, locale, code, record }) {
  // What the generator showed the model, and what the reader sees: no `%%port=8080%%` markers.
  const codeLines = resolvePlaceholderDefaults(code).split("\n");
  const explanations = record.explanations ?? {};
  const lines = Object.keys(explanations);
  const hasSummary = Boolean(record.summary);

  const parts = [
    `File: ${path.basename(relSource)} (${record.lang ?? "plaintext"})`,
    codeLines.map((text, i) => `${i + 1}: ${text}`).join("\n"),
    `The texts to check are written in ${TEXT_LANGUAGES[locale] ?? locale}.`,
  ];
  if (hasSummary) parts.push(`Summary:\n${record.summary}`);
  if (lines.length > 0) {
    parts.push(
      `Explanations:\n${lines
        .map(
          (line) =>
            `Line ${line}, code: ${(codeLines[line - 1] ?? "").trim()}\n` +
            `Line ${line}, explanation: ${explanations[line]}`,
        )
        .join("\n\n")}`,
    );
  }

  const res = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: JUDGE_MODEL,
      stream: false,
      think: THINK,
      format: schemaFor(lines, hasSummary),
      options: { temperature: 0, seed: 42 },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: parts.join("\n\n") },
      ],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Ollama returned HTTP ${res.status}: ${await res.text()}`);
  const answer = JSON.parse((await res.json()).message?.content ?? "");

  const flagged = {};
  for (const line of lines) {
    const verdict = readVerdict(answer.explanations?.[line], `line ${line}`);
    if (verdict.verdict !== "ok") flagged[line] = verdict;
  }
  return {
    promptVersion: JUDGE_PROMPT_VERSION,
    model: JUDGE_MODEL,
    judged: new Date().toISOString(),
    hash: judgedHash(code, record),
    summary: hasSummary ? readVerdict(answer.summary, "the summary") : null,
    explanations: flagged,
  };
}

/** Every sidecar in scope. Listed through git, for the reason check-eli5-freshness.mjs gives. */
function listSidecars({ target, locale }) {
  const absTarget = target ? path.resolve(target) : null;
  if (absTarget && !fs.existsSync(absTarget)) throw new Error(`Not found: ${target}`);

  return execFileSync(
    "git",
    [
      "ls-files",
      "--cached",
      "--others",
      "--exclude-standard",
      "-z",
      "--",
      "*.eli5.json",
      "*.eli5.*.json",
    ],
    { cwd: projectRoot, encoding: "utf-8", maxBuffer: 64 * 1024 * 1024 },
  )
    .split("\0")
    .filter((relJson) => SIDECAR_RE.test(relJson))
    .map((relJson) => ({
      relJson,
      jsonPath: path.join(projectRoot, relJson),
      relSource: relJson.replace(SIDECAR_RE, ""),
      locale: relJson.match(SIDECAR_RE)[1] ?? "en",
    }))
    .filter((sidecar) => !locale || sidecar.locale === locale)
    .filter(({ jsonPath, relSource }) => {
      if (!absTarget) return true;
      return (
        jsonPath === absTarget ||
        path.join(projectRoot, relSource) === absTarget ||
        jsonPath.startsWith(absTarget + path.sep)
      );
    })
    .filter(
      ({ jsonPath, relSource }) =>
        fs.existsSync(jsonPath) && fs.existsSync(path.join(projectRoot, relSource)),
    );
}

/** Reads one sidecar and says what the judge should do with it. */
function load(sidecar) {
  const code = fs.readFileSync(path.join(projectRoot, sidecar.relSource), "utf-8");
  let record;
  try {
    record = JSON.parse(fs.readFileSync(sidecar.jsonPath, "utf-8"));
  } catch {
    return { state: "unreadable" };
  }
  if (record.excluded === true) return { state: "excluded" };
  if (record.sourceHash && record.sourceHash !== hashSource(code))
    return { state: "stale" };
  if (!record.summary && Object.keys(record.explanations ?? {}).length === 0) {
    return { state: "empty" };
  }
  return { state: isJudged(code, record) ? "judged" : "pending", code, record };
}

const percent = (part, total) =>
  total === 0 ? "0%" : `${((part / total) * 100).toFixed(1)}%`;

function printReport(sidecars, { wrongOnly }) {
  const stats = new Map();
  const suspects = [];
  let pending = 0;
  for (const sidecar of sidecars) {
    const { state, record } = load(sidecar);
    if (state === "pending") pending++;
    if (state !== "judged") continue;
    if (!stats.has(sidecar.locale)) {
      stats.set(sidecar.locale, {
        files: 0,
        filesWrong: 0,
        lines: 0,
        linesWrong: 0,
        linesVague: 0,
        summaries: 0,
        summariesWrong: 0,
        summariesVague: 0,
      });
    }
    const s = stats.get(sidecar.locale);
    const findings = suspectsOf(record);
    s.files++;
    s.lines += Object.keys(record.explanations ?? {}).length;
    if (record.judge.summary) s.summaries++;
    if (findings.some((f) => f.verdict === "wrong")) s.filesWrong++;
    for (const { line, verdict } of findings) {
      const key = `${line === null ? "summaries" : "lines"}${verdict === "wrong" ? "Wrong" : "Vague"}`;
      s[key]++;
    }
    const shown = wrongOnly ? findings.filter((f) => f.verdict === "wrong") : findings;
    if (shown.length > 0) suspects.push({ ...sidecar, findings: shown });
  }

  for (const { relJson, relSource, locale, findings } of suspects) {
    console.log(`\n${relJson}`);
    for (const { line, verdict, reason } of findings) {
      console.log(
        `   ${verdict.padEnd(5)} ${line === null ? "summary" : `line ${line}`}: ${reason}`,
      );
    }
    const localeArgs = locale === "en" ? [] : ["--locale", locale];
    console.log(`   ${cmd("eli5", relSource, ...localeArgs, "--force")}`);
  }

  console.log("");
  for (const [locale, s] of [...stats].sort()) {
    console.log(
      `eli5 judge (${locale}): ${s.files} sidecar(s) judged, ` +
        `${s.filesWrong} with a wrong text (${percent(s.filesWrong, s.files)})\n` +
        `   explanations: ${s.linesWrong} wrong (${percent(s.linesWrong, s.lines)}), ` +
        `${s.linesVague} vague, out of ${s.lines}\n` +
        `   summaries:    ${s.summariesWrong} wrong (${percent(s.summariesWrong, s.summaries)}), ` +
        `${s.summariesVague} vague, out of ${s.summaries}`,
    );
  }
  if (suspects.length > 0) {
    console.log(
      `\n${suspects.length} suspect file(s). Read the reason before regenerating: the judge is ` +
        `a local model and can be wrong. One regeneration costs ~$${ELI5_COST_PER_FILE.toFixed(2)}.`,
    );
  }
  if (pending > 0) console.log(`${pending} sidecar(s) not judged yet.`);
}

async function run({ sidecars, limit, force, dryRun, pause }) {
  const skipped = {};
  const queue = [];
  for (const sidecar of sidecars) {
    const { state } = load(sidecar);
    if (state === "pending" || (force && state === "judged")) queue.push(sidecar);
    else skipped[state] = (skipped[state] ?? 0) + 1;
  }
  const batch = queue.slice(0, limit);
  const skippedText = Object.entries(skipped)
    .map(([state, count]) => `${count} ${state}`)
    .join(", ");
  console.log(
    `⚖️  ${batch.length} sidecar(s) to judge with ${JUDGE_MODEL}` +
      `${batch.length < queue.length ? ` (out of ${queue.length} pending)` : ""}` +
      `${skippedText ? `, skipped: ${skippedText}` : ""}.`,
  );
  if (dryRun) {
    batch.forEach(({ relJson }) => console.log(`   ${relJson}`));
    return true;
  }

  const started = Date.now();
  let judged = 0;
  let failed = 0;
  let consecutiveFailures = 0;
  for (const [index, sidecar] of batch.entries()) {
    const { code, record } = load(sidecar);
    const label = `[${index + 1}/${batch.length}] ${sidecar.relJson}`;
    try {
      if (!record) throw new Error("changed on disk since the run started");
      const verdict = await judgeSidecar({ ...sidecar, code, record });
      // A run lasts hours and the author keeps working: never write back a text read before an edit.
      const current = load(sidecar);
      if (!current.record || judgedHash(current.code, current.record) !== verdict.hash) {
        throw new Error("changed on disk while being judged, left for the next run");
      }
      const updated = { ...current.record, judge: verdict };
      const tmpPath = `${sidecar.jsonPath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(updated, null, 2) + "\n");
      fs.renameSync(tmpPath, sidecar.jsonPath);

      const findings = suspectsOf(updated);
      console.log(`${findings.length === 0 ? "✅" : "⚠ "} ${label}`);
      for (const { line, verdict: v, reason } of findings) {
        console.log(
          `      ${v.padEnd(5)} ${line === null ? "summary" : `line ${line}`}: ${reason}`,
        );
      }
      judged++;
      consecutiveFailures = 0;
    } catch (err) {
      console.log(`❌ ${label}: ${err.message}`);
      failed++;
      if (++consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
        console.error(`Stopped after ${consecutiveFailures} failures in a row.`);
        break;
      }
    }
    if (pause > 0 && index < batch.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, pause * 1000));
    }
  }
  const seconds = Math.round((Date.now() - started) / 1000);
  console.log(`\n${judged} judged, ${failed} failed, in ${seconds} s.`);
  return failed === 0;
}

const HELP = `
Usage: node scripts/eli5-judge.mjs [<file or folder>] [options]

Asks a local model whether each ELI5 text is true of the code it describes, and stores the
verdict in the sidecar. Free, needs Ollama. Never changes an explanation.

Options:
  --report         Print the stored verdicts and the suspects, call nothing
  --wrong-only     With --report: hide the vague ones
  --locale <code>  Only that locale (${Object.keys(TEXT_LANGUAGES).join(", ")}); both by default
  --limit <n>      Stop after n sidecars
  --pause <sec>    Idle between two sidecars, for a cooler GPU (default: 0)
  --force          Judge again the sidecars that already have a verdict
  --dry-run        List what would be judged, call nothing
  --help, -h       Show this help
`;

function parseArgs(args) {
  const valued = ["--locale", "--limit", "--pause"];
  const flags = ["--report", "--wrong-only", "--force", "--dry-run"];
  const options = {};
  let target = null;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (valued.includes(arg)) {
      if (args[i + 1] === undefined) throw new Error(`${arg} needs a value`);
      options[arg] = args[++i];
    } else if (flags.includes(arg)) {
      options[arg] = true;
    } else if (arg.startsWith("-")) {
      throw new Error(`Unknown option ${arg}`);
    } else if (target) {
      throw new Error(`Only one file or folder at a time, got "${target}" and "${arg}"`);
    } else {
      target = arg;
    }
  }
  const locale = options["--locale"];
  if (locale && !TEXT_LANGUAGES[locale])
    throw new Error(`Unsupported locale "${locale}"`);
  const limit = options["--limit"] === undefined ? Infinity : Number(options["--limit"]);
  if (limit !== Infinity && !(Number.isInteger(limit) && limit > 0)) {
    throw new Error(`--limit needs a positive integer, got "${options["--limit"]}"`);
  }
  const pause = Number(options["--pause"] ?? 0);
  if (!Number.isFinite(pause) || pause < 0) {
    throw new Error(`--pause needs seconds, got "${options["--pause"]}"`);
  }
  return {
    target,
    locale,
    limit,
    pause,
    force: Boolean(options["--force"]),
    dryRun: Boolean(options["--dry-run"]),
    report: Boolean(options["--report"]),
    wrongOnly: Boolean(options["--wrong-only"]),
  };
}

const argv = process.argv.slice(2);
if (argv.includes("--help") || argv.includes("-h")) {
  console.log(HELP);
} else {
  try {
    const options = parseArgs(argv);
    const sidecars = listSidecars(options);
    if (options.report) printReport(sidecars, options);
    else if (!(await run({ sidecars, ...options }))) process.exitCode = 1;
  } catch (err) {
    console.error(`❌ ${err.message}`);
    process.exitCode = 1;
  }
}
