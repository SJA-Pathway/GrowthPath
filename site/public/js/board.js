// Task board and feature cards, rendered from /data/tasks.json (a copy of the repo's tasks.json).

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const TRACK_LABEL = { ai: "AI", web: "Web", content: "Content", design: "Design" };
const LEVEL_LABEL = { "good-first-issue": "Good first issue", intermediate: "Intermediate", advanced: "Advanced" };
const PAGE = 12;

/** Split a task body into its summary paragraph(s) and acceptance-criteria bullets. */
function splitBody(body) {
  const [intro, rest = ""] = String(body).split(/\*\*Acceptance criteria\*\*:?/i);
  const criteria = rest.split("\n").map((l) => l.replace(/^\s*[-*]\s*/, "").trim()).filter(Boolean);
  return { intro: intro.trim().replace(/`([^`]+)`/g, "$1"), criteria };
}
const inline = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");

export function initBoard({ repo, site }) {
  const $ = (s) => document.querySelector(s);
  let board = { features: [], tasks: [] };
  let track = "";
  let shown = PAGE;

  const claimUrl = (t) => {
    const f = board.features.find((x) => x.id === t.feature);
    const body = `I'd like to work on **${t.id}: ${t.title}** (${f?.name ?? t.feature}).\n\n${t.body}\n\n**My plan:**\n- \n\n_Claimed from ${site}/#tasks_`;
    return `${repo}/issues/new?${new URLSearchParams({ title: `[${t.id}] ${t.title}`, body })}`;
  };
  const searchUrl = (t) => `${repo}/issues?q=${encodeURIComponent(`is:issue "[${t.id}]"`)}`;

  function filtered() {
    const feature = $("#f-feature").value, level = $("#f-level").value, q = $("#f-q").value.trim().toLowerCase();
    return board.tasks.filter(
      (t) => (!track || t.track === track) && (!feature || t.feature === feature) && (!level || t.level === level) && (!q || `${t.id} ${t.title} ${t.body}`.toLowerCase().includes(q)),
    );
  }

  function renderTasks() {
    const list = filtered();
    const open = list.filter((t) => t.status !== "done").length;
    $("#task-count").textContent = `${list.length} task${list.length === 1 ? "" : "s"} · ${open} open`;
    $("#task-list").innerHTML = list.length
      ? list.slice(0, shown).map((t) => {
          const f = board.features.find((x) => x.id === t.feature);
          const { intro, criteria } = splitBody(t.body);
          const action = t.status === "done"
            ? `<span class="badge done">Shipped</span>`
            : `<span><a href="${searchUrl(t)}" rel="noopener">Taken?</a> · <a class="btn small" href="${claimUrl(t)}" rel="noopener">Claim on GitHub</a></span>`;
          return `<li class="task ${t.status}">
            <header><span class="id">${esc(t.id)}</span><span class="badge ${t.level}">${LEVEL_LABEL[t.level] ?? esc(t.level)}</span><span class="badge ${t.track}">${TRACK_LABEL[t.track] ?? esc(t.track)}</span></header>
            <h3>${esc(t.title)}</h3>
            <p>${esc(intro)}</p>
            ${criteria.length ? `<details><summary>Acceptance criteria</summary><ul>${criteria.map((c) => `<li>${inline(c)}</li>`).join("")}</ul></details>` : ""}
            <footer><span>${esc(f?.name ?? t.feature)}</span>${action}</footer>
          </li>`;
        }).join("")
      : `<li class="empty-state"><svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="m20 20-4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><p>No tasks match these filters. Clear the search or pick another track.</p></li>`;
    $("#more").hidden = list.length <= shown;
    $("#more").textContent = `Show more tasks (${list.length - shown} left)`;
  }

  function renderFeatures() {
    $("#features-grid").innerHTML = board.features.map((f) => {
      const tasks = board.tasks.filter((t) => t.feature === f.id);
      const done = tasks.filter((t) => t.status === "done").length;
      const pct = f.status === "live" ? 100 : f.status === "beta" ? 60 : 15;
      return `<article class="feature reveal in">
        <span class="badge ${f.status === "live" ? "good-first-issue" : "track"}">${f.status === "live" ? "Live in the demo" : f.status === "beta" ? "Baseline built" : "Next big build"}</span>
        <h3>${esc(f.name)}</h3>
        <p>${esc(f.summary)}</p>
        <div class="meta"><span>${tasks.length} tasks</span><span>${done} shipped</span></div>
        <div class="bar" role="img" aria-label="Baseline ${pct}% complete"><span style="width:${pct}%"></span></div>
        <a class="small" href="${repo}/blob/main/${f.module}" rel="noopener"><code>${esc(f.module)}</code></a>
      </article>`;
    }).join("");
  }

  function renderStats() {
    const open = board.tasks.filter((t) => t.status === "open");
    const stats = [
      ["Tools live", board.features.filter((f) => f.status === "live").length],
      ["Open tasks", open.length],
      ["AI tasks", open.filter((t) => t.track === "ai").length],
      ["Good first issues", open.filter((t) => t.level === "good-first-issue").length],
    ];
    $("#stats").innerHTML = stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  }

  const reset = () => { shown = PAGE; renderTasks(); };
  document.querySelectorAll(".track-tabs button").forEach((b) => b.addEventListener("click", () => {
    track = b.dataset.track;
    document.querySelectorAll(".track-tabs button").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
    reset();
  }));
  ["#f-feature", "#f-level"].forEach((id) => $(id).addEventListener("change", reset));
  $("#f-q").addEventListener("input", reset);
  $("#more").addEventListener("click", () => { shown += PAGE; renderTasks(); });

  return fetch("/data/tasks.json")
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((data) => {
      board = data;
      $("#f-feature").insertAdjacentHTML("beforeend", board.features.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join(""));
      renderStats(); renderFeatures(); renderTasks();
    })
    .catch(() => {
      $("#task-list").innerHTML = `<li class="empty-state"><p>The task board didn't load. Check your connection and refresh, or browse <a href="${repo}/blob/main/tasks.json">tasks.json on GitHub</a>.</p></li>`;
      $("#features-grid").innerHTML = "";
    });
}
