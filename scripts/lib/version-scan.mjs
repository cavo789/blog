/**
 * Pass 1 of the version watch (TODO 0147): which versions do the published files pin, and what
 * has happened upstream since?
 *
 * Everything here is a fact read from a file or from an API. No model is involved: see
 * version-judge.mjs for the optional triage, which never adds or removes an alert.
 *
 * Node built-ins only, on purpose: the GitHub Action runs this without `yarn install`.
 *
 * ## What counts as an alert
 *
 * A new major version, a published vulnerability, an end of support, an archived repository.
 * A minor version is not one: a corpus of tutorials is always a few minors behind, and a list
 * nobody reads protects nobody. One refinement: an LTS release its vendor still supports
 * (Ubuntu 24.04, MySQL 8.4) raises no "new major" alert. Staying on it is a choice.
 */

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseFrontMatter } from "./blog-corpus.mjs";
import { dispatchSnippet } from "./snippet-lint-dispatch.mjs";
import { normalizeSnippet } from "./snippet-lint-normalize.mjs";

/** `ARG <NAME>_VERSION` → project. An ARG name alone does not say which project it means. */
const ARG_PROJECTS = {
  ACT_VERSION: { github: "nektos/act" },
  DUCKDB_VERSION: { github: "duckdb/duckdb" },
  LAZYDOCKER_VERSION: { github: "jesseduffield/lazydocker" },
  PHPCBF_VERSION: { github: "PHPCSStandards/PHP_CodeSniffer" },
  PHPCSFIXER_VERSION: { github: "PHP-CS-Fixer/PHP-CS-Fixer" },
  YQ_VERSION: { github: "mikefarah/yq" },
};

/**
 * Images whose tags are not enough. n8n publishes its betas under plain version numbers, so the
 * highest tag is not the stable release: GitHub's "latest release" is.
 */
const IMAGE_PROJECTS = {
  "n8nio/n8n": {
    github: "n8n-io/n8n",
    advisories: { ecosystem: "npm", name: "n8n" },
  },
};

/** Image → endoflife.date product. */
const EOL_PRODUCTS = {
  "dpage/pgadmin4": "pgadmin",
  "getmeili/meilisearch": "meilisearch",
  "library/alpine": "alpine-linux",
  "library/composer": "composer",
  "library/debian": "debian",
  "library/docker": "docker-engine",
  "library/golang": "go",
  "library/httpd": "apache-http-server",
  "library/joomla": "joomla",
  "library/mariadb": "mariadb",
  "library/maven": "apache-maven",
  "library/mysql": "mysql",
  "library/nginx": "nginx",
  "library/node": "nodejs",
  "library/php": "php",
  "library/phpmyadmin": "phpmyadmin",
  "library/postgres": "postgresql",
  "library/python": "python",
  "library/redis": "redis",
  "library/traefik": "traefik",
  "library/ubuntu": "ubuntu",
  "mcr.microsoft.com/devcontainers/javascript-node": "nodejs",
  "mcr.microsoft.com/devcontainers/python": "python",
  "mcr.microsoft.com/dotnet/runtime": "dotnet",
  "mcr.microsoft.com/dotnet/sdk": "dotnet",
};

// ---------------------------------------------------------------------------------------------
// Reading the files
// ---------------------------------------------------------------------------------------------

function walk(dir, found = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const target = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(target, found);
    else found.push(target);
  }
  return found;
}

/** Every published file that can pin a version, normalized in memory. */
export function collectFiles(root) {
  const files = [];
  for (const file of walk(root)) {
    if (!file.split(path.sep).includes("files") || /\.eli5(\.\w+)?\.json$/.test(file))
      continue;
    const base = path.basename(file);
    const isRequirements = /^requirements.*\.txt$/i.test(base);
    // Only a name decides here; the content argument matters for shebangs, irrelevant to us.
    const { language } = dispatchSnippet(file, "");
    if (!isRequirements && language !== "dockerfile" && language !== "yaml") continue;
    files.push({
      path: file,
      kind: isRequirements ? "requirements" : language,
      text: normalizeSnippet(readFileSync(file, "utf8")).text,
    });
  }
  return files;
}

/** Slug and article path of the post that owns a `files/` asset. */
export function articleOf(file) {
  const parts = file.split(path.sep);
  const folder = parts.slice(0, parts.lastIndexOf("files")).join(path.sep);
  for (const name of ["index.md", "index.mdx"]) {
    const article = path.join(folder, name);
    try {
      const { data } = parseFrontMatter(readFileSync(article, "utf8"));
      return { slug: data.slug || path.basename(folder), article };
    } catch {
      // Not this extension.
    }
  }
  return { slug: path.basename(folder), article: null };
}

/** `ARG NAME=default` declarations. A redeclaration without a value keeps the default. */
export function argDefaults(text) {
  const args = new Map();
  for (const m of text.matchAll(/^[ \t]*ARG[ \t]+([A-Za-z_]\w*)(?:=(.*))?$/gim)) {
    const value = m[2]?.replace(/\s+#.*$/, "").trim();
    if (value !== undefined) args.set(m[1], value.replace(/^(["'])(.*)\1$/, "$2"));
    else if (!args.has(m[1])) args.set(m[1], null);
  }
  return args;
}

/** Replaces `$NAME`, `${NAME}` and `${NAME:-default}`; what has no value stays as written. */
export function expand(value, args = new Map()) {
  return value.replace(
    /\$(?:\{(\w+)(?::?-([^}]*))?\}|(\w+))/g,
    (whole, braced, fallback, bare) => args.get(braced ?? bare) ?? fallback ?? whole,
  );
}

const NUMERIC = /^v?(\d+(?:\.\d+){0,3})/;

/** `docker.io/mysql:8.4` → registry, repository, name used as identity, tag. */
export function parseImage(reference) {
  const withoutDigest = reference.split("@")[0];
  const slash = withoutDigest.lastIndexOf("/");
  const colon = withoutDigest.indexOf(":", slash + 1);
  let name = colon === -1 ? withoutDigest : withoutDigest.slice(0, colon);
  const tag = colon === -1 ? "latest" : withoutDigest.slice(colon + 1);
  let registry = "docker.io";
  const first = name.split("/")[0];
  if (name.includes("/") && (/[.:]/.test(first) || first === "localhost")) {
    registry = first;
    name = name.slice(first.length + 1);
  }
  if (registry === "docker.io" && !name.includes("/")) name = `library/${name}`;
  return {
    registry,
    repository: name,
    name: registry === "docker.io" ? name : `${registry}/${name}`,
    tag,
  };
}

/** Images a Dockerfile starts or copies from, build stages and `scratch` left out. */
export function baseImages(text) {
  const args = argDefaults(text);
  const stages = new Set(["scratch"]);
  const images = [];
  for (const m of text.matchAll(
    /^[ \t]*FROM[ \t]+(?:--\S+[ \t]+)*(\S+)(?:[ \t]+AS[ \t]+(\S+))?/gim,
  )) {
    if (!stages.has(m[1].toLowerCase())) images.push(expand(m[1], args));
    if (m[2]) stages.add(m[2].toLowerCase());
  }
  for (const m of text.matchAll(/^[ \t]*COPY[ \t].*?--from=(\S+)/gim)) {
    // A bare word or a number is a stage; only `name:tag` or `owner/name` is an image.
    if (/[:/]/.test(m[1])) images.push(expand(m[1], args));
  }
  return images;
}

/**
 * Pins of one file: `{ type, name, version, … }`. `unresolved` holds what looks like a version
 * but cannot be tied to a project; `floating` counts the images that follow a moving tag.
 */
export function scanFile({ kind, text }) {
  const pins = [];
  const unresolved = [];
  let floating = 0;

  const addImage = (reference) => {
    if (reference.includes("$")) {
      unresolved.push(`image ${reference}`);
      return;
    }
    const image = parseImage(reference);
    const version = image.tag.match(NUMERIC)?.[1];
    if (!version) floating += 1;
    else pins.push({ type: "image", ...image, version });
  };

  const args = kind === "dockerfile" ? argDefaults(text) : new Map();
  // Comment lines are blanked: a commented-out FROM or pip install is not a pin.
  const code = text.replace(/^[ \t]*#.*$/gm, "");

  if (kind === "dockerfile") baseImages(code).forEach(addImage);
  if (kind === "yaml") {
    for (const m of code.matchAll(/^[ \t-]*image:[ \t]*["']?([^\s"'#]+)/gm)) {
      addImage(expand(m[1]));
    }
  }

  const packages = new Set();
  const addPackage = (name, version) => {
    const key = name.toLowerCase().replace(/[-_.]+/g, "-");
    if (packages.has(key)) return;
    packages.add(key);
    if (version.includes("$")) unresolved.push(`pip ${key}==${version}`);
    else pins.push({ type: "pip", name: key, version });
  };
  const PINNED = /["']?([A-Za-z0-9][\w.-]*)(?:\[[^\]]*\])?==([\w.${}!+-]+)/g;
  const joined = code.replace(/\\\r?\n/g, " ");
  for (const line of joined.split("\n")) {
    if (kind !== "requirements" && !/\bpip3?\s+install\b|\buv\s+(pip|add)\b/.test(line)) {
      continue;
    }
    for (const m of line.matchAll(PINNED)) addPackage(m[1], expand(m[2], args));
  }

  for (const [name, raw] of args) {
    if (!/(^|_)VERSION$/.test(name) || !raw) continue;
    const usage = new RegExp(`\\$\\{?${name}\\b`);
    // Already covered: the ARG only feeds an image tag or a pinned package.
    const inImage = [...code.matchAll(/^[ \t]*FROM.*$|--from=\S+/gim)].some((m) =>
      usage.test(m[0]),
    );
    if (inImage || new RegExp(`==\\$\\{?${name}\\b`).test(code)) continue;
    const version = expand(raw, args).match(NUMERIC)?.[1];
    // The download URL names the project more reliably than the ARG does.
    const url = [
      ...joined.matchAll(/github\.com\/([\w.-]+\/[\w.-]+)\/releases\/download\/(\S*)/g),
    ].find((m) => usage.test(m[2]));
    const github = url?.[1] ?? ARG_PROJECTS[name]?.github;
    if (version && github) pins.push({ type: "github", name: github, version });
    else unresolved.push(`ARG ${name}=${raw}`);
  }

  return { pins, unresolved, floating };
}

// ---------------------------------------------------------------------------------------------
// Asking upstream
// ---------------------------------------------------------------------------------------------

/** Raised when a source could not answer: "unknown", never "nothing to report". */
export class SourceError extends Error {}

async function get(url, headers = {}, { missing = false } = {}) {
  let last;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "version-watch", ...headers },
        signal: AbortSignal.timeout(30000),
      });
      if (res.ok) return res;
      last = `HTTP ${res.status}`;
      if (missing && res.status === 404) return null;
      if (res.status < 500 && res.status !== 429) break;
    } catch (err) {
      last = err.message;
    }
  }
  throw new SourceError(`${new URL(url).host}: ${last}`);
}

const memo = new Map();
/** One request per question and per run, however many files ask it. */
function once(key, fn) {
  if (!memo.has(key)) memo.set(key, fn());
  return memo.get(key);
}

export function github(route) {
  const base = process.env.GITHUB_API_URL || "https://api.github.com";
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  return once(`github ${route}`, async () => {
    const res = await get(
      `${base}/${route}`,
      {
        Accept: "application/vnd.github+json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      { missing: true },
    );
    return res ? res.json() : null;
  });
}

const eolCycles = (product) =>
  once(`eol ${product}`, async () =>
    (await get(`https://endoflife.date/api/${product}.json`)).json(),
  );

/** All tags of an image, through the registry API every registry shares. */
function registryTags({ registry, repository }) {
  return once(`tags ${registry}/${repository}`, async () => {
    const host = registry === "docker.io" ? "registry-1.docker.io" : registry;
    let url = `https://${host}/v2/${repository}/tags/list?n=1000`;
    const headers = {};
    const tags = [];
    for (let page = 0; url && page < 60; page += 1) {
      let res = await fetch(url, { headers, signal: AbortSignal.timeout(30000) }).catch(
        (err) => {
          throw new SourceError(`${host}: ${err.message}`);
        },
      );
      const challenge = res.headers.get("www-authenticate");
      if (res.status === 401 && challenge && !headers.Authorization) {
        const field = (k) => challenge.match(new RegExp(`${k}="([^"]+)"`))?.[1];
        const auth = new URL(field("realm"));
        auth.searchParams.set("service", field("service") ?? host);
        auth.searchParams.set("scope", `repository:${repository}:pull`);
        const body = await (await get(auth.href)).json();
        headers.Authorization = `Bearer ${body.token ?? body.access_token}`;
        res = await get(url, headers);
      } else if (!res.ok) {
        res = await get(url, headers);
      }
      tags.push(...((await res.json()).tags ?? []));
      const next = res.headers.get("link")?.match(/<([^>]+)>;\s*rel="?next/)?.[1];
      url = next ? new URL(next, url).href : null;
    }
    return tags;
  });
}

const parts = (version) => version.split(".").map(Number);
export function compareVersions(a, b) {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) {
    const diff = (x[i] ?? 0) - (y[i] ?? 0);
    if (diff) return diff;
  }
  return 0;
}
const major = (version) => parts(version)[0];

/** `n8n@3.7.6`, `v4.55.1`, `2.4` → the number. */
const versionInTag = (tag) => tag.match(/(?:^|[^\d.])(\d+(?:\.\d+)+|\d+)$/)?.[1] ?? null;

/** endoflife.date cycle a version belongs to. `redis:7` follows the newest 7.x. */
export function matchCycle(cycles, version) {
  const wanted = version.split(".");
  for (let n = wanted.length; n > 0; n -= 1) {
    const hit = cycles.find((c) => String(c.cycle) === wanted.slice(0, n).join("."));
    if (hit) return hit;
  }
  return (
    cycles
      .filter((c) => String(c.cycle).startsWith(`${version}.`))
      .sort((a, b) => compareVersions(String(b.cycle), String(a.cycle)))[0] ?? null
  );
}

const reached = (value, today) => value === true || (Boolean(value) && value <= today);

async function checkRepository(repository) {
  const [info, release] = await Promise.all([
    github(`repos/${repository}`),
    github(`repos/${repository}/releases/latest`),
  ]);
  if (!info) throw new SourceError(`github.com/${repository}: not found`);
  return { archived: info.archived, tag: release?.tag_name ?? null };
}

async function checkAdvisories({ ecosystem, name }, version) {
  // A tag such as `3.11` names no exact version, so no advisory range can be tested against it.
  if (version.split(".").length < 3) return [];
  const query = `ecosystem=${ecosystem}&affects=${encodeURIComponent(`${name}@${version}`)}&per_page=100`;
  return ((await github(`advisories?${query}`)) ?? []).filter((a) => !a.withdrawn_at);
}

const SEVERITIES = ["unknown", "low", "medium", "high", "critical"];

/** Alerts for one distinct pin. Throws SourceError as soon as one source cannot answer. */
async function checkPin(pin, today) {
  const alerts = [];
  const subject = `${pin.type} ${pin.name}`;
  const push = (kind, discriminator, message, extra = {}) =>
    alerts.push({
      key: `${kind}|${subject}|${pin.version}|${discriminator}`,
      kind,
      subject,
      version: pin.version,
      message,
      ...extra,
    });

  let latest = null;
  let supportedLts = false;
  let ended = false;
  let repository = pin.type === "github" ? pin.name : null;
  let advisories = null;
  let url = null;

  if (pin.type === "image") {
    const project = IMAGE_PROJECTS[pin.name];
    repository = project?.github ?? null;
    advisories = project?.advisories ?? null;
    const product = EOL_PRODUCTS[pin.name];
    if (product) {
      const cycles = await eolCycles(product);
      const cycle = matchCycle(cycles, pin.version);
      ended = Boolean(cycle && reached(cycle.eol, today));
      url = `https://endoflife.date/${product}`;
      if (ended) {
        const since = cycle.eol === true ? "" : ` since ${cycle.eol}`;
        push(
          "eol",
          String(cycle.cycle),
          `${cycle.cycle} is no longer supported${since}`,
          {
            url,
          },
        );
      }
      supportedLts = Boolean(cycle && !ended && reached(cycle.lts, today));
      latest = cycles
        .filter(
          (c) => c.releaseDate <= today && NUMERIC.test(String(c.latest ?? c.cycle)),
        )
        .map((c) => String(c.latest ?? c.cycle).match(NUMERIC)[1])
        .sort(compareVersions)
        .at(-1);
    } else if (!repository) {
      const tags = await registryTags(pin);
      url =
        pin.registry === "docker.io"
          ? `https://hub.docker.com/r/${pin.repository}/tags`
          : `https://${pin.name}`;
      latest = tags
        .map((tag) => tag.match(/^v?(\d+(?:\.\d+){0,3})$/)?.[1])
        // `20230811` is a date, not the twenty-millionth major.
        .filter((v) => v && (major(v) < 1000 || major(pin.version) >= 1000))
        .sort(compareVersions)
        .at(-1);
    }
  }

  if (pin.type === "pip") {
    const info = await once(`pypi ${pin.name}`, async () =>
      (await get(`https://pypi.org/pypi/${pin.name}/json`)).json(),
    );
    latest = info.info.version.match(NUMERIC)?.[1] ?? null;
    url = `https://pypi.org/project/${pin.name}/`;
    advisories = { ecosystem: "pip", name: pin.name };
  }

  let releaseTag = null;
  if (repository) {
    const repo = await checkRepository(repository);
    url = `https://github.com/${repository}/releases`;
    if (repo.archived) {
      push("archived", repository, `${repository} is archived on GitHub`, {
        url: `https://github.com/${repository}`,
      });
    }
    releaseTag = repo.tag;
    latest = (repo.tag && versionInTag(repo.tag)) ?? latest;
  }

  if (advisories) {
    const found = await checkAdvisories(advisories, pin.version);
    if (found.length) {
      const worst = found
        .map((a) => a.severity)
        .sort((a, b) => SEVERITIES.indexOf(b) - SEVERITIES.indexOf(a))[0];
      const ids = found.map((a) => a.ghsa_id).sort();
      push(
        "advisory",
        ids.join(","),
        `${ids.length} published ${ids.length > 1 ? "vulnerabilities" : "vulnerability"}, worst: ${worst}`,
        {
          url: `https://github.com/advisories?query=${encodeURIComponent(`affects:${advisories.name}`)}`,
          notes: found
            .map((a) => `${a.severity}: ${a.summary}\n${a.description}`)
            .join("\n\n"),
        },
      );
    }
  }

  // An ended release already has its alert; a second line about the same pin adds nothing.
  if (latest && !supportedLts && !ended && major(latest) > major(pin.version)) {
    push("major", String(major(latest)), `version ${latest} is out`, {
      url,
      release: repository && releaseTag ? { repository, tag: releaseTag, latest } : null,
    });
  }

  return { alerts, latest };
}

async function pool(items, size, worker) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (queue.length) await worker(queue.shift());
    }),
  );
}

/**
 * Pass 1. `failures` lists the pins no source could answer for: they are unknown, and callers
 * must keep whatever they previously knew about them.
 */
export async function checkVersions(root, today) {
  const files = collectFiles(root);
  const pins = new Map();
  const perFile = {};
  const unresolved = [];
  let floating = 0;

  for (const file of files) {
    const scan = scanFile(file);
    floating += scan.floating;
    for (const what of scan.unresolved) unresolved.push({ file: file.path, what });
    if (scan.pins.length) perFile[file.path] = [];
    for (const pin of scan.pins) {
      const id = `${pin.type} ${pin.name}|${pin.version}`;
      if (!pins.has(id)) pins.set(id, { ...pin, files: new Set() });
      pins.get(id).files.add(file.path);
    }
  }

  const alerts = [];
  const failures = [];
  await pool(pins.entries(), 6, async ([id, pin]) => {
    try {
      const result = await checkPin(pin, today);
      for (const alert of result.alerts)
        alerts.push({ ...alert, files: [...pin.files].sort() });
      for (const file of pin.files) {
        perFile[file].push({
          subject: `${pin.type} ${pin.name}`,
          version: pin.version,
          latest: result.latest,
        });
      }
    } catch (err) {
      if (!(err instanceof SourceError)) throw err;
      failures.push({ id, reason: err.message });
    }
  });

  alerts.sort((a, b) => a.key.localeCompare(b.key));
  failures.sort((a, b) => a.id.localeCompare(b.id));
  return {
    alerts,
    failures,
    unresolved,
    floating,
    perFile,
    counts: { files: files.length, pins: pins.size },
  };
}
