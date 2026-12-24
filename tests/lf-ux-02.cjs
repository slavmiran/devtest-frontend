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

const live = (id, extra = {}) => Object.assign({
    app_id: id, name: id === 71 ? 'Habit Flow' : 'Notes Mini', phase: 'live', status: 'completed',
    is_visible: true, is_accepting_new_testers: true, feedback_new_count: id === 71 ? 2 : 0,
    testers: id === 71 ? [{tester_id: 12, progress_id: 102, username: 'mira_dev', join_type: 'live_contract', testing_days: 9, is_live_tester: true, progress_status: 'active'}] : [],
    live_activated_at: '2026-12-01T00:00:00Z', run_iteration: 1,
    live_metrics: {source: 'devtesthub_live', market: {market_score: id === 71 ? 742 : 120}, health_score: id === 71 ? 81 : null, active_users: id === 71 ? 4 : 0,
        installs: {total: 18, daily_7d: id === 71 ? [1, 2, 1, 3, 2, 5, 4] : null}, avg_retention_days: 9}
}, extra);

const feedback = [
    {id: 501, app_id: 71, tester_id: 12, tester_username: 'mira_dev', type: 'bug', status: 'pending', message_text: 'Duplicate note after offline edit', created_at: '2026-12-24T14:20:00Z', run_iteration: 1, media_urls: ['x'], device_info_public_line: 'Pixel 7 · Android 14'},
    {id: 502, app_id: 71, tester_id: 12, tester_username: 'alex_qa', type: 'idea', status: 'accepted', message_text: 'Swipe archive', created_at: '2026-12-23T10:00:00Z', run_iteration: 1},
    {id: 503, app_id: 71, tester_id: 12, tester_username: 'k_testing', type: 'scenario', status: 'pending', message_text: 'Offline note scenario', created_at: '2026-12-24T11:40:00Z', run_iteration: 1}
];

(async () => {
    const browser = await chromium.launch({channel: 'chrome'});
    try {
        const page = await browser.newPage({viewport: {width, height: 860}, colorScheme: 'dark', reducedMotion: 'reduce'});
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        const projects = [live(71), live(72)];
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
            if (p.endsWith('/campaigns')) return route.fulfill({json: {status: 'success', campaigns: [{id: 90, app_id: 71, kind: 'closed_bridge', status: 'active', revision: 1, total_slots: 14, free_occupied: 7, overlimit_cost: 10, control_days: [1, 4, 7, 10, 14], additional_reports: []}], project_control: {pool_available: 2450, reserved_bust: 180, admission_mode: 'request_only', queue_count: 0, parameters: {}, policy: {mode: 'free'}}, pace: {mode: 'free', accepting: true}}});
            if (p.endsWith('/live-results/summary')) {
                const empty = url.search.includes('scope=') && projects[0] && false;
                const appEmpty = p.includes('/apps/72/');
                return route.fulfill({json: {status: 'success', summary: appEmpty
                    ? {pending: {total: 0, in_scope: 0, previous_period: 0}, feedback: {bugs: {total: 0, pending: 0}, ideas: {total: 0, pending: 0}, impressions: {total: 0, pending: 0}, reviews_legacy: {total: 0, pending: 0}}, scenarios: {accepted: 0, pending: 0, total: 0}, reports: {total: 0, with_comments: 0, with_video: 0, first_text_proof_id: 0, first_video_proof_id: 0}, coverage: {models_count: 0, android_versions_count: 0, countries_count: 0, screenshots_count: 0}, archive: {has_closed_history: false, closed_reports_count: 0, closed_feedback_count: 0, closed_reviews_count: 0}, meta: {scope: 'live', current_run: 1, has_multiple_runs: false}}
                    : {pending: {total: 2, in_scope: 2, previous_period: 0}, feedback: {bugs: {total: 1, pending: 1}, ideas: {total: 1, pending: 0}, impressions: {total: 0, pending: 0}, reviews_legacy: {total: 0, pending: 0}}, scenarios: {accepted: 0, pending: 1, total: 1}, reports: {total: 3, with_comments: 1, with_video: 0, first_text_proof_id: 9, first_video_proof_id: 0}, coverage: {models_count: 2, android_versions_count: 1, countries_count: 1, screenshots_count: 4}, archive: {has_closed_history: true, closed_reports_count: 2, closed_feedback_count: 1, closed_reviews_count: 0}, meta: {scope: 'live', current_run: 1, has_multiple_runs: false}}}});
            }
            if (p.endsWith('/feedback')) return route.fulfill({json: {status: 'success', feedback: p.includes('/projects/72/') ? [] : feedback}});
            if (p.includes('/testing-control/testers')) return route.fulfill({json: {status: 'success', items: []}});
            if (p.startsWith('/api/')) return route.fulfill({json: {status: 'success', items: [], feedback: []}});
            const file = path.resolve(root, '.' + (p === '/' ? '/index.html' : decodeURIComponent(p)));
            const types = {'.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript'};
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
        await page.locator('[data-lf-tab="results"]').click();
        await page.locator('.lf-results-ws').waitFor();
        await page.locator('[data-lf-action="res-queue"]').waitFor();
        assert.equal(await page.locator('[data-lf-action="res-list-bug"]').count() > 0, true);
        await shot(language + '-' + width + '-results-attention');
        await page.locator('.dth-item[data-lf-action="res-list-bug"]').click();
        await page.locator('[data-lf-action="res-open-501"]').waitFor();
        assert.equal(await page.locator('[data-lf-tab]').count(), 0);
        assert.match(await page.locator('.dth-context .dth-back').innerText(), language === 'en' ? /Results/ : /Результаты/);
        await page.locator('.dth-context [data-lf-action="res-queue"]').waitFor();
        await shot(language + '-' + width + '-results-list');
        await page.locator('[data-lf-action="res-open-501"]').click();
        await page.locator('[data-lf-action="res-accept-501"]').waitFor();
        assert.match(await page.locator('.dth-context .dth-back').innerText(), language === 'en' ? /Back to list/ : /Назад к списку/);
        await shot(language + '-' + width + '-results-detail');
        await page.evaluate(() => window.LFProjectSpace.back());
        await page.locator('[data-lf-action="res-open-501"]').waitFor();
        await page.evaluate(() => window.LFProjectSpace.back());
        await page.locator('[data-lf-action="res-queue"]').click();
        await page.locator('[data-lf-action="res-queue-next"]').waitFor();
        await page.locator('[data-lf-action="res-defer"]').click();
        await shot(language + '-' + width + '-results-queue');
        while (await page.locator('.dth-context').count()) await page.evaluate(() => window.LFProjectSpace.back());
        await page.locator('[data-lf-action="switch-project"]').click();
        await page.locator('[data-lf-pick="72"]').click();
        await page.locator('[data-lf-tab="results"]').click();
        await page.locator('.dth-empty').waitFor();
        await shot(language + '-' + width + '-results-empty');
        assert.deepEqual(errors, []);
        console.log('LF-UX-02 passed', language, width);
    } finally {
        await browser.close();
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
