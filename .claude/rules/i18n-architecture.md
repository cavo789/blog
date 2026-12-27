---
paths:
  - "i18n/**"
  - "plugins/**"
  - "src/theme/**"
  - "src/components/Blog/**"
  - "docusaurus.config.js"
  - "static/.htaccess"
---

# Internationalization — how it is wired

What to do and not do when editing a path: `i18n-locale-safety.md`. This is the map.

```text
i18n/fr/
  code.json                              # 194 UI strings, extracted by `yarn write-translations`
  docusaurus-theme-classic/              # footer.json + navbar.json — these OVERRIDE the config
  docusaurus-plugin-content-blog/        # mirrors blog/ — the translated articles
    YYYY/MM/DD/<slug>/index.md
    YYYY/MM/DD/<slug>/index.md.translation.json   # source hash + the English text at that time
  docusaurus-plugin-content-pages/       # mirrors src/pages/
```

The six pieces that carry it, and the invariant each protects:

- **`plugins/translations-manifest-plugin/`** — the single source of truth for "is this article
  translated?". Docusaurus's i18n **falls back to the English source** when a translation is
  missing, so a `/fr/` route existing proves nothing. Never infer the answer another way.
- **`plugins/i18n-seo-guard/`** — `noindex` + `canonical` + `data-pagefind-ignore` on untranslated
  `/fr/` pages, and strips the `hreflang=fr` alternate from their English counterparts. Without it
  the locale publishes 256 English pages under French URLs.
- **`plugins/remark-i18n-assets/`** — **must stay first** in `beforeDefaultRemarkPlugins`, for both
  `blog` and `pages`. `files/` and `images/` (84 MB) are never duplicated under `i18n/`.
- **`src/components/Blog/utils/translations.ts`** — `isTranslated()` ("readable here", always true
  on `en`) and `hasTranslationIn()` ("a translation exists") are **different questions**.
  Conflating them put a French flag on all 257 English articles.
- **`src/components/Blog/utils/posts.ts`** — `useBlogMetadata()`, not `getBlogMetadata()`, in any
  rendering component. It filters the corpus **and** overlays the translated title/description.
- **`static/.htaccess` + `src/theme/NavbarItem/LocaleDropdownNavbarItem/`** — a browser announcing
  French **first** is 302'd from `/page` to `/fr/page`; the dropdown writes a `locale` cookie on an
  explicit choice, and that cookie switches the rule off. The rule excludes `/fr/`, every path with
  a file extension (feeds, `.md` mirrors, `llms.txt`, sitemap) and the asset trees. Posed once the
  corpus was 257/257 translated — never before, see TODO 0124. `deploy.yml` asserts the `!^/fr/`
  loop guard survives in **both** `.htaccess` copies; without it the French copy self-redirects
  forever. Verified against a real Apache, not by reading: `docker run httpd:alpine` + a fixture.

Assets stay with the English source; only `title`, `description` and `language` differ in a
translation's front matter — `slug`, `series`, `tags` and `date` are copied byte for byte, because
translating a `slug` breaks the URL and translating a `series` orphans the article.

Translation tooling: `scripts/translate-post.mjs` + `lib/translate-{contract,validate,hash,anchors}.mjs`.
The validator (10 checks) is what makes it trustworthy — prompt discipline alone lands around 90%.

**Build one locale at a time**: use `.claude/scripts/safe_build.sh <logfile>`. Two concurrent
builds wipe each other's output and the failure looks exactly like a code bug.
