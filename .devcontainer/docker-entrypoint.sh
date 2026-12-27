#!/usr/bin/env bash
set -o nounset -o errexit -o pipefail

# Local mkcert CA: generated on first boot in .devcontainer/mkcert-ca/ (bind mount, so it survives
# container rebuilds). Never commit it: whoever holds rootCA-key.pem can forge a certificate for any
# site on every machine that trusts this CA.
APP_DIR="${APP_HOME:-/opt/docusaurus}"
CAROOT="${APP_DIR}/.devcontainer/mkcert-ca"
export CAROOT
CERT_DIR="${APP_DIR}/.config/certs"

mkdir -p "${CAROOT}" "${CERT_DIR}"
mkcert -install 2>/dev/null || true

# (Re)generate the certificate if it is missing, not signed by this CA, or lacks 127.0.0.1
if ! openssl verify -CAfile "${CAROOT}/rootCA.pem" "${CERT_DIR}/localhost.pem" >/dev/null 2>&1 ||
    ! openssl x509 -in "${CERT_DIR}/localhost.pem" -noout -text 2>/dev/null | grep -q "127.0.0.1"; then
    mkcert -key-file "${CERT_DIR}/localhost-key.pem" -cert-file "${CERT_DIR}/localhost.pem" localhost 127.0.0.1
fi

cd "${APP_DIR}"

# Run Docusaurus in the background
HTTPS=true \
SSL_CRT_FILE=.config/certs/localhost.pem \
SSL_KEY_FILE=.config/certs/localhost-key.pem \
yarn start --host 0.0.0.0 --port 3000 &

# Keep the container running
exec /bin/sh -c "trap : TERM INT; sleep infinity & wait"
