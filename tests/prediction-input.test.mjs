import assert from "node:assert/strict";
import test from "node:test";
import { parsePrediction } from "../src/features/learning/prediction-input.ts";

test("equivalent integer input keeps zero, sign, full-width digits and grouped thousands", () => {
  for (const [raw, value] of [
    ["0", 0], ["+08", 8], [" ６.０ ", 6], ["−2", -2], ["8,196", 8196],
    ["１，０００", 1000], ["1,234,567.00", 1234567],
  ]) assert.equal(parsePrediction(raw, "integer"), value, raw);
});

test("invalid input cannot become zero, a rounded integer or a partial match", () => {
  for (const raw of ["", " ", ".", "6x", "1e3", "6.4", "1,00", "1,,000", "6,5", "０x８", "1 2", "²", "9007199254740993"]) {
    assert.equal(parsePrediction(raw, "integer"), null, raw);
  }
});

test("IPv4 requires exactly four decimal octets in range", () => {
  assert.equal(parsePrediction(" 10.0.0.42 ", "ipv4"), "10.0.0.42");
  assert.equal(parsePrediction("０．１．２．２５５", "ipv4"), "0.1.2.255");
  for (const raw of ["10.0.0.1/24", "10.0.0.01", "10.0.0.256", "10.0.0.", "10.0.0", "10.0.1.-1"]) {
    assert.equal(parsePrediction(raw, "ipv4"), null, raw);
  }
});

test("the shell exercise requires an expanded absolute file path and preserves filename case", () => {
  assert.equal(parsePrediction(" /work/My Notes.txt ", "path"), "/work/My Notes.txt");
  for (const raw of ["notes.txt", "~/notes.txt", "/work/./notes.txt", "/work/../notes.txt", "/work/", "/"]) {
    assert.equal(parsePrediction(raw, "path"), null, raw);
  }
});
