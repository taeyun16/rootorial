import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { ChunkedImageDisk } from "../src/components/linux/chunked-image-disk.ts";

// A 5 KiB image in 2 KiB parts: the last part is short, and reads cross part boundaries.
const PART = 2048;
const image = new Uint8Array(5 * 1024).map((_, index) => (index * 7 + 3) % 251);
const parts = [];
for (let offset = 0; offset < image.length; offset += PART) parts.push(image.slice(offset, offset + PART));
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const manifest = { tag: "t", size: image.length, sha256: sha(image), partSize: PART, parts: parts.map(sha) };

function server(overrides = {}) {
  const requests = [];
  const fetchPart = async (url) => {
    requests.push(url);
    if (url.endsWith("manifest.json")) return new TextEncoder().encode(JSON.stringify(manifest)).buffer;
    const index = Number(url.match(/(\d+)\.part$/)[1]);
    if (overrides[index]) return overrides[index](index);
    return parts[index].slice().buffer;
  };
  return { requests, fetchPart };
}

test("reads across part boundaries and fetches each part once", async () => {
  const { requests, fetchPart } = server();
  const disk = await ChunkedImageDisk.open("/linux/img", manifest.sha256, fetchPart);
  const a = new Uint8Array(1000);
  const b = new Uint8Array(3000);
  await disk.read(1500, [a, b]);
  assert.deepEqual(a, image.subarray(1500, 2500));
  // The read runs 380 bytes past the end of the image; those bytes read as zero.
  const expectedB = new Uint8Array(3000);
  expectedB.set(image.subarray(2500));
  assert.deepEqual(b, expectedB);
  await disk.read(0, [new Uint8Array(512)]);
  assert.deepEqual(requests, ["/linux/img/manifest.json", "/linux/img/000.part", "/linux/img/001.part", "/linux/img/002.part"]);
  assert.equal(disk.size, 5120);
  assert.equal(disk.readOnly, true);
  assert.throws(() => disk.write());
});

test("refuses a part whose checksum does not match, and retries it on the next read", async () => {
  let attempts = 0;
  const { fetchPart } = server({
    1: (index) => {
      attempts += 1;
      const bytes = parts[index].slice();
      if (attempts === 1) bytes[0] ^= 0xff;
      return bytes.buffer;
    },
  });
  const disk = await ChunkedImageDisk.open("/linux/img/", manifest.sha256, fetchPart);
  await assert.rejects(disk.read(PART, [new Uint8Array(16)]), /checksum mismatch/);
  const view = new Uint8Array(16);
  await disk.read(PART, [view]);
  assert.deepEqual(view, image.subarray(PART, PART + 16));
  assert.equal(attempts, 2);
});

test("refuses a manifest for a different image", async () => {
  const { fetchPart } = server();
  await assert.rejects(ChunkedImageDisk.open("/linux/img", "0".repeat(64), fetchPart), /expected 000000000000/);
});
