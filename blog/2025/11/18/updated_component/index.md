---
slug: docusaurus-changelog
title: Showing the changelog of your post
date: 2025-11-18
description: Showing the changelog of your post
authors: [christophe]
image: /img/v2/changelog.webp
mainTag: docusaurus
series: Creating Docusaurus components
tags:
  - component
  - docusaurus
  - react
language: en
review_date: 2026-07-30
blueskyRecordKey: 3m5vewhxkok2k
---
![Showing the changelog of your post](/img/v2/changelog.webp)

<TLDR>
This article demonstrates how to implement a detailed changelog for Docusaurus blog posts, extending beyond the default `last_update` field. It involves creating a custom React component that parses an `updates` array from the post's YAML frontmatter, allowing for multiple dated notes. The solution requires creating this component and then swizzling the `BlogPostItem/Content` theme to automatically display the update history.
</TLDR>


As a blog author, no doubt, it happens that you'll edit previous posts to add / clarify some part. Or just remove obsolete information.

Docusaurus supports the `last_update` ([source](https://docusaurus.io/docs/api/plugins/@docusaurus/plugin-content-docs#last_update)) entry like illustrated below, but you can only specify one date and no description.

```yaml
last_update:
  date: 1/1/2000
  author: custom author name
```

Let's create a very small component to enhance this.

<!-- truncate -->

## The Result

Once the component is wired in (covered below), adding an `updates` entry to a post's frontmatter renders this, automatically:

![Demo](./images/sample.webp)

## Why It Works

- The component reads an `updates` array straight from the post's YAML frontmatter — no separate changelog file to maintain.
- Unlike Docusaurus's native `last_update`, it accepts multiple entries, each with its own `date` and `note`.
- Once swizzled in, it displays automatically on every post that has an `updates` entry — nothing to call manually per-article.

## Installation

We'll have to create a new component, and to swizzle the BlogPostPage, so the component will be executed automatically.

### Create the Updated component

Please create a new folder called `src/components/Blog/Updated` where you'll create two files: `index.tsx` and `styles.module.css`.

<ProjectSetup folderName="/your_docusaurus_site" createFolder={false}>
  <Snippet filename="src/components/Blog/Updated/index.tsx" source="src/components/Blog/Updated/index.tsx" />
  <Snippet filename="src/components/Blog/Updated/styles.module.css" source="src/components/Blog/Updated/styles.module.css" />
</ProjectSetup>

Shortly, the component will check if the YAML frontmatter of your blog post contains an `updates` entry. If this is the case, it will parse it. It has to be an array with two pieces of information: a `date` and a `note`.

### Override the BlogPostPage template

Please first check if you don't have the `src/theme/BlogPostItem/Content/index.js` file yet. If you're a reader of this blog and already have customized Docusaurus, perhaps you have it already: <Link to="/blog/docusaurus-old-notice">the "this article is over a year old" component</Link> swizzles that very same file.

If not, please start a console and run `yarn swizzle @docusaurus/theme-classic BlogPostItem/Content`.

From now, you'll have a new file on your disk: `src/theme/BlogPostItem/Content/index.js`.

We'll have to inject our new `Updated` component, please edit the `index.js` file to inject the required code.

Below are the minimum lines to add at the right place in your own file.

<Snippet filename="src/theme/BlogPostItem/Content/index.js" source="./files/index.js" />

## More Demos

### Use the component

Now, just edit any of your existing posts and add an `updates` entry in your YAML front matter like for instance

```yaml
updates:
  - date: 2024-11-19
    note: review Dockerfile, use Quarto 1.6.36.
  - date: 2024-12-01
    note: Added new theme options for blog posts.
  - date: 2024-12-15
    note: Fixed bug with image rendering on mobile devices.
  - date: 2025-01-05
    note: Implemented search functionality for documentation pages.
  - date: 2025-01-20
    note: Optimized build process for faster deployment times.
```

Just save the post and refresh your web page. If you've done everything correctly, you'll see the information in your browser — the same rendering shown at the top of this article.

Feel free to update the `src/components/Blog/Updated/styles.module.css` to match your own styling preferences.

## Conclusion

A small parsed frontmatter array and one swizzled theme file replace `last_update`'s single date with a real, multi-entry changelog — readers see exactly what changed and when, without you maintaining a separate file.

It pairs nicely with <Link to="/blog/docusaurus-old-notice">the banner warning readers that an article is over a year old</Link>: the first says *what* changed, the second says *when it last did*.
