---
slug: docker-karakeep
title: karakeep - The Bookmark Everything App
date: 2025-07-18
description: Discover karakeep, the self-hosted bookmark, note-taking, and image manager. Follow this easy guide to install the "Bookmark Everything App" using Docker Compose.
authors: [christophe]
image: /img/v2/docker_playing_with_app.webp
series: Self-host your own services
mainTag: self-hosted
tags:
  - docker
  - self-hosted
language: en
review_date: 2026-07-30
blueskyRecordKey: 3lujtc27n7s23
updates:
  - date: 2026-12-27
    note: "Aligned the Chrome and Meilisearch images with the official compose.yaml and added the missing .env file."
---
<!-- cspell:ignore karakeep,bitwarden -->

![karakeep - The Bookmark Everything App](/img/v2/docker_playing_with_app.webp)

<TLDR>
This article introduces karakeep, a self-hosted, all-in-one application for managing bookmarks, notes, and images, highlighting its powerful search capabilities. The guide provides a step-by-step tutorial on how to install karakeep using a custom Docker Compose setup. It explains how to configure the `compose.yaml` file to persist data on the host system for easy access and to set the correct user permissions. After installation, the post walks through the initial user setup and demonstrates key features like adding new items and organizing them into hierarchical lists.
</TLDR>

For a few months now, I've been using <Link to="/blog/heimdall-dashboard">Heimdall</Link> but it has one major weakness: its hyper-basic search engine (which is even non-existent, since it's not possible to search for a link globally).

So I was rather dissatisfied and waiting to find something better: karakeep.

It's a tool that you can self-host and which is a bookmark, note-taking and even image manager that works very simply.

*It joins the small set of self-hosted tools I run daily, next to <Link to="/blog/docker-memos">Memos</Link> and <Link to="/blog/docker_uptime_kuma">Uptime Kuma</Link> — all grouped in Docker Desktop thanks to the trick in <Link to="/blog/docker-name-property">Docker - How to group containers together</Link>.*

And the search engine is quite powerful. Overall, karakeep is a pleasure to use.

Let's see it in action.

<!-- truncate -->

## Add a Bookmark

Once karakeep is running, adding something is really piece of cake: just click in the **New Item** text area and start to type something (it can be pure text like a reminder note or a website URL).

I'll type `https://awesome-docker-compose.com/apps`, save it and immediately, I'll get this:

<BrowserWindow url="http://localhost:%%port=2000%%/dashboard/bookmarks">
  ![Awesome Docker](./images/awesome_docker.webp)
</BrowserWindow>

As you can see, karakeep has grabbed a picture of the web page — no manual thumbnail, no extra step.

## Why It Works

- One search box covers bookmarks, notes and images at once — the gap that sent me looking for a replacement in the first place.
- Saving a link automatically captures a preview of the page, so a list of bookmarks stays visual, not a wall of bare URLs.
- Notes, images and links live in the same hierarchical lists, so you're not juggling three separate self-hosted apps for three related jobs.
- It's self-hosted, so your bookmarks and notes stay on your own disk, next to the other tools in <Link to="/blog/heimdall-dashboard">Heimdall</Link>.

## Let's Install karakeep

Please create a folder like `mkdir ~/tools/karakeep && cd $_`. In that folder, please create a `compose.yaml` file with the content below:

<Vars port="2000" labels={{ port: "Host port" }} />

<Snippet filename="compose.yaml" source="./files/compose.yaml" />

Next to it, create the `.env` file that `compose.yaml` refers to. Replace both secrets with your own random strings; `openssl rand -hex 24` generates one:

<Snippet filename=".env" source="./files/.env" />

<AlertBox variant="warning" title="Already running karakeep with an older compose.yaml?">
Meilisearch refuses to open a database written by an older version. Before switching to the image above, follow the official guide: [Upgrading Meilisearch](https://docs.karakeep.com/administration/meilisearch-upgrade/).

</AlertBox>

<AlertBox variant="note">
The line `user: ${UID:-1000}:${GID:-1000}` will ask Docker to use a specific user (not the `root` one) while creating files on your disk.

The user `1000:1000` is, in most cases, you i.e. it's your current Linux user (type `id -u` and, then, `id -g` to retrieve your user ID and your group ID and you'll see it'll be `1000` for both).

If your IDs are not `1000`, please edit the yaml file and put your IDs instead.

</AlertBox>

<AlertBox variant="info">
Compared with the default Docker configuration, I've made one change, which is to store the data on the hard disk rather than using a Docker volume.

I had to reinstall Karakeep following a configuration change and I had to export the volume to retrieve the data (Docker Desktop offers this feature).

To avoid this situation, I might as well keep the files immediately on my hard disk.

</AlertBox>

Once the `compose.yaml` file has been created, in your console, now, just run `docker compose up --build --detach`.

You now have karakeep running. Surf to `http://localhost:`<Var name="port">2000</Var>`/` and you'll get this screen:

<BrowserWindow url="http://localhost:%%port=2000%%/">
  ![karakeep - Logon screen](./images/logon.webp)
</BrowserWindow>

Because it's your first time, click on `Sign Up` and let's create a new user. karakeep will force the password to respect some rules so, once defined, don't forget to add it in your password safe program (Bitwarden for my own).

You'll get the dashboard:

<BrowserWindow url="http://localhost:%%port=2000%%/dashboard/bookmarks">
  ![karakeep - Dashboard](./images/dashboard.webp)
</BrowserWindow>

## Adding to a list

First, create a list and fill in the different options (name, icon, ...):

![Creating a list](./images/adding_list_1.webp)

Being back to the dashboard, click on the `...` button of the desired item and click on the `Manage Lists` option to be able to create a new list:

![Adding to a specific list](./images/adding_list_2.webp)

It's also possible to create a list as a child of an existing one and thus, you can easily do something like this:

![Examples of lists](./images/lists.webp)

### Tips - Select a list before adding an item

By first selecting a list, new items will be added directly to that list.

## Extra Features

### Import / Export

By clicking on your profile avatar (top right) then on `User Settings` you will be able, among other things, to access an `Import / Export` feature. It's good to know; you can import from a lot of sources and also export as a JSON or an HTML page.

## Conclusion

karakeep replaced Heimdall's non-existent search with one box that covers bookmarks, notes and images, and it does the one thing a plain bookmark manager doesn't: it grabs a visual preview of every link you save. A `compose.yaml`, a couple of UID/GID lines, and it runs next to <Link to="/blog/docker-memos">Memos</Link> and <Link to="/blog/docker_uptime_kuma">Uptime Kuma</Link> in the same self-hosted stack.

Refer to the official [https://karakeep.app/](https://karakeep.app/) site for more info, and to <Link to="/blog/docker-name-property">Docker - How to group containers together</Link> to keep it tidy alongside your other self-hosted tools.
