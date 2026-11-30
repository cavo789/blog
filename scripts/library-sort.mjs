#!/usr/bin/env node
// `library` — sort, name, cut out and index the image library with local AI only.
//
//   node scripts/library-sort.mjs              dry run: analyse, show the plan, write a preview
//   node scripts/library-sort.mjs --apply      do it
//   node scripts/library-sort.mjs --limit 5    only the first 5 candidates (trial run)
//   node scripts/library-sort.mjs --retag <published file>   re-describe one library image
//   node scripts/library-sort.mjs --rerender [--apply]       redo every sticker from its original
//
// Candidates are: everything in .library/inbox/, every image of static/img/library/ that the
// index does not know yet, and every image of static/img/meerkat/ that the site does NOT use.
// See scripts/lib/library-index.mjs for the layout and the reasons behind it.
//
// The dry run is not a simulation: it runs the models and caches their answers by content hash
// (.library/cache/), so --apply right after it costs no inference at all, and an interrupted run
// resumes where it stopped.

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import {
  CACHE_DIR,
  DUPLICATES_DIR,
  INBOX_DIR,
  LEGACY_DIR,
  LIBRARY_DIR,
  LIBRARY_URL,
  ORIGINALS_DIR,
  REDIRECTS_FILE,
  REPO,
  STATIC_IMG,
  fingerprint,
  freePath,
  isImage,
  isSamePicture,
  loadIndex,
  moveFile,
  removeFile,
  readJson,
  rel,
  removeEmptyDirs,
  saveIndex,
  scanReferences,
  slugify,
  walk,
  writeJson,
  writeRedirects,
} from "./lib/library-index.mjs";
import { describe, ollamaReady, removeBackground } from "./lib/library-vision.mjs";

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const limitAt = args.indexOf("--limit");
const LIMIT = limitAt >= 0 ? Number(args[limitAt + 1]) : Infinity;
const retagAt = args.indexOf("--retag");
const RETAG = retagAt >= 0 ? args[retagAt + 1] : null;
const RERENDER = args.includes("--rerender");

const STICKER_MAX = 1024; // what a chat client displays anyway
const PICTURE_MAX = 1600;
const ANALYSIS_FILE = path.join(CACHE_DIR, "analysis.json");
const CUTOUT_DIR = path.join(CACHE_DIR, "cutouts");
const PREVIEW_FILE = path.join(CACHE_DIR, "preview.html");

const analysisCache = readJson(ANALYSIS_FILE, {});
const index = loadIndex();
const redirects = readJson(REDIRECTS_FILE, {});
const urlOf = (abs) =>
  `/${path.relative(path.join(REPO, "static"), abs).split(path.sep).join("/")}`;

async function analyse(file, fp, { force = false } = {}) {
  if (!force && analysisCache[fp.sha256]) return analysisCache[fp.sha256];
  const started = Date.now();
  const result = await describe(fs.readFileSync(file));
  analysisCache[fp.sha256] = result;
  writeJson(ANALYSIS_FILE, analysisCache); // after each image: an interrupted run loses nothing
  process.stdout.write(
    `   🔎 ${rel(file)} → ${result.category}/${result.kind} (${((Date.now() - started) / 1000).toFixed(1)} s)\n`,
  );
  return result;
}

// How much of the DRAWING a cutout erased. "Content" = the original's pixels that clearly differ
// from its border colour (the background a sticker sits on); "erased" = those that came out
// transparent. A sticker on a plain background scores ~0. A badge whose coloured disc and
// lettering are the content — the case that motivated this check: the model called it a
// sticker, and rembg kept the meerkat and threw the badge away — scores far higher.
// Calibrated by eye on this library: good cutouts erased 12-15 % (only the ground shadow went),
// the first bad one 27 % (the "YES! WE DID IT!" speech bubble), badges and wallpapers 66-100 %.
const MAX_ERASED = 0.2;
async function erasedRatio(original, cutout) {
  const size = 128;
  const rgb = await sharp(original)
    .flatten({ background: "#ffffff" })
    .resize(size, size, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer();
  const alpha = await sharp(cutout)
    .resize(size, size, { fit: "fill" })
    .ensureAlpha()
    .extractChannel(3)
    .raw()
    .toBuffer();
  const border = [];
  for (let i = 0; i < size; i++)
    border.push(i, (size - 1) * size + i, i * size, i * size + size - 1);
  const median = (c) =>
    border.map((p) => rgb[p * 3 + c]).sort((a, b) => a - b)[border.length >> 1];
  const bg = [median(0), median(1), median(2)];
  let content = 0;
  let erased = 0;
  for (let p = 0; p < size * size; p++) {
    const d =
      Math.abs(rgb[p * 3] - bg[0]) +
      Math.abs(rgb[p * 3 + 1] - bg[1]) +
      Math.abs(rgb[p * 3 + 2] - bg[2]);
    if (d < 60) continue;
    content++;
    if (alpha[p] < 128) erased++;
  }
  return content ? erased / content : 0;
}

// The published bytes: a transparent PNG for a sticker, a WebP no wider than PICTURE_MAX for the
// rest — or the original untouched when it is already a reasonable WebP.
async function render(file, fp, analysis) {
  const source = fs.readFileSync(file);
  if (analysis.kind === "sticker") {
    let cut;
    if (fp.hasAlpha) {
      cut = source; // already transparent: a second pass would only nibble at the edges
    } else {
      const cached = path.join(CUTOUT_DIR, `${fp.sha256}.png`);
      if (!fs.existsSync(cached)) {
        fs.mkdirSync(CUTOUT_DIR, { recursive: true });
        fs.writeFileSync(cached, removeBackground(source));
      }
      cut = fs.readFileSync(cached);
      const ratio = await erasedRatio(source, cut);
      if (ratio > MAX_ERASED) {
        analysis.cutoutRejected = Number(ratio.toFixed(2));
        return renderPicture(file, fp, source);
      }
    }
    const buffer = await sharp(cut)
      .trim({ threshold: 0 })
      .resize(STICKER_MAX, STICKER_MAX, { fit: "inside", withoutEnlargement: true })
      // Palette PNG (libimagequant), alpha kept: measured 1955 → 635 KB on the heaviest sticker
      // with no visible difference — flat cartoon colours are exactly what a palette is for.
      .png({ palette: true, quality: 90, effort: 10, compressionLevel: 9 })
      .toBuffer();
    return { buffer, ext: ".png", changed: true };
  }
  return renderPicture(file, fp, source);
}

async function renderPicture(file, fp, source) {
  const ext = path.extname(file).toLowerCase();
  if (ext === ".webp" && Math.max(fp.width, fp.height) <= PICTURE_MAX) {
    return { buffer: source, ext, changed: false };
  }
  const buffer = await sharp(source)
    .resize(PICTURE_MAX, PICTURE_MAX, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer();
  return { buffer, ext: ".webp", changed: true };
}

async function retag(target) {
  const abs = path.resolve(target);
  const entry = index.items.find((item) => path.join(LIBRARY_DIR, item.file) === abs);
  if (!entry)
    throw new Error(`${target} is not in ${rel(path.join(LIBRARY_DIR, "index.json"))}`);
  const fp = await fingerprint(abs);
  const analysis = await describe(fs.readFileSync(abs));
  Object.assign(entry, pick(analysis), { kind: entry.kind }); // the file stays where it is
  if (APPLY) saveIndex(index);
  console.log(JSON.stringify({ ...entry, dhash: fp.dhash }, null, 2));
  console.log(APPLY ? "✅ index updated" : "ℹ️  dry run — add --apply to save");
}

const pick = (a) => ({
  category: a.category,
  title_en: a.title_en,
  title_fr: a.title_fr,
  description_en: a.description_en,
  description_fr: a.description_fr,
  keywords_en: a.keywords_en,
  keywords_fr: a.keywords_fr,
  model: a.model,
});

function collectCandidates(refs) {
  const known = new Set(index.items.map((item) => path.join(LIBRARY_DIR, item.file)));
  const inbox = walk(INBOX_DIR).filter(isImage);
  const orphans = walk(LIBRARY_DIR).filter((f) => isImage(f) && !known.has(f));
  const legacy = walk(LEGACY_DIR).filter((f) => isImage(f) && !refs.isProtected(f));
  return {
    inbox,
    orphans,
    legacy,
    protectedFiles: walk(LEGACY_DIR).filter((f) => isImage(f) && refs.isProtected(f)),
  };
}

function previewHtml(rows) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const src = (abs) => esc(path.relative(CACHE_DIR, abs));
  const cards = rows
    .map(
      (r) => `
<figure class="${r.status}">
  <div class="pair"><img src="${src(r.source)}">${r.cutout ? `<img class="cut" src="${src(r.cutout)}">` : ""}</div>
  <figcaption><b>${esc(r.status)}</b> ${esc(r.target)}<br><small>${esc(rel(r.source))}</small><br>${esc(r.keywords)}</figcaption>
</figure>`,
    )
    .join("");
  return `<!doctype html><meta charset="utf-8"><title>library — dry run</title>
<style>body{font:14px system-ui;margin:1rem;background:#eee}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:1rem}
figure{margin:0;background:#fff;padding:.5rem;border-radius:8px}.duplicate{opacity:.55;outline:2px dashed #c00}
.pair{display:flex;gap:4px}.pair img{width:50%;height:160px;object-fit:contain;background:#fff}
.cut{background:repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/16px 16px!important}small{color:#666}</style>
<h1>library — dry run (${rows.length} images)</h1><p>Right-hand image = the cutout as it will be published, on a checkerboard.</p><main>${cards}</main>`;
}

// Redo every sticker's published file from its kept original — after a change to the cutout
// guard or to the encoding. The analysis is reused (no Ollama call); only rembg may run, and its
// cutouts are cached. A file whose extension changes (cutout now accepted or now rejected) is
// renamed, and every redirect that pointed at it follows.
async function rerender() {
  let changed = 0;
  for (const item of index.items) {
    if (item.kind !== "sticker" || !item.original) continue;
    const source = path.join(REPO, item.original);
    const fp = await fingerprint(source);
    const analysis = { kind: item.kind };
    const out = await render(source, fp, analysis);
    const current = path.join(LIBRARY_DIR, item.file);
    const target = current.replace(/\.[^.]+$/, out.ext);
    const transparent = out.ext === ".png" && !analysis.cutoutRejected;
    const before = fs.existsSync(current) ? fs.statSync(current).size : 0;
    console.log(
      `   ${transparent ? "✂️ " : "📄"} ${item.file}  ${before >> 10} → ${out.buffer.length >> 10} KB${target !== current ? `  (→ ${path.basename(target)})` : ""}${analysis.cutoutRejected ? `  (cutout rejected: ${Math.round(analysis.cutoutRejected * 100)} %)` : ""}`,
    );
    if (!APPLY) continue;
    if (target !== current && fs.existsSync(current)) removeFile(current);
    fs.writeFileSync(target, out.buffer);
    const oldUrl = `${LIBRARY_URL}/${item.file}`;
    item.file = path.relative(LIBRARY_DIR, target).split(path.sep).join("/");
    for (const [from, to] of Object.entries(redirects)) {
      if (to === oldUrl) redirects[from] = `${LIBRARY_URL}/${item.file}`;
    }
    if (target !== current) redirects[oldUrl] = `${LIBRARY_URL}/${item.file}`;
    item.transparent = transparent;
    item.dhashDark = fp.dhashDark;
    changed++;
  }
  if (!APPLY) {
    console.log("ℹ️  Dry run — add --apply to rewrite the files.");
    return;
  }
  saveIndex(index);
  writeJson(REDIRECTS_FILE, redirects);
  writeRedirects(redirects);
  console.log(`✅ ${changed} sticker(s) re-rendered.`);
}

async function main() {
  if (RETAG) return retag(RETAG);
  if (RERENDER) return rerender();

  const refs = scanReferences();
  const { inbox, orphans, legacy, protectedFiles } = collectCandidates(refs);
  const sources = [...inbox, ...orphans, ...legacy];
  console.log(`📚 library — ${APPLY ? "APPLY" : "dry run"}`);
  console.log(
    `   inbox: ${inbox.length} · unindexed in library/: ${orphans.length} · unused in meerkat/: ${legacy.length} · used by the site (untouched): ${protectedFiles.length}`,
  );

  const junk = walk(STATIC_IMG.replace(/img$/, "img/meerkat"), { skipDot: false })
    .concat(walk(INBOX_DIR, { skipDot: false }))
    .filter((f) => f.endsWith(":Zone.Identifier"));

  if (sources.length === 0) {
    console.log("✅ Nothing to do — the inbox is empty and every image is indexed.");
    if (APPLY) junk.forEach((f) => fs.rmSync(f));
    return;
  }

  // Fingerprint everything first: duplicates are decided before any model runs, so a duplicate
  // never costs an inference. Bigger first — of two copies of a picture, the larger one is kept.
  // What the library or the site already has. Index entries carry the fingerprint of their
  // ORIGINAL (recorded at sort time), so a cut-out sticker still matches a re-dropped original.
  // The pixel test compares against the ORIGINAL when one was kept: a cutout's white
  // background would otherwise read as a difference everywhere.
  const known = index.items.map((item) => ({
    ...item,
    path: item.original
      ? path.join(REPO, item.original)
      : path.join(LIBRARY_DIR, item.file),
    url: `${LIBRARY_URL}/${item.file}`,
  }));
  for (const f of protectedFiles)
    known.push({ ...(await fingerprint(f)), url: urlOf(f) });
  const items = [];
  for (const source of sources) items.push({ source, fp: await fingerprint(source) });
  items.sort((a, b) => b.fp.width * b.fp.height - a.fp.width * a.fp.height);

  const keep = [];
  const dups = [];
  for (const item of items) {
    let twin = null;
    for (const k of known)
      if (await isSamePicture(item.fp, k)) {
        twin = k;
        break;
      }
    if (!twin)
      for (const k of keep)
        if (await isSamePicture(item.fp, k.fp)) {
          twin = k;
          break;
        }
    if (twin) dups.push({ ...item, twin });
    else keep.push(item);
  }
  const todo = keep.slice(0, LIMIT);
  console.log(
    `   duplicates set aside: ${dups.length} · to sort: ${todo.length}${todo.length < keep.length ? ` (of ${keep.length}, --limit)` : ""}`,
  );

  if (todo.some((item) => !analysisCache[item.fp.sha256])) {
    const problem = await ollamaReady();
    if (problem) {
      console.error(`❌ ${problem}`);
      process.exit(1);
    }
  }

  const taken = new Set();
  const plan = [];
  for (const item of todo) {
    const analysis = await analyse(item.source, item.fp);
    const out = await render(item.source, item.fp, analysis);
    const dir = path.join(LIBRARY_DIR, analysis.category);
    const target = freePath(
      dir,
      slugify(analysis.slug || analysis.title_en),
      out.ext,
      taken,
    );
    plan.push({ ...item, analysis, out, target });
  }

  const isCut = (p) =>
    p.analysis.kind === "sticker" && p.out.ext === ".png" && !p.analysis.cutoutRejected;
  for (const p of plan) {
    const note = p.analysis.cutoutRejected
      ? `  (cutout rejected: ${Math.round(p.analysis.cutoutRejected * 100)} % of the drawing erased)`
      : "";
    console.log(
      `   ${isCut(p) ? "✂️ " : "📄"} ${rel(p.source)}  →  ${rel(p.target)}${note}`,
    );
  }
  for (const d of dups)
    console.log(`   ♊ ${rel(d.source)}  =  ${d.twin.url ?? rel(d.twin.source)}`);

  const others = new Set(Object.values(analysisCache).map((a) => a.category));
  if (others.has("other"))
    console.log(
      "   ⚠️  some images landed in `other`: the category list may need a new entry (scripts/lib/library-index.mjs)",
    );

  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.writeFileSync(
    PREVIEW_FILE,
    previewHtml([
      ...plan.map((p) => ({
        status: p.analysis.cutoutRejected ? "sticker, cutout rejected" : p.analysis.kind,
        source: p.source,
        target: rel(p.target),
        cutout:
          isCut(p) && !p.fp.hasAlpha ? path.join(CUTOUT_DIR, `${p.fp.sha256}.png`) : null,
        keywords: [...p.analysis.keywords_en, ...p.analysis.keywords_fr].join(", "),
      })),
      ...dups.map((d) => ({
        status: "duplicate",
        source: d.source,
        target: `same as ${d.twin.url ?? rel(d.twin.source)}`,
        keywords: "",
      })),
    ]),
  );
  console.log(`   👀 preview: ${rel(PREVIEW_FILE)}`);

  if (!APPLY) {
    console.log("ℹ️  Dry run — nothing moved. Run `library --apply` to do it.");
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  for (const p of plan) {
    fs.mkdirSync(path.dirname(p.target), { recursive: true });
    fs.writeFileSync(p.target, p.out.buffer);
    const relTarget = path.relative(LIBRARY_DIR, p.target).split(path.sep).join("/");
    let original = null;
    if (p.out.changed) {
      const keepAt = path.join(
        ORIGINALS_DIR,
        path.relative(LIBRARY_DIR, p.target).replace(/\.[^.]+$/, "") +
          path.extname(p.source).toLowerCase(),
      );
      moveFile(p.source, keepAt);
      original = rel(keepAt);
    } else if (p.source !== p.target) {
      removeFile(p.source); // the published file IS the original, byte for byte
    }
    if (p.source.startsWith(LEGACY_DIR))
      redirects[urlOf(p.source)] = `${LIBRARY_URL}/${relTarget}`;
    index.items.push({
      file: relTarget,
      kind: p.analysis.kind,
      transparent: isCut(p) || (p.analysis.kind === "sticker" && p.fp.hasAlpha),
      ...pick(p.analysis),
      sha256: p.fp.sha256,
      dhash: p.fp.dhash,
      dhashDark: p.fp.dhashDark,
      width: p.fp.width,
      height: p.fp.height,
      source: path.basename(p.source),
      original,
      added: today,
    });
  }
  for (const d of dups) {
    if (d.source.startsWith(LEGACY_DIR))
      redirects[urlOf(d.source)] =
        d.twin.url ??
        `${LIBRARY_URL}/${path.relative(LIBRARY_DIR, plan.find((p) => p.source === d.twin.source)?.target ?? d.twin.source)}`;
    moveFile(
      d.source,
      freePath(
        DUPLICATES_DIR,
        path.basename(d.source, path.extname(d.source)),
        path.extname(d.source),
        taken,
      ),
      { keepInGit: false },
    );
  }
  junk.forEach((f) => fs.rmSync(f));
  saveIndex(index);
  writeJson(REDIRECTS_FILE, redirects);
  writeRedirects(redirects);
  removeEmptyDirs(LEGACY_DIR);
  removeEmptyDirs(INBOX_DIR);
  fs.mkdirSync(INBOX_DIR, { recursive: true });
  console.log(
    `✅ ${plan.length} image(s) sorted, ${dups.length} duplicate(s) in ${rel(DUPLICATES_DIR)}, index: ${index.items.length} image(s).`,
  );
}

main().catch((err) => {
  console.error(`❌ ${err.message}`);
  process.exit(1);
});
