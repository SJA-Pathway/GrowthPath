// Funnel analytics: a fictional, deterministic 12-week dataset for "Tidewell", a made-up note-taking app,
// plus the maths an analytics dashboard needs (totals, step conversion, drop-off, CAC, week-over-week change).

export const STAGES = ["Visits", "Sign-ups", "Activated", "Paid"];

export const CHANNELS = [
  { id: "organic", name: "Organic search", spend: 0, base: 4200, rates: [0.062, 0.48, 0.21] },
  { id: "paid", name: "Paid search", spend: 1850, base: 2600, rates: [0.071, 0.41, 0.17] },
  { id: "social", name: "Social", spend: 900, base: 3100, rates: [0.038, 0.36, 0.12] },
  { id: "email", name: "Email", spend: 120, base: 1300, rates: [0.094, 0.58, 0.27] },
  { id: "referral", name: "Referral", spend: 300, base: 800, rates: [0.11, 0.55, 0.3] },
];

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

/** 12 weeks of rows: {week, channel, visits, signups, activated, paid, spend}. Same output every time. */
export function sampleData(weeks = 12) {
  const r = rng(2026);
  const rows = [];
  for (let w = 0; w < weeks; w++) {
    for (const c of CHANNELS) {
      const growth = 1 + w * (c.id === "organic" ? 0.045 : c.id === "social" ? 0.03 : 0.015);
      const visits = Math.round(c.base * growth * (0.9 + r() * 0.2));
      const signups = Math.round(visits * c.rates[0] * (0.92 + r() * 0.16));
      const activated = Math.round(signups * c.rates[1] * (0.92 + r() * 0.16));
      const paid = Math.round(activated * c.rates[2] * (0.9 + r() * 0.2));
      rows.push({ week: w + 1, channel: c.id, visits, signups, activated, paid, spend: Math.round(c.spend * (0.95 + r() * 0.1)) });
    }
  }
  return rows;
}

const sum = (rows, k) => rows.reduce((t, r) => t + r[k], 0);

/**
 * Summarise rows for the last `weeks` weeks, optionally for one channel.
 * @param {ReturnType<typeof sampleData>} rows
 * @param {{weeks?: number, channel?: string}} [opts]
 */
export function summarise(rows, opts = {}) {
  const maxWeek = Math.max(...rows.map((r) => r.week));
  const weeks = opts.weeks ?? maxWeek;
  const inRange = rows.filter((r) => r.week > maxWeek - weeks && (!opts.channel || r.channel === opts.channel));
  const prev = rows.filter((r) => r.week <= maxWeek - weeks && r.week > maxWeek - 2 * weeks && (!opts.channel || r.channel === opts.channel));
  const totals = { visits: sum(inRange, "visits"), signups: sum(inRange, "signups"), activated: sum(inRange, "activated"), paid: sum(inRange, "paid"), spend: sum(inRange, "spend") };
  const values = [totals.visits, totals.signups, totals.activated, totals.paid];
  const funnel = STAGES.map((stage, i) => ({
    stage,
    value: values[i],
    ofTop: values[0] ? values[i] / values[0] : 0,
    fromPrev: i === 0 ? 1 : values[i - 1] ? values[i] / values[i - 1] : 0,
  }));
  const biggestDrop = funnel.slice(1).reduce((worst, s, i) => (1 - s.fromPrev > 1 - worst.fromPrev ? { ...s, from: STAGES[i] } : worst), { ...funnel[1], from: STAGES[0] });
  const byWeek = [];
  for (let w = maxWeek - weeks + 1; w <= maxWeek; w++) {
    const wk = inRange.filter((r) => r.week === w);
    byWeek.push({ week: w, visits: sum(wk, "visits"), paid: sum(wk, "paid"), signups: sum(wk, "signups") });
  }
  const byChannel = CHANNELS.filter((c) => !opts.channel || c.id === opts.channel).map((c) => {
    const cr = inRange.filter((r) => r.channel === c.id);
    const v = sum(cr, "visits"), p = sum(cr, "paid"), sp = sum(cr, "spend");
    return { id: c.id, name: c.name, visits: v, paid: p, conversion: v ? p / v : 0, cac: p ? sp / p : 0, spend: sp };
  });
  const prevPaid = sum(prev, "paid");
  return {
    weeks,
    totals,
    funnel,
    biggestDrop,
    byWeek,
    byChannel,
    conversion: totals.visits ? totals.paid / totals.visits : 0,
    cac: totals.paid ? totals.spend / totals.paid : 0,
    paidChange: prevPaid ? (totals.paid - prevPaid) / prevPaid : null,
  };
}

/** Rows to CSV, for the "export" button and for spreadsheets. */
export function toCsv(rows) {
  const cols = ["week", "channel", "visits", "signups", "activated", "paid", "spend"];
  return [cols.join(","), ...rows.map((r) => cols.map((c) => r[c]).join(","))].join("\n");
}
