/* LF-ONBOARDING-01 v3: History prompt, format chooser, Bridge quick launch, guided route setup & interactive LIVE tour. */
(function () {
    'use strict';
    var activeTour = null;
    function t(k, v) { return String(window.t(k, v || {}, window.lang === 'en' ? 'en' : 'ru')); }
    function e(v) { return window.escapeHTML(String(v == null ? '' : v)); }
    function n(v) { return v == null || !Number.isFinite(Number(v)) ? '—' : new Intl.NumberFormat(window.lang === 'en' ? 'en-US' : 'ru-RU').format(Number(v)); }
    function auth() {
        try { return typeof window.getTelegramInitDataRaw === 'function' ? window.getTelegramInitDataRaw() : (window.Telegram?.WebApp?.initData || ''); }
        catch (_) { return ''; }
    }
    function actorId() {
        return String(window.userId || window.Telegram?.WebApp?.initDataUnsafe?.user?.id || 'guest');
    }
    function apiBase() { return String(window.API_BASE || '/api').replace(/\/+$/, ''); }
    function haptic(kind) {
        try {
            var h = (window.Telegram?.WebApp || window.tg)?.HapticFeedback;
            if (!h) return;
            if (kind === 'select' && h.selectionChanged) h.selectionChanged();
            else if (kind === 'success' && h.notificationOccurred) h.notificationOccurred('success');
            else if (h.impactOccurred) h.impactOccurred('light');
        } catch (_) {}
    }
    function toast(msg) { if (typeof window.showToast === 'function') window.showToast(msg); }
    function findProject(id) { return (window.myProjects || []).find(function (p) { return Number(p.id || p.app_id) === Number(id); }); }
    function mainRoute(project) {
        var routes = project?.live_campaign_rows?.filter(function (r) { return r.definition && !r.parent_campaign_id && !r.scenario_deleted_at; }) || [];
        return routes.find(function (r) { return r.route_priority; }) || routes.find(function (r) { return r.status === 'active' || r.contracts_enabled; }) || routes[0] || null;
    }
    function bridgeOf(project) {
        return (project?.live_campaign_rows || []).find(function (r) { return r.kind === 'closed_bridge'; }) || null;
    }
    function stateKey(id) { return 'dth.live.onb.v1:' + actorId() + ':' + Number(id); }
    function getState(id) {
        try { return JSON.parse(localStorage.getItem(stateKey(id)) || '{}') || {}; }
        catch (_) { return {}; }
    }
    function patchState(id, patch) {
        if (actorId() === 'guest') return;
        var next = Object.assign({}, getState(id), patch);
        try { localStorage.setItem(stateKey(id), JSON.stringify(next)); } catch (_) {}
        return next;
    }

    var ICONS = {
        history: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>',
        download: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 19h16"/></svg>',
        calendar: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6M17 2v6M3 11h18"/></svg>',
        chart: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18M6 16l5-5 4 3 6-8"/></svg>',
        link: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m10 13 4-4M8 16l-2 2a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0m2 4a4 4 0 0 0 6 0l5-5a4 4 0 0 0-6-6l-2 2" transform="translate(2 2) scale(.85)"/></svg>',
        repeat: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h15l-4-4m4 4-4 4M20 16H5l4-4m-4 4 4 4"/></svg>',
        wallet: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M21 10h-5v4h5"/></svg>',
        gift: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg>',
        bolt: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/></svg>',
        users: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v1"/></svg>',
        checkCircle: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>',
        info: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 10v6M12 7h.01"/></svg>',
        check: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 13 4 4L19 7"/></svg>',
        back: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 5-7 7 7 7M7 12h13"/></svg>'
    };

    function openSheet(title, html, opts) {
        opts = opts || {};
        var overlay = document.createElement('div');
        overlay.className = 'modal-overlay active lm-sheet-overlay lfo-overlay';
        overlay.innerHTML = '<section class="project-instructions-sheet lm-sheet lf-sheet-v5 lfo-sheet" role="dialog" aria-modal="true" aria-label="' + e(title) + '">' +
            '<header class="lm-sheet-header">' +
            (opts.back ? '<button type="button" class="lfo-head-btn" data-lfo-back aria-label="' + e(t('lcwBack')) + '">' + ICONS.back + '</button>' : '') +
            '<h2>' + (opts.titleIcon || '') + '<span>' + e(title) + '</span></h2>' +
            '<button type="button" data-lfo-close aria-label="' + e(t('mgClose')) + '">×</button>' +
            '</header>' +
            '<div class="lf-sheet-v5-body lfo-body">' + html + '</div></section>';
        document.body.appendChild(overlay);
        haptic('light');
        var closed = false;
        function close() {
            if (closed) return;
            closed = true;
            document.removeEventListener('keydown', onKey);
            var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
            if (reduced) { overlay.remove(); if (opts.onClose) opts.onClose(); return; }
            overlay.classList.add('is-closing');
            setTimeout(function () { overlay.remove(); if (opts.onClose) opts.onClose(); }, 180);
        }
        function onKey(ev) {
            if (ev.key === 'Escape') {
                ev.preventDefault();
                if (opts.onBack && opts.back) { opts.onBack(close); } else close();
            }
        }
        document.addEventListener('keydown', onKey);
        overlay.addEventListener('click', function (ev) {
            if (ev.target === overlay || ev.target.closest('[data-lfo-close]')) { close(); return; }
            if (ev.target.closest('[data-lfo-back]') && opts.onBack) { opts.onBack(close); }
        });
        return { overlay: overlay, body: overlay.querySelector('.lfo-body'), close: close };
    }

    async function fetchHistoryStatus(appId) {
        var raw = auth();
        if (!raw) return null;
        try {
            var res = await fetch(apiBase() + '/apps/' + Number(appId) + '/live-history-import?init_data=' + encodeURIComponent(raw), { cache: 'no-store' });
            if (!res.ok) return null;
            var data = await res.json();
            return data.history || null;
        } catch (_) { return null; }
    }

    /* §3 — Run #2+ History Import Offer (Ref 6) */
    function openHistoryPrompt(appId, onContinue) {
        var id = Number(appId);
        var done = false;
        function finish() {
            if (done) return;
            done = true;
            if (typeof onContinue === 'function') onContinue();
        }
        var modal = openSheet(t('lfoHistoryTitle'),
            '<div class="lfo-history-hero">' +
            '<span class="lfo-icon-badge is-blue">' + ICONS.history + '</span>' +
            '<p class="lfo-lead">' + e(t('lfoHistoryLead')) + '</p>' +
            '<p class="lfo-sublead">' + e(t('lfoHistoryDesc')) + '</p>' +
            '</div>' +
            '<div class="lfo-feature-card">' +
            '<div>' + ICONS.download + '<span>' + e(t('lfoHistoryItem1')) + '</span></div>' +
            '<div>' + ICONS.calendar + '<span>' + e(t('lfoHistoryItem2')) + '</span></div>' +
            '<div>' + ICONS.chart + '<span>' + e(t('lfoHistoryItem3')) + '</span></div>' +
            '</div>' +
            '<p class="lfo-quiet">' + e(t('lfoHistoryFreeNote')) + '</p>' +
            '<button type="button" class="lf-save-btn lfo-primary" data-lfo-hist-view>' + e(t('lfoHistoryView')) + '</button>' +
            '<button type="button" class="lfo-link-btn" data-lfo-hist-skip>' + e(t('lfoHistorySkip')) + '</button>' +
            '<small class="lfo-footnote">' + e(t('lfoHistoryLater')) + '</small>',
            { onClose: finish });
        modal.body.querySelector('[data-lfo-hist-view]').onclick = function () {
            patchState(id, { historyPromptDone: true });
            done = true;
            modal.close();
            if (window.LiveHistoryImport) window.LiveHistoryImport.open(id);
            else finish();
        };
        modal.body.querySelector('[data-lfo-hist-skip]').onclick = function () {
            patchState(id, { historyPromptDone: true });
            modal.close();
        };
        return modal;
    }

    async function maybeOfferHistoryAfterWelcome(appId, onDone) {
        var id = Number(appId);
        var st = getState(id);
        var p = findProject(id);
        var cached = p?.live_metrics?.history_import;
        if (cached?.imported) {
            patchState(id, { historyPromptDone: true });
            if (onDone) onDone();
            return false;
        }
        var hist = await fetchHistoryStatus(id);
        if (hist?.imported) {
            patchState(id, { historyPromptDone: true });
            if (onDone) onDone();
            return false;
        }
        if (hist?.available && !st.historyPromptDone) {
            openHistoryPrompt(id, onDone);
            return true;
        }
        if (onDone) onDone();
        return false;
    }

    /* §5 — Independent Cooperation Format Chooser (Ref 3) */
    function openStartCooperation(projectOrId) {
        var id = Number(typeof projectOrId === 'object' ? (projectOrId.id || projectOrId.app_id) : projectOrId);
        var project = findProject(id) || (typeof projectOrId === 'object' ? projectOrId : null);
        if (!project) return null;
        var bridge = bridgeOf(project);
        var route = mainRoute(project);
        // Pre-populate strictly from authoritative server state (never mutating on open!)
        var picks = {
            bridge: !!(bridge && bridge.status === 'active'),
            mutual: !!(route && route.status === 'active'),
            contracts: !!(route && route.contracts_enabled)
        };
        var slotsText = bridge && bridge.free_available != null && bridge.total_slots != null
            ? t('lfoBridgeSlotsAvail', { free: n(bridge.free_available), total: n(bridge.total_slots) })
            : t('lfoBridgeSlotsProject');

        var modal = openSheet(t('lfoStartTitle'), '<div data-lfo-chooser></div>', { back: false });
        function draw() {
            var none = !picks.bridge && !picks.mutual && !picks.contracts;
            var bothLive = picks.mutual && picks.contracts;
            var summaryRows = [];
            if (picks.bridge) summaryRows.push('<div><span class="lfo-sum-name">' + ICONS.check + ' ' + e(t('lfoSumBridge')) + '</span><em class="lfo-sum-tag">' + e(t('lfoChannelSeparate')) + '</em></div>');
            if (picks.mutual) summaryRows.push('<div><span class="lfo-sum-name">' + ICONS.check + ' ' + e(t('lfoSumMutual')) + '</span><em class="lfo-sum-tag">' + e(t('lfoChannelMain')) + '</em></div>');
            if (picks.contracts) summaryRows.push('<div><span class="lfo-sum-name">' + ICONS.check + ' ' + e(t('lfoSumContracts')) + '</span><em class="lfo-sum-tag">' + e(t('lfoChannelMain')) + '</em></div>');

            modal.body.querySelector('[data-lfo-chooser]').innerHTML =
                '<p class="bp-sec-lead">' + e(t('lfoStartLead')) + '</p>' +
                '<div class="rt-group">' +
                '<div class="rt-group-head"><span>' + e(t('lfoGroupFamiliar')) + '</span></div>' +
                '<div class="lfo-bridge-card' + (picks.bridge ? ' is-on' : '') + '">' +
                '<button type="button" class="lfo-pick-head" role="switch" aria-checked="' + picks.bridge + '" data-lfo-pick="bridge">' +
                '<span class="lfo-pick-ico">' + ICONS.link + '</span>' +
                '<span class="lfo-pick-copy"><strong>Bridge · Closed Test</strong><small>' + e(t('lfoBridgeSub')) + '</small></span>' +
                '<i class="lf-switch' + (picks.bridge ? ' is-on' : '') + '" aria-hidden="true"></i></button>' +
                '<p class="lfo-pick-desc">' + e(t('lfoBridgeDesc')) + '</p>' +
                '<ul class="lfo-bridge-perks">' +
                '<li><span class="is-good">' + ICONS.checkCircle + '</span>' + e(t('lfoBridgePerk1')) + '</li>' +
                '<li><span class="is-good">' + ICONS.gift + '</span>' + e(t('lfoBridgePerk2')) + '</li>' +
                '<li><span class="is-warn">' + ICONS.bolt + '</span>' + e(t('lfoBridgePerk3')) + '</li>' +
                '<li><span class="is-muted">' + ICONS.users + '</span>' + e(slotsText) + '</li>' +
                '</ul>' +
                '<small class="lfo-pick-foot">' + e(t('lfoBridgeFastNote')) + '</small>' +
                '</div></div>' +
                '<div class="rt-group">' +
                '<div class="rt-group-head"><span>' + e(t('lfoGroupLive')) + '</span></div>' +
                '<div class="rt-card lfo-live-card">' +
                '<div class="lfo-live-option">' +
                '<button type="button" class="lfo-pick-head" role="switch" aria-checked="' + picks.mutual + '" data-lfo-pick="mutual">' +
                '<span class="lfo-pick-ico is-quiet">' + ICONS.repeat + '</span>' +
                '<span class="lfo-pick-copy"><strong>' + e(t('mgMutualChannel')) + '</strong><small>LIVE ↔ LIVE</small></span>' +
                '<i class="lf-switch' + (picks.mutual ? ' is-on' : '') + '" aria-hidden="true"></i></button>' +
                '<p class="lfo-pick-desc">' + e(t('lfoMutualDesc')) + '</p></div>' +
                '<div class="rt-divider"></div>' +
                '<div class="lfo-live-option">' +
                '<button type="button" class="lfo-pick-head" role="switch" aria-checked="' + picks.contracts + '" data-lfo-pick="contracts">' +
                '<span class="lfo-pick-ico is-quiet">' + ICONS.wallet + '</span>' +
                '<span class="lfo-pick-copy"><strong>' + e(t('mgContractChannel')) + '</strong><small>' + e(t('mgContractChannelSub')) + '</small></span>' +
                '<i class="lf-switch' + (picks.contracts ? ' is-on' : '') + '" aria-hidden="true"></i></button>' +
                '<p class="lfo-pick-desc">' + e(t('lfoContractsDesc')) + '</p></div>' +
                (bothLive ? '<p class="rt-inline-note">' + e(t('lfoBothLiveNote')) + '</p>' : '') +
                '</div></div>' +
                '<div class="rt-group">' +
                '<div class="rt-group-head"><span>' + e(t('lfoSelectedTitle')) + '</span></div>' +
                '<div class="lfo-summary-list">' +
                (summaryRows.length ? summaryRows.join('') : '<small class="rt-hint">' + e(t('lfoSelectedNone')) + '</small>') +
                '</div></div>' +
                '<button type="button" class="lf-save-btn lfo-primary" data-lfo-continue>' +
                e(t(none ? 'lfoOpenProject' : 'lfoContinueSetup')) + '</button>' +
                '<button type="button" class="lfo-link-btn" data-lfo-later>' + e(t('lfoSetupLater')) + '</button>';
        }
        draw();
        modal.body.addEventListener('click', function (ev) {
            var pick = ev.target.closest('[data-lfo-pick]');
            if (pick) {
                var k = pick.dataset.lfoPick;
                picks[k] = !picks[k];
                haptic('select');
                draw();
                return;
            }
            if (ev.target.closest('[data-lfo-later]')) { modal.close(); return; }
            if (ev.target.closest('[data-lfo-continue]')) {
                var chosen = Object.assign({}, picks);
                modal.close();
                if (!chosen.bridge && !chosen.mutual && !chosen.contracts) return;
                if (chosen.bridge) {
                    openBridgeQuickLaunch(id, {
                        followWithLive: chosen.mutual || chosen.contracts,
                        wantMutual: chosen.mutual,
                        wantContracts: chosen.contracts
                    });
                } else {
                    openGuidedRouteSetup(id, { wantMutual: chosen.mutual, wantContracts: chosen.contracts, bridgeDone: false });
                }
            }
        });
        return modal;
    }

    /* §6 — Quick Launch Bridge (Ref 4) */
    function openBridgeQuickLaunch(appId, flowOpts) {
        var id = Number(appId);
        flowOpts = flowOpts || {};
        var project = findProject(id);
        if (!project) return null;
        var bridge = bridgeOf(project);
        var control = project.live_project_control;
        var alreadyActive = !!(bridge && bridge.status === 'active');
        var kdList = Array.isArray(bridge?.control_days) && bridge.control_days.length ? bridge.control_days : [1, 4, 7, 10, 14];
        var paidKd = Math.max(0, kdList.length - 1);
        var trackCost = bridge?.overlimit_cost != null ? Number(bridge.overlimit_cost) : paidKd * 10;
        var freeAvail = bridge?.free_available != null ? Number(bridge.free_available) : (bridge ? Math.max(0, Number(bridge.total_slots || 0) - Number(bridge.free_occupied || 0)) : null);
        var pool = control?.pool_available != null ? Number(control.pool_available) : null;
        var slotsText = freeAvail != null && bridge?.total_slots != null
            ? t('lfoBridgeSlotsDetail', { free: n(freeAvail), total: n(bridge.total_slots) })
            : t('lfoBridgeSlotsProject');
        var needsFunds = freeAvail === 0 && pool != null && pool < trackCost;
        var costText = freeAvail == null
            ? t('lfoBridgeCostDefault')
            : freeAvail > 0
                ? t('lfoBridgeCostFree', { over: n(trackCost) })
                : t('lfoBridgeCostOver', { over: n(trackCost) });

        var modal = openSheet(t('lfoBridgeQuickTitle'),
            '<p class="bp-sec-lead">' + e(t('lfoBridgeQuickLead')) + '</p>' +
            '<div class="rt-card lfo-kv-card">' +
            '<dl class="vol-est-rows">' +
            '<div><dt>' + e(t('lfoRowFormat')) + '</dt><dd>' + e(t('lfoValMutualTest')) + '</dd></div>' +
            '<div><dt>' + e(t('mgDuration')) + '</dt><dd>14 ' + e(t('mgDays')) + '</dd></div>' +
            '<div><dt>' + e(t('lfoRowSource')) + '</dt><dd>' + e(t('lcwLink')) + '</dd></div>' +
            '<div><dt>' + e(t('lcControlTitle')) + '</dt><dd>' + e(kdList.map(function (d) { return 'D' + d; }).join(', ')) + '</dd></div>' +
            '<div><dt>' + e(t('lfoRowAudience')) + '</dt><dd>' + e(t('lfoValCompat')) + '</dd></div>' +
            '<div><dt>' + e(t('mgSlots')) + '</dt><dd>' + e(slotsText) + '</dd></div>' +
            '<div><dt>' + e(t('lfoRowCost')) + '</dt><dd>' + e(costText) + '</dd></div>' +
            '</dl></div>' +
            '<div class="lfo-resource-box">' +
            '<div class="lfo-resource-head">' + ICONS.gift + '<strong>' + e(t('lfoBridgeResourcesTitle')) + '</strong></div>' +
            '<p>' + e(t('lfoBridgeResourcesBody')) + '</p></div>' +
            (needsFunds ? '<p class="vol-low-note">' + e(t('lfoBridgeLowFunds', { need: n(trackCost), have: n(pool) })) + '</p>' : '') +
            '<p class="lfo-obligation-note">' + ICONS.info + '<span>' + e(t('lfoBridgeObligation')) + '</span></p>' +
            '<p class="lm-error" role="alert" data-lfo-err></p>' +
            '<button type="button" class="lf-save-btn lfo-primary" data-lfo-bridge-confirm' + (!bridge ? ' disabled' : '') + '>' +
            e(t(alreadyActive ? (flowOpts.followWithLive ? 'lfoBridgeActiveContinue' : 'lfoBridgeActiveDone') : 'lfoBridgeConfirm')) + '</button>' +
            '<button type="button" class="lfo-link-btn" data-lfo-bridge-edit>' + e(t('lfoBridgeEdit')) + '</button>',
            { titleIcon: '<span class="lfo-head-ico">' + ICONS.link + '</span>' });

        modal.body.querySelector('[data-lfo-bridge-edit]').onclick = function () {
            modal.close();
            window.LFProjectSpace?.openSection?.(id, 'bridge');
        };
        modal.body.querySelector('[data-lfo-bridge-confirm]').onclick = async function () {
            var btn = this;
            var errEl = modal.body.querySelector('[data-lfo-err]');
            if (alreadyActive) {
                modal.close();
                if (flowOpts.followWithLive) openGuidedRouteSetup(id, { wantMutual: flowOpts.wantMutual, wantContracts: flowOpts.wantContracts, bridgeDone: true });
                else window.LFProjectSpace?.openSection?.(id, 'bridge');
                return;
            }
            if (!bridge) return;
            btn.disabled = true;
            if (errEl) errEl.textContent = '';
            try {
                var raw = auth();
                var res = await fetch(apiBase() + '/apps/' + id + '/campaigns/' + Number(bridge.id) + '/status', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ init_data: raw, revision: bridge.revision, status: 'active' })
                });
                var data = await res.json();
                if (!res.ok || data.status !== 'success') throw new Error(data.code || 'save_failed');
                window.dispatchEvent(new CustomEvent('live-campaigns:refresh', { detail: { appId: id } }));
                haptic('success');
                toast(t('lfoBridgeEnabled'));
                modal.close();
                if (flowOpts.followWithLive) {
                    openGuidedRouteSetup(id, { wantMutual: flowOpts.wantMutual, wantContracts: flowOpts.wantContracts, bridgeDone: true });
                } else {
                    window.LFProjectSpace?.openSection?.(id, 'bridge');
                }
            } catch (_) {
                if (errEl) errEl.textContent = t('lcgSaveFailed');
                btn.disabled = false;
            }
        };
        return modal;
    }

    /* §9 — Sequential Main Route Setup over existing editors */
    function openGuidedRouteSetup(appId, opts) {
        var id = Number(appId);
        opts = opts || {};
        var project = findProject(id);
        if (!project) return null;
        var existingRoute = mainRoute(project);
        var draft = existingRoute && window.LiveCampaignDraft
            ? window.LiveCampaignDraft.fromCampaign(project, existingRoute, function () { return null; })
            : (window.LiveCampaignDraft ? window.LiveCampaignDraft.create(project) : null);
        if (draft && opts.wantContracts) {
            draft.contracts = Object.assign({ enabled: true, limit: 10, daily_rate_bust: 10, kd_rate_bust: 10, source_bonus_bust: { link: 0, web: 20, keywords: 40 }, scenario_bonus_bust: 30, required_review_bonus_bust: 70, payout_mode: 'daily' }, draft.contracts || {}, { enabled: true });
        }
        var pool = project.live_project_control?.pool_available != null ? Number(project.live_project_control.pool_available) : null;
        var modal = openSheet(t('lfoRouteSetupTitle'), '<div data-lfo-guided></div>', {
            back: true,
            onBack: function (close) { close(); openStartCooperation(id); }
        });

        function draw() {
            var ret = draft?.retention || {};
            var srcList = draft && window.LiveCampaignDraft ? window.LiveCampaignDraft.allowed(draft) : ['link'];
            var srcMap = { link: t('lcwLink'), web: 'Web', keywords: t('lcwKeywords') };
            var durText = ret.min_days && ret.max_days && ret.min_days !== ret.max_days
                ? ret.min_days + '–' + ret.max_days + ' ' + t('mgDays')
                : (ret.days || 14) + ' ' + t('mgDays');
            var volText = draft?.volume?.limit_mode === 'installs'
                ? n(draft.volume.totalInstalls) + ' ' + t('volUnitShort')
                : t('volModeUnlimited');
            var kdPaid = Math.max(0, (Array.isArray(ret.checkpoints) ? ret.checkpoints.length : 1) - 1);
            var lowFunds = pool != null && ((opts.wantContracts && pool < (ret.days || 14) * 10) || (kdPaid > 0 && pool < kdPaid * 10));
            modal.body.querySelector('[data-lfo-guided]').innerHTML =
                (opts.bridgeDone ? '<p class="lfo-status-pill is-good">' + ICONS.check + ' ' + e(t('lfoBridgeSavedPill')) + '</p>' : '') +
                '<p class="bp-sec-lead">' + e(t('lfoRouteSetupLead')) + '</p>' +
                '<div class="rt-group"><div class="rt-group-head"><span>' + e(t('lfoStep1Title')) + '</span></div>' +
                '<div class="lf-choice-card">' +
                '<button type="button" class="lf-choice-row" data-lfo-edit="1"><span class="lf-choice-copy"><strong>' + e(t('mgSourcesEntry')) + '</strong><small class="lfo-row-sub">' + e(srcList.map(function (s) { return srcMap[s] || s; }).join(' · ')) + '</small></span><span class="lf-choice-right">›</span></button>' +
                '<button type="button" class="lf-choice-row" data-lfo-edit="2"><span class="lf-choice-copy"><strong>' + e(t('mgRetention')) + '</strong><small class="lfo-row-sub">' + e(durText) + '</small></span><span class="lf-choice-right">›</span></button>' +
                '<button type="button" class="lf-choice-row" data-lfo-edit="volume"><span class="lf-choice-copy"><strong>' + e(t('mgVolume')) + '</strong><small class="lfo-row-sub">' + e(volText) + '</small></span><span class="lf-choice-right">›</span></button>' +
                '</div></div>' +
                '<div class="rt-group"><div class="rt-group-head"><span>' + e(t('lfoStep2Title')) + '</span><b>' + e(t('lfoOptional')) + '</b></div>' +
                '<div class="lf-choice-card">' +
                '<button type="button" class="lf-choice-row" data-lfo-edit="3"><span class="lf-choice-copy"><strong>' + e(t('mgScenario')) + '</strong><small class="lfo-row-sub">' + e(t(draft?.activity?.enabled ? 'mgEnabled' : 'mgDisabled')) + '</small></span><span class="lf-choice-right">›</span></button>' +
                '<button type="button" class="lf-choice-row" data-lfo-edit="geo"><span class="lf-choice-copy"><strong>' + e(t('mgGeography')) + '</strong><small class="lfo-row-sub">' + e(draft?.country || t('mgAllCountries')) + '</small></span><span class="lf-choice-right">›</span></button>' +
                '</div></div>' +
                (opts.wantContracts
                    ? '<div class="rt-group"><div class="rt-group-head"><span>' + e(t('lfoStep3Title')) + '</span></div>' +
                      '<div class="lf-choice-card">' +
                      '<button type="button" class="lf-choice-row" data-lfo-edit="contracts"><span class="lf-choice-copy"><strong>' + e(t('mgContractPayTitle')) + '</strong><small class="lfo-row-sub">' + e(t('mgContractPayHint')) + '</small></span><span class="lf-choice-right">›</span></button>' +
                      '</div></div>'
                    : '') +
                (lowFunds ? '<p class="vol-low-note">' + e(t('lfoZeroFundsHint', { pool: n(pool) })) + '</p>' : '') +
                '<p class="lm-error" role="alert" data-lfo-route-err></p>' +
                '<button type="button" class="lf-save-btn lfo-primary" data-lfo-route-save>' +
                e(t(existingRoute ? 'lfoOpenTerms' : (lowFunds ? 'lfoSavePaused' : 'lfoSaveAndOpenTerms'))) + '</button>' +
                '<button type="button" class="lfo-link-btn" data-lfo-route-later>' + e(t('lfoSetupLater')) + '</button>';
        }
        draw();
        modal.body.addEventListener('click', async function (ev) {
            var editBtn = ev.target.closest('[data-lfo-edit]');
            if (editBtn) {
                var step = editBtn.dataset.lfoEdit;
                var target = /^\d+$/.test(step) ? Number(step) : step;
                if (existingRoute) {
                    window.LiveCampaignWizard?.editAt?.(id, existingRoute, target);
                } else if (draft && window.LiveCampaignWizard?.editDraftAt) {
                    window.LiveCampaignWizard.editDraftAt(id, draft, target, function (updated) {
                        draft = updated;
                        draw();
                    });
                }
                return;
            }
            if (ev.target.closest('[data-lfo-route-later]')) {
                if (draft && window.LFManagement?.setDraft) window.LFManagement.setDraft(id, draft);
                modal.close();
                return;
            }
            var saveBtn = ev.target.closest('[data-lfo-route-save]');
            if (saveBtn) {
                if (existingRoute) {
                    modal.close();
                    window.LFProjectSpace?.openSection?.(id, 'cooperation');
                    return;
                }
                if (!draft || !window.LiveCampaignWizard?.createRouteFromDraft) {
                    modal.close();
                    window.LFProjectSpace?.openSection?.(id, 'cooperation');
                    return;
                }
                var errEl = modal.body.querySelector('[data-lfo-route-err]');
                saveBtn.disabled = true;
                if (errEl) errEl.textContent = '';
                try {
                    await window.LiveCampaignWizard.createRouteFromDraft(id, draft, {
                        status: 'paused',
                        enableContracts: !!opts.wantContracts
                    });
                    haptic('success');
                    toast(t('lcgCreatedPaused'));
                    modal.close();
                    window.LFProjectSpace?.openSection?.(id, 'cooperation');
                } catch (_) {
                    if (errEl) errEl.textContent = t('lcgSaveFailed');
                    saveBtn.disabled = false;
                }
            }
        });
        return modal;
    }

    /* §14 — Interactive LIVE Tour (lightweight spotlight, skips missing targets, zero mutations) */
    var TOUR_STEPS = [
        { sel: '[data-lf-tab="overview"]', title: 'lfoTour1T', body: 'lfoTour1B' },
        { sel: '[data-lf-tab="manage"]', title: 'lfoTour2T', body: 'lfoTour2B' },
        { sel: '[data-lf-action="bridge"], [data-lf-tab="manage"]', title: 'lfoTour3T', body: 'lfoTour3B' },
        { sel: '[data-lf-tab="participants"]', title: 'lfoTour4T', body: 'lfoTour4B' },
        { sel: '[data-lf-tab="tasks"]', title: 'lfoTour5T', body: 'lfoTour5B' },
        { sel: '[data-lf-tab="analytics"]', title: 'lfoTour6T', body: 'lfoTour6B' },
        { sel: '[data-lf-tab="intelligence"]', title: 'lfoTour7T', body: 'lfoTour7B' },
        { sel: '.lf-kpis, .lf-project-head', title: 'lfoTour8T', body: 'lfoTour8B' }
    ];

    function stopTour(markDone) {
        if (!activeTour) return;
        var st = activeTour;
        activeTour = null;
        if (st.el) st.el.classList.remove('lfo-tour-target');
        st.layer.remove();
        document.removeEventListener('keydown', st.onKey);
        if (markDone && st.appId) patchState(st.appId, { tourDone: true });
    }

    function startTour(appId) {
        stopTour(false);
        var steps = TOUR_STEPS.filter(function (s) {
            return !!document.querySelector(s.sel);
        });
        if (!steps.length) { toast(t('lfoTourUnavailable')); return false; }
        var layer = document.createElement('div');
        layer.className = 'lfo-tour-overlay';
        layer.innerHTML = '<div class="lfo-tour-card" role="dialog" aria-modal="true">' +
            '<div class="lfo-tour-top"><span data-lfo-tour-count></span><button type="button" data-lfo-tour-skip>' + e(t('lfSkip')) + '</button></div>' +
            '<h4 data-lfo-tour-title></h4><p data-lfo-tour-body></p>' +
            '<div class="lfo-tour-actions">' +
            '<button type="button" class="lfo-tour-btn" data-lfo-tour-prev>' + e(t('lfoBack')) + '</button>' +
            '<button type="button" class="lfo-tour-btn is-primary" data-lfo-tour-next></button>' +
            '</div></div>';
        document.body.appendChild(layer);
        var st = { appId: Number(appId) || 0, idx: 0, layer: layer, el: null, onKey: onKey };
        activeTour = st;
        function renderStep() {
            if (st.el) st.el.classList.remove('lfo-tour-target');
            var step = steps[st.idx];
            var target = document.querySelector(step.sel);
            st.el = target || null;
            if (target) {
                target.classList.add('lfo-tour-target');
                try { target.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (_) {}
            }
            layer.querySelector('[data-lfo-tour-count]').textContent = (st.idx + 1) + ' / ' + steps.length;
            layer.querySelector('[data-lfo-tour-title]').textContent = t(step.title);
            layer.querySelector('[data-lfo-tour-body]').textContent = t(step.body);
            layer.querySelector('[data-lfo-tour-prev]').disabled = st.idx === 0;
            layer.querySelector('[data-lfo-tour-next]').textContent = t(st.idx === steps.length - 1 ? 'lfoTourFinish' : 'lfoNext');
        }
        function onKey(ev) {
            if (ev.key === 'Escape') { ev.preventDefault(); stopTour(true); }
        }
        document.addEventListener('keydown', onKey);
        layer.addEventListener('click', function (ev) {
            if (ev.target.closest('[data-lfo-tour-skip]')) { stopTour(true); return; }
            if (ev.target.closest('[data-lfo-tour-prev]') && st.idx > 0) { st.idx--; haptic('select'); renderStep(); return; }
            if (ev.target.closest('[data-lfo-tour-next]')) {
                if (st.idx < steps.length - 1) { st.idx++; haptic('select'); renderStep(); }
                else { haptic('success'); stopTour(true); }
            }
        });
        renderStep();
        return true;
    }

    // §3 — React to successful history import immediately
    window.addEventListener('live-history:imported', function (ev) {
        var id = Number(ev.detail?.appId);
        if (!id) return;
        patchState(id, { historyPromptDone: true });
        if (window.LiveProjectMetrics?.repaint) window.LiveProjectMetrics.repaint(id);
        window.dispatchEvent(new CustomEvent('live-campaigns:refresh', { detail: { appId: id } }));
        window.LFProjectSpace?.paint?.();
    });

    window.LFOnboarding = {
        getState: getState,
        patchState: patchState,
        openHistoryPrompt: openHistoryPrompt,
        maybeOfferHistoryAfterWelcome: maybeOfferHistoryAfterWelcome,
        openStartCooperation: openStartCooperation,
        openBridgeQuickLaunch: openBridgeQuickLaunch,
        openGuidedRouteSetup: openGuidedRouteSetup,
        startTour: startTour,
        stopTour: stopTour
    };
})();
