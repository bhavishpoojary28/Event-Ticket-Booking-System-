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
| Native V8 coverage | 72.61% lines, 72.61% statements, 74.56% branches, 69.86% functions |
| Lint and type checking | Passed locally |
| Frontend production build | Passed locally |
| Chrome desktop and mobile flow | Passed registration, login, filters and reset, sold-out control, booking, cancellation, reload, keyboard navigation, logout, admin provisioning, create/edit/delete and seat addition |
| Production dependency audits | Root and client each reported zero vulnerabilities with dev dependencies omitted |
| Deployment and hosted CI | NOT VERIFIED |

The startup suite runs against a child process with a fixed environment, dummy local address, explicit network guards and a hard timeout. It opens no API listener or database connection. Its initial four-second limit timed out locally. A bounded 20-second rerun established the intended Red and the corrected Green.

MongoDB 8.0.12 ran as a temporary replica set. The driver handshake failed in the Jest VM, so Jest launches the integration scenario through a bounded native Node process. Coverage includes that process. No external database credentials were used.


The rollback scenario forced booking record validation to fail after the seat reservation, then checked that availability and booking count remained unchanged. A boundary test sent the same exact timestamp as both inclusive date filters. The browser run exercised the real admin provisioning command and filter reset.
