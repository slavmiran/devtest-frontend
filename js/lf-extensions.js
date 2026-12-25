/* DTH-UX-07: Universal Project Extensions client store & UI workspace.
   Single source of truth from GET /api/apps/{app_id}/extensions.
   Never modifies backend rules, slot prices, or economy formulas. */
(function () {
    'use strict';

    const byApp = new Map();
    const inflight = new Map();

    const ERROR_KEYS = {
        extension_slot_limit: 'extErrSlotLimit',
        extension_keywords_required: 'extErrKeywordsRequired',
        extension_scenario_required: 'extErrScenarioRequired',
        campaign_not_found: 'extErrNotFound',
        scenario_not_found: 'extErrNotFound',
        campaign_paused: 'extErrPaused',
        not_owner: 'extErrNoAccess',
        campaign_not_live: 'extErrNotLive'
    };

    function t(key, vars) { return String(window.t(key, vars || {}, window.lang || 'ru')); }
    function e(value) { return window.DthLive ? window.DthLive.escape(value) : String(value ?? ''); }
    function icon(name) { return window.LFProjectSpace?.icon ? window.LFProjectSpace.icon(name) : ''; }
    function num(value) {
        if (value == null || value === '' || !Number.isFinite(Number(value))) return '—';
        return new Intl.NumberFormat(window.lang === 'en' ? 'en' : 'ru').format(Number(value));
    }
    function actor() {
        return (typeof window.getTelegramInitDataRaw === 'function' ? window.getTelegramInitDataRaw() : '') ||
            window.Telegram?.WebApp?.initData || '';
    }
    function apiBase() { return String(window.API_BASE || '/api').replace(/\/$/, ''); }
    function projectOf(appId) {
        return (window.myProjects || []).find(p => Number(p.id || p.app_id) === Number(appId)) || {id: Number(appId), app_id: Number(appId)};
    }
    function stateOf(appId) {
        const id = Number(appId);
        const curActor = actor();
        const existing = byApp.get(id);
        if (existing && existing.actor !== curActor) {
            byApp.delete(id);
            inflight.delete(id);
        }
        if (!byApp.has(id)) {
            byApp.set(id, {
                actor: curActor,
                loaded: false,
                loading: false,
                unavailable: false,
                error: null,
                actionError: null,
                data: null,
                busyKey: null,
                stack: [],
                returnLabelKey: 'lfOverview'
            });
        }
        return byApp.get(id);
    }
    function notify(appId) {
        try {
            window.dispatchEvent(new CustomEvent('live-extensions:updated', {
                detail: {appId: Number(appId), data: stateOf(appId).data}
            }));
        } catch (_) {}
    }
    function toast(key) {
        if (window.showToast) window.showToast(t(key));
    }
    function errorText(code) {
        return t(ERROR_KEYS[code] || 'extErrGeneric');
    }

    function applyData(appId, data) {
        const st = stateOf(appId);
        st.loaded = true;
        st.loading = false;
        st.unavailable = false;
        st.error = null;
        st.actionError = null;
        st.data = data;
        const proj = projectOf(appId);
        if (proj && (proj.id || proj.app_id)) proj.live_extensions = data;
        notify(appId);
    }

    function ensure(appId, force) {
        const id = Number(appId);
        if (!id) return Promise.resolve(null);
        const st = stateOf(id);
        const tok = actor();
        if (!tok) return Promise.resolve(null);
        if (!force && st.loaded) return Promise.resolve(st.data);
        if (inflight.has(id)) return inflight.get(id);

        st.loading = true;
        if (force) st.error = null;
        const reqActor = tok;
        const p = (async () => {
            try {
                const res = await fetch(
                    apiBase() + '/apps/' + id + '/extensions?init_data=' + encodeURIComponent(tok),
                    {cache: 'no-store'}
                );
                let json = null;
                try { json = await res.json(); } catch (_) {}
                if (actor() !== reqActor) return null;
                if (!res.ok) {
                    const code = json?.code || '';
                    st.loading = false;
                    st.error = errorText(code);
                    notify(id);
                    return null;
                }
                // Compatibility with legacy test catch-all mocks returning {status:'success', items:[]} without capacity
                if (!json || json.status !== 'success' || !json.capacity || typeof json.capacity.limit !== 'number') {
                    st.loading = false;
                    st.loaded = true;
                    st.unavailable = true;
                    st.error = null;
                    st.data = null;
                    notify(id);
                    return null;
                }
                applyData(id, json);
                return json;
            } catch (_) {
                if (actor() !== reqActor) return null;
                st.loading = false;
                st.error = t('extErrNetwork');
                notify(id);
                return null;
            } finally {
                inflight.delete(id);
            }
        })();
        inflight.set(id, p);
        return p;
    }

    async function mutate(appId, endpoint, kind, targetId) {
        const id = Number(appId);
        const tId = Number(targetId || 0);
        const st = stateOf(id);
        const key = endpoint + ':' + kind + ':' + tId;
        if (st.busyKey) return {ok: false, code: 'busy'};
        const tok = actor();
        if (!tok) return {ok: false, code: 'not_owner'};

        st.busyKey = key;
        st.actionError = null;
        notify(id);
        try {
            // Backend ExtensionTogglePayload has extra='forbid' — NEVER send request_key here.
            const res = await fetch(apiBase() + '/apps/' + id + '/extensions/' + endpoint, {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({init_data: tok, kind, target_id: tId})
            });
            let json = null;
            try { json = await res.json(); } catch (_) {}
            if (actor() !== tok) return {ok: false, code: 'actor_changed'};
            if (!res.ok || !json || json.status !== 'success') {
                const code = json?.code || 'failed';
                st.actionError = errorText(code);
                toast(ERROR_KEYS[code] || 'extErrGeneric');
                return {ok: false, code};
            }
            if (json.capacity) applyData(id, json);
            else await ensure(id, true);
            try {
                window.dispatchEvent(new CustomEvent('live-campaigns:refresh', {detail: {appId: id, reveal: false}}));
            } catch (_) {}
            window.LiveCampaigns?.activate?.(id);
            return {ok: true, data: st.data};
        } catch (_) {
            st.actionError = t('extErrNetwork');
            toast('extErrNetwork');
            return {ok: false, code: 'network'};
        } finally {
            st.busyKey = null;
            notify(id);
        }
    }

    function activate(appId, kind, targetId) {
        return mutate(appId, 'activate', kind, targetId || 0);
    }

    function disable(appId, kind, targetId) {
        return mutate(appId, 'disable', kind, targetId || 0);
    }

    function get(appId) {
        const st = stateOf(appId);
        return {
            loaded: st.loaded,
            loading: st.loading,
            unavailable: st.unavailable,
            error: st.error,
            actionError: st.actionError,
            data: st.data,
            busyKey: st.busyKey
        };
    }

    function isKeywordsActive(appId) {
        const st = stateOf(appId);
        if (!st.loaded || st.unavailable || !st.data) return null;
        const item = (st.data.items || []).find(row => row.kind === 'keywords');
        return !!(item && item.state === 'active');
    }

    function keywordsItem(appId) {
        const st = stateOf(appId);
        return (st.data?.items || []).find(row => row.kind === 'keywords') || null;
    }

    function bridgeSeats(project) {
        const rows = project?.live_campaign_rows || [];
        const bridge = rows.find(r => r.kind === 'closed_bridge');
        if (!bridge) return null;
        const occ = Number(bridge.free_occupied);
        const total = Number(bridge.total_slots);
        if (!Number.isFinite(occ) || !Number.isFinite(total) || total <= 0) return null;
        return {occupied: occ, total};
    }

    function findItem(data, kind, targetId) {
        const items = data?.items || [];
        const tId = (kind === 'bridge' || kind === 'keywords') ? 0 : Number(targetId || 0);
        return items.find(row => row.kind === kind && Number(row.target_id || 0) === tId) || null;
    }

    function findScenario(data, scenarioId) {
        return (data?.scenarios || []).find(row => Number(row.id) === Number(scenarioId)) || null;
    }

    function itemDisplayTitle(row) {
        if (!row) return '';
        if (row.kind === 'bridge') return 'Bridge';
        if (row.kind === 'keywords') return t('extKeywordsTitle');
        if (row.kind === 'scenario') return t('extScenarioNamed', {name: row.title || t('dthExtScenario')});
        if (row.kind === 'extra_campaign') return t('extCampaignNamed', {name: row.title || t('dthExtCampaign')});
        return row.title || row.kind;
    }

    function itemGlyph(kind) {
        if (kind === 'bridge') return 'link';
        if (kind === 'keywords') return 'search';
        if (kind === 'scenario') return 'route';
        if (kind === 'extra_campaign') return 'layers';
        return 'puzzle';
    }

    function itemSubtitle(row, project) {
        if (!row) return '';
        if (row.state === 'draining') {
            const p = Number(row.participants || 0);
            return p > 0 ? t('extSubDrainingCount', {n: num(p)}) : t('extSubDraining');
        }
        if (row.kind === 'bridge') {
            const seats = bridgeSeats(project);
            return seats ? t('extBridgeSlotMeta', {used: num(seats.occupied), total: num(seats.total)}) : t('extOneSlot');
        }
        if (row.kind === 'keywords') return t('extKeywordsSlotMeta');
        if (row.kind === 'scenario') {
            const sc = findScenario(stateOf(Number(project.id || project.app_id)).data, row.target_id);
            const count = Array.isArray(sc?.linked_campaign_ids) ? sc.linked_campaign_ids.length : 0;
            return count > 0 ? t('extScenarioRoutesMeta', {n: num(count)}) : t('extOneSlot');
        }
        return t('extOneSlot');
    }

    function occupiedItems(data) {
        return (data?.items || []).filter(row => row.state === 'active' || row.state === 'draining');
    }

    function savedItems(data) {
        const items = (data?.items || []).filter(row => row.state === 'saved' || row.state === 'disabled');
        // Include any scenarios not already represented in items or with saved/disabled extension_state
        const seenSc = new Set(items.filter(r => r.kind === 'scenario').map(r => Number(r.target_id)));
        const extraSc = (data?.scenarios || [])
            .filter(sc => (sc.extension_state === 'saved' || sc.extension_state === 'disabled') && !seenSc.has(Number(sc.id)))
            .map(sc => ({
                id: 'sc-' + sc.id,
                kind: 'scenario',
                target_id: sc.id,
                state: sc.extension_state || 'saved',
                title: sc.title,
                stepsCount: Array.isArray(sc.activity?.steps) ? sc.activity.steps.length : 0
            }));
        return items.concat(extraSc).map(row => {
            if (row.kind === 'scenario' && row.stepsCount == null) {
                const sc = findScenario(data, row.target_id);
                return Object.assign({}, row, {stepsCount: Array.isArray(sc?.activity?.steps) ? sc.activity.steps.length : 0});
            }
            return row;
        });
    }

    /* Navigation stack */
    function hasNested(appId) {
        return stateOf(appId).stack.length > 0;
    }
    function currentView(appId) {
        const stack = stateOf(appId).stack;
        return stack.length ? stack[stack.length - 1] : null;
    }
    function openManager(appId, returnLabelKey) {
        const st = stateOf(appId);
        st.returnLabelKey = returnLabelKey || (st.stack.length ? st.returnLabelKey : 'lfOverview');
        st.actionError = null;
        st.stack = [{view: 'manager'}];
        ensure(appId, !st.loaded);
    }
    function openCatalog(appId, returnLabelKey) {
        const st = stateOf(appId);
        if (!st.stack.length) {
            st.returnLabelKey = returnLabelKey || 'lfOverview';
            st.stack = [{view: 'manager'}, {view: 'catalog'}];
        } else {
            st.stack.push({view: 'catalog'});
        }
        st.actionError = null;
        ensure(appId, !st.loaded);
    }
    function openInfo(appId, kind, targetId) {
        const st = stateOf(appId);
        st.actionError = null;
        st.stack.push({view: 'info', kind, targetId: Number(targetId || 0)});
        ensure(appId, !st.loaded);
    }
    function openSaved(appId) {
        const st = stateOf(appId);
        st.actionError = null;
        st.stack.push({view: 'saved'});
        ensure(appId, !st.loaded);
    }
    function openDisconnect(appId, kind, targetId) {
        const st = stateOf(appId);
        st.actionError = null;
        st.stack.push({view: 'disconnect', kind, targetId: Number(targetId || 0)});
        ensure(appId, !st.loaded);
    }
    function closeNested(appId) {
        const st = stateOf(appId);
        st.actionError = null;
        if (st.stack.length) st.stack.pop();
        return 0;
    }
    function clearStack(appId) {
        const st = stateOf(appId);
        st.stack = [];
        st.actionError = null;
    }
    function backLabel(appId) {
        const st = stateOf(appId);
        if (st.stack.length <= 1) return t(st.returnLabelKey || 'lfOverview');
        const prev = st.stack[st.stack.length - 2];
        if (prev.view === 'manager') return t('extBackManager');
        if (prev.view === 'catalog') return t('extBackCatalog');
        if (prev.view === 'saved') return t('extBackSaved');
        if (prev.view === 'info') return t('extBackInfo');
        return t('lfBack');
    }
    function headerAside(appId) {
        const st = stateOf(appId);
        const cur = currentView(appId);
        if (!cur) return '';
        if (cur.view === 'manager') {
            return '<button type="button" class="dth-context-aside is-primary" data-lf-action="ext-go-catalog">' + e(t('extCatalogShort')) + '</button>';
        }
        if (cur.view === 'catalog' || cur.view === 'saved') {
            const free = st.data?.capacity?.free;
            const txt = typeof free === 'number' ? t('extAsideFree', {n: num(free)}) : '';
            return '<span class="dth-context-aside">' + e(txt) + '</span>';
        }
        if (cur.view === 'disconnect') {
            return '<span class="dth-context-aside">' + e(t('extAsideDisconnect')) + '</span>';
        }
        if (cur.view === 'info') {
            const row = findItem(st.data, cur.kind, cur.targetId);
            const label = row?.state === 'active' ? t('extStateConnected')
                : row?.state === 'draining' ? t('extStateDraining')
                    : t('extStateNotConnected');
            const cls = row?.state === 'active' ? ' is-success' : row?.state === 'draining' ? ' is-warning' : '';
            return '<span class="dth-context-aside' + (cls ? ' dth-ext-status' + cls : '') + '">' + e(label) + '</span>';
        }
        return '';
    }

    function loadingView() {
        return '<div class="dth-ext-ws">' +
            '<div class="dth-ext-head">' + icon('puzzle') + '<h1 class="dth-h2">' + e(t('extManagerTitle')) + '</h1></div>' +
            '<div class="dth-ext-skeleton" aria-busy="true">' +
            '<div class="dth-ext-skel-line is-lg"></div>' +
            '<div class="dth-ext-skel-line is-short"></div>' +
            '<div class="dth-ext-skel-line"></div></div>' +
            '<p class="dth-note">' + e(t('extLoading')) + '</p></div>';
    }

    function errorView(message) {
        return '<div class="dth-ext-ws">' +
            '<div class="dth-ext-head">' + icon('puzzle') + '<h1 class="dth-h2">' + e(t('extManagerTitle')) + '</h1></div>' +
            '<div class="dth-ext-error" role="alert"><p>' + e(message) + '</p>' +
            '<button type="button" class="dth-secondary dth-block" data-lf-action="ext-retry">' + e(t('extRetry')) + '</button></div></div>';
    }

    function renderBars(occupied, limit) {
        const count = Math.max(1, Number(limit || 3));
        const cells = [];
        for (let i = 0; i < count; i++) {
            const row = occupied[i];
            const cls = !row ? '' : row.state === 'draining' ? ' is-draining' : ' is-active';
            cells.push('<span class="dth-ext-bar' + cls + '"></span>');
        }
        return '<div class="dth-ext-bars" aria-hidden="true">' + cells.join('') + '</div>';
    }

    function renderManager(project, st) {
        const data = st.data;
        const cap = data.capacity || {used: 0, limit: 3, free: 3};
        const used = Number(cap.used || 0);
        const limit = Math.max(1, Number(cap.limit || 3));
        const free = Math.max(0, limit - used);
        const isFull = used >= limit;
        const occ = occupiedItems(data);
        const saved = savedItems(data);

        const capCard = isFull
            ? '<section class="dth-card is-warn" aria-label="' + e(t('extSlotsAria')) + '">' +
                '<div class="dth-card-head is-top"><div>' +
                '<span class="dth-title-md">' + e(t('extFullTitle', {n: num(limit)})) + '</span>' +
                '<span class="dth-sub">' + e(t('extFullSub')) + '</span></div>' +
                '<span class="dth-item-mono dth-ext-status is-warning">' + e(num(used) + ' / ' + num(limit)) + '</span></div>' +
                renderBars(occ, limit) +
                '<div class="dth-actions dth-ext-actions">' +
                '<button type="button" class="dth-primary" data-lf-action="ext-buy-slot">' + e(t('extAddSlot')) + '</button>' +
                '<button type="button" class="dth-secondary" data-lf-action="ext-go-catalog">' + e(t('extOpenCatalog')) + '</button>' +
                '</div></section>'
            : '<section class="dth-card" aria-label="' + e(t('extSlotsAria')) + '">' +
                '<div class="dth-card-head is-top"><div>' +
                '<span class="dth-title-md">' + e(t('extUsedTitle', {used: num(used), limit: num(limit)})) + '</span>' +
                '<span class="dth-sub">' + e(used === 0 ? t('extAllFreeSub', {n: num(free)}) : t('extFreeSub', {n: num(free)})) + '</span></div>' +
                '<span class="dth-metric-md dth-ext-sub-accent">' + e(num(free)) + '</span></div>' +
                renderBars(occ, limit) +
                '<button type="button" class="dth-primary dth-block" data-lf-action="ext-go-catalog">' +
                icon('plus') + '<span>' + e(t('extConnectBtn')) + '</span></button></section>';

        const activeRows = occ.map(row => {
            const isDraining = row.state === 'draining';
            const cls = isDraining ? 'is-warning-icon' : 'is-primary-icon';
            return '<button type="button" class="dth-item ' + cls + '" data-lf-action="ext-info-' + e(row.kind) + '-' + e(row.target_id || 0) + '">' +
                icon(itemGlyph(row.kind)) +
                '<span class="dth-item-text"><span class="dth-item-title">' + e(itemDisplayTitle(row)) + '</span>' +
                '<span class="dth-item-sub' + (isDraining ? ' is-warn' : '') + '">' + e(itemSubtitle(row, project)) + '</span></span>' +
                '<span class="dth-item-end">' + icon('chev') + '</span></button>';
        }).join('');

        const activeSection = occ.length
            ? '<section class="dth-section"><h2 class="dth-group-title">' + e(isFull ? t('extActiveHead') : t('extConnectedHead', {n: num(occ.length)})) + '</h2>' +
                '<div class="dth-list">' + activeRows + '</div></section>'
            : '<section class="dth-section"><div class="dth-card"><p class="dth-body">' + e(t('extEmptyActive')) + '</p></div></section>';

        const extraSection = '<div class="dth-list">' +
            '<button type="button" class="dth-item" data-lf-action="ext-go-saved">' +
            '<span class="dth-item-text"><span class="dth-item-title">' + e(t('extSavedRowTitle')) + '</span>' +
            '<span class="dth-item-sub">' + e(saved.length ? t('extSavedRowSub', {n: num(saved.length)}) : t('extSavedRowEmpty')) + '</span></span>' +
            '<span class="dth-item-end">' + icon('chev') + '</span></button>' +
            (cap.next_slot ? '<button type="button" class="dth-item" data-lf-action="ext-buy-slot">' +
                '<span class="dth-item-text"><span class="dth-item-title">' + e(t('extExpandTitle')) + '</span>' +
                '<span class="dth-item-sub">' + e(t('extExpandSub', {price: num(cap.next_price)})) + '</span></span>' +
                '<span class="dth-item-end">' + icon('plusCircle') + '</span></button>' : '') +
            '</div>';

        const errHtml = st.actionError ? '<div class="dth-ext-error" role="alert"><p>' + e(st.actionError) + '</p></div>' : '';

        return '<div class="dth-ext-ws">' +
            '<div><div class="dth-ext-head">' + icon('puzzle') + '<h1 class="dth-h2">' + e(t('extManagerTitle')) + '</h1></div>' +
            '<p class="dth-lead" style="margin-top:4px">' + e(t('extManagerLead')) + '</p></div>' +
            errHtml +
            capCard +
            activeSection +
            extraSection +
            (isFull ? '<p class="dth-note">' + e(t('extFullFootNote')) + '</p>' : '') +
            '</div>';
    }

    function renderCatalog(project, st) {
        const data = st.data;
        const items = data?.items || [];
        const bridgeItem = findItem(data, 'bridge', 0);
        const kwItem = findItem(data, 'keywords', 0);
        const activeScenarios = (data?.scenarios || []).filter(sc => sc.occupies_slot);
        const activeExtras = items.filter(row => row.kind === 'extra_campaign' && (row.state === 'active' || row.state === 'draining'));

        function catBadge(row) {
            if (!row) return '';
            if (row.state === 'active') return '<span class="dth-ext-status is-success">' + e(t('extStateConnected')) + '</span>';
            if (row.state === 'draining') return '<span class="dth-ext-status is-warning">' + e(t('extStateDraining')) + '</span>';
            return '';
        }

        const catRow = (action, title, desc, badge, isPrimary) =>
            '<button type="button" class="dth-item is-top ' + (isPrimary ? 'is-primary-icon' : '') + '" data-lf-action="' + action + '">' +
            icon('puzzle') +
            '<span class="dth-item-text"><span class="dth-ext-title-inline"><span class="dth-item-title">' + e(title) + '</span>' + badge + '</span>' +
            '<span class="dth-item-sub is-wrap">' + e(desc) + '</span></span>' +
            '<span class="dth-item-end">' + icon('chev') + '</span></button>';

        return '<div class="dth-ext-ws">' +
            '<div><h1 class="dth-h2">' + e(t('extCatalogTitle')) + '</h1>' +
            '<p class="dth-lead" style="margin-top:4px">' + e(t('extCatalogLead')) + '</p></div>' +
            '<div class="dth-list">' +
            catRow('ext-info-bridge-0', 'Bridge', t('extCatBridgeDesc'), catBadge(bridgeItem), bridgeItem?.state === 'active') +
            catRow('ext-info-keywords-0', t('extKeywordsTitle'), t('extCatKeywordsDesc'), catBadge(kwItem), kwItem?.state === 'active') +
            catRow('ext-info-scenario-0', t('extScenariosTitle'), t('extCatScenariosDesc'), activeScenarios.length ? '<span class="dth-ext-status is-success">' + e(t('extCountActive', {n: num(activeScenarios.length)})) + '</span>' : '', activeScenarios.length > 0) +
            catRow('ext-info-extra_campaign-0', t('extExtrasTitle'), t('extCatExtrasDesc'), activeExtras.length ? '<span class="dth-ext-status is-success">' + e(t('extCountActive', {n: num(activeExtras.length)})) + '</span>' : '', activeExtras.length > 0) +
            '</div>' +
            '<section class="dth-section"><h2 class="dth-group-title">' + e(t('extFreeGroupTitle')) + '</h2>' +
            '<div class="dth-ext-free-list">' +
            '<div class="dth-ext-free-row"><span>' + e(t('extFreeSearch')) + '</span><span class="dth-ext-status is-muted">' + e(t('extFreeInGrowth')) + '</span></div>' +
            '<div class="dth-ext-free-row"><span>' + e(t('extFreeAnalytics')) + '</span><span class="dth-ext-status is-muted">' + e(t('extFreeBase')) + '</span></div>' +
            '<div class="dth-ext-free-row"><span>' + e(t('extFreeExternal')) + '</span><span class="dth-ext-status is-stars">Stars</span></div>' +
            '</div></section></div>';
    }

    function renderInfo(project, st, cur) {
        const appId = Number(project.id || project.app_id);
        const kind = cur.kind;
        const targetId = Number(cur.targetId || 0);
        const data = st.data;
        const cap = data?.capacity || {used: 0, limit: 3, free: 3};
        const isFull = Number(cap.used) >= Number(cap.limit);
        const item = findItem(data, kind, targetId);
        const scenarios = data?.scenarios || [];
        const busy = !!st.busyKey;

        const errHtml = st.actionError ? '<div class="dth-ext-error" role="alert"><p>' + e(st.actionError) + '</p></div>' : '';

        if (kind === 'scenario' && targetId === 0) {
            const activeSc = scenarios.filter(s => s.occupies_slot);
            const savedSc = scenarios.filter(s => !s.occupies_slot);
            const scRows = activeSc.map(sc => {
                const cnt = Array.isArray(sc.linked_campaign_ids) ? sc.linked_campaign_ids.length : 0;
                const isDraining = sc.extension_state === 'draining';
                return '<button type="button" class="dth-item" data-lf-action="ext-info-scenario-' + e(sc.id) + '">' +
                    '<span class="dth-item-text"><span class="dth-item-title is-sm">' + e('«' + (sc.title || t('dthExtScenario')) + '»') + '</span>' +
                    '<span class="dth-item-sub' + (isDraining ? ' is-warn' : '') + '">' + e(isDraining ? t('extSubDraining') : cnt > 0 ? t('extScenarioActiveRoutes', {n: num(cnt)}) : t('extStateActive')) + '</span></span>' +
                    '<span class="dth-item-mono">' + e(t('extOneSlot')) + '</span></button>';
            }).join('');

            return '<div class="dth-ext-ws">' +
                '<div class="dth-ext-head-top"><span class="dth-ext-badge">' + icon('puzzle') + '</span>' +
                '<div><h1 class="dth-h2">' + e(t('extScenariosTitle')) + '</h1>' +
                '<p class="dth-lead">' + e(t('extScenariosLead')) + '</p></div></div>' +
                errHtml +
                '<div class="dth-ext-free-list"><div class="dth-ext-free-row"><strong class="dth-title-sm">' + e(t('extSlotRuleTitle')) + '</strong>' +
                '<span class="dth-item-mono dth-ext-sub-accent">' + e(t('extScenarioRuleBadge')) + '</span></div>' +
                '<p class="dth-sub" style="margin:0">' + e(t('extScenarioRuleDesc')) + '</p></div>' +
                '<div class="dth-list">' + scRows +
                '<button type="button" class="dth-item" data-lf-action="ext-go-saved">' +
                '<span class="dth-item-text"><span class="dth-item-title is-sm">' + e(t('extSavedScenariosTitle', {n: num(savedSc.length)})) + '</span>' +
                '<span class="dth-item-sub">' + e(t('extSavedScenariosSub')) + '</span></span>' +
                '<span class="dth-item-end">' + icon('chev') + '</span></button></div>' +
                '<details class="dth-ext-details"><summary><span>' + e(t('extHowTitle')) + '</span>' + icon('down') + '</summary>' +
                '<div class="dth-ext-details-body"><p>' + e(t('extScHow1')) + '</p><p>' + e(t('extScHow2')) + '</p><p>' + e(t('extScHow3')) + '</p></div></details>' +
                '<button type="button" class="dth-primary dth-block" data-lf-action="ext-open-settings-cooperation">' + e(t('extPickInRoute')) + '</button>' +
                '</div>';
        }

        if (kind === 'extra_campaign' && targetId === 0) {
            const extras = (data?.items || []).filter(r => r.kind === 'extra_campaign');
            const rowsHtml = extras.length
                ? '<div class="dth-list">' + extras.map(r =>
                    '<button type="button" class="dth-item" data-lf-action="ext-info-extra_campaign-' + e(r.target_id) + '">' +
                    '<span class="dth-item-text"><span class="dth-item-title is-sm">' + e(itemDisplayTitle(r)) + '</span>' +
                    '<span class="dth-item-sub">' + e(r.state === 'active' ? t('extStateConnected') : r.state === 'draining' ? t('extStateDraining') : t('extStateSaved')) + '</span></span>' +
                    '<span class="dth-item-end">' + icon('chev') + '</span></button>').join('') + '</div>'
                : '<div class="dth-card"><p class="dth-body">' + e(t('extNoExtras')) + '</p></div>';
            return '<div class="dth-ext-ws">' +
                '<div class="dth-ext-head-top"><span class="dth-ext-badge">' + icon('puzzle') + '</span>' +
                '<div><h1 class="dth-h2">' + e(t('extExtrasTitle')) + '</h1>' +
                '<p class="dth-lead">' + e(t('extCatExtrasDesc')) + '</p></div></div>' +
                rowsHtml +
                '<button type="button" class="dth-primary dth-block" data-lf-action="ext-open-settings-campaigns">' + e(t('extOpenCampaigns')) + '</button></div>';
        }

        // Single extension card: bridge, keywords, specific scenario, or specific extra_campaign
        const title = kind === 'bridge' ? 'Bridge'
            : kind === 'keywords' ? t('extKeywordsTitle')
                : itemDisplayTitle(item || {kind, target_id: targetId, title: findScenario(data, targetId)?.title});
        const lead = kind === 'bridge' ? t('extBridgeLead')
            : kind === 'keywords' ? t('extKeywordsLead')
                : kind === 'scenario' ? t('extScenariosLead')
                    : t('extCatExtrasDesc');
        const valueBody = kind === 'bridge' ? t('extBridgeValue')
            : kind === 'keywords' ? t('extKeywordsValue')
                : kind === 'scenario' ? t('extScenarioRuleDesc')
                    : t('extExtrasValue');
        const schemeHtml = kind === 'bridge'
            ? '<div class="dth-ext-scheme"><div><strong class="dth-title-sm">Closed Test</strong><span class="dth-sub">' + e(t('extSchemeParticipants')) + '</span></div>' +
                icon('sync') +
                '<div><strong class="dth-title-sm">' + e(t('extSchemeYourLive')) + '</strong><span class="dth-sub">' + e(t('extSchemeGrants')) + '</span></div></div>'
            : '';
        const howSteps = kind === 'bridge'
            ? [t('extBrHow1'), t('extBrHow2'), t('extBrHow3')]
            : kind === 'keywords'
                ? [t('extKwHow1'), t('extKwHow2'), t('extKwHow3')]
                : [t('extScHow1'), t('extScHow2'), t('extScHow3')];
        const settingsAction = kind === 'bridge' ? 'ext-open-settings-bridge'
            : kind === 'extra_campaign' ? 'ext-open-settings-campaigns'
                : 'ext-open-settings-cooperation';
        const state = item?.state || 'saved';
        const isBusyThis = st.busyKey === ('activate:' + kind + ':' + targetId);

        let actionsHtml = '';
        if (state === 'active') {
            actionsHtml = '<button type="button" class="dth-primary dth-block" data-lf-action="' + settingsAction + '">' + e(t('extOpenSettings')) + '</button>' +
                '<button type="button" class="dth-secondary dth-block" data-lf-action="ext-go-disconnect-' + e(kind) + '-' + e(targetId) + '">' + e(t('extDisconnectBtn')) + '</button>';
        } else if (state === 'draining') {
            actionsHtml = '<button type="button" class="dth-primary dth-block" data-lf-action="ext-activate-' + e(kind) + '-' + e(targetId) + '"' + (busy ? ' disabled' : '') + '>' +
                e(isBusyThis ? t('extWorking') : t('extResumeBtn')) + '</button>' +
                '<button type="button" class="dth-secondary dth-block" data-lf-action="ext-go-disconnect-' + e(kind) + '-' + e(targetId) + '">' + e(t('extDisconnectStatusBtn')) + '</button>';
        } else if (isFull) {
            actionsHtml = '<div class="dth-ext-warn-box"><p>' + e(t('extFullConnectWarn', {limit: num(cap.limit)})) + '</p></div>' +
                '<button type="button" class="dth-primary dth-block" data-lf-action="ext-buy-slot">' + e(t('extAddSlot')) + '</button>' +
                '<button type="button" class="dth-secondary dth-block" data-lf-action="' + settingsAction + '">' + e(t('extOpenSettings')) + '</button>';
        } else {
            actionsHtml = '<button type="button" class="dth-primary dth-block" data-lf-action="ext-activate-' + e(kind) + '-' + e(targetId) + '"' + (busy ? ' disabled' : '') + '>' +
                e(isBusyThis ? t('extWorking') : t('extConnectFreeSlot')) + '</button>' +
                '<button type="button" class="dth-secondary dth-block" data-lf-action="' + settingsAction + '">' + e(t('extOpenSettings')) + '</button>';
        }

        return '<div class="dth-ext-ws">' +
            '<div class="dth-ext-head-top"><span class="dth-ext-badge">' + icon('puzzle') + '</span>' +
            '<div><h1 class="dth-h2">' + e(title) + '</h1><p class="dth-lead">' + e(lead) + '</p></div></div>' +
            errHtml +
            schemeHtml +
            '<section class="dth-card"><div><h2 class="dth-title-sm">' + e(t('extValueTitle')) + '</h2>' +
            '<p class="dth-body" style="margin-top:4px">' + e(valueBody) + '</p></div>' +
            '<div class="dth-kvs"><div class="dth-kv"><span>' + e(t('extSlotUsageLabel')) + '</span><strong class="is-num">' + e(t('extOneSlot')) + '</strong></div></div></section>' +
            '<details class="dth-ext-details"><summary><span>' + e(t('extHowTitle')) + '</span>' + icon('down') + '</summary>' +
            '<div class="dth-ext-details-body">' + howSteps.map(s => '<p>' + e(s) + '</p>').join('') + '</div></details>' +
            '<div class="dth-stack">' + actionsHtml + '</div></div>';
    }

    function renderSaved(project, st) {
        const data = st.data;
        const saved = savedItems(data);
        const cap = data?.capacity || {used: 0, limit: 3, free: 3};
        const isFull = Number(cap.used) >= Number(cap.limit);
        const busy = !!st.busyKey;

        const errHtml = st.actionError ? '<div class="dth-ext-error" role="alert"><p>' + e(st.actionError) + '</p></div>' : '';

        const cards = saved.length
            ? saved.map(row => {
                const sub = row.kind === 'scenario' && row.stepsCount != null
                    ? t('extSavedStepsMeta', {n: num(row.stepsCount)})
                    : t('extSavedZeroSlots');
                const isBusyThis = st.busyKey === ('activate:' + row.kind + ':' + (row.target_id || 0));
                return '<article class="dth-ext-saved-card">' +
                    '<div class="dth-ext-saved-head"><div>' +
                    '<span class="dth-title-md">' + e(itemDisplayTitle(row)) + '</span>' +
                    '<span class="dth-sub">' + e(sub) + '</span></div>' +
                    icon('puzzle') + '</div>' +
                    '<div class="dth-actions dth-ext-actions">' +
                    '<button type="button" class="dth-primary" data-lf-action="ext-activate-' + e(row.kind) + '-' + e(row.target_id || 0) + '"' + (busy || isFull ? ' disabled' : '') + '>' +
                    e(isBusyThis ? t('extWorking') : t('extConnectShort')) + '</button>' +
                    '<button type="button" class="dth-secondary" data-lf-action="ext-info-' + e(row.kind) + '-' + e(row.target_id || 0) + '">' +
                    e(t('extDescriptionBtn')) + '</button></div></article>';
            }).join('')
            : '<div class="dth-card"><p class="dth-body">' + e(t('extSavedEmpty')) + '</p></div>';

        return '<div class="dth-ext-ws">' +
            '<div><h1 class="dth-h2">' + e(t('extSavedTitle')) + '</h1>' +
            '<p class="dth-lead" style="margin-top:4px">' + e(t('extSavedLead')) + '</p></div>' +
            errHtml +
            (isFull && saved.length ? '<div class="dth-ext-warn-box"><p>' + e(t('extFullConnectWarn', {limit: num(cap.limit)})) + '</p></div>' : '') +
            '<div class="dth-stack">' + cards + '</div></div>';
    }

    function renderDisconnect(project, st, cur) {
        const kind = cur.kind;
        const targetId = Number(cur.targetId || 0);
        const item = findItem(st.data, kind, targetId);
        const title = itemDisplayTitle(item || {kind, target_id: targetId});
        const obligations = Number(item?.obligations || 0);
        const participants = Number(item?.participants || 0);
        const canDisableNow = item ? (item.can_disable_now === true && obligations === 0) : true;
        const isDraining = item?.state === 'draining';
        const busy = !!st.busyKey;
        const isBusyThis = st.busyKey === ('disable:' + kind + ':' + targetId);

        const errHtml = st.actionError ? '<div class="dth-ext-error" role="alert"><p>' + e(st.actionError) + '</p></div>' : '';

        if (!canDisableNow || isDraining) {
            return '<div class="dth-ext-ws">' + errHtml +
                '<section class="dth-card is-warn">' +
                '<div class="dth-card-head is-top"><h1 class="dth-h2">' + e(title) + '</h1>' +
                '<span class="dth-ext-status is-warning">' + e(t('extStateDraining')) + '</span></div>' +
                '<p class="dth-body">' + e(t('extDrainBody', {n: num(participants || obligations)})) + '</p>' +
                '<div class="dth-kvs">' +
                '<div class="dth-kv"><span>' + e(t('extProjectSlotLabel')) + '</span><strong class="dth-ext-status is-warning">' + e(t('extSlotHeldUntilDone')) + '</strong></div>' +
                '<div class="dth-kv"><span>' + e(t('extSavedSettingsLabel')) + '</span><strong>' + e(t('extKeptInSaved')) + '</strong></div>' +
                '</div></section>' +
                '<p class="dth-note">' + e(t('extDrainNote')) + '</p>' +
                (!isDraining
                    ? '<button type="button" class="dth-ext-danger" data-lf-action="ext-disable-' + e(kind) + '-' + e(targetId) + '"' + (busy ? ' disabled' : '') + '>' +
                        e(isBusyThis ? t('extWorking') : t('extStartDrainingBtn')) + '</button>'
                    : '<button type="button" class="dth-primary dth-block" data-lf-action="ext-activate-' + e(kind) + '-' + e(targetId) + '"' + (busy ? ' disabled' : '') + '>' +
                        e(t('extResumeBtn')) + '</button>') +
                '<button type="button" class="dth-secondary dth-block" data-lf-action="open-people">' + e(t('extViewParticipants')) + '</button>' +
                '</div>';
        }

        return '<div class="dth-ext-ws">' + errHtml +
            '<section class="dth-card">' +
            '<h1 class="dth-h2">' + e(title) + '</h1>' +
            '<p class="dth-body">' + e(t('extInstantDisconnectBody')) + '</p>' +
            '<div class="dth-kvs">' +
            '<div class="dth-kv"><span>' + e(t('extProjectSlotLabel')) + '</span><strong class="dth-ext-status is-success">' + e(t('extSlotFreesNow')) + '</strong></div>' +
            '<div class="dth-kv"><span>' + e(t('extSavedSettingsLabel')) + '</span><strong>' + e(t('extKeptInSaved')) + '</strong></div>' +
            '</div></section>' +
            '<button type="button" class="dth-ext-danger" data-lf-action="ext-disable-' + e(kind) + '-' + e(targetId) + '"' + (busy ? ' disabled' : '') + '>' +
            e(isBusyThis ? t('extWorking') : t('extConfirmDisconnectNow')) + '</button>' +
            '</div>';
    }

    function render(project) {
        const appId = Number(project.id || project.app_id);
        const st = stateOf(appId);
        const cur = currentView(appId);
        if (!cur) return '';
        if (st.loading && !st.data) return loadingView();
        if (st.error && !st.data) return errorView(st.error);
        if (!st.data) return loadingView();
        if (cur.view === 'manager') return renderManager(project, st);
        if (cur.view === 'catalog') return renderCatalog(project, st);
        if (cur.view === 'info') return renderInfo(project, st, cur);
        if (cur.view === 'saved') return renderSaved(project, st);
        if (cur.view === 'disconnect') return renderDisconnect(project, st, cur);
        return renderManager(project, st);
    }

    function act(action, appId) {
        const id = Number(appId);
        if (action === 'ext-manager') {
            openManager(id, window.LFProjectSpace?.currentTab?.() === 'manage' ? 'lfManage' : 'lfOverview');
            return true;
        }
        if (action === 'ext-catalog') {
            openCatalog(id, window.LFProjectSpace?.currentTab?.() === 'manage' ? 'lfManage' : 'lfOverview');
            return true;
        }
        if (action === 'ext-go-catalog') { openCatalog(id); return true; }
        if (action === 'ext-go-saved') { openSaved(id); return true; }
        if (action === 'ext-retry') { ensure(id, true); return true; }
        if (action === 'ext-buy-slot') { window.LiveCampaigns?.ownerBuySlot?.(id); return true; }
        if (action === 'ext-open-settings-bridge') {
            clearStack(id);
            window.LFProjectSpace?.openSection?.(id, 'bridge');
            return true;
        }
        if (action === 'ext-open-settings-cooperation') {
            clearStack(id);
            window.LFProjectSpace?.openSection?.(id, 'cooperation');
            return true;
        }
        if (action === 'ext-open-settings-campaigns') {
            clearStack(id);
            window.LFProjectSpace?.openSection?.(id, 'campaigns');
            return true;
        }
        let m = /^ext-info-(bridge|keywords|scenario|extra_campaign)-(\d+)$/.exec(action);
        if (m) { openInfo(id, m[1], Number(m[2])); return true; }

        m = /^ext-go-disconnect-(bridge|keywords|scenario|extra_campaign)-(\d+)$/.exec(action);
        if (m) { openDisconnect(id, m[1], Number(m[2])); return true; }

        m = /^ext-activate-(bridge|keywords|scenario|extra_campaign)-(\d+)$/.exec(action);
        if (m) {
            activate(id, m[1], Number(m[2])).then(res => {
                if (res.ok) toast('extConnectedToast');
            });
            return true;
        }
        m = /^ext-disable-(bridge|keywords|scenario|extra_campaign)-(\d+)$/.exec(action);
        if (m) {
            disable(id, m[1], Number(m[2])).then(res => {
                if (res.ok) {
                    const updated = findItem(res.data, m[1], Number(m[2]));
                    if (updated?.state === 'draining') {
                        toast('extDrainingToast');
                    } else {
                        toast('extDisconnectedToast');
                        const st = stateOf(id);
                        st.stack = [{view: 'manager'}];
                        notify(id);
                    }
                }
            });
            return true;
        }
        return false;
    }

    window.addEventListener('live-campaigns:changed', ev => {
        const appId = Number(ev.detail?.appId || 0);
        if (appId > 0 && byApp.has(appId)) ensure(appId, true);
    });
    window.addEventListener('live-campaigns:refresh', ev => {
        const appId = Number(ev.detail?.appId || 0);
        if (appId > 0 && byApp.has(appId)) ensure(appId, true);
    });

    window.LFExtensions = {
        ensure, get, activate, disable,
        isKeywordsActive, keywordsItem, bridgeSeats,
        itemDisplayTitle, itemGlyph, itemSubtitle, occupiedItems, savedItems,
        hasNested, openManager, openCatalog, openInfo, openSaved, openDisconnect,
        closeNested, clearStack, backLabel, headerAside, render, act
    };
})();
