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
    function item(options) { return window.DthLive.item(options); }
    function kv(label, value, kind) { return window.DthLive.kv(label, value, kind); }
    function kvs(rows, flush) { return '<div class="dth-kvs' + (flush ? ' is-flush' : '') + '">' + rows.join('') + '</div>'; }
    function note(text) { return '<p class="dth-note">' + e(text) + '</p>'; }
    function page(title, lead, extra) {
        return '<div class="dth-page"><div><h2 class="dth-page-title">' + e(title) + '</h2>' +
            (lead ? '<p class="dth-lead">' + e(lead) + '</p>' : '') + '</div>' + (extra || '') + '</div>';
    }
    function section(title, body, aside) {
        return '<section class="dth-section"><div class="dth-section-head"><h3 class="dth-group-title">' + e(title) + '</h3>' +
            (aside || '') + '</div>' + body + '</section>';
    }
    function seg(options, current, prefix) {
        return '<div class="dth-seg" role="tablist">' + options.map(([key, label]) =>
            '<button type="button" data-lf-action="' + prefix + key + '" aria-pressed="' + (String(current) === String(key)) + '">' + e(label) + '</button>'
        ).join('') + '</div>';
    }
    function emptyCard(glyph, title, body, button) {
        return '<section class="dth-card dth-empty"><span class="dth-badge">' + icon(glyph) + '</span>' +
            '<div class="dth-stack" style="gap:4px"><h2 class="dth-h2">' + e(title) + '</h2><p>' + e(body) + '</p></div>' +
            (button || '') + '</section>';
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
        const sourceSeg = seg([['dth', t('grSourceDth')], ['gp', t('grSourcePlay')], ['compare', t('grSourceCompare')]], st.source, 'gr-source-');

        if (analyticsState.error === 'no_access') {
            return '<section class="dth-workspace lf-growth-ws">' + note(t('pulseNoAccess')) + '</section>';
        }
        if (analyticsState.loading && !analytics && !metrics.installs) {
            return '<section class="dth-workspace lf-growth-ws">' + note(t('pulseLoading')) + '</section>';
        }
        if (analyticsState.error && !analytics && !metrics.installs) {
            return '<section class="dth-workspace lf-growth-ws">' + note(t('pulseError')) +
                '<button type="button" class="dth-secondary" data-lf-action="gr-retry">' + e(t('pulseRetry')) + '</button></section>';
        }

        const empty = !hasHistory(project, analytics);
        const status = empty ? '' : signals.length
            ? '<div class="dth-status"><span>' + icon('activity') + e(t('grSignalsPresent', {n: number(signals.length, 0)})) + '</span></div>'
            : '<div class="dth-calm"><span>' + icon('check') + e(t('grCalm')) + '</span></div>';

        let widget = '';
        if (st.source === 'gp') widget = renderPlayHome(project, analytics);
        else if (st.source === 'compare') widget = renderComparePreview();
        else widget = empty ? emptyCard('chart', t('grEmptyTitle'), t('grEmptyBody')) : renderDthWidget(project, analytics, st);

        const retentionHint = metrics.avg_retention_days != null
            ? t('grRetentionHint', {n: number(metrics.avg_retention_days)})
            : t('grRetentionCollecting');
        const searchHint = search.data?.tracked_count
            ? t('grSearchHint', {n: number(search.data.tracked_count, 0)})
            : t('grSearchEmpty');
        const health = analytics?.health_score ?? metrics.health_score;
        const market = analytics?.market?.market_score ?? metrics.market?.market_score ?? project.live_market_score?.market_score;

        return '<section class="dth-workspace lf-growth-ws">' +
            '<div class="dth-stack" style="gap:10px">' + status + sourceSeg + '</div>' + widget +
            (empty ? section(t('grStartNow'), '<div class="dth-list">' +
                item({action: 'gr-search', icon: 'search', title: t('grStartSearch'), sub: t('grStartSearchHint'), small: true}) +
                item({action: 'gr-play-console', icon: 'store', title: t('grStartConsole'), sub: t('grStartConsoleHint'), small: true}) +
                '</div>') : '') +
            section(t('grModelsGroup'), '<div class="dth-list">' +
                item({action: 'gr-retention', icon: 'clock', title: t('grRetentionTitle'), sub: retentionHint}) +
                item({action: 'gr-pace', icon: 'activity', title: t('grPaceTitle'), sub: t('grPaceHint')}) +
                item({action: 'gr-indexes', icon: 'chart', title: t('grIndexesTitle'), sub: t('grIndexesHint', {
                    h: health == null ? '—' : number(health, 0),
                    m: market == null ? '—' : number(market, 0)
                })}) +
                '</div>') +
            section(t('grResearchPlayGroup'), '<div class="dth-list">' +
                item({action: 'gr-search', icon: 'search', title: t('grSearchTitle'), sub: searchHint}) +
                item({action: 'gr-play', icon: 'store', title: t('grPlayTitle'), sub: t('grPlayHint')}) +
                (pendingHist ? item({action: 'history-import', icon: 'clock', title: t('lfoHistoryEntry'), sub: t('lfoHistoryEntryDesc')}) : '') +
                '</div>') +
            '<div class="dth-list">' + item({
                action: 'gr-signals', title: t('grSignalsTitle'), small: true,
                sub: signals.length ? t('grSignalsCount', {n: number(signals.length, 0)}) : t('grSignalsNone')
            }) + '</div>' +
            (hist?.imported ? note(t('grHistoryImported')) : '') +
            '<div class="dth-stack" style="gap:4px">' +
            '<button type="button" class="dth-link" data-lf-action="gr-learn">' + e(t('pulseLearnFull')) + icon('chev') + '</button>' +
            '<details class="lf-future-group"><summary><span>' + e(t('grFutureGroup')) + '</span>' + icon('down') + '</summary>' +
            note(t('grFutureNote')) + '</details></div>' +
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
            delta = 'LIVE';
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
            ? note(metric === 'slots' ? t('dthSlotsHint') : t('lfCollecting'))
            : window.DthLive.chart(values, t('lwsGraph', {values: values.join(', ')}));
        return '<section class="dth-card is-roomy" aria-label="' + e(t('grDynamics')) + '">' +
            '<div class="dth-card-head"><h2 class="dth-h2">' + e(t('grDynamics')) + '</h2>' +
            '<button type="button" class="dth-link" data-lf-action="gr-pulse">' + e(t('grPulseTitle')) + icon('arrow') + '</button></div>' +
            seg([['installs', t('dthMetricInstalls')], ['pace', t('dthMetricPace')], ['slots', t('dthMetricSlots')]], metric, 'gr-metric-') +
            '<div class="dth-metric-row"><div><span class="dth-metric-lg">' + e(value) + '</span>' +
            '<span class="dth-body">' + e(hint) + '</span></div>' +
            (delta ? '<span class="dth-delta' + (metric === 'pace' && !vel.trend_available ? ' is-muted' : '') + '">' + e(delta) + '</span>' : '') + '</div>' +
            chart +
            '<div class="dth-card-head"><span class="dth-note">' + e(t('grSourceLine', {n: period})) + '</span>' +
            '<button type="button" class="dth-more" data-lf-action="gr-toggle-details" aria-expanded="' + !!st.details + '">' +
            e(t('dthMore')) + icon('down') + '</button></div>' +
            (st.details ? '<div class="dth-accordion">' + kvs([
                kv(t('grAvgPace'), vel.per_day == null ? '—' : number(vel.per_day) + ' ' + t('ovPerDay'), 'num'),
                kv(t('grWma'), vel.wma_current == null ? '—' : number(vel.wma_current, 2), 'num'),
                kv(t('grV28'), vel.per_day_28d == null ? '—' : number(vel.per_day_28d), 'num'),
                kv(t('dthMetricSlots'), number(project.live_metrics?.active_users, 0), 'num'),
                kv(t('grTodayUtc'), number(analytics?.market?.today_installs_utc ?? project.live_metrics?.today_installs_utc, 0), 'num'),
                note(t('dthNotDau'))
            ]) + '</div>' : '') +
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
        if (play.loading && !play.data) return '<section class="dth-card">' + note(t('grPlayLoading')) + '</section>';
        if (play.error === 'no_access') return '<section class="dth-card">' + note(t('pulseNoAccess')) + '</section>';
        return '<section class="dth-card is-roomy">' +
            '<div class="dth-card-head"><h2 class="dth-h2">' + e(t('grPlayPublic')) + '</h2>' +
            '<button type="button" class="dth-link" data-lf-action="gr-play">' + e(t('dthMore')) + icon('arrow') + '</button></div>' +
            '<div class="dth-tiles">' +
            '<div class="dth-tile"><small>' + e(t('grPlayRating', {c: country})) + '</small><strong' + (score == null ? ' class="is-sm"' : '') + '>' +
            e(score == null ? t('grNoData') : number(score)) + '</strong></div>' +
            '<div class="dth-tile"><small>' + e(t('grPlayRatings')) + '</small><strong' + (ratings == null ? ' class="is-sm"' : '') + '>' +
            e(ratings == null ? t('grNoData') : number(ratings, 0)) + '</strong></div></div>' +
            '<p class="dth-foot">' + e(t('grPlayPublicNote')) + '</p></section>';
    }

    function renderComparePreview() {
        return '<section class="dth-card">' +
            '<div class="dth-card-head"><h2 class="dth-h2">' + e(t('grCompareTitle')) + '</h2></div>' +
            '<p>' + e(t('grCompareHint')) + '</p>' +
            '<button type="button" class="dth-secondary" data-lf-action="gr-compare">' + e(t('grCompareOpen')) + '</button></section>';
    }

    function renderPulse(project, analyticsState) {
        const analytics = analyticsState.data;
        const st = stateOf(project.id || project.app_id);
        const head = page(t('grPulseTitle'), '', seg([7, 14, 28].map(days => [days, t('grPeriodDays', {n: days})]), st.period, 'gr-period-'));
        if (analyticsState.loading && !analytics) return head + loadingNote();
        if (analyticsState.error === 'no_access') return head + deniedNote();
        if (!analytics) return head + errorNote();
        const series = dailySeries(analytics, project);
        const period = st.period;
        const supported = period === 7 || period === 14;
        const slice = supported ? slicePeriod(series, period) : [];
        const values = seriesValues(slice);
        const vel = analytics.install_velocity || {};
        const counts = vel.source_counts || {};
        const total = Number(vel.total || 0);
        const planned = plannedChannels(project);
        const plannedText = planned.length
            ? planned.map(code => t(CHANNELS[code === 'web' ? 'browser' : code === 'keywords' ? 'key' : code] || 'pulseUnknownSource')).join(' · ')
            : t('grPlannedNone');
        const legend = [['pulseLink', counts.link, 'is-link'], ['pulseBrowser', counts.browser, 'is-web'],
            ['pulseKey', counts.key, 'is-key'], ['pulseUnknownSource', counts.unknown, 'is-unknown']]
            .map(([key, n, cls]) => '<div><span><i class="' + cls + '"></i>' + e(t(key)) + '</span><strong>' + number(n || 0, 0) + '</strong></div>').join('');
        const metricCard = period === 28
            ? '<section class="dth-card">' + '<p>' + e(t('grPeriod28Limit')) + '</p>' + kvs([
                kv(t('grCount28'), number(vel.count_28d, 0), 'num'),
                kv(t('grV28'), vel.per_day_28d == null ? '—' : number(vel.per_day_28d), 'num')
            ]) + note(t('grSourceLine', {n: 28})) + '</section>'
            : '<section class="dth-card is-roomy">' +
              '<div class="dth-metric-row"><div><span class="dth-metric-lg">' + number(values.reduce((a, b) => a + b, 0), 0) + '</span>' +
              '<span class="dth-sub">' + e(t('grObservedInstalls')) + '</span></div>' +
              '<span class="dth-delta">' + (vel.per_day == null ? '—' : e(number(vel.per_day) + ' ' + t('ovPerDay'))) + '</span></div>' +
              (values.length ? window.DthLive.chart(values, t('grObservedInstalls')) : note(t('lfCollecting'))) +
              note(t('grSourceLine', {n: period})) + '</section>';
        return head + metricCard +
            '<section class="dth-card is-roomy" aria-label="' + e(t('grSourcesTitle')) + '">' +
            '<div class="dth-card-head"><h3 class="dth-card-title">' + e(t('grSourcesTitle')) + '</h3>' +
            '<span class="dth-card-meta">' + e(t('grSourcesTotal', {n: number(total, 0)})) + '</span></div>' +
            (total ? '<div class="dth-bar-label"><span>' + e(t('grObservedFact')) + '</span>' + sourceBar(counts, total) + '</div>' : '') +
            '<div class="dth-legend">' + legend + '</div>' +
            kv(t('grAttributed'), vel.attributed_percent == null ? '—' : number(vel.attributed_percent) + '%', 'num') +
            '<div class="dth-kvs"><div class="dth-bar-label"><span>' + e(t('grPlannedShort')) + '</span>' +
            '<p class="dth-body">' + e(plannedText) + '</p></div>' + note(t('grPlannedFact')) + '</div>' +
            '<p class="dth-foot">' + e(t('grSourcesLimit', {n: number(total, 0)})) + '</p></section>' +
            '<section class="dth-card">' +
            '<div class="dth-card-head"><h3 class="dth-card-title">' + e(t('grPulseModel')) + '</h3></div>' +
            kvs([
                kv(t('grWma'), vel.wma_current == null ? '—' : number(vel.wma_current, 2), 'num'),
                kv(t('grV7'), vel.per_day == null ? '—' : number(vel.per_day), 'num'),
                kv(t('grTrend'), vel.trend_available ? number(vel.trend_wma_percent) + '%' : t(vel.trend_reason === 'zero_baseline' ? 'grZeroBaseline' : 'grInsufficientHistory')),
                kv(t('grKeywords28'), number((analytics.keywords || []).length, 0), 'num'),
                kv(t('grFreshness'), analytics.update_freshness?.days_since_update == null ? t('grNoData') : t('lmReleaseAgo', {n: number(analytics.update_freshness.days_since_update, 0)}))
            ]) + '<p class="dth-foot">' + e(t('grFeedbackSecondary')) + '</p></section>' +
            '<button type="button" class="dth-secondary dth-block" data-lf-action="gr-full-pulse">' + e(t('grFullPulse')) + '</button>' +
            note(t('dthNotDau'));
    }

    function renderRetention(project, analyticsState) {
        const analytics = analyticsState.data;
        const head = page(t('grRetentionTitle'), t('grRetentionLead'));
        if (analyticsState.loading && !analytics) return head + loadingNote();
        if (analyticsState.error === 'no_access') return head + deniedNote();
        if (!analytics) return head + errorNote();
        const ret = analytics.retention || {};
        const eng = analytics.engagement || {};
        const cohorts = [7, 14, 21, 30].map(day => {
            const row = ret['d' + day] || {};
            const ready = row.percent != null && row.eligible > 0;
            return '<div class="dth-tile"><small>D' + day + '</small><strong class="is-sm' + (ready ? '' : ' is-text') + '">' +
                (ready ? number(row.retained, 0) + ' / ' + number(row.eligible, 0) : e(t('pulseNotReady'))) + '</strong></div>';
        }).join('');
        const lastReport = window.LiveMarketUI ? LiveMarketUI.report(eng) : t('lmNoReport');
        return head +
            '<div class="dth-list" aria-label="' + e(t('grRetentionTitle')) + '">' +
            item({title: t('grAvgDuration'), small: true, sub: t('grAvgDurationSub'),
                value: ret.avg_days == null ? t('lmWaiting') : t('pulseAvgDays', {n: number(ret.avg_days)}), mono: ret.avg_days == null}) +
            item({title: t('grKdDiscipline'), small: true, sub: t('grLastReport') + ': ' + lastReport,
                value: eng.discipline_percent == null ? t('lmNoCheckpoints') : number(eng.discipline_percent) + '%', mono: eng.discipline_percent == null}) +
            item({title: t('grEngagement'), small: true,
                sub: t('grDepth') + ': ' + (eng.depth_score == null ? '—' : number(eng.depth_score)) + (eng.provisional ? ' · ' + t('lmProvisional') : ''),
                value: eng.score == null ? t('grNoData') : number(eng.score), mono: eng.score == null}) +
            item({title: t('grActualUsage'), small: true, sub: t('grNoSdk'), value: t('grNoData'), text: true}) +
            '</div>' +
            '<section class="dth-section"><h3 class="dth-card-title">' + e(t('grCohortsTitle')) + '</h3>' +
            '<div class="dth-card"><div class="dth-tiles">' + cohorts + '</div>' +
            '<p class="dth-foot">' + e(t('grCohortNote')) + '</p></div>' +
            (ret.early_uninstalls_count > 0 ? note(t('pulseEarly', {n: number(ret.early_uninstalls_count, 0)})) : '') +
            (ret.observed_only_count ? note(t('lhiRetentionLower')) : '') +
            '</section>';
    }

    function renderPace(project, analyticsState) {
        const analytics = analyticsState.data;
        const head = page(t('grPaceTitle'), t('grThermalDisclaimer'));
        if (analyticsState.loading && !analytics) return head + loadingNote();
        if (analyticsState.error === 'no_access') return head + deniedNote();
        if (!analytics) return head + errorNote();
        const market = analytics.market || {};
        const thermal = market.thermal || {};
        const signals = market.pace_signals || {};
        const week = Array.isArray(market.thermal_week) ? market.thermal_week : [];
        const values = week.map(row => Number(row.C_t) || 0);
        return head +
            '<section class="dth-card is-roomy">' +
            '<div class="dth-metric-row"><div><span class="dth-metric-lg">' + (thermal.C_t == null ? '—' : number(thermal.C_t, 0)) + '</span>' +
            '<span class="dth-sub">' + e(t('grActualPace')) + '</span></div></div>' +
            (values.length ? window.DthLive.chart(values, t('grPaceTitle')) : note(t('pulseNoRhythm'))) +
            kvs([
                kv('K_thermal', thermal.K_thermal == null ? '—' : '×' + number(thermal.K_thermal, 3), 'num'),
                kv('B_t', thermal.B_t == null ? '—' : number(thermal.B_t, 2), 'num'),
                kv('L_floor', thermal.L_floor == null ? '—' : number(thermal.L_floor, 0), 'num'),
                kv('U_opt', thermal.U_opt == null ? '—' : number(thermal.U_opt, 0), 'num'),
                kv('U_crit', thermal.U_crit == null ? '—' : number(thermal.U_crit, 0), 'num'),
                kv('T_t', thermal.T_t == null ? '—' : number(thermal.T_t), 'num')
            ]) +
            (window.LiveMarketUI?.thermal ? LiveMarketUI.thermal(market) : '') +
            '</section>' +
            '<section class="dth-card">' + kvs([
                kv(t('grBelowFloor'), signals.below_floor ? t('grYes') : t('grNo')),
                kv(t('grDeficit'), signals.deficit_installs == null ? '—' : number(signals.deficit_installs, 0), 'num'),
                kv(t('grRecovery'), signals.recovery_installs == null ? '—' : number(signals.recovery_installs, 0), 'num')
            ], true) + '<p class="dth-foot">' + e(t('grForecastNote')) + '</p></section>' +
            '<button type="button" class="dth-secondary dth-block" data-lf-action="gr-open-pace">' + e(t('grOpenFlow')) + '</button>';
    }

    function renderIndexes(project, analyticsState) {
        const analytics = analyticsState.data;
        const head = page(t('grIndexesTitle')) + '<div class="dth-well"><p>' + e(t('grIndexesDisclaimer')) + '</p></div>';
        if (analyticsState.loading && !analytics) return head + loadingNote();
        if (analyticsState.error === 'no_access') return head + deniedNote();
        if (!analytics) return head + errorNote();
        const health = analytics.health_score;
        const market = analytics.market || {};
        const score = market.market_score;
        const tier = tierOf(score, project);
        const factorRow = (label, value, meta, muted) => '<div class="dth-factor"><div class="dth-kv"><span>' + e(label) + '</span><strong' +
            (muted ? ' class="is-muted"' : ' class="is-num"') + '>' + e(value) + '</strong></div><small>' + e(meta) + '</small></div>';
        const components = (analytics.components || []).map(entry => {
            const impact = entry.available && analytics.coverage_percent
                ? number(entry.points * entry.weight / analytics.coverage_percent, 1)
                : '—';
            return factorRow(t('grHealth_' + entry.code), entry.available ? number(entry.points) : t('grUnavailable'),
                t('grWeight', {n: number(entry.weight, 0)}) + ' · ' + t('grImpact', {n: impact}) +
                (entry.available ? '' : ' · ' + t(HEALTH_REASONS[entry.reason] || 'grUnavailable')) +
                (entry.provisional ? ' · ' + t('lmProvisional') : ''), !entry.available);
        }).join('');
        const factors = (market.factors || []).map(entry =>
            factorRow(t('lmFactor_' + entry.code), entry.available ? number(entry.score, 0) : t('grUnavailable'),
                t('grWeight', {n: number(entry.weight, 0)}), !entry.available)
        ).join('');
        return head +
            '<section class="dth-card" aria-label="Health Index"><div class="dth-card-head"><div><h3 class="dth-card-title">Health Index</h3>' +
            '<span class="dth-sub">' + e(t('grHealthLead')) + '</span></div>' +
            '<span class="dth-metric-lg">' + (health == null ? '—' : number(health, 0)) + '<small>/100</small></span></div>' +
            kvs([
                kv(t('grStatus'), health == null ? t('lmCalibrating') : t('lmHealth_' + (analytics.health_status === 'insufficient_data' ? 'watch' : analytics.health_status || 'watch'))),
                kv(t('grCoverage'), analytics.coverage_percent == null ? '—' : number(analytics.coverage_percent, 0) + '%', 'num'),
                kv(t('grModel'), analytics.model_version || '—', 'num'),
                kv(t('grPeriodCalc'), analytics.window ? (analytics.window.current_start + ' — ' + analytics.window.current_end) : '—')
            ]) + (components ? kvs([components]) : '') + '</section>' +
            '<section class="dth-card" aria-label="MarketScore"><div class="dth-card-head"><div><h3 class="dth-card-title">MarketScore</h3>' +
            '<span class="dth-sub">' + e(t('grMarketLead')) + '</span></div>' +
            '<span class="dth-metric-lg">' + (score == null ? '—' : number(score, 0)) + '</span></div>' +
            kvs([
                kv(t('grTier'), tier == null ? '—' : t('lmTier', {n: tier}) + ' · ' + t('lmTierName' + tier)),
                kv('K_thermal', market.thermal?.K_thermal == null ? '—' : '×' + number(market.thermal.K_thermal, 3), 'num'),
                kv(t('grCoverage'), market.coverage_percent == null ? '—' : number(market.coverage_percent, 0) + '%', 'num'),
                kv(t('grModel'), market.model_version || '—', 'num'),
                kv(t('grCommunity'), t('grCommunityUnknown'), 'muted'),
                kv(t('grProGate'), score != null && score >= 400 ? t('grProYes') : t('grProNo'))
            ]) + (factors ? kvs([factors]) : '') +
            '</section>' +
            '<button type="button" class="dth-link" data-lf-action="gr-learn">' + e(t('pulseLearnFull')) + icon('chev') + '</button>';
    }

    function renderPlay(project) {
        const id = Number(project.id || project.app_id);
        const st = stateOf(id);
        const play = ensurePlay(id);
        const workspace = ensureWorkspace(id);
        const head = page(t('grPlayTitle'), '', seg([['card', t('grPlayCard')], ['console', t('grPlayConsole')]], st.playTab, 'gr-play-'));
        if (st.playTab === 'console') {
            if (workspace.loading && !workspace.data) return head + loadingNote();
            if (workspace.error === 'no_access') return head + deniedNote();
            const data = workspace.data || {};
            const reports = data.reports || [];
            const cloud = data.cloud || {};
            const latest = reports[0];
            const gcs = '<section class="dth-card"><div class="dth-card-head"><h3 class="dth-title-sm">' + e(t('grGcs')) + '</h3>' +
                '<span class="dth-card-meta">' + e(cloud.available ? (cloud.connected ? t('grGcsOn') : t('grGcsOff')) : t('grGcsUnavailable')) + '</span></div>' +
                (cloud.last_success_at ? kvs([kv(t('grGcsLast'), cloud.last_success_at)]) : '') + '</section>';
            const action = '<button type="button" class="dth-primary dth-block" data-lf-action="gr-open-console">' + e(t('grOpenConsoleTools')) + '</button>';
            if (!latest) {
                return head + emptyCard('store', t('grConsoleOffTitle'), t('grConsoleEmpty'), action) + gcs + note(t('grConsoleNote'));
            }
            const conversion = consoleMetricAvg(latest, 'conversion');
            return head +
                '<section class="dth-card"><div class="dth-card-head"><h3 class="dth-card-title">' + e(t('grPlayConsole')) + '</h3>' +
                '<span class="dth-card-meta">' + e((latest.period_start || '—') + ' — ' + (latest.period_end || '—')) + '</span></div>' +
                kvs([
                    kv(t('grVisitors'), metricOrDash(consoleMetricSum(latest, 'visitors')), 'num'),
                    kv(t('grAcquisitions'), metricOrDash(consoleMetricSum(latest, 'acquisitions')), 'num'),
                    kv(t('grConversion'), conversion == null ? '—' : number(conversion, 2), 'num'),
                    kv(t('grClicks'), metricOrDash(consoleMetricSum(latest, 'clicks')), 'num'),
                    kv(t('grImpressions'), metricOrDash(consoleMetricSum(latest, 'impressions')), 'num')
                ], true) +
                '<p class="dth-foot">' + e(t('grConsoleLimit')) + '</p></section>' +
                gcs + action + note(t('grConsoleNote'));
        }
        if (play.loading && !play.data) return head + loadingNote();
        if (play.error === 'no_access') return head + deniedNote();
        const raw = play.data?.play_store_raw || project.play_store_raw || {};
        const store = play.data?.storefront || {};
        const country = store.reference_country || store.country || project.play_store_reference_country || raw.country || '—';
        const safety = play.data?.data_safety || raw.data_safety;
        return head +
            '<section class="dth-card"><div class="dth-card-head"><h3 class="dth-card-title">' + e(t('grPublicSnap', {c: country})) + '</h3>' +
            '<span class="dth-card-meta">' + e((play.data?.play_store_synced_at || '').slice(0, 10) || '—') + '</span></div>' +
            '<div class="dth-tiles">' +
            '<div class="dth-tile"><small>' + e(t('grPlayRating', {c: country})) + '</small><strong' + (raw.score == null ? ' class="is-sm"' : '') + '>' +
            e(raw.score == null ? t('grNoData') : number(raw.score)) + '</strong></div>' +
            '<div class="dth-tile"><small>' + e(t('grPlayRatings')) + '</small><strong' + (raw.ratings == null ? ' class="is-sm"' : '') + '>' +
            e(raw.ratings == null ? t('grNoData') : number(raw.ratings, 0)) + '</strong></div></div>' +
            kvs([
                kv(t('grLastUpdate'), raw.updated || raw.version || t('grNoData')),
                kv(t('grDataSafety'), safety ? t('grDataSafetyPresent') : t('grDataSafetyMissing'))
            ]) + '</section>' +
            note(t('grPlayPublicNote')) + note(t('grDataSafetyNote')) +
            '<button type="button" class="dth-primary dth-block" data-lf-action="passport">' + e(t('grOpenPassport')) + '</button>';
    }

    function renderCompare(project, analyticsState) {
        const id = Number(project.id || project.app_id);
        const analytics = analyticsState.data;
        const workspace = ensureWorkspace(id);
        const head = page(t('grCompareTitle'), t('grCompareLead'));
        if ((analyticsState.loading && !analytics) || (workspace.loading && !workspace.data)) return head + loadingNote();
        if (analyticsState.error === 'no_access' || workspace.error === 'no_access') return head + deniedNote();
        const dth = dailySeries(analytics, project);
        const report = (workspace.data?.reports || [])[0];
        const daily = report ? consoleDaily(report) : null;
        const overlap = overlapDays(dth, daily);
        const dthValues = (overlap.length ? dth.filter(row => overlap.includes(row.day)) : dth).map(row => row.installs);
        const seriesCard = (title, sub, total, chart, accent) => '<section class="dth-card"><div class="dth-card-head"><div>' +
            '<h3 class="dth-title-sm">' + e(title) + '</h3><span class="dth-note">' + e(sub) + '</span></div>' +
            '<span class="dth-metric-md"' + (accent ? ' style="color:var(--dth-primary)"' : '') + '>' + e(total) + '</span></div>' + chart + '</section>';
        let consoleBlock = '';
        if (!report) {
            consoleBlock = emptyCard('store', t('grConsoleOffTitle'), t('grCompareNoConsole'),
                '<button type="button" class="dth-secondary" data-lf-action="gr-play-console">' + e(t('grStartConsole')) + '</button>');
        } else if (!daily) {
            consoleBlock = seriesCard(t('grConsoleSeries'), (report.period_start || '—') + ' — ' + (report.period_end || '—'),
                metricOrDash(consoleMetricSum(report, 'acquisitions')), note(t('grCompareAggregate')));
        } else if (!overlap.length) {
            consoleBlock = emptyCard('calendar', t('grCompareNoOverlap'),
                t('grCompareNoOverlapBody', {a: report.period_start || '—', b: report.period_end || '—'}),
                '<button type="button" class="dth-secondary" data-lf-action="gr-play-console">' + e(t('grStartConsole')) + '</button>');
        } else {
            const values = daily.filter(row => overlap.includes(row.day)).map(row => row.value);
            consoleBlock = seriesCard(t('grConsoleSeries'), t('grAcquisitions'), number(values.reduce((a, b) => a + b, 0), 0),
                window.DthLive.chart(values, t('grConsoleSeries'), true));
        }
        const axis = overlap.length > 1
            ? '<div class="dth-axis"><span>' + e(overlap[0].slice(5)) + '</span><span>' + e(overlap[overlap.length - 1].slice(5)) + '</span></div>'
            : '';
        return head +
            seriesCard(t('grDthSeries'), t('grObservedInstalls'), number(dthValues.reduce((a, b) => a + b, 0), 0),
                dthValues.length ? window.DthLive.chart(dthValues, t('grDthSeries')) : note(t('lfCollecting')), true) +
            consoleBlock + axis + note(t('grCompareDisclaimer'));
    }

    function renderSearch(project) {
        const id = Number(project.id || project.app_id);
        const search = window.LiveSearchIntelligence?.ensureSummary ? window.LiveSearchIntelligence.ensureSummary(id) : {data: null, loading: false};
        const items = search.data?.items || [];
        const rows = items.slice(0, 8).map(entry => {
            let state = t('ovSearchUnmeasured'), accent = false, warn = false;
            if (entry.source_mode === 'sandbox') state = 'Sandbox';
            else if (entry.position != null) { state = '#' + number(entry.position, 0); accent = true; }
            else if (entry.quality === 'partial') { state = t('ovSearchPartial'); warn = true; }
            else if (entry.quality === 'empty') state = t('ovSearchEmptySerp');
            else if (entry.measured_at) state = t('ovSearchNotFound');
            return item({
                title: '«' + entry.query + '»',
                sub: [entry.country, entry.language].filter(Boolean).join(' · ') || '—',
                value: state, mono: !accent, accent, warn
            });
        }).join('');
        return page(t('grSearchTitle'), t('grSearchIndependent')) +
            (search.loading && !search.data ? loadingNote() : '') +
            (rows ? '<div class="dth-list">' + rows + '</div>'
                : emptyCard('search', t('grSearchTitle'), t('grSearchEmpty'))) +
            note(t('grSearchDepthNote')) +
            '<button type="button" class="dth-primary dth-block" data-lf-action="search">' + e(t('grOpenSearchWs')) + '</button>';
    }

    function renderSignals(project, analyticsState) {
        const analytics = analyticsState.data;
        const head = page(t('grSignalsTitle'), t('grSignalsLead'));
        if (analyticsState.loading && !analytics) return head + loadingNote();
        if (analyticsState.error === 'no_access') return head + deniedNote();
        if (!analytics) return head + errorNote();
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
            return '<article class="dth-card"><div class="dth-card-head"><span class="dth-event-kicker">' + icon('activity') + e(t('grFactModel')) + '</span>' +
                '<span class="dth-card-meta">' + e(analytics.window?.current_end || '—') + '</span></div>' +
                '<div class="dth-insight"><p><b>' + e(t('grObservationLabel')) + ':</b> ' + e(copy) + '</p></div>' +
                note(t('grSignalMeta', {code: signal.code, period: analytics.window?.current_end || '—'})) + '</article>';
        }).join('') : emptyCard('check', t('grSignalsNone'), t('grSignalsCalmBody'));
        const riskHtml = risks.length ? section(t('grRiskTitle'), '<div class="dth-list">' + risks.map(entry =>
            item({title: entry.code, small: true, value: entry.status || t('grNoData'), mono: true})
        ).join('') + '</div>') : '';
        return head + '<div class="dth-stack">' + signalHtml + '</div>' + riskHtml + note(t('grNoFakeAi'));
    }

    function loadingNote() { return note(t('pulseLoading')); }
    function deniedNote() { return note(t('pulseNoAccess')); }
    function errorNote() {
        return note(t('pulseError')) + '<button type="button" class="dth-secondary" data-lf-action="gr-retry">' + e(t('pulseRetry')) + '</button>';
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
    function headerAside(appId) {
        const view = stateOf(appId).view;
        if (view === 'pulse') {
            return '<button type="button" class="dth-context-aside" data-lf-action="gr-compare">' + e(t('grCompareWithPlay')) + '</button>';
        }
        if (view === 'indexes') return '<span class="dth-context-aside">' + e(t('grInternalModels')) + '</span>';
        return '';
    }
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

    window.LFGrowth = {render, act, hasNested, closeNested, headerAside, openView, reset, ensureAnalytics, stateOf};
})();
