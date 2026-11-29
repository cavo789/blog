# syntax=docker/dockerfile:1

# act alone, to run the GitHub Actions workflows of any project on this machine.
# Build: docker build -t act-cli ~/tools/act
# Bump ACT_VERSION during a /freshness pass.
FROM docker:29-cli

ARG ACT_VERSION=0.2.99
ARG TARGETARCH=amd64
RUN apk add --no-cache git && \
    case "${TARGETARCH}" in amd64) arch=x86_64 ;; *) arch=arm64 ;; esac && \
    wget -qO- "https://github.com/nektos/act/releases/download/v${ACT_VERSION}/act_Linux_${arch}.tar.gz" | \
    tar -xz -C /usr/local/bin act

# Default runner image, used when the project has no .actrc of its own.
# Without it, act asks which image to use on its first run.
COPY <<'RC' /root/.actrc
-P ubuntu-latest=node:24-bookworm-slim
RC

WORKDIR /workspace
ENTRYPOINT ["act"]
