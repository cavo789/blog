FROM alpine:3.24

RUN apk add --no-cache fzf zoxide zsh

# A few projects, some of them buried deep on purpose
RUN mkdir -p \
    /root/repositories/customers/acme/api/src/controllers \
    /root/repositories/customers/acme/website \
    /root/repositories/customers/globex/api \
    /root/repositories/personal/blog \
    /var/log/nginx

# zoxide only knows the folders you have visited: simulate a few days of work,
# with the api of acme visited more often than the api of globex
RUN zoxide add /root/repositories/customers/acme/api/src/controllers \
        /root/repositories/customers/acme/website \
        /root/repositories/customers/globex/api \
        /root/repositories/personal/blog \
        /var/log/nginx && \
    for visit in 1 2 3 4; do \
        zoxide add /root/repositories/customers/acme/api; \
    done

RUN echo "PROMPT=$'\n%F{yellow}🐳 %F{cyan}%n%f %~ # '" > /root/.zshrc && \
    echo 'autoload -Uz compinit && compinit' >> /root/.zshrc && \
    echo 'eval "$(zoxide init zsh)"' >> /root/.zshrc

WORKDIR /root

CMD ["zsh"]
