const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'C:/Users/moska/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root = path.resolve(__dirname, '..');
const origin = 'http://fixture.local';
const language = process.env.LF_TEST_LANGUAGE || 'ru';
const width = Number(process.env.LF_TEST_WIDTH || 390);
const shots = process.env.LF_TEST_ARTIFACTS;
if (shots) fs.mkdirSync(shots, {recursive: true});

const testers = [
    {tester_id: 11, progress_id: 101, username: 'alex_qa', reliability_index: 94, join_type: 'mutual', testing_days: 8, checkins_count: 6, consecutive_skips: 0, is_live_tester: true, live_bridge: {kind: 'custom', duration_days: 14, control_days: [1, 4, 7, 10, 14]}, progress_status: 'active'},
    {tester_id: 12, progress_id: 102, username: 'mira_dev', reliability_index: 91, join_type: 'live_contract', testing_days: 9, checkins_count: 8, consecutive_skips: 0, is_live_tester: true, live_bridge: {kind: 'custom', billing: 'live_contract', duration_days: 14, control_days: [1, 3, 7, 14]}, live_contract: {paid_bust: 100, buffer_bust: 120}, progress_status: 'active'},
    {tester_id: 13, progress_id: 103, username: 'bridge_qa', reliability_index: 88, join_type: 'invite', testing_days: 6, checkins_count: 4, consecutive_skips: 3, is_live_tester: true, live_bridge: {kind: 'closed_bridge', duration_days: 14, control_days: [1, 4, 7, 10, 14]}, progress_status: 'active'},
    {tester_id: 11, progress_id: 104, username: 'alex_qa', reliability_index: 94, join_type: 'mutual', testing_days: 14, checkins_count: 14, consecutive_skips: 0, is_live_tester: true, live_bridge: {kind: 'custom', duration_days: 14, control_days: [1, 7, 14], parent_campaign_id: 77}, progress_status: 'active'}
];

const live = (id, extra = {}) => Object.assign({
    app_id: id, name: id === 71 ? 'Habit Flow' : 'AI Assistant', phase: 'live', status: 'completed',
    is_visible: true, is_accepting_new_testers: true, feedback_new_count: id === 71 ? 2 : 0,
    testers: id === 71 ? testers : [],
    live_metrics: {source: 'devtesthub_live', as_of: new Date().toISOString(), boundary_available: true,
        market: {market_score: id === 71 ? 742 : 0}, health_score: id === 71 ? 81 : null, active_users: id === 71 ? 4 : 0,
        installs: {total: 18, daily_7d: id === 71 ? [1, 2, 1, 3, 2, 5, 4] : null, per_day: 2.6}, reviews: {total: 0}, keywords: [],
        avg_retention_days: id === 71 ? 9.4 : null}
}, extra);

(async () => {
    const browser = await chromium.launch({channel: 'chrome'});
    try {
        const page = await browser.newPage({viewport: {width, height: 860}, colorScheme: 'dark', reducedMotion: 'reduce'});
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        let projects = [live(71), live(72)];
        await page.addInitScript(({base, language}) => {
            localStorage.setItem('hideDeleteReminder', 'true');
            window.__API_BASE__ = base + '/api';
            window.Telegram = {WebApp: {initData: 'signed-fixture',
                initDataUnsafe: {user: {id: 880, language_code: language, username: 'test_user', first_name: 'Developer'}},
                themeParams: {}, colorScheme: 'dark', expand() {}, ready() {}, onEvent() {}, offEvent() {},
                HapticFeedback: {selectionChanged() {}, impactOccurred() {}}, BackButton: {show() {}, hide() {}, onClick() {}, offClick() {}}}};
        }, {base: origin, language});
        await page.route('**/*', route => {
            const url = new URL(route.request().url());
            const p = url.pathname;
            if (url.origin !== origin) return route.fulfill({contentType: 'application/javascript', body: ''});
            if (p === '/api/users/me/profile/sync') return route.fulfill({json: {status: 'success', user_id: 880, username: 'test_user', interface_language: language}});
            if (p === '/api/projects/880') return route.fulfill({json: {status: 'success', projects}});
            if (p.endsWith('/campaigns')) return route.fulfill({json: {status: 'success', campaigns: [{id: 90, app_id: 71, kind: 'closed_bridge', status: 'active', revision: 1,
                    total_slots: 14, free_occupied: 7, overlimit_cost: 10, control_days: [1, 4, 7, 10, 14], additional_reports: []}],
                project_control: {pool_available: 2450, reserved_bust: 180, reserves: {total: 180, bridge: 40, checkpoints: 20, contracts: 90, scenarios: 30, reviews: 0, extensions: 0}, admission_mode: 'request_only', queue_count: 2, parameters: {}, policy: {mode: 'free'}}, pace: {mode: 'free', accepting: true}}});
            if (p.includes('/testing-control/testers')) return route.fulfill({json: {status: 'success', items: testers.map(row => ({
                progress_id: row.progress_id, tester: {id: row.tester_id, username: row.username, name: row.username},
                current_day: row.testing_days, last_checkin_at: '2026-12-24T09:10:00Z',
                timeline: [1, 4, 7, 10, 14].map(day => ({day, state: day < row.testing_days ? 'checked' : day === row.testing_days ? 'pending' : 'future', proof: day === 7 ? {id: 501, available: true} : null}))
            }))}});
            if (p.endsWith('/live-queue')) return route.fulfill({json: {status: 'success', result: {participants: [{tester_name: 'olga_mobile', kind: 'mutual', leg: {state: 'SCHEDULED_COOLDOWN'}}]}}});
            if (p.endsWith('/activity-history')) return route.fulfill({json: {status: 'success', items: []}});
            if (p.endsWith('/live-results/summary')) return route.fulfill({json: {status: 'success', summary: {pending: {total: 2, in_scope: 2, previous_period: 0}, feedback: {bugs: {total: 1, pending: 1}, ideas: {total: 0, pending: 0}, impressions: {total: 0, pending: 0}, reviews_legacy: {total: 0, pending: 0}}, scenarios: {accepted: 0, pending: 0, total: 0}, reports: {total: 0, with_comments: 0, with_video: 0}, coverage: {models_count: 0, android_versions_count: 0, countries_count: 0, screenshots_count: 0}, archive: {has_closed_history: false}, meta: {scope: 'live'}}}});
            if (p.startsWith('/api/')) return route.fulfill({json: {status: 'success', items: []}});
            const file = path.resolve(root, '.' + (p === '/' ? '/index.html' : decodeURIComponent(p)));
            const types = {'.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml'};
            return fs.existsSync(file) ? route.fulfill({contentType: types[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file)}) : route.fulfill({status: 404});
        });
        const shot = async name => {
            assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
            if (shots) await page.screenshot({path: path.join(shots, name + '.png'), fullPage: process.env.LF_TEST_FULL === '1'});
        };
        await page.goto(origin);
        await page.waitForFunction(() => window.currentUser?.username === 'test_user');
        await page.locator('.lf-bottom [data-i18n="mwProjectsNav"]').click();
        await page.locator('#project-card-71 .pp-row-main').click();
        await page.locator('#lf-project-space.dth-live').waitFor();
        await page.locator('[data-lf-tab]').nth(4).waitFor();
        assert.equal(await page.locator('[data-lf-tab]').count(), 5);
        await page.locator('.lf-graph').waitFor();
        await shot(language + '-' + width + '-overview');
        await page.locator('[data-lf-action="ov-metric-pace"]').click();
        await page.locator('[data-lf-action="ov-metric-slots"]').click();
        await page.locator('[data-lf-action="ov-metric-installs"]').click();
        await page.locator('[data-lf-action="review-queue"]').waitFor();
        await page.locator('[data-lf-tab="people"]').click();
        await page.locator('.lf-people-ws').waitFor();
        assert.equal(await page.locator('#tab-projects.lf-legacy').count(), 0);
        assert(await page.locator('.dth-rel').count() >= 3);
        await shot(language + '-' + width + '-people');
        assert.equal(await page.locator('[data-lf-action="pa-format-contract"]').count(), 0);
        await page.locator('[data-lf-action="pa-filter-toggle"]').click();
        await page.locator('[data-lf-action="pa-format-contract"]').click();
        assert.equal(await page.locator('.dth-rel').count(), 1);
        await page.locator('[data-lf-action="pa-format-all"]').click();
        await page.locator('[data-lf-action="pa-search-toggle"]').click();
        await page.locator('[data-lf-people-search]').fill('alex');
        await page.waitForFunction(() => document.querySelectorAll('.dth-rel').length === 2);
        await page.locator('[data-lf-people-search]').fill('');
        await page.waitForFunction(() => document.querySelectorAll('.dth-rel').length >= 3);
        await page.locator('[data-lf-action="pa-open-102"]').click();
        await page.locator('.dth-detail').waitFor();
        assert.equal(await page.locator('[data-lf-tab]').count(), 0);
        assert.match(await page.locator('.dth-context .dth-back').innerText(), language === 'en' ? /Participants/ : /Участники/);
        await shot(language + '-' + width + '-contract');
        await page.evaluate(() => window.LFProjectSpace.back());
        await page.locator('.lf-people-ws').waitFor();
        await page.locator('[data-lf-action="pa-view-queue"]').click();
        await page.locator('.dth-queue-item').waitFor();
        await page.locator('[data-lf-tab="results"]').click();
        await page.locator('.lf-results-ws').waitFor();
        await page.locator('[data-lf-tab="growth"]').click();
        await page.locator('[data-lf-tab="overview"]').click();
        await page.locator('[data-lf-action="switch-project"]').click();
        await page.locator('[data-lf-pick="72"]').click();
        await page.locator('[data-lf-tab="people"]').click();
        await page.locator('.dth-empty').waitFor();
        await shot(language + '-' + width + '-empty-people');
        assert.deepEqual(errors, []);
        console.log('LF-UX-01 passed', language, width);
    } finally {
        await browser.close();
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
