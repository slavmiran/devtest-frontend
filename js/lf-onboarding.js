/* LF-ONBOARDING-01R: Unified Guided LIVE Experience, Run #2+ history prompt & Bridge quick launch. */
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

    // Per actor:appId onboarding state (§10)
    function stateKey(id) { return 'dth.live.onb.v2:' + actorId() + ':' + Number(id); }
    function getState(id) {
        try {
            var raw = localStorage.getItem(stateKey(id));
            if (raw) return JSON.parse(raw) || {};
            // Graceful read-only migration of welcomeDone/historyPromptDone from v1
            var legacy = JSON.parse(localStorage.getItem('dth.live.onb.v1:' + actorId() + ':' + Number(id)) || '{}') || {};
            return {
                welcomeDone: !!legacy.welcomeDone,
                historyPromptDone: !!legacy.historyPromptDone,
                tourDone: !!legacy.tourDone
            };
        } catch (_) { return {}; }
    }
    function patchState(id, patch) {
        if (actorId() === 'guest') return {};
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
        back: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 5-7 7 7 7M7 12h13"/></svg>',
        close: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'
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
                ev.stopPropagation();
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

    /* §5 — Run #2+ History Import Offer */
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
            if (window.LiveHistoryImport) {
                window.LiveHistoryImport.open(id);
                if (typeof onContinue === 'function') onContinue();
            } else {
                if (typeof onContinue === 'function') onContinue();
            }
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

    /* §7.2 / Approved Bridge Quick Launch sheet — reused both from Guided Experience and Management → Bridge */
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
            e(t(alreadyActive ? 'lfoBridgeActiveDone' : 'lfoBridgeConfirm')) + '</button>' +
            '<button type="button" class="lfo-link-btn" data-lfo-bridge-edit>' + e(t('lfoBridgeEdit')) + '</button>',
            { titleIcon: '<span class="lfo-head-ico">' + ICONS.link + '</span>', onClose: flowOpts.onClose });

        modal.body.querySelector('[data-lfo-bridge-edit]').onclick = function () {
            modal.close();
            window.LFProjectSpace?.openSection?.(id, 'bridge');
        };
        modal.body.querySelector('[data-lfo-bridge-confirm]').onclick = async function () {
            var btn = this;
            var errEl = modal.body.querySelector('[data-lfo-err]');
            if (alreadyActive) {
                modal.close();
                if (typeof flowOpts.onActivated === 'function') flowOpts.onActivated();
                else if (flowOpts.fromBridgeSection) window.LFProjectSpace?.openSection?.(id, 'bridge');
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
                if (typeof flowOpts.onActivated === 'function') flowOpts.onActivated();
                else window.LFProjectSpace?.openSection?.(id, 'bridge');
            } catch (_) {
                if (errEl) errEl.textContent = t('lcgSaveFailed');
                btn.disabled = false;
            }
        };
        return modal;
    }

    /* =====================================================================
       LF-ONBOARDING-01R — Unified 12-Step Guided LIVE Experience
       Non-blocking coach dock over real workspaces + auto-pause/resume around editors
       ===================================================================== */
    var GUIDED_STEPS = [
        { key: 'overview', section: 'overview', kind: 'coach', sel: '.lf-project-nav', title: 'lfoG1T', body: 'lfoG1B' },
        { key: 'bridge', section: 'overview', kind: 'thematic-bridge', sel: '[data-lf-tab="manage"]', title: 'lfoG2T', body: 'lfoG2B' },
        { key: 'live_formats', section: 'overview', kind: 'thematic-formats', sel: '[data-lf-tab="manage"]', title: 'lfoG3T', body: 'lfoG3B' },
        { key: 'coop_format', section: 'cooperation', kind: 'coach', sel: '[data-lf-group="format"]', title: 'lfoG4T', body: 'lfoG4B' },
        { key: 'coop_base', section: 'cooperation', kind: 'coach', sel: '[data-lf-group="base"]', title: 'lfoG5T', body: 'lfoG5B' },
        { key: 'coop_results', section: 'cooperation', kind: 'coach', sel: '[data-lf-group="results"]', title: 'lfoG6T', body: 'lfoG6B' },
        { key: 'coop_participant', section: 'cooperation', kind: 'coach', sel: '[data-lf-group="participant"]', title: 'lfoG7T', body: 'lfoG7B' },
        { key: 'coop_audience', section: 'cooperation', kind: 'coach', sel: '[data-lf-group="audience"]', title: 'lfoG8T', body: 'lfoG8B' },
        { key: 'resources_flow', section: 'manage', kind: 'coach', sel: '[data-lf-action="contracts"], [data-lf-action="flow"]', title: 'lfoG9T', body: 'lfoG9B' },
        { key: 'people_tasks', section: 'overview', kind: 'coach', sel: '[data-lf-tab="people"], [data-lf-tab="tasks"]', title: 'lfoG10T', body: 'lfoG10B' },
        { key: 'analytics_research', section: 'overview', kind: 'coach', sel: '[data-lf-tab="analytics"], [data-lf-tab="intelligence"]', title: 'lfoG11T', body: 'lfoG11B' },
        { key: 'summary', section: 'overview', kind: 'summary', sel: null, title: 'lfoG12T', body: 'lfoG12B' }
    ];

    function shouldShowResumeRow(appId) {
        var st = getState(appId);
        return !!st.tourPaused && !st.tourDone;
    }

    function getResumeMeta(appId) {
        var st = getState(appId);
        var stepIdx = Math.max(0, Math.min(GUIDED_STEPS.length - 1, Number(st.tourStep || 0)));
        return {
            step: stepIdx,
            total: GUIDED_STEPS.length,
            label: (stepIdx + 1) + '/' + GUIDED_STEPS.length
        };
    }

    function isElVisible(el) {
        if (!el || el.hidden || el.classList.contains('is-closing')) return false;
        var cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        var r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
    }

    function isAnyEditorModalOpen() {
        // Real editors/sheets that should temporarily pause the floating coach dock
        var overlays = document.querySelectorAll('.modal-overlay.active, .lm-sheet-overlay, .lf-project-picker, #live-campaign-wizard.active, #live-campaign-wizard.open, #live-history-modal.active, #live-campaign-wallet-modal.active, #visibility-mode-modal.active, #project-feedback-modal.active');
        for (var i = 0; i < overlays.length; i++) {
            if (isElVisible(overlays[i])) return true;
        }
        var wizard = document.getElementById('live-campaign-wizard');
        if (wizard && isElVisible(wizard)) return true;
        return false;
    }

    function clearHighlights() {
        document.querySelectorAll('.lfo-tour-target').forEach(function (node) {
            node.classList.remove('lfo-tour-target');
        });
    }

    function buildBridgeThematicHtml(project) {
        var bridge = bridgeOf(project);
        var active = !!(bridge && bridge.status === 'active');
        var slotsText = bridge && bridge.free_available != null && bridge.total_slots != null
            ? t('lfoBridgeSlotsAvail', { free: n(bridge.free_available), total: n(bridge.total_slots) })
            : t('lfoBridgeSlotsProject');
        return '<div class="lfo-bridge-card lfo-tour-embed' + (active ? ' is-on' : '') + '">' +
            '<div class="lfo-pick-head">' +
            '<span class="lfo-pick-ico">' + ICONS.link + '</span>' +
            '<span class="lfo-pick-copy"><strong>Bridge · Closed Test</strong><small>' + e(t('lfoBridgeTourSub')) + '</small></span>' +
            (active ? '<span class="lf-pill is-good">' + e(t('mgEnabled')) + '</span>' : '') +
            '</div>' +
            '<p class="lfo-pick-desc">' + e(t('lfoBridgeDesc')) + '</p>' +
            '<ul class="lfo-bridge-perks">' +
            '<li><span class="is-good">' + ICONS.checkCircle + '</span>' + e(t('lfoBridgePerk1')) + '</li>' +
            '<li><span class="is-good">' + ICONS.gift + '</span>' + e(t('lfoBridgePerk2')) + '</li>' +
            '<li><span class="is-warn">' + ICONS.bolt + '</span>' + e(t('lfoBridgePerk3')) + '</li>' +
            '<li><span class="is-muted">' + ICONS.users + '</span>' + e(slotsText) + '</li>' +
            '</ul>' +
            '<div class="lfo-tour-bridge-actions">' +
            (!active
                ? '<button type="button" class="lfo-tour-btn is-primary" data-lfo-act="bridge-quick">' + e(t('lfoTourBridgeEnable')) + '</button>'
                : '<span class="lfo-status-pill is-good">' + ICONS.check + ' ' + e(t('lfoTourBridgeActive')) + '</span>') +
            '<button type="button" class="lfo-tour-btn" data-lfo-act="bridge-edit">' + e(t('lfoTourBridgeEdit')) + '</button>' +
            '</div></div>';
    }

    function buildFormatsThematicHtml() {
        return '<div class="lfo-formats-embed">' +
            '<div class="lfo-format-item">' +
            '<span class="lfo-pick-ico is-quiet">' + ICONS.repeat + '</span>' +
            '<div><strong>' + e(t('mgMutualChannel')) + ' <small>LIVE ↔ LIVE</small></strong>' +
            '<p>' + e(t('lfoMutualDesc')) + '</p></div></div>' +
            '<div class="lfo-format-item">' +
            '<span class="lfo-pick-ico is-quiet">' + ICONS.wallet + '</span>' +
            '<div><strong>' + e(t('mgContractChannel')) + ' <small>' + e(t('mgContractChannelSub')) + '</small></strong>' +
            '<p>' + e(t('lfoContractsDesc')) + '</p></div></div>' +
            '<p class="lfo-embed-note">' + e(t('lfoG3BothNote')) + '</p>' +
            '<p class="lfo-embed-note">' + e(t('lfoG3FlowNote')) + '</p>' +
            '</div>';
    }

    function buildSummaryHtml(project) {
        var bridge = bridgeOf(project);
        var route = mainRoute(project);
        var bridgeOn = !!(bridge && bridge.status === 'active');
        var mutualOn = !!(route && route.status === 'active');
        var contractsOn = !!(route && route.contracts_enabled);
        var anyActive = bridgeOn || mutualOn || contractsOn;

        var routeLabel = !route ? t('lfoSumRouteNone') : (anyActive || mutualOn || contractsOn ? t('lfoSumRouteReady') : t('lfoSumRouteDraft'));
        var fmtList = [];
        if (mutualOn) fmtList.push(t('lfoSumMutual'));
        if (contractsOn) fmtList.push(t('lfoSumContracts'));
        var fmtText = fmtList.length ? fmtList.join(' + ') : t('lfoSumNone');

        var missing = [];
        if (!route) missing.push(t('lfoSumMissRoute'));
        if (!anyActive) missing.push(t('lfoSumMissFormats'));
        if (route?.definition) {
            var def = route.definition;
            var allowed = def.allowed_sources || (def.source ? [def.source] : []);
            if (allowed.includes('keywords')) {
                var keys = route.keywords || def.keywords || [];
                if (!keys.some(function (k) { return k.enabled !== false && !k.is_fallback; })) missing.push(t('lfoSumMissKeys'));
            }
            if (allowed.includes('web') && def.web?.mode !== 'web_brand' && !String(def.web?.query || '').trim()) {
                missing.push(t('lfoSumMissWeb'));
            }
        }

        var slotsSuffix = bridge && bridge.free_available != null && bridge.total_slots != null
            ? ' · ' + n(bridge.free_available) + '/' + n(bridge.total_slots) : '';

        return '<div class="lfo-summary-embed">' +
            '<dl class="vol-est-rows">' +
            '<div><dt>' + e(t('lfoSumBridgeLabel')) + '</dt><dd class="' + (bridgeOn ? 'is-good' : '') + '">' + e(t(bridgeOn ? 'lfoSumActive' : 'lfoSumPaused') + slotsSuffix) + '</dd></div>' +
            '<div><dt>' + e(t('lfoSumMainRoute')) + '</dt><dd>' + e(routeLabel) + '</dd></div>' +
            '<div><dt>' + e(t('lfoSumFormats')) + '</dt><dd>' + e(fmtText) + '</dd></div>' +
            '<div><dt>' + e(t('lfoSumState')) + '</dt><dd class="' + (anyActive ? 'is-good' : 'is-warn') + '">' + e(t(anyActive ? 'lfoSumActive' : 'lfoSumPaused')) + '</dd></div>' +
            '</dl>' +
            (missing.length
                ? '<div class="lfo-sum-missing"><strong>' + e(t('lfoSumIncomplete')) + '</strong><ul>' +
                  missing.map(function (m) { return '<li>' + e(m) + '</li>'; }).join('') + '</ul></div>'
                : '') +
            '<p class="lfo-embed-note">' + e(t(anyActive ? 'lfoSumCoopActiveNote' : 'lfoSumCoopPausedNote')) + '</p>' +
            '</div>';
    }

    function stopTour(mode) {
        if (!activeTour) return;
        var st = activeTour;
        activeTour = null;
        clearHighlights();
        document.body.classList.remove('lfo-tour-active');
        if (st.observer) { try { st.observer.disconnect(); } catch (_) {} }
        if (st.syncTimer) { clearTimeout(st.syncTimer); }
        document.removeEventListener('keydown', st.onKey);
        if (st.dock) st.dock.remove();
        if (st.appId) {
            if (mode === 'done' || mode === true) {
                patchState(st.appId, { tourDone: true, tourPaused: false, tourStep: 0 });
            } else if (mode === 'pause') {
                patchState(st.appId, { tourPaused: true, tourStep: st.idx });
            }
            window.LFProjectSpace?.paint?.();
        }
    }

    function pauseTourForProjectSwitch(appId) {
        if (activeTour && (!appId || activeTour.appId === Number(appId))) {
            stopTour('pause');
        }
    }

    function startGuidedExperience(appId, startIndex) {
        var id = Number(appId);
        var project = findProject(id);
        if (!project) { toast(t('lfoTourUnavailable')); return false; }
        stopTour(false);

        var idx = Number.isFinite(Number(startIndex)) ? Math.max(0, Math.min(GUIDED_STEPS.length - 1, Number(startIndex))) : 0;
        var dock = document.createElement('div');
        dock.className = 'lfo-tour-dock';
        dock.setAttribute('data-lfo-tour-dock', '1');
        dock.innerHTML =
            '<div class="lfo-tour-card" role="dialog" aria-modal="false" aria-live="polite">' +
            '<div class="lfo-tour-top">' +
            '<span class="lfo-tour-step-pill" data-lfo-tour-count></span>' +
            '<div class="lfo-tour-progress" aria-hidden="true"><i data-lfo-tour-bar></i></div>' +
            '<button type="button" class="lfo-tour-pause" data-lfo-tour-pause>' + e(t('lfoTourPause')) + '</button>' +
            '</div>' +
            '<div class="lfo-tour-scroll">' +
            '<h4 data-lfo-tour-title></h4>' +
            '<p data-lfo-tour-body></p>' +
            '<div data-lfo-tour-extra></div>' +
            '</div>' +
            '<div class="lfo-tour-actions">' +
            '<button type="button" class="lfo-tour-btn" data-lfo-tour-prev>' + e(t('lfoBack')) + '</button>' +
            '<button type="button" class="lfo-tour-btn is-primary" data-lfo-tour-next></button>' +
            '</div></div>';
        document.body.appendChild(dock);
        document.body.classList.add('lfo-tour-active');

        var st = {
            appId: id,
            idx: idx,
            dock: dock,
            observer: null,
            syncTimer: null,
            pausedByModal: false,
            onKey: onKey
        };
        activeTour = st;

        patchState(id, { tourPaused: false, tourStep: idx });

        function recordVisited(stepKey) {
            var cur = getState(id);
            var visited = Array.isArray(cur.visitedSteps) ? cur.visitedSteps.slice() : [];
            if (!visited.includes(stepKey)) visited.push(stepKey);
            patchState(id, { tourStep: st.idx, visitedSteps: visited });
        }

        function syncModalPause() {
            if (!activeTour || activeTour !== st) return;
            var modalOpen = isAnyEditorModalOpen();
            if (modalOpen && !st.pausedByModal) {
                st.pausedByModal = true;
                dock.hidden = true;
                dock.setAttribute('data-paused-by-modal', '1');
                clearHighlights();
            } else if (!modalOpen && st.pausedByModal) {
                st.pausedByModal = false;
                dock.hidden = false;
                dock.removeAttribute('data-paused-by-modal');
                applyHighlight(GUIDED_STEPS[st.idx], false);
                renderExtra();
            }
        }

        function applyHighlight(step, shouldScroll) {
            clearHighlights();
            if (!step.sel || st.pausedByModal) return;
            var targets = Array.from(document.querySelectorAll(step.sel)).filter(function (el) {
                return el.offsetParent !== null;
            });
            if (!targets.length) return;
            targets.forEach(function (el) { el.classList.add('lfo-tour-target'); });
            if (shouldScroll) {
                try { targets[0].scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (_) {}
            }
        }

        function renderExtra() {
            var step = GUIDED_STEPS[st.idx];
            var extraEl = dock.querySelector('[data-lfo-tour-extra]');
            var proj = findProject(id) || project;
            if (step.kind === 'thematic-bridge') {
                extraEl.innerHTML = buildBridgeThematicHtml(proj);
            } else if (step.kind === 'thematic-formats') {
                extraEl.innerHTML = buildFormatsThematicHtml();
            } else if (step.kind === 'summary') {
                extraEl.innerHTML = buildSummaryHtml(proj);
            } else {
                extraEl.innerHTML = '';
            }
        }

        function renderStep(navigate) {
            var step = GUIDED_STEPS[st.idx];
            recordVisited(step.key);
            if (navigate && step.section && window.LFProjectSpace?.openSection) {
                window.LFProjectSpace.openSection(id, step.section);
            }
            dock.setAttribute('data-lfo-step-key', step.key);
            dock.querySelector('[data-lfo-tour-count]').textContent = (st.idx + 1) + ' / ' + GUIDED_STEPS.length;
            dock.querySelector('[data-lfo-tour-bar]').style.width = Math.round(((st.idx + 1) * 100) / GUIDED_STEPS.length) + '%';
            dock.querySelector('[data-lfo-tour-title]').textContent = t(step.title);
            dock.querySelector('[data-lfo-tour-body]').textContent = t(step.body);
            renderExtra();

            var prevBtn = dock.querySelector('[data-lfo-tour-prev]');
            var nextBtn = dock.querySelector('[data-lfo-tour-next]');
            prevBtn.disabled = st.idx === 0;
            if (st.idx === GUIDED_STEPS.length - 1) nextBtn.textContent = t('lfoTourFinish');
            else if (step.kind === 'thematic-bridge') nextBtn.textContent = t('lfoTourContinue');
            else nextBtn.textContent = t('lfoNext');
            var sc = dock.querySelector('.lfo-tour-scroll');
            if (sc) sc.scrollTop = 0;

            // Apply spotlight after LFProjectSpace.paint() frame settles
            clearTimeout(st.syncTimer);
            requestAnimationFrame(function () {
                applyHighlight(step, true);
                syncModalPause();
            });
            st.syncTimer = setTimeout(function () {
                if (activeTour === st) applyHighlight(step, false);
            }, 140);
        }

        function onKey(ev) {
            if (ev.key !== 'Escape') return;
            // Never destroy the tour if an editor modal is open — let the modal handle Escape first
            if (st.pausedByModal || isAnyEditorModalOpen()) return;
            ev.preventDefault();
            stopTour('pause');
        }

        if (typeof MutationObserver === 'function') {
            st.observer = new MutationObserver(function () {
                syncModalPause();
            });
            st.observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'style'] });
        }

        document.addEventListener('keydown', onKey);
        dock.addEventListener('click', function (ev) {
            if (ev.target.closest('[data-lfo-tour-pause]')) {
                haptic('light');
                stopTour('pause');
                return;
            }
            var actBtn = ev.target.closest('[data-lfo-act]');
            if (actBtn) {
                var act = actBtn.dataset.lfoAct;
                if (act === 'bridge-quick') {
                    openBridgeQuickLaunch(id, {
                        onActivated: function () {
                            if (activeTour === st && st.idx < GUIDED_STEPS.length - 1) {
                                st.idx++;
                                renderStep(true);
                            }
                        }
                    });
                } else if (act === 'bridge-edit') {
                    window.LFProjectSpace?.openSection?.(id, 'bridge');
                    // Note: stays paused until user clicks Resume on Overview or Next on dock
                }
                return;
            }
            if (ev.target.closest('[data-lfo-tour-prev]') && st.idx > 0) {
                st.idx--;
                haptic('select');
                renderStep(true);
                return;
            }
            if (ev.target.closest('[data-lfo-tour-next]')) {
                if (st.idx < GUIDED_STEPS.length - 1) {
                    st.idx++;
                    haptic('select');
                    renderStep(true);
                } else {
                    haptic('success');
                    window.LFProjectSpace?.openSection?.(id, 'overview');
                    stopTour('done');
                }
            }
        });

        renderStep(true);
        return true;
    }

    // Refresh summary/bridge thematic card when project campaign data updates
    window.addEventListener('live-campaigns:data', function (ev) {
        if (!activeTour || Number(ev.detail?.appId) !== activeTour.appId) return;
        var step = GUIDED_STEPS[activeTour.idx];
        if (step && (step.kind === 'thematic-bridge' || step.kind === 'summary')) {
            var extraEl = activeTour.dock?.querySelector('[data-lfo-tour-extra]');
            var proj = findProject(activeTour.appId);
            if (extraEl && proj) {
                extraEl.innerHTML = step.kind === 'thematic-bridge' ? buildBridgeThematicHtml(proj) : buildSummaryHtml(proj);
            }
        }
    });

    // §5 — React to successful history import immediately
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
        shouldShowResumeRow: shouldShowResumeRow,
        getResumeMeta: getResumeMeta,
        openHistoryPrompt: openHistoryPrompt,
        maybeOfferHistoryAfterWelcome: maybeOfferHistoryAfterWelcome,
        openBridgeQuickLaunch: openBridgeQuickLaunch,
        startGuidedExperience: startGuidedExperience,
        startTour: startGuidedExperience,
        stopTour: stopTour,
        pauseTourForProjectSwitch: pauseTourForProjectSwitch
    };
})();
