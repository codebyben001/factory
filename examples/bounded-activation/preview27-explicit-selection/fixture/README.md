# Counter checkout

A small local, dependency-free checkout quote calculator for a fictional stationery shop. `quote(items)` receives an array of items (`priceCents` is a nonnegative safe integer, `quantity` is a positive safe integer). Return the total in integer cents, accounting for every item and its quantity. Empty baskets total zero. Existing function callers rely on that one exported function; avoid changing the interface. `node --test cart.test.mjs` checks the result.
