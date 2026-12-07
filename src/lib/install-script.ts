// Builds https://kelou.org/install.sh. The build pins the newest release and
// its SHA-256, read from the release's .sha256 file, so the script checks the
// download against a hash that came from this site, not only from GitHub.

import { REPO } from "./changelog";

const SHA256 = /^[0-9a-f]{64}$/;

export async function loadChecksum(version: string): Promise<string> {
  const url = `${REPO}/releases/download/v${version}/kelou-${version}-x86_64-linux.tar.gz.sha256`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Fetching ${url} failed: ${response.status} ${response.statusText}`);
  const hash = (await response.text()).trim().split(/\s+/)[0];
  if (!SHA256.test(hash)) throw new Error(`${url} does not hold a SHA-256: ${hash}`);
  return hash;
}

export function renderInstallScript(version: string, sha256: string): string {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`bad version: ${version}`);
  if (!SHA256.test(sha256)) throw new Error(`bad SHA-256: ${sha256}`);
  return `#!/bin/sh
# Installs Kelou on x86_64 Linux: downloads the release tarball, checks its
# SHA-256, and copies the kelou binary to ~/.local/bin.
# Usage: curl -fsSL https://kelou.org/install.sh | sh
#        curl -fsSL https://kelou.org/install.sh | sh -s -- --bin-dir /usr/local/bin
# Source: https://github.com/nuggocto/kelou-site/blob/shrek/src/lib/install-script.ts
set -eu

PINNED_VERSION='${version}'
PINNED_SHA256='${sha256}'
REPO='nuggocto/kelou'

usage() {
	cat <<'EOF'
Usage: install.sh [--version X.Y.Z] [--bin-dir DIR] [--help]

Install Kelou on x86_64 Linux.
  --version X.Y.Z  Install that release (default: ${version})
  --bin-dir DIR    Install directory, an absolute path (default: $HOME/.local/bin)
  --help           Show this help
EOF
}

fail() {
	printf 'error: %s\\n' "$1" >&2
	exit 1
}

# Everything runs from main, called on the last line, so a download cut off
# part way through runs nothing.
main() {
	version="$PINNED_VERSION"
	bin_dir=""

	while [ "$#" -gt 0 ]; do
		case "$1" in
			--help|-h) usage; exit 0 ;;
			--version) [ "$#" -ge 2 ] || { usage >&2; exit 2; }; version="$2"; shift 2 ;;
			--version=*) version="\${1#--version=}"; shift ;;
			--bin-dir) [ "$#" -ge 2 ] || { usage >&2; exit 2; }; bin_dir="$2"; shift 2 ;;
			--bin-dir=*) bin_dir="\${1#--bin-dir=}"; shift ;;
			*) usage >&2; exit 2 ;;
		esac
	done

	version="\${version#v}"
	case "$version" in
		*[!0-9.]*|.*|*.|*..*|"") fail "invalid version: $version (expected X.Y.Z)" ;;
	esac
	printf '%s\\n' "$version" | grep -Eq '^[0-9]+\\.[0-9]+\\.[0-9]+$' || fail "invalid version: $version (expected X.Y.Z)"

	if [ -z "$bin_dir" ]; then
		[ -n "\${HOME:-}" ] || fail "HOME is not set; pass --bin-dir DIR"
		bin_dir="$HOME/.local/bin"
	fi
	case "$bin_dir" in
		/*) ;;
		*) fail "--bin-dir must be an absolute path: $bin_dir" ;;
	esac

	[ "$(uname -s)" = Linux ] || fail "Kelou runs on Linux only"
	case "$(uname -m)" in
		x86_64|amd64) ;;
		*) fail "release binaries are x86_64 only; build from source instead: https://github.com/\${REPO}#from-source" ;;
	esac

	# The binary links against glibc 2.35 or newer and the system SQLite.
	libc=$(getconf GNU_LIBC_VERSION 2>/dev/null || true)
	case "$libc" in
		glibc\\ *) ;;
		*) fail "Kelou needs glibc 2.35 or newer; this system has none (musl?). Build from source instead: https://github.com/\${REPO}#from-source" ;;
	esac
	libc_version="\${libc#glibc }"
	libc_major="\${libc_version%%.*}"
	libc_minor="\${libc_version#*.}"
	libc_minor="\${libc_minor%%.*}"
	if [ "$libc_major" -lt 2 ] || { [ "$libc_major" -eq 2 ] && [ "$libc_minor" -lt 35 ]; }; then
		fail "Kelou needs glibc 2.35 or newer; this system has $libc_version"
	fi

	for tool in curl tar gzip; do
		command -v "$tool" >/dev/null 2>&1 || fail "$tool is required"
	done

	name="kelou-\${version}-x86_64-linux"
	base_url="https://github.com/\${REPO}/releases/download/v\${version}"

	tmp_dir=""
	staged=""
	cleanup() {
		if [ -n "$staged" ]; then rm -f "$staged"; staged=""; fi
		if [ -n "$tmp_dir" ]; then rm -rf "$tmp_dir"; tmp_dir=""; fi
	}
	trap cleanup EXIT
	trap 'exit 129' HUP
	trap 'exit 130' INT
	trap 'exit 143' TERM

	tmp_dir=$(mktemp -d) || fail "could not create a temporary directory"

	download() {
		curl --fail --silent --show-error --location --proto '=https' --tlsv1.2 -o "$2" "$1" ||
			fail "could not download $1"
	}

	printf 'Downloading Kelou %s\\n' "$version"
	download "\${base_url}/\${name}.tar.gz" "\${tmp_dir}/\${name}.tar.gz"

	if [ "$version" = "$PINNED_VERSION" ]; then
		want="$PINNED_SHA256"
	else
		download "\${base_url}/\${name}.tar.gz.sha256" "\${tmp_dir}/sha256"
		read -r want _ < "\${tmp_dir}/sha256" || fail "could not read the checksum for $name"
	fi
	printf '%s\\n' "$want" | grep -Eq '^[0-9a-f]{64}$' || fail "no valid checksum for $name"

	if command -v sha256sum >/dev/null 2>&1; then
		got=$(sha256sum < "\${tmp_dir}/\${name}.tar.gz")
	elif command -v shasum >/dev/null 2>&1; then
		got=$(shasum -a 256 < "\${tmp_dir}/\${name}.tar.gz")
	else
		fail "sha256sum or shasum is required to check the download"
	fi
	got="\${got%% *}"
	[ "$want" = "$got" ] || fail "checksum mismatch for $name.tar.gz: expected $want, got $got"

	tar -xzf "\${tmp_dir}/\${name}.tar.gz" -C "$tmp_dir" || fail "could not unpack $name.tar.gz"
	binary="\${tmp_dir}/\${name}/kelou"
	[ -f "$binary" ] || fail "$name.tar.gz holds no kelou binary"

	# A missing libsqlite3 is the usual reason the binary won't start.
	if ! got_version=$("$binary" --version 2>/dev/null); then
		if ldd "$binary" 2>/dev/null | grep -q 'libsqlite3.*not found'; then
			fail "Kelou needs SQLite. Install it, then run this again:
  Debian, Ubuntu:  sudo apt install libsqlite3-0
  Fedora:          sudo dnf install sqlite-libs
  openSUSE:        sudo zypper install libsqlite3-0
  Arch:            sudo pacman -S sqlite"
		fi
		fail "the downloaded kelou does not run on this system"
	fi
	case "$got_version" in
		"kelou $version "*|"kelou $version") ;;
		*) fail "unexpected version output: $got_version" ;;
	esac

	mkdir -p "$bin_dir" || fail "could not create $bin_dir"
	target="\${bin_dir}/kelou"
	if [ -L "$target" ] || { [ -e "$target" ] && [ ! -f "$target" ]; }; then
		fail "$target exists and is not a regular file"
	fi
	staged=$(mktemp "\${bin_dir}/.kelou.tmp.XXXXXX") || fail "could not write to $bin_dir"
	cp "$binary" "$staged" || fail "could not copy kelou into $bin_dir"
	chmod 755 "$staged" || fail "could not make $staged executable"
	mv -f "$staged" "$target" || fail "could not move kelou to $target"
	staged=""

	printf 'Installed %s to %s\\n' "$got_version" "$target"
	# The $PATH in the hint is meant literally, for the user to paste.
	# shellcheck disable=SC2016
	case ":\${PATH:-}:" in
		*":\${bin_dir}:"*) ;;
		*) printf 'Add it to your PATH: export PATH="%s:$PATH"\\n' "$bin_dir" ;;
	esac
	printf 'Run kelou to start. To show the timer in Waybar, see https://github.com/%s#bar\\n' "$REPO"
}

main "$@"
`;
}
