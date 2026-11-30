// Shared plumbing for `library` (scripts/library-sort.mjs): where things live, how an image is
// fingerprinted, which files the site uses and must therefore never move, and the index the
// gallery searches.
//
// Two trees, on purpose:
//
//   static/img/library/      what gets PUBLISHED — the sorted images and index.json. Everything
//                            under static/ is copied into the build once per locale, so nothing
//                            transient may live here.
//   .library/                what never ships:
//     inbox/                 drop new images here, then run `library`
//     originals/             the untouched source of every image whose published copy differs
//                            (cut out, resized, converted) — committed, so a bad cutout can be
//                            redone; a moved-in tracked file costs nothing, git stores the blob once
//     duplicates/            images set aside because the library already has them (gitignored)
//     cache/                 analyses and cutouts computed by a dry run, reused by --apply
//     redirects.json         old URL → new URL, the source of the .htaccess block
//
// `static/img/meerkat/` stays what the SITE uses. Only its unreferenced files migrate.

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

export const REPO = path.resolve(
  path.dirname(new URL(import.meta.url).pathname),
  "../..",
);
export const STATIC_IMG = path.join(REPO, "static/img");
export const LIBRARY_DIR = path.join(STATIC_IMG, "library");
export const LIBRARY_URL = "/img/library";
export const INDEX_FILE = path.join(LIBRARY_DIR, "index.json");
export const LEGACY_DIR = path.join(STATIC_IMG, "meerkat");
export const WORK_DIR = path.join(REPO, ".library");
export const INBOX_DIR = path.join(WORK_DIR, "inbox");
export const ORIGINALS_DIR = path.join(WORK_DIR, "originals");
export const DUPLICATES_DIR = path.join(WORK_DIR, "duplicates");
export const CACHE_DIR = path.join(WORK_DIR, "cache");
export const REDIRECTS_FILE = path.join(WORK_DIR, "redirects.json");
export const HTACCESS_FILE = path.join(LEGACY_DIR, ".htaccess");

export const IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif"]);

// The themes the model must choose from. A closed list is the whole point: a local model told
// "pick a folder" invents a new one every third image, and the library ends up as messy as the
// folder it replaced. `other` is the only escape hatch, and seeing it in a dry run is the signal
// that the list needs a new entry — not that the model should improvise one.
export const CATEGORIES = [
  "birthday",
  "celebrations",
  "holidays",
  "sport",
  "work",
  "coding",
  "ai",
  "reactions",
  "movies",
  "people",
  "wallpapers",
  "other",
];

// The *format* of an image, independent of its theme. Only `sticker` gets its background
// removed: on a comic strip, a photo or a scene, the background is the content.
export const KINDS = ["sticker", "scene", "comic", "photo", "wallpaper"];

export const isImage = (file) => IMAGE_EXT.has(path.extname(file).toLowerCase());

export function walk(dir, { skipDot = true } = {}) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDot && entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, { skipDot }));
    else out.push(full);
  }
  return out;
}

export const rel = (abs) => path.relative(REPO, abs).split(path.sep).join("/");

export function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

// dHash: a 64-bit fingerprint of the image's gradients, computed on a 9×8 grayscale thumbnail.
// Unlike sha256 it survives re-encoding, resizing and format changes — the same meerkat saved as
// PNG and as WebP, or a thumbnail next to its full-size page, land within a few bits of each
// other. Transparency is flattened onto white first, so a cutout compares against its original.
export async function dHash(buffer, background = "#ffffff") {
  const pixels = await sharp(buffer)
    .flatten({ background })
    .grayscale()
    .resize(9, 8, { fit: "fill" })
    .raw()
    .toBuffer();
  let hash = 0n;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      hash = (hash << 1n) | (pixels[y * 9 + x] > pixels[y * 9 + x + 1] ? 1n : 0n);
    }
  }
  return hash.toString(16).padStart(16, "0");
}

export function hamming(a, b) {
  let x = BigInt(`0x${a}`) ^ BigInt(`0x${b}`);
  let count = 0;
  while (x) {
    count += Number(x & 1n);
    x >>= 1n;
  }
  return count;
}

// Two images are the same picture when two tests agree.
//
// 1. dHash within DUP_BITS of 64 and the same aspect ratio: a cheap pre-selection. It is too
//    blunt on its own — measured on this library, two DIFFERENT comic pages drawn on one
//    template sit 3-4 bits apart, and a variant (the same match scene with "3-2" instead of
//    "?-?" on the TV) sits at 0.
// 2. The largest local difference between the two pictures, on a lightly blurred 64×64
//    grayscale: a resize or a re-encode stays low everywhere, a changed score, word or face
//    jumps in the cells where it changed. Measured: true duplicates 1, 18 and 37 (a transparent
//    sticker re-saved as JPEG on black and upscaled 268 → 500 px), the score variant 58,
//    different comic pages 134+. 45 sits in the middle of the 37–58 gap.
//
// A variant is NOT a duplicate: it is kept, and gets its own entry in the library.
export const DUP_BITS = 4;
export const DUP_MAX_DIFF = 45;

async function grid(file, background) {
  return sharp(file)
    .flatten({ background })
    .grayscale()
    .resize(64, 64, { fit: "fill" })
    .blur(0.8)
    .raw()
    .toBuffer();
}

// A transparent image is fingerprinted twice, flattened on white and on black: saved as JPEG by
// some tool, a cutout comes back on either (sharp's own default is black), and a copy of a site
// sticker re-dropped that way was measured 44 bits away from its white-flattened original.
const backgrounds = (fp) =>
  fp.dhashDark
    ? [
        ["#ffffff", fp.dhash],
        ["#000000", fp.dhashDark],
      ]
    : [["#ffffff", fp.dhash]];

export async function isSamePicture(a, b) {
  if (a.sha256 === b.sha256) return true;
  const ra = a.width / a.height;
  const rb = b.width / b.height;
  if (Math.abs(ra - rb) / Math.max(ra, rb) >= 0.03) return false;
  for (const [bgA, hashA] of backgrounds(a)) {
    for (const [bgB, hashB] of backgrounds(b)) {
      if (!hashA || !hashB || hamming(hashA, hashB) > DUP_BITS) continue;
      const [ga, gb] = await Promise.all([grid(a.path, bgA), grid(b.path, bgB)]);
      let max = 0;
      for (let i = 0; i < ga.length; i++) max = Math.max(max, Math.abs(ga[i] - gb[i]));
      if (max <= DUP_MAX_DIFF) return true;
    }
  }
  return false;
}

// Is any of the image actually see-through? An alpha CHANNEL proves nothing: question.png and
// every comic sheet are RGBA yet 100 % opaque, and trusting the channel once skipped their
// cutout while the index called them transparent. Counted on a 256 px copy: more than 1 % of
// pixels below alpha 250.
export async function isTransparent(buffer) {
  const alpha = await sharp(buffer)
    .resize(256, 256, { fit: "inside" })
    .ensureAlpha()
    .extractChannel(3)
    .raw()
    .toBuffer();
  let clear = 0;
  for (const value of alpha) if (value < 250) clear++;
  return clear / alpha.length > 0.01;
}

export async function fingerprint(file) {
  const buffer = fs.readFileSync(file);
  const meta = await sharp(buffer).metadata();
  const transparent = Boolean(meta.hasAlpha) && (await isTransparent(buffer));
  return {
    path: file,
    sha256: sha256(buffer),
    dhash: await dHash(buffer),
    dhashDark: transparent ? await dHash(buffer, "#000000") : null,
    width: meta.width,
    height: meta.height,
    hasAlpha: transparent,
  };
}

export function slugify(text) {
  return (
    String(text)
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .split("-")
      .slice(0, 8)
      .join("-") || "image"
  );
}

// Every `img/meerkat/…` and `img/library/…` the repository mentions. A reference without an
// extension is a FOLDER read as a whole (BlogGraph's require.context on meerkat/emojis): every
// image directly inside it is protected, its subfolders are not — require.context is called
// non-recursively there, and emojis/Pages is referenced nowhere.
export function scanReferences() {
  let output = "";
  try {
    output = execFileSync(
      "git",
      [
        "grep",
        "-I",
        "-h",
        "-o",
        "-E",
        "img/(meerkat|library)/[^\"'`)>( ]*",
        "--",
        "blog",
        "i18n",
        "src",
        "plugins",
        "docusaurus.config.js",
        ".unpublished",
      ],
      { cwd: REPO, encoding: "utf-8", maxBuffer: 32 * 1024 * 1024 },
    );
  } catch (err) {
    // git grep exits 1 on "no match" — an empty set, not an error.
    if (err.status !== 1) throw err;
  }
  const files = new Set();
  const dirs = new Set();
  for (const raw of output.split("\n")) {
    const ref = raw
      .trim()
      .replace(/[.,;:]+$/, "")
      .replace(/\/+$/, "");
    if (!ref) continue;
    const abs = path.join(STATIC_IMG, ref.replace(/^img\//, ""));
    if (path.extname(ref)) files.add(abs);
    else dirs.add(abs);
  }
  return {
    // The images directly in meerkat/ stay put by decision (2026-11-30), referenced or not: that
    // folder is "what the site uses", and only its subfolders were the dumping ground.
    isProtected(abs) {
      return (
        files.has(abs) || dirs.has(path.dirname(abs)) || path.dirname(abs) === LEGACY_DIR
      );
    },
    files,
    dirs,
  };
}

export function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf-8"));
  } catch {
    return fallback;
  }
}

export function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

export function loadIndex() {
  return readJson(INDEX_FILE, { version: 1, items: [] });
}

export function saveIndex(index) {
  index.items.sort((a, b) => a.file.localeCompare(b.file));
  writeJson(INDEX_FILE, index);
}

// Is this path under git's control? Decides between `git mv` (history kept) and a plain rename
// (a file just dropped in the inbox was never committed).
export function isTracked(abs) {
  try {
    execFileSync("git", ["ls-files", "--error-unmatch", abs], {
      cwd: REPO,
      stdio: "ignore",
    });
    return true;
  } catch {
    return false;
  }
}

// `keepInGit: false` is for a destination git must not follow (.library/duplicates/ is
// gitignored): a tracked source is then recorded as DELETED rather than renamed, so the commit
// does not smuggle the duplicate into the repository through `git mv`, which ignores .gitignore.
export function moveFile(from, to, { keepInGit = true } = {}) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const tracked = isTracked(from);
  if (tracked && keepInGit) {
    execFileSync("git", ["mv", "-k", from, to], { cwd: REPO });
    if (fs.existsSync(from)) fs.renameSync(from, to);
    return;
  }
  fs.renameSync(from, to);
  if (tracked) execFileSync("git", ["rm", "--cached", "--quiet", from], { cwd: REPO });
}

// Delete a source whose bytes now live elsewhere, through git when git tracks it — a plain
// unlink leaves an unstaged deletion that the next commit silently misses.
export function removeFile(file) {
  if (isTracked(file)) execFileSync("git", ["rm", "-f", "--quiet", file], { cwd: REPO });
  else fs.rmSync(file);
}

// Never overwrite: `name.ext`, then `name-2.ext`, `name-3.ext`…
export function freePath(dir, base, ext, taken) {
  for (let n = 1; ; n++) {
    const candidate = path.join(dir, `${base}${n === 1 ? "" : `-${n}`}${ext}`);
    if (!taken.has(candidate) && !fs.existsSync(candidate)) {
      taken.add(candidate);
      return candidate;
    }
  }
}

export function removeEmptyDirs(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) removeEmptyDirs(path.join(dir, entry.name));
  }
  if (dir !== LEGACY_DIR && fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
}

const BEGIN = "# BEGIN library redirects — generated by `library`, do not edit by hand";
const END = "# END library redirects";

// The URLs of moved images may already sit in a Facebook post or a mail. mod_alias answers them
// with a 301 to the new home. The block is regenerated whole from redirects.json each time, so
// hand edits outside the markers survive and edits inside never drift from the source.
export function writeRedirects(redirects) {
  const lines = Object.entries(redirects)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([from, to]) => `Redirect 301 "${from}" "${to}"`);
  const block = [
    BEGIN,
    "<IfModule mod_alias.c>",
    ...lines.map((l) => `  ${l}`),
    "</IfModule>",
    END,
  ].join("\n");
  let current = fs.existsSync(HTACCESS_FILE)
    ? fs.readFileSync(HTACCESS_FILE, "utf-8")
    : "";
  const re = new RegExp(
    `${BEGIN.replace(/[.*+?^${}()|[\]\\`]/g, "\\$&")}[\\s\\S]*?${END}`,
  );
  current = re.test(current)
    ? current.replace(re, block)
    : `${current.trimEnd()}${current ? "\n\n" : ""}${block}`;
  fs.writeFileSync(HTACCESS_FILE, `${current.trimEnd()}\n`);
}
