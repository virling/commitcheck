import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 256e6 }).trim();

export const root = (cwd) => git(cwd, "rev-parse", "--show-toplevel");

export function defaultRange(cwd) {
  const upstream = git(cwd, "for-each-ref", "--format=%(upstream:short)", git(cwd, "rev-parse", "--symbolic-full-name", "HEAD"));
  if (!upstream) throw new Error("the current branch has no upstream; pass a range such as origin/main..HEAD");
  return `${upstream}..HEAD`;
}

export function commits(cwd, range) {
  const fields = git(cwd, "log", "--no-merges", "--format=%H%x00%B%x00", "--end-of-options", range, "--").split("\0");
  const list = [];
  for (let i = 0; i + 1 < fields.length; i += 2) list.push({ sha: fields[i].trim(), message: fields[i + 1] });
  return list;
}

const MARKER = "# written by commitcheck install";
const HOOK_LINE = 'npx --no-install @virling/commitcheck --file "$1"';

export function install(cwd) {
  const hooksPath = git(cwd, "config", "--default", "", "--get", "core.hooksPath");
  if (hooksPath) return { hooksPath, line: `${HOOK_LINE} || exit 1` };
  const file = path.resolve(cwd, git(cwd, "rev-parse", "--git-path", "hooks/commit-msg"));
  if (fs.existsSync(file) && !fs.readFileSync(file, "utf8").includes(MARKER)) throw new Error(`${file} already exists and was not written by commitcheck; add this line to it instead:\n  ${HOOK_LINE} || exit 1`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `#!/bin/sh\n${MARKER}\nexec ${HOOK_LINE}\n`);
  fs.chmodSync(file, 0o755);
  return { file };
}
