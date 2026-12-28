# syntax=docker/dockerfile:1.9
FROM python:3.14-slim-trixie

ARG ANSIBLE_VERSION=15.1.0
ARG APP_UID=1000
ARG APP_GID=1000

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    ANSIBLE_CONFIG=/ansible/ansible.cfg

# Ansible still imports DSA, which its cryptography library announces as deprecated
ENV PYTHONWARNINGS="ignore:DSA is deprecated"

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssh-client \
    && rm -rf /var/lib/apt/lists/*

RUN pip install --no-cache-dir "ansible==${ANSIBLE_VERSION}"

# /ssh-keys is created here so that the shared volume belongs to the ansible user
RUN groupadd -g "${APP_GID}" ansible \
    && useradd -u "${APP_UID}" -g ansible -m ansible \
    && install -d -o ansible -g ansible /ssh-keys

COPY --chmod=755 entrypoint.sh /usr/local/bin/entrypoint.sh

USER ansible
WORKDIR /ansible
ENTRYPOINT ["entrypoint.sh"]
CMD ["sleep", "infinity"]
