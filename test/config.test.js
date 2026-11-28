import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { DEFAULTS, loadConfig } from "../src/config.js";
import { tmp } from "./helpers.js";

const dir = (files) => {
  const d = tmp();
  for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(d, name), typeof content === "string" ? content : JSON.stringify(content));
  return d;
};

test("uses the defaults when there is no config", () => {
  assert.deepEqual(loadConfig(dir({ "package.json": { name: "x" } })), DEFAULTS);
  assert.deepEqual(loadConfig(dir({})), DEFAULTS);
});
test("merges .commitcheck.json over the defaults", () => {
  assert.deepEqual(loadConfig(dir({ ".commitcheck.json": { maxSubject: 50, noEmoji: true } })), { ...DEFAULTS, maxSubject: 50, noEmoji: true });
});
test("reads the commitcheck key in package.json", () => {
  assert.equal(loadConfig(dir({ "package.json": { commitcheck: { maxLines: 2 } } })).maxLines, 2);
});
test(".commitcheck.json wins over package.json", () => {
  assert.equal(loadConfig(dir({ ".commitcheck.json": { maxLines: 3 }, "package.json": { commitcheck: { maxLines: 2 } } })).maxLines, 3);
});
test("rejects unknown keys, wrong types and bad regexes", () => {
  assert.throws(() => loadConfig(dir({ ".commitcheck.json": { maxSubjet: 50 } })), /\.commitcheck\.json: unknown key "maxSubjet" \(known: maxSubject,/);
  assert.throws(() => loadConfig(dir({ ".commitcheck.json": { maxSubject: "50" } })), /"maxSubject" must be a positive integer, got "50"/);
  assert.throws(() => loadConfig(dir({ ".commitcheck.json": { maxLines: 0 } })), /"maxLines" must be a positive integer or null/);
  assert.throws(() => loadConfig(dir({ ".commitcheck.json": { noTrailers: "Co-Authored-By" } })), /"noTrailers" must be an array of strings/);
  assert.throws(() => loadConfig(dir({ ".commitcheck.json": { noEmoji: "yes" } })), /"noEmoji" must be true or false/);
  assert.throws(() => loadConfig(dir({ ".commitcheck.json": { bannedPatterns: ["("] } })), /bannedPatterns: Invalid regular expression/);
  assert.throws(() => loadConfig(dir({ ".commitcheck.json": [] })), /expected an object of rules/);
  assert.throws(() => loadConfig(dir({ "package.json": { commitcheck: { noEmDash: 1 } } })), /package\.json "commitcheck": "noEmDash" must be true or false/);
  assert.throws(() => loadConfig(dir({ ".commitcheck.json": "{ nope" })), /^Error: \.commitcheck\.json: /);
});
