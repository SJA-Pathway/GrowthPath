// Live demo: the four GrowthPath tools, wired to the toolkit in src/ (copied to /js/lib at build time).
import { buildUtm, isCopyShortcut } from "./lib/utm.js";
import { analyze, serpPreview } from "./lib/seo.js";
import { rankSubjects } from "./lib/subject.js";
import { CHANNELS, sampleData, summarise, toCsv } from "./lib/funnel.js";
import { esc, initBoard } from "./board.js";

const REPO = "https://github.com/SJA-Pathway/GrowthPath";
const $ = (s) => document.querySelector(s);
const pct = (x, d = 1) => `${(x * 100).toFixed(d)}%`;
const num = (x) => Math.round(x).toLocaleString("en-US");
const debounce = (fn, ms = 160) => {
  let t = null, args;
  const run = (...a) => { args = a; clearTimeout(t); t = setTimeout(() => { t = null; fn(...args); }, ms); };
  run.flush = () => { if (t === null) return; clearTimeout(t); t = null; fn(...args); };
  return run;
};

// ------------------------------------------------------------------ Tabs
const rendered = {};
function selectTool(tool) {
  document.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tool === tool)));
  document.querySelectorAll(".panel").forEach((p) => (p.hidden = p.id !== `panel-${tool}`));
  if (!rendered[tool]) { rendered[tool] = true; RUN[tool](); }
}

// ------------------------------------------------------------------ UTM builder
let utmUrl = "";
let statusTimer;
const updateUtm = debounce(runUtm);

function runUtm() {
  const data = Object.fromEntries(new FormData($("#utm-form")));
  const r = buildUtm(data);
  utmUrl = r.url;
  const msgs = [...r.errors.map((m) => `<li class="err">${esc(m)}</li>`), ...r.warnings.map((m) => `<li>${esc(m)}</li>`)];
  if (!r.ok) {
    $("#utm-out").innerHTML = `<p class="out-h">Fix these to get your link</p><ul class="msgs">${msgs.join("")}</ul>`;
    return;
  }
  const [base, query] = r.url.split("?");
  const pretty = `${esc(base)}?${query.split("&").map((kv) => { const [k, v] = kv.split("="); return `<span class="k">${esc(k)}</span>=${esc(decodeURIComponent(v))}`; }).join("&amp;")}`;
  $("#utm-out").innerHTML = `
    <p class="out-h">Your tracking link</p>
    <div class="linkbox">${pretty}</div>
    <div class="out-actions"><button class="btn primary small" type="button" id="utm-copy">Copy link</button><a class="btn small" href="${esc(r.url)}" target="_blank" rel="noopener">Open in a new tab</a></div>
    <dl class="kv">${Object.entries(r.params).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
    ${msgs.length ? `<ul class="msgs">${msgs.join("")}</ul>` : `<ul class="msgs"><li class="ok">Clean link. Every field follows the naming convention.</li></ul>`}`;
  $("#utm-copy").addEventListener("click", () => copyUtm(r.url));
}

async function copyUtm(url) {
  const btn = $("#utm-copy");
  try { await navigator.clipboard.writeText(url); btn.textContent = "Copied"; announce("Link copied to the clipboard."); }
  catch { btn.textContent = "Select the link to copy"; announce("Couldn't copy the link. Select it and copy it yourself."); }
  setTimeout(() => (btn.textContent = "Copy link"), 1600);
}

// Cleared first so screen readers repeat the message when the same link is copied twice.
function announce(msg) {
  const el = $("#utm-status");
  el.textContent = "";
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => (el.textContent = msg), 100);
}

function onUtmKeydown(e) {
  if (!isCopyShortcut(e)) return;
  e.preventDefault();
  updateUtm.flush();
  if (utmUrl) copyUtm(utmUrl);
  else announce("No link to copy yet. Fix the fields listed first.");
}

// ------------------------------------------------------------------ SEO analyzer
const SAMPLE_HTML = `<!doctype html>
<html>
<head>
  <title>Tidewell | Notes</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta property="og:title" content="Tidewell notes">
</head>
<body>
  <h1>The note taking app that keeps up with you</h1>
  <img src="/screens/editor.png">
  <img src="/screens/sync.png" alt="Notes syncing between a phone and a laptop">
  <h2>Write fast, find anything</h2>
  <p>Tidewell is a fictional app used for this demo. Capture ideas in seconds, tag them, and search across every device.</p>
  <h1>Pricing</h1>
</body>
</html>`;

function runSeo() {
  const html = $("#seo-html").value;
  if (!html.trim()) { $("#seo-out").innerHTML = `<p class="empty">Paste a page's HTML to audit it. View source in your browser, copy everything, and paste it here.</p>`; return; }
  const r = analyze(html, { keyword: $("#seo-kw").value });
  const s = serpPreview(r.facts, "https://tidewell.example/");
  const fails = r.checks.filter((c) => !c.ok).length;
  $("#seo-out").innerHTML = `
    <div class="score"><b>${r.score}</b><span>/ 100 · ${fails ? `${fails} fix${fails === 1 ? "" : "es"}, most important first` : "nothing to fix"}</span></div>
    <p class="out-h">Search result preview</p>
    <div class="serp"><div class="u">${esc(s.url)}</div><div class="t">${esc(s.title)}</div><p class="d">${esc(s.description)}</p></div>
    <ul class="seo-checks">${r.checks.map((c, i) => `<li class="${c.ok ? "pass" : "fail"}" style="animation-delay:${i * 30}ms">
      <span class="ic" aria-hidden="true">${c.ok ? "✓" : "!"}</span><strong>${esc(c.label)}</strong><span class="sev ${c.severity}">${c.ok ? "pass" : c.severity}</span>
      ${c.ok ? "" : `<span class="fix">${esc(c.fix)}</span>`}</li>`).join("")}</ul>`;
}

// ------------------------------------------------------------------ Subject scorer
const SAMPLE_SUBJECTS = ["{{first_name}}, 3 quick ways to plan your week", "FREE upgrade!!! Act now before it's gone", "Our March product update", "Why your notes keep disappearing?"].join("\n");

function runSubject() {
  const list = $("#subj").value.split("\n");
  const ranked = rankSubjects(list, { preheader: $("#subj-pre").value });
  if (!ranked.length) { $("#subj-out").innerHTML = `<p class="empty">Write one subject line per line to compare them.</p>`; return; }
  $("#subj-out").innerHTML = `<p class="out-h">${ranked.length > 1 ? "Ranked, best first" : "Score"}</p><ol class="variants">${ranked.map((v, i) => `
    <li class="variant ${i === 0 && ranked.length > 1 ? "best" : ""}" style="animation-delay:${i * 60}ms">
      <div class="variant-top"><span class="ring" style="--p:${v.score}"><b>${v.score}</b></span><div><div class="s">${esc(v.subject)}</div><div class="g">${v.grade} · ${v.length} characters · ${v.words} words</div></div></div>
      <p class="phone">On a phone: <code>${esc(v.mobileCut)}</code></p>
      <ul class="reasons">${v.checks.map((c) => `<li><span class="d ${c.delta > 0 ? "up" : c.delta < 0 ? "down" : ""}">${c.delta > 0 ? "+" : ""}${c.delta || "·"}</span>${esc(c.note)}</li>`).join("")}</ul>
    </li>`).join("")}</ol>`;
}

// ------------------------------------------------------------------ Funnel dashboard
const ROWS = sampleData();

function lineChart(series, w = 560) {
  const h = 220, l = 44, r = 12, t = 12, b = 28;
  const max = Math.max(...series.map((d) => d.v)) * 1.1;
  const x = (i) => l + ((w - l - r) * i) / Math.max(1, series.length - 1);
  const y = (v) => t + (h - t - b) * (1 - v / max);
  const d = series.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
  const ticks = [0, 0.5, 1].map((f) => max * f);
  return `<svg class="linechart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Weekly paid sign-ups">
    ${ticks.map((v) => `<line class="grid" x1="${l}" x2="${w - r}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${l - 8}" y="${y(v) + 4}" text-anchor="end">${num(v)}</text>`).join("")}
    ${series.map((p, i) => (series.length <= (w < 420 ? 6 : 12) || i % 2 === 0 ? `<text class="axis" x="${x(i)}" y="${h - 8}" text-anchor="middle">W${p.week}</text>` : "")).join("")}
    <path class="area" d="${d}L${x(series.length - 1)},${y(0)}L${x(0)},${y(0)}Z"/>
    <path class="ln" d="${d}"/>
    <line class="cross" id="fn-cross" y1="${t}" y2="${h - b}" visibility="hidden"/>
    <circle class="mk" id="fn-mk" r="5" visibility="hidden"/>
    ${series.map((p, i) => `<rect class="hit" data-i="${i}" x="${x(i) - (w - l - r) / series.length / 2}" y="0" width="${(w - l - r) / series.length}" height="${h}"/>`).join("")}
  </svg>`;
}

function runFunnel() {
  const s = summarise(ROWS, { weeks: Number($("#fn-weeks").value), channel: $("#fn-channel").value || undefined });
  const chg = s.paidChange;
  const chartW = Math.max(260, Math.round(($("#fn-out").clientWidth || 560) * (innerWidth > 860 ? 0.52 : 1) - 40));
  const top = s.funnel[0].value || 1;
  $("#fn-out").innerHTML = `
    <dl class="tiles">
      <div class="tile"><dt>Visits</dt><dd>${num(s.totals.visits)}</dd></div>
      <div class="tile"><dt>Paid sign-ups</dt><dd>${num(s.totals.paid)}</dd><div class="chg ${chg == null ? "" : chg >= 0 ? "up" : "down"}">${chg == null ? "No earlier period to compare" : `${chg >= 0 ? "▲" : "▼"} ${pct(Math.abs(chg))} vs previous ${s.weeks} weeks`}</div></div>
      <div class="tile"><dt>Visit → paid</dt><dd>${pct(s.conversion, 2)}</dd></div>
      <div class="tile"><dt>Blended CAC</dt><dd>${s.totals.spend ? `$${s.cac.toFixed(2)}` : "$0"}</dd><div class="chg">$${num(s.totals.spend)} spend</div></div>
    </dl>
    <div class="dash-grid">
      <div class="chart-card">
        <h4>Funnel</h4><p class="cap">Share of visits reaching each stage</p>
        <div class="fbars">${s.funnel.map((f, i) => `<div class="fbar"><span>${f.stage}</span><div class="track" title="${f.stage}: ${num(f.value)}"><span class="fill" style="width:${Math.max(1.5, (100 * f.value) / top)}%;animation-delay:${i * 90}ms"></span><span class="val${f.value / top > 0.3 ? " on" : ""}">${num(f.value)}</span></div>${i ? `<span class="step">${pct(f.fromPrev)} of ${s.funnel[i - 1].stage.toLowerCase()}</span>` : ""}</div>`).join("")}</div>
        <p class="insight">Biggest drop: <strong>${s.biggestDrop.from} → ${s.biggestDrop.stage}</strong>, where ${pct(1 - s.biggestDrop.fromPrev)} fall away. Start experiments here.</p>
      </div>
      <div class="chart-card" id="fn-line">
        <h4>Paid sign-ups per week</h4><p class="cap">Hover or tap a week for the exact count</p>
        ${lineChart(s.byWeek.map((w) => ({ week: w.week, v: w.paid, visits: w.visits })), chartW)}
        <div class="tip" id="fn-tip" hidden></div>
      </div>
    </div>
    <div class="table-scroll"><table class="chtable"><caption class="out-h" style="text-align:left;padding-top:20px">By channel</caption>
      <thead><tr><th>Channel</th><th class="n hide-xs">Visits</th><th class="n">Paid</th><th class="n">Conversion</th><th class="n">CAC</th></tr></thead>
      <tbody>${s.byChannel.sort((a, b) => b.paid - a.paid).map((c) => `<tr><td>${esc(c.name)}</td><td class="n hide-xs">${num(c.visits)}</td><td class="n">${num(c.paid)}</td><td class="n">${pct(c.conversion, 2)}</td><td class="n">${c.spend ? `$${c.cac.toFixed(2)}` : "organic"}</td></tr>`).join("")}</tbody></table></div>`;

  // crosshair + tooltip
  const card = $("#fn-line"), svg = card.querySelector("svg"), tip = $("#fn-tip");
  const pts = s.byWeek;
  svg.querySelectorAll(".hit").forEach((h) => {
    const show = () => {
      const i = Number(h.dataset.i), p = pts[i];
      const rect = h.getBBox(), cx = rect.x + rect.width / 2;
      const max = Math.max(...pts.map((d) => d.paid)) * 1.1, yv = 12 + (220 - 40) * (1 - p.paid / max);
      svg.querySelector("#fn-cross").setAttribute("x1", cx); svg.querySelector("#fn-cross").setAttribute("x2", cx); svg.querySelector("#fn-cross").setAttribute("visibility", "visible");
      const mk = svg.querySelector("#fn-mk"); mk.setAttribute("cx", cx); mk.setAttribute("cy", yv); mk.setAttribute("visibility", "visible");
      const sb = svg.getBoundingClientRect(), cb = card.getBoundingClientRect();
      tip.hidden = false;
      tip.innerHTML = `Week ${p.week} · <b>${num(p.paid)}</b> paid · ${num(p.visits)} visits`;
      tip.style.left = `${Math.min(cb.width - 90, Math.max(90, sb.left - cb.left + (cx / chartW) * sb.width))}px`;
      tip.style.top = `${sb.top - cb.top + (yv / 220) * sb.height}px`;
    };
    h.addEventListener("pointerenter", show); h.addEventListener("pointerdown", show);
  });
  svg.addEventListener("pointerleave", () => { tip.hidden = true; svg.querySelector("#fn-cross").setAttribute("visibility", "hidden"); svg.querySelector("#fn-mk").setAttribute("visibility", "hidden"); });
}

function downloadCsv() {
  const blob = new Blob([toCsv(ROWS)], { type: "text/csv" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "tidewell-funnel-sample.csv" });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const RUN = { utm: runUtm, seo: runSeo, subject: runSubject, funnel: runFunnel };

// ------------------------------------------------------------------ Init
$("#seo-html").value = SAMPLE_HTML;
$("#subj").value = SAMPLE_SUBJECTS;
$("#fn-channel").insertAdjacentHTML("beforeend", CHANNELS.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join(""));
document.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => selectTool(b.dataset.tool)));
$("#utm-form").addEventListener("input", updateUtm);
$("#utm-form").addEventListener("keydown", onUtmKeydown);
$("#utm-form").addEventListener("submit", (e) => { e.preventDefault(); runUtm(); });
$("#seo-run").addEventListener("click", runSeo);
$("#seo-reset").addEventListener("click", () => { $("#seo-html").value = SAMPLE_HTML; $("#seo-kw").value = "note taking app"; runSeo(); });
$("#subj").addEventListener("input", debounce(runSubject));
$("#subj-pre").addEventListener("input", debounce(runSubject));
["#fn-weeks", "#fn-channel"].forEach((id) => $(id).addEventListener("change", runFunnel));
$("#fn-csv").addEventListener("click", downloadCsv);
let lastW = innerWidth;
addEventListener("resize", debounce(() => { if (innerWidth !== lastW && !$("#panel-funnel").hidden) { lastW = innerWidth; runFunnel(); } }, 250));
const initial = new URLSearchParams(location.search).get("tool");
selectTool(RUN[initial] ? initial : "utm");

initBoard({ repo: REPO, site: "https://growthpath.sjapathway.com" });
