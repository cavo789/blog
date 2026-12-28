// Handlebars helpers available to every ConfigGenerator template. Kept out of index.tsx because
// plugins/markdown-export-plugin/degrade.cjs renders the same templates in Node, where a .tsx
// file cannot be loaded: one copy, so the page and its Markdown mirror cannot disagree.

/**
 * @param {{ registerHelper: (name: string, fn: (...args: any[]) => unknown) => void }} handlebars
 * @returns {void}
 */
export function registerHelpers(handlebars) {
  handlebars.registerHelper("lower", (str) =>
    typeof str === "string" ? str.toLowerCase() : "",
  );

  // globLookup value list patternKey valueKey fallback
  // Scans `list` for the first entry whose `patternKey` field (a glob: * = any chars, ? = one
  // char) matches `value`. Returns that entry's `valueKey` field, or `fallback` if none matches.
  handlebars.registerHelper(
    "globLookup",
    (value, list, patternKey, valueKey, fallback) => {
      const fb = typeof fallback === "string" ? fallback : "";
      if (typeof value !== "string" || !Array.isArray(list)) return fb;
      const pk = typeof patternKey === "string" ? patternKey : "pattern";
      const vk = typeof valueKey === "string" ? valueKey : "value";
      for (const entry of list) {
        if (typeof entry !== "object" || entry === null) continue;
        const pattern = entry[pk];
        if (!pattern) continue;
        const re = new RegExp(
          "^" +
            pattern
              .replace(/[.+^${}()|[\]\\]/g, "\\$&")
              .replace(/\*/g, ".*")
              .replace(/\?/g, ".") +
            "$",
          "i",
        );
        if (re.test(value)) return entry[vk] ?? fb;
      }
      return fb;
    },
  );
}
