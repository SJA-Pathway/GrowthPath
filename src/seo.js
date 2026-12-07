// SEO meta analyzer: reads a page's <head> and body markup and returns prioritised, plain-English fixes.
// Works in the browser and in Node (no DOM needed), so the same checks run on the site and in tests.

const decode = (s) =>
  String(s ?? "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

function attrs(tag) {
  const out = {};
  const re = /([a-zA-Z:_-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let m;
  while ((m = re.exec(tag))) out[m[1].toLowerCase()] = decode(m[3] ?? m[4] ?? m[5]);
  return out;
}

const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, "gi"))].map((m) => attrs(m[0]));
const inner = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, "gi"))].map((m) => decode(m[1].replace(/<[^>]+>/g, " ")));

/** Pull the facts the checks need out of raw HTML. */
export function extract(html) {
  const src = String(html ?? "");
  const metas = tags(src, "meta");
  const meta = (key) => metas.find((m) => (m.name || m.property || "").toLowerCase() === key)?.content;
  const links = tags(src, "link");
  const body = src.replace(/<head[\s\S]*?<\/head>/i, "").replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ");
  const text = decode(body.replace(/<[^>]+>/g, " "));
  return {
    title: inner(src, "title")[0] ?? "",
    description: meta("description") ?? "",
    robots: meta("robots") ?? "",
    viewport: meta("viewport") ?? "",
    lang: attrs((src.match(/<html\b[^>]*>/i) || [""])[0]).lang ?? "",
    canonical: links.find((l) => (l.rel || "").toLowerCase() === "canonical")?.href ?? "",
    og: { title: meta("og:title") ?? "", description: meta("og:description") ?? "", image: meta("og:image") ?? "", url: meta("og:url") ?? "" },
    twitterCard: meta("twitter:card") ?? "",
    h1: inner(src, "h1"),
    h2: inner(src, "h2"),
    images: tags(body, "img"),
    words: text ? text.split(/\s+/).length : 0,
    text,
  };
}

const W = { high: 18, medium: 9, low: 4 };

/**
 * Analyse a page.
 * @param {string} html
 * @param {{keyword?: string}} [opts]
 * @returns {{score: number, facts: object, checks: {id: string, ok: boolean, severity: "high"|"medium"|"low", label: string, fix: string}[]}}
 */
export function analyze(html, opts = {}) {
  const f = extract(html);
  const kw = String(opts.keyword ?? "").trim().toLowerCase();
  const checks = [];
  const add = (id, ok, severity, label, fix) => checks.push({ id, ok: Boolean(ok), severity, label, fix: ok ? "" : fix });

  const tl = f.title.length;
  add("title", tl > 0, "high", "Page has a title", "Add a <title>. It's the blue link people click in search results.");
  add("title-length", tl >= 30 && tl <= 60, "medium", `Title length (${tl} characters)`, tl > 60 ? "Cut the title to 60 characters or fewer so search engines don't truncate it." : "Lengthen the title to 30–60 characters so it says what the page offers.");
  const dl = f.description.length;
  add("description", dl > 0, "high", "Meta description present", "Write a meta description. Without one, search engines pick a random sentence from the page.");
  add("description-length", dl >= 70 && dl <= 160, "medium", `Description length (${dl} characters)`, dl > 160 ? "Trim the description to 160 characters so the end isn't cut off." : "Expand the description to 70–160 characters with a clear reason to click.");
  add("h1", f.h1.length === 1, "high", `One H1 heading (found ${f.h1.length})`, f.h1.length ? "Use exactly one H1. Turn the others into H2s." : "Add one H1 that names the page's main topic.");
  add("noindex", !/noindex/i.test(f.robots), "high", "Page can be indexed", "Remove noindex from the robots meta tag, or this page will never appear in search.");
  add("canonical", Boolean(f.canonical), "medium", "Canonical URL set", "Add <link rel=\"canonical\"> so duplicate URLs pass their ranking to one page.");
  add("viewport", /width=device-width/i.test(f.viewport), "medium", "Mobile viewport tag", "Add <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"> so the page is mobile friendly.");
  add("lang", Boolean(f.lang), "low", "Language declared", "Add lang=\"en\" (or your language) to the <html> tag for screen readers and search engines.");
  const missingAlt = f.images.filter((i) => !("alt" in i)).length;
  add("alt", missingAlt === 0, "medium", `Images have alt text (${f.images.length - missingAlt} of ${f.images.length})`, `Add alt text to ${missingAlt} image${missingAlt === 1 ? "" : "s"}. Describe what each one shows.`);
  add("og", f.og.title && f.og.image, "low", "Open Graph title and image", "Add og:title and og:image so links shared on social apps show a rich preview.");
  add("twitter", Boolean(f.twitterCard), "low", "Social card type", "Add <meta name=\"twitter:card\" content=\"summary_large_image\"> for large link previews.");
  add("words", f.words >= 300, "low", `Body copy (${f.words} words)`, "Pages under 300 words rarely rank. Add useful detail that answers the searcher's question.");
  if (kw) {
    add("kw-title", f.title.toLowerCase().includes(kw), "high", `Keyword "${kw}" in title`, `Work "${kw}" into the title, ideally near the start.`);
    add("kw-h1", f.h1.some((h) => h.toLowerCase().includes(kw)), "medium", `Keyword in H1`, `Use "${kw}" in the H1 heading.`);
    add("kw-desc", f.description.toLowerCase().includes(kw), "low", `Keyword in description`, `Mention "${kw}" in the meta description. Search engines bold matching words.`);
  }

  const total = checks.reduce((s, c) => s + W[c.severity], 0);
  const got = checks.reduce((s, c) => s + (c.ok ? W[c.severity] : 0), 0);
  const order = { high: 0, medium: 1, low: 2 };
  checks.sort((a, b) => Number(a.ok) - Number(b.ok) || order[a.severity] - order[b.severity]);
  return { score: Math.round((100 * got) / total), facts: f, checks };
}

/** How the result might look in a search engine, truncated the way most do. */
export function serpPreview(facts, url = "https://example.com/") {
  const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s);
  return { title: cut(facts.title || "Untitled page", 60), url: facts.canonical || url, description: cut(facts.description || facts.text.slice(0, 200), 158) };
}
