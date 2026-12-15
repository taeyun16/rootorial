import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve as resolvePath } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO_ROOT = fileURLToPath(new URL("../", import.meta.url));
const VIRTUAL_PREFIX = "rootorial-test:";
const VIRTUAL_SPECIFIERS = new Set([
  "cloudflare:workers",
  "@clerk/tanstack-react-start/server",
  "@tanstack/react-start",
  "@tanstack/react-start/server",
]);

function resolveExtensionless(basePath) {
  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    join(basePath, "index.ts"),
    join(basePath, "index.tsx"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

const VIRTUAL_MODULES = {
  "cloudflare:workers": `
    export const env = new Proxy({}, {
      get(_target, prop) {
        return globalThis.__ROOTORIAL_SERVER_TEST__?.env?.[prop];
      },
      has(_target, prop) {
        const store = globalThis.__ROOTORIAL_SERVER_TEST__?.env;
        return Boolean(store && prop in store);
      },
      ownKeys() {
        return Reflect.ownKeys(globalThis.__ROOTORIAL_SERVER_TEST__?.env ?? {});
      },
      getOwnPropertyDescriptor(_target, prop) {
        const store = globalThis.__ROOTORIAL_SERVER_TEST__?.env;
        if (!store || !(prop in store)) return undefined;
        return { configurable: true, enumerable: true, value: store[prop] };
      },
    });
    export class DurableObject {
      constructor(ctx, workerEnv) {
        this.ctx = ctx;
        this.env = workerEnv;
      }
    }
  `,
  "@clerk/tanstack-react-start/server": `
    export async function auth() {
      const state = globalThis.__ROOTORIAL_SERVER_TEST__;
      if (state?.authThrows) {
        throw new Error("Clerk disabled");
      }
      return { userId: state?.authUserId ?? null };
    }
    export function clerkClient() {
      return {
        users: {
          async getUser(userId) {
            const custom = globalThis.__ROOTORIAL_SERVER_TEST__?.clerkUsers?.get(userId);
            if (custom) return custom;
            return {
              firstName: "Learner",
              lastName: userId,
              username: userId,
              imageUrl: null,
              privateMetadata: {},
            };
          },
        },
      };
    }
  `,
  "@tanstack/react-start": `
    export function createServerFn(options = { method: "GET" }) {
      let validate = (value) => value;
      const builder = {
        validator(fn) {
          validate = fn;
          return builder;
        },
        handler(fn) {
          const runner = async (input) => {
            const raw = input && typeof input === "object" && "data" in input ? input.data : input;
            const data = await validate(raw);
            return fn({ data });
          };
          runner.method = options?.method ?? "GET";
          return runner;
        },
      };
      return builder;
    }
  `,
  "@tanstack/react-start/server": `
    export function setResponseHeader(name, value) {
      globalThis.__ROOTORIAL_SERVER_TEST__?.headers?.set(String(name).toLowerCase(), String(value));
    }
    export function getRequestHost() {
      return globalThis.__ROOTORIAL_SERVER_TEST__?.host ?? "rootorial.com";
    }
  `,
};

export async function resolve(specifier, context, nextResolve) {
  if (VIRTUAL_SPECIFIERS.has(specifier)) {
    return {
      shortCircuit: true,
      url: `${VIRTUAL_PREFIX}${specifier}`,
    };
  }

  if (context.parentURL?.startsWith("file://")) {
    const parentPath = fileURLToPath(context.parentURL);
    const inRepoCode = parentPath.startsWith(join(REPO_ROOT, "src")) || parentPath.startsWith(join(REPO_ROOT, "db"));
    if (inRepoCode && (specifier.startsWith(".") || specifier.startsWith("@/"))) {
      const target = specifier.startsWith("@/")
        ? join(REPO_ROOT, specifier.slice(2))
        : resolvePath(dirname(parentPath), specifier);
      const found = resolveExtensionless(target);
      if (found) {
        return {
          shortCircuit: true,
          url: pathToFileURL(found).href,
        };
      }
    }
  }

  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.startsWith(VIRTUAL_PREFIX)) {
    const specifier = url.slice(VIRTUAL_PREFIX.length);
    return {
      format: "module",
      shortCircuit: true,
      source: VIRTUAL_MODULES[specifier],
    };
  }

  if (url.startsWith("file://") && url.endsWith(".json")) {
    const filePath = fileURLToPath(url);
    return {
      format: "module",
      shortCircuit: true,
      source: `export default ${readFileSync(filePath, "utf8")};`,
    };
  }

  const loaded = await nextLoad(url, context);
  if (url.startsWith("file://") && loaded.source !== undefined) {
    const filePath = fileURLToPath(url);
    if (filePath.startsWith(join(REPO_ROOT, "src"))) {
      const text = typeof loaded.source === "string"
        ? loaded.source
        : Buffer.from(loaded.source).toString("utf8");
      if (text.includes("import.meta.env")) {
        return {
          ...loaded,
          source: text.replaceAll(
            "import.meta.env",
            '(globalThis.__ROOTORIAL_SERVER_TEST__?.metaEnv ?? { DEV: false, MODE: "production" })',
          ),
        };
      }
    }
  }
  return loaded;
}
