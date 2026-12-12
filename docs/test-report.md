# Executed test report

| Check | Observed result |
| --- | --- |
| Registration validation Red | HTTP 404 where 400 was expected |
| Ticket count Red | Nine cases failed before the validator existed |
| Startup Red | Original code reached the blocked network guard in all three cases |
| Persistent registration Red | HTTP 501 where 201 was expected |
| Login and protected event creation Red | HTTP 404 where the required routes were expected |
| Booking and event administration Red | HTTP 404 before their handlers existed |
| Latest complete backend suite | 6 suites, 18 passed, including the multi-step replica-set scenario |
| Native V8 coverage | 73.66% lines, 73.66% statements, 76.00% branches, 69.86% functions |
| Lint and type checking | Passed locally |
| Frontend production build | Passed locally |
| Chrome desktop and mobile flow | Passed registration, login, filters and reset, sold-out control, booking, cancellation, reload, keyboard navigation, logout, admin provisioning, create/edit/delete and seat addition |
| Production dependency audits | Root and client each reported zero vulnerabilities with dev dependencies omitted |
| Deployment and hosted CI | NOT VERIFIED |

The startup suite runs against a child process with a fixed environment, dummy local address, explicit network guards and a hard timeout. It opens no API listener or database connection. Its initial four-second limit timed out locally. A bounded 20-second rerun established the intended Red and the corrected Green.

MongoDB 8.0.12 ran as a temporary replica set. The driver handshake failed in the Jest VM, so Jest launches the integration scenario through a bounded native Node process. Coverage includes that process. No external database credentials were used.


The rollback scenario forced booking record validation to fail after the seat reservation, then checked that availability and booking count remained unchanged. A boundary test sent the same exact timestamp as both inclusive date filters. The browser run exercised the real admin provisioning command and filter reset.

## Focused quality pass

- **Inventory Red.** After two tickets were booked on a 999,999-seat event, one additional seat was accepted. The next request returned HTTP 200 where HTTP 409 was required.
- **Inventory Green.** The same scenario returned SEAT_LIMIT. Cancellation restored availability to exactly 1,000,000 seats. The test also verified customer denial for event updates and deletion, refusal to edit availability through event details, and rejection of zero, fractional and string seat quantities.
- **Image URL Red and Green.** A valid HTTPS URL initially returned 400. After implementation, the API saved and returned it, rejected an unsafe scheme, and cleared the field on request.
- **Browser.** All five WebP assets loaded on desktop and at 390px. A broken custom image fell back to the category asset, the admin form saved and cleared URLs, and reduced-motion mode disabled the ticket animation. Authentication, search, booking, cancellation and admin flows passed.
- **Visual QA.** The first redesigned mobile run exposed photo overflow. The corrected run passed, and screenshot capture waits for lazy images.
- **Execution.** Six suites passed 18 Jest tests, including the expanded replica-set integration scenario. Lint, both TypeScript checks and both production builds passed.

## Discovery image regression

- **Red.** The browser found Floodlit Derby but timed out waiting for its Sports image. Sports and Workshop had no category match. Unrecognized categories had no default image.
- **Green.** Chrome decoded seven category images and the default, including an unknown category with a broken custom URL. Desktop booked Floodlit Derby after filtering, and mobile booked Sunday Printroom. Both flows verified the images after refresh, after filtering, when returning from booking confirmation and on discovery after cancellation.
- **Local review.** Both original demo cards loaded their new images after a mobile refresh on the existing local review site.
- **Execution.** Lint, type checks, backend and frontend production builds, six suites with 18 Jest tests, and the expanded browser smoke test passed.

## Frontend booking deadline regression

- **Red (fcf7c70).** In a paused Chrome clock, Book was enabled 1 ms before the event and remained enabled at its exact start. The regression failed in the Kolkata browser context.
- **Green (209f198).** The production frontend scheduled a render at the event start. Book was enabled 1 ms before the event, disabled at its exact start, and stayed disabled 1 ms afterward, without a page refresh. The same stored timestamp passed in both Asia/Kolkata and America/Los_Angeles.
- **Regression.** The full Chrome smoke flow passed, including sold-out controls, filtering, booking and cancellation. The backend integration scenario still rejects past-event bookings. Lint, frontend and backend type checks, and both production builds passed.
- **Backend results.** Six suites and 18 tests passed. Coverage was 73.66% lines and 76.00% branches. The Chrome deadline checks run separately from the Jest count.
