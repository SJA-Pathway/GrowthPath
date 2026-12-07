// Email subject line scorer: a transparent, rule-based score with a reason for every point gained or lost.

export const SPAM_WORDS = ["free", "guarantee", "guaranteed", "act now", "urgent", "winner", "cash", "100%", "risk-free", "no cost", "click here", "buy now", "limited time", "congratulations", "$$$", "earn money", "double your", "miracle", "lowest price", "order now"];
const POWER_WORDS = ["new", "you", "your", "how", "why", "inside", "quick", "today", "tips", "guide", "first", "only", "last chance", "introducing", "ready"];
const EMOJI = /\p{Extended_Pictographic}/gu;

/**
 * Score one subject line from 0 to 100.
 * @param {string} subject
 * @param {{preheader?: string}} [opts]
 */
export function scoreSubject(subject, opts = {}) {
  const s = String(subject ?? "").trim();
  const lower = s.toLowerCase();
  const words = s ? s.split(/\s+/) : [];
  const checks = [];
  const add = (label, delta, note) => checks.push({ label, delta, note });
  let score = 50;

  const len = [...s].length;
  if (!len) return { score: 0, grade: "Empty", checks: [{ label: "Subject", delta: 0, note: "Type a subject line to score it." }], length: 0, words: 0, mobileCut: "" };
  if (len >= 28 && len <= 50) add("Length", +14, `${len} characters: fits on most phone screens.`);
  else if (len < 28) add("Length", len < 12 ? -10 : +4, `${len} characters: short and punchy, but make sure it says what's inside.`);
  else if (len <= 70) add("Length", -4, `${len} characters: phones show about 40, so the end may be hidden.`);
  else add("Length", -14, `${len} characters: most inboxes will cut this off. Aim for under 50.`);

  if (words.length >= 4 && words.length <= 9) add("Word count", +6, `${words.length} words: easy to scan.`);
  else add("Word count", -3, `${words.length} words: 4 to 9 tends to read best.`);

  const spam = SPAM_WORDS.filter((w) => lower.includes(w));
  if (spam.length) add("Spam triggers", -12 * spam.length, `Words that filters flag: ${spam.join(", ")}.`);
  else add("Spam triggers", +6, "No common spam-filter words.");

  const caps = words.filter((w) => w.length > 2 && /[A-Z]/.test(w) && w === w.toUpperCase());
  if (caps.length) add("All caps", -6 * caps.length, `Shouting words: ${caps.join(", ")}. Use sentence case instead.`);

  const bangs = (s.match(/!/g) || []).length;
  if (bangs > 1) add("Punctuation", -6, `${bangs} exclamation marks read as pushy. Keep it to one at most.`);
  if (/[?]$/.test(s)) add("Curiosity", +5, "Ending on a question invites the open.");

  if (/\{\{\s*[\w.]+\s*\}\}|\*\|[A-Z_]+\|\*/.test(s)) add("Personalisation", +8, "Uses a merge tag, so each reader sees their own name or detail.");
  if (/\d/.test(s)) add("Specifics", +5, "Numbers make the promise concrete.");

  const power = POWER_WORDS.filter((w) => new RegExp(`\\b${w}\\b`, "i").test(s));
  if (power.length) add("Hook words", Math.min(8, power.length * 3), `Reader-focused words: ${power.join(", ")}.`);

  const emoji = (s.match(EMOJI) || []).length;
  if (emoji === 1) add("Emoji", +2, "One emoji can lift the line in a busy inbox.");
  else if (emoji > 1) add("Emoji", -5, `${emoji} emoji is a lot. One is plenty.`);

  if (opts.preheader !== undefined) {
    const p = String(opts.preheader).trim();
    if (!p) add("Preview text", -4, "Add preview text, or the inbox shows the first line of the email instead.");
    else if (p.toLowerCase() === lower) add("Preview text", -4, "The preview repeats the subject. Use it to add a second reason to open.");
    else add("Preview text", +4, "Preview text adds a second line of pitch.");
  }

  score += checks.reduce((t, c) => t + c.delta, 0);
  score = Math.max(0, Math.min(100, score));
  const grade = score >= 85 ? "Excellent" : score >= 70 ? "Strong" : score >= 50 ? "Okay" : "Needs work";
  const chars = [...s];
  return { score, grade, checks, length: len, words: words.length, mobileCut: chars.length > 40 ? chars.slice(0, 40).join("") + "…" : s };
}

/** Score several variants and return them best first, for quick A/B shortlisting. */
export function rankSubjects(subjects, opts) {
  return subjects
    .map((s) => String(s).trim())
    .filter(Boolean)
    .map((subject) => ({ subject, ...scoreSubject(subject, opts) }))
    .sort((a, b) => b.score - a.score);
}
