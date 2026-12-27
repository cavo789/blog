# Freshness: docker-dive

**Detected:** 2026-12-26
**Article:** blog/2026/09/24/docker-dive/index.md
**Verdict:** STALE

## Finding

Les chiffres qui portent la démonstration ne se reproduisent pas. J'ai construit les Dockerfiles de l'article et lancé `dive` v0.13.1 dessus le 2026-12-26 :

| Image | Taille (article) | Taille (mesurée) | Efficacité (article) | Efficacité (mesurée) | Gaspillé (article) | Gaspillé (mesuré) |
| --- | --- | --- | --- | --- | --- | --- |
| bad | 1,19 GB | 1,1 GB | 61,89 % (texte), 63,41 % (terminal) | 96,53 % | 438 MB | 72 MB |
| v2 | 712 MB | 999 MB | 98,23 % | 96,34 % | 8 kB | 72 MB |
| v3 | 689 MB | 881 MB | non affichée | 95,85 % | non affiché | 72 MB |
| multistage | 247 MB | 484 MB | 99,71 % | 97,50 % | 4 kB | 22 MB |
| scratch | 6,88 MB | 5,9 MB | 100 % | 100 % | 0 | 0 |

- `Dockerfile.bad` passe le contrôle CI par défaut de `dive` (PASS), alors que l'article montre un FAIL. C'est logique : ce Dockerfile n'efface jamais rien. Le cache apt y est inutile, mais `dive` ne compte comme gaspillés que les fichiers effacés ou réécrits dans une couche suivante.
- Les 72 MB sont identiques pour bad, v2 et v3 : le nettoyage de v2 réduit la taille de l'image, pas le « gaspillage » vu par `dive`.
- L'image multistage échoue avec le `.dive-ci.yaml` de l'article : 22 MB pour un maximum de 20 MB, et 5,43 % pour un maximum de 5 %.
- Les sorties `files/terminal_dive_*.txt` n'ont pas le format réel de `dive` v0.13.1.

Limite de la mesure : bad, v2 et v3 installent des paquets sans version fixée, leur taille varie donc avec le temps. Les versions de multistage, elles, sont fixées dans `requirements.txt`.

Déjà corrigé dans l'article le 2026-12-26, car ces commandes échouaient : lien de téléchargement de `dive` (404), `CI=true` jamais transmis au conteneur, fichier de règles ignoré, `Dockerfile.scratch` qui ne compilait pas, description de distroless.

## Source

- <https://github.com/wagoodman/dive/releases/tag/v0.13.1> : version testée
- <https://github.com/GoogleContainerTools/distroless> : pas de shell dans les images par défaut

## Suggested action

- Modifier `Dockerfile.bad` pour créer un vrai gaspillage, par exemple avec un `RUN rm -rf /var/lib/apt/lists/*` séparé de l'installation.
- Reconstruire toutes les images et réenregistrer les quatre `files/terminal_dive_*.txt` ainsi que les blocs `docker images`.
- Reprendre le TLDR, le texte, le bloc « The four-step journey » et la conclusion avec les chiffres mesurés.
- Adapter les seuils de `files/dive-ci-config.yaml` pour que l'image finale les respecte.
- Puis `translate blog/2026/09/24/docker-dive/index.md`.
