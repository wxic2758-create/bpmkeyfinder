# TuneBPMKey UX and analyzer verification

## Production baseline

- Fetched all remotes on 2026-12-11. The live Shipsite integration branch is `origin/shipsite/run_71561b76-6db` at `3966d0175f6201ac22ea67327a4bdd6488cf8bc4`. `origin/main` is the older `588ea3abec734ca4bbb612e2deb6952d2d9523bf`, so the feature branch and PR use the Shipsite branch.
- The production site at `https://tunebpmkey.com/` was exercised in headless Google Chrome at 1440×900, 390×844 and 320×720. `https://www.tunebpmkey.com/pricing/?source=ux-check` returned 301 to `https://tunebpmkey.com/pricing/?source=ux-check`.
- Reproduction: load the home page, click **Check BPM and key** without selecting a file. The live site analyzes its built-in sample instead of requesting a file. Select a synthetic invalid `.mp3` and run again; the site reports the general “Could not read audio samples” error. Its first screen shows the old Bpmkeyfinder name and a native file input. These are observed production behaviors, not inferred algorithm failures. No browser page errors were recorded in this baseline.
- Production loaded Google Analytics 4 (`G-92RLLQMPVP`) and Microsoft Clarity (`zq8cjazwql`). Its old cookie/privacy text said there was no analytics storage; the new English policy says these services may use cookies or identifiers. [Google Analytics cookie guidance](https://support.google.com/analytics/answer/11397207?hl=en) and [Microsoft Clarity cookie list](https://learn.microsoft.com/en-gb/clarity/setup-and-installation/cookie-list) support that wording.

## What changed

- The shared brand and shell now say TuneBPMKey. The home page places the analyzer first in the visual flow and states MP3/WAV, 25 MB, 4 seconds to 10 minutes, local processing and no account. The original SEO paths, canonical URLs, GA4/Clarity IDs, and core event names remain.
- Choose or drop one file, or explicitly choose the generated sample. The analyzer validates extension, size, duration and decoding; reports running, success and distinct errors; cancels or replaces an in-flight run; and sends a representative 16-second passage to a worker for tempo/key measurement. The output shows BPM and musical key prominently, offers a half/double BPM counting option, copies the result, and plays the original passage with metronome clicks and pause/resume. The sample is generated on the device.
- Pricing describes the free tool and Pro as coming soon, without a price or checkout. Privacy, cookies, contact and refund copy no longer describe accounts or paid features as currently live. The contact endpoint and D1 implementation were not modified.
- The preview build disables GA4 and Clarity tags. Its `robots.txt` disallows crawling, and its HTML has `noindex, nofollow`. Production build behavior remains controlled by the existing `NEXT_PUBLIC_BUILD_ENV=production` setting.

## Before and after captures

All after captures are from the isolated Cloudflare preview at the URL below. Before captures are from the live production site. The result screenshots focus on the result panel so the full controls remain visible.

| State | Before | After |
| --- | --- | --- |
| Desktop empty | [before](screenshots/before-desktop-empty.png) | [after](screenshots/after-en-desktop-empty.png) |
| Desktop result | [before](screenshots/before-desktop-result.png) | [after](screenshots/after-en-desktop-result.png) |
| Desktop invalid file | [before](screenshots/before-desktop-error.png) | [after](screenshots/after-en-desktop-error.png) |
| 390px empty | [before](screenshots/before-mobile390-empty.png) | [after](screenshots/after-en-mobile390-empty.png) |
| 390px result | [before](screenshots/before-mobile390-result.png) | [after](screenshots/after-en-mobile390-result.png) |
| 390px invalid file | [before](screenshots/before-mobile390-error.png) | [after](screenshots/after-en-mobile390-error.png) |
| 320px empty | [before](screenshots/before-mobile320-empty.png) | [after](screenshots/after-en-mobile320-empty.png) |
| 320px result | [before](screenshots/before-mobile320-result.png) | [after](screenshots/after-en-mobile320-result.png) |
| 320px invalid file | [before](screenshots/before-mobile320-error.png) | [after](screenshots/after-en-mobile320-error.png) |

Additional [Arabic RTL result](screenshots/after-ar-mobile390-result-full.png), [Arabic privacy page](screenshots/after-ar-mobile390-privacy.png), [German long-copy pricing page](screenshots/after-de-mobile390-pricing.png) and [English mobile full result](screenshots/after-en-mobile390-result-full.png) show text expansion and page context.

## Reproduce the checks

```sh
npm ci
npm run qa
node scripts/qa-generate-audio.mjs
NEXT_PUBLIC_BUILD_ENV=preview npm run dev -- --hostname 127.0.0.1
# In a second terminal, with Chrome installed:
CHROME_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' npm run qa:browser
NEXT_PUBLIC_BUILD_ENV=preview NEXT_PUBLIC_SITE_URL='https://shipsite-site-prj-0de333d6-743-bpmkeyfinder-preview.wxic2758.workers.dev' npm run build
```

`TUNEBPMKEY_TEST_URL` can point `qa:browser` to the isolated preview. The browser suite uses synthetic, non-sensitive audio and mocks the contact response; it does not send a contact message to production. An installed `ffmpeg` produces the MP3 test file. The browser suite verifies the four existing analytics event names with a local `gtag` stub and observes no audio POST or console/page errors.

| Fixture | Target | Measured in local and preview Chrome |
| --- | --- | --- |
| Plucked A minor | 60 BPM / A minor | 60 / A minor |
| Bright D major | 75 BPM / D major | 75 / D major |
| Bright D minor | 90 BPM / D minor | 90 / D minor |
| Plucked C major | 120 BPM / C major | 120 / C major |
| Bright D minor | 150 BPM / D minor | 150 / D minor |
| Plucked A minor | 180 BPM / A minor | 180 / A minor |
| MP3 plucked C major | 120 BPM / C major | 120 / C major |

The same browser run passed invalid MP3, silent audio, under-4-second audio, over-10-minute audio and over-25-MB file recovery; cancel, rapid replacement, drag/drop, playback, pause/resume, alternate clicks, copy, reanalysis and sample reset. It checked eight routes, canonical/robots metadata and an isolated mocked contact submission. Structural QA covered 36 language packs; browser QA covered all 36 at 390px and 320px on the analyzer, and all seven content pages × 36 languages at 320px. The production www redirect was checked separately; the preview has its own noindex canonical origin.

## Isolated preview

[Open the clickable Cloudflare preview](https://shipsite-site-prj-0de333d6-743-bpmkeyfinder-preview.wxic2758.workers.dev/). The preview Worker is `shipsite-site-prj-0de333d6-743-bpmkeyfinder-preview`, separate from the production Worker. Wrangler reported only `ASSETS`, `CF_VERSION_METADATA`, `NEXT_PUBLIC_SITE_URL` and `SHIPSITE_ENVIRONMENT=preview` bindings; there is no D1 binding. Shipsite reported no active run at deployment time. The preview contact endpoint therefore cannot write to production D1. The published preview browser run passed the same synthetic analyzer suite. No production deploy or database write was performed.

## Remaining limits

- Accuracy above is for deterministic synthetic sources, not a general accuracy guarantee for commercial recordings, time-varying live music, unusual timbres or ambiguous harmony. The estimator uses one representative 16-second passage; the UI says this and offers listening comparison rather than a fabricated confidence percentage.
- MP3/WAV decoding depends on the browser for compressed formats. Desktop Chrome and mobile-width Chrome were tested; physical iOS/Android devices and other codecs were not.
- There are 36 complete runtime translations for the home analyzer and all seven supporting pages. English canonical HTML and SEO metadata remain the initial static response; translations hydrate in the browser from the saved preference, without fabricated locale URLs or hreflang. A separate localized SEO publication pass would be needed for language-specific search landing pages. See [localization review](localization.md).
- The historical Shipsite QA report dated 2026-12-08 predates this branch and shows blockers; it is not evidence that this PR failed. This PR is not merged or deployed to production.
