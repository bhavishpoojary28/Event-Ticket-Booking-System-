# Assessment traceability

| Requirement | Evidence | Result |
| --- | --- | --- |
| Fresh repository and genuine Red–Green–Refactor history | Git starts with the fresh setup commit and contains verified Red and Green changes for backend behavior | PASS |
| AI co-author trailers | Commit message audit verifies Codex and exactly two empty lines ahead of each trailer | PASS |
| Persistent MongoDB and JWT auth | Replica-set integration persists account and bookings, checks hashed password, duplicate email, registration role, login, invalid/expired auth | PASS |
| Admin create, update, and delete events | Integration and browser suites exercise these routes and screens | PASS |
| Unique event codes | Create and update conflicts tested | PASS |
| Upcoming discovery and filters | Past exclusion, name/venue/category filters, price range, malformed ranges and browser text filtering | PASS |
| Valid date range boundaries and filter reset | Exact timestamp across both inclusive search bounds and browser filter reset tested | PASS |
| Booking and quantity validation | Invalid quantities, insufficient seats, single/multiple purchases, past event, historical totals, persisted records | PASS |
| No overselling | Two concurrent requests for the last two seats produce one success | PASS |
| Booking transaction rollback after a forced insert failure | Forced MongoDB validation failure leaves both inventory and booking count unchanged | PASS |
| Booking list and cancellation | Ownership, past limit, concurrent duplicate cancellation, exact restoration | PASS |
| Admin seat additions | Positive addition, invalid counts, authorization, total capacity cap, exact restoration after cancellation | PASS |
| Editorial imagery | Seven category photos and one default WebP, broken custom URL fallback, admin image URL create and clear, desktop and mobile image continuity | PASS |
| SPA authentication and authorities | Browser registration, login, reload, sign-out, customer nav, admin access | PASS |
| Responsive UI and admission ticket | Desktop and 390px Chrome run and screenshot review | PASS |
| Keyboard navigation and reduced motion | Chrome keyboard event navigation and reduced-motion browser context; full assistive-technology audit pending | PASS |
| README and actual screenshots | Verified captures taken against the real local API and database | PASS |
| Test report | Executed tests and coverage recorded | PASS |
| Complete original AI conversations | Active Codex thread and ChatGPT planning export/link pending | NOT VERIFIED |
| Candidate AI reflection | Candidate review and personal reflection pending | NOT VERIFIED |
| Hosted CI and deployed application | Local workflow commands passed; hosted runs pending | NOT VERIFIED |
| Submission link or final bundle | Local review bundle verified. Final submission requires histories and candidate reflection | NOT VERIFIED |
