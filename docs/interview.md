# Interview notes

Use integer paise to keep ticket totals exact. Read the price from the same event record used to reserve seats, then keep a copy in the booking. Later price changes cannot alter the receipt.

Use a MongoDB replica-set transaction to commit the seat change and booking together. A conditional seat update checks remaining seats and the event deadline at the database. Cancellation needs its own conditional status transition in the same transaction as seat restoration.

Use an archive timestamp for deletion and retain event records for booking history. Reject archiving an upcoming event with active bookings so the admin cannot strand customers.

## Registration validation

Express parses JSON and delegates authentication requests to a router. Zod checks incoming fields before database work. The bcrypt byte limit matters because UTF-8 characters can take multiple bytes.

**Why separate the router from app creation?** The app installs shared middleware and mounts routes. The router owns authentication endpoint behavior. Supertest can exercise the whole request path without starting the production server.
