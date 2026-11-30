# .devcontainer/scripts/helpers/library.sh
#
# Category "Library" — the image library sorted by local AI, and its PHP gallery.
#
# Sourced by ../interactive.sh — no shebang, never executed directly.
# shellcheck shell=bash

# @cat Library
# @cmd library
# @desc Sort .library/inbox/ with local AI (Ollama + rembg): name, tag, cut out, dedupe — dry run unless --apply
function library() {
    # Bare `library` is the dry run: it analyses and shows the plan, and its analyses are cached,
    # so the `library --apply` that follows replays them instead of running the models again.
    yarn --silent library:sort "$@"
}

# @cat Library
# @cmd gallery
# @desc Serve static/img/ through PHP + Apache on http://localhost:8080/img/ — tests the /img gallery and its search
function gallery() {
    local port="${GALLERY_PORT:-8080}"
    local name="blog-gallery"
    local volume="blog-gallery-img"

    # The Docusaurus dev server is Node: it hands index.php out as a file and never runs it,
    # which is why https://localhost:3000/img/?dir=meerkat shows nothing useful. Apache + PHP,
    # as in production, is the only faithful test.
    #
    # The files reach the container through a named volume filled from stdin, never `-v
    # ./static/img:…`: from this devcontainer, a bind-mount path resolves on the HOST, where
    # /opt/docusaurus does not exist (the DooD trap). Run `gallery` again to pick up changes.
    printf "📦 Copying static/img into the %s volume...\n" "${volume}"
    docker rm -f "${name}" >/dev/null 2>&1 || true
    docker volume rm "${volume}" >/dev/null 2>&1 || true
    if ! tar -C static -cf - img | docker run --rm -i -v "${volume}:/var/www/html" alpine:3 \
        sh -c 'tar -xf - -C /var/www/html && chown -R 33:33 /var/www/html'; then
        printf "❌ Could not fill the %s volume.\n" "${volume}" >&2
        return 1
    fi

    # AllowOverride All: the per-folder .htaccess files (cache headers, the library's 301
    # redirects) must apply exactly as they do in production.
    if ! docker run -d --name "${name}" -p "${port}:80" -v "${volume}:/var/www/html" php:8.3-apache \
        sh -c "sed -i 's/AllowOverride None/AllowOverride All/' /etc/apache2/apache2.conf \
               && a2enmod -q headers rewrite >/dev/null && apache2-foreground" >/dev/null; then
        printf "❌ Could not start the gallery container.\n" >&2
        return 1
    fi

    printf "✅ Gallery on http://localhost:%s/img/?dir=library  (from this shell: http://172.17.0.1:%s/img/)\n" \
        "${port}" "${port}"
    printf "   Stop it with: docker rm -f %s\n" "${name}"
}
