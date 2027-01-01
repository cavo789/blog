---
slug: tailscale-funnel-docker
title: "Share Your Localhost Site on the Internet with Tailscale and Docker"
authors: [christophe, claude]
image: /img/v2/docusaurus-mobile-preview.webp
mainTag: docker
tags: [docker, self-hosted, security, wsl]
date: 2026-12-31
description: "Give someone a public HTTPS address for the site running on your localhost, without deploying it, opening a router port or installing anything: Tailscale Funnel runs from its official Docker image. What it costs, what Tailscale can and cannot see, and how to remove everything."
language: en
ai_assisted: true
draft: true
---

<!-- cspell:ignoreCase tailscale tailnet funnel wireguard cloudflared ngrok magicdns -->

![Share Your Localhost Site on the Internet with Tailscale and Docker](/img/v2/docusaurus-mobile-preview.webp)

<!-- AUTHOR-CHECK(decision): la bannière est celle de l'article docusaurus-mobile-preview, reprise en attendant. En créer une dédiée (un tunnel entre un PC et un téléphone, par exemple) ? -->

<TLDR>
The site on your `localhost` is invisible to everyone else, and deploying it just to show it to a friend is a lot of work. Tailscale Funnel gives it a temporary public HTTPS address with one command, and it runs from the official Docker image, so nothing is installed on your computer. The free plan is enough for personal use, and the traffic stays encrypted up to your own machine. The page itself, however, is public: anyone who has the address can open it.
</TLDR>

"Can you show me what it looks like?" The site runs perfectly on my machine, at `http://localhost:3000`, and that is exactly the problem: it runs on *my machine*. So I send screenshots, or I deploy something unfinished just so one person can click on it for five minutes.

There is a shorter way: one command gives that local site a real `https://` address, which works from any phone or computer, and `CTRL+C` takes it offline again. And you know me very well now; I like to containerize things, so nothing gets installed.

<!-- truncate -->

## One Command, One Public Address

A site is running on port 3000 of my computer. This puts it on the internet:

<Terminal source="./files/terminal_funnel.txt" wrap={true} />

<!-- AUTHOR-CHECK(run): après la mise en route décrite plus bas, lancer cette commande et coller la vraie sortie (elle affiche l'adresse publique) dans files/terminal_funnel.txt. Impossible à faire sans ton compte Tailscale. Vérifier aussi que CTRL+C coupe bien l'accès. -->

Tailscale answers with an address such as `https://demo.your-tailnet.ts.net`. Send it to anyone: they open it in their browser, with a valid certificate and without installing anything.

<!-- AUTHOR-CHECK(screenshot): le site local ouvert sur ton téléphone en 4G/5G (Wi-Fi coupé), barre d'adresse en .ts.net visible. C'est la preuve la plus parlante de l'article. À placer ici dans un <BrowserWindow url="https://demo.your-tailnet.ts.net">. -->

```plaintext
Visitor's browser ──https──> Tailscale relay ──encrypted──> tailscale container ──> localhost:3000
   (anywhere)                (cannot read it)                 (your computer)        (your site)
```

Press `CTRL+C` and the address stops answering.

## Why It Works Without Touching Your Router

- **Your computer makes the call.** The container connects outward to Tailscale, and visitors arrive through that connection. No port to open on your router, and your home IP address is not revealed to them.
- **The relay carries sealed envelopes.** HTTPS is decrypted in the container, on your computer, not on Tailscale's servers.
- **The container needs no special rights.** No privileged mode, no Docker socket, no network device: by default, the official image does its networking as an ordinary program.

## Is It Free, and Is It Private?

Tailscale is a hosted service, so both questions deserve an answer before you create an account.

**It is free for personal use.** The [Personal plan](https://tailscale.com/pricing) costs $0 with no time limit, and [Funnel is available on all plans](https://tailscale.com/kb/1223/funnel). It is reserved for non-commercial use: to show work to a paying customer, look at the paid plans.

**Your content stays between you and your visitor, but Tailscale knows you are there.**

| Information | Who can see it? |
| --- | --- |
| Pages, forms and files exchanged | You and your visitors. The relay [cannot decrypt them](https://tailscale.com/kb/1223/funnel) |
| Private encryption keys | Only your container: they [never leave the device](https://tailscale.com/security) |
| Your account (name, email), device names, IP addresses, connection times | Tailscale, as described in its [privacy policy](https://tailscale.com/privacy-policy) |
| The name of your site's address | Everyone: every HTTPS certificate is listed in a [public register](https://tailscale.com/kb/1153/enabling-https) |
| **The site itself** | **Anyone who has the address** |

The last two lines are where the real risk is. The address is not a secret, and Funnel does not ask for a password.

<AlertBox variant="warning" title="What not to put behind Funnel">
Share a demo, a draft or a prototype. Don't expose a tool that controls your computer or has no login, such as <Link to="/blog/portainer">Portainer</Link>, a database admin page or an <Link to="/blog/anythingllm-chat-with-your-docs">Ollama API</Link>, nor a site filled with real customer data. A development server is not hardened either: open the access for the demo, then close it.
</AlertBox>

If only your own devices need access, there is a private version of the same command: see [Keep It Private](#keep-it-private-with-serve).

## Setting It Up

You need Docker, and that's all. These instructions are for WSL2 and work the same way on Linux.

### Step 1: Start the Container

<ProjectSetup folderName="~/tools/tailscale">
  <Guideline>
    Run `docker compose up --detach`, then display the login link with `docker logs tailscale`.
  </Guideline>
  <Snippet filename="compose.yaml" source="./files/compose.yaml" defaultOpen={true} />
</ProjectSetup>

`TS_HOSTNAME` becomes the beginning of the public address, so choose something neutral: not your name, not a customer's.

`TS_NO_LOGS_NO_SUPPORT` stops the container from sending its technical logs to Tailscale. In exchange, their support team may not be able to help you.

### Step 2: Connect It to Your Account

Once the container is running, it writes a login link in its logs:

<Terminal source="./files/terminal_login.txt" />

Each link is valid for about a minute, then a new one replaces it: run the command again if yours has expired.

Open the link, sign in (this creates your free account the first time) and approve the device. The identity is kept in a Docker volume, so you only do this once.

### Step 3: Allow Public Access

Funnel is disabled until you ask for it. Two settings are needed, once:

1. On the [DNS page](https://console.tailscale.com/admin/dns) of the admin console, check that **MagicDNS** is on, then click **Enable HTTPS** under *HTTPS Certificates*.
2. On the **Access controls** page, in the *Funnel* section, click **Add Funnel to policy**.

<!-- AUTHOR-CHECK(run): confirmer les étapes 2 et 3 avec un compte neuf : libellés exacts des boutons, et si la commande funnel propose elle-même un lien d'activation (auquel cas l'étape 3 peut être raccourcie). Vérifier aussi si une carte bancaire est demandée à l'inscription. -->

### Step 4: Share a Site

No site at hand? This starts a small web page to practice on. Adapt the port if 3000 is already in use:

<Vars port="3000" labels={{ port: "Port of your local site" }} />

<Terminal source="./files/terminal_demo_site.txt" wrap={true} />

Then run the command from the beginning of this article:

<Terminal source="./files/terminal_funnel.txt" wrap={true} />

The very first time, the address can take [up to ten minutes](https://tailscale.com/kb/1223/funnel) to become reachable everywhere. Test it from your phone with the Wi-Fi turned off: that is a real visit from outside.

<AlertBox variant="note" title="Why not simply localhost?">
Inside a container, `localhost` is the container itself. `host.docker.internal` is the name that means "the computer running Docker", and the `extra_hosts` line of the `compose.yaml` file makes it available everywhere.
</AlertBox>

## Three Useful Variations

### Your Local Site Already Uses HTTPS

Local certificates are usually self-signed. Tell Tailscale to accept yours with `https+insecure`:

<Terminal source="./files/terminal_funnel_https.txt" wrap={true} />

"Insecure" only concerns the last hop, inside your computer. Visitors still get a valid certificate. This is the form I need for this blog, whose development server runs in HTTPS.

### Keep It Private with Serve

Replace `funnel` with `serve`, and the address only answers to devices signed in to your own Tailscale network:

<Terminal source="./files/terminal_serve.txt" wrap={true} />

Your phone needs the Tailscale app this time, but strangers get nothing. To check your work on your own phone, this is the one to use. If the phone is on the same Wi-Fi, you may not need Tailscale at all: see <Link to="/blog/docusaurus-mobile-preview">how to preview a local site on your phone</Link>.

### Leave It Online for a While

Add `--bg` right after `funnel` to run it in the background. The site then stays public, even after a restart of the container, until you say otherwise. These commands show what is exposed, then close everything:

<Terminal source="./files/terminal_reset.txt" />

## If the Page Doesn't Load

- **Error 502**: Tailscale works, but doesn't reach your site. Check the port, and whether the site uses `http` or `https`.
- **"Blocked request" or "Invalid Host header"**: your development server refuses unknown addresses. With Vite, add your `.ts.net` address to `server.allowedHosts`.
- **Docker installed directly in WSL2 or Linux, without Docker Desktop**: a site that only listens on `127.0.0.1` can't be reached from a container. Start it with `--host 0.0.0.0`, or your tool's equivalent.

<!-- AUTHOR-CHECK(run): testé avec un port publié par Docker Desktop uniquement. Lancer un serveur directement dans WSL2 (`python3 -m http.server 3000 --bind 127.0.0.1`) et confirmer que Funnel l'atteint avec Docker Desktop, sinon élargir le dernier point ci-dessus. -->

## Removing Everything

Four commands, and your computer is as it was: the container, its identity, the image and the folder are gone.

<Terminal source="./files/terminal_uninstall.txt" />

If you started the practice site, stop it with `docker stop demo-site`.

On Tailscale's side, open the [Machines page](https://console.tailscale.com/admin/machines) and remove the `demo` device if it is still listed. If you don't plan to come back, you can delete the whole network from the settings of the admin console. The name of the address stays in the public certificate register, though: nothing can be erased from it.

## And the Alternatives? (skip this if Tailscale suits you)

[Cloudflare Quick Tunnels](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/) are faster to try: no account at all, and a new random address each time. [ngrok](https://ngrok.com/pricing) is the veteran, with a free plan that includes 1 GB of outgoing data. By default, both decrypt the traffic on their own servers before passing it on to you. That is what makes me prefer Tailscale here: its relay can't read what goes through.

Funnel has limits too: it is still [labeled beta](https://tailscale.com/kb/1223/funnel), its bandwidth is capped without a published figure, and the address always ends in `.ts.net`. It is made for showing a site, not for hosting one.

## Conclusion

Now, when someone asks what it looks like, I can send an address instead of a screenshot. They click through the real site, I press `CTRL+C`, and it is mine alone again. Keep one reflex: `serve` for yourself, `funnel` for others, and never `funnel` for something you would not show to a stranger. And the day the site deserves a permanent home on your own server, <Link to="/blog/traefik">Traefik</Link> is a good next read.
