---
slug: trust-local-https-certificate
title: "Get Rid of the Local HTTPS Warning, From WSL to Your Windows Browser"
authors: [christophe, claude]
image: /img/v2/encryption.webp
mainTag: ssl
tags: [ssl, wsl, windows, docker, devcontainer, security]
date: 2026-12-31
description: "Your site runs on https://localhost but the browser says it is not safe. Make Windows trust a certificate created in WSL with mkcert, without admin rights, and keep the one file that must never reach Git."
language: en
ai_assisted: true
draft: true
---

<!-- cspell:ignore mkcert certutil addstore CAROOT wslpath certmgr -->

![Get Rid of the Local HTTPS Warning, From WSL to Your Windows Browser](/img/v2/encryption.webp)

<!-- AUTHOR-CHECK(decision): image de bannière existante (/img/v2/encryption.webp) — en créer une dédiée au cadenas / HTTPS local ? -->

<TLDR>
A browser warns about `https://localhost` because it does not know who signed the certificate, not because the connection is unencrypted. mkcert creates a private certificate authority on your machine and signs your certificates with it, but under WSL2 only Linux learns about that authority while your browser runs on Windows. One extra command, without administrator rights, closes the gap. The authority's private key then has to stay out of Git.
</TLDR>

"Your connection is not private." I see that page, I click on *Advanced*, then on *Proceed to localhost (unsafe)*, and I get my own site, running on my own computer. Then I do it again the next day.

The habit is worse than the lost seconds: I am training myself to click through the one warning that should make me stop. By the end of this article, `https://localhost` opens like any other site, even when the certificate was created in WSL and the browser runs on Windows.

<!-- truncate -->

## Same Server, Same Certificate, No More Warning

Here is a web server running with a local certificate. Between the two `curl` calls, neither the server nor its certificate changes:

<Terminal source="./files/terminal_proof.txt" typewriter />

The only difference is `mkcert -install`: the machine now knows **who signed** the certificate. Your browser asks the very same question, and accepts the very same answer.

## What the Warning Really Says

- **The connection was already encrypted.** The warning is about identity: nobody the browser trusts vouches for this server.
- **Trust comes from a list.** Windows, Linux and your phone each keep their own list of certificate authorities (CAs). A certificate is accepted when its signer is on the list of the device you are browsing from.
- **No public authority can sign `localhost`.** That name belongs to everyone, so Let's Encrypt will not issue a certificate for it. You need an authority of your own.
- **WSL2 means two lists.** An authority added in Ubuntu is invisible to Edge or Chrome on Windows. That is why `curl` can be happy in your terminal while your browser still complains.

```plaintext
mkcert authority (rootCA.pem)
        │ signs
        ▼
localhost.pem ──► web server ──► browser: "is the signer on my list?"
                                   ├── Linux list    ◄── mkcert -install
                                   └── Windows list  ◄── certutil.exe
```

## Setting It Up

[mkcert](https://github.com/FiloSottile/mkcert) creates the authority and signs the certificates. All the commands below run in WSL.

### Step 1: Create Your Own Authority

mkcert is in the Ubuntu repositories:

<Terminal source="./files/terminal_install.txt" />

On macOS, or if you use Homebrew on Linux, it is `brew install mkcert`.

Then create the authority and add it to the Linux list:

<Terminal source="./files/terminal_ca.txt" />

### Step 2: Tell Windows About It

WSL can start Windows programs, so `certutil.exe` does the job without leaving the terminal:

<Terminal source="./files/terminal_windows.txt" wrap={true} />

`-user` adds the authority for your Windows account only, so no administrator rights are needed. Windows shows a security warning before adding it: check that the name starts with `mkcert`, then accept.

<!-- AUTHOR-CHECK(run): lancer la commande de l'étape 2 dans WSL sur ton PC. Confirmer : (1) aucun droit administrateur demandé, (2) la fenêtre de confirmation Windows apparaît et montre un nom commençant par « mkcert », (3) coller la sortie réelle dans files/terminal_windows.txt. -->

Restart your browser completely afterward. Chrome and Edge read the Windows list. Firefox does too, as long as *Allow Firefox to automatically trust third-party root certificates you install* is checked in its privacy settings.

<!-- AUTHOR-CHECK(run): si tu as Firefox sous Windows, vérifier que le site s'ouvre sans avertissement et que le libellé de l'option est exact. Sinon, retirer la phrase sur Firefox. -->

You do this **once per computer**. Every certificate you create later is signed by the same authority and accepted immediately.

### Step 3: Create the Certificate and Use It

Create a project with these files, for instance in `~/https-demo`:

<ProjectSetup folderName="~/https-demo">
  <EmptyFolder name="certs" />
  <Guideline>
    Now, generate the certificate in certs/ with the next command, then run 'docker compose up --detach'.
  </Guideline>
  <Snippet filename="compose.yaml" source="./files/compose.yaml" defaultOpen={true} />
  <Snippet filename="nginx.conf" source="./files/nginx.conf" />
  <Snippet filename=".gitignore" source="./files/gitignore.txt" />
</ProjectSetup>

List every name you will type in the address bar:

<Terminal source="./files/terminal_certificate.txt" wrap={true} />

Start the server:

<Terminal source="./files/terminal_run.txt" />

Now open `https://localhost:8443` in your Windows browser: the page appears straight away.

<!-- AUTHOR-CHECK(screenshot): capture de https://localhost:8443 dans le navigateur Windows, avec le cadenas / l'icône de site ouverte sur « La connexion est sécurisée ». Garder la barre d'adresse : c'est le sujet. Fichier attendu : ./images/no-warning.webp -->

For Apache or PHP instead of nginx, <Link to="/blog/docker-localhost-ssl">my article about SSL on localhost</Link> has the complete Docker files.

## Using It in a Devcontainer

A container only needs two files: the certificate and its key. The authority itself stays on your computer, where your browser is.

So generate `certs/` from WSL as in step 3, and let the project folder bring it into the container like the rest of your code. Rebuild the devcontainer as often as you like: the certificate is still there, and Windows still trusts it.

The same authority also covers the friendly names of a reverse proxy. If you use <Link to="/blog/traefik">Traefik to give each Docker service its own name</Link>, add `portainer.localhost` and the others to the `mkcert` command.

## The File That Must Never Leave Your Computer

The authority is made of two files:

<Terminal source="./files/terminal_caroot.txt" />

| File | What it is | Can I share it? |
| --- | --- | --- |
| `rootCA.pem` | The public certificate, the one you gave to Windows | Yes, for instance with your phone |
| `rootCA-key.pem` | The private key that signs certificates | **Never** |

<AlertBox variant="danger" title="Whoever has rootCA-key.pem can impersonate any site to you">
Your computer accepts everything this key signs, not only `localhost`. Someone who holds it and sits on your network can present a valid certificate for your bank or your webmail, and your browser will show no warning.
</AlertBox>

It ends up in a repository more easily than you would think, for example when a project stores its authority next to the code to share it with a team. Check yours:

<Terminal source="./files/terminal_leak.txt" />

No output is the right answer. If `rootCA-key.pem` is listed, deleting the file is not enough because it stays in the Git history. Replace the authority:

<Terminal source="./files/terminal_rotate.txt" />

Then remove the old one from Windows (<kbd>Win</kbd>+<kbd>R</kbd>, `certmgr.msc`, *Trusted Root Certification Authorities* → *Certificates*, delete the `mkcert` entry) and go through steps 2 and 3 again.

On a team, each developer runs `mkcert -install` on their own computer. Share the commands, not the authority.

## Under the Hood (skip this if you just want to use it)

### Still a Warning? Read the Certificate

<Terminal source="./files/terminal_issuer.txt" wrap={true} />

Two lines explain almost every case:

- **`issuer`** must be the authority you imported into Windows. After creating a new authority, certificates signed by the previous one are refused.
- **`Subject Alternative Name`** must contain exactly what is in the address bar. A certificate for `localhost` is not valid for `127.0.0.1`, nor for the address your phone uses. For that last case, see <Link to="/blog/docusaurus-mobile-preview">how to preview a local site on your phone</Link>.

Also restart the web server after replacing a certificate, since most of them read it only at startup.

### Node.js Has Its Own List

Node.js ignores the system list by default, so a script calling `https://localhost` can fail while `curl` succeeds. Point it to your authority with `export NODE_EXTRA_CA_CERTS="$(mkcert -CAROOT)/rootCA.pem"`.

## Conclusion

The warning never said that my site was dangerous, only that nobody vouched for it. With an authority of my own, known to both Linux and Windows, `https://localhost` opens without a click, and a certificate warning means something again: when I see one, I stop.

If you want to go further, <Link to="/blog/traefik">Traefik</Link> puts all your local services behind that same certificate, with one name each instead of one port.
