/* LF-UX-IMPLEMENTATION-03: Growth & Intelligence workspace.
   Displays existing analytics, Search Workspace, Passport and Console contracts.
   Does not recompute Health Index, MarketScore or thermal formulas. */
(function () {
    'use strict';

    const ANALYTICS_TTL = 60000;
    const PLAY_TTL = 60000;
    const WORKSPACE_TTL = 60000;
    const analyticsCache = new Map();
    const analyticsAt = new Map();
    const analyticsErr = new Map();
    const analyticsInflight = new Map();
    const playCache = new Map();
    const playAt = new Map();
    const playErr = new Map();
    const playInflight = new Map();
    const workspaceCache = new Map();
    const workspaceAt = new Map();
    const workspaceErr = new Map();
    const workspaceInflight = new Map();
    const ui = new Map();

    const HEALTH_REASONS = {
        insufficient_install_history: 'grReasonInstalls',
        immature_cohort: 'grReasonCohort',
        insufficient_review_history: 'grReasonReviews',
        incomplete_attribution_or_small_sample: 'grReasonSources',
        missing_update_date: 'grReasonFreshness'
    };
    const SIGNAL_COPY = {
        INSTALL_TREND_DOWN: 'pulseInstallDown', REVIEW_TREND_DOWN: 'pulseReviewDown',
        EARLY_DROPOFFS: 'pulseEarlySignal', ACTIVE_SLOTS_LOW: 'pulseActiveLow',
        SOURCE_IMBALANCE: 'pulseImbalance', SOURCE_CONCENTRATION: 'pulseConcentration',
        UPDATE_AGING: 'pulseUpdateAging', UPDATE_STALE: 'pulseUpdateStale',
        ENGAGEMENT_DISCIPLINE_LOW: 'pulseReportsLow', ENGAGEMENT_STALE_REPORT: 'pulseReportsStale',
        ENGAGEMENT_IDLE: 'pulseIdle', ENGAGEMENT_DEPTH_LOW: 'pulseDepthLow'
    };
    const CHANNELS = {key: 'pulseKey', link: 'pulseLink', browser: 'pulseBrowser', unknown: 'pulseUnknownSource'};

    function t(key, vars) { return String(window.t(key, vars || {}, window.lang || 'ru')); }
    function e(value) { return window.DthLive ? window.DthLive.escape(value) : String(value ?? ''); }
    function number(value, digits) {
        if (value == null || value === '' || !Number.isFinite(Number(value))) return '—';
        return new Intl.NumberFormat(window.lang === 'en' ? 'en' : 'ru', {
            maximumFractionDigits: digits == null ? 1 : digits
        }).format(Number(value));
    }
    function icon(name) { return window.LFProjectSpace?.icon ? window.LFProjectSpace.icon(name) : ''; }
    function auth() {
        return (typeof getTelegramInitDataRaw === 'function' ? getTelegramInitDataRaw() : '') ||
            window.Telegram?.WebApp?.initData || '';
    }
    function apiBase() { return String(window.API_BASE || '/api').replace(/\/$/, ''); }
    function notify(appId) {
        try { window.dispatchEvent(new CustomEvent('live-growth:updated', {detail: {appId: Number(appId)}})); } catch (_) {}
    }
    function stateOf(appId) {
        const id = Number(appId);
        if (!ui.has(id)) {
            ui.set(id, {
                view: 'home', source: 'dth', metric: 'installs', period: 7,
                playTab: 'card', details: false, scroll: 0
            });
        }
        return ui.get(id);
    }
    function projectOf(appId) {
        return (window.myProjects || []).find(p => Number(p.id || p.app_id) === Number(appId)) || {id: appId, app_id: appId};
    }
    function clearClosed(appId) {
        const id = Number(appId);
        analyticsCache.delete(id); analyticsAt.delete(id);
        playCache.delete(id); playAt.delete(id);
        workspaceCache.delete(id); workspaceAt.delete(id);
    }
    function accessDenied(status) { return [401, 403, 404].includes(status); }

    function ensureAnalytics(appId, force) {
        const id = Number(appId);
        if (!id) return {loading: false, error: 'unavailable', data: null};
        if (analyticsInflight.has(id) && !force) {
            return {loading: !analyticsCache.has(id), error: analyticsErr.get(id) || null, data: analyticsCache.get(id) || null};
        }
        if (!force && analyticsCache.has(id) && Date.now() - (analyticsAt.get(id) || 0) < ANALYTICS_TTL) {
            return {loading: false, error: null, data: analyticsCache.get(id)};
        }
        const signed = auth();
        if (!signed) return {loading: false, error: 'no_access', data: analyticsCache.get(id) || null};
        const controller = new AbortController();
        analyticsInflight.set(id, controller);
        analyticsErr.delete(id);
        fetch(apiBase() + '/apps/' + id + '/live-metrics/analytics?init_data=' + encodeURIComponent(signed), {
            cache: 'no-store', signal: controller.signal
        }).then(async response => {
            const payload = await response.json().catch(() => ({}));
            if (accessDenied(response.status)) {
                clearClosed(id);
                analyticsErr.set(id, 'no_access');
                return;
            }
            const data = payload.analytics;
            if (!response.ok || !data || data.source !== 'devtesthub_live' || data.is_demo !== false) {
                throw new Error('unavailable');
            }
            analyticsCache.set(id, data);
            analyticsAt.set(id, Date.now());
        }).catch(err => {
            if (err.name !== 'AbortError') analyticsErr.set(id, 'unavailable');
        }).finally(() => {
            if (analyticsInflight.get(id) === controller) analyticsInflight.delete(id);
            notify(id);
        });
        return {loading: !analyticsCache.has(id), error: analyticsErr.get(id) || null, data: analyticsCache.get(id) || null};
    }

    function ensurePlay(appId, force) {
        const id = Number(appId);
        if (!id) return {loading: false, error: 'unavailable', data: null};
        if (playInflight.has(id) && !force) {
            return {loading: !playCache.has(id), error: playErr.get(id) || null, data: playCache.get(id) || null};
        }
        if (!force && playCache.has(id) && Date.now() - (playAt.get(id) || 0) < PLAY_TTL) {
            return {loading: false, error: null, data: playCache.get(id)};
        }
        const signed = auth();
        if (!signed) return {loading: false, error: 'no_access', data: playCache.get(id) || null};
        playInflight.set(id, true);
        playErr.delete(id);
        fetch(apiBase() + '/apps/' + id + '/play-store-data?init_data=' + encodeURIComponent(signed), {cache: 'no-store'})
            .then(async response => {
                const payload = await response.json().catch(() => ({}));
                if (accessDenied(response.status)) {
                    playCache.delete(id); playAt.delete(id);
                    playErr.set(id, 'no_access');
                    return;
                }
                if (!response.ok) throw new Error('unavailable');
                playCache.set(id, payload);
                playAt.set(id, Date.now());
            }).catch(() => playErr.set(id, 'unavailable'))
            .finally(() => { playInflight.delete(id); notify(id); });
        return {loading: !playCache.has(id), error: playErr.get(id) || null, data: playCache.get(id) || null};
    }

    function ensureWorkspace(appId, force) {
        const id = Number(appId);
        if (!id) return {loading: false, error: 'unavailable', data: null};
        if (workspaceInflight.has(id) && !force) {
            return {loading: !workspaceCache.has(id), error: workspaceErr.get(id) || null, data: workspaceCache.get(id) || null};
        }
        if (!force && workspaceCache.has(id) && Date.now() - (workspaceAt.get(id) || 0) < WORKSPACE_TTL) {
            return {loading: false, error: null, data: workspaceCache.get(id)};
        }
        const signed = auth();
        if (!signed) return {loading: false, error: 'no_access', data: workspaceCache.get(id) || null};
        workspaceInflight.set(id, true);
        workspaceErr.delete(id);
        fetch(apiBase() + '/apps/' + id + '/search-intelligence/workspace', {
            method: 'POST', cache: 'no-store',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({init_data: signed})
        }).then(async response => {
            const payload = await response.json().catch(() => ({}));
            if (accessDenied(response.status)) {
                workspaceCache.delete(id); workspaceAt.delete(id);
                workspaceErr.set(id, 'no_access');
                return;
            }
            if (response.status === 404) {
                workspaceCache.set(id, {unavailable: true, reports: [], cloud: {available: false, connected: false}});
                workspaceAt.set(id, Date.now());
                return;
            }
            if (!response.ok) throw new Error('unavailable');
            workspaceCache.set(id, payload);
            workspaceAt.set(id, Date.now());
        }).catch(() => workspaceErr.set(id, 'unavailable'))
            .finally(() => { workspaceInflight.delete(id); notify(id); });
        return {loading: !workspaceCache.has(id), error: workspaceErr.get(id) || null, data: workspaceCache.get(id) || null};
    }

    function dailySeries(analytics, project) {
        const rows = Array.isArray(analytics?.daily) ? analytics.daily : [];
        if (rows.length) return rows.map(row => ({day: row.day, installs: Number(row.installs) || 0, reviews: Number(row.reviews) || 0}));
        const week = project.live_metrics?.installs?.daily_7d;
        if (Array.isArray(week) && week.length === 7) {
            return week.map((n, i) => ({day: '', installs: Number(n) || 0, reviews: 0, index: i}));
        }
        return [];
    }
    function slicePeriod(series, days) {
        if (!series.length) return [];
        if (days >= series.length) return series.slice();
        return series.slice(-days);
    }
    function seriesValues(series) { return series.map(row => row.installs); }
    function hasHistory(project, analytics) {
        const total = Number(analytics?.install_velocity?.total ?? project.live_metrics?.installs?.total ?? 0);
        return total > 0 || (Array.isArray(project.live_metrics?.installs?.daily_7d) && project.live_metrics.installs.daily_7d.some(n => n > 0));
    }
    function rowBtn(action, glyph, title, hint) {
        return '<button type="button" class="dth-row" data-lf-action="' + action + '"><span>' +
            (glyph ? icon(glyph) + ' ' : '') + e(title) +
            (hint ? '<small class="dth-note"> · ' + e(hint) + '</small>' : '') +
            '</span>' + icon('chev') + '</button>';
    }
    function kv(label, value) {
        return '<div class="dth-row"><span>' + e(label) + '</span><strong>' + e(value) + '</strong></div>';
    }
    function sourceBar(counts, total) {
        if (!total) return '';
        const parts = [
            ['link', counts.link || 0, 'is-link'],
            ['browser', counts.browser || 0, 'is-web'],
            ['key', counts.key || 0, 'is-key'],
            ['unknown', counts.unknown || 0, 'is-unknown']
        ];
        return '<div class="dth-source-bar" aria-hidden="true">' + parts.map(([, n, cls]) =>
            '<i class="' + cls + '" style="flex-grow:' + n + '"></i>').join('') + '</div>';
    }
    function plannedChannels(project) {
        const main = (project.live_campaign_rows || []).find(r => r.kind === 'custom' && !r.parent_campaign_id);
        const allowed = main?.definition?.allowed_sources || (main?.definition?.source ? [main.definition.source] : []);
        return Array.isArray(allowed) ? allowed : [];
    }
    function tierOf(score, project) {
        const stored = project.live_metrics?.market?.tier;
        if (stored >= 1 && stored <= 5) return stored;
        if (score == null || !Number.isFinite(Number(score))) return null;
        const bin = Math.min(19, Math.max(0, Math.floor(Number(score) / 50)));
        return 5 - Math.floor(bin / 4);
    }
    function consoleMetricSum(report, key) {
        const rows = Array.isArray(report?.rows) ? report.rows : [];
        if (!rows.length) return null;
        let sum = 0, seen = false;
        rows.forEach(row => {
            if (row[key] == null || row[key] === '') return;
            const n = Number(row[key]);
            if (!Number.isFinite(n)) return;
            seen = true;
            sum += n;
        });
        return seen ? sum : null;
    }
    function consoleMetricAvg(report, key) {
        const rows = Array.isArray(report?.rows) ? report.rows : [];
        const values = rows.map(row => Number(row[key])).filter(n => Number.isFinite(n));
        if (!values.length) return null;
        return values.reduce((a, b) => a + b, 0) / values.length;
    }
    function consoleDaily(report) {
        const rows = Array.isArray(report?.rows) ? report.rows : [];
        const count = Number(report?.row_count || rows.length);
        if (!rows.length || count > rows.length) return null;
        const byDay = new Map();
        rows.forEach(row => {
            const day = row.day || row.date;
            if (!day || row.acquisitions == null) return;
            byDay.set(day, (byDay.get(day) || 0) + Number(row.acquisitions || 0));
        });
        if (byDay.size < 2) return null;
        return [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([day, value]) => ({day, value}));
    }
    function overlapDays(dth, consoleSeries) {
        if (!dth.length || !consoleSeries) return [];
        const set = new Set(consoleSeries.map(row => row.day));
        return dth.filter(row => row.day && set.has(row.day)).map(row => row.day);
    }

    function renderHome(project, analyticsState) {
        const id = Number(project.id || project.app_id);
        const st = stateOf(id);
        const analytics = analyticsState.data;
        const metrics = project.live_metrics || {};
        const search = window.LiveSearchIntelligence?.ensureSummary ? window.LiveSearchIntelligence.ensureSummary(id) : {data: null};
        const hist = metrics.history_import || analytics?.history_import;
        const pendingHist = !!(hist?.available && !hist?.imported);
        const signals = analytics?.action_summary?.signals || [];
        const sourceBarHtml = '<div class="dth-seg" role="tablist">' +
            [['dth', 'grSourceDth'], ['gp', 'grSourcePlay'], ['compare', 'grSourceCompare']].map(([key, label]) =>
                '<button type="button" data-lf-action="gr-source-' + key + '" aria-pressed="' + (st.source === key) + '">' + e(t(label)) + '</button>'
            ).join('') + '</div>';

        if (analyticsState.error === 'no_access') {
            return '<section class="dth-workspace lf-growth-ws"><p class="dth-note">' + e(t('pulseNoAccess')) + '</p></section>';
        }
        if (analyticsState.loading && !analytics && !metrics.installs) {
            return '<section class="dth-workspace lf-growth-ws"><p class="dth-note">' + e(t('pulseLoading')) + '</p></section>';
        }
        if (analyticsState.error && !analytics && !metrics.installs) {
            return '<section class="dth-workspace lf-growth-ws"><p class="dth-note">' + e(t('pulseError')) + '</p>' +
                '<button type="button" class="dth-secondary" data-lf-action="gr-retry">' + e(t('pulseRetry')) + '</button></section>';
        }

        const empty = !hasHistory(project, analytics);
        const status = empty
            ? ''
            : signals.length
                ? '<div class="dth-unknown"><span>' + e(t('grSignalsPresent', {n: number(signals.length, 0)})) + '</span></div>'
                : '<div class="dth-calm"><span>' + icon('check') + ' ' + e(t('grCalm')) + '</span></div>';

        let widget = '';
        if (st.source === 'gp') widget = renderPlayHome(project, analytics);
        else if (st.source === 'compare') widget = renderComparePreview(project, analytics);
        else widget = empty ? renderEmpty() : renderDthWidget(project, analytics, st);

        const retentionHint = metrics.avg_retention_days != null
            ? t('grRetentionHint', {n: number(metrics.avg_retention_days)})
            : t('grRetentionCollecting');
        const searchHint = search.data?.tracked_count
            ? t('grSearchHint', {n: number(search.data.tracked_count, 0)})
            : t('grSearchEmpty');
        const health = analytics?.health_score ?? metrics.health_score;
        const market = analytics?.market?.market_score ?? metrics.market?.market_score ?? project.live_market_score?.market_score;

        return '<section class="dth-workspace lf-growth-ws">' + status + sourceBarHtml + widget +
            (empty ? renderStartNow() : '') +
            '<section class="dth-rows">' +
            rowBtn('gr-retention', 'clock', t('grRetentionTitle'), retentionHint) +
            rowBtn('gr-pace', 'activity', t('grPaceTitle'), t('grPaceHint')) +
            rowBtn('gr-indexes', 'chart', t('grIndexesTitle'), t('grIndexesHint', {
                h: health == null ? '—' : number(health, 0),
                m: market == null ? '—' : number(market, 0)
            })) +
            '</section>' +
            '<h2 class="dth-kicker">' + e(t('grResearchGroup')) + '</h2>' +
            '<section class="dth-rows">' +
            rowBtn('gr-search', 'search', t('grSearchTitle'), searchHint) +
            rowBtn('gr-play', 'store', t('grPlayTitle'), t('grPlayHint')) +
            '</section>' +
            '<button type="button" class="dth-row dth-card" data-lf-action="gr-signals"><span>' + e(t('grSignalsTitle')) +
            '<small class="dth-note"> · ' + e(signals.length ? t('grSignalsCount', {n: number(signals.length, 0)}) : t('grSignalsNone')) +
            '</small></span>' + icon('chev') + '</button>' +
            (pendingHist ? rowBtn('history-import', 'clock', t('lfoHistoryEntry'), t('lfoHistoryEntryDesc')) : '') +
            (hist?.imported ? '<p class="dth-note">' + e(t('grHistoryImported')) + '</p>' : '') +
            '<button type="button" class="lf-link" data-lf-action="gr-learn">' + e(t('pulseLearnFull')) + '</button>' +
            '<details class="lf-future-group"><summary><span>' + e(t('grFutureGroup')) + '</span>' + icon('down') + '</summary>' +
            '<p class="dth-note">' + e(t('grFutureNote')) + '</p></details>' +
            '</section>';
    }

    function renderEmpty() {
        return '<section class="dth-card dth-empty">' + icon('chart') +
            '<h2 class="dth-h2">' + e(t('grEmptyTitle')) + '</h2><p>' + e(t('grEmptyBody')) + '</p></section>';
    }
    function renderStartNow() {
        return '<h2 class="dth-kicker">' + e(t('grStartNow')) + '</h2><section class="dth-rows">' +
            rowBtn('gr-search', 'search', t('grStartSearch'), t('grStartSearchHint')) +
            rowBtn('gr-play-console', 'store', t('grStartConsole'), t('grStartConsoleHint')) +
            '</section>';
    }

    function renderDthWidget(project, analytics, st) {
        const series = dailySeries(analytics, project);
        const period = st.period === 14 ? 14 : 7;
        const slice = slicePeriod(series, period);
        const values = seriesValues(slice);
        const vel = analytics?.install_velocity || project.live_metrics?.installs || {};
        const metric = st.metric;
        let value = '—', hint = t('dthInstallsHint'), delta = '';
        if (metric === 'slots') {
            value = number(analytics?.engagement?.active_testers ?? project.live_metrics?.active_users, 0);
            hint = t('dthSlotsHint');
        } else if (metric === 'pace') {
            value = vel.per_day == null ? '—' : number(vel.per_day);
            hint = t('dthPaceHint');
            delta = vel.trend_available ? t('pulseWeekChange', {n: (vel.trend_wma_percent > 0 ? '+' : '') + number(vel.trend_wma_percent)}) : t('grTrendUnavailable');
        } else {
            const sum = values.length ? values.reduce((a, b) => a + b, 0) : vel.count_7d;
            value = sum == null ? '—' : number(sum, 0);
            hint = period === 14 ? t('grInstalls14') : t('dthInstallsHint');
            delta = vel.per_day == null ? '' : number(vel.per_day) + ' ' + t('ovPerDay');
        }
        const chart = metric === 'slots' || !values.length
            ? '<p class="dth-note">' + e(metric === 'slots' ? t('dthSlotsHint') : t('lfCollecting')) + '</p>'
            : window.DthLive.chart(values, t('lwsGraph', {values: values.join(', ')}));
        return '<section class="dth-card">' +
            '<div class="lf-between"><h2 class="dth-h2">' + e(t('ovDynamics')) + '</h2>' +
            '<button type="button" class="lf-link" data-lf-action="gr-pulse">' + e(t('grPulseTitle')) + '</button></div>' +
            '<div class="dth-seg">' +
            [['installs', 'dthMetricInstalls'], ['pace', 'dthMetricPace'], ['slots', 'dthMetricSlots']].map(([key, label]) =>
                '<button type="button" data-lf-action="gr-metric-' + key + '" aria-pressed="' + (metric === key) + '">' + e(t(label)) + '</button>'
            ).join('') + '</div>' +
            '<div class="lf-between"><div><span class="dth-metric-lg">' + e(value) + '</span><div class="dth-note">' + e(hint) + '</div></div>' +
            (delta ? '<span class="dth-metric-md">' + e(delta) + '</span>' : '') + '</div>' + chart +
            '<div class="lf-between"><span class="dth-note">' + e(t('grSourceLine', {n: period})) + '</span>' +
            '<button type="button" class="lf-link" data-lf-action="gr-toggle-details">' + e(st.details ? t('dthHideDetails') : t('dthShowDetails')) + '</button></div>' +
            (st.details ? '<div class="dth-rows">' +
                kv(t('grAvgPace'), vel.per_day == null ? '—' : number(vel.per_day) + ' ' + t('ovPerDay')) +
                kv(t('grWma'), vel.wma_current == null ? '—' : number(vel.wma_current, 2)) +
                kv(t('grV28'), vel.per_day_28d == null ? '—' : number(vel.per_day_28d)) +
                kv(t('dthMetricSlots'), number(project.live_metrics?.active_users, 0)) +
                kv(t('grTodayUtc'), number(analytics?.market?.today_installs_utc ?? project.live_metrics?.today_installs_utc, 0)) +
                '</div><p class="dth-note">' + e(t('dthNotDau')) + '</p>' : '') +
            '</section>';
    }

    function renderPlayHome(project, analytics) {
        const id = Number(project.id || project.app_id);
        const play = ensurePlay(id);
        const store = play.data?.storefront || analytics?.storefront || {};
        const country = store.reference_country || store.country || project.play_store_reference_country || '—';
        const snap = (store.countries || {})[country] || {};
        const score = snap.score ?? play.data?.play_store_raw?.score ?? project.play_store_raw?.score;
        const ratings = snap.ratings ?? play.data?.play_store_raw?.ratings ?? project.play_store_raw?.ratings;
        if (play.loading && !play.data) return '<section class="dth-card"><p class="dth-note">' + e(t('grPlayLoading')) + '</p></section>';
        if (play.error === 'no_access') return '<section class="dth-card"><p class="dth-note">' + e(t('pulseNoAccess')) + '</p></section>';
        return '<section class="dth-card">' +
            '<div class="lf-between"><h2 class="dth-h2">' + e(t('grPlayPublic')) + '</h2>' +
            '<button type="button" class="lf-link" data-lf-action="gr-play">' + e(t('dthMore')) + '</button></div>' +
            '<div class="dth-rows">' +
            kv(t('grPlayRating', {c: country}), score == null ? t('grNoData') : number(score)) +
            kv(t('grPlayRatings'), ratings == null ? t('grNoData') : number(ratings, 0)) +
            '</div><p class="dth-note">' + e(t('grPlayPublicNote')) + '</p></section>';
    }

    function renderComparePreview(project, analytics) {
        return '<section class="dth-card">' +
            '<div class="lf-between"><h2 class="dth-h2">' + e(t('grCompareTitle')) + '</h2>' +
            '<button type="button" class="lf-link" data-lf-action="gr-compare">' + e(t('dthMore')) + '</button></div>' +
            '<p class="dth-note">' + e(t('grCompareHint')) + '</p>' +
            '<button type="button" class="dth-secondary" data-lf-action="gr-compare">' + e(t('grCompareOpen')) + '</button></section>';
    }

    function renderPulse(project, analyticsState) {
        const analytics = analyticsState.data;
        const st = stateOf(project.id || project.app_id);
        if (analyticsState.loading && !analytics) return loadingView();
        if (analyticsState.error === 'no_access') return deniedView();
        if (!analytics) return errorView();
        const series = dailySeries(analytics, project);
        const period = st.period;
        const supported = period === 7 || period === 14;
        const slice = supported ? slicePeriod(series, period) : [];
        const values = seriesValues(slice);
        const vel = analytics.install_velocity || {};
        const counts = vel.source_counts || {};
        const total = Number(vel.total || 0);
        const planned = plannedChannels(project);
        return nestedHead(t('grPulseTitle')) +
            '<div class="dth-seg">' +
            [7, 14, 28].map(days =>
                '<button type="button" data-lf-action="gr-period-' + days + '" aria-pressed="' + (period === days) + '">' +
                e(t('grPeriodDays', {n: days})) + '</button>').join('') + '</div>' +
            '<section class="dth-card">' +
            (period === 28
                ? '<p class="dth-note">' + e(t('grPeriod28Limit')) + '</p>' +
                  kv(t('grCount28'), number(vel.count_28d, 0)) +
                  kv(t('grV28'), vel.per_day_28d == null ? '—' : number(vel.per_day_28d))
                : '<div class="lf-between"><div><span class="dth-metric-lg">' + number(values.reduce((a, b) => a + b, 0), 0) +
                  '</span><div class="dth-note">' + e(t('grObservedInstalls')) + '</div></div>' +
                  '<span class="dth-metric-md">' + (vel.per_day == null ? '—' : number(vel.per_day) + ' ' + t('ovPerDay')) + '</span></div>' +
                  (values.length ? window.DthLive.chart(values, t('grObservedInstalls')) : '<p class="dth-note">' + e(t('lfCollecting')) + '</p>')) +
            '<p class="dth-note">' + e(t('grSourceLine', {n: period === 28 ? 28 : period})) + '</p></section>' +
            '<section class="dth-card"><h2 class="dth-h2">' + e(t('grSourcesTitle')) + '</h2>' +
            '<p class="dth-note">' + e(t('grObservedFact')) + '</p>' + sourceBar(counts, total) +
            '<div class="dth-rows">' +
            kv(t('pulseLink'), number(counts.link || 0, 0)) +
            kv(t('pulseBrowser'), number(counts.browser || 0, 0)) +
            kv(t('pulseKey'), number(counts.key || 0, 0)) +
            kv(t('pulseUnknownSource'), number(counts.unknown || 0, 0)) +
            kv(t('grAttributed'), vel.attributed_percent == null ? '—' : number(vel.attributed_percent) + '%') +
            '</div>' +
            '<p class="dth-note">' + e(t('grPlannedFact')) + '</p>' +
            '<p class="dth-note">' + e(planned.length ? planned.map(code => t(CHANNELS[code === 'web' ? 'browser' : code === 'keywords' ? 'key' : code] || 'pulseUnknownSource')).join(' · ') : t('grPlannedNone')) + '</p>' +
            '<p class="dth-note">' + e(t('grSourcesLimit', {n: number(total, 0)})) + '</p></section>' +
            '<section class="dth-rows">' +
            kv(t('grWma'), vel.wma_current == null ? '—' : number(vel.wma_current, 2)) +
            kv(t('grV7'), vel.per_day == null ? '—' : number(vel.per_day)) +
            kv(t('grTrend'), vel.trend_available ? number(vel.trend_wma_percent) + '%' : t(vel.trend_reason === 'zero_baseline' ? 'grZeroBaseline' : 'grInsufficientHistory')) +
            kv(t('grKeywords28'), number((analytics.keywords || []).length, 0)) +
            kv(t('grFreshness'), analytics.update_freshness?.days_since_update == null ? t('grNoData') : t('lmReleaseAgo', {n: number(analytics.update_freshness.days_since_update, 0)})) +
            '</section>' +
            '<p class="dth-note">' + e(t('grFeedbackSecondary')) + '</p>' +
            '<button type="button" class="dth-secondary" data-lf-action="gr-full-pulse">' + e(t('grFullPulse')) + '</button>' +
            '<p class="dth-note">' + e(t('dthNotDau')) + '</p>';
    }

    function renderRetention(project, analyticsState) {
        const analytics = analyticsState.data;
        if (analyticsState.loading && !analytics) return loadingView();
        if (analyticsState.error === 'no_access') return deniedView();
        if (!analytics) return errorView();
        const ret = analytics.retention || {};
        const eng = analytics.engagement || {};
        const cohorts = [7, 14, 21, 30].map(day => {
            const row = ret['d' + day] || {};
            const ready = row.percent != null && row.eligible > 0;
            return '<div class="dth-cohort"><span>D' + day + '</span><strong>' +
                (ready ? number(row.retained, 0) + ' / ' + number(row.eligible, 0) : e(t('pulseNotReady'))) +
                '</strong></div>';
        }).join('');
        return nestedHead(t('grRetentionTitle')) +
            '<p class="dth-note">' + e(t('grRetentionLead')) + '</p>' +
            '<section class="dth-rows">' +
            kv(t('grAvgDuration'), ret.avg_days == null ? t('lmWaiting') : t('pulseAvgDays', {n: number(ret.avg_days)})) +
            kv(t('grKdDiscipline'), eng.discipline_percent == null ? t('lmNoCheckpoints') : number(eng.discipline_percent) + '%') +
            kv(t('grLastReport'), window.LiveMarketUI ? LiveMarketUI.report(eng) : t('lmNoReport')) +
            kv(t('grActualUsage'), t('grNoSdk')) +
            kv(t('grEngagement'), eng.score == null ? t('grNoData') : number(eng.score) + (eng.provisional ? ' · ' + t('lmProvisional') : '')) +
            kv(t('grDepth'), eng.depth_score == null ? '—' : number(eng.depth_score)) +
            '</section>' +
            '<h2 class="dth-kicker">' + e(t('grCohortsTitle')) + '</h2>' +
            '<section class="dth-card"><div class="dth-cohorts">' + cohorts + '</div>' +
            '<p class="dth-note">' + e(t('grCohortNote')) + '</p>' +
            (ret.early_uninstalls_count > 0 ? '<p class="dth-note">' + e(t('pulseEarly', {n: number(ret.early_uninstalls_count, 0)})) + '</p>' : '') +
            (ret.observed_only_count ? '<p class="dth-note">' + e(t('lhiRetentionLower')) + '</p>' : '') +
            '</section>';
    }

    function renderPace(project, analyticsState) {
        const analytics = analyticsState.data;
        if (analyticsState.loading && !analytics) return loadingView();
        if (analyticsState.error === 'no_access') return deniedView();
        if (!analytics) return errorView();
        const market = analytics.market || {};
        const thermal = market.thermal || {};
        const signals = market.pace_signals || {};
        const week = Array.isArray(market.thermal_week) ? market.thermal_week : [];
        const values = week.map(row => Number(row.C_t) || 0);
        return nestedHead(t('grPaceTitle')) +
            '<p class="dth-note">' + e(t('grThermalDisclaimer')) + '</p>' +
            '<section class="dth-card">' +
            (values.length ? window.DthLive.chart(values, t('grPaceTitle')) : '<p class="dth-note">' + e(t('pulseNoRhythm')) + '</p>') +
            '<div class="dth-rows">' +
            kv(t('grActualPace'), thermal.C_t == null ? '—' : number(thermal.C_t, 0)) +
            kv('B_t', thermal.B_t == null ? '—' : number(thermal.B_t, 2)) +
            kv('L_floor', thermal.L_floor == null ? '—' : number(thermal.L_floor, 0)) +
            kv('U_opt', thermal.U_opt == null ? '—' : number(thermal.U_opt, 0)) +
            kv('U_crit', thermal.U_crit == null ? '—' : number(thermal.U_crit, 0)) +
            kv('K_thermal', thermal.K_thermal == null ? '—' : '×' + number(thermal.K_thermal, 3)) +
            kv('T_t', thermal.T_t == null ? '—' : number(thermal.T_t)) +
            '</div>' +
            (window.LiveMarketUI?.thermal ? LiveMarketUI.thermal(market) : '') +
            '</section>' +
            '<section class="dth-rows">' +
            kv(t('grBelowFloor'), signals.below_floor ? t('grYes') : t('grNo')) +
            kv(t('grDeficit'), signals.deficit_installs == null ? '—' : number(signals.deficit_installs, 0)) +
            kv(t('grRecovery'), signals.recovery_installs == null ? '—' : number(signals.recovery_installs, 0)) +
            '</section>' +
            '<p class="dth-note">' + e(t('grForecastNote')) + '</p>' +
            '<button type="button" class="dth-secondary" data-lf-action="gr-open-pace">' + e(t('grOpenFlow')) + '</button>';
    }

    function renderIndexes(project, analyticsState) {
        const analytics = analyticsState.data;
        if (analyticsState.loading && !analytics) return loadingView();
        if (analyticsState.error === 'no_access') return deniedView();
        if (!analytics) return errorView();
        const health = analytics.health_score;
        const market = analytics.market || {};
        const score = market.market_score;
        const tier = tierOf(score, project);
        const components = (analytics.components || []).map(item => {
            const impact = item.available && analytics.coverage_percent
                ? number(item.points * item.weight / analytics.coverage_percent, 1)
                : '—';
            return '<div class="dth-factor"><div class="lf-between"><span>' + e(t('grHealth_' + item.code)) +
                '</span><strong>' + (item.available ? number(item.points) : t('grUnavailable')) + '</strong></div>' +
                '<small class="dth-note">' + e(t('grWeight', {n: number(item.weight, 0)})) +
                ' · ' + e(t('grImpact', {n: impact})) +
                (item.available ? '' : ' · ' + e(t(HEALTH_REASONS[item.reason] || 'grUnavailable'))) +
                (item.provisional ? ' · ' + e(t('lmProvisional')) : '') +
                '</small></div>';
        }).join('');
        const factors = (market.factors || []).map(item =>
            '<div class="dth-factor"><div class="lf-between"><span>' + e(t('lmFactor_' + item.code)) +
            '</span><strong>' + (item.available ? number(item.score, 0) : t('grUnavailable')) + '</strong></div>' +
            '<small class="dth-note">' + e(t('grWeight', {n: number(item.weight, 0)})) + '</small></div>'
        ).join('');
        return nestedHead(t('grIndexesTitle')) +
            '<p class="dth-note">' + e(t('grIndexesDisclaimer')) + '</p>' +
            '<section class="dth-card"><div class="lf-between"><div><h2 class="dth-h2">Health Index</h2>' +
            '<p class="dth-note">' + e(t('grHealthLead')) + '</p></div>' +
            '<span class="dth-metric-lg">' + (health == null ? '—' : number(health, 0)) + '<small>/100</small></span></div>' +
            '<div class="dth-rows">' +
            kv(t('grStatus'), health == null ? t('lmCalibrating') : t('lmHealth_' + (analytics.health_status === 'insufficient_data' ? 'watch' : analytics.health_status || 'watch'))) +
            kv(t('grCoverage'), analytics.coverage_percent == null ? '—' : number(analytics.coverage_percent, 0) + '%') +
            kv(t('grModel'), analytics.model_version || '—') +
            kv(t('grPeriodCalc'), analytics.window ? (analytics.window.current_start + ' — ' + analytics.window.current_end) : '—') +
            '</div>' + components + '</section>' +
            '<section class="dth-card"><div class="lf-between"><div><h2 class="dth-h2">MarketScore</h2>' +
            '<p class="dth-note">' + e(t('grMarketLead')) + '</p></div>' +
            '<span class="dth-metric-lg">' + (score == null ? '—' : number(score, 0)) + '</span></div>' +
            '<div class="dth-rows">' +
            kv(t('grTier'), tier == null ? '—' : t('lmTier', {n: tier}) + ' · ' + t('lmTierName' + tier)) +
            kv('K_thermal', market.thermal?.K_thermal == null ? '—' : '×' + number(market.thermal.K_thermal, 3)) +
            kv(t('grCoverage'), market.coverage_percent == null ? '—' : number(market.coverage_percent, 0) + '%') +
            kv(t('grModel'), market.model_version || '—') +
            kv(t('grCommunity'), t('grCommunityUnknown')) +
            kv(t('grProGate'), score != null && score >= 400 ? t('grProYes') : t('grProNo')) +
            '</div>' + factors +
            (window.LiveMarketUI?.factors && market.factors ? LiveMarketUI.factors(market) : '') +
            '</section>' +
            '<button type="button" class="lf-link" data-lf-action="gr-learn">' + e(t('pulseLearnFull')) + '</button>';
    }

    function renderPlay(project) {
        const id = Number(project.id || project.app_id);
        const st = stateOf(id);
        const play = ensurePlay(id);
        const workspace = ensureWorkspace(id);
        const tabs = '<div class="dth-seg">' +
            '<button type="button" data-lf-action="gr-play-card" aria-pressed="' + (st.playTab === 'card') + '">' + e(t('grPlayCard')) + '</button>' +
            '<button type="button" data-lf-action="gr-play-console" aria-pressed="' + (st.playTab === 'console') + '">' + e(t('grPlayConsole')) + '</button></div>';
        if (st.playTab === 'console') {
            if (workspace.loading && !workspace.data) return nestedHead(t('grPlayTitle')) + tabs + loadingNote();
            if (workspace.error === 'no_access') return nestedHead(t('grPlayTitle')) + tabs + deniedNote();
            const data = workspace.data || {};
            const reports = data.reports || [];
            const cloud = data.cloud || {};
            const latest = reports[0];
            return nestedHead(t('grPlayTitle')) + tabs +
                '<section class="dth-card">' +
                (latest
                    ? '<div class="dth-rows">' +
                      kv(t('grConsolePeriod'), (latest.period_start || '—') + ' — ' + (latest.period_end || '—')) +
                      kv(t('grVisitors'), metricOrDash(consoleMetricSum(latest, 'visitors'))) +
                      kv(t('grAcquisitions'), metricOrDash(consoleMetricSum(latest, 'acquisitions'))) +
                      kv(t('grConversion'), consoleMetricAvg(latest, 'conversion') == null ? '—' : number(consoleMetricAvg(latest, 'conversion'), 2)) +
                      kv(t('grClicks'), metricOrDash(consoleMetricSum(latest, 'clicks'))) +
                      kv(t('grImpressions'), metricOrDash(consoleMetricSum(latest, 'impressions'))) +
                      '</div><p class="dth-note">' + e(t('grConsoleLimit')) + '</p>'
                    : '<p class="dth-note">' + e(t('grConsoleEmpty')) + '</p>') +
                '<div class="dth-rows">' +
                kv(t('grGcs'), cloud.available ? (cloud.connected ? t('grGcsOn') : t('grGcsOff')) : t('grGcsUnavailable')) +
                (cloud.last_success_at ? kv(t('grGcsLast'), cloud.last_success_at) : '') +
                '</div>' +
                '<button type="button" class="dth-primary" data-lf-action="gr-open-console">' + e(t('grOpenConsoleTools')) + '</button>' +
                '<p class="dth-note">' + e(t('grConsoleNote')) + '</p></section>';
        }
        if (play.loading && !play.data) return nestedHead(t('grPlayTitle')) + tabs + loadingNote();
        if (play.error === 'no_access') return nestedHead(t('grPlayTitle')) + tabs + deniedNote();
        const raw = play.data?.play_store_raw || project.play_store_raw || {};
        const store = play.data?.storefront || {};
        const country = store.reference_country || store.country || project.play_store_reference_country || raw.country || '—';
        const safety = play.data?.data_safety || raw.data_safety;
        return nestedHead(t('grPlayTitle')) + tabs +
            '<section class="dth-card"><div class="lf-between"><span>' + e(t('grPublicSnap', {c: country})) + '</span>' +
            '<span class="dth-note">' + e((play.data?.play_store_synced_at || '').slice(0, 10) || '—') + '</span></div>' +
            '<div class="dth-rows">' +
            kv(t('grPlayRating', {c: country}), raw.score == null ? t('grNoData') : number(raw.score)) +
            kv(t('grPlayRatings'), raw.ratings == null ? t('grNoData') : number(raw.ratings, 0)) +
            kv(t('grLastUpdate'), raw.updated || raw.version || t('grNoData')) +
            kv(t('grDataSafety'), safety ? t('grDataSafetyPresent') : t('grDataSafetyMissing')) +
            '</div>' +
            '<p class="dth-note">' + e(t('grPlayPublicNote')) + '</p>' +
            '<p class="dth-note">' + e(t('grDataSafetyNote')) + '</p>' +
            '<button type="button" class="dth-primary" data-lf-action="passport">' + e(t('grOpenPassport')) + '</button></section>';
    }

    function renderCompare(project, analyticsState) {
        const id = Number(project.id || project.app_id);
        const analytics = analyticsState.data;
        const workspace = ensureWorkspace(id);
        if ((analyticsState.loading && !analytics) || (workspace.loading && !workspace.data)) {
            return nestedHead(t('grCompareTitle')) + loadingNote();
        }
        if (analyticsState.error === 'no_access' || workspace.error === 'no_access') {
            return nestedHead(t('grCompareTitle')) + deniedNote();
        }
        const dth = dailySeries(analytics, project);
        const report = (workspace.data?.reports || [])[0];
        const daily = report ? consoleDaily(report) : null;
        const overlap = overlapDays(dth, daily);
        const dthValues = (overlap.length ? dth.filter(row => overlap.includes(row.day)) : dth).map(row => row.installs);
        let consoleBlock = '';
        if (!report) {
            consoleBlock = '<section class="dth-card"><p class="dth-note">' + e(t('grCompareNoConsole')) + '</p>' +
                '<button type="button" class="dth-secondary" data-lf-action="gr-play-console">' + e(t('grStartConsole')) + '</button></section>';
        } else if (!daily) {
            const acq = consoleMetricSum(report, 'acquisitions');
            consoleBlock = '<section class="dth-card"><div class="lf-between"><div><strong>' + e(t('grConsoleSeries')) +
                '</strong><p class="dth-note">' + e((report.period_start || '—') + ' — ' + (report.period_end || '—')) +
                '</p></div><span class="dth-metric-md">' + metricOrDash(acq) + '</span></div>' +
                '<p class="dth-note">' + e(t('grCompareAggregate')) + '</p></section>';
        } else if (!overlap.length) {
            consoleBlock = '<section class="dth-card dth-empty"><h2 class="dth-h2">' + e(t('grCompareNoOverlap')) + '</h2>' +
                '<p>' + e(t('grCompareNoOverlapBody', {a: report.period_start || '—', b: report.period_end || '—'})) + '</p></section>';
        } else {
            const values = daily.filter(row => overlap.includes(row.day)).map(row => row.value);
            consoleBlock = '<section class="dth-card"><div class="lf-between"><div><strong>' + e(t('grConsoleSeries')) +
                '</strong><p class="dth-note">' + e(t('grAcquisitions')) + '</p></div>' +
                '<span class="dth-metric-md">' + number(values.reduce((a, b) => a + b, 0), 0) + '</span></div>' +
                window.DthLive.chart(values, t('grConsoleSeries')) + '</section>';
        }
        return nestedHead(t('grCompareTitle')) +
            '<p class="dth-note">' + e(t('grCompareLead')) + '</p>' +
            '<section class="dth-card"><div class="lf-between"><div><strong>' + e(t('grDthSeries')) +
            '</strong><p class="dth-note">' + e(t('grObservedInstalls')) + '</p></div>' +
            '<span class="dth-metric-md">' + number(dthValues.reduce((a, b) => a + b, 0), 0) + '</span></div>' +
            (dthValues.length ? window.DthLive.chart(dthValues, t('grDthSeries')) : '<p class="dth-note">' + e(t('lfCollecting')) + '</p>') +
            '</section>' + consoleBlock +
            '<p class="dth-note">' + e(t('grCompareDisclaimer')) + '</p>';
    }

    function renderSearch(project) {
        const id = Number(project.id || project.app_id);
        const search = window.LiveSearchIntelligence?.ensureSummary ? window.LiveSearchIntelligence.ensureSummary(id) : {data: null, loading: false};
        const items = search.data?.items || [];
        const rows = items.slice(0, 8).map(item => {
            let state = t('ovSearchUnmeasured');
            if (item.source_mode === 'sandbox') state = 'Sandbox';
            else if (item.position != null) state = '#' + number(item.position, 0);
            else if (item.quality === 'partial') state = t('ovSearchPartial');
            else if (item.quality === 'empty') state = t('ovSearchEmptySerp');
            else if (item.measured_at) state = t('ovSearchNotFound');
            return '<div class="dth-row"><span>' + e(item.query) + '<small class="dth-note"> · ' +
                e([item.country, item.language].filter(Boolean).join(' · ')) + '</small></span><strong>' + e(state) + '</strong></div>';
        }).join('');
        return nestedHead(t('grSearchTitle')) +
            '<p class="dth-note">' + e(t('grSearchIndependent')) + '</p>' +
            (search.loading && !search.data ? loadingNote() : '') +
            (rows ? '<section class="dth-rows">' + rows + '</section>' : '<p class="dth-note">' + e(t('grSearchEmpty')) + '</p>') +
            '<p class="dth-note">' + e(t('grSearchDepthNote')) + '</p>' +
            '<button type="button" class="dth-primary" data-lf-action="search">' + e(t('grOpenSearchWs')) + '</button>';
    }

    function renderSignals(project, analyticsState) {
        const analytics = analyticsState.data;
        if (analyticsState.loading && !analytics) return nestedHead(t('grSignalsTitle')) + loadingNote();
        if (analyticsState.error === 'no_access') return nestedHead(t('grSignalsTitle')) + deniedNote();
        if (!analytics) return nestedHead(t('grSignalsTitle')) + errorNote();
        const signals = analytics.action_summary?.signals || [];
        const risks = analytics.risk_triggers || [];
        const signalHtml = signals.length ? signals.map(signal => {
            const copy = SIGNAL_COPY[signal.code]
                ? t(SIGNAL_COPY[signal.code], {
                    p: number(Math.abs(signal.percent ?? 0)),
                    n: number(signal.count ?? signal.days ?? 0, 0),
                    channel: t(CHANNELS[signal.channel] || 'pulseUnknownSource')
                })
                : signal.code;
            return '<article class="dth-card"><p class="dth-note">' + e(t('grFactModel')) + '</p><strong>' + e(copy) + '</strong>' +
                '<p class="dth-note">' + e(t('grSignalMeta', {code: signal.code, period: analytics.window?.current_end || '—'})) + '</p></article>';
        }).join('') : '<p class="dth-note">' + e(t('grSignalsNone')) + '</p>';
        const riskHtml = risks.map(item =>
            kv(item.code, item.status || t('grNoData'))
        ).join('');
        return nestedHead(t('grSignalsTitle')) +
            '<p class="dth-note">' + e(t('grSignalsLead')) + '</p>' + signalHtml +
            '<h2 class="dth-kicker">' + e(t('grRiskTitle')) + '</h2><section class="dth-rows">' + riskHtml + '</section>' +
            '<p class="dth-note">' + e(t('grNoFakeAi')) + '</p>';
    }

    function nestedHead(title) {
        return '<div class="lf-between"><h2 class="dth-h2">' + e(title) + '</h2></div>';
    }
    function loadingView() { return nestedHead('') + loadingNote(); }
    function deniedView() { return nestedHead('') + deniedNote(); }
    function errorView() { return nestedHead('') + errorNote(); }
    function loadingNote() { return '<p class="dth-note">' + e(t('pulseLoading')) + '</p>'; }
    function deniedNote() { return '<p class="dth-note">' + e(t('pulseNoAccess')) + '</p>'; }
    function errorNote() {
        return '<p class="dth-note">' + e(t('pulseError')) + '</p><button type="button" class="dth-secondary" data-lf-action="gr-retry">' + e(t('pulseRetry')) + '</button>';
    }
    function metricOrDash(value) { return value == null ? '—' : number(value, 0); }

    function render(project) {
        const id = Number(project.id || project.app_id);
        const st = stateOf(id);
        const analyticsState = ensureAnalytics(id);
        let body = '';
        if (st.view === 'pulse') body = renderPulse(project, analyticsState);
        else if (st.view === 'retention') body = renderRetention(project, analyticsState);
        else if (st.view === 'pace') body = renderPace(project, analyticsState);
        else if (st.view === 'indexes') body = renderIndexes(project, analyticsState);
        else if (st.view === 'play') body = renderPlay(project);
        else if (st.view === 'compare') body = renderCompare(project, analyticsState);
        else if (st.view === 'search') body = renderSearch(project);
        else if (st.view === 'signals') body = renderSignals(project, analyticsState);
        else body = renderHome(project, analyticsState);
        return st.view === 'home' ? body : '<section class="dth-workspace lf-growth-ws">' + body + '</section>';
    }

    function openView(appId, view) {
        const st = stateOf(appId);
        st.view = view || 'home';
        st.scroll = window.scrollY;
        notify(appId);
    }
    function hasNested(appId) { return stateOf(appId).view !== 'home'; }
    function closeNested(appId) {
        const st = stateOf(appId);
        if (st.view === 'home') return false;
        st.view = 'home';
        return st.scroll || 0;
    }
    function reset(appId) {
        const st = stateOf(appId);
        st.view = 'home';
        st.source = 'dth';
    }

    function act(action, appId) {
        const id = Number(appId);
        const st = stateOf(id);
        if (action === 'gr-retry') { ensureAnalytics(id, true); ensurePlay(id, true); ensureWorkspace(id, true); return true; }
        if (action && action.startsWith('gr-source-')) {
            st.source = action.slice('gr-source-'.length);
            if (st.source === 'compare') st.view = 'compare';
            notify(id);
            return true;
        }
        if (action && action.startsWith('gr-metric-')) { st.metric = action.slice('gr-metric-'.length); notify(id); return true; }
        if (action && action.startsWith('gr-period-')) { st.period = Number(action.slice('gr-period-'.length)); notify(id); return true; }
        if (action === 'gr-toggle-details') { st.details = !st.details; notify(id); return true; }
        if (action === 'gr-pulse') { openView(id, 'pulse'); return true; }
        if (action === 'gr-retention') { openView(id, 'retention'); return true; }
        if (action === 'gr-pace') { openView(id, 'pace'); return true; }
        if (action === 'gr-indexes') { openView(id, 'indexes'); return true; }
        if (action === 'gr-play') { st.playTab = 'card'; openView(id, 'play'); return true; }
        if (action === 'gr-play-card') { st.playTab = 'card'; st.view = 'play'; notify(id); return true; }
        if (action === 'gr-play-console') { st.playTab = 'console'; st.view = 'play'; notify(id); return true; }
        if (action === 'gr-compare') { openView(id, 'compare'); return true; }
        if (action === 'gr-search') { openView(id, 'search'); return true; }
        if (action === 'gr-signals') { openView(id, 'signals'); return true; }
        if (action === 'gr-full-pulse') { window.LiveMetricsAnalytics?.open(id); return true; }
        if (action === 'gr-learn') { window.LiveCampaignLearning?.open?.('rank'); return true; }
        if (action === 'gr-open-pace') { window.LiveCampaigns?.openPace?.(id); return true; }
        if (action === 'gr-open-console') { window.LiveCampaignWizard?.openResearch?.(id, 'play_data'); return true; }
        return false;
    }

    window.addEventListener('live-history:imported', event => {
        const id = Number(event.detail?.appId || 0);
        if (id) { analyticsCache.delete(id); analyticsAt.delete(id); notify(id); }
    });
    window.addEventListener('play-store:synced', event => {
        const id = Number(event.detail?.appId || 0);
        if (id) { playCache.delete(id); playAt.delete(id); notify(id); }
    });

    window.LFGrowth = {render, act, hasNested, closeNested, openView, reset, ensureAnalytics, stateOf};
})();
