#!/usr/bin/env node
// Puts the pinned networking lab image (src/features/linux-runtime/network-image.json) into
// public/linux/rootorial-net-<sha256 prefix>/ as 1 MiB parts plus a manifest of their SHA-256.
//
// Why parts: Cloudflare's static assets ignore HTTP Range requests (checked on rootorial.com on
// 2026-12-07: `Range: bytes=0-9` returned 200 with the whole file), and the kernel reads its disk
// lazily. The browser fetches only the parts the guest touches and checks each one
// (src/components/linux/chunked-image-disk.ts).
//
// The image is built and verified by .github/workflows/linux-image.yml and published as a GitHub
// release. This script downloads it (17.5 MB) and refuses anything whose size or SHA-256 differs.
//
//   ROOTORIAL_LINUX_IMAGE_FILE=<path>   use a local file instead of downloading (still checked)
//   --check                             only verify what is there; never download
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const PART_SIZE = 1024 * 1024;

const root = fileURLToPath(new URL("..", import.meta.url));
const pin = JSON.parse(await readFile(join(root, "src/features/linux-runtime/network-image.json"), "utf8"));
const publicDir = join(root, "public/linux");
const targetName = `rootorial-net-${pin.sha256.slice(0, 12)}`;
const target = join(publicDir, targetName);
const checkOnly = process.argv.includes("--check");

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const partName = (index) => `${String(index).padStart(3, "0")}.part`;

async function prepared() {
  try {
    const manifest = JSON.parse(await readFile(join(target, "manifest.json"), "utf8"));
    if (manifest.sha256 !== pin.sha256 || manifest.size !== pin.size || manifest.partSize !== PART_SIZE) return false;
    for (const [index, expected] of manifest.parts.entries()) {
      if (sha256(await readFile(join(target, partName(index)))) !== expected) return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function obtain() {
  const local = process.env.ROOTORIAL_LINUX_IMAGE_FILE;
  if (local) return { bytes: new Uint8Array(await readFile(local)), source: local };
  const url = `https://github.com/${pin.repository}/releases/download/${pin.tag}/${pin.file}`;
  const response = await fetch(url, { redirect: "follow" });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return { bytes: new Uint8Array(await response.arrayBuffer()), source: url };
}

if (await prepared()) {
  console.log(`Linux lab image ready: public/linux/${targetName}/`);
  process.exit(0);
}
if (checkOnly) {
  console.error(`Linux lab image missing or damaged: public/linux/${targetName}/. Run: npm run linux:ensure`);
  process.exit(1);
}

try {
  const { bytes, source } = await obtain();
  if (bytes.byteLength !== pin.size) throw new Error(`${source}: size ${bytes.byteLength}, expected ${pin.size}`);
  const actual = sha256(bytes);
  if (actual !== pin.sha256) throw new Error(`${source}: sha256 ${actual}, expected ${pin.sha256}`);

  await mkdir(publicDir, { recursive: true });
  // Earlier pins must not be deployed alongside the current one.
  for (const name of await readdir(publicDir)) {
    if (name.startsWith("rootorial-net-")) await rm(join(publicDir, name), { recursive: true, force: true });
  }
  const staging = `${target}.partial`;
  await mkdir(staging);
  const parts = [];
  for (let offset = 0, index = 0; offset < bytes.byteLength; offset += PART_SIZE, index += 1) {
    const part = bytes.subarray(offset, Math.min(offset + PART_SIZE, bytes.byteLength));
    parts.push(sha256(part));
    await writeFile(join(staging, partName(index)), part);
  }
  const manifest = { tag: pin.tag, size: pin.size, sha256: pin.sha256, partSize: PART_SIZE, parts };
  await writeFile(join(staging, "manifest.json"), `${JSON.stringify(manifest, null, 1)}\n`);
  await rename(staging, target);
  console.log(`Linux lab image ${pin.tag}: ${parts.length} parts of ${PART_SIZE} bytes -> public/linux/${targetName}/`);
} catch (error) {
  console.error(`Could not prepare the Linux lab image: ${error.message}`);
  console.error(`Download ${pin.tag}/${pin.file} from GitHub releases and run again with ROOTORIAL_LINUX_IMAGE_FILE=<path>.`);
  process.exit(1);
}
