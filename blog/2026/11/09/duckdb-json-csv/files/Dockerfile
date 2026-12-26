# syntax=docker/dockerfile:1.7-labs

FROM python:3.13-slim AS final

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

ARG UID=1000
ARG GID=1000
ARG DUCKDB_VERSION=2.0.1

# Download the official CLI release directly: one binary, no Python package
# to install, and the version is pinned by the build arg above.
RUN apt-get update && \
    apt-get install -y --no-install-recommends curl ca-certificates && \
    curl -fsSL \
        "https://github.com/duckdb/duckdb/releases/download/v${DUCKDB_VERSION}/duckdb-cli-linux-amd64.tar.gz" \
        | tar -xz -C /usr/local/bin duckdb && \
    chmod +x /usr/local/bin/duckdb && \
    rm -rf /var/lib/apt/lists/*

RUN groupadd -g "${GID}" developer && \
    useradd -m -u "${UID}" -g "${GID}" -s /usr/sbin/nologin developer

WORKDIR /workspace

USER developer

ENTRYPOINT ["duckdb"]
