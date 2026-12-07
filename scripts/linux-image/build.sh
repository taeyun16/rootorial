#!/usr/bin/env bash
# Builds the guest image for the networking lessons: the stock unkernel Alpine image plus the
# packages in packages.txt (iproute2, nftables, ...). Runs the file-system work inside an Alpine
# container so the erofs tools match what the image was made with (zstd) and files keep their owners.
#
#   scripts/linux-image/build.sh <output-dir>
#
# Needs: docker, curl, node (to read the pinned unkernel version from package.json).
set -euo pipefail

out="${1:?usage: build.sh <output-dir>}"
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
version="$(node -p "require('$repo/package.json').dependencies.unkernel")"
alpine_tag="3.24"
base_url="https://github.com/pithings/unkernel/releases/download/v${version}"

mkdir -p "$out"
work="$(mktemp -d)"
cleanup() { sudo umount "$work/stock" 2>/dev/null || true; sudo rm -rf "$work"; }
trap cleanup EXIT

echo "unkernel ${version}: fetching the stock Alpine image"
curl -fsSL "${base_url}/distros.json" -o "$work/distros.json"
curl -fsSL "${base_url}/alpine.erofs" -o "$work/alpine.erofs"
expected="$(node -e "const d=require('$work/distros.json').distros.find(x=>x.name==='alpine');process.stdout.write(d.sha256)")"
actual="$(sha256sum "$work/alpine.erofs" | cut -d' ' -f1)"
if [ "$expected" != "$actual" ]; then
  echo "stock image checksum mismatch: expected $expected, got $actual" >&2
  exit 1
fi

packages="$(grep -v '^\s*#' "$here/packages.txt" | grep -v '^\s*$' | tr '\n' ' ')"
echo "adding: $packages"

# The image is written uncompressed. The guest kernel cannot map the multi-page buffers lz4 needs
# ("vmap: cannot map 4 non-contiguous pages"), and Alpine's mkfs.erofs has no zstd. The browser reads
# the image lazily with range requests, so only the blocks a lesson touches are downloaded.
# Unpack with the kernel's own erofs driver: the stock image uses zstd fragments that the packaged
# erofs-utils cannot always read back. Ownership and modes are kept with cp -a.
mkdir -p "$work/stock" "$work/root"
sudo mount -t erofs -o loop,ro "$work/alpine.erofs" "$work/stock"
sudo cp -a "$work/stock/." "$work/root/"
sudo umount "$work/stock"
sudo test -x "$work/root/bin/sh"

docker run --rm -i \
  -v "$work:/work" \
  -e PACKAGES="$packages" \
  "alpine:${alpine_tag}" sh -euxc '
    apk add --no-cache erofs-utils >/dev/null
    # The guest is aarch64; this container is not. Install without running package scripts.
    mkdir -p /work/root/etc/apk/keys
    cp -n /usr/share/apk/keys/aarch64/* /work/root/etc/apk/keys/ 2>/dev/null || true
    test -s /work/root/etc/apk/repositories || cp /etc/apk/repositories /work/root/etc/apk/repositories
    cat /work/root/etc/apk/repositories
    apk --root /work/root --arch aarch64 --no-scripts --no-cache add $PACKAGES
    rm -rf /work/root/var/cache/apk/* /work/root/lib/apk/db/lock
    # A name the SDK uses to keep changes apart from the stock image on a data disk.
    echo rootorialnet > /work/root/usr/lib/kw-distro
    mkfs.erofs -L kwroot \
      -T 1767225600 -U 6e657477-6f72-6b2d-6c61-62726f6f7430 \
      /work/rootorial-net.erofs /work/root
    dump.erofs -s /work/rootorial-net.erofs
    chmod 644 /work/rootorial-net.erofs
  '

cp "$work/rootorial-net.erofs" "$out/rootorial-net.erofs"
( cd "$out" && sha256sum rootorial-net.erofs | tee rootorial-net.erofs.sha256 )
ls -l "$out/rootorial-net.erofs"
