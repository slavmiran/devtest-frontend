# Telegram Mini App: Private Testing with Stars

The Mini App uses Telegram Stars only. Website checkout is maintained separately
in devtest-backend/WEBSITE_API.md and devtest-web is outside this change.
The temporary dev/main/Phase-2 topology remains active.

## Flow

- Runtime config supplies the USD price and Stars amount. Offer and payment step
  request `/guaranteed-test-orders/stars-config` if the current API environment
  has not confirmed the price. The standard display fallback is 1 500 Stars
  and the review plan fallback is 5 000 Stars.
- Steps 1–2 retain app details, Free/Paid, License Testing, Google Play link
  normalization, screenshots and the Play Console checklist. The Start Gate
  still resumes or deletes drafts and unpaid orders using exact app identity.
- Step 3 displays the service, total Stars, Telegram rules,
  a native Stars payment action and a neutral @garantXchange contact action.
  The Telegram payment note is secondary text without a panel or border.
  The collapsed hint below Pay links to Telegram's PremiumBot and Fragment
  for Stars top-ups. The order is paid through the Telegram invoice.
- `js/guaranteed-stars.js` shares checkout between the wizard and order cards.
  It POSTs only app_name/app_type/testing_link/notes plus signed init_data to
  `/guaranteed-test-orders/stars-invoice`, then calls Telegram `openInvoice`.
  Older clients use `openTelegramLink` with the returned Telegram invoice URL.
- One checkout runs at a time. Cancelled/failed callbacks preserve step 3 and
  the draft. A paid callback gives haptic feedback and keeps the wizard open
  with Confirming payment while `/mine` is read at 0/0.5/1.5/3/5.5/7.5s,
  with an 8s deadline and bounded individual requests. Once the server returns
  paid/in_progress/completed, the wizard closes, the draft clears and My Projects
  opens with the confirmed order, a highlight and guarantee confirmation.
- On deadline, My Projects shows Payment received / Updating status without pay,
  cancel or price. Two quiet refreshes follow. The local receipt is scoped to
  the current API and Telegram user; it never changes database payment state.
  After server confirmation, a 10s guard prevents old awaiting_payment snapshots
  from rolling back the card. Older concurrent list requests cannot overwrite
  a newer cache response. Quiet refreshes do not switch tabs or steal focus.
- Offer and step 3 show the Stars total on one gold line (#fbbf24).
  Only unpaid Stars cards show the price. Their pay action
  fills the top row; manager and cancel actions share the second row. Paid,
  in_progress and completed cards omit the amount. Newly created invoice orders
  enter the local cache immediately, so cancelled checkout can be resumed later.
- Cancelled orders move from the active list to the Projects archive and show
  the Cancelled badge. The archive's remove action hides the card in local storage
  for the current Telegram account and API environment. Legacy unpaid orders
  offer manager contact and cancellation.
  Legacy `gt_upload` deep links reach this neutral handling.
- A UI callback never changes payment state in the database. Only the backend
  successful_payment handler can mark a Stars order paid.

## Validation

Run `node tests/guaranteed-stars-payment.cjs` (Playwright + Chrome).
It covers RU/EN at 360/390/430px without horizontal overflow; price=1; config
fallback and runtime config; manager text; double click; cancelled/failed/paid
callbacks; delayed webhook persistence and timeout; stale responses; existing-order
retry/cancel; failed refresh after cancellation; legacy cards; navigation. It also
checks horizontal price alignment/color, non-overlapping button bounds and no
price on paid/in_progress/completed cards. Screenshots are written to `artifacts/stars/`.
The former `tests/guaranteed-payment-proof.cjs` command runs this replacement
suite; website payment proof regression remains in backend pytest.

Run `node tests/private-testing-entry.cjs` for entry routing, exact draft/order
identity, cancellation and resume. Run `node --check` for changed JS files and
compare exported I18NRU/I18NEN keys. Check visible source for old payment URLs,
exchange UIDs, bank details, payment_proof inputs and $20 prices.

Real Stars purchase/refund requires a deployed backend and Telegram client;
the browser suite mocks those external systems and never spends Stars.

## Changed files

- `js/app-config.js`, `js/guaranteed-stars.js`, `js/guaranteed-test-offer.js`,
  `js/guaranteed-test-wizard.js`, `js/app-navigation.js`, `js/private-order-ui.js`
- `ui/ui-projects.js`, `i18n/ru.js`, `i18n/en.js`, `index.html`
- `styles.css`, `css/guaranteed-test-offer.css`, `css/guaranteed-test-wizard.css`
- `tests/guaranteed-stars-payment.cjs`, `tests/guaranteed-payment-proof.cjs`,
  `tests/private-testing-entry.cjs`, `STARS_PAYMENTS.md`
