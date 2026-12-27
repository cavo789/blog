#!/usr/bin/env node
/**
 * Version watch over the published files (TODO 0147).
 *
 *   yarn versions:check             pinned versions against upstream (pass 1, ~5 s, no model)
 *   yarn versions:build [path…]     rebuild the published Dockerfiles (pass 2, long)
 *
 * `/freshness` drives both and adds `--judge` (pass 3, Ollama); the weekly Action runs
 * `versions:check --issue`. Facts come from an API or a build; the model only orders them.
 *
 * `scripts/.version-watch.json` is local and git-ignored: when each alert was first seen, the
 * versions found per file, the last build of each Dockerfile. Deleting it is harmless, every
 * open alert simply counts as new again. No file under blog/ is ever written to.
 *
 * `scripts/version-watch-ignore.json` lists the alerts accepted on purpose, each with its reason.
 *
 * Exit code: 0 when the run completed, whatever it found; 1 when it could not run. With
 * `--strict`, 1 also means "new alerts". Neither depends on Ollama.
 */

import { createHash } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { judgeDisabled, judgeReachable } from "./lib/snippet-lint-judge.mjs";
import { buildAll, notBuildable } from "./lib/version-build.mjs";
import { IGNORE_FILE, applyIgnores, loadIgnores } from "./lib/version-ignore.mjs";
import { syncIssue } from "./lib/version-issue.mjs";
import { VERSION_PROMPT_VERSION, judgeAlert } from "./lib/version-judge.mjs";
import { articleOf, checkVersions, collectFiles } from "./lib/version-scan.mjs";

const JOURNAL = ".todos/0000-freshness-journal.md";
const BUILD_EVERY_DAYS = 30;
/** An interrupted sweep resumes: a file built this recently, unchanged, is not rebuilt. */
const RESUME_DAYS = 2;
/** Most urgent first. */
const KINDS = ["build", "advisory", "eol", "archived", "major"];
const IMPACT_ORDER = ["breaking", "review", undefined, "none"];

const HELP = `Usage: watch-versions.mjs check|build [options] [path…]

  check   compare the pinned versions with upstream
  build   rebuild the published Dockerfiles, or only those under the given paths

  --judge        let the local Ollama model order the alerts
  --all          print every open alert, not only the new ones
  --root <dir>   folder to scan (default: blog)
  --state <file> state file (default: scripts/.version-watch.json)
  --issue        check only: update the GitHub issue, without local state
  --strict       exit 1 when there are new alerts
  --force        build only: ignore the builds of the last ${RESUME_DAYS} days`;

const sha = (text) => createHash("sha256").update(text).digest("hex").slice(0, 16);
const daysSince = (date, today) =>
  Math.round((Date.parse(today) - Date.parse(date)) / 86400000);

function loadState(file) {
  const empty = { version: 1, lastCheck: null, lastFullBuild: null };
  const state = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  return { ...empty, alerts: {}, files: {}, builds: {}, ...state };
}

function saveState(file, state) {
  writeFileSync(`${file}.tmp`, `${JSON.stringify(state, null, 2)}\n`);
  renameSync(`${file}.tmp`, file);
}

/** Records an alert, keeping its first date and its verdict. Returns true when it is new. */
function remember(state, alert, today) {
  const known = state.alerts[alert.key];
  const { kind, subject, version, message, url, files } = alert;
  state.alerts[alert.key] = {
    kind,
    subject,
    version,
    message,
    url,
    files,
    firstSeen: known?.firstSeen ?? today,
    verdict: known?.verdict,
  };
  return !known;
}

async function judgeAll(state, alerts) {
  const off = judgeDisabled() ?? ((await judgeReachable()) ? null : "Ollama unreachable");
  if (off) {
    console.log(`\nTriage skipped (${off}). The alerts are complete, only unordered.`);
    return;
  }
  const count = { judged: 0, rejected: 0, failed: 0 };
  for (const alert of alerts) {
    const entry = state.alerts[alert.key];
    if (!entry || entry.verdict?.promptVersion === VERSION_PROMPT_VERSION) continue;
    const verdict = await judgeAlert(alert);
    if (!verdict) continue;
    if (verdict.error) {
      count.failed += 1;
      continue;
    }
    count[verdict.rejected ? "rejected" : "judged"] += 1;
    entry.verdict = { ...verdict, promptVersion: VERSION_PROMPT_VERSION };
  }
  console.log(
    `\nTriage: ${count.judged} judged, ${count.rejected} rejected (unusable answer), ${count.failed} without answer.`,
  );
}

function printAlert(alert) {
  console.log(`\n  [${alert.kind}] ${alert.subject} ${alert.version}: ${alert.message}`);
  if (alert.verdict?.impact) {
    console.log(`    model: ${alert.verdict.impact} - ${alert.verdict.reason}`);
    console.log(`    quote: "${alert.verdict.quote}"`);
  }
  if (alert.url) console.log(`    ${alert.url}`);
  for (const file of alert.files) console.log(`    ${file}`);
}

const rank = (alert) =>
  IMPACT_ORDER.indexOf(alert.verdict?.impact) * KINDS.length + KINDS.indexOf(alert.kind);

function report(state, fresh, showAll) {
  const open = Object.entries(state.alerts);
  const shown = open
    .filter(([key]) => showAll || fresh.has(key))
    .map(([, alert]) => alert)
    .sort((a, b) => rank(a) - rank(b));
  console.log(`\n${fresh.size} new alert(s), ${open.length} open in total.`);
  shown.forEach(printAlert);
}

/** Articles `/freshness` must take first: an alert showed up after their last review. */
function printFlagged(state) {
  const reviewed = new Map();
  if (existsSync(JOURNAL)) {
    for (const m of readFileSync(JOURNAL, "utf8").matchAll(
      /^\|\s*(\d{4}-\d\d-\d\d)\s*\|\s*([^|\s]+)\s*\|/gm,
    )) {
      if (m[1] > (reviewed.get(m[2]) ?? "")) reviewed.set(m[2], m[1]);
    }
  }
  const flagged = new Map();
  for (const alert of Object.values(state.alerts)) {
    for (const file of alert.files) {
      const { slug } = articleOf(file);
      if ((reviewed.get(slug) ?? "") >= alert.firstSeen) continue;
      const entry = flagged.get(slug) ?? { rank: Infinity, why: new Set() };
      entry.rank = Math.min(entry.rank, rank(alert));
      entry.why.add(`${alert.kind} ${alert.subject}:${alert.version}`);
      flagged.set(slug, entry);
    }
  }
  console.log(`\nFlagged articles, most urgent first: ${flagged.size}`);
  for (const [slug, entry] of [...flagged].sort((a, b) => a[1].rank - b[1].rank)) {
    console.log(`  ${slug} - ${[...entry.why].join("; ")}`);
  }
}

async function check(options, today) {
  // Read first: a malformed rule must stop the run before anything is published.
  const rules = loadIgnores();
  const found = await checkVersions(options.root, today);
  const { kept: alerts, ignored, unused } = applyIgnores(found.alerts, rules);
  const result = { ...found, alerts, ignored };
  const { failures, unresolved, counts, floating } = result;

  console.log(
    `${counts.files} files, ${counts.pins} distinct pinned versions, ${floating} moving or local tags not compared.`,
  );
  console.log(`\nNot resolved to a project: ${unresolved.length}`);
  for (const u of unresolved) console.log(`  ${u.what} - ${u.file}`);
  console.log(`\nNOT CHECKED, the source did not answer: ${failures.length}`);
  for (const f of failures) console.log(`  ${f.id.replace("|", ":")} - ${f.reason}`);
  console.log(`\nIgnored on purpose (${IGNORE_FILE}): ${ignored.length}`);
  for (const a of ignored) {
    console.log(`  [${a.kind}] ${a.subject} ${a.version} - ${a.reason}`);
  }
  // A source that did not answer raises no alert, so its rule only looks unused.
  const silent = new Set(failures.map((f) => f.id));
  const stale = unused.filter((r) => !silent.has(`${r.subject}|${r.version}`));
  if (stale.length) {
    console.log(`\nRules matching no alert, to remove: ${stale.length}`);
    for (const r of stale) console.log(`  ${r.subject} ${r.version}`);
  }
  // Every source down is an outage here, not a quiet week.
  if (counts.pins && failures.length === counts.pins)
    throw new Error("no source answered");

  if (options.issue) {
    console.log(`\n${alerts.length} alert(s): ${await syncIssue(result)}`);
    return 0;
  }

  const state = loadState(options.state);
  const current = new Set(alerts.map((a) => a.key));
  const unknown = new Set(failures.map((f) => f.id));
  for (const [key, alert] of Object.entries(state.alerts)) {
    const stillUnknown = unknown.has(`${alert.subject}|${alert.version}`);
    if (alert.kind !== "build" && !current.has(key) && !stillUnknown)
      delete state.alerts[key];
  }
  const fresh = new Set(
    alerts.filter((a) => remember(state, a, today)).map((a) => a.key),
  );
  state.lastCheck = today;
  state.files = result.perFile;
  // Saved before the triage: a model that hangs must not cost the facts.
  saveState(options.state, state);
  if (options.judge) {
    await judgeAll(state, alerts);
    saveState(options.state, state);
  }

  report(state, fresh, options.all);
  printFlagged(state);
  const age = state.lastFullBuild && daysSince(state.lastFullBuild, today);
  const due = age === null || age > BUILD_EVERY_DAYS;
  console.log(
    `\nLast full rebuild: ${state.lastFullBuild ?? "never"}. ${due ? "REBUILD DUE: yarn versions:build" : "Not due yet."}`,
  );
  return options.strict && fresh.size ? 1 : 0;
}

async function build(options, targets, today) {
  const state = loadState(options.state);
  const wanted = targets.map((t) => path.normalize(t).replace(/\/$/, ""));
  const inScope = (file) =>
    !wanted.length ||
    wanted.some((t) => file === t || file.startsWith(`${t}${path.sep}`));
  const all = collectFiles(options.root).filter((f) => f.kind === "dockerfile");
  const selected = all.filter((f) => inScope(f.path));
  if (!selected.length) throw new Error("no Dockerfile matches");

  const skipped = [];
  const todo = [];
  let resumed = 0;
  for (const file of selected) {
    const reason = notBuildable(file);
    const last = state.builds[file.path];
    if (reason) {
      skipped.push({ file: file.path, reason });
      delete state.builds[file.path];
    } else if (
      !options.force &&
      !wanted.length &&
      last?.hash === sha(file.text) &&
      daysSince(last.date, today) < RESUME_DAYS
    ) {
      resumed += 1;
    } else todo.push(file);
  }
  console.log(
    `${selected.length} Dockerfiles: ${todo.length} to build, ${skipped.length} not buildable alone, ${resumed} already built.`,
  );

  // Alerts of files that were deleted, or that stopped being buildable.
  const buildable = new Set(all.filter((f) => !notBuildable(f)).map((f) => f.path));
  for (const [key, alert] of Object.entries(state.alerts)) {
    if (alert.kind === "build" && !buildable.has(alert.files[0]))
      delete state.alerts[key];
  }

  const fresh = new Set();
  const alerts = [];
  const timeouts = [];
  let done = 0;
  await buildAll(todo, (file, { status, reason, log }) => {
    done += 1;
    console.log(`  [${done}/${todo.length}] ${status.padEnd(13)} ${file.path}`);
    const hash = sha(file.text);
    const key = `build|${file.path}|${hash}`;
    for (const [k, alert] of Object.entries(state.alerts)) {
      const obsolete = k !== key || status === "ok" || status === "not-buildable";
      if (alert.kind === "build" && alert.files[0] === file.path && obsolete) {
        delete state.alerts[k];
      }
    }
    if (status === "not-buildable") skipped.push({ file: file.path, reason });
    if (status === "timeout") timeouts.push(file.path);
    if (status === "failed") {
      const error = log.match(/^ERROR: (.*)$/m)?.[1] ?? "see the build log";
      const alert = {
        key,
        kind: "build",
        subject: "Dockerfile",
        version: hash.slice(0, 7),
        message: `no longer builds: ${error.slice(0, 300)}`,
        files: [file.path],
        notes: log,
      };
      alerts.push(alert);
      if (remember(state, alert, today)) fresh.add(key);
    }
    state.builds[file.path] = { hash, date: today, status, ...(log ? { log } : {}) };
    saveState(options.state, state);
  });

  if (!wanted.length) state.lastFullBuild = today;
  saveState(options.state, state);
  if (options.judge) {
    await judgeAll(state, alerts);
    saveState(options.state, state);
  }

  console.log(`\nNot buildable alone: ${skipped.length}`);
  for (const s of skipped) console.log(`  ${s.reason} - ${s.file}`);
  console.log(`\nStopped after the time limit, result unknown: ${timeouts.length}`);
  for (const file of timeouts) console.log(`  ${file}`);
  report(state, fresh, options.all);
  return options.strict && fresh.size ? 1 : 0;
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      all: { type: "boolean" },
      force: { type: "boolean" },
      help: { type: "boolean", short: "h" },
      issue: { type: "boolean" },
      judge: { type: "boolean" },
      root: { type: "string", default: "blog" },
      state: { type: "string", default: "scripts/.version-watch.json" },
      strict: { type: "boolean" },
    },
  });
  const [command, ...targets] = positionals;
  if (values.help) {
    console.log(HELP);
    return 0;
  }
  const today = new Date().toISOString().slice(0, 10);
  if (command === "check" && !targets.length) return check(values, today);
  if (command === "build" && !values.issue) return build(values, targets, today);
  console.error(HELP);
  return 1;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (err) => {
    console.error(`❌ ${err.message}`);
    process.exitCode = 1;
  },
);
