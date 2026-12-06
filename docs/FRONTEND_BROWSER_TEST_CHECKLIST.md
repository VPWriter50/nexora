# NEXORA Frontend Browser QA Checklist

**Prepared:** 4 December 2026  
**Repository:** `VPWriter50/nexora`  
**Target:** static `index.html` application  
**Status:** manual test plan; execution pending browser access and an approved deployment  
**Scope:** verify the committed frontend without changing production data, permissions, ingestion, or deployment settings.

> This checklist is a test plan, not evidence that any test has passed. Record the tested URL, deployed commit, browser/version, date, tester, result, and evidence for every executed test.

## 0. Test controls and release safety

- [ ] Confirm the tested URL and whether it is preview or production.
- [ ] Confirm the deployed commit SHA matches the intended GitHub commit. Do not assume the current Cloudflare preview has the latest source.
- [ ] Use test accounts and non-sensitive sample content. Do not create, edit, or delete real user research notes or watchlist items during QA.
- [ ] Obtain explicit owner approval before deploying, changing Cloudflare settings, changing Supabase schema/grants/RLS, running ingestion, or enabling paid services.
- [ ] Keep provider-restricted datasets withheld. Do not use browser inspection as a reason to re-enable an unlicensed feed.
- [ ] Capture console errors, failed network requests, screenshots, and exact reproduction steps. Redact access tokens, OTPs, cookies, authorization headers, and personal data.

## 1. Navigation and page structure

- [ ] Load the application from a clean browser session; confirm no blank screen or uncaught startup exception.
- [ ] Visit every primary navigation destination and verify the correct section becomes active.
- [ ] Verify active navigation state, page title, breadcrumbs (if present), and browser back/forward behaviour.
- [ ] Verify internal links remain within the application and external links open the intended destination.
- [ ] Verify empty, loading, error, and populated states do not overlap or leave stale content visible.
- [ ] Refresh while on a deep-linked or selected section; confirm the application recovers gracefully.
- [ ] Verify there are no dead buttons, inert controls presented as actions, or duplicate event responses.

## 2. Responsive layout

Test at minimum: desktop wide (1440 px), laptop (1280 px), tablet portrait (768 px), and mobile (390 px and 360 px).

- [ ] No horizontal page overflow at any viewport.
- [ ] Navigation remains usable; mobile menu opens, closes, and exposes all destinations.
- [ ] Cards, tables, charts, dialogs, and filters reflow without clipped content.
- [ ] Long project names, token symbols, addresses, URLs, and source titles wrap or truncate safely.
- [ ] Sticky headers/footers do not cover content or keyboard focus.
- [ ] Touch targets are comfortably usable on mobile.
- [ ] Orientation changes do not strand the user in a broken layout.

## 3. Public registry data

### Ecosystems

- [ ] Ecosystem registry loads when the public Supabase request succeeds.
- [ ] Search, filters, sorting, and pagination (if present) return consistent results.
- [ ] Empty search results show a clear empty state.
- [ ] Ecosystem empty/error table rows span exactly the five rendered columns; token empty/error rows span exactly the eight rendered columns.
- [ ] Failed, delayed, malformed, or empty responses show a recoverable state rather than fabricated values.
- [ ] Ecosystem TVL values and summary totals remain clearly marked **Withheld** pending provider permission.
- [ ] No historical ecosystem TVL snapshot is requested by the public browser client.

### Tokens

- [ ] Token metadata loads independently of market data.
- [ ] Search, filters, sorting, and pagination (if present) work on registry metadata.
- [ ] Market price, market cap, volume, percentage change, and related market totals remain **Withheld**.
- [ ] Inject or retain a stale token-market snapshot in a safe test fixture; confirm the token renderer still shows **Withheld** for price, market cap, volume, and percentage change rather than rendering snapshot values.
- [ ] No public browser request is made to `token_market_snapshots`.
- [ ] No CoinGecko Demo provider identifier, key, or direct market-data request appears in browser source/network traffic.
- [ ] Token metadata remains usable when market data is unavailable.

## 4. Markets & DeFi provider-rights safeguards

- [ ] No browser request is made to DefiLlama API hosts for protocol metrics, chain TVL, stablecoin supply, or DEX volume.
- [ ] Protocol and chain tables explain that DefiLlama-backed data is withheld pending permission.
- [ ] Protocol count, chain TVL, stablecoin supply, and DEX volume cards do not show cached, stale, or hard-coded values as live data.
- [ ] Ecosystem TVL summaries and rows remain withheld.
- [ ] Fear & Greed value, if successfully loaded, has a visible Alternative.me attribution immediately adjacent to the value.
- [ ] USD/INR reference rate, if successfully loaded, has a visible Frankfurter/source licence reference immediately adjacent to the value.
- [ ] Attribution links point to the correct provider information and are keyboard accessible.
- [ ] If either approved reference feed fails, times out, or returns malformed data, the UI reports unavailable/refresh failure without inventing a replacement value.
- [ ] No restricted/internal-only source is exposed through a public browser request.

## 5. External request resilience

- [ ] Supabase public requests terminate within the configured timeout when the endpoint is deliberately made unreachable in a safe test environment.
- [ ] External reference-feed requests terminate within their configured timeout.
- [ ] Failed requests do not block unrelated sections from rendering.
- [ ] Non-2xx responses, invalid JSON, and non-array Supabase responses are handled safely.
- [ ] Refresh/retry controls do not create duplicate concurrent requests or duplicate UI rows.
- [ ] The browser does not persist sensitive response data in an unintended cache.
- [ ] Network errors do not expose secrets, raw authorization headers, stack traces, or excessive provider response bodies.

## 6. Authentication and session lifecycle

Use only designated test accounts. Do not change production authentication settings as part of this checklist.

- [ ] Signed-out visitor can use public registry sections without being prompted to sign in unnecessarily.
- [ ] Email OTP/magic-link request displays clear success and failure messages.
- [ ] Test message delivery and redirect using an approved preview/production redirect URL.
- [ ] Expired, invalid, reused, and delayed links fail safely and explain the next step.
- [ ] Session persists after a normal reload where expected.
- [ ] Sign-out clears authenticated UI and returns to the signed-out state.
- [ ] Expired/revoked sessions do not leave private data visible.
- [ ] Authentication errors do not reveal whether an unrelated person's account exists.
- [ ] Confirm leaked-password protection is enabled before public account onboarding; this is a release gate to verify in Supabase Auth settings, not a browser-only test.

## 7. Research catalogue and dossier

- [ ] Authenticated catalogue loads only from the five curated research views.
- [ ] Project cards show correct project identity and available fields.
- [ ] Project search/filter behaviour is consistent with the displayed dataset.
- [ ] Opening a project dossier shows linked evidence, founder, funding, and metric sections where available.
- [ ] Missing founder/funding/metric data is shown as unavailable/empty, not inferred or fabricated.
- [ ] Each evidence claim preserves source provenance and verification status.
- [ ] Unverified evidence is not visually presented as verified.
- [ ] Source links resolve to the cited source and use safe external-link behaviour.
- [ ] Empty reports/campaigns/news sections remain honest empty or planned states; no internal feed items appear as public editorial content.
- [ ] Authenticated research catalogue does not request `v_research_project_metrics` or display provider-dependent TVL/on-chain metric values; the UI shows the withheld-permission notice.

## 8. Private workspace and account isolation

- [ ] Start a notes/catalogue/watchlist request for Account A, then sign out or switch to Account B before the response completes; verify the late Account A response cannot render or replace Account B's state.
- [ ] Repeat with delayed and failed responses; verify stale errors do not overwrite the new account's status and an older notes request cannot clear a newer request's loading state.
- [ ] Confirm cached catalogue data is cleared on account change and reloaded under the newly authenticated account.

Perform with two separately controlled test accounts, A and B.

- [ ] Account A can create and view its own test watchlist item.
- [ ] Account B cannot read, update, or delete Account A's watchlist item.
- [ ] Account A can create and view its own test research note.
- [ ] Account B cannot read, update, or delete Account A's research note.
- [ ] Profile data is scoped to the authenticated account.
- [ ] Signing out removes private workspace content from the visible UI.
- [ ] Signing in as B does not reveal A's cached/private content.
- [ ] Anonymous/local watchlist state is not silently merged into an authenticated account.
- [ ] Cleanup of test records is performed only for records created during this test and only after confirming account ownership.

## 9. Accessibility and interaction quality

- [ ] All interactive controls are reachable and operable by keyboard.
- [ ] Focus order follows the visual and reading order.
- [ ] Focus indicator is clearly visible and not obscured.
- [ ] Inputs have persistent accessible labels; placeholders are not the only labels.
- [ ] Buttons and links have descriptive names and distinct semantics.
- [ ] Dialogs announce their purpose, manage focus, and return focus to the invoking control.
- [ ] Text and controls meet reasonable contrast expectations in dark and light browser settings.
- [ ] Status/error messages are perceivable without relying on colour alone.
- [ ] Reduced-motion preferences are respected where animation is present.

- [ ] Create local drafts containing apostrophes, quotation marks, ampersands, angle brackets, emoji and long Unicode text; confirm they display as text and never create markup or executable attributes.
- [ ] Open draft dossiers and toggle watchlist controls for names containing quotes and punctuation; confirm each control acts only on its intended project.
- [ ] Reload after saving a local draft; confirm normalized draft fields render safely and malformed stored entries are ignored without a startup failure.
- [ ] Simulate local-storage write failure where practical; confirm the UI reports failure rather than claiming the draft was saved.
- [ ] Browser zoom to 200% does not make core actions inaccessible.

## 10. Browser console, network, and security review

- [ ] No uncaught JavaScript exceptions on initial load or while navigating.
- [ ] No repeated 401/403/404/5xx requests caused by incorrect frontend integration.
- [ ] No unexpected direct reads from operational, ingestion, private, or internal-review tables.
- [ ] No Supabase service-role key, provider secret, private token, or privileged credential is present in downloaded frontend assets.
- [ ] Public client requests use only the intended publishable/anon credential and permitted endpoints.
- [ ] External links use safe target/rel handling where opened in a new tab.
- [ ] No mixed-content warnings, certificate errors, or unexpected redirects.
- [ ] No personal or authentication data is written to console logs or URL query strings.
- [ ] Confirm deployed response headers and redirect behaviour separately during the approved deployment review.

## 11. Release decision record

Complete this section only after actual testing.

| Field | Record |
|---|---|
| Tested URL | Pending |
| Preview or production | Pending |
| Deployed commit SHA | Pending |
| Browser and version | Pending |
| Test date / timezone | Pending |
| Tester | Pending |
| Passed / failed / blocked counts | Pending |
| Critical defects | Pending |
| Evidence location | Pending |
| Release decision | Not assessed |

### Severity guidance

- **Blocker:** private data exposure, restricted provider data displayed publicly, secret/privileged credential exposed, or application unusable.
- **High:** core authentication, account isolation, research catalogue, or primary navigation fails.
- **Medium:** important responsive, data-state, attribution, or interaction defect with a viable workaround.
- **Low:** cosmetic or minor usability issue without data/security impact.

### Release gates

Do not describe NEXORA as publicly launched until all of the following are satisfied:

1. No provider-restricted data is displayed or redistributed without written permission for the intended use.
2. Authenticated data access and two-account isolation have been verified.
3. Leaked-password protection and required Auth redirect settings have been checked.
4. Privacy, Terms, risk/non-advice disclosures, source credits, and contact route have been reviewed.
5. The final Figma design is signed off and the implemented screens are checked against it.
6. The owner approves deployment; the actual deployed commit and Cloudflare configuration are verified.
7. Critical and high-severity defects are resolved or explicitly accepted by the owner.

## 12. Explicit exclusions

This checklist does not authorize or perform:
- Supabase schema, row, grant, RLS, Auth-setting, or policy changes.
- Ingestion, cron, scheduled jobs, or provider reactivation.
- Cloudflare Pages deployment, DNS, headers, or production configuration changes.
- Paid services, subscriptions, API plans, or commercial provider commitments.
- Public release of internal-review feeds, governance data, or provider-restricted metrics.
- Legal conclusions about provider terms or NEXORA's compliance.

- [ ] Begin a profile-name load for Account A, then switch accounts before it completes; confirm the late response cannot populate Account B's profile form.
- [ ] Begin a profile save or research-note create/update/delete for Account A, then sign out or switch to Account B before completion; confirm stale completion cannot clear B's form, show a success message in B's session, or trigger a B-scoped refresh.
- [ ] Confirm research-note update and delete operations are constrained to the active account's user ID in the request, in addition to the database's row-level security policies.
- [ ] Switch from signed-out to Account A on initial session restoration; confirm stale note drafts/catalogue state is invalidated and only A's private data is loaded.
- [ ] Start two overlapping cloud-watchlist syncs for the same account with deliberately different response delays; confirm an older response cannot overwrite the newest completed state.
- [ ] Start two overlapping cloud-watchlist syncs in the same signed-in session; make the earlier request finish last and confirm only the latest request can update the visible watchlist or report an error.
- [ ] Start a cloud-watchlist save/removal, then sign out or switch accounts before it completes; confirm the old operation cannot display a stale success/error message in the new session.
- [ ] Repeat watchlist sync and mutation tests across sign-out/sign-in to the same account; confirm prior-session responses are discarded, not merely responses from a different user ID.


## 13. Modal keyboard and assistive-technology checks

- [ ] Open each modal (project detail, add candidate, account/sign-in, and research profile); confirm it exposes dialog semantics, `aria-modal="true"`, and an accessible name from its heading.
- [ ] Confirm focus moves into the modal when it opens and remains inside when cycling forward and backward with Tab / Shift+Tab.
- [ ] Press Escape in each modal; confirm it closes and focus returns to the control that opened it.
- [ ] Close each modal using its visible close/cancel control and backdrop; confirm focus returns to the opener.
- [ ] Confirm keyboard focus remains visible and the first field/button is usable without a pointer.
- [ ] Verify these behaviours with a screen reader and on a narrow viewport; this source-level change is not a substitute for runtime accessibility testing.


## 14. Authentication lifecycle and async modal regression checks

- [ ] Start a magic-link request, close the sign-in modal, open another modal, then let the request complete; confirm the new modal is not modified by the old request.
- [ ] Start a profile save, close the account modal before the response returns, and open another modal; confirm the late response does not close or update the new modal.
- [ ] Confirm the profile modal announces loading/success/failure status through its polite live region and remains usable if profile retrieval fails.
- [ ] Start sign-out and verify the control disables while pending; if the session changes during the request, confirm stale completion does not affect the next account's UI.
- [ ] Switch accounts while private reads are pending; confirm old account data and errors never appear in the new account's workspace.
- [ ] Repeat the above with slow network throttling and browser console monitoring. These checks remain pending until performed in a browser.

## 15. Research-note mutation lifecycle regression checks

- [ ] Submit a new note and an edited note on a throttled connection; confirm the submit control disables with an accurate pending label and is restored after success or failure.
- [ ] Confirm save success and failure are announced in the note form's polite live region, not only through a transient toast.
- [ ] Start a note save, then sign out or switch accounts before it completes; confirm the old response cannot clear, overwrite, or report status in the next account's form.
- [ ] Start a note save, remove or replace the form before completion where practical; confirm the detached form is not updated and no unrelated modal is affected.
- [ ] Trigger a note delete; confirm only that row's delete control enters the pending state, and a failed delete restores the control.
- [ ] Start a note delete, then switch accounts before it completes; confirm no stale success/error message is shown in the new session.
- [ ] Confirm note-list updates are announced to assistive technology and note titles/content remain rendered as text, including hostile markup-like input.
- [ ] Confirm create/update/delete requests include the active account's user ID filter or payload and remain subject to database row-level security.

## 16. Public registry failure-state and navigation regression checks

- [ ] Load the ecosystem registry successfully; verify the table, category filter, navigation count, and dashboard summaries reflect the returned registry data.
- [ ] Make the ecosystem request fail while the token request succeeds; verify the ecosystem table and ecosystem-only counts say **Unavailable**, while token metadata still renders.
- [ ] Make the token request fail while the ecosystem request succeeds; verify the token table and token count say **Unavailable**, while the ecosystem registry still renders.
- [ ] Fail both public registry requests; verify neither registry displays a misleading zero count or an ordinary empty-search message.
- [ ] Return a valid empty array for a successful registry request; verify it is distinguished from a failed request and presents an honest empty state.
- [ ] Return a non-array response, non-2xx response, and delayed response; verify the loader reports a recoverable failure and does not expose raw response bodies in the page.
- [ ] Start two database refreshes with different response delays; verify an older refresh completing last cannot overwrite the newest result.
- [ ] Confirm a refresh failure does not reveal restricted market snapshots or ecosystem TVL values; those values remain withheld.
- [ ] Navigate through every sidebar destination and every in-page navigation control using mouse and keyboard; verify exactly one page is visible and the corresponding navigation item is active.
- [ ] Verify the active navigation item exposes `aria-current="page"`, including the initial Overview state.
- [ ] Trigger an unknown or invalid page destination in a safe test environment; verify the current page remains visible and no blank workspace is produced.
- [ ] Confirm mobile horizontal navigation remains scrollable and every destination remains reachable after the navigation-state changes.
- [ ] Repeat with browser console monitoring; no uncaught navigation or registry-rendering exception should occur.

These are source-level safeguards and browser test instructions; they do not constitute evidence that runtime tests have passed.

## 17. Approved live reference-data refresh regression checks

- [ ] Refresh approved reference data successfully; verify Fear & Greed and USD/INR render only after their respective payloads pass validation.
- [ ] Return a Fear & Greed value below 0, above 100, missing classification, missing record, or malformed JSON; verify the sentiment metric says **Unavailable** and the overall health status reports a partial refresh.
- [ ] Return a valid Fear & Greed value with an optional valid timestamp; verify the displayed value and classification are correct and the observation date is shown only when the timestamp is valid.
- [ ] Return an FX rate that is zero, negative, non-numeric, missing, or paired with an invalid date; verify the FX metric says **Unavailable** and the overall health status reports a partial refresh.
- [ ] Return a valid positive USD/INR rate with a valid ISO calendar date; verify the rate is formatted to two decimals and the source date is visible.
- [ ] Fail either approved source independently; verify the other source can still display its valid result and the health indicator reports the correct number of available datasets.
- [ ] Fail both approved sources or return malformed payloads; verify neither metric silently retains an old value as if it were current.
- [ ] Start overlapping refreshes with different response delays; verify the older response cannot overwrite the newer result or alter its health status.
- [ ] While refresh is pending, verify the refresh button is disabled and exposes `aria-busy="true"`; verify it is restored after the current request completes or fails.
- [ ] Verify refresh errors shown to users do not expose raw provider response bodies, URLs, or internal exception details.
- [ ] Confirm no DefiLlama endpoint is requested and all protocol, TVL, stablecoin-supply and DEX-volume fields remain **Withheld** after success, partial failure and total failure.
- [ ] Confirm Alternative.me attribution remains adjacent to Fear & Greed and Frankfurter attribution remains adjacent to USD/INR.
- [ ] Repeat with network offline, slow network, malformed JSON, HTTP errors and browser console monitoring.

These are test instructions only. Runtime verification remains pending browser access.

## 18. Authenticated research catalogue refresh and account-isolation regression checks

- [ ] Sign in as account A, load the authenticated catalogue, and record the visible project, evidence, verification, funding and freshness summaries.
- [ ] Switch from account A to account B while a catalogue request is pending; verify the earlier response cannot render, update status text, or restore private summary values in account B's session.
- [ ] Sign out while a catalogue request is pending; verify the catalogue grid and every private catalogue summary are cleared and the refresh button is enabled with no stale `aria-busy` state.
- [ ] Start two forced catalogue refreshes with different response delays; verify only the newest request can update catalogue data, filters, status text or summary metrics.
- [ ] Trigger a refresh while a previously loaded catalogue is visible; verify the last successful results remain visible while refreshing.
- [ ] Fail a refresh after a successful catalogue load; verify the last successful catalogue remains visible and the status clearly says the refresh failed rather than implying the stale data is newly current.
- [ ] Fail the initial catalogue load; verify the page shows a recoverable unavailable state and summary metrics do not misleadingly display zero.
- [ ] Return an error or a non-array/null data payload from any one of the four catalogue views; verify the complete refresh is rejected rather than silently treating missing data as an empty catalogue.
- [ ] Retry after a failed initial load or refresh; verify the refresh control is re-enabled and a subsequent successful response restores the catalogue and summaries.
- [ ] While a refresh is pending, verify the refresh button is disabled and exposes `aria-busy="true"`; after the current request finishes, verify it is enabled and the busy attribute is removed.
- [ ] Switch accounts while a refresh is pending; verify the old request cannot re-enable or otherwise mutate controls belonging to a newer session.
- [ ] Confirm user-facing refresh failures do not expose raw database error messages, response details or internal exception text; inspect the browser console separately for developer diagnostics.
- [ ] Confirm account A's project/evidence/funding/founder records and derived quality metrics are never visible after switching to account B or signing out.
- [ ] Repeat with offline mode, delayed responses, HTTP/database errors, malformed result shapes, rapid refresh clicks and browser console monitoring.

These are regression test instructions and source-level safeguards only. Browser runtime verification, live multi-account isolation and deployed-preview parity remain pending.

## 19. Public dashboard and registry refresh lifecycle regression checks

- [ ] Open Ecosystem intelligence and refresh successfully; verify the refresh control is disabled with aria-busy="true" while requests are pending and restored after the current request completes.
- [ ] Complete a successful refresh; verify the status announces the registry update time rather than remaining stuck on a loading message.
- [ ] Start two refreshes with different response delays in a controlled test; verify only the newest request updates registry rows, dashboard counters, status text and refresh-control state.
- [ ] Fail the ecosystem endpoint while the token endpoint succeeds; verify ecosystem rows and ecosystem-derived counters show **Unavailable** while token registry metadata remains available.
- [ ] Fail the token endpoint while the ecosystem endpoint succeeds; verify token rows and token counts show **Unavailable** while ecosystem metadata remains available.
- [ ] Fail both endpoints; verify no failed endpoint is represented as a valid zero-result registry.
- [ ] Return malformed JSON, a non-array payload, HTTP errors, timeout and offline responses; verify the loader reports a recoverable failure without exposing raw response details in the page.
- [ ] Start a delayed refresh and then a newer refresh; verify the stale request cannot restore or remove the current request's disabled/aria-busy state.
- [ ] Confirm a failed refresh does not expose provider-restricted token market snapshots or ecosystem TVL metrics; those values remain withheld.
- [ ] Confirm public registry metadata remains independent of sign-in/sign-out and no account-specific records are introduced into the public dashboard loader.
- [ ] Repeat with browser console and network monitoring; confirm expected endpoint failures are diagnosable in developer tools without leaking raw errors into user-facing status text.

These are test instructions and source-level safeguards only. Browser runtime testing and deployed-preview parity remain pending.

## 20. Watchlist account handoff and mutation-order regression checks

- [ ] Sign in as account A and populate a watchlist; switch directly to account B while profile initialization is delayed; verify account A's items disappear immediately and account B's local cache is shown while cloud sync is pending.
- [ ] Sign out from account A; verify only the anonymous watchlist cache is displayed and account A's cloud/local account-scoped items do not remain visible.
- [ ] Sign in as account B after signing out of A; verify the in-memory watchlist is replaced before any asynchronous profile or watchlist request completes.
- [ ] Fail account B's cloud watchlist sync; verify only B's account-scoped local cache remains visible and the UI reports that cloud sync is unavailable.
- [ ] Start a cloud watchlist sync, change the local watchlist before the response completes, then release the response; verify the older cloud snapshot cannot overwrite the user's newer in-session change.
- [ ] Rapidly add then remove the same project; verify the cloud mutations are serialized for that project and the final database state matches the last user action.
- [ ] Rapidly remove then add the same project; verify the final database state again matches the last user action.
- [ ] Perform rapid mutations for two different projects; verify they can proceed independently without cross-item queue interference.
- [ ] Begin a mutation as account A, switch to account B, and mutate the same project name; verify A's pending request cannot update B's UI and B's mutation queue is independent of A's.
- [ ] Switch accounts while a queued mutation is waiting; verify queued work from the old session is discarded before issuing another database request.
- [ ] Fail one cloud mutation followed by a second queued mutation; verify the failed first operation does not permanently block later operations.
- [ ] Confirm local-storage write failure still produces an honest session-only message and does not falsely claim durable local persistence.
- [ ] Repeat with browser storage disabled, delayed network responses, database errors and console monitoring.

These are regression instructions only. Browser runtime tests, actual multi-account isolation and deployed-preview parity remain pending.

## 21. Private workspace profile, notes and watchlist lifecycle regression checks

- [ ] Open the account modal on a slow connection; verify the display-name field and save button remain disabled until the profile read completes, then both become usable after either success or failure.
- [ ] Fail the profile read; verify the user can still enter and save a display name, and no raw database error is shown in the modal.
- [ ] Start a profile read for account A, switch accounts or sign out before it completes; verify the old response cannot populate or unlock controls in a different account's modal.
- [ ] Fail a profile save; verify the modal remains open, the save control is restored, and the user receives a safe retry message.
- [ ] Fail the private research-notes read; verify the page shows a recoverable generic error, the note count is not represented as zero, and raw database details are not displayed.
- [ ] Fail a private note create or update; verify the form retains the user's entered content, the save button is restored, and a safe inline retry message appears.
- [ ] Start a note read, switch accounts or sign out, then complete the old request; verify neither its data nor its error appears in the next session.
- [ ] Verify note create, update and delete operations remain scoped to the requesting user ID and all existing row-level security controls remain unchanged.
- [ ] Fail a watchlist cloud add and remove; verify the local in-session change is preserved, the interface does not claim cloud persistence, and raw database errors are not shown to the user.
- [ ] Switch between two accounts with different saved watchlists; verify each account's local cache and cloud result remain isolated and no prior account's items flash into the next session.
- [ ] Confirm profile, note and watchlist errors remain available in developer diagnostics without exposing raw response messages in the rendered interface.
- [ ] Repeat with browser storage disabled, offline mode, throttled requests, delayed account switches and browser console/network monitoring.

These checks are test instructions only. Browser runtime verification, multi-account isolation and deployed-preview parity remain pending.

## 22. Frontend security, privacy and public/private boundary regression checks

- [ ] Inspect every public REST request in the browser network panel; verify only intended public registry fields are selected and no private workspace table is queried before authentication.
- [ ] Confirm the browser contains only the Supabase publishable key and never a service-role or other privileged secret.
- [ ] Trigger non-2xx public REST responses; verify diagnostics contain the fixed endpoint name and HTTP status, not arbitrary response-body content.
- [ ] Trigger malformed JSON, timeouts and offline failures; verify the UI presents safe recovery states and does not render raw backend response bodies.
- [ ] Inspect all links opening a new tab; verify each has both `noopener` and `noreferrer`.
- [ ] Supply evidence and project URLs with non-web schemes (for example `javascript:`, `data:` and `file:`); verify they are rejected and never rendered as clickable links.
- [ ] Verify dynamic catalogue text, evidence claims, founder details, project names and external URLs remain escaped when rendered, including quotes, angle brackets, ampersands and Unicode.
- [ ] Confirm the authenticated research catalogue, private notes and watchlist are not rendered from a previous account after sign-out or account switching.
- [ ] Confirm provider-restricted token market and TVL snapshots remain absent from public browser requests and the UI continues to show withheld states.
- [ ] Review browser storage for private note content, authentication tokens, service credentials or other unintended sensitive data; verify only the documented local watchlist and draft preferences are persisted.
- [ ] Repeat checks with two test accounts, throttled network, failed requests, browser storage disabled and console/network monitoring.

These are regression instructions only. A static source audit does not establish runtime security, RLS correctness, or deployed-preview parity. Perform browser and database permission testing before any public production launch.

## 23. Supabase Data API grant alignment regression checks

- [ ] Confirm anonymous REST SELECT against `ecosystems` and `tokens` only after the intended public-read grants are explicitly approved; retain their existing anon SELECT RLS policies.
- [ ] Confirm authenticated reads from all four `v_research_project_*` views after the exact underlying base-table SELECT grants are explicitly approved.
- [ ] Verify the ten catalogue base tables retain RLS and their existing authenticated SELECT policies; do not add broad policies or switch views to privileged owner execution as a workaround.
- [ ] Confirm private `research_notes`, `user_watchlist_items` and `user_profiles` operations still work only for the owning authenticated user.
- [ ] Run the same requests with two distinct authenticated users and verify there is no cross-user access.
- [ ] Confirm the 42 RLS-enabled tables without policies remain inaccessible to anon and authenticated roles unless an individually reviewed access requirement is approved.
- [ ] Re-run the privilege inventory after any approved grant change and verify each query through real Data API sessions, not only SQL catalog checks.

**Audit and remediation status (2026-12-05):** the exact anon registry SELECT grants and authenticated catalogue base-table SELECT grants were approved and applied. Post-change privilege checks passed for 2 anon registry tables, 10 authenticated catalogue base tables, and 4 authenticated views; RLS remained enabled on all 11 targeted base tables. Separate SQL `SET LOCAL ROLE` visibility checks returned expected public registry and catalogue rows, while private tables returned zero rows without a JWT. These SQL role checks are not actual REST requests and do not establish two-account isolation. See `docs/DATA_API_ACCESS_AUDIT_2026-12-05.md` and `docs/PROPOSED_DATA_API_GRANTS_2026-12-05.sql`.


## 24. Read-only live Data API browser check

- [ ] Open the NEXORA preview and wait for the app to initialize.
- [ ] Open browser developer tools and select the Console.
- [ ] While signed out, paste and run the complete contents of `docs/DATA_API_READ_ONLY_BROWSER_CHECK.js`. Confirm both public registry count checks pass; authenticated checks should be marked skipped.
- [ ] Sign in with an existing test account and rerun the same script. Confirm all four catalogue view checks pass and each private ownership check reports zero foreign-owner rows.
- [ ] Repeat the signed-in run with a second existing test account. Confirm each session sees only rows whose owner identifier matches that session's user ID.
- [ ] Record only the pass/fail statuses and counts needed for QA. Do not copy session tokens, note contents, email addresses or other personal data into issue reports.
- [ ] If any check fails, preserve the check name and safe error code/status, then stop; do not change grants, policies or data as part of this test.

The script performs SELECT requests only and does not mutate database records, Auth state or browser storage. It does not prove account-switch race safety within one page, and its private-row check is bounded to at most 1,000 visible rows per table. Actual browser execution remains pending until a user runs it in the preview.


## 17. Project Intelligence dossier — confidence, provenance and sparse-data checks

Run these checks against a non-production test fixture or approved preview account. Do not modify production research records to manufacture test cases.

- [ ] Open a project with evidence containing confidence values on both observed scales (for example `0.85` and `97`); neither value is rendered as a percentage or multiplied by 100.
- [ ] Confirm non-null confidence values are labelled **Scale not normalized** or omitted until a documented normalized unit is available.
- [ ] Confirm null, missing, non-numeric, `NaN`, and infinite confidence values display as **Not assessed** or are omitted; they never become zero or a fabricated score.
- [ ] Confirm verification status is rendered independently of confidence, reliability, source presence, and evidence type.
- [ ] Confirm unverified, pending, unknown, and null verification states never inherit verified styling.
- [ ] Confirm source name, publisher, retrieval timestamp, evidence type, reliability and verification status remain distinct labelled facts.
- [ ] Confirm valid absolute HTTP(S) source URLs open the intended source safely; new tabs include `rel="noopener noreferrer"`.
- [ ] Confirm `javascript:`, `data:`, `file:`, protocol-relative, malformed, and credential-bearing URLs are not made clickable.
- [ ] Confirm an evidence record with a missing or invalid URL remains visible as a source record without an active link.
- [ ] Open a project with no funding rows; confirm the UI says **No funding rounds recorded**, not that the project has no funding.
- [ ] Open a project with no founder rows; confirm the UI says **No founder records linked**, not that the project has no founders.
- [ ] Open a project with no evidence; confirm the empty state describes the records available in NEXORA and does not claim no evidence exists externally.
- [ ] Confirm funding/founder counts and evidence counts are scoped to the rows actually loaded for the selected project; do not label them global totals.
- [ ] Confirm a failed dossier request is distinct from a successful empty result and does not replace previously loaded valid data with fabricated empty content.
- [ ] At 390 px and 360 px, confirm claims, source names, publisher names and long URLs wrap without horizontal page overflow.
- [ ] Confirm dossier tabs, source links and close/back controls are keyboard reachable with visible focus; modal focus enters, stays within, and returns to the invoking control.
- [ ] Change or expire the signed-in account while a dossier request is pending; confirm the late response cannot populate the next account's UI.
- [ ] Capture screenshots, browser/version, viewport, fixture description, result and tested commit SHA for every executed case. Mark unexecuted cases **Pending**, not Passed.

These cases supplement the dedicated [Project Intelligence dossier QA plan](PROJECT_INTELLIGENCE_DOSSIER_QA_PLAN_2026-12-05.md). A checklist entry is not a test result; only record a pass after observing the behaviour in a browser.

## 25. Deployed preview smoke test — 2026-12-06

**Target:** Cloudflare Pages preview for commit `99e388f87cd3fecb26068fd88f9a11c780a66d41`  
**Preview:** https://319d7247.nexora-60v.pages.dev/  
**Execution context:** isolated browser session, signed out, no user credentials, no data mutations.

| Check | Observed result |
|---|---|
| Preview responds and renders NEXORA | Pass |
| App title and shell render | Pass |
| Main workspace navigation renders | Pass |
| Overview content renders | Pass |
| Intelligence navigation opens Project Intelligence | Pass |
| Authenticated catalogue remains gated while signed out | Pass |
| Catalogue displays sign-in requirement rather than fabricated empty results | Pass |
| Authenticated project list and dossier interactions | Pending — requires approved test account |
| Dossier data rendering against real authenticated records | Pending — requires approved test account |
| Mobile public-shell layout at 390 × 844, bottom navigation and More drawer open/close | Pass — no horizontal overflow or clipped controls observed in the isolated preview session |
| Browser console/runtime error inspection | Pending — not independently captured in this smoke run |

**Interpretation:** This is a signed-out preview smoke test, not full browser QA. The mobile result covers the public shell and More drawer only, not the authenticated dossier's responsive layout. It confirms the deployed shell and intended authentication boundary. It does not establish that the new dossier works with authenticated Supabase data, that all responsive breakpoints pass, or that account isolation is correct. Do not mark the remaining dossier cases in section 17 as passed until executed with an approved non-production test account.

