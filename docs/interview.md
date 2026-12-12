# Interview notes

Use integer paise to keep ticket totals exact. Read the price from the same event record used to reserve seats, then keep a copy in the booking. Later price changes cannot alter the receipt.

Use a MongoDB replica-set transaction to commit the seat change and booking together. A conditional seat update checks remaining seats and the event deadline at the database. Cancellation needs its own conditional status transition in the same transaction as seat restoration.

Use an archive timestamp for deletion and retain event records for booking history. Reject archiving an upcoming event with active bookings so the admin cannot strand customers.

## Registration validation

Express parses JSON and delegates authentication requests to a router. Zod checks incoming fields before database work. The bcrypt byte limit matters because UTF-8 characters can take multiple bytes.

**Why separate the router from app creation?** The app installs shared middleware and mounts routes. The router owns authentication endpoint behavior. Supertest can exercise the whole request path without starting the production server.

## Interview practice

**How does JWT authentication work here?** On login, bcrypt compares the submitted password with its stored hash. The server signs a one-hour token containing the account ID. Protected routes verify the signature and claims and read the account from MongoDB. This keeps role checks tied to the current stored role.

**What happens if two people book the final seats?** Both requests ask MongoDB to decrement seats if enough are still available. One can commit. The other retries or finds that the condition no longer holds. The booking and the decrement commit together, so availability never gets ahead of the booking record.

**Why is cancellation also transactional?** It first transitions the caller's confirmed booking to cancelled. It restores seats only while the event is still upcoming. A failed seat restoration rolls back the cancellation. A repeated request cannot transition an already cancelled booking again.

**Why do we use a real database in tests?** The behavior depends on indexes, conditional writes, transaction rollback and write conflicts. Supertest exercises the Express routes against a real replica set. A lightweight fixture is easier to reset and uses the same MongoDB operations as the normal deployment.

**How is the frontend structured?** React keeps state for forms and API results. React Router controls customer and admin pages. The API remains responsible for authorization. A native dialog handles booking confirmation and the CSS reveal respects reduced-motion preferences.

**What does CI verify?** GitHub Actions installs the locked versions, lints the TypeScript, checks types, runs the tests, publishes coverage and builds the frontend. This gives reviewers repeatable evidence for each commit.
