FROM ubuntu:24.04

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && \
    apt-get install -y \
        curl \
        ca-certificates \
        fzf \
        git && \
    rm -rf /var/lib/apt/lists/*

# Install navi as a static binary: no Rust toolchain needed
RUN curl -fsSL \
    https://github.com/denisidoro/navi/releases/download/v2.24.0/navi-v2.24.0-x86_64-unknown-linux-musl.tar.gz \
    | tar -xz -C /usr/local/bin

# Our cheatsheet, in the folder where navi looks for .cheat files
COPY demo.cheat /root/.local/share/navi/cheats/demo.cheat

# Two small files to play with
WORKDIR /root/demo
RUN printf 'apple\nbanana\ncherry\ndate\nelderberry\n' > fruits.txt && \
    printf 'Paris\nBrussels\nRome\n' > cities.txt

# Signal clearly that this shell runs inside a container
RUN echo "PS1='\n\e[0;33m🐳 \e[0;36m\$(whoami)\e[0m \w # '" >> /root/.bashrc

CMD ["/bin/bash", "-i"]
