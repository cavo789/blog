# act through Docker: run the GitHub Actions workflows of the current
# project, from anywhere. Works in zsh and bash: save it as
# ~/.zsh/fns/act.zsh or ~/.bash/fns/act.sh (see the article).
#
#   act -l              -> list the jobs
#   act -j lint         -> run one job
#   act                 -> run the whole push workflow
#
# Run it from the root of the project, where .github/ lives.
act() {
    local image="act-cli"
    # Permanent home of the Dockerfile, so the image can always be rebuilt.
    local build_dir="${HOME}/tools/act"
    # Shown as is in the messages, so the command can be copied for any user.
    # shellcheck disable=SC2016
    local build_dir_shown='${HOME}/tools/act'

    if ! command -v docker >/dev/null 2>&1; then
        printf '\e[31mError: docker is not installed or not in your PATH.\e[0m\n' >&2
        return 1
    fi

    if ! docker image inspect "${image}" >/dev/null 2>&1; then
        printf '\e[31mError: the Docker image "%s" does not exist on this machine.\e[0m\n\n' "${image}" >&2
        printf 'How to continue:\n' >&2
        if [[ -f "${build_dir}/Dockerfile" ]]; then
            printf '  1. docker build -t %s "%s"\n' "${image}" "${build_dir_shown}" >&2
            printf '  2. Run your act command again.\n' >&2
        else
            printf '  1. Get the Dockerfile from https://www.avonture.be/blog/act-github-actions-locally\n' >&2
            printf '     and save it as %s/Dockerfile\n' "${build_dir_shown}" >&2
            printf '  2. docker build -t %s "%s"\n' "${image}" "${build_dir_shown}" >&2
            printf '  3. Run your act command again.\n' >&2
        fi
        return 1
    fi

    # -t only when both ends are a terminal, so piping the output still works.
    local tty_flags="-i"
    [[ -t 0 && -t 1 ]] && tty_flags="-it"

    # act drives the Docker daemon through its socket, which is root-equivalent
    # anyway: the container runs as root, with only the capability to read
    # every file of the project (a .secrets file is often chmod 600).
    # The act-cache volume keeps the downloaded actions between two runs.
    # --network host: the jobs must reach the cache and artifact servers
    # that act opens in this container.
    docker run --rm "${tty_flags}" \
        --network host \
        -v /var/run/docker.sock:/var/run/docker.sock \
        -v "${PWD}:/workspace" \
        -w /workspace \
        -v act-cache:/root/.cache \
        --read-only \
        --tmpfs /tmp \
        --cap-drop ALL \
        --cap-add DAC_READ_SEARCH \
        --security-opt no-new-privileges:true \
        "${image}" "$@"
}
