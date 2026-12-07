# GrowthPath

### ▶️ Live: **[growthpath.sjapathway.com](https://growthpath.sjapathway.com)**

[![MIT License](https://img.shields.io/badge/licence-MIT-b8862b.svg)](LICENSE)

**Open-source growth marketing tools: a UTM builder, SEO analyzer, email subject line scorer and funnel dashboard, plus a social scheduler being built in the open.**

GrowthPath is an [SJA Pathway](https://sjapathway.com) open-source project for the **growth marketing** track. Marketers and developers build it together, and every tool works in your browser right now.

![GrowthPath hero: a growth curve climbing over weekly bars](site/public/og.jpg)

## The problem it solves

Most growth tooling is a black box behind a paywall. Nobody can see why a subject line "scores 72" or why an SEO tool calls something critical. GrowthPath shows its working instead: every score has a reason, every rule is in readable code, and the data in the demo is fictional so anyone can try it safely. For contributors it's real, portfolio-worthy marketing engineering, not a toy exercise.

## The tools

| Tool | What it does | Code |
| --- | --- | --- |
| **UTM builder** | Builds tracking links that follow one naming convention (lowercase, hyphens), warns about non-standard mediums and replaces stale `utm_` params. | [`src/utm.js`](src/utm.js) |
| **SEO analyzer** | Paste a page's HTML to get a 0–100 score, a search result preview and prioritised, plain-English fixes for title, description, headings, alt text, canonical, social tags and your focus keyword. | [`src/seo.js`](src/seo.js) |
| **Subject line scorer** | Scores and ranks A/B subject variants with a reason for every point: length, spam triggers, caps, personalisation, specifics, preview text and the phone cut-off. | [`src/subject.js`](src/subject.js) |
| **Funnel dashboard** | Visits → sign-ups → activated → paid for a fictional app called Tidewell, with range and channel filters, a weekly trend with tooltips, CAC by channel and CSV export. | [`src/funnel.js`](src/funnel.js) |
| **Social scheduler** | The next big build: composer with per-channel limits, content calendar and post queue. It starts from the task board. | [`tasks.json`](tasks.json) |

The toolkit in `src/` is plain ES modules with zero dependencies. The live site imports exactly the same files the tests cover.

## Run it locally

Needs Node 20 or newer.

```bash
git clone https://github.com/SJA-Pathway/GrowthPath.git
cd GrowthPath
npm test                 # toolkit tests (node:test, no install needed)
npm run verify           # tests + checks issues.json matches tasks.json

cd site
npm install
npm run dev              # builds and serves the site at http://localhost:8787
```

No environment variables are needed. There are no keys, tokens or tracking anywhere in the project.

## Project layout

```
GrowthPath/
├── src/                 # the toolkit: utm.js, seo.js, subject.js, funnel.js
├── test/                # node:test suites for every module
├── tasks.json           # the 100-task board, source of truth for the site
├── issues.json          # the same tasks as GitHub issues (generated)
├── scripts/issues.mjs   # tasks.json → issues.json (--check to verify)
└── site/
    ├── public/          # index.html, styles, js/app.js (demo), js/board.js (task board), js/ui.js (theme, hero)
    ├── scripts/build.mjs# copies public/, src/ (as /js/lib) and tasks.json into dist/
    └── wrangler.jsonc   # static assets Worker served at growthpath.sjapathway.com
```

## How the site and task board work

- `site/scripts/build.mjs` copies the static site into `site/dist/`, puts `src/` at `/js/lib` so the demo runs the real toolkit, and copies `tasks.json` to `/data/tasks.json`.
- The task board renders from that file: filter by track (AI, web, content, design), area, level or keyword, and expand any task to see its acceptance criteria.
- **Claim on GitHub** opens a pre-filled issue titled with the task id, so nobody duplicates work. When you ship, set the task's `status` to `"done"` in the same PR and run `npm run issues`.
- Deploys are manual from `site/` with `npm run deploy` (Cloudflare Workers static assets). There is no CI in this repo by design; `npm run verify` is the pre-PR check.

## Design notes

GrowthPath shares the SJA Pathway open-source family look with AIPath, Cairn, Lifeloop and PlayPath: warm paper neutrals, the SJA Pathway gold as the single accent, Fraunces for display type, Instrument Sans for text and JetBrains Mono for code. Dark mode is a re-picked night palette, not an inversion, and follows your system setting with a toggle that remembers your choice.

The hero is GrowthPath's own idea: weekly bars rise from the soil, then a compounding growth curve climbs over them like a vine, unfurling a leaf at each week while seeds drift upward. It reacts gently to the pointer and is drawn once, without motion, when reduced motion is on. Charts use a single accent hue, a recessive grid and hover/tap tooltips; tables back up every chart.

## Who can contribute

Contributing is completely free and open to everyone. This track is aimed at people with 2–3 years of growth or digital marketing experience. If you have strong projects, 1 year works too. Content and design tasks need no code at all.

1. Pick an open task on the [live board](https://growthpath.sjapathway.com/#tasks). Good first issues are a gentle start.
2. Claim it on GitHub so others know it's taken.
3. Fork and branch as `feat/<task-id>-short-name`, and open a PR with tests.
4. Mark it done in `tasks.json` in the same PR.
5. Tag the maintainer on the PR and say hello on Discord.

## Monthly challenge

Make 50 meaningful commits this month and you'll get a **certificate of appreciation**, plus a feature on SJA Pathway's LinkedIn and website. Meaningful means real work: features, fixes, tests and docs.

This is separate from the internship certificate and reference letter that come with the paid [internship plans](https://sjapathway.com/#pricing).

## Community

| | |
| --- | --- |
| Live site | [growthpath.sjapathway.com](https://growthpath.sjapathway.com) |
| Discord (100+ members) | [discord.gg/N2hvaYvQDS](https://discord.gg/N2hvaYvQDS) |
| WhatsApp channel (1,000+ followers) | [Follow the channel](https://whatsapp.com/channel/0029Vb6wksoL7UVaeAyIRA1N) |
| GitHub | [SJA-Pathway/GrowthPath](https://github.com/SJA-Pathway/GrowthPath) |
| Other Paths | [Cairn (WebPath)](https://webpath.sjapathway.com) · [AIPath](https://aipath.sjapathway.com) · [Lifeloop (AppPath)](https://apppath.sjapathway.com) · [PlayPath](https://playpath.sjapathway.com) |
| Contact | info@sjapathway.com |

## Deployment

The live site at [growthpath.sjapathway.com](https://growthpath.sjapathway.com) is served by one shared Cloudflare Worker that hosts every SJA Pathway Path site. Its source is in [`SJA-Pathway/AIPath` → `hub/`](https://github.com/SJA-Pathway/AIPath/tree/main/hub). `npm run deploy` in `site/` builds `site/dist` locally; maintainers then deploy from the hub (`cd hub && node build.mjs && npx wrangler deploy`), which picks up this repo's `site/` build.

## Licence

MIT. See [LICENSE](LICENSE).
