#!/usr/bin/env node
/**
 * Lists the articles of the blog straight from their front matter, one per line:
 *   date <TAB> slug <TAB> mainTag <TAB> tags <TAB> series <TAB> title
 *
 * Replaces a hand-maintained catalog that went stale between two refreshes.
 *
 * Usage: yarn --silent posts [filters]
 *   --tag <slug>      mainTag or tags contain this tag
 *   --series <text>   series name contains this text (case-insensitive)
 *   --search <text>   title, slug or description contains this text (case-insensitive)
 *   --since <date>    published on or after YYYY-MM-DD
 *   --drafts          list the drafts (.unpublished/ and `draft: true` in blog/) instead
 *   --stats           print counts per mainTag and per series instead of the list
 */

import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { findPosts, readPost } from "./lib/blog-corpus.mjs";

process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));

const { values: options } = parseArgs({
  options: {
    tag: { type: "string" },
    series: { type: "string" },
    search: { type: "string" },
    since: { type: "string" },
    drafts: { type: "boolean", default: false },
    stats: { type: "boolean", default: false },
  },
});

const contains = (text, needle) =>
  (text ?? "").toLowerCase().includes(needle.toLowerCase());
const isDraft = (post) => post.draft || post.file.startsWith(".unpublished");

const posts = ["blog", ".unpublished"]
  .filter((directory) => existsSync(directory))
  .flatMap(findPosts)
  .map((file) => readPost(file, { skipDrafts: false }))
  .filter(Boolean)
  .filter((post) => isDraft(post) === options.drafts)
  .filter((post) => !options.tag || [post.mainTag, ...post.tags].includes(options.tag))
  .filter((post) => !options.series || contains(post.series, options.series))
  .filter((post) => !options.since || post.date >= options.since)
  .filter(
    (post) =>
      !options.search ||
      [post.title, post.slug, post.description].some((text) =>
        contains(text, options.search),
      ),
  )
  .sort((a, b) => b.date.localeCompare(a.date));

/** Prints one `count <TAB> name` line per distinct value, most frequent first. */
function printCounts(label, names) {
  const counts = new Map();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  console.log(`\n${label}`);
  for (const [name, count] of [...counts].sort((a, b) => b[1] - a[1])) {
    console.log(`${count}\t${name}`);
  }
}

if (options.stats) {
  console.log(`${posts.length} ${options.drafts ? "drafts" : "published articles"}`);
  printCounts(
    "mainTag",
    posts.map((post) => post.mainTag ?? "(none)"),
  );
  printCounts("series", posts.map((post) => post.series).filter(Boolean));
} else {
  for (const post of posts) {
    console.log(
      [
        post.date.slice(0, 10) || "-",
        post.slug,
        post.mainTag ?? "-",
        post.tags.join(","),
        post.series ?? "-",
        post.title,
      ].join("\t"),
    );
  }
}
