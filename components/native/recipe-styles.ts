// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>;
// the platform ships no stylesheet of its own, so the site's look is this
// recipe and the styles its engineer writes. Rules that fetch, execute or
// cover the page are not allowed in it.
export const recipeStyles: string = `:root {
  --background: #f6f7fb;
  --surface: #FFFFFF;
  --text: #13172b;
  --text-muted: #515b73;
  --accent: #3646de;
  --accent-hover: #2834b9;
  --accent-active: #20279a;
  --secondary: #eef0ff;
  --border: #dce0eb;
  --shadow: 0 18px 55px rgba(22, 36, 87, 0.08);
  --section: 64px;
}

*, *::before, *::after {
  box-sizing: border-box;
}

html {
  font-size: 16px;
}

body {
  margin: 0;
  background: var(--background);
  color: var(--text);
  font-family: system-ui, -apple-system, 'DM Sans Variable', sans-serif;
  font-size: 18px;
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}

h1, h2, h3 {
  font-family: system-ui, -apple-system, 'DM Sans Variable', sans-serif;
  color: var(--text);
  text-wrap: balance;
  font-weight: 700;
}

h1 {
  font-size: clamp(2.35rem, 4.5vw, 3.35rem);
  line-height: 1.06;
  letter-spacing: -0.02em;
  margin: 0 0 0.85rem;
}

h2 {
  font-size: clamp(1.55rem, 2.6vw, 2.05rem);
  line-height: 1.15;
  letter-spacing: -0.015em;
  margin: 0 0 0.75rem;
}

h3 {
  font-size: 1.25rem;
  line-height: 1.25;
  margin: 0 0 0.5rem;
}

p, li {
  text-wrap: pretty;
  max-width: 72ch;
}

p {
  margin: 0 0 0.9rem;
}

p:last-child {
  margin-bottom: 0;
}

a {
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 0.18em;
}

a:hover {
  color: var(--accent);
}

:focus-visible {
  outline: 3px solid var(--text);
  outline-offset: 4px;
}

.skip-link {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.skip-link:focus,
.skip-link:focus-visible {
  position: fixed;
  top: 1rem;
  left: 1rem;
  z-index: 1000;
  width: auto;
  height: auto;
  margin: 0;
  overflow: visible;
  clip: auto;
  white-space: normal;
  padding: 0.75rem 1.25rem;
  background: var(--accent);
  color: #ffffff;
  border-radius: 8px;
  font-weight: 700;
  text-decoration: none;
  box-shadow: 0 6px 20px rgba(26, 37, 96, 0.28);
}

.site-header {
  max-width: 1120px;
  margin: 0 auto;
  padding: 1.15rem clamp(1.25rem, 4vw, 2.5rem);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1.5rem;
  border-bottom: 1px solid var(--border);
}

.site-brand {
  font-family: system-ui, -apple-system, 'DM Sans Variable', sans-serif;
  font-weight: 700;
  font-size: 1.25rem;
  letter-spacing: -0.01em;
  text-decoration: none;
}

.site-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1.25rem;
}

.site-nav a {
  text-decoration: none;
  font-weight: 600;
  padding: 0.35rem 0.2rem;
  border-bottom: 2px solid transparent;
}

.site-nav a:hover,
.site-nav a[aria-current="page"] {
  border-bottom-color: currentColor;
}

main.track-page {
  max-width: 1120px;
  margin: 0 auto;
  padding: clamp(2rem, 5vw, 3.25rem) clamp(1.25rem, 4vw, 2.5rem) 4rem;
  display: grid;
  gap: clamp(1.75rem, 3.5vw, 2.75rem);
}

.page-header {
  display: grid;
  gap: 0.35rem;
}

.hero-lead {
  font-size: 1.15rem;
  line-height: 1.55;
  color: var(--text);
  max-width: 66ch;
  margin: 0;
}

button,
.cta-link {
  font: inherit;
  font-weight: 600;
  border-radius: 8px;
  min-height: 48px;
  padding: 0.65rem 1.35rem;
  cursor: pointer;
  border: 1.5px solid var(--accent);
  background: var(--surface);
  color: var(--text);
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
}

button:hover:not(:disabled),
.cta-link:hover {
  background: var(--secondary);
  color: var(--text);
}

button.primary,
.cta-link {
  background: var(--accent);
  color: #ffffff;
  border-color: var(--accent);
}

button.primary:hover:not(:disabled),
.cta-link:hover {
  background: var(--accent-hover);
  border-color: var(--accent-hover);
  color: #ffffff;
}

button.primary:active:not(:disabled) {
  background: var(--accent-active);
}

button[aria-pressed="true"] {
  background: var(--accent);
  color: #ffffff;
  border-color: var(--accent);
}

button:disabled,
[aria-disabled="true"] {
  background: #dae0f2;
  color: #485574;
  border-color: #bec7e7;
  cursor: not-allowed;
}

.tool-panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: clamp(1.5rem, 3.5vw, 2.25rem);
  box-shadow: var(--shadow);
  display: grid;
  gap: 1.25rem;
}

.tool-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 1rem;
}

.file-picker {
  display: grid;
  gap: 0.45rem;
  font-weight: 600;
  flex: 1 1 260px;
}

.file-picker input[type="file"] {
  width: 100%;
  font: inherit;
  font-size: 0.95rem;
  padding: 0.55rem 0.75rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: #ffffff;
  color: var(--text);
  min-height: 48px;
}

.tool-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
}

.tool-output {
  background: var(--secondary);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 1.25rem;
  display: grid;
  gap: 0.85rem;
}

.tool-output[data-state="error"] {
  background: #FFF1F0;
  border-color: #B42318;
  color: #7A271A;
}

.tool-metrics {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem 1rem;
}

.tool-readout {
  font-family: system-ui, -apple-system, 'DM Sans Variable', sans-serif;
  font-size: clamp(1.5rem, 3vw, 2.1rem);
  font-weight: 700;
  line-height: 1.15;
}

.tool-track-name {
  font-size: 0.95rem;
  color: var(--text-muted);
  font-weight: 600;
}

.tool-passage,
.tool-status-note {
  margin: 0;
  color: var(--text);
}

.tool-playback {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
}

.content-section {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: clamp(1.4rem, 3vw, 2rem);
  box-shadow: 0 4px 16px rgba(26, 37, 96, 0.06);
  display: grid;
  gap: 0.85rem;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1rem;
}

.info-card {
  background: var(--secondary);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 1.15rem;
}

.step-list {
  list-style: decimal;
  padding-left: 1.45rem;
  margin: 0;
  display: grid;
  gap: 0.85rem;
}

.step-list li strong {
  display: block;
  font-family: system-ui, -apple-system, 'DM Sans Variable', sans-serif;
  font-size: 1.08rem;
  margin-bottom: 0.25rem;
}

.table-wrap {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
  background: #ffffff;
  border: 1px solid var(--border);
  border-radius: 8px;
  overflow: hidden;
}

caption {
  text-align: left;
  font-weight: 600;
  margin-bottom: 0.5rem;
}

th, td {
  text-align: left;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--border);
}

thead th {
  background: var(--secondary);
  font-weight: 700;
}

tbody tr:last-child td {
  border-bottom: 0;
}

.faq-section {
  display: grid;
  gap: 0.75rem;
}

details {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 1rem 1.25rem;
}

summary {
  font-family: system-ui, -apple-system, 'DM Sans Variable', sans-serif;
  font-weight: 700;
  font-size: 1.08rem;
  cursor: pointer;
}

details p {
  margin-top: 0.75rem;
  margin-bottom: 0;
}

form[data-shipsite-contact] {
  max-width: 44rem;
  display: grid;
  gap: 1rem;
  padding: clamp(1.25rem, 3vw, 2rem);
  background: var(--surface);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 14px;
  box-shadow: var(--shadow);
}

form[data-shipsite-contact] label {
  display: grid;
  gap: 0.4rem;
  font-weight: 600;
}

form[data-shipsite-contact] :is(input, textarea) {
  width: 100%;
  padding: 0.7rem 0.85rem;
  font: inherit;
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 8px;
  background: #ffffff;
}

form[data-shipsite-contact] button {
  justify-self: start;
}

form[data-shipsite-contact] p:empty {
  margin: 0;
}

.page-cta-row {
  margin: 0;
}

.support-footer {
  max-width: 1120px;
  margin: 0 auto;
  padding: 2rem clamp(1.25rem, 4vw, 2.5rem) 3rem;
  border-top: 1px solid var(--border);
  display: grid;
  gap: 1.5rem;
}

.footer-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 1.5rem 3.5rem;
}

.footer-heading {
  font-family: system-ui, -apple-system, 'DM Sans Variable', sans-serif;
  font-weight: 700;
  font-size: 1rem;
  margin: 0 0 0.5rem;
}

.footer-links {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  gap: 0.35rem;
}

.footer-links a {
  display: inline-block;
  padding: 0.15rem 0;
  text-decoration: underline;
}

.footer-note {
  font-size: 0.92rem;
  color: var(--text-muted);
  margin: 0;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
  }
}`;
