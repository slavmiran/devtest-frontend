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

    function icon(name) { return window.LFProjectSpace?.icon ? window.LFProjectSpace.icon(name) : ''; }
    function note(text) { return '<p class="dth-note">' + e(text) + '</p>'; }

    function when(value) {
        const date = value ? new Date(value) : null;
        if (!date || Number.isNaN(date.getTime())) return value || '';
        return new Intl.DateTimeFormat(window.lang === 'en' ? 'en' : 'ru', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}).format(date);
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
            (rel != null ? '<span class="dth-rel-rel">' + rel + '%</span>' : '') + '</div>' +
            '<div class="dth-rel-meta">' + e(formatLabel(formatOf(tester))) +
            (routeOf(tester) === 'campaign' ? ' · ' + e(t('dthRouteCampaign')) : '') +
            ' · ' + e(t('dthDurationDays', {n: duration})) + '</div></div>' +
            '<span class="dth-item-mono" style="color:var(--dth-text)">D' + day + ' / ' + duration + '</span></button>' +
            '<div class="dth-progress" style="height:6px" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' +
            '<div class="dth-status-line' + (ob.tone ? ' is-' + ob.tone : '') + '"><span>' + e(t(ob.key)) + '</span>' +
            '<button type="button" class="dth-link" data-lf-action="pa-open-' + pid + '">' + e(t('dthOpenCard')) + icon('chev') + '</button></div>' +
            (open ? '<div class="dth-detail-inline dth-accordion">' +
                window.DthLive.checkpoints({
                    controlDays: controlDaysOf(tester, project),
                    currentDay: day,
                    timeline: row.control?.timeline || []
                }) +
                note(last ? t('dthLastCheckin', {when: when(last)}) : t('dthNoActivityProof')) +
                note(t('dthElapsedNotDone')) + '</div>' : '') +
            '</article>';
    }

    function emptyState(project) {
        const configured = window.LFOverview?.cooperationReady?.(project);
        if (!configured) {
            return '<section class="dth-card dth-empty"><span class="dth-badge">' + icon('users') + '</span>' +
                '<div class="dth-stack" style="gap:4px"><h2 class="dth-h2">' + e(t('dthNoPeopleTitle')) + '</h2>' +
                '<p>' + e(t('dthNoPeopleBody')) + '</p></div>' +
                '<button type="button" class="dth-primary" data-lf-action="open-cooperation">' + e(t('dthNewCta')) + '</button></section>' +
                '<section class="dth-section"><h3 class="dth-group-title">' + e(t('dthFormatsTitle')) + '</h3><div class="dth-list">' +
                window.DthLive.item({icon: 'repeat', title: t('mgMutualFormat'), sub: t('dthFmtMutualHint'), small: true, wrap: true, top: true}) +
                window.DthLive.item({icon: 'link', title: t('dthFmtBridgeShort'), sub: t('dthFmtBridgeHint'), small: true, wrap: true, top: true}) +
                window.DthLive.item({icon: 'wallet', title: t('mgContractsFormat'), sub: t('dthFmtContractHint'), small: true, wrap: true, top: true}) +
                '</div></section>';
        }
        return '<section class="dth-card dth-empty"><span class="dth-badge">' + icon('users') + '</span>' +
            '<div class="dth-stack" style="gap:4px"><h2 class="dth-h2">' + e(t('dthNoActiveTitle')) + '</h2>' +
            '<p>' + e(t('dthNoActiveBody')) + '</p></div></section>';
    }

    function renderQueue(project) {
        const id = Number(project.id);
        loadQueue(id);
        const pack = queueCache.get(id) || {};
        if (pack.loading && !pack.data) return note(t('dthLoading'));
        if (pack.error) return note(t('dthQueueError'));
        const rows = pack.data?.participants || [];
        if (!rows.length) return '<section class="dth-card dth-empty"><p>' + e(t('lqNoWaiting')) + '</p></section>';
        return '<div class="dth-stack">' + rows.map(item => '<article class="dth-rel dth-queue-item">' +
            '<div class="dth-rel-head" style="cursor:default"><div><div class="dth-rel-name notranslate">' + e(item.tester_name || '') + '</div>' +
            '<div class="dth-rel-meta">' + e(item.kind === 'contract' ? t('mgContractsFormat') : t('mgMutualFormat')) +
            (item.leg?.state ? ' · ' + e(item.leg.state) : '') + '</div></div></div>' +
            (item.leg?.early_start_allowed ? '<button type="button" class="dth-secondary" data-lf-action="mg-queue">' + e(t('dthQueueManage')) + '</button>' : '') +
            '</article>').join('') + '</div>' +
            '<button type="button" class="dth-secondary dth-block" data-lf-action="mg-queue">' + e(t('dthQueueFull')) + '</button>';
    }

    function renderHistory(project) {
        const id = Number(project.id);
        loadHistory(id);
        const ended = merge(project).filter(row => !isActive(row.tester));
        const pack = historyCache.get(id) || {};
        const events = pack.data?.items || pack.data?.events || pack.data?.history || [];
        const list = ended.map(row => '<div class="dth-history-item">' + window.DthLive.item({
            title: nameOf(row.tester), sub: formatLabel(formatOf(row.tester)) + ' · ' + t('dthEnded'),
            value: 'D' + currentDayOf(row.tester, row.control) + ' / ' + durationOf(row.tester), mono: true
        }) + '</div>').join('');
        const extra = Array.isArray(events) ? events.slice(0, 20).map(item => '<div class="dth-history-item">' + window.DthLive.item({
            title: item.title || item.kind || item.type || t('dthHistoryEvent'), small: true,
            sub: when(item.created_at || item.at)
        }) + '</div>').join('') : '';
        if (!list && !extra) return '<section class="dth-card dth-empty"><p>' + e(t('dthHistoryEmpty')) + '</p></section>';
        return '<div class="dth-list">' + list + extra + '</div>';
    }

    function detail(project, progressId) {
        const row = merge(project).find(item => Number(item.tester.progress_id) === Number(progressId));
        if (!row) return '<section class="dth-workspace lf-people-ws">' + note(t('dthRelMissing')) + '</section>';
        const tester = row.tester;
        const day = currentDayOf(tester, row.control);
        const duration = durationOf(tester);
        const format = formatOf(tester);
        const rel = reliabilityOf(tester);
        const ob = obligationOf(tester, row.control);
        const last = row.control?.last_checkin_at || tester.last_check_date;
        const contract = tester.live_contract || {};
        const receipt = contract.receipt || contract;
        const reviewProof = (row.control?.timeline || []).slice().reverse().find(item => item.proof && item.proof.id);
        const pct = duration > 0 ? Math.max(0, Math.min(100, Math.round(day * 100 / duration))) : 0;
        const actions = [];
        if (reviewProof?.proof?.id) {
            actions.push('<button type="button" class="dth-primary" data-lf-action="pa-review-' + Number(reviewProof.proof.id) + '">' + icon('check') + e(t('dthReviewReport')) + '</button>');
        } else {
            actions.push('<button type="button" class="dth-secondary" data-lf-action="open-results">' + icon('inbox') + e(t('dthOpenResults')) + '</button>');
        }
        if (ob.key !== 'dthObOk') {
            actions.push('<button type="button" class="dth-secondary" data-lf-action="pa-remind-' + Number(tester.tester_id) + '">' + icon('bell') + e(t('dthRemind')) + '</button>');
        }
        if (tester.username) {
            actions.push('<button type="button" class="dth-quiet" data-lf-action="pa-write-' + e(tester.username) + '">' + icon('message') + e(t('dthWrite')) + '</button>');
        }
        actions.push('<button type="button" class="dth-quiet" data-lf-action="pa-manage-' + Number(tester.tester_id) + '">' + icon('sliders') + e(t('dthManage')) + '</button>');
        if (actions.length % 2) actions[actions.length - 1] = actions[actions.length - 1].replace('class="dth-quiet"', 'class="dth-quiet is-wide"');

        const finance = format === 'contract'
            ? '<section class="dth-card" aria-label="' + e(t('dthContractTerms')) + '"><div class="dth-card-head"><h3 class="dth-title-sm">' + e(t('dthContractTerms')) + '</h3></div>' +
              '<div class="dth-kvs is-flush">' +
              window.DthLive.kv(t('dthPaid'), number(receipt.paid || contract.paid_bust || 0) + ' $BUST', 'num') +
              window.DthLive.kv(t('dthReserved'), number(contract.buffer_bust || receipt.buffer || 0) + ' $BUST', 'num') +
              '</div></section>'
            : '';
        const reciprocal = format === 'mutual' || format === 'bridge'
            ? '<section class="dth-card"><h3 class="dth-title-sm">' + e(t('dthOwnerDuty')) + '</h3>' +
              '<p>' + e(tester.reciprocal_app_name || t('dthNoReciprocal')) + '</p></section>'
            : '';
        return '<section class="dth-workspace lf-people-ws"><div class="dth-detail">' +
            '<section class="dth-identity">' +
            '<div class="dth-identity-head"><button type="button" class="dth-rel-head" style="width:auto;min-width:0" data-lf-action="pa-profile-' + Number(tester.tester_id) + '">' +
            '<div><h2 class="dth-page-title notranslate">' + e(nameOf(tester)) +
            (rel != null ? '<span class="dth-rel-rel">' + rel + '%</span>' : '') + '</h2>' +
            '<span class="dth-body">' + e(formatLabel(format)) + ' · ' + e(t('dthDurationDays', {n: duration})) + '</span></div></button>' +
            '<span class="dth-metric-md" style="flex:none">D' + day + '<small>/' + duration + '</small></span></div>' +
            '<div class="dth-progress" aria-hidden="true"><i style="width:' + pct + '%"></i></div></section>' +
            finance +
            '<section class="dth-card" aria-label="' + e(t('dthDayScale')) + '"><div class="dth-card-head"><h3 class="dth-title-sm">' + e(t('dthDayScale')) + '</h3>' +
            '<span class="dth-card-meta">' + e(t('dthDaysRange', {n: duration})) + '</span></div>' +
            window.DthLive.checkpoints({controlDays: controlDaysOf(tester, project), currentDay: day, timeline: row.control?.timeline || []}) +
            '</section>' +
            '<section class="dth-card"><div class="dth-kvs is-flush">' +
            window.DthLive.kv(t('dthLastConfirmed'), last ? when(last) : t('dthNoActivityProof')) +
            window.DthLive.kv(t('dthCheckinsDone'), number(tester.checkins_count || 0), 'num') +
            '</div><div class="dth-kvs">' + window.DthLive.kv(t('dthNextDuty'), t(ob.key)) + '</div></section>' +
            reciprocal +
            '<section class="dth-actions" aria-label="' + e(t('dthManage')) + '">' + actions.join('') + '</section>' +
            note(t('dthNoLaunchTelemetry')) +
            '</div></section>';
    }

    function render(project) {
        const id = Number(project.id || project.app_id);
        loadTesters(id, false);
        const st = stateOf(id);
        if (st.detail) return detail(project, st.detail);
        const err = testersErr.get(id);
        const loading = testersInflight.has(id) && !testersCache.has(id);
        const views = [['active', 'dthViewActive'], ['queue', 'dthViewQueue'], ['history', 'dthViewHistory']];
        const formats = [['all', 'dthFilterAll'], ['bridge', 'dthFmtBridgeShort'], ['mutual', 'mgMutualFormat'], ['contract', 'mgContractsFormat']];
        const routes = [['all', 'dthFilterAll'], ['main', 'dthRouteMain'], ['campaign', 'dthRouteCampaign']];
        const seg = '<div class="dth-seg" role="tablist">' + views.map(([value, label]) =>
            '<button type="button" data-lf-action="pa-view-' + value + '" aria-pressed="' + (st.view === value) + '">' + e(t(label)) + '</button>').join('') + '</div>';
        let body = '';
        let tools = '';
        let status = '';
        if (st.view === 'queue') body = renderQueue(project);
        else if (st.view === 'history') body = renderHistory(project);
        else {
            const active = merge(project).filter(row => isActive(row.tester));
            const flagged = active.filter(row => obligationOf(row.tester, row.control).key !== 'dthObOk').length;
            if (active.length) {
                status = flagged
                    ? '<div class="dth-status"><span>' + icon('activity') + e(t('dthAttentionN', {n: flagged})) + '</span></div>'
                    : '<div class="dth-calm"><span>' + icon('check') + e(t('dthObligationsOk')) + '</span></div>';
            }
            const filtersOn = st.format !== 'all' || st.route !== 'all';
            const searchOpen = !!(st.searchOpen || st.query);
            const filterOpen = !!(st.filterOpen || filtersOn);
            const formatName = (formats.find(([value]) => value === st.format) || formats[0])[1];
            tools = '<div class="dth-stack" style="gap:8px"><div class="dth-toolbar">' +
                '<button type="button" class="dth-quiet dth-tool" data-lf-action="pa-search-toggle" aria-expanded="' + searchOpen + '">' + icon('search') + e(t('dthSearchBtn')) + '</button>' +
                '<button type="button" class="dth-quiet dth-tool" data-lf-action="pa-filter-toggle" aria-expanded="' + filterOpen + '">' + icon('sliders') +
                e(st.format === 'all' ? t('dthFilterBtn') : t(formatName)) + '</button>' +
                '<button type="button" class="dth-chip" style="margin-left:auto" data-lf-action="pa-attention" aria-pressed="' + !!st.attention + '">' + e(t('dthFilterAttention')) + '</button>' +
                '</div>' +
                (searchOpen ? '<input type="search" class="dth-search dth-accordion" data-lf-people-search value="' + e(st.query) + '" placeholder="' + e(t('dthSearch')) + '">' : '') +
                (filterOpen ? '<div class="dth-toolbar dth-accordion">' +
                    formats.map(([value, label]) => '<button type="button" class="dth-chip" data-lf-action="pa-format-' + value + '" aria-pressed="' + (st.format === value) + '">' + e(t(label)) + '</button>').join('') +
                    routes.slice(1).map(([value, label]) => '<button type="button" class="dth-chip" data-lf-action="pa-route-' + (st.route === value ? 'all' : value) + '" aria-pressed="' + (st.route === value) + '">' + e(t(label)) + '</button>').join('') +
                    '</div>' : '') +
                '</div>';
            const rows = filtered(project);
            body = (loading ? note(t('dthLoading')) : '') +
                (err && !testersCache.has(id) ? note(t('dthPeopleError')) : '') +
                (rows.length ? '<div class="dth-stack">' + rows.map(row => card(project, row)).join('') + '</div>' : emptyState(project));
        }
        return '<section class="dth-workspace lf-people-ws">' +
            '<div class="dth-stack" style="gap:10px">' + status + seg + '</div>' + tools + body + '</section>';
    }

    function act(action, appId, button) {
        const id = Number(appId);
        const st = stateOf(id);
        if (action === 'pa-view-active' || action === 'pa-view-queue' || action === 'pa-view-history') {
            st.view = action.slice('pa-view-'.length); st.detail = 0; return true;
        }
        if (action === 'pa-attention') { st.attention = !st.attention; return true; }
        if (action === 'pa-search-toggle') {
            st.searchOpen = !(st.searchOpen || st.query);
            if (!st.searchOpen) st.query = '';
            return true;
        }
        if (action === 'pa-filter-toggle') {
            st.filterOpen = !(st.filterOpen || st.format !== 'all' || st.route !== 'all');
            if (!st.filterOpen) { st.format = 'all'; st.route = 'all'; }
            return true;
        }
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
