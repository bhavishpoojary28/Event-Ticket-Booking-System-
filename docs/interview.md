# Interview notes

Use integer paise to keep ticket totals exact. Read the price from the same event record used to reserve seats, then keep a copy in the booking. Later price changes cannot alter the receipt.

Use a MongoDB replica-set transaction to commit the seat change and booking together. A conditional seat update checks remaining seats and the event deadline at the database. Cancellation needs its own conditional status transition in the same transaction as seat restoration.

Use an archive timestamp for deletion and retain event records for booking history. Reject archiving an upcoming event with active bookings so the admin cannot strand customers.
