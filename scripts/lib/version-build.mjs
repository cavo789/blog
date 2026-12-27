/**
 * Pass 2 of the version watch (TODO 0147): does each published Dockerfile still build?
 *
 * The only pass that catches a pinned tool broken by an unpinned dependency, as happened with
 * docling and rapidocr: nothing the article pins had moved.
 *
 * The Dockerfile goes in through stdin, never a bind mount: from the devcontainer, `docker` talks
 * to the host's daemon, which cannot see this filesystem's paths.
 *
 * Builds run in a throwaway buildx builder and export nothing. No image reaches the author's
 * image list, and removing the builder removes its whole cache, so cleaning up cannot touch
 * anything this script did not create.
 */

import { spawn } from "node:child_process";
import { statfsSync } from "node:fs";
import { argDefaults, baseImages } from "./version-scan.mjs";

const MIN_FREE_GB = 40;
const TIMEOUT_MS = 20 * 60 * 1000;
const LOG_TAIL = 12000;

/** Provided by BuildKit without a default in the file. */
const PREDEFINED_ARG =
  /^(TARGET|BUILD)(PLATFORM|OS|ARCH|VARIANT)$|^(HTTP|HTTPS|FTP|NO|ALL)_PROXY$/i;

/** Why a Dockerfile cannot be built on its own, or null. Not an error: it needs its project. */
export function notBuildable(file) {
  if (/\.part\d+$/i.test(file.path)) return "extract (.partN)";
  const text = file.text.replace(/^[ \t]*#.*$/gm, "").replace(/\\\r?\n/g, " ");
  if (!/^[ \t]*FROM\s/im.test(text)) return "no FROM";
  for (const m of text.matchAll(/^[ \t]*(COPY|ADD)[ \t]+(.*)$/gim)) {
    const [, instruction, rest] = m;
    if (/--from=/.test(rest) || /<<-?["']?\w/.test(rest)) continue;
    const sources = rest.replace(/--\S+/g, "").trim().split(/\s+/).slice(0, -1);
    if (
      instruction.toUpperCase() === "ADD" &&
      sources.every((s) => /^(https?|git):/.test(s))
    ) {
      continue;
    }
    return `${instruction.toUpperCase()} needs the project's files`;
  }
  if (/--mount=type=bind(?![^\s]*from=)/.test(text))
    return "bind mount of the project's files";
  for (const [name, value] of argDefaults(text)) {
    if (value === null && !PREDEFINED_ARG.test(name)) return `ARG ${name} has no default`;
  }
  const local = baseImages(text).find((i) => i.includes("$"));
  return local ? `base image ${local} is not resolved` : null;
}

function run(args, { input, timeoutMs } = {}) {
  return new Promise((resolve) => {
    const child = spawn("docker", args, { stdio: ["pipe", "pipe", "pipe"] });
    let log = "";
    const keep = (chunk) => {
      log = (log + chunk).slice(-LOG_TAIL);
    };
    child.stdout.on("data", keep);
    child.stderr.on("data", keep);
    let timedOut = false;
    const timer =
      timeoutMs &&
      setTimeout(() => {
        timedOut = true;
        child.kill("SIGTERM");
      }, timeoutMs);
    const finish = (code) => {
      clearTimeout(timer);
      resolve({ code, log, timedOut });
    };
    child.on("error", (err) => {
      log += err.message;
      finish(127);
    });
    child.on("close", finish);
    // A build that dies early closes its stdin; the exit code already tells the story.
    child.stdin.on("error", () => {});
    child.stdin.end(input ?? "");
  });
}

/**
 * Base image the reader builds in an earlier step (`FROM blog-docusaurus:latest`). Only a bare
 * name qualifies: a missing `owner/name` was published once, and its removal is a real failure.
 */
function ownBaseImage(log) {
  const m = log.match(
    /docker\.io\/library\/([\w.-]+):[\w.-]+: (?:failed to resolve|pull access)/,
  );
  return m && /repository does not exist|insufficient_scope|not found/.test(log)
    ? m[1]
    : null;
}

async function buildOne(builder, text) {
  const args = ["buildx", "build", "--builder", builder, "--no-cache"];
  args.push("--progress=plain", "--output=type=cacheonly", "-");
  let result;
  // A first failure is replayed once, to rule out a network hiccup.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    result = await run(args, { input: text, timeoutMs: TIMEOUT_MS });
    if (result.code === 0) return { status: "ok" };
    if (result.timedOut) return { status: "timeout" };
    const own = ownBaseImage(result.log);
    if (own)
      return { status: "not-buildable", reason: `base image ${own} is built locally` };
  }
  return { status: "failed", log: result.log };
}

/**
 * Builds every file, two at a time, calling `onResult(file, result)` as each one ends so that an
 * interrupted run keeps what it learned.
 */
export async function buildAll(files, onResult) {
  if (!files.length) return;
  // The container's own filesystem lives on the same disk as Docker's data.
  const disk = statfsSync("/");
  const freeGb = (disk.bavail * disk.bsize) / 1e9;
  if (freeGb < MIN_FREE_GB) {
    throw new Error(`only ${freeGb.toFixed(0)} GB free, ${MIN_FREE_GB} GB needed`);
  }

  const builder = `version-watch-${process.pid}`;
  const cleanup = () => run(["buildx", "rm", "--force", builder]);
  const interrupted = () => cleanup().then(() => process.exit(130));
  process.once("SIGINT", interrupted);
  process.once("SIGTERM", interrupted);
  try {
    const created = await run([
      "buildx",
      "create",
      "--name",
      builder,
      "--driver",
      "docker-container",
      "--bootstrap",
    ]);
    if (created.code !== 0)
      throw new Error(`cannot create the builder: ${created.log.trim()}`);
    const queue = [...files];
    const worker = async () => {
      while (queue.length) {
        const file = queue.shift();
        await onResult(file, await buildOne(builder, file.text));
      }
    };
    await Promise.all([worker(), worker()]);
  } finally {
    await cleanup();
    process.off("SIGINT", interrupted);
    process.off("SIGTERM", interrupted);
  }
}
