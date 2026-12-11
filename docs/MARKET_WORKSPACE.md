# Phase-2 Market workspace

The project selector sets the context for mutual offers. The recruitment action
uses the existing project recruitment sheet, with a project picker when needed.
Search and the existing filters remain available in the market toolbar.

Live offer cards combine the available duration intervals and retain gaps.
Sources and scenarios are represented from the offer projection for the
selected project. These summaries are previews. Deal options, campaign
availability and financial obligations are checked again by the existing
server endpoints.

The symmetric deal editor shows the install method, scenario and duration.
Switching to a method offered by another available route reloads that route's
server options. The confirmation shows shared terms once and retains each
side's reports and scenarios. PRO continues to use the existing negotiation
controls and server checks.

The frontend briefly caches project compatibility responses. Authoritative
deal options are still loaded separately, and requests and acceptance remain
subject to server validation. The backend batches app and campaign detail
lookups and reuses the target project data while checking multiple own projects.

Browser regression checks are in `tests/market-storefront.cjs` and
`tests/live-deals.cjs`. They use fixtures, including different routes and
disjoint duration ranges, in RU and EN at 360, 390 and 430 pixels.
