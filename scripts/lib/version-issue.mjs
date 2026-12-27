/**
 * The single GitHub issue the weekly Action keeps up to date (TODO 0147).
 *
 * The issue is the Action's only state: each alert line ends with an HTML comment carrying its
 * key, and the next run reads those keys back. Nothing is committed.
 *
 * Editing an issue notifies nobody, so new alerts are also posted as a comment. Closing the issue
 * means "seen": it stays closed until something new shows up.
 */

import { createHash } from "node:crypto";

const LABEL = "version-watch";
const TITLE = "Pinned versions to review";
const MARKER = /<!-- vw:([0-9a-f]{12}) (.+?) -->\s*$/;
/** GitHub refuses a body above 65,536 characters. */
const MAX_BODY = 60000;

const hash = (key) => createHash("sha256").update(key).digest("hex").slice(0, 12);

function lineFor(alert) {
  const shown = alert.files.slice(0, 5).map((f) => `\`${f}\``);
  if (alert.files.length > 5) shown.push(`${alert.files.length - 5} more`);
  const message = alert.url ? `[${alert.message}](${alert.url})` : alert.message;
  return `- **${alert.kind}** \`${alert.subject}:${alert.version}\`: ${message} (${shown.join(", ")}) <!-- vw:${hash(alert.key)} ${alert.subject}|${alert.version} -->`;
}

/** Pure decision: what the issue should become, and what is new enough to notify. */
export function planIssue(previousBody, { alerts, failures, ignored = [] }) {
  const previous = new Map();
  for (const line of (previousBody ?? "").split("\n")) {
    const m = line.match(MARKER);
    if (m) previous.set(m[1], { line, id: m[2] });
  }
  const current = new Map(alerts.map((a) => [hash(a.key), lineFor(a)]));
  const added = [...current]
    .filter(([key]) => !previous.has(key))
    .map(([, line]) => line);
  // A source that did not answer says nothing about its alerts: keep the ones already listed.
  const unknown = new Set(failures.map((f) => f.id));
  for (const [key, { line, id }] of previous) {
    if (!current.has(key) && unknown.has(id)) current.set(key, line);
  }

  const lines = [...current.values()].sort();
  let body = [
    "Kept up to date by the `Version watch` workflow; manual edits are overwritten.",
    "Run `/freshness` to review these articles. Closing this issue silences it until something new appears.",
    "",
    ...(lines.length ? lines : ["Nothing to report."]),
  ].join("\n");
  if (failures.length) {
    body += `\n\n### Not checked: the source did not answer\n\n${failures.map((f) => `- \`${f.id.replace("|", ":")}\`: ${f.reason}`).join("\n")}`;
  }
  if (ignored.length) {
    body += `\n\n${ignored.length} alert(s) ignored on purpose, see \`scripts/version-watch-ignore.json\`.`;
  }
  if (body.length > MAX_BODY) throw new Error(`issue body too long: ${body.length}`);
  return {
    body,
    comment: added.length ? `New since the last run:\n\n${added.join("\n")}` : null,
    added: added.length,
    total: lines.length,
  };
}

async function api(method, route, payload) {
  const base = process.env.GITHUB_API_URL || "https://api.github.com";
  const res = await fetch(`${base}/repos/${process.env.GITHUB_REPOSITORY}/${route}`, {
    method,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      "User-Agent": "version-watch",
    },
    body: payload && JSON.stringify(payload),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`GitHub ${method} ${route}: HTTP ${res.status}`);
  return res.json();
}

/** Applies the plan. Returns one line saying what was done. */
export async function syncIssue(result) {
  if (!process.env.GITHUB_TOKEN || !process.env.GITHUB_REPOSITORY) {
    throw new Error("--issue needs GITHUB_TOKEN and GITHUB_REPOSITORY");
  }
  const issues = await api(
    "GET",
    `issues?labels=${LABEL}&state=all&sort=created&direction=desc&per_page=20`,
  );
  // The endpoint returns pull requests too.
  const issue = issues.find((i) => !i.pull_request);
  const plan = planIssue(issue?.body?.replace(/\r\n/g, "\n"), result);

  if (!issue) {
    if (!plan.total) return "nothing to report, no issue created";
    // An unknown label is created on the fly.
    const created = await api("POST", "issues", {
      title: TITLE,
      body: plan.body,
      labels: [LABEL],
    });
    // Without its label the next run would not find it, and would open a duplicate every week.
    if (!created.labels?.some((l) => l.name === LABEL)) {
      throw new Error(`issue #${created.number} was created without the ${LABEL} label`);
    }
    return `issue #${created.number} created with ${plan.total} alert(s)`;
  }

  const reopen = plan.comment && issue.state === "closed";
  if (plan.body !== issue.body?.replace(/\r\n/g, "\n") || reopen) {
    await api("PATCH", `issues/${issue.number}`, {
      body: plan.body,
      ...(reopen ? { state: "open" } : {}),
    });
  } else {
    return `issue #${issue.number} unchanged`;
  }
  if (plan.comment) {
    await api("POST", `issues/${issue.number}/comments`, { body: plan.comment });
  }
  return `issue #${issue.number} updated, ${plan.added} new alert(s)`;
}
