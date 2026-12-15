import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { d1ReviewRepository } from "../src/features/progress/review-repository.server.ts";
import { validateReviewBatch } from "../src/features/progress/review-changes.ts";
import { AccountReviews } from "../src/features/progress/review-sync.ts";

const chapterId = "transformer-from-zero/vectors";
const other = "linux-systems/shell-and-filesystem";
const miss = [{questionId:"orientation", correct:false}];
const correct = [{questionId:"orientation", correct:true}];
function setup(t, accessible = () => true) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(readFileSync(new URL("../drizzle/0012_learning_review_books.sql", import.meta.url), "utf8"));
  const repository = d1ReviewRepository({
    prepare(sql) {
      return {bind: (...args) => ({first: async () => db.prepare(sql).get(...args) ?? null})};
    },
  }, accessible);
  return {
    db, repository,
    transport(user = "a") {
      return {
        read: () => repository.read(user),
        write: batch => repository.write(user, validateReviewBatch(batch)),
      };
    },
  };
}
function storage() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key,value),
    removeItem: key => data.delete(key),
  };
}

test("two browsers add simultaneous misses, resolve and clear without a stale cache reviving rows", async t => {
  const {transport} = setup(t);
  const a = new AccountReviews(storage(), "a", transport());
  const b = new AccountReviews(storage(), "a", transport());
  await Promise.all([a.sync(), b.sync()]);
  a.record(chapterId, miss);
  b.record(chapterId, miss);
  await Promise.all([a.sync(), b.sync()]);
  assert.equal((await transport().read()).rows[0].misses, 2);
  b.record(chapterId, correct);
  await b.sync();
  await a.sync();
  assert.equal(a.getSnapshot().rows[0].pending, false);
  a.clearChapter(chapterId);
  await a.sync();
  b.record(other, [{questionId:"@apply", correct:false}]);
  await b.sync();
  assert.deepEqual(b.getSnapshot().rows.map(r => r.chapterId), [other]);
  assert.deepEqual((await transport("b").read()).rows, []);
});

test("a lost response followed by offline edits survives reload and never double counts", async t => {
  const {transport} = setup(t);
  const store = storage();
  const remote = transport();
  const a = new AccountReviews(store, "a", {...remote, write: async batch => {
    await remote.write(batch);
    throw Error("lost response");
  }});
  await a.sync();
  a.record(chapterId, miss);
  await a.sync();
  assert.equal(a.getSnapshot().sync, "error");
  a.record(chapterId, miss);
  await a.sync();
  const b = new AccountReviews(store, "a", remote);
  await b.sync();
  assert.equal(b.getSnapshot().sync, "synced");
  assert.equal(b.getSnapshot().rows[0].misses, 2);
  assert.equal((await remote.read()).rows[0].misses, 2);
});

test("an edit made during a read is replayed and an offline clear is flushed after reload", async t => {
  const {transport} = setup(t);
  const store = storage();
  const remote = transport();
  const a = new AccountReviews(store, "a", remote);
  const reading = a.sync();
  a.record(chapterId, miss);
  await reading;
  assert.equal((await remote.read()).rows[0].misses, 1);
  const offline = new AccountReviews(store, "a", {...remote, write: async () => { throw Error("offline"); }});
  offline.clearChapter(chapterId);
  await offline.sync();
  assert.equal(offline.getSnapshot().sync, "error");
  assert.equal((await remote.read()).rows.length, 1);
  const b = new AccountReviews(store, "a", remote);
  await b.sync();
  assert.deepEqual((await remote.read()).rows, []);
});

test("only the signed-in browser key is imported, with stale versions and answers removed", async t => {
  const {transport, db} = setup(t);
  const store = storage();
  const prior = {chapterId, questionId:"@compare", version:1, misses:3, pending:false, answer:"SECRET"};
  store.setItem("a:reviews:v1", JSON.stringify([prior, {...prior, questionId:"@apply", version:999}]));
  store.setItem("guest:reviews:v1", JSON.stringify([{...prior, pending:true}]));
  const a = new AccountReviews(store, "a", transport());
  await a.sync();
  await new AccountReviews(store, "a", transport()).sync();
  const {rows} = await transport().read();
  assert.deepEqual(rows, [{chapterId, questionId:"@compare", version:1, misses:3, pending:false}]);
  assert.equal(store.getItem("a:reviews:v1"), null);
  assert.ok(store.getItem("guest:reviews:v1"));
  assert.doesNotMatch(JSON.stringify(db.prepare("SELECT * FROM learning_review_books").all()), /SECRET|answer/);
});

test("the server accepts only bounded changes, and a blocked browser store can sync", async t => {
  const {transport} = setup(t);
  const device = crypto.randomUUID();
  const change = {chapterId, questionId:"@compare", version:1, misses:1, pending:true};
  const batch = {device, first:1, changes:[change]};
  for (const patch of [{userId:"b"}, {first:0}, {device:"__proto__"}, {changes:[]}, {changes:Array(65).fill(change)},
    ...[{questionId:"__proto__"}, {misses:2}, {answer:"a"}, {chapterId:"unknown"}, {clear:true}].map(value => ({changes:[{...change, ...value}]}))]) {
    assert.throws(() => validateReviewBatch({...batch, ...patch}));
  }
  await assert.rejects(transport().write({...batch, first:2}), /Missing/);
  const a = new AccountReviews({...storage(), getItem: () => { throw Error("denied"); }}, "a", transport());
  await a.sync();
  a.record(chapterId, miss);
  await a.sync();
  assert.equal(a.getSnapshot().available, false);
  assert.equal(a.getSnapshot().sync, "synced");
  assert.equal((await transport().read()).rows[0].misses, 1);
});

test("unpublished chapters are hidden on read and cannot be changed through a stale client", async t => {
  let open = true;
  const {transport} = setup(t, id => open || id !== chapterId);
  const remote = transport();
  const device = crypto.randomUUID();
  const change = {chapterId, questionId:"@compare", version:1, misses:1, pending:true};
  await remote.write({device, first:1, changes:[change]});
  open = false;
  assert.deepEqual((await remote.read()).rows, []);
  const result = await remote.write({device, first:2, changes:[change, {chapterId,clear:true}, {...change,chapterId:other}]});
  assert.deepEqual(result.rows.map(r => r.chapterId), [other]);
  open = true;
  assert.equal((await remote.read()).rows.find(r=>r.chapterId===chapterId).misses, 1);
});

test("temporarily full storage must not reuse an already acknowledged sequence after reload", async t => {
  const {transport} = setup(t);
  const store = storage();
  const a = new AccountReviews(store, "a", transport());
  await a.sync();
  const save = store.setItem;
  store.setItem = () => { throw Error("full"); };
  a.record(chapterId, miss);
  await a.sync();
  store.setItem = save;
  const b = new AccountReviews(store, "a", transport());
  await b.sync();
  b.record(chapterId, miss);
  await b.sync();
  assert.equal((await transport().read()).rows[0].misses, 2);
});
