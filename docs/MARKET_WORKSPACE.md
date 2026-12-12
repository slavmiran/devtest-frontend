# Phase-2 Market workspace

The project selector sets the context for mutual offers. The recruitment action
uses the existing project recruitment sheet, with a project picker when needed.
The selector shows the project icon and reranks the loaded offers locally.
Search and the existing filters remain available in the market toolbar.

Live offer cards combine the available duration intervals and retain gaps.
The Closed bridge is separate from the Live route summary. It can be the
recommended route for a Closed project. Sources and scenarios reflect the
selected project where a compatible match is known. These summaries are previews. Deal options, campaign
availability and financial obligations are checked again by the existing
server endpoints.

The symmetric deal editor shows the install method, scenario and duration.
Switching to a method offered by another available route reloads that route's
server options. The confirmation shows shared terms once and retains each
side's reports and scenarios. PRO continues to use the existing negotiation
controls and server checks.

When the feed already identifies the pair, the editor requests its signed
deal options directly. The project picker uses the loaded project list and
checks the selected pair. Recent Market options are reused for ten seconds.
Requests and acceptance remain subject to server validation. The backend batches app and campaign detail
lookups and reuses the target project data while checking multiple own projects.

Browser regression checks are in `tests/market-storefront.cjs` and
`tests/live-deals.cjs`. They use fixtures, including different routes and
disjoint duration ranges, in RU and EN at 360, 390 and 430 pixels.

The All Projects view shows ranges across the Live campaigns. The 14-day bridge
can represent the offer when a Closed Testing project is explicitly selected. The
main list reveals eight offers at a time and fetches further Live pages on request.
Guest projects open in a separate sheet. The Phase-2 Test hostname displays
labeled examples when its guest list is empty.

The Market editor uses the same stacked installation, scenario and retention
sections in symmetric and individual mode. PRO adds independent rows for each
side and a separate payment section. The selected mode persists through eligible
campaign changes, and returning to symmetric terms removes the individual payment
from the active proposal. See the [approved PRO reference](MARKET_PRO_EDITOR.md). The app overview links
to the owner’s public Telegram profile when a username is available and shows
Google Play and DevTestHub statistics in separate views.

Mutual offer cards present the admission mode in an independent information
segment of the primary action. Scheduled installation is shown alongside it
when the feed provides that status. The detail sheet keeps both meanings visible.
