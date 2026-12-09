# Source this before a release build: `source scripts/clean-paths.sh`
#
# Rust writes the full path of each source file into the program (panic messages and the like), so a build
# made on your own computer carries your user name and folders. This rewrites those paths to neutral ones
# before the build starts. Builds made by GitHub Actions don't need it.

_life_remap() { # _life_remap <folder> <replacement>
  local p="$1"
  [ -n "$p" ] || return 0
  command -v cygpath >/dev/null 2>&1 && p="$(cygpath -w "$p")"
  printf -- '--remap-path-prefix=%s=%s\x1f' "$p" "$2"
}

# most general first, most specific last
CARGO_ENCODED_RUSTFLAGS="$(
  _life_remap "$HOME" /home
  _life_remap "${RUSTUP_HOME:-$HOME/.rustup}" /rustup
  _life_remap "${CARGO_HOME:-$HOME/.cargo}" /cargo
  _life_remap "$(pwd)" /life
)"
CARGO_ENCODED_RUSTFLAGS="${CARGO_ENCODED_RUSTFLAGS%$'\x1f'}"
export CARGO_ENCODED_RUSTFLAGS
unset -f _life_remap
