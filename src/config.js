import fs from "node:fs";
import path from "node:path";

export const DEFAULTS = { maxSubject: 72, maxLines: null, noTrailers: [], noAttribution: true, noEmoji: false, noEmDash: false, bannedPatterns: [] };

const isCount = (v) => Number.isInteger(v) && v > 0;
const isStrings = (v) => Array.isArray(v) && v.every((x) => typeof x === "string");
const TYPES = {
  maxSubject: [isCount, "a positive integer"],
  maxLines: [(v) => v === null || isCount(v), "a positive integer or null"],
  noTrailers: [isStrings, "an array of strings"],
  noAttribution: [(v) => typeof v === "boolean", "true or false"],
  noEmoji: [(v) => typeof v === "boolean", "true or false"],
  noEmDash: [(v) => typeof v === "boolean", "true or false"],
  bannedPatterns: [isStrings, "an array of regex strings"],
};

function parse(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    throw new Error(`${path.basename(file)}: ${e.message}`);
  }
}

export function validate(rules, source) {
  if (!rules || typeof rules !== "object" || Array.isArray(rules)) throw new Error(`${source}: expected an object of rules`);
  for (const [key, value] of Object.entries(rules)) {
    if (!TYPES[key]) throw new Error(`${source}: unknown key "${key}" (known: ${Object.keys(TYPES).join(", ")})`);
    if (!TYPES[key][0](value)) throw new Error(`${source}: "${key}" must be ${TYPES[key][1]}, got ${JSON.stringify(value)}`);
  }
  for (const p of rules.bannedPatterns || []) {
    try {
      new RegExp(p);
    } catch (e) {
      throw new Error(`${source}: bannedPatterns: ${e.message}`);
    }
  }
  return { ...DEFAULTS, ...rules };
}

export function loadConfig(root) {
  const own = path.join(root, ".commitcheck.json");
  if (fs.existsSync(own)) return validate(parse(own), ".commitcheck.json");
  const pkg = path.join(root, "package.json");
  const rules = fs.existsSync(pkg) ? parse(pkg).commitcheck : undefined;
  return rules === undefined ? { ...DEFAULTS } : validate(rules, 'package.json "commitcheck"');
}
