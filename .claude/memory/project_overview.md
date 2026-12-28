---
name: project-overview
description: "Docusaurus 3.x personal blog — stack, URLs, repo, key conventions"
metadata:
  node_type: memory
  type: project
  originSessionId: 00c5ecbb-c9bf-4541-b607-05360c5e9363
---

## Identity

- **Site:** https://www.avonture.be
- **Repo:** https://github.com/cavo789/blog
- **Local dev:** https://localhost:3000 (HTTPS with Let's Encrypt cert — use `ignoreHTTPSErrors: true` in Playwright; actual bind IP in WSL2: `172.20.0.3:3000`)
- **Working dir:** /opt/docusaurus

## Stack

- Docusaurus 3.10.2 (always keep latest stable)
- React functional components + Hooks — **no TypeScript, no class components**
- JavaScript ES6+, no inline styles, CSS Modules / Infima CSS variables
- Node ≥ 18, Yarn 1.22

## Key Commands (yarn and the devcontainer cheatsheet)

- `yarn start` — dev server
- `yarn build` — production build
- `welcome` — list of the devcontainer shell functions; the author no longer uses `make` on this blog (stated 2026-12-28), never suggest a `make` command

## Infrastructure

- Docker-first: multi-stage Dockerfile (base → deps → dev → build → prod)
- `compose.yaml` (no version key, read-only containers where possible, tmpfs)
- VSCode DevContainers (`.devcontainer/devcontainer.json`)
- CI/CD: GitHub Actions (`.github/workflows/deploy.yml`) builds the site and pushes the files over SSH; the host does not support Docker. The `production` Dockerfile stage only illustrates the `docker-docusaurus-prod` article (stated 2026-12-28)
- Analytics: Matomo + Cabin

**Why:** Docker-first ensures reproducible builds across machines. [[project-blog-conventions]]
