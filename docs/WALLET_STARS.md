# Wallet Stars top-ups

Phase-2 wallet top-up uses the server's eight fixed Stars packages, with a
session cache and a display-only fallback catalog. Only the package identifier
is sent for an invoice. On a paid callback, the wallet polls project/profile
state, refreshes the transaction history, and announces credit only when the
balance reflects it; otherwise it displays a pending confirmation message.
Cancelled payments return silently. The existing balance, reserve, earning and
history sections remain available. The package grid uses compact cards and the
payment action separates its title from the Stars/BUST amount for readability.

`node tests/wallet-stars.cjs` checks RU/EN at 360, 390 and 430 pixels, package count,
selection, layout and the absence of the old payment form.
