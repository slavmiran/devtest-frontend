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

const days = [];
for (let i = 14; i >= 1; i--) {
    const d = new Date(Date.UTC(2026, 11, 25 - i));
    days.push({day: d.toISOString().slice(0, 10), installs: (i % 4) + 1, reviews: i % 3});
}

const analyticsRich = {
    source: 'devtesthub_live', is_demo: false, model_version: 'live-health-v3',
    as_of: '2026-12-25T00:00:00Z', timezone: 'UTC',
    health_score: 74, health_status: 'watch', coverage_percent: 85,
    calibration_status: 'stable',
    components: [
        {code: 'install_momentum', weight: 20, points: 100, available: true, reason: null},
        {code: 'retention_d7', weight: 30, points: 76.5, available: true, reason: null},
        {code: 'review_momentum', weight: 15, points: null, available: false, reason: 'insufficient_review_history'},
        {code: 'source_balance', weight: 15, points: 80, available: true, reason: null},
        {code: 'freshness', weight: 20, points: 100, available: true, reason: null}
    ],
    action_summary: {status: 'attention', signals: [{code: 'SOURCE_IMBALANCE', channel: 'link', percent: 68}]},
    window: {previous_start: '2026-12-11', previous_end: '2026-12-17', current_start: '2026-12-18', current_end: '2026-12-24'},
    install_velocity: {
        total: 35, per_day: 2.6, trend_wma_percent: 4.2, count_7d: 18, count_28d: 52, per_day_28d: 1.9,
        wma_current: 2.8, wma_previous: 2.4, trend_available: true, trend_reason: null,
        source_counts: {link: 24, browser: 6, key: 3, unknown: 2},
        sources_breakdown: {link_percent: 68.6, browser_percent: 17.1, key_percent: 8.6, unknown_percent: 5.7},
        attributed_percent: 94.3, dominant_source_warning: false, source_sample_ready: true
    },
    retention: {
        avg_days: 11.4, observed_only_count: 1, early_uninstalls_count: 1, toxic_dropoffs_d1_d3: 0,
        d7: {percent: 76.5, eligible: 17, retained: 13},
        d14: {percent: 70.6, eligible: 17, retained: 12},
        d21: {percent: null, eligible: 0, retained: 0},
        d30: {percent: null, eligible: 0, retained: 0}
    },
    engagement: {
        available: true, score: 81, status: 'healthy', provisional: false,
        discipline_percent: 88, hours_since_last_report: 2, active_testers: 12, depth_score: 64
    },
    update_freshness: {days_since_update: 7, status: 'fresh'},
    reviews_health: {actual_reviews_count: 4, rating: 4.2, per_day: 0.3, trend_available: false},
    keywords: [{keyword: 'offline notes', installs: 3}],
    daily: days,
    risk_triggers: [
        {code: 'DOMINANT_SOURCE', status: 'ok'},
        {code: 'EARLY_UNINSTALL', status: 'warning'},
        {code: 'POLICY_CHECK', status: 'unknown'},
        {code: 'BOT_FARM_SHIELD', status: 'not_connected'}
    ],
    storefront: {country: 'RU', reference_country: 'RU', countries: {RU: {score: 4.3, ratings: 128, state: 'fresh'}}},
    history_import: {available: false, imported: {installs: 4, from_run_number: 2}},
    market: {
        model_version: 'live-market-v6', market_score: 414, coverage_percent: 90,
        today_installs_utc: 1,
        thermal: {B_t: 2.4, U_opt: 6, U_crit: 9, L_floor: 1, C_t: 3, T_t: 12, K_thermal: 1.02, cliff: false},
        thermal_week: days.slice(-7).map(row => ({day: row.day, C_t: row.installs, B_t: 2.4, U_opt: 6, U_crit: 9, L_floor: 1})),
        factors: [
            {code: 'install_momentum', weight: 20, score: 70, available: true},
            {code: 'retention_quality', weight: 25, score: 66, available: true},
            {code: 'rating_health', weight: 15, score: 72, available: true},
            {code: 'aso_source_diversity', weight: 15, score: 61, available: true},
            {code: 'release_freshness', weight: 10, score: 100, available: true},
            {code: 'user_engagement', weight: 15, score: 80, available: true}
        ],
        pace_signals: {below_floor: false, deficit_installs: 0, recovery_installs: 0}
    }
};

const analyticsEmpty = {
    ...analyticsRich,
    health_score: null, health_status: 'insufficient_data', coverage_percent: 0,
    components: analyticsRich.components.map(item => ({...item, points: null, available: false, reason: 'insufficient_install_history'})),
    action_summary: {status: 'collecting', signals: []},
    install_velocity: {...analyticsRich.install_velocity, total: 0, per_day: 0, count_7d: 0, count_28d: 0, trend_available: false, trend_reason: 'insufficient_history', source_counts: {link: 0, browser: 0, key: 0, unknown: 0}},
    daily: [],
    retention: {avg_days: null, d7: {percent: null, eligible: 0, retained: 0}, d14: {percent: null, eligible: 0, retained: 0}, d21: {percent: null, eligible: 0, retained: 0}, d30: {percent: null, eligible: 0, retained: 0}},
    market: {...analyticsRich.market, market_score: 120, thermal_week: []}
};

const live = (id, extra = {}) => Object.assign({
    app_id: id, name: id === 71 ? 'Habit Flow' : 'Notes Mini', phase: 'live', status: 'completed',
    is_visible: true, is_accepting_new_testers: true, feedback_new_count: 0,
    testers: [], live_activated_at: '2026-12-01T00:00:00Z', run_iteration: 2,
    play_store_raw: {score: 4.3, ratings: 128, updated: '2026-12-18'},
    play_store_reference_country: 'RU',
    live_project_control: {pool_available: 2450, reserved_bust: 180, admission_mode: 'request_only', queue_count: 0, parameters: {}, policy: {mode: 'free', paced: false}},
    live_campaign_rows: id === 71 ? [
        {id: 90, app_id: 71, kind: 'closed_bridge', status: 'active', revision: 1, total_slots: 14, free_occupied: 7, control_days: [1, 4, 7, 10, 14]},
        {id: 91, app_id: 71, kind: 'custom', status: 'active', revision: 1, definition: {allowed_sources: ['link', 'web', 'keywords'], volume: {limit_mode: 'unlimited', paced: false}}}
    ] : [],
    live_metrics: {
        source: 'devtesthub_live', market: {market_score: id === 71 ? 414 : 120, tier: id === 71 ? 3 : 5},
        health_score: id === 71 ? 74 : null, active_users: id === 71 ? 12 : 0,
        installs: {total: id === 71 ? 35 : 0, daily_7d: id === 71 ? [1, 2, 1, 3, 2, 5, 4] : null, per_day: id === 71 ? 2.6 : 0, wma_current: 2.8, per_day_28d: 1.9, count_28d: 52},
        avg_retention_days: id === 71 ? 11.4 : null, today_installs_utc: id === 71 ? 1 : 0,
        history_import: id === 71 ? {available: false, imported: {installs: 4}} : {available: true, imported: null}
    }
}, extra);

(async () => {
    const browser = await chromium.launch({channel: 'chrome'});
    try {
        const page = await browser.newPage({viewport: {width, height: 860}, colorScheme: 'dark', reducedMotion: 'reduce'});
        const errors = [];
        page.on('pageerror', error => errors.push(error.stack || error.message));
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
            if (p.endsWith('/campaigns')) return route.fulfill({json: {status: 'success', campaigns: [
                {id: 90, app_id: 71, kind: 'closed_bridge', status: 'active', revision: 1, total_slots: 14, free_occupied: 7, overlimit_cost: 10, control_days: [1, 4, 7, 10, 14], additional_reports: []}
            ], project_control: {pool_available: 2450, reserved_bust: 180, admission_mode: 'request_only', queue_count: 0, parameters: {}, policy: {mode: 'free', paced: false}}, pace: {mode: 'free', accepting: true}}});
            if (p.endsWith('/live-metrics/analytics')) {
                const empty = p.includes('/apps/72/');
                return route.fulfill({json: {status: 'success', analytics: empty ? analyticsEmpty : analyticsRich}});
            }
            if (p.endsWith('/play-store-data')) return route.fulfill({json: {play_store_raw: {score: 4.3, ratings: 128, updated: '2026-12-18', version: '2.4.1'}, play_store_synced_at: '2026-12-24T14:10:00Z', storefront: analyticsRich.storefront, data_safety: {filled: true}}});
            if (p.endsWith('/search-intelligence/summary')) return route.fulfill({json: {status: 'success', mode: 'sandbox', tracked_count: 6, observed_count: 4, measured_count: 4, items: [
                {query: 'offline notes', country: 'RU', language: 'ru', position: 14, quality: 'observed', source_mode: 'live', measured_at: '2026-12-24T14:10:00Z'},
                {query: 'quick notepad', country: 'RU', language: 'ru', position: null, quality: 'observed', observed_depth: 50, source_mode: 'live', measured_at: '2026-12-24T14:10:00Z'},
                {query: 'note tags', country: 'RU', language: 'ru', position: null, quality: 'partial', source_mode: 'live', measured_at: '2026-12-24T14:10:00Z'}
            ]}});
            if (p.endsWith('/search-intelligence/workspace')) return route.fulfill({json: {
                package: 'dev.test.keep', mode: 'sandbox', reports: [{
                    period_start: '2026-12-10', period_end: '2026-12-20', row_count: 3, imported_at: '2026-12-21T00:00:00Z',
                    rows: [
                        {day: '2026-12-18', visitors: 20, acquisitions: 8, conversion: 0.4, clicks: 12, impressions: 90},
                        {day: '2026-12-19', visitors: 22, acquisitions: 9, conversion: 0.41, clicks: 13, impressions: 95},
                        {day: '2026-12-20', visitors: 18, acquisitions: 7, conversion: 0.39, clicks: 11, impressions: 88}
                    ]
                }],
                cloud: {available: true, connected: false, last_success_at: null}, history: [], live_history: []
            }});
            if (p.endsWith('/live-results/summary')) return route.fulfill({json: {status: 'success', summary: {pending: {total: 0, in_scope: 0, previous_period: 0}, feedback: {bugs: {total: 0, pending: 0}, ideas: {total: 0, pending: 0}, impressions: {total: 0, pending: 0}, reviews_legacy: {total: 0, pending: 0}}, scenarios: {accepted: 0, pending: 0, total: 0}, reports: {total: 0, with_comments: 0, with_video: 0, first_text_proof_id: 0, first_video_proof_id: 0}, coverage: {models_count: 0, android_versions_count: 0, countries_count: 0, screenshots_count: 0}, archive: {has_closed_history: false, closed_reports_count: 0, closed_feedback_count: 0, closed_reviews_count: 0}, meta: {scope: 'live', current_run: 1, has_multiple_runs: false}}}});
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
        await page.locator('[data-lf-tab="growth"]').click();
        await page.locator('.lf-growth-ws').waitFor();
        await page.locator('[data-lf-action="gr-pulse"]').waitFor();
        assert.equal(await page.locator('[data-lf-action="gr-source-dth"]').getAttribute('aria-pressed'), 'true');
        assert.equal(await page.locator('text=DAU Google Play').count(), 0);
        await shot(language + '-' + width + '-growth-home');
        await page.locator('[data-lf-action="gr-metric-pace"]').click();
        await page.locator('[data-lf-action="gr-toggle-details"]').click();
        await page.locator('[data-lf-action="gr-pulse"]').click();
        await page.locator('[data-lf-action="gr-period-14"]').waitFor();
        await page.locator('[data-lf-action="gr-period-28"]').click();
        await page.locator('.lf-growth-ws', {hasText: language === 'en' ? '28/30-day daily series' : '28/30 дней'}).waitFor();
        assert.equal(await page.locator('[data-lf-tab]').count(), 0);
        assert.match(await page.locator('.dth-context .dth-back').innerText(), language === 'en' ? /Growth/ : /Развитие/);
        await page.locator('.dth-context [data-lf-action="gr-compare"]').waitFor();
        await shot(language + '-' + width + '-growth-pulse');
        await page.locator('.dth-context .dth-back').click();
        await page.locator('[data-lf-tab="growth"][aria-pressed="true"]').waitFor();
        await page.locator('[data-lf-action="gr-retention"]').click();
        await page.locator('.lf-growth-ws .dth-tile').first().waitFor();
        assert.match(await page.locator('.lf-growth-ws .dth-tile').first().innerText(), /13\s*\/\s*17/);
        await shot(language + '-' + width + '-growth-retention');
        await page.evaluate(() => window.LFProjectSpace.back());
        await page.locator('[data-lf-action="gr-indexes"]').click();
        await page.locator('.lf-growth-ws').getByText('live-health-v3', {exact: true}).waitFor();
        await page.locator('.lf-growth-ws').getByText('live-market-v6', {exact: true}).waitFor();
        await shot(language + '-' + width + '-growth-indexes');
        await page.evaluate(() => window.LFProjectSpace.back());
        await page.locator('[data-lf-action="gr-pace"]').click();
        await page.locator('.lf-growth-ws').getByText('K_thermal', {exact: true}).waitFor();
        await shot(language + '-' + width + '-growth-pace');
        await page.evaluate(() => window.LFProjectSpace.back());
        await page.locator('[data-lf-action="gr-search"]').click();
        await page.locator('[data-lf-action="search"]').waitFor();
        await shot(language + '-' + width + '-growth-search');
        await page.evaluate(() => window.LFProjectSpace.back());
        await page.locator('[data-lf-action="gr-play"]').click();
        await page.locator('[data-lf-action="passport"]').waitFor();
        await page.locator('[data-lf-action="gr-play-console"]').click();
        await page.locator('.lf-growth-ws').getByText(language === 'en' ? 'Acquisitions' : 'Привлечения', {exact: true}).waitFor();
        assert.equal(await page.locator('.lf-growth-ws').getByText(language === 'en' ? 'Uninstalls' : 'Удаления', {exact: true}).count(), 0);
        await shot(language + '-' + width + '-growth-play');
        await page.evaluate(() => window.LFProjectSpace.back());
        await page.locator('[data-lf-action="gr-source-compare"]').click();
        await page.locator('.lf-growth-ws .dth-note', {hasText: language === 'en' ? 'never summed' : 'не суммируются'}).waitFor();
        await shot(language + '-' + width + '-growth-compare');
        await page.evaluate(() => window.LFProjectSpace.back());
        await page.locator('[data-lf-action="gr-signals"]').click();
        await page.locator('.lf-growth-ws').getByText('SOURCE_IMBALANCE').waitFor();
        await shot(language + '-' + width + '-growth-signals');
        await page.evaluate(() => window.LFProjectSpace.back());
        await page.locator('[data-lf-action="switch-project"]').click();
        await page.locator('[data-lf-pick="72"]').click();
        await page.locator('[data-lf-tab="growth"]').click();
        await page.locator('.dth-empty').waitFor();
        await page.locator('[data-lf-action="history-import"]').waitFor();
        await shot(language + '-' + width + '-growth-empty');
        assert.deepEqual(errors, []);
        console.log('LF-UX-03 passed', language, width);
    } finally {
        await browser.close();
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
