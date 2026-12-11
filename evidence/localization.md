# TuneBPMKey localization record

The historical production site was English only (`lib/site-config.json` has no locale URL routes). This change adds runtime localization to the existing eight routes and preserves their URLs and English canonical HTML. The selector is available on every page, stores `tunebpmkey-language` locally, restores the saved choice, updates `lang`/`dir` and the browser title/description, and keeps analyzer/form state while switching. Arabic and Hebrew use RTL. No locale URL or hreflang is advertised without a corresponding static localized SEO page.

## Source and coverage

- Source language: English, stabilized before translation.
- Analyzer/shared shell source: `locales/en.json`, 89 keys, SHA-256 `f0071e57328234cfa24c16dbf8527c2201379644603c070554ed469f4c33b564`.
- Content/form source: `locales/pages/en.json`, 94 keys, SHA-256 `03268db74ec7307912cf626de8980e345be8b6a27facf903f226cc062e53901d`.
- Target languages: `en`, `ar`, `ca`, `cs`, `da`, `de`, `el`, `es-ES`, `es-MX`, `fi`, `fr-FR`, `fr-CA`, `he`, `hi`, `hr`, `hu`, `id`, `it`, `ja`, `ko`, `ms`, `nl`, `no`, `pl`, `pt-BR`, `pt-PT`, `ro`, `ru`, `sk`, `sv`, `th`, `tr`, `uk`, `vi`, `zh-CN`, `zh-TW`.
- Runtime resource coverage: 36/36 locales × (89 shared/analyzer + 94 content/form) nonempty keys. English is a source resource, not a missing-translation fallback. No human review was used.

## AI translation and separate AI review

1. Initial translation: Google Translate neural MT translated the stable English resources, with placeholders, brands, link targets, analytics event names and local-storage keys protected as literals.
2. Independent AI editorial review: Codex (GPT-6) reviewed the rendered source and target resources separately, focusing on music terminology, core actions/status/errors, limits, privacy/payment claims, links, event identifiers, Chinese variants, and RTL/long-copy behavior. Corrections include musical key versus door/key or keyboard meanings, major/minor terminology, Pro availability, exact `task_start`/`readable_file`/`task_complete`/`check_play`, and `tunebpmkey-language`. This is AI review of product-critical semantics plus automated review of every resource key; it is not a claim of native-speaker proofreading of every sentence.
3. Structural QA: `npm run qa` checks all 36 dictionaries for exact keys, nonempty values, placeholders, protected URLs, identifiers and region-specific resources. The English content resource is checked against the seven source page JSON files.
4. Runtime QA: Playwright in Chrome checked all 36 locales at 390px and 320px on the analyzer and every content page × 36 locales at 320px, including title, heading, `lang`, `dir`, result retention, saved preference, horizontal overflow and browser errors. RTL and long-copy screenshots are in [QA evidence](QA.md).

The localized content is served as a browser runtime layer on the existing English routes. Search crawlers receive the English source and canonical metadata. Publishing translated SEO pages would require a separate route/content and search-validation pass; none are claimed here.
