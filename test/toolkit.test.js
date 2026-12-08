import { test } from "node:test";
import assert from "node:assert/strict";
import { buildUtm, isCopyShortcut, parseUtm, slugify } from "../src/utm.js";
import { analyze, extract, serpPreview } from "../src/seo.js";
import { rankSubjects, scoreSubject } from "../src/subject.js";
import { sampleData, summarise, toCsv } from "../src/funnel.js";

test("slugify normalises campaign names", () => {
  assert.equal(slugify("  Spring Sale_2026 "), "spring-sale-2026");
});

test("buildUtm tags a URL and replaces old UTM params", () => {
  const r = buildUtm({ url: "https://example.com/p?utm_source=old&ref=1", source: "Newsletter", medium: "email", campaign: "Spring Sale" });
  assert.ok(r.ok);
  const u = new URL(r.url);
  assert.equal(u.searchParams.get("utm_source"), "newsletter");
  assert.equal(u.searchParams.get("utm_campaign"), "spring-sale");
  assert.equal(u.searchParams.get("ref"), "1");
  assert.ok(r.warnings.some((w) => w.includes("already had utm_source")));
  assert.deepEqual(parseUtm(r.url), { source: "newsletter", medium: "email", campaign: "spring-sale" });
});

test("buildUtm reports missing required fields and bad URLs", () => {
  assert.equal(buildUtm({ url: "", source: "a", medium: "email", campaign: "c" }).ok, false);
  const r = buildUtm({ url: "example.com", source: "a" });
  assert.equal(r.ok, false);
  assert.equal(r.errors.length, 2);
});

test("isCopyShortcut matches Ctrl+Enter and Cmd+Enter only", () => {
  assert.equal(isCopyShortcut({ key: "Enter", ctrlKey: true }), true);
  assert.equal(isCopyShortcut({ key: "Enter", metaKey: true }), true);
  assert.equal(isCopyShortcut({ key: "Enter" }), false, "plain Enter still submits the form");
  assert.equal(isCopyShortcut({ key: "c", ctrlKey: true }), false);
  assert.equal(isCopyShortcut({ key: "Enter", ctrlKey: true, shiftKey: true }), false);
  assert.equal(isCopyShortcut({ key: "Enter", metaKey: true, altKey: true }), false);
  assert.equal(isCopyShortcut({ key: "Enter", ctrlKey: true, repeat: true }), false, "holding the keys copies once");
});

const GOOD = `<html lang="en"><head><title>Tidewell notes: fast, private note taking app</title>
<meta name="description" content="Tidewell is a fast, private note taking app that syncs across devices. Try it free for 14 days, no card needed.">
<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="canonical" href="https://tidewell.example/">
<meta property="og:title" content="Tidewell"><meta property="og:image" content="/og.png"><meta name="twitter:card" content="summary_large_image">
</head><body><h1>Note taking app that keeps up</h1><img src="a.png" alt="App screen">${"word ".repeat(320)}</body></html>`;

test("analyze scores a well-formed page highly", () => {
  const r = analyze(GOOD, { keyword: "note taking app" });
  assert.ok(r.score >= 95, `score ${r.score}`);
  assert.ok(r.checks.every((c) => c.ok));
});

test("analyze flags the important problems first", () => {
  const r = analyze(`<html><head><meta name="robots" content="noindex"></head><body><h1>a</h1><h1>b</h1><img src=x></body></html>`);
  assert.ok(r.score < 30);
  assert.equal(r.checks[0].severity, "high");
  assert.ok(r.checks.find((c) => c.id === "noindex" && !c.ok));
  assert.ok(r.checks.find((c) => c.id === "alt" && !c.ok));
});

test("serpPreview truncates long titles", () => {
  const p = serpPreview(extract(`<title>${"Very long title ".repeat(10)}</title>`));
  assert.ok(p.title.length <= 60);
  assert.ok(p.title.endsWith("…"));
});

test("subject scorer rewards good lines and punishes spammy ones", () => {
  const good = scoreSubject("{{first_name}}, 3 quick ways to plan your week");
  const bad = scoreSubject("FREE CASH!!! Act now, guaranteed winner");
  assert.ok(good.score > 80, `good ${good.score}`);
  assert.ok(bad.score < 30, `bad ${bad.score}`);
  assert.equal(scoreSubject("").score, 0);
  assert.equal(rankSubjects(["FREE!!!", "Your March report is ready"])[0].subject, "Your March report is ready");
});

test("funnel maths is consistent", () => {
  const rows = sampleData();
  assert.equal(rows.length, 60);
  assert.deepEqual(sampleData(), rows, "deterministic");
  const s = summarise(rows, { weeks: 4 });
  assert.equal(s.byWeek.length, 4);
  assert.equal(s.funnel[0].value, s.totals.visits);
  assert.ok(s.funnel.every((f, i) => i === 0 || f.value <= s.funnel[i - 1].value));
  assert.equal(s.byChannel.reduce((t, c) => t + c.paid, 0), s.totals.paid);
  const one = summarise(rows, { weeks: 4, channel: "email" });
  assert.equal(one.byChannel.length, 1);
  assert.equal(toCsv(rows).split("\n").length, 61);
});
