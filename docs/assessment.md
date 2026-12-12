# Assessment traceability

The mandatory backend and frontend requirements are complete. The table distinguishes verified results from items that need candidate confirmation.

| Requirement | Evidence | Result |
| --- | --- | --- |
| Fresh repository | The sole root commit `31f2738` has author and committer timestamps of 11 December 2026 at 10:48:47 PM IST, after the reported assessment receipt on 10 December 2026 at 10:20 PM IST | PASS |
| Red–Green–Refactor history | Registration tests in `0909dc5` precede implementation in `3aa5bb2` and refactoring in `f34ffa1` | PASS |
| AI co-author trailers | 51 of 52 commits through `ca9b976` have the required Codex trailer and spacing. Confirm whether the README edit in `4fe9b73` involved AI assistance | PENDING |
| Persistent MongoDB and JWT auth | Replica-set integration persists account and bookings, checks hashed password, duplicate email, registration role, login, invalid/expired auth | PASS |
| Admin create, update, and delete events | Integration and browser suites exercise these routes and screens | PASS |
| Unique event codes | Create and update conflicts tested | PASS |
| Upcoming discovery and filters | Past exclusion, name/venue/category filters, price range, malformed ranges and browser text filtering | PASS |
| Valid date range boundaries and filter reset | Exact timestamp across both inclusive search bounds and browser filter reset tested | PASS |
| Booking and quantity validation | Invalid quantities, insufficient seats, single/multiple purchases, past event, historical totals, persisted records | PASS |
| Event Book button disabled if sold out or started | Browser smoke covers sold-out state. Live deadline Red fcf7c70 and Green 209f198 cover 1 ms before start, the exact start and 1 ms after in Asia/Kolkata and America/Los_Angeles without refresh | PASS |
| No overselling | Two concurrent requests for the last two seats produce one success | PASS |
| Booking transaction rollback after a forced insert failure | Forced MongoDB validation failure leaves both inventory and booking count unchanged | PASS |
| Booking list and cancellation | Ownership, past limit, concurrent duplicate cancellation, exact restoration | PASS |
| Admin seat additions | Positive addition, invalid counts, authorization, total capacity cap, exact restoration after cancellation | PASS |
| Editorial imagery | Seven category photos and one default WebP, broken custom URL fallback, admin image URL create and clear, desktop and mobile image continuity | PASS |
| SPA authentication and authorities | Browser registration, login, reload, sign-out, customer nav, admin access | PASS |
| Responsive UI and admission ticket | Desktop and 390px Chrome run and screenshot review | PASS |
| Keyboard navigation and reduced motion | Chrome keyboard event navigation and reduced-motion browser context; full assistive-technology audit pending | PASS |
| README and screenshots | All eight [README](../README.md) screenshots were visually reviewed. The subsequent booking deadline change preserves the captured layouts | PASS |
| Test report | The [recorded test results](test-report.md) show 18 passing backend tests across six suites, with 73.66% line coverage and 76.00% branch coverage. The browser checks ran separately | PASS |
| My AI Usage | The committed [reflection](../README.md#my-ai-usage) describes ChatGPT, Codex, image generation, human review and verification | PASS |
| Demo data and administrator setup | Production verification confirmed eight upcoming events, administrator login, a one-ticket booking, cancellation, saved history and restored availability. A customer received HTTP 403 on the administrator route. The local repeat-run test preserved existing customers, the incomplete event and inventory | PASS |
| Codex conversation history | Four native JSONL files in `prompts/` cover the three assessment sessions and the continuation through the packaging request. Record order and timestamps were checked against the originals | PASS |
| ChatGPT conversation submission | The 148-page `prompts/chatgpt-assessment.pdf` is readable. Completeness and original export format require candidate confirmation | PENDING |
| Optional deployment | [Doorline](https://client-beige-xi-94.vercel.app) and its API deployed successfully. Production customer registration, login, event listing, search and booking history returned successful responses | PASS |
| Hosted CI | Local checks passed. Hosted workflow results remain unverified | PENDING |
| Git bundle | The submission artifact is `Bhavish Poojary.bundle`. Verify it with `git bundle verify "Bhavish Poojary.bundle"` inside a Git repository | Delivery artifact |
