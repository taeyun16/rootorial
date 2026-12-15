import assert from "node:assert/strict";
import test from "node:test";
import { ReviewBook, readReviews, updateReviews } from "../src/features/progress/review-book.ts";

const chapterId = "transformer-from-zero/vectors";
const grade = (rows, questionId, correct) => updateReviews(rows, chapterId, [{questionId, correct}]);

test("review ranks repeated misses first and keeps a resolved count across retries", () => {
  let rows = grade([], "orientation", true);
  assert.deepEqual(rows, []);
  rows = grade(rows, "normalization", false);
  rows = grade(rows, "orientation", false);
  rows = grade(rows, "orientation", false);
  assert.deepEqual(rows.map(r => [r.questionId,r.misses,r.pending]), [["orientation",2,true], ["normalization",1,true]]);
  rows = grade(rows, "orientation", true);
  assert.deepEqual(rows.map(r => [r.questionId,r.pending]), [["normalization",true], ["orientation",false]]);
  rows = grade(readReviews(JSON.stringify(rows)), "orientation", false);
  assert.equal(rows[0].misses, 3);
  assert.equal(rows[0].pending, true);
});

test("stored review rows must belong to a current question version and contain no submission data", () => {
  const [row] = grade([], "orientation", false);
  for (const patch of [
    {version:row.version+1}, {questionId:"__proto__"}, {chapterId:"unknown/chapter"},
    {misses:0}, {misses:-2}, {misses:1.1}, {pending:"true"}, {questionId:"transfer-vector-update"},
  ]) assert.deepEqual(readReviews(JSON.stringify([{...row,...patch}])), []);
  assert.deepEqual(readReviews(JSON.stringify([null, {...row,answer:"SECRET"}, row])), [row]);
  for (const raw of [null,"bad","{}","[null,42]"]) assert.deepEqual(readReviews(raw), []);
});

test("comparison and application retries do not resolve each other or another chapter", () => {
  const other = "linux-systems/shell-and-filesystem";
  let rows = grade([], "@compare", false);
  rows = grade(rows, "@apply", false);
  rows = updateReviews(rows, other, [{questionId:"@apply", correct:false}]);
  rows = grade(rows, "@apply", true);
  assert.deepEqual(rows.filter(r=>r.pending).map(r=>r.chapterId).sort(),[other,chapterId].sort());
  assert.equal(rows.find(r=>r.chapterId===chapterId && r.pending).questionId,"@compare");
  assert.deepEqual(readReviews(JSON.stringify(rows)), rows);
});

function memoryStorage() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
}

test("browser review history follows the current identity without importing guest or practice data", () => {
  const storage = memoryStorage();
  const books = ["rootorial-progress", "rootorial-progress:account:a", "rootorial-progress:account:b", "rootorial-progress:rehearsal:v1"]
    .map(key => new ReviewBook(storage, key));
  for (const [index, book] of books.entries()) {
    book.refresh();
    assert.deepEqual(book.getSnapshot().rows, []);
    book.record(chapterId, [{questionId:"orientation", correct:true}]);
    assert.equal(storage.getItem(book.key), null);
    for (let i = 0; i <= index; i++) book.record(chapterId, [{questionId:"orientation", correct:false}]);
  }
  assert.equal(books[3].reset(), true);
  for (const book of books) book.refresh();
  assert.deepEqual(books.map(book => book.getSnapshot().rows[0]?.misses), [1, 2, 3, undefined]);
});

test("two tabs merge successive attempts, and clearing a chapter preserves other chapters and progress", () => {
  const storage = memoryStorage();
  storage.setItem("guest", "progress");
  const a = new ReviewBook(storage, "guest");
  const b = new ReviewBook(storage, "guest");
  const missed = [{questionId:"@apply", correct:false}];
  a.record(chapterId, missed);
  b.record(chapterId, missed);
  a.record("linux-systems/shell-and-filesystem", missed);
  assert.equal(a.getSnapshot().rows[0].misses, 2);
  b.clearChapter(chapterId);
  a.refresh();
  assert.deepEqual(a.getSnapshot().rows.map(row => row.chapterId), ["linux-systems/shell-and-filesystem"]);
  assert.equal(storage.getItem("guest"), "progress");
});

test("a failed write keeps reviews usable in memory without overwriting later saved changes", () => {
  const storage = memoryStorage();
  const save = storage.setItem;
  const book = new ReviewBook(storage, "guest");
  storage.setItem = () => { throw Error("quota"); };
  book.record(chapterId, [{questionId:"orientation", correct:false}]);
  assert.equal(book.getSnapshot().available, false);
  storage.setItem = save;
  save(book.key, "later changes");
  book.refresh();
  book.record(chapterId, [{questionId:"orientation", correct:true}]);
  assert.equal(book.getSnapshot().rows[0].pending, false);
  assert.equal(storage.getItem(book.key), "later changes");
  storage.removeItem = () => { throw Error("denied"); };
  assert.equal(book.reset(), false);
  assert.deepEqual(book.getSnapshot(), {rows: [], available: false});
});
