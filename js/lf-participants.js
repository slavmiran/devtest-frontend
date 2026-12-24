/* LF-UX-IMPLEMENTATION-01 Package B: LIVE Participants workspace. */
(function () {
    'use strict';

    const testersCache = new Map();
    const testersAt = new Map();
    const testersErr = new Map();
    const testersInflight = new Set();
    const queueCache = new Map();
    const historyCache = new Map();
    const ui = new Map();
    const TTL = 90000;

    function t(key, vars) { return String(window.t(key, vars || {}, window.lang || 'ru')); }
    function e(value) { return window.DthLive.escape(value); }
    function number(value) {
        return value == null || value === '' ? '—' : new Intl.NumberFormat(window.lang === 'en' ? 'en' : 'ru').format(value);
    }
    function auth() {
        return (typeof getTelegramInitDataRaw === 'function' ? getTelegramInitDataRaw() : '') ||
            window.Telegram?.WebApp?.initData || '';
    }
    function apiBase() { return String(window.API_BASE || '/api').replace(/\/$/, ''); }
    function stateOf(appId) {
        const id = Number(appId);
        if (!ui.has(id)) {
            ui.set(id, {view: 'active', query: '', format: 'all', route: 'all', attention: false, expanded: {}, detail: 0, scroll: 0});
        }
        return ui.get(id);
    }

    function notify(appId) {
        try { window.dispatchEvent(new CustomEvent('live-participants:updated', {detail: {appId: Number(appId)}})); } catch (_) {}
    }

    function loadTesters(appId, force) {
        const id = Number(appId);
        const signed = auth();
        if (!id || !signed || testersInflight.has(id)) return;
        if (!force && testersCache.has(id) && Date.now() - (testersAt.get(id) || 0) < TTL) return;
        testersInflight.add(id);
        testersErr.delete(id);
        fetch(apiBase() + '/projects/' + id + '/testing-control/testers?limit=50&init_data=' + encodeURIComponent(signed), {
            method: 'GET', cache: 'no-store', signal: AbortSignal.timeout(20000)
        }).then(async res => {
            const payload = await res.json();
            if (!res.ok || payload.status !== 'success') throw new Error(payload?.error || 'unavailable');
            testersCache.set(id, payload);
            testersAt.set(id, Date.now());
        }).catch(err => testersErr.set(id, err.message || 'unavailable'))
            .finally(() => { testersInflight.delete(id); notify(id); });
    }

    function loadQueue(appId) {
        const id = Number(appId);
        const signed = auth();
        if (!id || !signed || queueCache.get(id)?.loading) return;
        queueCache.set(id, Object.assign(queueCache.get(id) || {}, {loading: true, error: null}));
        fetch(apiBase() + '/apps/' + id + '/live-queue?init_data=' + encodeURIComponent(signed), {cache: 'no-store'})
            .then(async res => {
                const payload = await res.json();
                if (!res.ok || payload.status !== 'success') throw new Error('unavailable');
                queueCache.set(id, {loading: false, error: null, data: payload.result || payload});
            }).catch(() => queueCache.set(id, {loading: false, error: 'unavailable', data: null}))
            .finally(() => notify(id));
    }

    function loadHistory(appId) {
        const id = Number(appId);
        const signed = auth();
        if (!id || !signed || historyCache.get(id)?.loading) return;
        historyCache.set(id, Object.assign(historyCache.get(id) || {}, {loading: true}));
        fetch(apiBase() + '/projects/' + id + '/activity-history?init_data=' + encodeURIComponent(signed), {cache: 'no-store'})
            .then(async res => {
                const payload = await res.json();
                if (!res.ok || payload.status !== 'success') throw new Error('unavailable');
                historyCache.set(id, {loading: false, error: null, data: payload});
            }).catch(() => historyCache.set(id, {loading: false, error: 'unavailable', data: null}))
            .finally(() => notify(id));
    }

    function formatOf(tester) {
        const terms = tester.live_bridge || {};
        if (terms.billing === 'live_contract' || tester.join_type === 'live_contract' || tester.live_contract) return 'contract';
        if (String(terms.kind || '') === 'closed_bridge') return 'bridge';
        if (tester.join_type === 'mutual' || tester.join_type === 'prelaunch' || tester.is_live_tester) return 'mutual';
        if (tester.live_bridge) return terms.kind === 'closed_bridge' ? 'bridge' : 'mutual';
        return 'mutual';
    }
    function routeOf(tester) {
        const terms = tester.live_bridge || {};
        if (terms.parent_campaign_id || tester.parent_campaign_id) return 'campaign';
        return 'main';
    }
    function nameOf(tester) {
        const handle = tester.username || tester.tester_username;
        if (handle) return '@' + String(handle).replace(/^@/, '');
        return tester.full_name || tester.tester_name || ('#' + (tester.tester_id || tester.tester?.id || ''));
    }
    function reliabilityOf(tester) {
        const value = tester.reliability_index != null ? tester.reliability_index : tester.reliability;
        return value == null || value === '' ? null : Math.round(Number(value));
    }
    function durationOf(tester) {
        const terms = tester.live_bridge || {};
        return Number(terms.duration_days || tester.duration_days || 14);
    }
    function currentDayOf(tester, control) {
        return Number(control?.current_day || tester.testing_days || tester.current_day || 0);
    }
    function controlDaysOf(tester, project) {
        const terms = tester.live_bridge || {};
        if (Array.isArray(terms.control_days) && terms.control_days.length) return terms.control_days.map(Number);
        const rows = project.live_campaign_rows || [];
        if (formatOf(tester) === 'bridge') {
            const bridge = rows.find(r => r.kind === 'closed_bridge');
            if (bridge?.control_days) return bridge.control_days.map(Number);
        }
        const main = rows.find(r => r.kind === 'custom' && !r.parent_campaign_id);
        const retention = main?.definition?.retention;
        if (retention?.checkpoints) return retention.checkpoints.map(Number);
        return [1];
    }
    function isActive(tester) {
        if (tester.is_left_soft) return false;
        const status = String(tester.progress_status || tester.status || 'active').toLowerCase();
        return !['abandoned', 'kicked_by_owner', 'dropped', 'completed', 'canceled_neutral'].includes(status);
    }
    function obligationOf(tester, control) {
        const skips = Number(tester.consecutive_skips || 0);
        if (skips >= 3) return {tone: 'error', key: 'dthObOverdue'};
        const timeline = control?.timeline || [];
        const current = currentDayOf(tester, control);
        const pending = timeline.find(day => Number(day.day) === current && day.state === 'pending');
        if (pending) return {tone: '', key: 'dthObOpen'};
        const missed = timeline.some(day => Number(day.day) < current && ['skipped', 'skipped_overtime'].includes(day.state));
        if (missed) return {tone: 'warn', key: 'dthObMissed'};
        return {tone: '', key: 'dthObOk'};
    }

    function merge(project) {
        const id = Number(project.id || project.app_id);
        const controlItems = testersCache.get(id)?.items || [];
        const byProgress = new Map(controlItems.map(item => [Number(item.progress_id), item]));
        return (project.testers || []).map(tester => {
            const control = byProgress.get(Number(tester.progress_id)) || null;
            return {tester, control};
        });
    }

    function filtered(project) {
        const st = stateOf(project.id);
        const q = st.query.trim().toLowerCase();
        return merge(project).filter(row => {
            const tester = row.tester;
            if (st.view === 'active' && !isActive(tester)) return false;
            if (st.view === 'history' && isActive(tester)) return false;
            if (st.format !== 'all' && formatOf(tester) !== st.format) return false;
            if (st.route !== 'all' && routeOf(tester) !== st.route) return false;
            if (st.attention) {
                const ob = obligationOf(tester, row.control);
                if (ob.key === 'dthObOk') return false;
            }
            if (!q) return true;
            return (nameOf(tester) + ' ' + (tester.full_name || '')).toLowerCase().includes(q);
        });
    }

    function formatLabel(kind) {
        return t(kind === 'bridge' ? 'dthFmtBridgeShort' : kind === 'contract' ? 'mgContractsFormat' : 'mgMutualFormat');
    }

    function card(project, row) {
        const tester = row.tester;
        const st = stateOf(project.id);
        const pid = Number(tester.progress_id);
        const open = !!st.expanded[pid];
        const day = currentDayOf(tester, row.control);
        const duration = durationOf(tester);
        const rel = reliabilityOf(tester);
        const ob = obligationOf(tester, row.control);
        const pct = duration > 0 ? Math.max(0, Math.min(100, Math.round(day * 100 / duration))) : 0;
        const last = row.control?.last_checkin_at || tester.last_check_date || tester.roster_checkin_at;
        return '<article class="dth-rel" data-progress="' + pid + '">' +
            '<button type="button" class="dth-rel-head" data-lf-action="pa-expand-' + pid + '" aria-expanded="' + open + '">' +
            '<div><div class="dth-rel-name notranslate">' + e(nameOf(tester)) +
            (rel != null ? ' · ' + rel + '%' : '') + '</div>' +
            '<div class="dth-rel-meta">' + e(formatLabel(formatOf(tester))) +
            (routeOf(tester) === 'campaign' ? ' · ' + e(t('dthRouteCampaign')) : '') +
            ' · D' + day + ' / ' + duration + '</div></div>' +
            '<span class="dth-metric-md">D' + day + '</span></button>' +
            '<div class="dth-progress" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' +
            '<div class="dth-status-line' + (ob.tone ? ' is-' + ob.tone : '') + '"><span>' + e(t(ob.key)) + '</span>' +
            '<button type="button" class="lf-link" data-lf-action="pa-open-' + pid + '">' + e(t('dthOpenCard')) + '</button></div>' +
            (open ? '<div class="dth-detail-inline">' +
                window.DthLive.checkpoints({
                    controlDays: controlDaysOf(tester, project),
                    currentDay: day,
                    timeline: row.control?.timeline || []
                }) +
                '<p class="dth-note">' + e(last ? t('dthLastCheckin', {when: last}) : t('dthNoActivityProof')) + '</p>' +
                '<p class="dth-note">' + e(t('dthElapsedNotDone')) + '</p></div>' : '') +
            '</article>';
    }

    function emptyState(project) {
        const configured = window.LFOverview?.cooperationReady?.(project);
        if (!configured) {
            return '<section class="dth-card dth-empty">' +
                '<h2 class="dth-h2">' + e(t('dthNoPeopleTitle')) + '</h2>' +
                '<p>' + e(t('dthNoPeopleBody')) + '</p>' +
                '<button type="button" class="dth-primary" data-lf-action="open-cooperation">' + e(t('dthNewCta')) + '</button></section>';
        }
        return '<section class="dth-card dth-empty"><h2 class="dth-h2">' + e(t('dthNoActiveTitle')) + '</h2>' +
            '<p>' + e(t('dthNoActiveBody')) + '</p></section>';
    }

    function renderQueue(project) {
        const id = Number(project.id);
        loadQueue(id);
        const pack = queueCache.get(id) || {};
        if (pack.loading && !pack.data) return '<p class="dth-note">' + e(t('dthLoading')) + '</p>';
        if (pack.error) return '<p class="dth-note">' + e(t('dthQueueError')) + '</p>';
        const rows = pack.data?.participants || [];
        if (!rows.length) return '<section class="dth-card dth-empty"><p>' + e(t('lqNoWaiting')) + '</p></section>';
        return rows.map(item => '<article class="dth-queue-item"><strong>' + e(item.tester_name || '') + '</strong>' +
            '<p class="dth-note">' + e(item.kind === 'contract' ? t('mgContractsFormat') : t('mgMutualFormat')) +
            (item.leg?.state ? ' · ' + e(item.leg.state) : '') + '</p>' +
            (item.leg?.early_start_allowed ? '<button type="button" class="dth-secondary" data-lf-action="mg-queue">' + e(t('dthQueueManage')) + '</button>' : '') +
            '</article>').join('') +
            '<button type="button" class="dth-secondary" data-lf-action="mg-queue">' + e(t('dthQueueFull')) + '</button>';
    }

    function renderHistory(project) {
        const id = Number(project.id);
        loadHistory(id);
        const ended = merge(project).filter(row => !isActive(row.tester));
        const pack = historyCache.get(id) || {};
        const events = pack.data?.items || pack.data?.events || pack.data?.history || [];
        const list = ended.map(row => '<article class="dth-history-item"><strong>' + e(nameOf(row.tester)) + '</strong>' +
            '<p class="dth-note">' + e(formatLabel(formatOf(row.tester))) + ' · ' + e(t('dthEnded')) + '</p></article>').join('');
        const extra = Array.isArray(events) ? events.slice(0, 20).map(item =>
            '<article class="dth-history-item"><strong>' + e(item.title || item.kind || item.type || t('dthHistoryEvent')) + '</strong>' +
            '<p class="dth-note">' + e(item.created_at || item.at || '') + '</p></article>').join('') : '';
        if (!list && !extra) return '<section class="dth-card dth-empty"><p>' + e(t('dthHistoryEmpty')) + '</p></section>';
        return list + extra;
    }

    function detail(project, progressId) {
        const row = merge(project).find(item => Number(item.tester.progress_id) === Number(progressId));
        if (!row) return '<p class="dth-note">' + e(t('dthRelMissing')) + '</p>';
        const tester = row.tester;
        const day = currentDayOf(tester, row.control);
        const duration = durationOf(tester);
        const format = formatOf(tester);
        const last = row.control?.last_checkin_at || tester.last_check_date;
        const contract = tester.live_contract || {};
        const receipt = contract.receipt || contract;
        const pendingProof = (row.control?.timeline || []).find(item => item.proof && item.proof.available !== false && item.state === 'pending');
        const reviewProof = (row.control?.timeline || []).slice().reverse().find(item => item.proof && item.proof.id);
        const actions = [];
        if (reviewProof?.proof?.id) {
            actions.push('<button type="button" class="dth-primary" data-lf-action="pa-review-' + Number(reviewProof.proof.id) + '">' + e(t('dthReviewReport')) + '</button>');
        } else {
            actions.push('<button type="button" class="dth-secondary" data-lf-action="open-results">' + e(t('dthOpenResults')) + '</button>');
        }
        if (obligationOf(tester, row.control).key !== 'dthObOk') {
            actions.push('<button type="button" class="dth-secondary" data-lf-action="pa-remind-' + Number(tester.tester_id) + '">' + e(t('dthRemind')) + '</button>');
        }
        if (tester.username) {
            actions.push('<button type="button" class="dth-secondary" data-lf-action="pa-write-' + e(tester.username) + '">' + e(t('dthWrite')) + '</button>');
        }
        actions.push('<button type="button" class="dth-secondary" data-lf-action="pa-manage-' + Number(tester.tester_id) + '">' + e(t('dthManage')) + '</button>');

        let finance = '';
        if (format === 'contract') {
            finance = '<section class="dth-rows"><div class="dth-row"><span>' + e(t('dthPaid')) + '</span><strong>' +
                number(receipt.paid || contract.paid_bust || 0) + ' $BUST</strong></div>' +
                '<div class="dth-row"><span>' + e(t('dthReserved')) + '</span><strong>' +
                number(contract.buffer_bust || receipt.buffer || 0) + ' $BUST</strong></div></section>';
        }
        let reciprocal = '';
        if (format === 'mutual' || format === 'bridge') {
            reciprocal = '<section class="dth-rows"><div class="dth-row"><span>' + e(t('dthOwnerDuty')) + '</span><strong>' +
                e(tester.reciprocal_app_name || t('dthNoReciprocal')) + '</strong></div></section>';
        }
        return '<section class="dth-detail">' +
            '<button type="button" class="dth-rel-head" data-lf-action="pa-profile-' + Number(tester.tester_id) + '">' +
            '<div><div class="dth-rel-name notranslate">' + e(nameOf(tester)) + '</div>' +
            '<div class="dth-rel-meta">' + e(project.name || '') + ' · ' + e(formatLabel(format)) + '</div></div></button>' +
            '<section class="dth-card"><div class="dth-rel-meta">D' + day + ' / ' + duration + '</div>' +
            window.DthLive.checkpoints({controlDays: controlDaysOf(tester, project), currentDay: day, timeline: row.control?.timeline || []}) +
            '</section>' +
            '<section class="dth-rows">' +
            '<div class="dth-row"><span>' + e(t('dthLastConfirmed')) + '</span><strong>' + e(last || t('dthNoActivityProof')) + '</strong></div>' +
            '<div class="dth-row"><span>' + e(t('dthNextDuty')) + '</span><strong>' + e(t(obligationOf(tester, row.control).key)) + '</strong></div>' +
            '<div class="dth-row"><span>' + e(t('dthCheckinsDone')) + '</span><strong>' + number(tester.checkins_count || 0) + '</strong></div>' +
            '</section>' + reciprocal + finance +
            '<p class="dth-note">' + e(t('dthNoLaunchTelemetry')) + '</p>' +
            '<div class="dth-actions">' + actions.join('') + '</div></section>';
    }

    function render(project) {
        const id = Number(project.id || project.app_id);
        loadTesters(id, false);
        const st = stateOf(id);
        if (st.detail) return detail(project, st.detail);
        const err = testersErr.get(id);
        const loading = testersInflight.has(id) && !testersCache.has(id);
        const chips = [
            ['view', 'active', 'dthViewActive'],
            ['view', 'queue', 'dthViewQueue'],
            ['view', 'history', 'dthViewHistory']
        ];
        const formats = [['all', 'dthFilterAll'], ['bridge', 'dthFmtBridgeShort'], ['mutual', 'mgMutualFormat'], ['contract', 'mgContractsFormat']];
        const routes = [['all', 'dthFilterAll'], ['main', 'dthRouteMain'], ['campaign', 'dthRouteCampaign']];
        let body = '';
        if (st.view === 'queue') body = renderQueue(project);
        else if (st.view === 'history') body = renderHistory(project);
        else {
            const rows = filtered(project);
            body = (loading ? '<p class="dth-note">' + e(t('dthLoading')) + '</p>' : '') +
                (err && !testersCache.has(id) ? '<p class="dth-note">' + e(t('dthPeopleError')) + '</p>' : '') +
                (rows.length ? rows.map(row => card(project, row)).join('') : emptyState(project));
        }
        return '<section class="dth-workspace lf-people-ws">' +
            '<div class="dth-toolbar">' +
            chips.map(([kind, value, label]) => '<button type="button" class="dth-chip" data-lf-action="pa-' + kind + '-' + value + '" aria-pressed="' + (st.view === value) + '">' + e(t(label)) + '</button>').join('') +
            '<button type="button" class="dth-chip" data-lf-action="pa-attention" aria-pressed="' + !!st.attention + '">' + e(t('dthFilterAttention')) + '</button>' +
            '</div>' +
            (st.view === 'active' ? '<div class="dth-toolbar"><input class="dth-search" data-lf-people-search value="' + e(st.query) + '" placeholder="' + e(t('dthSearch')) + '">' +
                formats.map(([value, label]) => '<button type="button" class="dth-chip" data-lf-action="pa-format-' + value + '" aria-pressed="' + (st.format === value) + '">' + e(t(label)) + '</button>').join('') +
                '</div><div class="dth-toolbar">' +
                routes.map(([value, label]) => '<button type="button" class="dth-chip" data-lf-action="pa-route-' + value + '" aria-pressed="' + (st.route === value) + '">' + e(t(label)) + '</button>').join('') +
                '</div>' : '') +
            body + '</section>';
    }

    function act(action, appId, button) {
        const id = Number(appId);
        const st = stateOf(id);
        if (action === 'pa-view-active' || action === 'pa-view-queue' || action === 'pa-view-history') {
            st.view = action.slice('pa-view-'.length); st.detail = 0; return true;
        }
        if (action === 'pa-attention') { st.attention = !st.attention; return true; }
        if (action && action.startsWith('pa-format-')) { st.format = action.slice('pa-format-'.length); return true; }
        if (action && action.startsWith('pa-route-')) { st.route = action.slice('pa-route-'.length); return true; }
        if (action && action.startsWith('pa-expand-')) {
            const pid = Number(action.slice('pa-expand-'.length));
            st.expanded[pid] = !st.expanded[pid];
            return true;
        }
        if (action && action.startsWith('pa-open-')) {
            st.detail = Number(action.slice('pa-open-'.length));
            st.scroll = window.scrollY;
            return true;
        }
        if (action === 'pa-back-detail') { st.detail = 0; return 'restore'; }
        if (action && action.startsWith('pa-review-')) {
            const proofId = Number(action.slice('pa-review-'.length));
            if (proofId && window.openTestingControlProof) window.openTestingControlProof(id, proofId);
            else if (proofId && window.openCheckinProofPreview) window.openCheckinProofPreview(proofId, 0);
            else window.openProjectFeedback?.(id, false, {preferUnprocessed: true});
            return true;
        }
        if (action && action.startsWith('pa-remind-')) {
            const testerId = Number(action.slice('pa-remind-'.length));
            window.pcRemindTester?.(id, testerId, 'control');
            return true;
        }
        if (action && action.startsWith('pa-write-')) {
            const user = action.slice('pa-write-'.length).replace(/^@/, '');
            const url = 'https://t.me/' + encodeURIComponent(user);
            const tg = window.Telegram?.WebApp;
            if (tg?.openTelegramLink) tg.openTelegramLink(url);
            else window.open(url, '_blank', 'noopener,noreferrer');
            return true;
        }
        if (action && action.startsWith('pa-manage-')) {
            const testerId = Number(action.slice('pa-manage-'.length));
            window.openKickTesterModal?.(id, testerId, null, {forceUnlink: false, unlinkReciprocal: false});
            return true;
        }
        if (action && action.startsWith('pa-profile-')) {
            const testerId = Number(action.slice('pa-profile-'.length));
            window.openTesterDossier?.('', testerId, id);
            return true;
        }
        if (action === 'open-people-attention') { st.view = 'active'; st.attention = true; st.detail = 0; return 'people'; }
        if (action === 'open-people-queue') { st.view = 'queue'; st.detail = 0; return 'people'; }
        return false;
    }

    function search(appId, value) {
        stateOf(appId).query = String(value || '');
    }
    function snapshot(appId) { return Object.assign({}, stateOf(appId), {expanded: Object.assign({}, stateOf(appId).expanded)}); }
    function restore(appId, snap) {
        if (!snap) return;
        ui.set(Number(appId), Object.assign(stateOf(appId), snap));
    }
    function closeDetail(appId) {
        const st = stateOf(appId);
        if (!st.detail) return false;
        st.detail = 0;
        return st.scroll || 0;
    }
    function hasDetail(appId) { return !!stateOf(appId).detail; }

    window.addEventListener('live-participants:updated', () => window.LFProjectSpace?.paint?.());

    function focusTester(appId, testerId) {
        const st = stateOf(appId);
        const project = (window.myProjects || []).find(p => Number(p.id || p.app_id) === Number(appId));
        const match = (project?.testers || []).find(tester => Number(tester.tester_id) === Number(testerId) && isActive(tester));
        if (match) {
            st.detail = Number(match.progress_id);
            st.view = 'active';
        }
    }
    window.LFParticipants = {render, act, search, snapshot, restore, closeDetail, hasDetail, loadTesters, stateOf, focusTester};
})();
