# Assessment traceability

| Requirement | Planned verification | Status |
| --- | --- | --- |
| Registration, JWT login, password hash, customer/admin permissions | Auth API and database integration tests | NOT VERIFIED |
| Upcoming events; search by name, venue, category, date and price | Event API integration and browser checks | NOT VERIFIED |
| Admin create, update, delete and add seats; unique event codes | Event API integration and browser checks | NOT VERIFIED |
| Booking quantities, event time, availability, stored totals | Replica-set API integration tests | NOT VERIFIED |
| Booking ownership, cancellation deadline and exact seat restoration | Replica-set API integration tests | NOT VERIFIED |
| Concurrent booking and cancellation | Parallel HTTP requests with database assertions | NOT VERIFIED |
| Responsive React/Tailwind SPA and accessible ticket reveal | Browser checks | NOT VERIFIED |
| Red–Green–Refactor commits and AI trailers with two empty lines | Git history inspection | NOT VERIFIED |
| README, screenshots, test report, original AI histories and Git bundle | Submission audit | NOT VERIFIED |

## Verified slices

- PASS — Invalid registration email yields HTTP 400 and INVALID_REGISTRATION.
  The red test received HTTP 404, the green test passed, and the test passed after moving the route into an auth router.
- PASS — The initial Red and Green commits are distinct and both include the required AI trailer.

- PASS — Quantity validator rejects non-positive, fractional, unsafe and non-numeric inputs.
  Endpoint integration and seat availability are still NOT VERIFIED.
- PASS — Malformed JSON and unknown paths return a safe structured error. Helmet adds nosniff and Express identification is disabled.
- PASS — Doorline registration UI compiles and builds. Browser behavior and database integration are still NOT VERIFIED.

- PASS — API startup rejects absent or short JWT secrets and malformed client origins before attempting a database connection. Three isolated child-process checks passed.
