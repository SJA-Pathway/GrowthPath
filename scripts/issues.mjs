// Turns tasks.json into issues.json: one GitHub issue per open task, using the shared SJA Pathway label set.
// `node scripts/issues.mjs` writes the file; `--check` fails if issues.json is out of date.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { tasks, features } = JSON.parse(readFileSync(join(root, "tasks.json"), "utf8"));
const ALLOWED = new Set(["good first issue", "difficulty:beginner", "difficulty:medium", "difficulty:hard", "ai", "web", "content", "design", "docs", "help wanted"]);
const LEVEL = { "good-first-issue": ["good first issue", "difficulty:beginner"], intermediate: ["difficulty:medium"], advanced: ["difficulty:hard", "help wanted"] };

const issues = tasks
  .filter((t) => t.status !== "done")
  .map((t) => {
    const feature = features.find((f) => f.id === t.feature)?.name ?? t.feature;
    const labels = [...LEVEL[t.level], t.track];
    if (t.track === "content" && /\b(docs?|guide|glossary|tutorial|readme|contributing|playbook|checklist)\b/i.test(`${t.title} ${t.body}`)) labels.push("docs");
    for (const l of labels) if (!ALLOWED.has(l)) throw new Error(`${t.id}: label "${l}" is not in the allowed set`);
    return {
      title: `[${t.id}] ${t.title}`,
      body: `${t.body}\n\n---\n**Area:** ${feature} · **Level:** ${t.level} · **Track:** ${t.track}\n\nComment on this issue to claim it, then branch as \`feat/${t.id.toLowerCase()}-short-name\`. Mark the task done in \`tasks.json\` in the same PR.`,
      labels: [...new Set(labels)],
    };
  });

const out = JSON.stringify(issues, null, 2) + "\n";
const file = join(root, "issues.json");
if (process.argv.includes("--check")) {
  let current = "";
  try { current = readFileSync(file, "utf8"); } catch { /* missing file counts as stale */ }
  if (current !== out) { console.error("issues.json is out of date. Run: npm run issues"); process.exit(1); }
  console.log(`issues.json is up to date (${issues.length} issues)`);
} else {
  writeFileSync(file, out);
  console.log(`Wrote ${issues.length} issues to issues.json`);
}
