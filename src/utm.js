// UTM builder: turns a landing page and campaign fields into a clean, consistent tracking link.

/** Mediums most analytics tools group into default channels. */
export const KNOWN_MEDIUMS = ["cpc", "email", "social", "paid-social", "organic-social", "referral", "display", "affiliate", "sms", "qr", "newsletter", "video"];

const FIELDS = ["source", "medium", "campaign", "term", "content", "id"];

/** Lowercase, trim, and turn spaces/underscores into hyphens so "Spring Sale" and "spring_sale" report as one campaign. */
export function slugify(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9\-.~{}]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Build a UTM-tagged URL.
 * @param {{url: string, source?: string, medium?: string, campaign?: string, term?: string, content?: string, id?: string}} input
 * @returns {{ok: boolean, url: string, params: Record<string,string>, warnings: string[], errors: string[]}}
 */
export function buildUtm(input) {
  const errors = [];
  const warnings = [];
  let target;
  const raw = String(input.url ?? "").trim();
  try {
    target = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (!raw) throw new Error("empty");
    if (!target.hostname.includes(".")) throw new Error("no tld");
  } catch {
    errors.push("Add a full landing page address, for example https://example.com/pricing.");
    return { ok: false, url: "", params: {}, warnings, errors };
  }
  if (!/^https:/i.test(raw) && /^http:/i.test(raw)) warnings.push("The page uses http. Link to the https version so the tracking survives redirects.");

  const params = {};
  for (const f of FIELDS) {
    const original = String(input[f] ?? "").trim();
    if (!original) continue;
    const clean = slugify(original);
    if (clean !== original) warnings.push(`utm_${f} was normalised from "${original}" to "${clean}" so reports don't split.`);
    if (clean) params[`utm_${f}`] = clean;
  }
  for (const req of ["source", "medium", "campaign"]) {
    if (!params[`utm_${req}`]) errors.push(`utm_${req} is required. Without it the visit lands in the wrong channel.`);
  }
  if (params.utm_medium && !KNOWN_MEDIUMS.includes(params.utm_medium)) {
    warnings.push(`"${params.utm_medium}" isn't a standard medium, so it may show up as "Unassigned". Try one of: ${KNOWN_MEDIUMS.slice(0, 6).join(", ")}.`);
  }
  for (const key of [...target.searchParams.keys()]) {
    if (key.startsWith("utm_")) {
      warnings.push(`The page address already had ${key}. It was replaced.`);
      target.searchParams.delete(key);
    }
  }
  for (const [k, v] of Object.entries(params)) target.searchParams.set(k, v);
  const url = target.toString();
  if (url.length > 2000) warnings.push("The link is over 2,000 characters and some apps will cut it off.");
  return { ok: errors.length === 0, url: errors.length ? "" : url, params, warnings, errors };
}

/**
 * True for Ctrl+Enter or Cmd+Enter, the builder's copy-link shortcut. Other modifiers and key repeats don't count.
 * @param {{key: string, ctrlKey?: boolean, metaKey?: boolean, altKey?: boolean, shiftKey?: boolean, repeat?: boolean}} e a KeyboardEvent
 */
export function isCopyShortcut(e) {
  return e.key === "Enter" && !(e.altKey || e.shiftKey || e.repeat) && !!(e.ctrlKey || e.metaKey);
}

/** Read the UTM fields back out of a tagged link. */
export function parseUtm(url) {
  try {
    const u = new URL(url);
    const out = {};
    for (const f of FIELDS) {
      const v = u.searchParams.get(`utm_${f}`);
      if (v) out[f] = v;
    }
    return out;
  } catch {
    return {};
  }
}
