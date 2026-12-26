/**
 * Copies onto a translation every front matter field the translator may not touch.
 *
 * Only `title`, `description` and `language` belong to the translation; `updates`, `tags`, `date`
 * and the rest must match the English source byte for byte. Asking the model to copy them was
 * the weak spot: an article that had just gained an `updates:` entry got its cheap patch rejected
 * by the validator, then a full retranslation. Copying is a job for code, not for a prompt.
 */

const FRONT_MATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---(?=\r?\n|$)/;
const TRANSLATION_KEYS = new Set(["title", "description", "language"]);

/** Splits a front matter into `key -> its raw lines`, continuation lines included. */
function keyBlocks(frontMatter) {
  const blocks = new Map();
  let key = null;
  for (const line of frontMatter.split(/\r?\n/)) {
    const pair = line.match(/^([A-Za-z_][\w-]*):/);
    if (pair) {
      key = pair[1];
      blocks.set(key, [line]);
    } else if (key) {
      blocks.get(key).push(line);
    }
  }
  return blocks;
}

/**
 * Returns `document` with the source's front matter, except for the fields it translates.
 *
 * A document without front matter is returned untouched: the validator reports it, and inventing
 * one here would hide a broken reply.
 */
export function syncFrontMatter(source, document) {
  const sourceMatch = source.match(FRONT_MATTER_RE);
  const documentMatch = document.match(FRONT_MATTER_RE);
  if (!sourceMatch || !documentMatch) return document;

  const own = keyBlocks(documentMatch[1]);
  const merged = keyBlocks(sourceMatch[1]);
  for (const key of TRANSLATION_KEYS) {
    if (own.has(key)) merged.set(key, own.get(key));
  }

  const frontMatter = [...merged.values()].flat().join("\n");
  return `---\n${frontMatter}\n---${document.slice(documentMatch[0].length)}`;
}
