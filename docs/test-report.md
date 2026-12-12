# Test report

| Check | Result |
| --- | --- |
| Invalid registration, initial Red | 1 failure, expected HTTP 400 and received 404 |
| Invalid registration, Green and Refactor | 1 pass in each execution |
| Ticket quantity, Red | 9 failures, validator module absent |
| HTTP errors and headers, Red | 2 failures, expected structured error body absent |
| Database-independent backend suites, latest Green | 3 suites, 12 passed |
| Client TypeScript and Vite production build | Passed after dependency installation |
| MongoDB integration | NOT VERIFIED |
| Browser, screenshots and deployment | NOT VERIFIED |

## Startup verification

The initial child-process timeout was 4 seconds, which was insufficient on this workstation. I reran the baseline with a 20-second child-process limit. All 3 baseline checks failed because startup reached the blocked connection. The corrected code passed all 3 checks and all 17 database-independent tests. The test child receives an explicit environment and blocks both Mongoose connection and Express listener creation.
