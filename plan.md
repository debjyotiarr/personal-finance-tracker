# Plan

What's been built, what's next, and why it's built this way. Keep this file updated as work lands.

## The brief (November 2026 rescope)

- Lives on **iPhone and MacBook**.
- Doesn't need instant sync. Data can live in **iCloud Drive or Google Drive**, with no preference between them.
- **Analyse at month end** (or any time): spending by category, basic charts, and suggestions for where to save.
- **Easy data entry.**
- **Custom categories**, and **multiple currencies** with user-set rates against **USD and INR, set separately**.
- Google Pay / statement import is **not needed now**, but is a possible extension.
- Clean but inviting design: no clutter, easy to use.

### What changed from the original plan

| Original (v1 README) | Now | Why |
|---|---|---|
| Local Node.js server + SQLite on a laptop | Static installable web app (PWA) + IndexedDB on each device | An iPhone can't run a Node server. A PWA runs on both devices from one codebase, works offline, and needs no App Store or developer account. |
| Single local username/password | Optional passcode lock per device | No server means no login to protect. A device lock fits a personal phone better. |
| Mobile app out of scope | iPhone is a primary target | Brief changed. |
| Multi-currency out of scope | Any currency, with separate USD and INR rates | Brief changed. |
| CSV/PDF statement import in V1 | Deferred (see *Next*) | Brief: not needed now. The old parsing code is kept in git history for later. |
| Debit / credit / transfer | Expense / income / transfer | Plainer words. Same meaning; the migration maps them. |
| Sub-categories (one level) | Flat categories for now | Keeps entry to one tap. Sub-categories migrate as "Sub (Parent)". Revisit if wanted (see *Next*). |
| Formatted PDF export | CSV export now; printable report later | Insights covers the analysis; a print view is cheap to add later. |

### Key decisions

1. **PWA over a native app.** One codebase for iPhone and Mac, no Xcode, no $99/year developer account, and updates ship by pushing to GitHub. The trade-offs: iOS PWAs can't write directly to iCloud Drive, and there are no widgets or Siri. If those become important, wrap the same code with Capacitor (see *Later*).
2. **File-based sync through iCloud Drive or Google Drive.** Both appear in the iPhone Files app and in Finder on the Mac, so a single JSON file works with either and nothing has to be chosen up front. There's no OAuth, no API keys and no server, and it works offline. The cost is two taps on iPhone (pick file, save file) instead of automatic sync, which fits "need not sync immediately".
3. **Record-level, last-write-wins merge with tombstones.** It's simple and safe for one person on two devices: idempotent and order-independent, so merging an old file can't do damage. Covered by unit and end-to-end tests.
4. **Rate snapshots on each transaction.** Changing a rate later doesn't rewrite history unless you ask it to.
5. **No framework and no build step.** It's small, fast on a phone, has no dependency churn, and any file can be edited and pushed.
6. **Insights compare like with like.** Category changes are measured against what you'd usually have spent *by the same day of the month*, and projections count regular bills once instead of extrapolating them, so rent on the 2nd isn't reported as a 900% spike.

---

## Done

### v1 (before the rescope)
- [x] Blueprint README: scope, data model, import pipeline, dedupe rules
- [x] Node + SQLite server, local login, starter categories, accounts
- [x] Manual entry and editing, filterable dashboard, near-duplicate flags, CSV export
- [x] CSV import preview/commit, early PDF text parsing (needed a local `pdftotext`)

### v2: PWA rescope (this change)
**Platform**
- [x] Static PWA in `app/`: manifest, icons (SVG + iOS/Android PNGs), service worker with offline cache and update prompt
- [x] IndexedDB storage; asks the browser to persist data; in-memory store for instant screens
- [x] Layout for iPhone (bottom tabs, central add button, safe areas) and Mac (sidebar, keyboard shortcuts)
- [x] Light and dark mode; reduced motion; 16px inputs to stop iOS zoom
- [x] Hint to add the app to the Home Screen on iPhone (avoids Safari storage eviction)

**Entry**
- [x] Add/edit sheet: expense, income or transfer; big amount field with `+ − ×` maths; categories by usage; note autocomplete that remembers category and account; Today/Yesterday/date; account; currency with live conversion
- [x] Near-duplicate warning before saving; flag clearing for migrated flags
- [x] Undo after add and delete; *Copy as new*
- [x] Repeating entries (weekly, monthly, quarterly, yearly) with month-end clamping, pause, end date and edits; back-fills on open; sync-safe ids

**Organise**
- [x] Custom categories: emoji, colour, kind, monthly budget with a suggestion from history, hide, delete
- [x] Accounts: type, last 4, hide, delete-protection when in use
- [x] Currencies: 20 presets or custom; separate USD and INR rates; per-transaction snapshots; optional re-apply to past entries
- [x] Preferences: overall monthly budget, default entry currency, report currency (INR/USD), duplicate tolerance, device name

**Review**
- [x] Home: month total, category ribbon with pace marker, budget left and days to go, budget bars, recent entries, sync reminder
- [x] Activity: grouped by day with daily net, search, month/type/category/account filters, CSV export with INR and USD columns
- [x] Insights, month or year: summary vs last period; suggestions (budget pace with regular bills counted once, category spikes vs the same point last month, frequent small spends, one-off purchases, subscriptions, budget suggestions, savings rate); donut, pace line, 12-month bars, weekday habits; regular charges, biggest expenses, most frequent

**Data**
- [x] Sync & backup screen: merge one or more files, save via the share sheet (iPhone) or download; one-click linked file in Chrome (File System Access API); status and changes since last save
- [x] Optional passcode lock (PBKDF2), re-locks after 5 minutes away, forgot-passcode reset
- [x] Erase data on this device
- [x] `scripts/migrate-legacy-sqlite.mjs` to bring v1 data across

**Quality**
- [x] 15 unit tests: amount maths, conversion, formatting, merge properties, sync file validation, recurrence, totals, breakdowns, subscription detection, insight rules (incl. the rent-early-in-month regression), duplicates
- [x] End-to-end browser test: entry, duplicate warning, repeating rent, delete/undo, two-device sync round trip (edit + delete + new), idempotent re-merge, bad-file rejection, EUR snapshot, passcode
- [x] Offline reload verified; screenshots checked at iPhone and 1440px Mac sizes in light and dark
- [x] GitHub Actions workflow: tests, then deploy `app/` to GitHub Pages

**Phase 0: Pre-launch hardening**
- [x] Deterministic baseline timestamps (`rule.createdAt`) on auto-generated recurring transactions so untouched occurrences on another device never overwrite manual edits or deletions during sync
- [x] Live exchange rates for future recurring entries when currency rates are updated (without forcing retroactive changes)
- [x] Strict cache-first service worker (no mid-version module tearing), `controllerchange`-safe reload, missing maskable icon precached, automated SW asset completeness test, commit-SHA cache stamping on deploy, and Playwright E2E tests in GitHub Actions
- [x] Merge-before-save guardrail on the manual Sync screen (visual step emphasis + confirmation dialog before overwriting a cloud file without merging first)
- [x] Insights fixes: YTD-to-YTD comparison for the current year, and category budget suggestions remain active even when an overall monthly budget is set
- [x] Quick-add deep links (`#/add?amount=250&cat=food&note=Swiggy`) for bookmarks and iOS Shortcuts

---

## Next

In priority order.

### Phase 1. Get it onto your devices & dogfood for 30 days (you)
- [ ] Turn on GitHub Pages: repo **Settings › Pages › Source: GitHub Actions**, then merge to `main`.
- [ ] Install on iPhone (Safari › Share › Add to Home Screen) and Mac (Chrome recommended for one-click linked-file sync, or Safari › File › Add to Dock).
- [ ] Set real exchange rates under Settings › Currencies. The starting INR↔USD rates are placeholders.
- [ ] Create `Finances/finance-sync.json` in iCloud Drive or Google Drive with a first *Save file*.
- [ ] If you have data in the old version: `npm run migrate-legacy -- data/app.db` and merge the output.
- [ ] After 30 days of real use, evaluate: (1) whether manual iPhone sync is low-friction enough, (2) how often split bills/reimbursements distort category totals, and (3) which Insights thresholds to tune.

### Phase 2. High-leverage quality-of-life & trust upgrades
- [ ] **Encrypted sync file**: optional passphrase (AES-GCM via WebCrypto) with backwards-compatible envelope, since the file lives in a cloud drive.
- [ ] **Reimbursements / split-bill offsets**: link or net refunds against an expense category so group splits don't inflate both spending and income.
- [ ] **Essential vs. discretionary categories**: mark categories as fixed/essential or discretionary so Insights can focus savings advice on controllable spend.
- [ ] **Printable monthly report**: `@media print` stylesheet for Insights ("Save as PDF" on Mac and iPhone).
- [ ] **Better iOS note autocomplete**: lightweight inline suggestion strip replacing clunky `<datalist>` behaviour in iOS Safari.

### Phase 3. Organisation & accounting (as validated by use)
- [ ] **Flat categories + optional `#tags`** (e.g. `#goa-trip`) across categories, with a tag filter and insight (preferred over sub-categories to keep 1-tap entry clean).
- [ ] **Account balances (multi-currency safe)**: optional native currency per account + dual-amount cross-currency transfers, then opening and running balances.
- [ ] **Budget rollover & savings goals**: optional per-category rollover and goal progress tracking.
- [ ] **Safe sync-file pruning**: prune tombstones older than a year using a `prunedBefore` watermark so older backups cannot resurrect deleted entries.
- [ ] Reorder categories manually by drag (order currently follows recent usage on the add screen).

### Phase 4. Automation & ingestion (if needed)
- [ ] **Lower-friction sync** if manual iPhone sync bites: evaluate an iOS Shortcut or a tiny encrypted cloud sync relay (e.g. Cloudflare Worker + encrypted blob) before committing to client-side Google Drive OAuth, or wrap `app/` with Capacitor for native iCloud Drive, Face ID, and widgets.
- [ ] **Client-side CSV & text/SMS import**: move v1's CSV parser and normalisers (`server.mjs` at commit `5269630`) into `app/js/import/` with a review/dedupe screen, plus a "Paste SMS / UPI text" quick parser. Keep fragile/heavy PDF parsing as an optional local CLI script (`scripts/import-pdf.mjs`) outputting a mergeable sync file rather than bundling `pdf.js` into the offline PWA.
- [ ] **Exchange-rate helper**: optionally fetch a reference rate to compare with your own (your rates stay the source of truth).

---

## Known limitations

- **iPhone sync is manual** (merge, then save via the share sheet). iOS web apps can't keep a writable link to a file.
- **Safari on Mac downloads** the sync file instead of overwriting it. Move it into the sync folder, or use Chrome's one-click linked file.
- **The passcode is a lock, not encryption.** Anyone with the unlocked device or an unencrypted sync file can read the data (encrypted sync file is first up in Phase 2).
- **Storage is per browser.** Safari and Chrome on the same Mac are separate copies, so pick one.
- **Clearing website data** in iPhone settings erases the app's data. Your sync file is the backup.
