const AI_TOOLS = /\b(claude|anthropic|copilot|cursor|codex|openai|chatgpt|gemini|devin|aider|windsurf)\b/i;
const ROBOT = "\u{1F916}";
const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u;
const SCISSORS = /^# -+ >8 -+$/;

export function clean(text) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const cut = lines.findIndex((l) => SCISSORS.test(l));
  return (cut < 0 ? lines : lines.slice(0, cut)).filter((l) => !l.startsWith("#")).join("\n").trim();
}

const trailer = (line) => line.match(/^([A-Za-z0-9-]+):\s*(.*)$/);

export function check(message, config) {
  const text = clean(message);
  const lines = text.split("\n");
  const subject = lines[0];
  const problems = [];
  const fail = (rule, msg) => problems.push({ rule, message: msg });
  if (!text) fail("empty", "message is empty");
  const length = [...subject].length;
  if (length > config.maxSubject) fail("maxSubject", `subject is ${length} characters (max ${config.maxSubject})`);
  const count = lines.filter((l) => l.trim()).length;
  if (config.maxLines !== null && count > config.maxLines) fail("maxLines", `${count} lines (max ${config.maxLines})`);
  const banned = config.noTrailers.map((k) => k.toLowerCase());
  for (const line of lines) {
    const t = trailer(line);
    const ai = config.noAttribution && t && t[1].toLowerCase() === "co-authored-by" && AI_TOOLS.test(t[2]);
    if (ai) fail("noAttribution", `AI co-author: ${line}`);
    else if (t && banned.includes(t[1].toLowerCase())) fail("noTrailers", `${t[1]} trailer is not allowed: ${line}`);
    if (config.noAttribution && /^\W*generated (with|by)\b/i.test(line)) fail("noAttribution", `generated-by line: ${line}`);
  }
  if (config.noAttribution && text.includes(ROBOT)) fail("noAttribution", "robot emoji");
  if (config.noEmoji && EMOJI.test(text)) fail("noEmoji", "emoji");
  if (config.noEmDash && text.includes("\u2014")) fail("noEmDash", "em dash");
  for (const p of config.bannedPatterns) if (new RegExp(p, "m").test(text)) fail("bannedPatterns", `matches banned pattern /${p}/`);
  return { subject, problems };
}
