/* LF-UX-IMPLEMENTATION-02: Results workspace on the LIVE design system.
   Reuses /live-results/summary, /projects/{id}/feedback and existing owner handlers. */
(function () {
    'use strict';
    const cache = new Map();
    const cacheAt = new Map();
    const errors = new Map();
    const inflight = new Set();
    const scopeByApp = new Map();
    const listCache = new Map();
    const listAt = new Map();
    const listErr = new Map();
    const listInflight = new Set();
    const ui = new Map();
    const TTL_MS = 30000;
    const LIST_TTL = 30000;

    function keyOf(appId, scope) { return Number(appId) + ':' + scope; }
    function getScope(appId) { return scopeByApp.get(Number(appId)) || 'live'; }
    function auth() {
        return (typeof getTelegramInitDataRaw === 'function' ? getTelegramInitDataRaw() : '') ||
            window.Telegram?.WebApp?.initData || '';
    }
    function apiBase() { return String(window.API_BASE || '/api').replace(/\/$/, ''); }
    function notify(appId) {
        try { window.dispatchEvent(new CustomEvent('live-results:updated', { detail: { appId: Number(appId) } })); } catch (_) {}
    }
    function stateOf(appId) {
        const id = Number(appId);
        if (!ui.has(id)) {
            ui.set(id, {
                view: 'home', category: 'bug', query: '', status: 'all',
                selected: 0, queue: [], queueIndex: 0, deferred: [],
                processed: 0, scroll: 0, coverageOpen: false
            });
        }
        return ui.get(id);
    }
    function isOpen(status) {
        if (typeof isOpenFeedbackStatus === 'function') return isOpenFeedbackStatus(status);
        return ['pending', 'new', 'processing', 'needs_reply'].includes(String(status || '').toLowerCase());
    }
    function inScope(item, project, scope) {
        if (scope === 'all') return true;
        const run = Math.max(1, Number(item.run_iteration || 1));
        const current = Math.max(1, Number(project.run_iteration || 1));
        if (scope === 'current') return run === current;
        const liveAt = Date.parse(project.live_activated_at || '');
        const ts = Date.parse(item.created_at || '');
        if (scope === 'live') return !Number.isFinite(liveAt) || !Number.isFinite(ts) || ts >= liveAt;
        if (scope === 'closed') return Number.isFinite(liveAt) && Number.isFinite(ts) && ts < liveAt;
        return true;
    }
    function typeOf(item) {
        const raw = String(item.type || 'bug').toLowerCase();
        if (raw === 'idea') return 'idea';
        if (raw === 'project_impression') return 'project_impression';
        if (raw === 'scenario') return 'scenario';
        if (raw.startsWith('google_play_review') || raw === 'review' || raw === 'play_review') return 'review';
        return 'bug';
    }
    function titleOf(item) {
        const text = String(item.message_text || '').trim();
        if (!text) return '#' + item.id;
        return text.length > 72 ? text.slice(0, 72) + '…' : text;
    }
    function authorOf(item) {
        const handle = item.tester_username ? '@' + String(item.tester_username).replace(/^@/, '') : '';
        return handle || item.tester_full_name || ('#' + (item.tester_id || ''));
    }
    function seenLocally(appId, feedbackId) {
        try {
            const raw = JSON.parse(localStorage.getItem('results_seen_' + appId) || '{}');
            return Array.isArray(raw.seen_feedback) && raw.seen_feedback.map(Number).includes(Number(feedbackId));
        } catch (_) { return false; }
    }
    function markSeenLocally(appId, feedbackId) {
        try {
            const key = 'results_seen_' + appId;
            const raw = JSON.parse(localStorage.getItem(key) || '{}');
            const seen = new Set((raw.seen_feedback || []).map(Number));
            seen.add(Number(feedbackId));
            raw.seen_feedback = [...seen];
            localStorage.setItem(key, JSON.stringify(raw));
        } catch (_) {}
    }

    function invalidate(appId) {
        const prefix = Number(appId) + ':';
        for (const k of Array.from(cache.keys())) {
            if (k.startsWith(prefix)) { cache.delete(k); cacheAt.delete(k); errors.delete(k); }
        }
        listCache.delete(Number(appId));
        listAt.delete(Number(appId));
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
        fetch(apiBase() + '/apps/' + id + '/live-results/summary?scope=' + encodeURIComponent(sc) +
            '&init_data=' + encodeURIComponent(signed), { method: 'GET', cache: 'no-store', signal: AbortSignal.timeout(20000) })
            .then(async res => {
                const payload = await res.json();
                if (!res.ok || payload.status !== 'success' || !payload.summary) throw new Error(payload?.error || 'unavailable');
                cache.set(k, payload.summary);
                cacheAt.set(k, Date.now());
            })
            .catch(err => errors.set(k, (err && err.message) || 'unavailable'))
            .finally(() => { inflight.delete(k); notify(id); });
    }

    function ensureSummary(appId, scope, force = false) {
        const id = Number(appId);
        const sc = scope || getScope(id);
        const k = keyOf(id, sc);
        loadSummary(id, sc, force);
        return { scope: sc, loaded: cache.has(k), loading: inflight.has(k) && !cache.has(k), error: errors.get(k) || null, data: cache.get(k) || null };
    }

    function loadList(appId, force = false) {
        const id = Number(appId);
        if (!id || listInflight.has(id)) return;
        if (!force && listCache.has(id) && Date.now() - (listAt.get(id) || 0) < LIST_TTL) return;
        listInflight.add(id);
        listErr.delete(id);
        const done = payload => {
            listCache.set(id, Array.isArray(payload) ? payload : (payload.feedback || []));
            listAt.set(id, Date.now());
        };
        const fail = err => listErr.set(id, (err && err.message) || 'unavailable');
        const finish = () => { listInflight.delete(id); notify(id); };
        if (typeof fetchProjectFeedbackPayload === 'function') {
            fetchProjectFeedbackPayload(id, 'all').then(done).catch(fail).finally(finish);
            return;
        }
        const signed = auth();
        fetch(apiBase() + '/projects/' + id + '/feedback?init_data=' + encodeURIComponent(signed), { cache: 'no-store' })
            .then(async res => {
                const payload = await res.json();
                if (!res.ok || payload.status !== 'success') throw new Error('unavailable');
                done(payload);
            }).catch(fail).finally(finish);
    }

    function itemsOf(project) {
        const id = Number(project.id || project.app_id);
        const scope = getScope(id);
        return (listCache.get(id) || []).filter(item => inScope(item, project, scope));
    }

    function scopedItems(project, category, status, query) {
        const q = String(query || '').trim().toLowerCase();
        return itemsOf(project).filter(item => {
            if (category && category !== 'all' && typeOf(item) !== category) return false;
            if (status === 'new' && !isOpen(item.status)) return false;
            if (status === 'reviewed' && isOpen(item.status)) return false;
            if (!q) return true;
            return (titleOf(item) + ' ' + authorOf(item) + ' ' + (item.message_text || '')).toLowerCase().includes(q);
        });
    }

    function hasMaterials(summary) {
        if (!summary) return false;
        const fb = summary.feedback || {};
        const total = Number(fb.bugs?.total || 0) + Number(fb.ideas?.total || 0) + Number(fb.impressions?.total || 0) +
            Number(summary.scenarios?.total || 0) + Number(summary.reports?.total || 0) + Number(summary.coverage?.screenshots_count || 0);
        return total > 0;
    }

    function whenOf(item) {
        const ts = Date.parse(item.created_at || '');
        if (!Number.isFinite(ts)) return '';
        return new Intl.DateTimeFormat(window.lang === 'en' ? 'en' : 'ru', {day: 'numeric', month: 'short'}).format(new Date(ts));
    }
    function kindLabel(item, t) {
        const kind = typeOf(item);
        if (kind === 'idea') return t('resIdeas');
        if (kind === 'project_impression') return t('resImpressions');
        if (kind === 'scenario') return t('resScenarios');
        return t('resBugs');
    }
    function stateTag(project, item, t, e) {
        const open = isOpen(item.status);
        return '<span class="dth-res-state' + (open ? ' is-new' : '') + '">' + e(open ? t('resFilterNew') : t('resFilterReviewed')) +
            (seenLocally(Number(project.id), item.id) ? ' · ' + e(t('resSeenLocal')) : '') + '</span>';
    }

    function renderHome(project, icon, t, e, number, st, summary) {
        const appId = Number(project.id || project.app_id);
        const sc = st.scope;
        const d = summary.data;
        const hasMulti = !!(d?.meta?.has_multiple_runs);
        const scopeOpts = hasMulti ? ['live', 'current', 'all'] : ['live', 'all'];
        const scopeLabels = { live: t('resScopeLive'), current: t('resScopeCurrent'), all: t('resScopeAll') };
        const scopeBar = '<div class="dth-seg" role="tablist">' +
            scopeOpts.map(opt => '<button type="button" data-lf-action="res-scope-' + opt + '" aria-pressed="' + (sc === opt) + '">' + e(scopeLabels[opt]) + '</button>').join('') +
            '</div>';
        const wrap = body => '<section class="dth-workspace lf-results-ws">' + body + '</section>';
        const note = text => '<p class="dth-note">' + e(text) + '</p>';
        const item = window.DthLive.item;

        if (summary.loading) return wrap(scopeBar + note(t('resLoading')));
        if (summary.error && !d) {
            return wrap(scopeBar + note(t('resError')) +
                '<button type="button" class="dth-secondary" data-lf-action="res-retry">' + e(t('ovSearchRetry')) + '</button>');
        }
        if (!d) return wrap(scopeBar + note(t('resLoading')));

        if (!hasMaterials(d) && !(d.archive && d.archive.has_closed_history)) {
            return wrap(
                '<section class="dth-card dth-empty"><span class="dth-badge">' + icon('inbox') + '</span>' +
                '<div class="dth-stack" style="gap:4px"><h2 class="dth-h2">' + e(t('resEmptyTitle')) + '</h2><p>' + e(t('resEmptyBody')) + '</p></div>' +
                '<button type="button" class="dth-primary" data-lf-action="open-people">' + e(t('resEmptyCta')) + '</button></section>' +
                '<section class="dth-section"><h3 class="dth-group-title">' + e(t('resEmptyNext')) + '</h3><div class="dth-list">' +
                item({icon: 'bug', title: t('resEmptyFb'), sub: t('resEmptyFbHint'), small: true, wrap: true, top: true}) +
                item({icon: 'route', title: t('resEmptyCheck'), sub: t('resEmptyCheckHint'), small: true, wrap: true, top: true}) +
                item({icon: 'phone', title: t('resEmptyCov'), sub: t('resEmptyCovHint'), small: true, wrap: true, top: true}) +
                '</div></section>');
        }

        const awaiting = Number(d.pending?.in_scope || 0);
        const unseen = window.ProjectResults?.getUnseenCounts ? window.ProjectResults.getUnseenCounts(project) : null;
        const unseenReports = Number((unseen?.newText || 0) + (unseen?.newVideo || 0));
        const attention = awaiting > 0 || unseenReports > 0;
        const head = '<div class="dth-stack" style="gap:8px">' +
            (attention ? '' : '<div class="dth-calm"><span>' + icon('check') + e(t('resCalm')) + '</span></div>') + scopeBar + '</div>';

        const tiles = [];
        if (unseenReports > 0) tiles.push('<div class="dth-tile"><small>' + e(t('resUnseenLocal')) + '</small><strong>' + number(unseenReports) + '</strong></div>');
        if (awaiting > 0) tiles.push('<div class="dth-tile"><small>' + e(t('resAwaiting')) + '</small><strong>' + number(awaiting) + '</strong></div>');
        const attentionBlock = attention ? '<section class="dth-card is-roomy is-raised" aria-label="' + e(t('resNeedAction')) + '">' +
            '<div class="dth-card-head"><h2 class="dth-h2">' + e(t('resNeedAction')) + '</h2><span class="dth-card-meta">LIVE</span></div>' +
            '<div class="dth-tiles"' + (tiles.length === 1 ? ' style="grid-template-columns:1fr"' : '') + '>' + tiles.join('') + '</div>' +
            (awaiting > 0 ? '<button type="button" class="dth-primary" data-lf-action="res-queue">' + e(t('resStartQueue')) + icon('arrow') + '</button>' : '') +
            '<p class="dth-foot">' + e(t('resCountersDistinct')) + '</p></section>' : '';

        const fb = d.feedback || {};
        const fbSub = entry => Number(entry?.pending || 0) > 0 ? t('resNewN', {n: number(entry.pending)}) : t('resNoneNew');
        const feedback = '<section class="dth-section" aria-label="' + e(t('resGroupFeedback')) + '">' +
            '<div class="dth-section-head"><h2 class="dth-h2">' + e(t('resGroupFeedback')) + '</h2>' +
            '<button type="button" class="dth-link" data-lf-action="res-list-bug">' + e(t('resOpenList')) + '</button></div>' +
            '<div class="dth-list">' +
            item({action: 'res-list-bug', icon: 'bug', title: t('resBugs'), sub: fbSub(fb.bugs), value: number(fb.bugs?.total || 0)}) +
            item({action: 'res-list-idea', icon: 'bulb', title: t('resIdeas'), sub: fbSub(fb.ideas), value: number(fb.ideas?.total || 0)}) +
            item({action: 'res-list-project_impression', icon: 'message', title: t('resImpressions'), sub: t('resImpressionsHint'), value: number(fb.impressions?.total || 0)}) +
            '</div></section>';

        const stat = (action, glyph, count, title, hint) => '<button type="button" class="dth-stat" data-lf-action="' + action + '">' +
            '<div>' + icon(glyph) + '<span class="dth-metric-md">' + number(count) + '</span></div>' +
            '<div><span class="dth-title-sm">' + e(title) + '</span><span class="dth-sub">' + e(hint) + '</span></div></button>';
        const check = '<section class="dth-section" aria-label="' + e(t('resGroupTesting')) + '">' +
            '<h2 class="dth-h2">' + e(t('resGroupTesting')) + '</h2><div class="dth-stats">' +
            stat('res-list-scenario', 'route', d.scenarios?.total || 0, t('resScenarios'), t('resScenariosHint')) +
            stat('res-reports-all', 'tasks', d.reports?.total || 0, t('resReportsTitle'), t('resReportsHint')) +
            '</div></section>';

        const cov = d.coverage || {};
        const open = !!stateOf(appId).coverageOpen;
        const coverage = '<section class="dth-card" aria-label="' + e(t('resCoverageTitle')) + '">' +
            '<button type="button" class="dth-rel-head" data-lf-action="res-toggle-coverage" aria-expanded="' + open + '">' +
            '<div><h3 class="dth-card-title">' + e(t('resCoverageTitle')) + '</h3><span class="dth-sub">' +
            e(t('resCoverageLine', { m: number(cov.models_count || 0), a: number(cov.android_versions_count || 0), s: number(cov.screenshots_count || 0) })) +
            '</span></div><span class="dth-more" aria-hidden="true" style="min-height:0">' + icon('down') + '</span></button>' +
            (open ? '<div class="dth-list dth-accordion" style="border-radius:12px">' +
                item({action: 'res-models', title: t('resModels'), small: true, value: number(cov.models_count || 0), mono: true}) +
                item({action: 'res-android', title: t('resAndroid'), small: true, value: number(cov.android_versions_count || 0), mono: true}) +
                item({action: 'res-countries', title: t('resCountries'), small: true, value: number(cov.countries_count || 0), mono: true}) +
                item({action: 'res-screenshots', title: t('resScreenshots'), small: true, value: number(cov.screenshots_count || 0), mono: true}) +
                '</div>' : '') + '</section>';

        const arch = d.archive || {};
        const archive = '<div class="dth-list">' + item({
            action: 'res-archive', icon: 'archive', title: t('resArchiveTitle'), small: true, disabled: !arch.has_closed_history,
            sub: arch.has_closed_history ? t('resArchiveDesc', {r: number(arch.closed_reports_count || 0), f: number(arch.closed_feedback_count || 0)}) : t('resArchiveEmpty')
        }) + '</div>';

        return wrap(head + attentionBlock + feedback + check + coverage + archive + note(t('resLocalFlagsNote')));
    }

    function renderList(project, t, e, number) {
        const id = Number(project.id);
        loadList(id);
        const st = stateOf(id);
        const cats = [['bug', 'resBugs'], ['idea', 'resIdeas'], ['project_impression', 'resImpressions'], ['scenario', 'resScenarios']];
        if (listInflight.has(id) && !listCache.has(id)) return '<section class="dth-workspace lf-results-ws"><p class="dth-note">' + e(t('dthLoading')) + '</p></section>';
        if (listErr.get(id) && !listCache.has(id)) return '<section class="dth-workspace lf-results-ws"><p class="dth-note">' + e(t('resError')) + '</p></section>';
        const rows = scopedItems(project, st.category, st.status, st.query);
        return '<section class="dth-workspace lf-results-ws is-list">' +
            '<div class="dth-seg">' + cats.map(([key, label]) =>
                '<button type="button" data-lf-action="res-list-' + key + '" aria-pressed="' + (st.category === key) + '">' + e(t(label)) + '</button>').join('') + '</div>' +
            '<div class="dth-stack" style="gap:8px"><input type="search" class="dth-search" data-lf-results-search value="' + e(st.query) + '" placeholder="' + e(t('resSearch')) + '">' +
            '<div class="dth-toolbar">' +
            [['all', 'dthFilterAll'], ['new', 'resFilterNew'], ['reviewed', 'resFilterReviewed']].map(([key, label]) =>
                '<button type="button" class="dth-chip" data-lf-action="res-status-' + key + '" aria-pressed="' + (st.status === key) + '">' + e(t(label)) + '</button>').join('') +
            '</div></div>' +
            (st.category === 'project_impression' ? '<p class="dth-note">' + e(t('resImpressionsHint')) + '</p>' : '') +
            '<div class="dth-stack">' +
            (rows.length ? rows.map(item => '<button type="button" class="dth-rel" data-lf-action="res-open-' + Number(item.id) + '">' +
                '<div class="dth-status-line">' + stateTag(project, item, t, e).replace('</span>', ' · LIVE</span>') +
                '<span class="dth-card-meta">' + e(whenOf(item)) + '</span></div>' +
                '<div class="dth-rel-name">' + e(titleOf(item)) + '</div>' +
                '<div class="dth-rel-meta notranslate">' + e([authorOf(item), item.device_info_public_line].filter(Boolean).join(' · ')) + '</div></button>').join('') :
                '<section class="dth-card dth-empty"><p>' + e(t('resListEmpty')) + '</p></section>') +
            '</div></section>';
    }

    function currentItem(project) {
        const st = stateOf(project.id);
        return itemsOf(project).find(item => Number(item.id) === Number(st.selected)) ||
            (listCache.get(Number(project.id)) || []).find(item => Number(item.id) === Number(st.selected)) || null;
    }

    function actionButtons(project, item, t, e, queueMode) {
        const open = isOpen(item.status);
        const impression = typeOf(item) === 'project_impression';
        const ic = window.LFProjectSpace?.icon || (() => '');
        const decision = open && !impression
            ? '<button type="button" class="dth-primary dth-block" data-lf-action="res-accept-' + Number(item.id) + '">' + ic('check') + e(t('resAccept')) + '</button>' +
              '<div class="dth-actions">' +
              (queueMode ? '<button type="button" class="dth-secondary" data-lf-action="res-defer">' + ic('clock') + e(t('resDefer')) + '</button>' : '') +
              '<button type="button" class="dth-quiet' + (queueMode ? '' : ' is-wide') + '" data-lf-action="res-reject-' + Number(item.id) + '">' + ic('close') + e(t('resReject')) + '</button></div>'
            : (queueMode ? '<button type="button" class="dth-secondary dth-block" data-lf-action="res-defer">' + ic('clock') + e(t('resDefer')) + '</button>' : '');
        const view = '<div class="dth-actions">' +
            '<button type="button" class="dth-quiet is-wide" data-lf-action="res-seen-' + Number(item.id) + '">' + ic('eye') + e(t('resMarkSeen')) + '</button>' +
            '<button type="button" class="dth-quiet' + (item.tester_id ? '' : ' is-wide') + '" data-lf-action="res-full-' + Number(item.id) + '">' + e(t('resOpenFull')) + '</button>' +
            (item.tester_id ? '<button type="button" class="dth-quiet" data-lf-action="res-author-' + Number(item.tester_id) + '">' + e(t('resOpenAuthor')) + '</button>' : '') +
            '</div>';
        return '<section class="dth-stack" style="gap:10px" aria-label="' + e(t('resAccept')) + '">' + decision + view + '</section>' +
            '<p class="dth-note">' + e(t('resActionsNote')) + '</p>';
    }

    function renderDetail(project, t, e, queueMode) {
        const id = Number(project.id);
        loadList(id);
        const st = stateOf(id);
        const item = currentItem(project);
        if (!item) return '<section class="dth-workspace lf-results-ws"><p class="dth-note">' + e(t('resMissing')) + '</p></section>';
        const mediaCount = (item.media_urls || item.tg_file_ids || []).length || (item.tg_file_id ? 1 : 0);
        const device = item.device_info_public_line || '';
        const ic = window.LFProjectSpace?.icon || (() => '');
        const scenario = typeOf(item) === 'scenario' && window.LiveScenarioUI?.evidenceSlot
            ? window.LiveScenarioUI.evidenceSlot(item.id) : '';
        const queueHead = queueMode
            ? '<div class="dth-progress" style="height:6px" aria-hidden="true"><i style="width:' + (st.queue.length ? Math.round((st.queueIndex + 1) * 100 / st.queue.length) : 0) + '%"></i></div>'
            : '';
        const nav = queueMode
            ? '<div class="dth-card-head dth-queue-nav">' +
              '<button type="button" class="dth-quiet" data-lf-action="res-queue-prev"' + (st.queueIndex <= 0 ? ' disabled' : '') + '>' + e(t('resPrev')) + '</button>' +
              '<span class="dth-note">' + e(t('resQueueDone', { n: st.processed })) + '</span>' +
              '<button type="button" class="dth-secondary" data-lf-action="res-queue-next"' + (st.queueIndex >= st.queue.length - 1 ? ' disabled' : '') + '>' + e(t('resNext')) + ic('chev') + '</button></div>'
            : '';
        return '<section class="dth-workspace lf-results-ws">' + queueHead +
            '<article class="dth-card is-roomy">' +
            '<div class="dth-status-line"><span>' + e(kindLabel(item, t)) + ' · ' + stateTag(project, item, t, e) + '</span>' +
            '<span class="dth-card-meta">' + e(whenOf(item)) + '</span></div>' +
            '<div class="dth-stack" style="gap:4px"><h2 class="dth-h2">' + e(titleOf(item)) + '</h2>' +
            '<p class="dth-sub notranslate" style="margin:0">' + e(authorOf(item)) + (device ? ' · ' + e(device) : '') + '</p></div>' +
            (item.message_text ? '<p class="dth-body">' + e(item.message_text) + '</p>' : '') +
            (mediaCount ? '<button type="button" class="dth-attach" data-lf-action="res-full-' + Number(item.id) + '">' + ic('camera') +
                '<span>' + e(t('resOpenMedia', { n: mediaCount })) + '</span><em>' + e(t('dthMore')) + '</em></button>' : '') +
            scenario + '</article>' +
            (device ? '<section class="dth-card"><div class="dth-kv"><span>' + e(t('resDevice')) + '</span><strong class="is-num">' + e(device) + '</strong></div></section>' : '') +
            actionButtons(project, item, t, e, queueMode) + nav +
            '</section>';
    }

    function render(project, icon, t, e, number) {
        const appId = Number(project.id || project.app_id);
        const st = ensureSummary(appId);
        const view = stateOf(appId);
        if (view.view === 'list') return renderList(project, t, e, number);
        if (view.view === 'detail') return renderDetail(project, t, e, false);
        if (view.view === 'queue') return renderDetail(project, t, e, true);
        return renderHome(project, icon, t, e, number, st, st);
    }

    function buildQueue(project) {
        const st = stateOf(project.id);
        loadList(project.id);
        const deferred = new Set(st.deferred.map(Number));
        st.queue = itemsOf(project).filter(item => isOpen(item.status) && !deferred.has(Number(item.id))).map(item => Number(item.id));
        st.queueIndex = Math.min(st.queueIndex, Math.max(0, st.queue.length - 1));
        st.selected = st.queue[st.queueIndex] || 0;
        st.view = st.queue.length ? 'queue' : 'home';
    }

    function act(action, appId) {
        const id = Number(appId);
        const sc = getScope(id);
        const d = cache.get(keyOf(id, sc));
        const covScope = sc === 'all' ? 'all' : 'current';
        const st = stateOf(id);
        const project = (window.myProjects || []).find(p => Number(p.id || p.app_id) === id) || { id };

        if (action === 'res-scope-live' || action === 'res-scope-current' || action === 'res-scope-all') {
            scopeByApp.set(id, action.replace('res-scope-', ''));
            loadSummary(id, getScope(id));
            notify(id);
            return;
        }
        if (action === 'res-retry') { loadSummary(id, sc, true); loadList(id, true); notify(id); return; }
        if (action === 'res-home') { st.view = 'home'; notify(id); return; }
        if (action === 'res-toggle-coverage') { st.coverageOpen = !st.coverageOpen; notify(id); return; }
        if (action && action.startsWith('res-list-')) {
            st.view = 'list';
            st.category = action.slice('res-list-'.length);
            st.scroll = window.scrollY;
            loadList(id);
            notify(id);
            return;
        }
        if (action && action.startsWith('res-status-')) { st.status = action.slice('res-status-'.length); notify(id); return; }
        if (action && action.startsWith('res-open-')) {
            st.selected = Number(action.slice('res-open-'.length));
            st.view = 'detail';
            st.scroll = window.scrollY;
            loadList(id);
            notify(id);
            return;
        }
        if (action === 'res-queue' || action === 'res-pending') { buildQueue(project); notify(id); return; }
        if (action === 'res-queue-next' || action === 'res-queue-prev') {
            if (!st.queue.length) return;
            st.queueIndex = action === 'res-queue-next'
                ? Math.min(st.queue.length - 1, st.queueIndex + 1)
                : Math.max(0, st.queueIndex - 1);
            st.selected = st.queue[st.queueIndex];
            notify(id);
            return;
        }
        if (action === 'res-defer') {
            if (st.selected) st.deferred.push(st.selected);
            st.queue = st.queue.filter(fid => fid !== st.selected);
            st.queueIndex = Math.min(st.queueIndex, Math.max(0, st.queue.length - 1));
            st.selected = st.queue[st.queueIndex] || 0;
            if (!st.queue.length) st.view = 'home';
            notify(id);
            return;
        }
        if (action && action.startsWith('res-seen-')) {
            markSeenLocally(id, Number(action.slice('res-seen-'.length)));
            notify(id);
            return;
        }
        if (action && action.startsWith('res-full-')) {
            const fid = Number(action.slice('res-full-'.length));
            window.openProjectFeedback?.(id, false, { preferUnprocessed: false, focusFeedbackId: fid });
            return;
        }
        if (action && action.startsWith('res-accept-')) {
            const fid = Number(action.slice('res-accept-'.length));
            window.handleFeedbackAcceptClick?.(id, fid);
            return;
        }
        if (action && action.startsWith('res-reject-')) {
            const fid = Number(action.slice('res-reject-'.length));
            window.openFeedbackRejectModal?.(fid, id);
            return;
        }
        if (action && action.startsWith('res-author-')) {
            const testerId = Number(action.slice('res-author-'.length));
            window.LFProjectSpace?.openSection?.(id, 'people');
            window.LFParticipants?.focusTester?.(id, testerId);
            return;
        }
        if (action === 'res-bugs') { act('res-list-bug', id); return; }
        if (action === 'res-ideas') { act('res-list-idea', id); return; }
        if (action === 'res-impressions') { act('res-list-project_impression', id); return; }
        if (action === 'res-scenarios') { act('res-list-scenario', id); return; }
        if (action === 'res-reports-all' || action === 'res-models') { window.openProjectCoverage?.(id, 'models', { scope: covScope }); return; }
        if (action === 'res-reports-text') {
            const pid = Number(d?.reports?.first_text_proof_id || 0);
            if (pid > 0 && window.openProjectResultsReport) window.openProjectResultsReport(id, pid, 0, 0, 'text', false);
            else window.openProjectCoverage?.(id, 'models', { modelFilter: 'text', scope: covScope });
            return;
        }
        if (action === 'res-reports-video') {
            const pid = Number(d?.reports?.first_video_proof_id || 0);
            if (pid > 0 && window.openProjectResultsReport) window.openProjectResultsReport(id, pid, 0, 0, 'video', false);
            else window.openProjectCoverage?.(id, 'models', { modelFilter: 'video', scope: covScope });
            return;
        }
        if (action === 'res-android') { window.openProjectCoverage?.(id, 'android', { scope: covScope }); return; }
        if (action === 'res-countries') { window.openProjectCoverage?.(id, 'countries', { scope: covScope }); return; }
        if (action === 'res-screenshots') {
            if ((d?.coverage?.screenshots_count || 0) > 0 && window.openContinuousCoverageGallery) window.openContinuousCoverageGallery(id, { scope: covScope });
            else window.openProjectCoverage?.(id, 'overview', { scope: covScope });
            return;
        }
        if (action === 'res-archive') {
            scopeByApp.set(id, 'closed');
            window.openProjectCoverage?.(id, 'overview', { scope: 'all' });
        }
    }

    function search(appId, value) { stateOf(appId).query = String(value || ''); }
    function hasNested(appId) { return stateOf(appId).view !== 'home'; }
    function closeNested(appId) {
        const st = stateOf(appId);
        if (st.view === 'home') return false;
        if (st.view === 'detail') st.view = 'list';
        else st.view = 'home';
        return st.scroll || 0;
    }
    function openQueue(appId) {
        const project = (window.myProjects || []).find(p => Number(p.id || p.app_id) === Number(appId)) || { id: appId };
        buildQueue(project);
        notify(appId);
    }
    function openItem(appId, feedbackId) {
        const st = stateOf(appId);
        st.selected = Number(feedbackId);
        st.view = 'detail';
        loadList(appId);
        notify(appId);
    }
    function noteProcessed(appId) {
        const st = stateOf(appId);
        if (st.view !== 'queue') return;
        st.processed += 1;
        loadList(appId, true);
        const project = (window.myProjects || []).find(p => Number(p.id || p.app_id) === Number(appId)) || { id: appId };
        buildQueue(project);
        notify(appId);
    }

    window.addEventListener('live-results:refresh', event => {
        const appId = Number(event.detail?.appId || 0);
        if (appId > 0) invalidate(appId);
    });

    function tr(key, vars) { return String(window.t(key, vars || {}, window.lang || 'ru')); }
    function esc(value) { return window.DthLive.escape(value); }
    function backLabel(appId) {
        return stateOf(appId).view === 'detail' ? tr('resBackList') : '';
    }
    function headerAside(appId) {
        const st = stateOf(appId);
        if (st.view === 'list') {
            return '<button type="button" class="dth-context-aside" data-lf-action="res-queue">' + esc(tr('resQueueShort')) + '</button>';
        }
        if (st.view === 'queue' && st.queue.length) {
            return '<span class="dth-context-aside dth-item-mono">' + esc(tr('resQueuePos', { i: st.queueIndex + 1, n: st.queue.length })) + '</span>';
        }
        if (st.view === 'detail') {
            const project = (window.myProjects || []).find(p => Number(p.id || p.app_id) === Number(appId)) || { id: appId };
            const item = currentItem(project);
            if (item) {
                const open = isOpen(item.status);
                return '<span class="dth-context-aside' + (open ? ' is-primary' : '') + '">' + esc(tr(open ? 'resFilterNew' : 'resFilterReviewed')) + '</span>';
            }
        }
        return '';
    }

    window.LFResults = {
        render, act, ensureSummary, invalidate, search, hasNested, closeNested, backLabel, headerAside,
        openQueue, openItem, noteProcessed, stateOf
    };
})();
