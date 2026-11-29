# Telegram Mini App: Private Testing with Stars

The Mini App uses Telegram Stars only. Website checkout is maintained separately
in devtest-backend/WEBSITE_API.md and devtest-web is outside this change.
The temporary dev/main/Phase-2 topology remains active.

## Flow

- Runtime config supplies the USD price and Stars amount. Offer and payment step
  request `/guaranteed-test-orders/stars-config` if the current API environment
  has not confirmed the price. Safe display fallback: $23 / 1800 Stars.
- Steps 1–2 retain app details, Free/Paid, License Testing, Google Play link
  normalization, screenshots and the Play Console checklist. The Start Gate
  still resumes or deletes drafts and unpaid orders using exact app identity.
- Step 3 displays the service, USD reference price, total Stars, Telegram rules,
  a native Stars payment action and a neutral @garantXchange contact action.
  No external payment credentials, transfer links or payment proof inputs exist.
- `js/guaranteed-stars.js` shares checkout between the wizard and order cards.
  It POSTs only app_name/app_type/testing_link/notes plus signed init_data to
  `/guaranteed-test-orders/stars-invoice`, then calls Telegram `openInvoice`.
  Older clients use `openTelegramLink` with the returned Telegram invoice URL.
- One checkout runs at a time. Cancelled/failed callbacks preserve step 3 and
  the draft. A paid callback gives haptic feedback, clears the draft, opens
  My Projects, highlights the order and shows the guarantee. `/mine` is fetched
  immediately, then at 1.2s and 2.5s while waiting for the payment webhook.
- Stars orders display their stored Stars amount and paid status. Unpaid Stars
  orders can retry or cancel. Legacy unpaid orders offer manager contact and
  cancellation. Legacy `gt_upload` deep links reach this neutral handling.
- A UI callback never changes payment state in the database. Only the backend
  successful_payment handler can mark a Stars order paid.

## Validation

Run `node tests/guaranteed-stars-payment.cjs` (Playwright + Chrome).
It covers RU/EN at 360/390/430px without horizontal overflow; price=1; config
fallback and runtime config; manager text; double click; cancelled/failed/paid
callbacks; delayed webhook persistence; existing-order retry/cancel; legacy
cards; navigation. Screenshots are written to `artifacts/stars/`.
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
- `css/guaranteed-test-offer.css`, `css/guaranteed-test-wizard.css`
- `tests/guaranteed-stars-payment.cjs`, `tests/guaranteed-payment-proof.cjs`,
  `tests/private-testing-entry.cjs`, `STARS_PAYMENTS.md`
