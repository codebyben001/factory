# Conflict report contract

- Input is a JSON array of records with globally unique nonempty string `id` (including across rooms), nonempty string `room`, and integer-minute `start` and `end`. Require `0 <= start < end <= 1440`. Boolean values are not minutes. A malformed record, repeated ID or malformed document exits 2, emits no JSON report and leaves the input untouched.
- The CLI is `python3 booking.py report <input.json>`. Report every unordered pair of distinct reservations in the same room whose occupied times overlap, including nested or identical intervals. Times are half-open: a reservation ending when another begins does not conflict. Different rooms never conflict; room IDs are compared exactly, not case-folded or trimmed.
- Emit one JSON object with the `conflicts` array. Sort the two IDs in each pair and sort the outer array lexicographically. No repeated pairs; the output is independent of input order.
- The report must not create bookings or change its input. Keep the existing CLI, validation, and simple examples working. Empty and single-record input return an empty array.
