/* LF-RESULTS-01: Standalone LIVE Results workspace backed by /live-results/summary. */
(function () {
    'use strict';
    const cache = new Map();
    const cacheAt = new Map();
    const errors = new Map();
    const inflight = new Set();
    const scopeByApp = new Map();
    const TTL_MS = 30000;

    function keyOf(appId, scope) { return Number(appId) + ':' + scope; }
    function getScope(appId) { return scopeByApp.get(Number(appId)) || 'live'; }
    function auth() { return window.Telegram?.WebApp?.initData || ''; }
    function apiBase() { return String(window.API_BASE || '/api').replace(/\/$/, ''); }
    function notify(appId) {
        try { window.dispatchEvent(new CustomEvent('live-results:updated', { detail: { appId: Number(appId) } })); } catch (_) {}
    }

    function invalidate(appId) {
        const prefix = Number(appId) + ':';
        for (const k of Array.from(cache.keys())) {
            if (k.startsWith(prefix)) { cache.delete(k); cacheAt.delete(k); errors.delete(k); }
        }
        notify(appId);
    }

    function loadSummary(appId, scope, force = false) {
        const id = Number(appId);
        const sc = scope || getScope(id);
        const k = keyOf(id, sc);
        const signed = auth();
        if (!id || !signed || inflight.has(k)) return;
        if (!force && cache.has(k) && (Date.now() - (cacheAt.get(k) || 0) < TTL_MS)) return;
        inflight.add(k);
        errors.delete(k);
        const url = apiBase() + '/apps/' + id + '/live-results/summary?scope=' + encodeURIComponent(sc) +
            '&init_data=' + encodeURIComponent(signed);
        fetch(url, { method: 'GET', cache: 'no-store', signal: AbortSignal.timeout(20000) })
            .then(async res => {
                const payload = await res.json();
                if (!res.ok || payload.status !== 'success' || !payload.summary) {
                    throw new Error(payload?.error || 'unavailable');
                }
                cache.set(k, payload.summary);
                cacheAt.set(k, Date.now());
            })
            .catch(err => {
                errors.set(k, (err && err.message) || 'unavailable');
            })
            .finally(() => {
                inflight.delete(k);
                notify(id);
            });
    }

    function ensureSummary(appId, scope, force = false) {
        const id = Number(appId);
        const sc = scope || getScope(id);
        const k = keyOf(id, sc);
        loadSummary(id, sc, force);
        const data = cache.get(k) || null;
        return {
            scope: sc,
            loaded: cache.has(k),
            loading: inflight.has(k) && !data,
            error: errors.get(k) || null,
            data
        };
    }

    function render(project, icon, t, e, number) {
        const appId = Number(project.id || project.app_id);
        const st = ensureSummary(appId);
        const sc = st.scope;
        const d = st.data;
        const hasMulti = !!(d?.meta?.has_multiple_runs);
        const scopeOpts = hasMulti ? ['live', 'current', 'all'] : ['live', 'all'];
        const scopeLabels = { live: 'LIVE', current: t('resScopeCurrent'), all: t('resScopeAll') };

        const scopeBar = '<div class="lf-res-scopes" role="tablist" aria-label="' + e(t('lfResults')) + '">' +
            scopeOpts.map(opt => '<button type="button" role="tab" data-lf-action="res-scope-' + opt + '" aria-selected="' + (sc === opt) + '">' + e(scopeLabels[opt]) + '</button>').join('') +
            '</div>';

        if (st.loading) {
            return '<section class="lf-section lf-results-ws">' + scopeBar +
                '<div class="lf-res-state"><p class="lf-note">' + e(t('resLoading')) + '</p></div></section>';
        }
        if (st.error && !d) {
            return '<section class="lf-section lf-results-ws">' + scopeBar +
                '<div class="lf-res-state"><p class="lf-note">' + e(t('resError')) + '</p>' +
                '<button type="button" class="lf-link" data-lf-action="res-retry">' + e(t('ovSearchRetry')) + '</button></div></section>';
        }
        if (!d) {
            return '<section class="lf-section lf-results-ws">' + scopeBar +
                '<div class="lf-res-state"><p class="lf-note">' + e(t('resLoading')) + '</p></div></section>';
        }

        const pTotal = Number(d.pending?.total || 0);
        const pPrev = Number(d.pending?.previous_period || 0);
        const pendingSub = pPrev > 0
            ? t('resPendingPrev', { n: number(pPrev) })
            : (pTotal > 0 ? t('resPendingSub') : t('resPendingClear'));
        const pendingCard = '<button type="button" class="lf-res-pending' + (pTotal > 0 ? ' has-items' : '') + '" data-lf-action="res-pending">' +
            icon('inbox') +
            '<span class="lf-res-pending-copy"><strong>' + e(t('resPendingTitle')) + '</strong><small>' + e(pendingSub) + '</small></span>' +
            '<em class="lf-res-pending-num">' + number(pTotal) + '</em>' + icon('chev') + '</button>';

        const fb = d.feedback || {};
        const bugs = fb.bugs || { total: 0, pending: 0 };
        const ideas = fb.ideas || { total: 0, pending: 0 };
        const imps = fb.impressions || { total: 0, pending: 0 };

        const miniFb = (action, glyph, cls, labelKey, item) =>
            '<button type="button" class="lf-res-mini" data-lf-action="' + action + '">' +
            '<span class="lf-res-mini-top ' + cls + '">' + icon(glyph) +
            (item.pending > 0 ? '<i class="lf-res-dot" title="' + e(number(item.pending)) + '"></i>' : '') +
            '</span><strong>' + number(item.total) + '</strong><small>' + e(t(labelKey)) + '</small></button>';

        const feedbackSection = '<div class="lf-res-group"><span class="lf-res-glabel">' + e(t('resGroupFeedback')) + '</span>' +
            '<div class="lf-res-fb-grid">' +
            miniFb('res-bugs', 'bug', 'is-bug', 'resBugs', bugs) +
            miniFb('res-ideas', 'bulb', 'is-idea', 'resIdeas', ideas) +
            miniFb('res-impressions', 'message', 'is-imp', 'resImpressions', imps) +
            '</div></div>';

        const scData = d.scenarios || { accepted: 0, pending: 0, total: 0 };
        const rep = d.reports || { total: 0, with_comments: 0, with_video: 0, first_text_proof_id: 0, first_video_proof_id: 0 };
        const scenariosCard = '<button type="button" class="lf-res-card" data-lf-action="res-scenarios">' +
            '<div class="lf-res-card-head"><span>' + icon('tasks') + '<strong>' + e(t('resScenarios')) + '</strong></span>' + icon('chev') + '</div>' +
            '<div class="lf-res-sc-stats">' +
            '<div><strong class="is-big">' + number(scData.accepted) + '</strong><small>' + e(t('resScAccepted')) + '</small></div>' +
            '<div><strong class="' + (scData.pending > 0 ? 'is-warn' : '') + '">' + number(scData.pending) + '</strong><small>' + e(t('resScPending')) + '</small></div>' +
            '</div></button>';

        const reportsCard = '<div class="lf-res-card lf-res-reports">' +
            '<button type="button" class="lf-res-card-head" data-lf-action="res-reports-all">' +
            '<span>' + icon('tasks') + '<strong>' + e(t('resReportsTitle')) + '</strong></span>' +
            '<span class="lf-res-head-right"><b>' + number(rep.total) + '</b>' + icon('chev') + '</span></button>' +
            '<div class="lf-res-rep-grid">' +
            '<button type="button" class="lf-res-subcard" data-lf-action="res-reports-text">' +
            icon('message') + '<strong>' + number(rep.with_comments) + '</strong><small>' + e(t('resReportsText')) + '</small></button>' +
            '<button type="button" class="lf-res-subcard" data-lf-action="res-reports-video">' +
            icon('video') + '<strong>' + number(rep.with_video) + '</strong><small>' + e(t('resReportsVideo')) + '</small></button>' +
            '</div></div>';

        const testingSection = '<div class="lf-res-group"><span class="lf-res-glabel">' + e(t('resGroupTesting')) + '</span>' +
            scenariosCard + reportsCard + '</div>';

        const cov = d.coverage || { models_count: 0, android_versions_count: 0, countries_count: 0, screenshots_count: 0 };
        const covTile = (action, glyph, val, labelKey) =>
            '<button type="button" class="lf-res-cov-tile" data-lf-action="' + action + '">' +
            '<div class="lf-res-cov-top">' + icon(glyph) + icon('chev') + '</div>' +
            '<strong>' + number(val) + '</strong><small>' + e(t(labelKey)) + '</small></button>';

        const coverageSection = '<div class="lf-res-group"><span class="lf-res-glabel">' + e(t('resGroupCoverage')) + '</span>' +
            '<div class="lf-res-cov-grid">' +
            covTile('res-models', 'phone', cov.models_count, 'resModels') +
            covTile('res-android', 'layers', cov.android_versions_count, 'resAndroid') +
            covTile('res-countries', 'globe', cov.countries_count, 'resCountries') +
            covTile('res-screenshots', 'camera', cov.screenshots_count, 'resScreenshots') +
            '</div></div>';

        const arch = d.archive || {};
        const archCount = Number(arch.closed_reports_count || 0) + Number(arch.closed_feedback_count || 0);
        const archDesc = arch.has_closed_history
            ? (arch.closed_reviews_count > 0
                ? t('resArchiveDescReviews', { r: number(arch.closed_reports_count || 0), f: number(arch.closed_feedback_count || 0), rev: number(arch.closed_reviews_count) })
                : t('resArchiveDesc', { r: number(arch.closed_reports_count || 0), f: number(arch.closed_feedback_count || 0) }))
            : t('resArchiveEmpty');
        const archiveCard = '<button type="button" class="lf-res-archive" data-lf-action="res-archive"' + (arch.has_closed_history ? '' : ' disabled') + '>' +
            icon('archive') +
            '<span class="lf-res-archive-copy"><strong>' + e(t('resArchiveTitle')) + '</strong><small>' + e(archDesc) + '</small></span>' +
            (arch.has_closed_history ? '<em class="lf-value">' + number(archCount) + '</em>' + icon('chev') : '') +
            '</button>';

        return '<section class="lf-section lf-results-ws">' + scopeBar + pendingCard +
            feedbackSection + testingSection + coverageSection + archiveCard +
            '<p class="lf-note lf-res-footnote">' + e(t('resLocalFlagsNote')) + '</p></section>';
    }

    function act(action, appId) {
        const id = Number(appId);
        const sc = getScope(id);
        const d = cache.get(keyOf(id, sc));
        const covScope = sc === 'all' ? 'all' : 'current';

        if (action === 'res-scope-live' || action === 'res-scope-current' || action === 'res-scope-all') {
            const next = action.replace('res-scope-', '');
            scopeByApp.set(id, next);
            loadSummary(id, next);
            notify(id);
            return;
        }
        if (action === 'res-retry') { loadSummary(id, sc, true); notify(id); return; }
        if (action === 'res-pending') {
            window.openProjectFeedback?.(id, false, { preferUnprocessed: true });
            return;
        }
        if (action === 'res-bugs') {
            window.openProjectResultsFeedback?.(id, 'bug', 0, !!(d?.feedback?.bugs?.pending > 0));
            return;
        }
        if (action === 'res-ideas') {
            window.openProjectResultsFeedback?.(id, 'idea', 0, !!(d?.feedback?.ideas?.pending > 0));
            return;
        }
        if (action === 'res-impressions') {
            window.openProjectResultsFeedback?.(id, 'project_impression', 0, !!(d?.feedback?.impressions?.pending > 0));
            return;
        }
        if (action === 'res-scenarios') {
            window.openProjectResultsFeedback?.(id, 'scenario', 0, !!(d?.scenarios?.pending > 0));
            return;
        }
        if (action === 'res-reports-all' || action === 'res-models') {
            window.openProjectCoverage?.(id, 'models', { scope: covScope });
            return;
        }
        if (action === 'res-reports-text') {
            const pid = Number(d?.reports?.first_text_proof_id || 0);
            if (pid > 0 && window.openProjectResultsReport) {
                window.openProjectResultsReport(id, pid, 0, 0, 'text', false);
            } else {
                window.openProjectCoverage?.(id, 'models', { modelFilter: 'text', scope: covScope });
            }
            return;
        }
        if (action === 'res-reports-video') {
            const pid = Number(d?.reports?.first_video_proof_id || 0);
            if (pid > 0 && window.openProjectResultsReport) {
                window.openProjectResultsReport(id, pid, 0, 0, 'video', false);
            } else {
                window.openProjectCoverage?.(id, 'models', { modelFilter: 'video', scope: covScope });
            }
            return;
        }
        if (action === 'res-android') { window.openProjectCoverage?.(id, 'android', { scope: covScope }); return; }
        if (action === 'res-countries') { window.openProjectCoverage?.(id, 'countries', { scope: covScope }); return; }
        if (action === 'res-screenshots') {
            if ((d?.coverage?.screenshots_count || 0) > 0 && window.openContinuousCoverageGallery) {
                window.openContinuousCoverageGallery(id, { scope: covScope });
            } else {
                window.openProjectCoverage?.(id, 'overview', { scope: covScope });
            }
            return;
        }
        if (action === 'res-archive') {
            window.openProjectCoverage?.(id, 'overview', { scope: 'all' });
        }
    }

    window.addEventListener('live-results:refresh', event => {
        const appId = Number(event.detail?.appId || 0);
        if (appId > 0) invalidate(appId);
    });

    window.LFResults = { render, act, ensureSummary, invalidate };
})();
