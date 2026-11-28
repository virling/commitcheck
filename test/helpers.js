import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
const bin = new URL("../bin/commitcheck.js", import.meta.url).pathname;

export const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "commitcheck-test-"));
export const git = (cwd, ...args) => execFileSync("git", args, { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

export function repo(files = {}) {
  const dir = tmp();
  git(dir, "init", "-q", "-b", "main");
  for (const [key, value] of [["user.name", "Test"], ["user.email", "test@example.com"], ["commit.gpgsign", "false"]]) git(dir, "config", key, value);
  for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), content);
  commit(dir, "Initial commit");
  return dir;
}

export const commit = (dir, message) => {
  git(dir, "commit", "-q", "--allow-empty", "-m", message);
  return git(dir, "rev-parse", "--short=7", "HEAD");
};

export function cli(cwd, ...args) {
  const r = spawnSync(process.execPath, [bin, ...args], { cwd, env, encoding: "utf8" });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
