import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const REPO_ROOT = fileURLToPath(new URL("../", import.meta.url));
const RETURNS_ROWS_RE = /^\s*(?:SELECT|PRAGMA|WITH)\b|\bRETURNING\b/i;

function createD1Adapter(sqlite) {
  function execBound(sql, args) {
    const prepared = sqlite.prepare(sql);
    const normalized = args.map((value) => (value === undefined ? null : value));
    if (RETURNS_ROWS_RE.test(sql)) {
      const results = prepared.all(...normalized);
      return { results, success: true, meta: { changes: 0 } };
    }
    const result = prepared.run(...normalized);
    return {
      results: [],
      success: true,
      meta: { changes: Number(result.changes ?? 0) },
    };
  }

  function statement(sql, args = []) {
    return {
      bind(...nextArgs) {
        return statement(sql, nextArgs);
      },
      async all() {
        return execBound(sql, args);
      },
      async first(column) {
        const prepared = sqlite.prepare(sql);
        const normalized = args.map((value) => (value === undefined ? null : value));
        const row = prepared.get(...normalized) ?? null;
        if (column && row && typeof row === "object") {
          return row[column] ?? null;
        }
        return row;
      },
      async raw() {
        const prepared = sqlite.prepare(sql);
        const normalized = args.map((value) => (value === undefined ? null : value));
        if (typeof prepared.setReturnArrays === "function") {
          prepared.setReturnArrays(true);
          return prepared.all(...normalized);
        }
        // Node 22.13 in CI returns objects. These queries use distinct column names.
        return prepared.all(...normalized).map((row) => Object.values(row));
      },
      async run() {
        return execBound(sql, args);
      },
      _execSync() {
        return execBound(sql, args);
      },
    };
  }

  return {
    prepare(sql) {
      return statement(sql);
    },
    async batch(statements) {
      sqlite.exec("BEGIN");
      try {
        const results = statements.map((item) => item._execSync());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  };
}

function createFakePresence() {
  const present = new Set();
  return {
    present,
    getByName() {
      return {
        async touch(userId) {
          present.add(userId);
        },
        async count() {
          return present.size;
        },
      };
    },
  };
}

function createFakeSessions() {
  const sessions = new Map();
  return {
    sessions,
    getByName(name) {
      return {
        async init(payload) {
          sessions.set(name, {
            userId: payload.userId,
            curriculumSlug: payload.curriculumSlug,
            chapterSlug: payload.chapterSlug,
            closed: false,
          });
        },
        async heartbeat(payload) {
          const session = sessions.get(name);
          if (!session || session.closed || session.userId !== payload.userId) {
            return { closed: true, scopeMismatch: false };
          }
          if (
            payload.context &&
            (session.curriculumSlug !== payload.context.curriculumSlug ||
              session.chapterSlug !== payload.context.chapterSlug)
          ) {
            return { closed: false, scopeMismatch: true };
          }
          return { closed: false, scopeMismatch: false };
        },
      };
    },
  };
}

function createFakeQueue() {
  return {
    sent: [],
    fail: false,
    async send(body) {
      if (this.fail) throw new Error("Queue unavailable");
      this.sent.push(body);
    },
  };
}

export function createServerHarness(options = {}) {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON;");
  const drizzleDir = join(REPO_ROOT, "drizzle");
  const migrations = readdirSync(drizzleDir)
    .filter((file) => /^\d{4}_.*\.sql$/.test(file))
    .sort();
  for (const file of migrations) {
    const sql = readFileSync(join(drizzleDir, file), "utf8").replaceAll("--> statement-breakpoint", "");
    sqlite.exec(sql);
  }

  const db = createD1Adapter(sqlite);
  const presence = createFakePresence();
  const sessions = createFakeSessions();
  const queue = createFakeQueue();

  const state = {
    authUserId: null,
    authThrows: false,
    host: options.host ?? "rootorial.com",
    metaEnv: options.metaEnv ?? { DEV: false, MODE: "production" },
    headers: new Map(),
    clerkUsers: new Map(),
    env: {
      DB: db,
      LEARNING_PRESENCE: presence,
      LEARNING_SESSIONS: sessions,
      SYSTEM_EVENTS_QUEUE: queue,
      ROOTORIAL_ADMIN_USER_IDS: options.adminUserIds ?? "user_admin",
      DISCORD_WEBHOOK_URL: "https://discord.com/api/webhooks/123456789012345678/test-token",
      DISCORD_SIGNUP_THREAD_ID: "1525745562568098033",
      DISCORD_QUESTION_THREAD_ID: "1525745503965413527",
      DISCORD_FEEDBACK_THREAD_ID: "1525745415079596122",
      CLERK_WEBHOOK_SIGNING_SECRET: "whsec_test_secret",
    },
  };

  globalThis.__ROOTORIAL_SERVER_TEST__ = state;

  function asUser(userId) {
    state.authUserId = userId;
  }

  function asRole(role) {
    if (role === "anonymous") asUser(null);
    else if (role === "learner") asUser("user_learner");
    else if (role === "other") asUser("user_other");
    else if (role === "admin") asUser("user_admin");
    else throw new Error(`Unknown role: ${role}`);
  }

  function publish(resources) {
    const stmt = sqlite.prepare(`
      INSERT INTO content_publication_overrides (
        resource_key, resource_kind, curriculum_slug, chapter_slug,
        publication_status, listing, scheduled_at, published_at, version,
        updated_by_user_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, 1, 'user_admin', 1000, 1000)
      ON CONFLICT(resource_key) DO UPDATE SET
        publication_status = excluded.publication_status,
        listing = excluded.listing,
        scheduled_at = NULL,
        published_at = excluded.published_at,
        version = content_publication_overrides.version + 1
    `);
    for (const entry of resources) {
      const status = entry.status ?? "published";
      const listing = entry.listing ?? "listed";
      const publishedAt = status === "draft" ? null : 1000;
      stmt.run(
        entry.resourceKey,
        entry.resourceKind,
        entry.curriculumSlug,
        entry.chapterSlug ?? null,
        status,
        listing,
        publishedAt,
      );
    }
  }

  function publishChapter(curriculumSlug, chapterSlug, opts = {}) {
    publish([
      {
        resourceKey: `curriculum:${curriculumSlug}`,
        resourceKind: "curriculum",
        curriculumSlug,
        chapterSlug: null,
        ...opts,
      },
      {
        resourceKey: `chapter:${curriculumSlug}/${chapterSlug}`,
        resourceKind: "chapter",
        curriculumSlug,
        chapterSlug,
        ...opts,
      },
    ]);
  }

  return {
    sqlite,
    db,
    presence,
    sessions,
    queue,
    state,
    asUser,
    asRole,
    publish,
    publishChapter,
    clearHeaders() {
      state.headers.clear();
    },
    header(name) {
      return state.headers.get(name.toLowerCase());
    },
    setMetaEnv(metaEnv) {
      state.metaEnv = metaEnv;
    },
    setHost(host) {
      state.host = host;
    },
    setDbEnabled(enabled) {
      state.env.DB = enabled ? db : undefined;
    },
    close() {
      if (globalThis.__ROOTORIAL_SERVER_TEST__ === state) {
        delete globalThis.__ROOTORIAL_SERVER_TEST__;
      }
      sqlite.close();
    },
  };
}
