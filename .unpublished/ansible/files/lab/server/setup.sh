#!/bin/sh
# Turn a bare image into a server that Ansible can reach over SSH
set -eu

extra_user="${1:-}"

create_user() {
    if command -v useradd >/dev/null; then
        useradd -m -s /bin/sh "$1"
    else
        adduser -D -s /bin/sh "$1"
    fi
    # No password, but not locked either: sshd refuses the key of a locked account
    sed -i "s/^$1:[^:]*:/$1:*:/" /etc/shadow
}

# The account Ansible connects with, allowed to become root
create_user ansible
echo "ansible ALL=(ALL) NOPASSWD: ALL" > /etc/sudoers.d/ansible
chmod 440 /etc/sudoers.d/ansible

if [ -n "${extra_user}" ]; then
    create_user "${extra_user}"
fi

mkdir -p /run/sshd
ssh-keygen -A

cat > /etc/ssh/sshd_lab <<'EOF'
Port 22
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
AuthorizedKeysFile /ssh-keys/id_ed25519.pub
# The key is on a volume shared by the whole lab. Don't do this on a real server
StrictModes no
Subsystem sftp internal-sftp
EOF
