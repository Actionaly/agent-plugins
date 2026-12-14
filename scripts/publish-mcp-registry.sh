#!/usr/bin/env bash
# Publishes plugins/<plugin>/server.json to the official MCP Registry
# (https://registry.modelcontextprotocol.io/). The com.actionaly namespace is
# proven with an Ed25519 key whose public half sits in a TXT record on the
# actionaly.com apex: "v=MCPv1; k=ed25519; p=<base64 public key>".
set -euo pipefail

REGISTRY_URL="https://registry.modelcontextprotocol.io"
MCP_PUBLISHER_VERSION="${MCP_PUBLISHER_VERSION:-v1.8.30}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

usage() {
  cat <<'EOF'
Usage:
  scripts/publish-mcp-registry.sh --keygen KEY_FILE
      Create an Ed25519 key in KEY_FILE (must not exist) and print the DNS TXT
      record to add on the actionaly.com apex. Keep KEY_FILE out of the repo.
  scripts/publish-mcp-registry.sh --txt-record
      Print the TXT record for MCP_REGISTRY_KEY_FILE and check that DNS serves it.
  scripts/publish-mcp-registry.sh [--dry-run] [--yes] [--plugin NAME]
      Check the manifests, validate plugins/NAME/server.json with mcp-publisher,
      then log in with the DNS key and publish it. NAME defaults to actionaly.
      --dry-run stops after validation, before login. --yes skips the prompt.

Environment:
  MCP_REGISTRY_KEY_FILE  Ed25519 private key (PEM) whose public key is in DNS.
                         Required for --txt-record and to publish.
  MCP_PUBLISHER_VERSION  mcp-publisher release to download (default v1.8.30).
  MCP_PUBLISHER_BIN      Use this mcp-publisher binary instead of downloading one.
EOF
}

die() { echo "error: $*" >&2; exit 1; }
json_field() { node -e 'const v=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))[process.argv[2]];if(v===undefined)process.exit(1);console.log(v)' "$1" "$2"; }
# com.actionaly/actionaly -> actionaly.com
namespace_domain() { echo "${1%%/*}" | awk -F. '{for(i=NF;i>0;i--) printf "%s%s", $i, (i>1 ? "." : "")}'; }
public_key_b64() { openssl pkey -in "$1" -pubout -outform DER | tail -c 32 | base64; }
private_key_hex() { openssl pkey -in "$1" -noout -text | grep -A3 'priv:' | tail -n +2 | tr -d ' :\n'; }
txt_record() { echo "v=MCPv1; k=ed25519; p=$(public_key_b64 "$1")"; }

require_key_file() {
  [[ -n "${MCP_REGISTRY_KEY_FILE:-}" ]] || die "set MCP_REGISTRY_KEY_FILE to the Ed25519 private key (PEM)"
  [[ -r "$MCP_REGISTRY_KEY_FILE" ]] || die "cannot read MCP_REGISTRY_KEY_FILE=$MCP_REGISTRY_KEY_FILE"
  openssl pkey -in "$MCP_REGISTRY_KEY_FILE" -noout -text 2>/dev/null | grep -q '^ED25519 Private-Key' \
    || die "$MCP_REGISTRY_KEY_FILE is not an Ed25519 private key"
}

# Fails unless the domain's apex TXT records include the key's public half.
check_dns() {
  local domain="$1" key_file="$2" pub records
  pub="$(public_key_b64 "$key_file")"
  if ! command -v dig >/dev/null; then
    echo "warning: dig not found, not checking the TXT record on $domain" >&2
    return 0
  fi
  records="$(dig +short TXT "$domain" 2>/dev/null)" || die "DNS: could not query TXT records for $domain"
  if grep -qF "p=${pub}" <<<"$records"; then
    echo "DNS: $domain serves the TXT record for this key."
  else
    die "DNS: no TXT record on $domain matches this key. Expected:
  $domain. IN TXT \"$(txt_record "$key_file")\""
  fi
}

registry_version_status() { # prints the HTTP status for name@version, 000 if unreachable
  curl -sS -o /dev/null -w '%{http_code}' \
    "$REGISTRY_URL/v0.1/servers/${1//\//%2F}/versions/$2" || true
}

# Downloads the pinned mcp-publisher into $1 and checks it against the
# release's checksum file. Prints the binary path.
fetch_publisher() {
  local dir="$1" os arch archive base sums
  os="$(uname -s | tr '[:upper:]' '[:lower:]')"
  arch="$(uname -m | sed 's/x86_64/amd64/;s/aarch64/arm64/')"
  archive="mcp-publisher_${os}_${arch}.tar.gz"
  base="https://github.com/modelcontextprotocol/registry/releases/download/${MCP_PUBLISHER_VERSION}"
  sums="registry_${MCP_PUBLISHER_VERSION#v}_checksums.txt"
  echo "Downloading mcp-publisher $MCP_PUBLISHER_VERSION ($os/$arch)" >&2
  curl -fsSL -o "$dir/$archive" "$base/$archive"
  curl -fsSL -o "$dir/$sums" "$base/$sums"
  (cd "$dir" && grep " ${archive}\$" "$sums" | sha256sum -c --quiet -) >&2 \
    || die "checksum mismatch for $archive"
  tar xzf "$dir/$archive" -C "$dir" mcp-publisher
  echo "$dir/mcp-publisher"
}

# --- arguments ---------------------------------------------------------------
mode=publish dry_run=false assume_yes=false plugin=actionaly keygen_file=
while [[ $# -gt 0 ]]; do
  case "$1" in
    --keygen) mode=keygen; keygen_file="${2:-}"; [[ -n "$keygen_file" ]] || die "--keygen needs a file path"; shift ;;
    --txt-record) mode=txt ;;
    --dry-run) dry_run=true ;;
    --yes) assume_yes=true ;;
    --plugin) plugin="${2:-}"; [[ -n "$plugin" ]] || die "--plugin needs a name"; shift ;;
    -h|--help) usage; exit 0 ;;
    *) usage >&2; exit 2 ;;
  esac
  shift
done

command -v openssl >/dev/null || die "openssl is required"
openssl version | grep -qE '^OpenSSL ([3-9]|[1-9][0-9])\.' || die "OpenSSL 3.0 or later is required for Ed25519 ($(openssl version))"

plugin_dir="$ROOT/plugins/$plugin"
server_json="$plugin_dir/server.json"
[[ -f "$server_json" ]] || die "missing $server_json"
command -v node >/dev/null || die "node is required"
name="$(json_field "$server_json" name)" || die "server.json has no name"
version="$(json_field "$server_json" version)" || die "server.json has no version"
domain="$(namespace_domain "$name")"

case "$mode" in
  keygen)
    [[ -e "$keygen_file" ]] && die "$keygen_file already exists, not overwriting it"
    (umask 077 && openssl genpkey -algorithm Ed25519 -out "$keygen_file")
    case "$(cd "$(dirname "$keygen_file")" && pwd)/" in
      "$ROOT"/*) echo "warning: $keygen_file is inside the repo. It is git-ignored, but keep it in a password manager or secret store." >&2 ;;
    esac
    echo "Created $keygen_file. Add this TXT record on the $domain apex (not a subdomain):"
    echo "  $domain. IN TXT \"$(txt_record "$keygen_file")\""
    exit 0
    ;;
  txt)
    require_key_file
    echo "  $domain. IN TXT \"$(txt_record "$MCP_REGISTRY_KEY_FILE")\""
    check_dns "$domain" "$MCP_REGISTRY_KEY_FILE"
    exit 0
    ;;
esac

# --- publish -----------------------------------------------------------------
node "$ROOT/scripts/check-manifests.mjs"

if [[ -n "$(git -C "$ROOT" status --porcelain -- "plugins/$plugin")" ]]; then
  echo "warning: plugins/$plugin has uncommitted changes; the published entry will not match the repo." >&2
fi

status="$(registry_version_status "$name" "$version")"
case "$status" in
  200) die "$name $version is already in the registry. Published versions are immutable: bump the version in every manifest first." ;;
  404) echo "Registry: $name $version is not published yet." ;;
  *) echo "warning: could not check the registry for $name $version (HTTP $status)" >&2 ;;
esac

if ! $dry_run; then
  require_key_file
  check_dns "$domain" "$MCP_REGISTRY_KEY_FILE"
fi

tmp="$(mktemp -d)"
logged_in=false
cleanup() {
  if $logged_in; then "$publisher" logout >/dev/null 2>&1 || true; fi
  rm -rf "$tmp"
}
trap cleanup EXIT

if [[ -n "${MCP_PUBLISHER_BIN:-}" ]]; then
  publisher="$MCP_PUBLISHER_BIN"
else
  publisher="$(fetch_publisher "$tmp")"
fi

(cd "$plugin_dir" && "$publisher" validate)

if $dry_run; then
  echo "Dry run: $name $version is valid. Not logging in or publishing."
  exit 0
fi

if ! $assume_yes; then
  read -r -p "Publish $name $version to the public MCP Registry? Published versions cannot be edited or removed. [y/N] " answer
  [[ "$answer" == [yY] ]] || die "not published"
fi

private_key="$(private_key_hex "$MCP_REGISTRY_KEY_FILE")"
[[ "$private_key" =~ ^[0-9a-f]{64}$ ]] || die "could not read the private key from $MCP_REGISTRY_KEY_FILE"
"$publisher" login dns --domain "$domain" --private-key "$private_key"
logged_in=true
unset private_key

(cd "$plugin_dir" && "$publisher" publish)

status="$(registry_version_status "$name" "$version")"
if [[ "$status" == 200 ]]; then
  echo "Published: $REGISTRY_URL/v0.1/servers/${name//\//%2F}/versions/$version"
else
  echo "warning: publish finished but the registry returned HTTP $status for $name $version; check again in a minute." >&2
fi
