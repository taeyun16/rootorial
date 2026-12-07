// A read-only disk for the unkernel SDK that reads the lab image from fixed-size parts.
//
// Cloudflare's static assets do not answer HTTP Range requests, so the SDK's own HTTP disk (which
// requires 206 responses) cannot read a single large file there. scripts/ensure-linux-image.mjs
// splits the image into parts and writes a manifest with each part's SHA-256; this fetches a part the
// first time the guest reads from it, checks it, and keeps it for the rest of the session.

export type ImageManifest = {
  tag: string;
  size: number;
  sha256: string;
  partSize: number;
  parts: string[];
};

type PartFetch = (url: string) => Promise<ArrayBuffer>;

const hex = (bytes: ArrayBuffer) => Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");

export class ChunkedImageDisk {
  readonly readOnly = true;
  /** F_RO: the guest may never write this disk. */
  readonly flags = 1;
  readonly size: number;
  readonly #manifest: ImageManifest;
  readonly #baseUrl: string;
  readonly #fetchPart: PartFetch;
  readonly #parts = new Map<number, Promise<Uint8Array>>();
  /** Parts fetched so far, for the progress line. */
  fetchedParts = 0;
  fetchedBytes = 0;

  constructor(manifest: ImageManifest, baseUrl: string, fetchPart: PartFetch = defaultFetch) {
    if (manifest.size % 512 !== 0) throw new Error(`image size ${manifest.size} is not a multiple of 512`);
    if (manifest.parts.length !== Math.ceil(manifest.size / manifest.partSize)) {
      throw new Error(`manifest lists ${manifest.parts.length} parts for ${manifest.size} bytes`);
    }
    this.size = manifest.size;
    this.#manifest = manifest;
    this.#baseUrl = baseUrl.replace(/\/*$/, "/");
    this.#fetchPart = fetchPart;
  }

  static async open(baseUrl: string, expectedSha256: string, fetchPart: PartFetch = defaultFetch) {
    const manifestUrl = `${baseUrl.replace(/\/*$/, "/")}manifest.json`;
    const manifest = JSON.parse(new TextDecoder().decode(await fetchPart(manifestUrl))) as ImageManifest;
    if (manifest.sha256 !== expectedSha256) {
      throw new Error(`${manifestUrl} describes image ${manifest.sha256.slice(0, 12)}, expected ${expectedSha256.slice(0, 12)}`);
    }
    return new ChunkedImageDisk(manifest, baseUrl, fetchPart);
  }

  #part(index: number): Promise<Uint8Array> {
    let pending = this.#parts.get(index);
    if (!pending) {
      const url = `${this.#baseUrl}${String(index).padStart(3, "0")}.part`;
      pending = (async () => {
        const buffer = await this.#fetchPart(url);
        const start = index * this.#manifest.partSize;
        const expectedLength = Math.min(this.#manifest.partSize, this.size - start);
        if (buffer.byteLength !== expectedLength) throw new Error(`${url}: ${buffer.byteLength} bytes, expected ${expectedLength}`);
        const digest = hex(await crypto.subtle.digest("SHA-256", buffer));
        if (digest !== this.#manifest.parts[index]) throw new Error(`${url}: checksum mismatch`);
        this.fetchedParts += 1;
        this.fetchedBytes += buffer.byteLength;
        return new Uint8Array(buffer);
      })();
      // A failed fetch is retried on the next read instead of failing the disk for good.
      pending.catch(() => this.#parts.delete(index));
      this.#parts.set(index, pending);
    }
    return pending;
  }

  async read(off: number, views: Uint8Array[]): Promise<void> {
    let position = off;
    for (const view of views) {
      let filled = 0;
      while (filled < view.byteLength) {
        if (position >= this.size) {
          view.fill(0, filled);
          break;
        }
        const index = Math.floor(position / this.#manifest.partSize);
        const part = await this.#part(index);
        const within = position - index * this.#manifest.partSize;
        const count = Math.min(view.byteLength - filled, part.byteLength - within);
        view.set(part.subarray(within, within + count), filled);
        filled += count;
        position += count;
      }
    }
  }

  write(): never {
    throw new Error("the lab image is read-only");
  }
}

async function defaultFetch(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.arrayBuffer();
}
