import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { cli, commit, git, repo, tmp } from "./helpers.js";

const strict = JSON.stringify({ maxSubject: 59, maxLines: 2, noTrailers: ["Co-Authored-By"], noEmDash: true });

test("checks every commit in a range, skipping merges", () => {
  const dir = repo({ ".commitcheck.json": strict });
  const base = git(dir, "rev-parse", "HEAD");
  commit(dir, "Fix the parser");
  const bad = commit(dir, "Add a flag \u2014 the long way\n\nCo-Authored-By: Claude <noreply@anthropic.com>");
  git(dir, "checkout", "-q", "-b", "side");
  commit(dir, "Tweak on side");
  git(dir, "checkout", "-q", "main");
  git(dir, "merge", "-q", "--no-ff", "-m", "Merge branch 'side' into main and this subject is far too long", "side");
  const r = cli(dir, `${base}..HEAD`);
  assert.equal(r.code, 1);
  assert.equal(r.out, `${bad} Add a flag \u2014 the long way\n    Co-Authored-By trailer is not allowed: Co-Authored-By: Claude <noreply@anthropic.com>\n    AI co-author: Co-Authored-By: Claude <noreply@anthropic.com>\n    em dash\n3 commits checked in ${base}..HEAD, 1 failed\n`);
});
test("exits 0 when every commit passes", () => {
  const dir = repo();
  commit(dir, "Fix the parser");
  const r = cli(dir, "HEAD~1..HEAD");
  assert.equal(r.code, 0);
  assert.equal(r.out, "1 commit checked in HEAD~1..HEAD, 0 failed\n");
});
test("defaults to the commits not on the upstream", () => {
  const dir = repo();
  const remote = path.join(tmp(), "remote.git");
  git(dir, "init", "-q", "--bare", "-b", "main", remote);
  git(dir, "remote", "add", "origin", remote);
  git(dir, "push", "-q", "-u", "origin", "main");
  commit(dir, "Fix it\n\n\u{1F916} Generated with a tool");
  const r = cli(dir);
  assert.equal(r.code, 1);
  assert.match(r.out, /1 commit checked in origin\/main\.\.HEAD, 1 failed/);
});
test("asks for a range when there is no upstream", () => {
  const r = cli(repo());
  assert.equal(r.code, 1);
  assert.equal(r.err, "commitcheck: the current branch has no upstream; pass a range such as origin/main..HEAD\n");
});
test("reports a bad range with git's message", () => {
  const r = cli(repo(), "nope..HEAD");
  assert.equal(r.code, 1);
  assert.match(r.err, /^commitcheck: fatal: .*nope/);
});
test("--json prints the failed commits", () => {
  const dir = repo();
  const bad = commit(dir, "Add robot \u{1F916}");
  const r = cli(dir, "HEAD~1..HEAD", "--json");
  const out = JSON.parse(r.out);
  assert.equal(r.code, 1);
  assert.deepEqual({ ...out, failed: out.failed.map((c) => ({ ...c, sha: c.sha.slice(0, 7) })) }, {
    ok: false,
    range: "HEAD~1..HEAD",
    checked: 1,
    failed: [{ sha: bad, subject: "Add robot \u{1F916}", problems: [{ rule: "noAttribution", message: "robot emoji" }] }],
  });
});
test("--file checks a message file, ignoring comments and the diff below the scissors", () => {
  const dir = repo({ "package.json": JSON.stringify({ commitcheck: { maxLines: 1 } }) });
  const file = path.join(dir, ".git", "COMMIT_EDITMSG");
  fs.writeFileSync(file, "Fix the parser\n# Please enter the commit message\n# ------------------------ >8 ------------------------\ndiff --git a/x b/x\n+more\n");
  assert.deepEqual(cli(dir, "--file", file), { code: 0, out: "", err: "" });
  fs.writeFileSync(file, "Fix the parser\n\nBody line\n");
  const r = cli(dir, "--file", file);
  assert.equal(r.code, 1);
  assert.equal(r.out, "commitcheck: commit message rejected\n  Fix the parser\n    2 lines (max 1)\n");
  assert.deepEqual(JSON.parse(cli(dir, "--file", file, "--json").out), { ok: false, file, subject: "Fix the parser", problems: [{ rule: "maxLines", message: "2 lines (max 1)" }] });
});
test("reports a bad config", () => {
  const r = cli(repo({ ".commitcheck.json": '{"maxLength": 50}' }), "HEAD");
  assert.equal(r.code, 1);
  assert.match(r.err, /^commitcheck: \.commitcheck\.json: unknown key "maxLength"/);
});
test("install writes a commit-msg hook and can rewrite its own", () => {
  const dir = repo();
  const hook = path.join(dir, ".git", "hooks", "commit-msg");
  const r = cli(dir, "install");
  assert.equal(r.code, 0);
  assert.equal(r.out, `Wrote ${fs.realpathSync(hook)}\n`);
  assert.equal(fs.readFileSync(hook, "utf8"), '#!/bin/sh\n# written by commitcheck install\nexec npx --no-install @virling/commitcheck --file "$1"\n');
  assert.equal(fs.statSync(hook).mode & 0o111, 0o111);
  assert.equal(cli(dir, "install").code, 0);
});
test("install refuses to overwrite a hook it did not write", () => {
  const dir = repo();
  const hook = path.join(dir, ".git", "hooks", "commit-msg");
  fs.writeFileSync(hook, "#!/bin/sh\nexit 0\n");
  const r = cli(dir, "install");
  assert.equal(r.code, 1);
  assert.match(r.err, /already exists and was not written by commitcheck; add this line to it instead:\n  npx --no-install @virling\/commitcheck --file "\$1" \|\| exit 1/);
  assert.equal(fs.readFileSync(hook, "utf8"), "#!/bin/sh\nexit 0\n");
});
test("install writes nothing when core.hooksPath is set", () => {
  const dir = repo();
  const hooks = path.join(tmp(), "hooks");
  git(dir, "config", "core.hooksPath", hooks);
  const r = cli(dir, "install");
  assert.equal(r.code, 1);
  assert.equal(r.out, `core.hooksPath is set to ${hooks}, so nothing was written. Add this line to its commit-msg hook:\n  npx --no-install @virling/commitcheck --file "$1" || exit 1\n`);
  assert.equal(fs.existsSync(hooks), false);
  assert.equal(fs.existsSync(path.join(dir, ".git", "hooks", "commit-msg")), false);
});
test("--help prints usage, unknown flags and extra arguments exit 2", () => {
  const dir = repo();
  assert.match(cli(dir, "--help").out, /^commitcheck: check git commit messages/);
  const r = cli(dir, "--nope");
  assert.equal(r.code, 2);
  assert.match(r.err, /^commitcheck: Unknown option '--nope'.*\n\ncommitcheck: check git/s);
  assert.equal(cli(dir, "a..b", "c..d").code, 2);
  assert.equal(cli(dir, "--file", "x", "HEAD").code, 2);
});
