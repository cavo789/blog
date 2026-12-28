# syntax=docker/dockerfile:1.9
ARG BASE_IMAGE=debian:13-slim

# --- Debian and Ubuntu
FROM ${BASE_IMAGE} AS debian
ARG EXTRA_PACKAGES=""
ARG EXTRA_USER=""
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssh-server python3 sudo ${EXTRA_PACKAGES} \
    && rm -rf /var/lib/apt/lists/*
COPY --chmod=755 setup.sh /tmp/setup.sh
RUN /tmp/setup.sh "${EXTRA_USER}" && rm /tmp/setup.sh
CMD ["/usr/sbin/sshd", "-D", "-e", "-f", "/etc/ssh/sshd_lab"]

# --- AlmaLinux (Red Hat family)
FROM almalinux:10 AS almalinux
ARG EXTRA_PACKAGES=""
ARG EXTRA_USER=""
RUN dnf install -y --setopt=install_weak_deps=False openssh-server python3 sudo ${EXTRA_PACKAGES} \
    && dnf clean all
COPY --chmod=755 setup.sh /tmp/setup.sh
RUN /tmp/setup.sh "${EXTRA_USER}" && rm /tmp/setup.sh
CMD ["/usr/sbin/sshd", "-D", "-e", "-f", "/etc/ssh/sshd_lab"]

# --- Alpine
FROM alpine:3.25 AS alpine
ARG EXTRA_PACKAGES=""
ARG EXTRA_USER=""
RUN apk add --no-cache openssh python3 sudo ${EXTRA_PACKAGES}
COPY --chmod=755 setup.sh /tmp/setup.sh
RUN /tmp/setup.sh "${EXTRA_USER}" && rm /tmp/setup.sh
CMD ["/usr/sbin/sshd", "-D", "-e", "-f", "/etc/ssh/sshd_lab"]
