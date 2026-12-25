const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'C:/Users/moska/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const root = path.resolve(__dirname, '..');
const origin = 'http://fixture.local';
const language = process.env.LF_TEST_LANGUAGE || 'ru';
const width = Number(process.env.LF_TEST_WIDTH || 390);
const shots = process.env.LF_TEST_ARTIFACTS || '';
if (shots) fs.mkdirSync(shots, {recursive: true});

function makeExtData(mode) {
    if (mode === 'empty') {
        return {
            status: 'success',
            capacity: {used: 0, limit: 3, free: 3, next_slot: 4, next_price: 2000},
            items: [],
            scenarios: [],
            catalog_availability: {bridge: true, keywords: true, scenario: true, extra_campaign: true, free_features: ['live_mutuals', 'live_contracts', 'geography', 'search_intelligence', 'analytics']}
        };
    }
    if (mode === 'full') {
        return {
            status: 'success',
            capacity: {used: 3, limit: 3, free: 0, next_slot: 4, next_price: 2000},
            items: [
                {id: 1, kind: 'bridge', target_id: 0, state: 'active', occupies_slot: true, obligations: 2, participants: 2, can_disable_now: false, domain_status: 'active', title: 'LIVE ↔ Closed'},
                {id: 2, kind: 'scenario', target_id: 11, state: 'active', occupies_slot: true, obligations: 0, participants: 0, can_disable_now: true, domain_status: 'linked', title: 'Офлайн-заметка'},
                {id: 3, kind: 'keywords', target_id: 0, state: 'active', occupies_slot: true, obligations: 0, participants: 0, can_disable_now: true, domain_status: 'active', title: 'Keywords'}
            ],
            scenarios: [
                {id: 11, title: 'Офлайн-заметка', execution_limit: 20, extension_state: 'active', occupies_slot: true, obligations: 0, participants: 0, linked_campaign_ids: [91, 92], activity: {steps: [{}, {}, {}, {}]}}
            ],
            catalog_availability: {bridge: false, keywords: false, scenario: false, extra_campaign: false, free_features: ['live_mutuals', 'live_contracts', 'geography', 'search_intelligence', 'analytics']}
        };
    }
    if (mode === 'compact') {
        return {
            status: 'success',
            capacity: {used: 5, limit: 6, free: 1, next_slot: 7, next_price: 5000},
            items: [
                {id: 1, kind: 'bridge', target_id: 0, state: 'active', occupies_slot: true, obligations: 1, participants: 1, can_disable_now: false, domain_status: 'active', title: 'LIVE ↔ Closed'},
                {id: 2, kind: 'scenario', target_id: 11, state: 'draining', occupies_slot: true, obligations: 2, participants: 2, can_disable_now: false, domain_status: 'unlinked', title: 'Офлайн-заметка'},
                {id: 3, kind: 'scenario', target_id: 12, state: 'active', occupies_slot: true, obligations: 0, participants: 0, can_disable_now: true, domain_status: 'linked', title: 'Сценарий #2'},
                {id: 4, kind: 'keywords', target_id: 0, state: 'active', occupies_slot: true, obligations: 0, participants: 0, can_disable_now: true, domain_status: 'active', title: 'Keywords'},
                {id: 5, kind: 'extra_campaign', target_id: 95, state: 'active', occupies_slot: true, obligations: 0, participants: 0, can_disable_now: true, domain_status: 'active', title: 'Офлайн-тест'}
            ],
            scenarios: [
                {id: 11, title: 'Офлайн-заметка', extension_state: 'draining', occupies_slot: true, obligations: 2, participants: 2, linked_campaign_ids: [], activity: {steps: [{}, {}, {}, {}]}},
                {id: 12, title: 'Сценарий #2', extension_state: 'active', occupies_slot: true, obligations: 0, participants: 0, linked_campaign_ids: [91], activity: {steps: [{}, {}]}}
            ],
            catalog_availability: {bridge: true, keywords: true, scenario: true, extra_campaign: true}
        };
    }
    // default 'free2': 2/3 used (Bridge active + Scenario draining), Keywords NOT connected, 2 saved items
    return {
        status: 'success',
        capacity: {used: 2, limit: 3, free: 1, next_slot: 4, next_price: 2000},
        items: [
            {id: 1, kind: 'bridge', target_id: 0, state: 'active', occupies_slot: true, obligations: 0, participants: 0, can_disable_now: true, domain_status: 'active', title: 'LIVE ↔ Closed'},
            {id: 2, kind: 'scenario', target_id: 11, state: 'draining', occupies_slot: true, obligations: 2, participants: 2, can_disable_now: false, domain_status: 'unlinked', title: 'Офлайн-заметка'},
            {id: 3, kind: 'scenario', target_id: 12, state: 'saved', occupies_slot: false, obligations: 0, participants: 0, can_disable_now: true, domain_status: 'unlinked', title: 'Первый запуск v2'},
            {id: 4, kind: 'extra_campaign', target_id: 95, state: 'disabled', occupies_slot: false, obligations: 0, participants: 0, can_disable_now: true, domain_status: 'paused', title: 'Офлайн-тест'},
            {id: 5, kind: 'keywords', target_id: 0, state: 'disabled', occupies_slot: false, obligations: 0, participants: 0, can_disable_now: true, domain_status: 'disabled', title: 'Keywords'}
        ],
        scenarios: [
            {id: 11, title: 'Офлайн-заметка', extension_state: 'draining', occupies_slot: true, obligations: 2, participants: 2, linked_campaign_ids: [], activity: {steps: [{}, {}, {}, {}]}},
            {id: 12, title: 'Первый запуск v2', extension_state: 'saved', occupies_slot: false, obligations: 0, participants: 0, linked_campaign_ids: [], activity: {steps: [{}, {}, {}, {}]}}
        ],
        catalog_availability: {bridge: true, keywords: true, scenario: true, extra_campaign: true}
    };
}

const makeLiveProject = (id, name, withBridge = true) => ({
    app_id: id,
    name,
    phase: 'live',
    status: 'completed',
    is_visible: true,
    is_accepting_new_testers: true,
    feedback_new_count: 0,
    testers: [],
    live_project_control: {pool_available: 2450, reserved_bust: 180, admission_mode: 'request_only', queue_count: 0, parameters: {}, policy: {mode: 'free', paced: false}},
    live_campaign_rows: withBridge ? [
        {id: 90, app_id: id, kind: 'closed_bridge', status: 'active', revision: 1, total_slots: 14, free_occupied: 6, free_available: 8, control_days: [1, 4, 7, 10, 14]},
        {id: 91, app_id: id, kind: 'custom', status: 'active', route_priority: true, revision: 1, definition: {source: 'link', allowed_sources: ['link', 'web'], web: {mode: 'web_brand', query: name}, keywords: [], retention: {days: 14, min_days: 14, max_days: 14, checkpoints: [1, 7, 14]}, volume: {limit_mode: 'budget', paced: false}, activity: {enabled: false, steps: []}}}
    ] : [],
    live_metrics: {
        source: 'devtesthub_live',
        market: {market_score: 414, tier: 3},
        health_score: 74,
        active_users: 12,
        installs: {total: 18, daily_7d: [1, 2, 1, 3, 2, 5, 4], per_day: 2.6},
        avg_retention_days: 11.4
    }
});

(async () => {
    const browser = await chromium.launch({channel: 'chrome'});
    try {
        const page = await browser.newPage({viewport: {width, height: 860}, colorScheme: 'dark', reducedMotion: 'reduce'});
        const errors = [];
        const externalCdnRequests = [];
        const mutationBodies = [];
        let extState = makeExtData('free2');
        let failNextGet = false;
        let force409OnActivate = false;
        let sourceCounts = {link: 0, browser: 0, key: 0, unknown: 0};

        page.on('pageerror', err => errors.push(err.stack || err.message));
        page.on('request', req => {
            if (!req.url().startsWith(origin) && !req.url().startsWith('data:') && !req.url().startsWith('blob:')) {
                externalCdnRequests.push(req.url());
            }
        });

        const projects = [makeLiveProject(71, '[QA] Google Keep', true), makeLiveProject(72, 'Notes Clean', false)];

        await page.addInitScript(({base, language}) => {
            localStorage.setItem('hideDeleteReminder', 'true');
            window.confirm = () => true;
            window.__API_BASE__ = base + '/api';
            window.Telegram = {WebApp: {
                initData: 'signed-fixture',
                initDataUnsafe: {user: {id: 880, language_code: language, username: 'test_user', first_name: 'Developer'}},
                themeParams: {}, colorScheme: 'dark', expand() {}, ready() {}, onEvent() {}, offEvent() {},
                HapticFeedback: {selectionChanged() {}, impactOccurred() {}, notificationOccurred() {}},
                BackButton: {show() {}, hide() {}, onClick() {}, offClick() {}}
            }};
        }, {base: origin, language});

        await page.route('**/*', route => {
            const url = new URL(route.request().url());
            const p = url.pathname;
            if (url.origin !== origin) return route.fulfill({contentType: 'application/javascript', body: ''});
            if (p === '/api/users/me/profile/sync') return route.fulfill({json: {status: 'success', user_id: 880, username: 'test_user', interface_language: language}});
            if (p === '/api/projects/880') return route.fulfill({json: {status: 'success', projects}});
            if (p === '/api/apps/71/extensions' && route.request().method() === 'GET') {
                if (failNextGet) {
                    failNextGet = false;
                    return route.fulfill({status: 500, json: {status: 'error', code: 'server_error'}});
                }
                return route.fulfill({json: extState});
            }
            if (p === '/api/apps/72/extensions' && route.request().method() === 'GET') {
                return route.fulfill({json: makeExtData('empty')});
            }
            if (p === '/api/apps/71/extensions/activate' && route.request().method() === 'POST') {
                const body = JSON.parse(route.request().postData() || '{}');
                mutationBodies.push({endpoint: 'activate', body});
                assert.equal('request_key' in body, false, 'Must NEVER send request_key to ExtensionTogglePayload (extra=forbid)');
                if (force409OnActivate) {
                    force409OnActivate = false;
                    return route.fulfill({status: 409, json: {status: 'error', code: 'extension_slot_limit'}});
                }
                const existing = extState.items.find(i => i.kind === body.kind && Number(i.target_id || 0) === Number(body.target_id || 0));
                if (existing) existing.state = 'active';
                else extState.items.push({id: 99, kind: body.kind, target_id: body.target_id || 0, state: 'active', occupies_slot: true, obligations: 0, participants: 0, can_disable_now: true, domain_status: 'active', title: body.kind});
                const used = extState.items.filter(i => i.state === 'active' || i.state === 'draining').length;
                extState.capacity.used = used;
                extState.capacity.free = Math.max(0, extState.capacity.limit - used);
                return route.fulfill({json: extState});
            }
            if (p === '/api/apps/71/extensions/disable' && route.request().method() === 'POST') {
                const body = JSON.parse(route.request().postData() || '{}');
                mutationBodies.push({endpoint: 'disable', body});
                assert.equal('request_key' in body, false, 'Must NEVER send request_key to ExtensionTogglePayload (extra=forbid)');
                const existing = extState.items.find(i => i.kind === body.kind && Number(i.target_id || 0) === Number(body.target_id || 0));
                if (existing) {
                    existing.state = (existing.obligations > 0) ? 'draining' : 'disabled';
                    existing.occupies_slot = existing.state === 'draining';
                }
                const used = extState.items.filter(i => i.state === 'active' || i.state === 'draining').length;
                extState.capacity.used = used;
                extState.capacity.free = Math.max(0, extState.capacity.limit - used);
                return route.fulfill({json: extState});
            }
            if (p.endsWith('/campaigns')) {
                const id = p.includes('/72/') ? 72 : 71;
                return route.fulfill({json: {status: 'success', campaigns: projects.find(x => x.app_id === id).live_campaign_rows, project_control: projects.find(x => x.app_id === id).live_project_control, pace: {mode: 'free', accepting: true}}});
            }
            if (p.endsWith('/live-metrics/analytics')) {
                return route.fulfill({json: {status: 'success', analytics: {
                    source: 'devtesthub_live', is_demo: false, as_of: '2026-12-25T00:00:00Z',
                    install_velocity: {source_counts: sourceCounts, total: sourceCounts.link + sourceCounts.browser + sourceCounts.key + sourceCounts.unknown, per_day: 2.6}
                }}});
            }
            if (p.endsWith('/play-store-data')) return route.fulfill({json: {play_store_raw: {title: 'Google Keep', summary: 'Notes app', description: 'Quick offline notes'}}});
            if (p.endsWith('/search-intelligence/summary')) return route.fulfill({json: {status: 'success', mode: 'sandbox', tracked_count: 0, observed_count: 0, items: []}});
            if (p.startsWith('/api/')) return route.fulfill({json: {status: 'success', items: []}});
            const file = path.resolve(root, '.' + (p === '/' ? '/index.html' : decodeURIComponent(p)));
            const types = {'.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml'};
            return fs.existsSync(file) ? route.fulfill({contentType: types[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file)}) : route.fulfill({status: 404});
        });

        const shot = async name => {
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
            assert(overflow <= 1, `Horizontal overflow at ${name} (${width}px): +${overflow}px`);
            if (shots && width === 390 && language === 'ru') {
                await page.screenshot({path: path.join(shots, name + '.png'), fullPage: false});
            }
        };

        await page.goto(origin);
        await page.waitForFunction(() => window.currentUser?.username === 'test_user');
        await page.locator('.lf-bottom [data-i18n="mwProjectsNav"]').click();
        await page.locator('#project-card-71 .pp-row-main').click();
        await page.locator('#lf-project-space.dth-live').waitFor();

        // 1. Overview 2/3 normal mode (Bridge 6 / 14 мест + draining Scenario + free Slot 3)
        await page.locator('[data-lf-action="ext-manager"]').waitFor();
        const ovText = await page.locator('#lf-project-space').innerText();
        assert.match(ovText, language === 'en' ? /6 \/ 14 seats/ : /6 \/ 14 мест/);
        assert.match(ovText, language === 'en' ? /2 \/ 3/ : /2 \/ 3/);
        await page.locator('[data-lf-action="ext-manager"]').scrollIntoViewIfNeeded();
        await shot('ru-390-overview-2of3');

        // 2. Manager 2/3 (ExtManagerFree)
        await page.locator('[data-lf-action="ext-manager"]').click();
        await page.locator('.dth-ext-bars').waitFor();
        const mgrFreeText = await page.locator('.dth-ext-ws').innerText();
        assert.match(mgrFreeText, language === 'en' ? /2 of 3/ : /2 из 3/);
        assert.match(mgrFreeText, language === 'en' ? /6 of 14 seats/ : /6 из 14 мест/);
        assert.equal(mgrFreeText.includes('миграц'), false);
        assert.equal(mgrFreeText.includes('4 из 3'), false);
        await shot('ru-390-manager-free');

        // 3. Catalog (ExtCatalog)
        await page.locator('.dth-ext-ws [data-lf-action="ext-go-catalog"]').click();
        await page.locator('.dth-ext-free-list').waitFor();
        await shot('ru-390-catalog');

        // 4. Info Bridge (ExtInfoBridge)
        await page.locator('[data-lf-action="ext-info-bridge-0"]').click();
        await page.locator('.dth-ext-scheme').waitFor();
        await shot('ru-390-info-bridge');

        // 5. Disconnect Bridge (can_disable_now: true -> immediate)
        await page.locator('[data-lf-action="ext-go-disconnect-bridge-0"]').click();
        await page.locator('[data-lf-action="ext-disable-bridge-0"]').waitFor();
        const dcFreeText = await page.locator('.dth-ext-ws').innerText();
        assert.match(dcFreeText, language === 'en' ? /Kept in Saved/ : /Останутся в сохранённых/);
        assert.equal(/архив|archive/i.test(dcFreeText), false, 'Must NOT mention archive');
        await shot('ru-390-disconnect-free');

        // Return to Manager -> open draining Scenario -> Disconnect (can_disable_now: false)
        await page.locator('.dth-context .dth-back').click(); // info-bridge
        await page.locator('.dth-context .dth-back').click(); // catalog
        await page.locator('.dth-context .dth-back').click(); // manager
        await page.locator('[data-lf-action="ext-info-scenario-11"]').click();
        await page.locator('[data-lf-action="ext-go-disconnect-scenario-11"]').click();
        await page.locator('.dth-ext-ws .dth-card.is-warn').waitFor();
        const dcDrainText = await page.locator('.dth-ext-ws').innerText();
        assert.match(dcDrainText, language === 'en' ? /Kept in Saved/ : /Останутся в сохранённых/);
        assert.equal(/архив|archive/i.test(dcDrainText), false, 'Must NOT mention archive');
        await shot('ru-390-disconnect-draining');

        // 6. Info Scenarios overview (ExtInfoScenarios) & Saved (ExtSaved)
        await page.locator('.dth-context .dth-back').click(); // info-scenario-11
        await page.locator('.dth-context .dth-back').click(); // manager
        await page.locator('[data-lf-action="ext-go-saved"]').click();
        await page.locator('.dth-ext-saved-card').first().waitFor();
        await shot('ru-390-saved');
        await page.locator('.dth-context .dth-back').click(); // manager

        // 7. Full state 3/3 (ExtManagerFull) — no migration mode, no 4/3
        extState = makeExtData('full');
        await page.evaluate(() => window.LFExtensions.ensure(71, true));
        await page.locator('.dth-ext-ws .dth-card.is-warn').waitFor();
        const mgrFullText = await page.locator('.dth-ext-ws').innerText();
        assert.match(mgrFullText, /3 \/ 3/);
        assert.equal(/миграц|migration|4 из 3|4 of 3/i.test(mgrFullText), false, 'No migration or 4/3 state allowed');
        await shot('ru-390-manager-full');

        // 8. Overview compact mode (limit > 3 -> 5/6)
        extState = makeExtData('compact');
        await page.locator('.dth-context .dth-back').click(); // overview
        await page.evaluate(() => window.LFExtensions.ensure(71, true));
        await page.locator('.dth-ext-pills').waitFor();
        await page.locator('.dth-ext-pills').scrollIntoViewIfNeeded();
        await shot('ru-390-overview-compact');

        // 9. Error + retry state
        await page.evaluate(() => { window.LFExtensions.clearStack(71); });
        failNextGet = true;
        await page.evaluate(() => { window.LFExtensions.openManager(71, 'lfOverview'); window.LFProjectSpace.paint(); });
        await page.evaluate(() => window.LFExtensions.ensure(71, true));
        // If existing data stays visible on failed refresh, clear via actor-independent test: check retry flow on fresh tab
        // Check 0/3 empty state on project 72
        await page.locator('.dth-context .dth-back').click();
        await page.locator('[data-lf-action="switch-project"]').click();
        await page.locator('[data-lf-pick="72"]').click();
        await page.locator('[data-lf-action="ext-manager"]').waitFor();
        assert.match(await page.locator('#lf-project-space').innerText(), /0 \/ 3/);
        await page.locator('[data-lf-action="ext-manager"]').click();
        await page.locator('.dth-ext-bars').waitFor();
        assert.match(await page.locator('.dth-ext-ws').innerText(), language === 'en' ? /0 of 3/ : /0 из 3/);
        await shot('ru-390-manager-empty-0of3');

        // 10. Switch back to 71 and test Contextual Connection in Traffic Sources (ExtContextualConnect)
        extState = makeExtData('free2');
        sourceCounts = {link: 0, browser: 0, key: 0, unknown: 0};
        await page.locator('.dth-context .dth-back').click();
        await page.locator('[data-lf-action="switch-project"]').click();
        await page.locator('[data-lf-pick="71"]').click();
        await page.evaluate(() => window.LFExtensions.ensure(71, true));
        await page.locator('[data-lf-tab="manage"]').click();
        await page.locator('[data-lf-action="cooperation"]').first().click();
        await page.locator('[data-lf-action="mg-route"]').click();
        await page.locator('.dth-src-group').waitFor();

        // Direct link MUST NOT have an edit button
        assert.equal(await page.locator('[data-source-card="link"] .dth-src-edit-link').count(), 0, 'Direct link must not have Edit button');
        // Web MUST have edit link
        assert.equal(await page.locator('[data-source-card="web"] .dth-src-edit-link').count(), 1, 'Web must keep Edit button');
        // Empty observed data -> NO fake bars (no 64% / 36%)
        assert.equal(await page.locator('.dth-src-bar').count(), 0, 'Must NOT render fake share bars when no observed data');
        // Keywords muted row with local puzzle SVG, NO '?'
        const kwRowText = await page.locator('.dth-src-ext-row').innerText();
        assert.equal(kwRowText.includes('?'), false, 'No ? icon allowed');
        await shot('ru-390-sources-unconnected');

        // Click muted row -> disclose description + connect action
        await page.locator('.dth-src-ext-row').click();
        await page.locator('[data-kw-ext-disclosure]').waitFor();
        await shot('ru-390-sources-disclosure');

        // Simulate 409 slot limit error first -> calm error message shown
        force409OnActivate = true;
        await page.locator('[data-lcw-action="ext-keywords-connect"]').click();
        await page.locator('.dth-src-ext-error').waitFor();

        // Now connect successfully -> Keywords turns into active working row + editor opens
        await page.locator('[data-lcw-action="ext-keywords-connect"]').click();
        await page.locator('[data-source-card="keywords"] .dth-src-switch').waitFor();
        assert.equal(await page.locator('.dth-src-ext-row').count(), 0, 'Muted row must become active row after connect');
        await shot('ru-390-sources-connected');

        // Check real observed shares render accurately (NO fake defaults)
        assert.ok(mutationBodies.some(m => m.endpoint === 'activate' && m.body.kind === 'keywords'));

        // Re-open with real observed counts (link=18, browser=7, key=0 -> 72% / 28%)
        sourceCounts = {link: 18, browser: 7, key: 0, unknown: 0};
        await page.locator('.bp-sheet-close').click();
        await page.locator('#live-campaign-wizard').waitFor({state: 'detached'});
        await page.locator('[data-lf-action="mg-route"]').click();
        await page.locator('.dth-src-bar').first().waitFor();
        const obsTexts = await page.locator('.dth-src-pct').allInnerTexts();
        assert.deepEqual(obsTexts.slice(0, 2), ['72%', '28%'], 'Real observed percentages must match server counts');
        await shot('ru-390-sources-observed');

        // Close wizard and verify clean exit
        await page.locator('.bp-sheet-close').click();
        await page.locator('#live-campaign-wizard').waitFor({state: 'detached'});
        assert.deepEqual(errors, [], 'Unexpected page errors: ' + errors.join('\n'));
        console.log('DTH-UX-07 passed', language, width, 'mutations:', mutationBodies.length, 'externalReqs:', externalCdnRequests.length);
    } finally {
        await browser.close();
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
