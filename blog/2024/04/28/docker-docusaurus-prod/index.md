---
slug: docker-docusaurus-prod
title: Encapsulate an entire Docusaurus site in a Docker image
date: 2024-04-28
description: Deploy your Docusaurus documentation site in production with Docker. Follow this step-by-step guide on creating a highly efficient, multi-stage Docker image.
authors: [christophe]
image: /img/v2/docusaurus_using_docker.webp
series: Running Docusaurus using Docker
mainTag: docusaurus
tags:
  - docker
  - docusaurus
  - nodejs
  - yarn
language: en
updates:
  - date: 2026-12-27
    note: "Updated Node.js to 24 and moved nginx to its current stable Alpine image."
  - date: 2026-07-30
    note: "Updated base image from node:21-alpine (EOL Jun 2024) to node:22-alpine LTS in Dockerfile."
---
<!-- cspell:ignore corepack,docusaurus,johndoe -->
![Encapsulate an entire Docusaurus site in a Docker image](/img/v2/docusaurus_using_docker.webp)

<TLDR>
This article (now deprecated in favor of a newer one) shows how to package an entire Docusaurus site into a single, self-contained Docker image using a three-stage `Dockerfile`: a Node base stage, a build stage that runs `yarn build`, and a final `nginx` stage that only ships the static output — shrinking the image from ~740MB down to ~87MB. It covers building, running, entering an interactive shell, and pushing the image to Docker Hub.
</TLDR>

<AlertBox variant="important" title="This article is deprecated">
This article has been recently reviewed, please read [Running Docusaurus using Docker](/blog/running-docusaurus-with-docker) instead.
</AlertBox>

Started on 2 November 2023, this article is already the hundredth I've published on this blog. To mark the occasion, I wanted to do something a bit special to honor the blog. What better way than to build a **100% Docker version**, i.e. in the form of a downloadable Docker image that **you can run with a single command line**.

A single command to download the blog and run it on your machine (Linux, Mac or Windows) and have a fully working site; nice isn't it?

And as usual, you'll find all the information you need below so that you can do the same for your own Docusaurus installation.

<AlertBox variant="info" title="Don't wait more">
Start a console, run `docker pull cavo789/blog && docker run -d -p 80:80 --name blog cavo789/blog` to download a local copy of my blog and to start it. Once done, just open `http://localhost` on your computer and ... congratulations, you've just obtained an offline yet executable version!
</AlertBox>

Now, we'll learn to do the same for your own Docusaurus instance. Ladies and gentlemen, please follow the guide...

<!-- truncate -->

## Result

That single `docker run` command from the AlertBox above gets you this, running entirely offline:

<BrowserWindow url="http://localhost">
  ![Homepage of your running Docusaurus instance](./images/homepage.webp)
</BrowserWindow>

<BrowserWindow url="http://localhost/blog">
  ![Our blog](./images/blog.webp)
</BrowserWindow>

The rest of this article builds the image that produces this — a multi-stage `Dockerfile` that
turns any Docusaurus site into a single, self-contained ~87MB image.

## Create a dummy blog if needed

*If you already have a Docusaurus installation on your computer, just skip this chapter. If you don't, <Link to="/blog/docusaurus-docker">Running Docusaurus with Docker</Link> covers the development setup that comes before this one.*

In this part, I'll suppose you don't have a Docusaurus installation yet, so we'll create a dummy site with a very few, basic, blog posts.

Jump in a console and run the following commands: `mkdir /tmp/docusaurus && cd $_`.

You're now in the `/tmp/docusaurus` folder.

Copy/paste in the console instructions below, with the parentheses included. This will create a subfolder called `blog` with three markdown files in it, our three fake articles.

<Terminal typewriter source="./files/terminal-2.txt" />

So, now, we've a dummy blog.

## Prepare our Docusaurus installation for Docker

*If you've skipped the previous folder because you already had a Docusaurus instance, jump in it (`cd <your_docusaurus_folder>`).*

We'll need to create some files for Docker.

Start your preferred editor and open the folder; on my side, I'm using Visual Studio Code so I'll just run `code .` in my Linux console.

We need to create a few files...

### Create a Dockerfile file

Please create a file called `Dockerfile` with this content:

<Snippet filename="Dockerfile" source="./files/Dockerfile" />

This file is a **multi-stage** Dockerfile. The main objectives are to have an improved cache layer system and a smaller, in size, final image. A multi-stage file is also really useful to be able to build more than one image like a development or a production one.

As you can see, we are using three stages (a stage starts with the `FROM` clause).

Our goal in this article is to create a final Docker image with a static version of our Docusaurus installation. **We wish to have an image containing a web server and our site.**

Before being able to do this, we need to:

1. Use a `node` image since Docusaurus is a `NodeJS` application. We'll use `node:24-alpine` as base image.
2. Then we need to install `docusaurus` and start `yarn` to install dependencies. This done, we'll copy all files from our current folder in the Docker image. Once copied, we need to build our site and convert markdown files to HTML pages and, finally,
3. We need a web server like `Apache`, `Caddy` or `nginx` *(`Caddy` will give the smallest image in size but still quite difficult to configure SSL using Docker)*.

This is our three stages.

**The stage 1 is called `base`**. In that stage, we do almost nothing, just download a `node` alpine version and initialize some variables. This step can, in the future, also be used by a `development` stage but, in this article, let's concentrate on the `production` one.

<Snippet filename="Dockerfile" source="./files/Dockerfile.part2" />

**In stage 2, called `building_production`**, we're extending the `base` stage.

As you can see below, we'll install Docusaurus and its dependencies.

Then we'll copy files from our current folder into the image in the process of being created and, finally, we'll generate (build) static web pages (HTML, CSS, JavaScript and images).

At the end of this stage, we'll obtain a static version of our Docusaurus site in the folder `/opt/docusaurus/build`.

<Snippet filename="Dockerfile" source="./files/Dockerfile.part3" />

What is important to note here is our working directory: `/opt/docusaurus/`. Our static site has been copied into that folder so the result of the last instruction of the second stage (`yarn build`) will thus create a subfolder `build` in `/opt/docusaurus/`.

At the end of this stage, we've our static website but not yet a web server.

**In stage 3**, we will use [nginx](https://hub.docker.com/_/nginx).

<Snippet filename="Dockerfile" source="./files/Dockerfile.part4" />

As you can see, this stage is very basic. We just use nginx, copy the static website created earlier into its default web folder and it's done.

<AlertBox variant="info" title="Why a multi-stage image is better than a `monolithic` stage?">
Take a look at the last stage, our web server. We're just using the `nginx` web server and to make it working, we need to copy our `build` folder where Docusaurus has put its static files (html, css, js and images).

Since we're only recovering the `build` folder from the previous stage, the final image will no longer contain `NodeJs`, `Yarn`, `Docusaurus` or anything else previously installed. Nor will we have any temporary files that may have been installed; we don't need the original version of our blog, i.e. our original markdown files.

We'll use the `nginx` image and in that image we'll just copy files we need from the previous stage. Doing so, our final image will be smaller in size and will just contain what we need to run the final application, here our Docusaurus static site.

The image size of the `building_production` stage was 740MB and the one of the `nginx` stage is just 87MB. **Around 9 times lower!!!**
</AlertBox>

<AlertBox variant="info" title="See my own Dockerfile">
I'm using, for my own blog, a development stage. Take a look at my [Dockerfile](https://github.com/cavo789/blog/blob/main/Dockerfile) to see how I do. Make sure to also take a look at my [makefile](https://github.com/cavo789/blog/blob/main/makefile) and the different `docker-compose-xxx.yml` files in my project.
</AlertBox>

### Create a .dockerignore file

The second file we need to create should be called `.dockerignore` and with this content:

<Snippet filename=".dockerignore" source="./files/.dockerignore" />

The `.dockerignore` file is there to ask Docker not to copy everything in your final image when running the instruction `COPY . /opt/docusaurus/` present in the `Dockerfile`.

Indeed, in our final image we don't need f.i. folders like `build/` or `node_modules/` because they'll be created while building the image. We don't need our `.git/` folder (if present) either, we don't need temporary or files needed just for the build.

The `.dockerignore` file is then needed to keep the image smaller in size and to prevent to copy sensitive files (those containing secrets or configuration items) in the final image.

## Small summary

If you've followed the creation of the temporary folder as described here above, you should have the following situation: two files in the `/tmp/docusaurus` folder and three Markdown files in the `blog` subdirectory.

<Terminal typewriter source="./files/terminal-1.txt" />

## Build our Docker image

Our objective was to create a Docker image containing our Docusaurus site.

When creating a Docker image, we should give it a name.

<AlertBox variant="caution" title="The name of the image should respect the `owner/name` pattern.">
`owner` has to be your username on Docker Hub. In my case, my username there is `[cavo789](https://hub.docker.com/u/cavo789)` so if I wish to publish an image, I should use `cavo789` for the first part. Then, I need to specify a unique name not yet present in my profile.

In my case `cavo789/blog` is then a good choice. For this article, I'll use `johndoe/blog` since I'll not publish that image on the Internet.

</AlertBox>

Still in your console, please run the following command:

<Terminal typewriter>
$ docker build --tag johndoe/blog --target production .
</Terminal>

The final `.` in the instruction above means *current folder*; `/tmp/docusaurus` in my case.

<AlertBox variant="caution">
Since our `Dockerfile` is a multi-stage one, we need to specify which stage we wish. This is done by using the `--target` CLI flag.

If you look at our `Dockerfile` file we've created earlier, our three stages are called `base`, `building_production` and `production`. To build the image with the web server, you need to specify `production` for the target but if you're interested in the generated files, not the web server, you can run `docker build --tag johndoe/blog --target building_production .`.

</AlertBox>

The `docker build` command will take one or two minutes depending on the speed of your network connection and computer. Once successfully fired, you'll then have a new Docker image on your computer. You can retrieve it by running `docker image list` to get the list of local images.

<AlertBox variant="info">
By running `docker image list | grep -i blog`, you can retrieve the image and its size. It's 87MB for me on this moment for the dummy blog created in this blog post.

By running `docker build --tag johndoe/blog --target building_production .` (without `nginx` thus but with `Node`) the size will be 740MB. As you can see, we've divided the size by, almost, 9.

</AlertBox>

## And use it

Now that our image is created, we can do a few things like just running it and get an offline version of our Docusaurus site or play with a container and start an interactive shell session or, of course, publish it on Docker hub.

### Run the image i.e. create a container and run the site

<Vars port="80" name="blog" labels={{ port: "Host port", name: "Container name" }} />

To do this, just run the following command:

<Terminal typewriter>
$ docker run -d --publish %%port=80%%:80 --name %%name=blog%% johndoe/blog
</Terminal>

Very quickly, you'll get a very long ID as result like f.i. `cae6989bee2a2339a4c0116be2b86ee3dae0b46d47a6c53dcb6e50098726c0b1`. Just ignore this at this moment, it just means your container has been created successfully.

Now, start your browser and surf to <Code>http://localhost:<Var name="port">80</Var></Code> — that's the homepage and blog shown at the top of this article.

As mentioned, the site will be running on your computer i.e. offline. You can disconnect from the Internet, everything is running in RAM; on your machine.

If you're curious, just run `docker ps` (or `docker container list` which is a synonym) to see the list of containers. You'll see yours.

By running <Code>docker container stop <Var name="name">blog</Var></Code> (<Var name="name">blog</Var> is the name we've defined in the `docker run` used above in this chapter); we can stop the blog. Return to your browser, surf on <Code>http://localhost:<Var name="port">80</Var></Code> and you'll see, the site is no more active. Run <Code>docker container start <Var name="name">blog</Var></Code> to reactivate it.

### Start an interactive shell session

If you want to start an interactive shell in your image, just run `docker run -it johndoe/blog /bin/sh`.  You'll then be *inside* the container and you'll be able to inspect files f.i.

Be careful to correctly understand the notion of container: your website is running in a container and you've just started a second one. To prove this, just run `rm -rf blog` to kill the blog in your shell container, go back to the browser, refresh the page: it's still working.

Type `exit` to quit the shell and return to your console. Rerun `docker run -it johndoe/blog /bin/sh` and check if the removed `blog` folder is there or not: it's there.

A container is something that is recreated every time so everything done in a container (when there is no mounted volumes like the one we use here) just stay in RAM.

<AlertBox variant="note" title="Use Docker Desktop - Containers if you want to interact with your site">
Purely informative: if you're using Windows, you can jump in *Docker Desktop*, open the list of containers, click on your running one (the blog) then click on the *Exec* tab to start an interactive shell in *that* container. If you remove f.i. the blog folder as illustrated below; then if you go back to the browser, yes, you've removed the blog and refreshing the site will conduct to a 404 error page.

![Docker Desktop](./images/docker_desktop.webp)

Just remove the container and create it again to retrieve the blog.

</AlertBox>

### Push it on Docker

Before being able to publish your image on Docker hub, first, you should make sure you've logged in.

Run `docker login` on your command line and make a login with a valid account. *If you were already authenticated, you'll see `Authenticating with existing credentials...`*

Now, push your image by running `docker image push` followed by your image name; in my case, it'll be `cavo789/blog` since I'm logged in as `cavo789`.

### Retrieve it from Docker Hub

The circle is now complete... You can tell your friends and colleagues that they can now use your image by just running the command <Code>{`docker pull <your_image> && docker run -d -p `}<Var name="port">80</Var>{`:80 --name `}<Var name="name">blog</Var>{` <your_image>`}</Code> as I stated in the preface of this article.

Enjoy!
