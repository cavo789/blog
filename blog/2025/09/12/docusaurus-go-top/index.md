---
slug: docusaurus-go-top
title: Providing a go to the top button in Docusaurus posts
date: 2025-09-12
description: Learn how to easily add a "go to the top" button, often with a fun animated icon, to your Docusaurus blog posts using a custom React component and theme override.
authors: [christophe]
image: /img/v2/go_top_banner.webp
series: Creating Docusaurus components
mainTag: component
tags:
  - component
  - docusaurus
language: en
review_date: 2026-07-30
blueskyRecordKey: 3lynkx4gkjk2c
---
<!-- cspell:ignore  -->

![Providing a go to the top button in Docusaurus posts](/img/v2/go_top_banner.webp)

<TLDR>
This article is a quick tutorial on how to add a 'scroll to top' button to your Docusaurus blog. It walks you through implementing a custom `<ScrollToTopButton>` React component, including its CSS for styling. You'll learn how to override the default `BlogPostItem` theme component to automatically inject the button at the bottom of every blog post. The guide also provides tips on adding the button to other parts of your site, such as the blog archive or custom pages.
</TLDR>

More on smartphones than on computers; it's pretty nice to have a *Back to top of page* button to avoid dislocating your thumb.

<img alt="Docux" src="/img/docux.webp" style={{border: "none", borderRadius: 0, height: "1.2em", verticalAlign: "middle", margin: "0 0.2em"}} /> <Link to="https://github.com/Juniors017">Docux</Link>, a friend, recently developed this feature and I was really happy to add it, especially since it's terribly easy to use and adds a fun element; it's cool.

Just scroll down any page of this blog to see a little meerkat appear in the bottom right corner. Click on it and take the lift back to the top of the page.

<!-- truncate -->

## What it looks like

Here is this very page, scrolled down. The meerkat sits in the bottom right corner, floating above your own content:

<BrowserWindow url="https://www.avonture.be/blog/docusaurus-go-top">
![The meerkat scroll-to-top button, bottom right, on a scrolled blog post](./images/go_top_button.webp)
</BrowserWindow>

Up close, it's a round button holding whatever icon you hand it:

![Close-up of the round scroll-to-top button showing the meerkat icon](./images/go_top_button_zoom.webp)

The button stays hidden until you've scrolled past 300 pixels, so a short page never shows it. Two files and one override, below.

## How it works

Docux has created a [ScrollToTopButton Docusaurus component](https://github.com/Juniors017/docux-blog/tree/main/src/components/ScrollToTopButton) i.e. a piece of Javascript with css; nothing more.

Please create the two files below in your blog directory structure:

<ProjectSetup folderName="/your_docusaurus_site" createFolder={false}>
  <Snippet filename="src/components/ScrollToTopButton/index.tsx" source="src/components/ScrollToTopButton/index.tsx" />
  <Snippet filename="src/components/ScrollToTopButton/styles.module.css" source="src/components/ScrollToTopButton/styles.module.css" />
</ProjectSetup>

Then, you need to inject `<ScrollToTopButton />` in your pages. *This injection is done by swizzling `BlogPostItem`, exactly as in <Link to="/blog/docusaurus-relatedposts">Displaying related posts below our Docusaurus article</Link> and <Link to="/blog/docusaurus-reactions">Adding Reader Reactions to Your Docusaurus Blog</Link>; if you already did one of those, you have the file.*

<AlertBox variant="info">
The component imports its icon on the very first lines: `import buttontop from "@site/static/img/meerkat/suricate_no_background.webp"`. Point that import at your own square image in `/static` and you're done.

</AlertBox>

## Overriding the BlogPostItem page

Please follow the "<Link to="/blog/docusaurus-bluesky-share/#we-need-to-override-how-the-article-is-rendered-by-docusaurus">We need to override how the article is rendered by Docusaurus</Link>" chapter of a previous post.

You need to create the `src/theme/BlogPostItem/index.js` file.

If you don't want the long story; don't read that chapter and just create this file:

<Snippet filename="src/theme/BlogPostItem/index.js" source="./files/index.js" />

Once you have it, please edit it since we need to inject the `<ScrollToTopButton />` code.

Below, see the two highlighted lines you should add:

<Snippet filename="src/theme/BlogPostItem/index.js" source="./files/index.part2.js" />

<AlertBox variant="caution" title="We need to restart Docusaurus">
Now, because we've just introduced an override, we need to restart our Docusaurus server so changes can be taken into account.

</AlertBox>

<AlertBox variant="info" title="Run npm run start">
If you're running Docusaurus locally, just run `npm run start` in your console.
If like me you're running Docusaurus thanks to Docker, just kill the container and run a new one.

</AlertBox>

## You can do this for other pages for sure

On my site, I have an `archive` page. You want to use the `<ScrollToTopButton />` button there too? Just swizzle the page by running `yarn docusaurus swizzle @docusaurus/theme-classic BlogArchivePage` in a console then update the `index.js` file as illustrated above.

If you have any other pages in your `src/pages/` folder (like `about.mdx`, `index.mdx`, ...), no need to swizzle first, just directly add the two lines in these files too.

## Conclusion

No more dislocated thumbs: one small component, one swizzled `BlogPostItem`, and every long article on your site gets a way back to the top. The fun part is that the icon is yours; mine waves at readers who scroll too far.

If you're building up your set of Docusaurus components, the next one worth adding is <Link to="/blog/docusaurus-relatedposts">related posts below each article</Link>, which reuses the exact same override file.
