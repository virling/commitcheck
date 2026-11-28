#!/usr/bin/env node
import fs from "node:fs";
import { parseArgs } from "node:util";
import { loadConfig } from "../src/config.js";
import { commits, defaultRange, install, root } from "../src/git.js";
import { check } from "../src/rules.js";

const HELP = `commitcheck: check git commit messages against simple rules

  commitcheck [<range>]        check each commit in a git range (default: @{upstream}..HEAD)
  commitcheck --file <path>    check one message file (for the commit-msg hook)
  commitcheck install          write .git/hooks/commit-msg that runs --file
  --json                       machine-readable output
  --help

Rules come from .commitcheck.json or the "commitcheck" key in package.json.
Merge commits are skipped. Exits 1 if any message fails, 2 on bad usage.`;

const format = (problems) => problems.map((p) => `    ${p.message}`).join("\n");

function runRange(cwd, range, json) {
  const config = loadConfig(root(cwd));
  const r = range || defaultRange(cwd);
  const results = commits(cwd, r).map((c) => ({ sha: c.sha, ...check(c.message, config) }));
  const failed = results.filter((c) => c.problems.length);
  if (json) console.log(JSON.stringify({ ok: !failed.length, range: r, checked: results.length, failed }, null, 2));
  else {
    for (const c of failed) console.log(`${c.sha.slice(0, 7)} ${c.subject}\n${format(c.problems)}`);
    console.log(`${results.length} commit${results.length === 1 ? "" : "s"} checked in ${r}, ${failed.length} failed`);
  }
  return failed.length ? 1 : 0;
}

function runFile(cwd, file, json) {
  const { subject, problems } = check(fs.readFileSync(file, "utf8"), loadConfig(root(cwd)));
  if (json) console.log(JSON.stringify({ ok: !problems.length, file, subject, problems }, null, 2));
  else if (problems.length) console.log(`commitcheck: commit message rejected\n  ${subject}\n${format(problems)}`);
  return problems.length ? 1 : 0;
}

function runInstall(cwd, json) {
  const r = install(cwd);
  if (json) console.log(JSON.stringify(r, null, 2));
  else if (r.file) console.log(`Wrote ${r.file}`);
  else console.log(`core.hooksPath is set to ${r.hooksPath}, so nothing was written. Add this line to its commit-msg hook:\n  ${r.line}`);
  return r.file ? 0 : 1;
}

function main() {
  let args;
  try {
    args = parseArgs({ options: { file: { type: "string" }, json: { type: "boolean" }, help: { type: "boolean" } }, allowPositionals: true });
  } catch (e) {
    console.error(`commitcheck: ${e.message}\n\n${HELP}`);
    return 2;
  }
  const { values, positionals } = args;
  if (values.help) {
    console.log(HELP);
    return 0;
  }
  if (positionals.length > 1 || (values.file !== undefined && positionals.length)) {
    console.error(`commitcheck: too many arguments\n\n${HELP}`);
    return 2;
  }
  const cwd = process.cwd();
  if (values.file !== undefined) return runFile(cwd, values.file, values.json);
  if (positionals[0] === "install") return runInstall(cwd, values.json);
  return runRange(cwd, positionals[0], values.json);
}

try {
  process.exitCode = main();
} catch (e) {
  console.error(`commitcheck: ${e.stderr?.trim() || e.message}`);
  process.exitCode = 1;
}
