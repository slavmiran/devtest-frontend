/* LF-UX-IMPLEMENTATION-01 / OV-01: Executive contextual Overview (Home monitor). */
(function () {
    'use strict';

    const metricByApp = new Map();
    const detailByApp = new Map();
    const MONITOR_KEYS = new Set(['cooperation', 'kpis', 'search', 'topic']);

    function t(key, vars) { return String(window.t(key, vars || {}, window.lang || 'ru')); }
    function e(value) { return window.DthLive.escape(value); }
    function number(value) {
        return value == null || value === '' ? '—' : new Intl.NumberFormat(window.lang === 'en' ? 'en' : 'ru').format(value);
    }
    function icon(name) { return window.LFProjectSpace?.icon ? window.LFProjectSpace.icon(name) : ''; }

    function routesOf(project) {
        return (project.live_campaign_rows || []).filter(r => r.definition && !r.parent_campaign_id && !r.scenario_deleted_at);
    }
    function mainRoute(project) {
        const routes = routesOf(project);
        return routes.find(r => r.route_priority) || routes.find(r => r.status === 'active' || r.contracts_enabled) || routes[0];
    }
    function cooperationReady(project) {
        const main = mainRoute(project);
        const bridge = (project.live_campaign_rows || []).find(r => r.kind === 'closed_bridge');
        return !!(bridge && bridge.status === 'active') || !!(main && (main.status === 'active' || main.contracts_enabled));
    }
    function intakeStopped(project) {
        return project.is_accepting_new_testers === false;
    }

    function relTime(iso) {
        if (!iso) return '';
        const ms = Date.parse(iso);
        if (!Number.isFinite(ms)) return '';
        const mins = Math.max(0, Math.floor((Date.now() - ms) / 60000));
        if (mins < 1) return window.lang === 'en' ? 'just now' : 'только что';
        if (mins < 60) return mins + (window.lang === 'en' ? 'm ago' : ' мин назад');
        const hrs = Math.floor(mins / 60);
        if (hrs < 48) return hrs + (window.lang === 'en' ? 'h ago' : ' ч назад');
        return Math.floor(hrs / 24) + (window.lang === 'en' ? 'd ago' : ' дн назад');
    }

    function attentionEvents(project) {
        const events = [];
        const results = Number(project.feedback_new_count || 0);
        if (results > 0) {
            events.push({
                kind: 'results',
                tone: 'warn',
                glyph: 'inbox',
                title: t('dthAttResults', {n: number(results)}),
                body: t('dthAttResultsBody'),
                action: 'review-queue',
                cta: t('dthAttReview')
            });
        }
        const overdue = (project.testers || []).filter(tester => {
            if (tester.is_left_soft || tester.is_guest_tester) return false;
            return Number(tester.consecutive_skips || 0) >= 3;
        });
        if (overdue.length) {
            events.push({
                kind: 'overdue',
                tone: 'error',
                glyph: 'alert',
                title: t('dthAttOverdue', {n: number(overdue.length)}),
                body: t('dthAttOverdueBody'),
                action: 'open-people-attention',
                cta: t('dthAttOpenPeople')
            });
        }
        const queue = Number(project.live_project_control?.queue_count || 0);
        if (queue > 0) {
            events.push({
                kind: 'queue',
                tone: 'warn',
                glyph: 'clock',
                title: t('dthAttQueue', {n: number(queue)}),
                body: t('dthAttQueueBody'),
                action: 'open-people-queue',
                cta: t('dthAttOpenQueue')
            });
        }
        return events;
    }

    function dataReady(project) {
        return Array.isArray(project.testers) && project.live_metrics != null;
    }

    function metricState(project) {
        const id = Number(project.id || project.app_id);
        return metricByApp.get(id) || 'installs';
    }

    function fmt(value, digits) {
        return new Intl.NumberFormat(window.lang === 'en' ? 'en' : 'ru', {maximumFractionDigits: digits == null ? 1 : digits}).format(Number(value));
    }
    function note(text) { return '<p class="dth-note">' + e(text) + '</p>'; }
    function kv(label, value, kind) { return window.DthLive.kv(label, value, kind); }

    /* Tier 2 — Single focal hero card: Dynamics · 7d */
    function dynamics(project) {
        const metrics = project.live_metrics || {};
        const key = metricState(project);
        const values = metrics.installs?.daily_7d;
        const vel = metrics.installs || metrics.install_velocity || {};
        const avgRet = metrics.avg_retention_days;
        const openSlots = metrics.active_users;
        const head = '<div class="dth-ov-card-head">' +
            '<span class="dth-ov-card-title">' + e(t('ovDynamics')) + ' <small>· ' + e(t('lfSevenDays')) + '</small></span>' +
            '<button type="button" class="dth-link" data-lf-action="pulse">' + e(t('ovToAnalytics')) + icon('arrow') + '</button>' +
            '</div>';
        const switcher = '<div class="dth-seg is-compact" role="tablist">' +
            [['installs', 'dthMetricInstalls'], ['pace', 'dthMetricPace'], ['slots', 'dthMetricSlots']].map(([id, label]) =>
                '<button type="button" data-lf-action="ov-metric-' + id + '" aria-pressed="' + (key === id) + '">' + e(t(label)) + '</button>'
            ).join('') + '</div>';
        const open = body => '<section class="dth-card dth-ov-pulse" aria-label="' + e(t('ovDynamics')) + '">' + head + switcher + body + '</section>';
        const hero = (value, hint, delta) => '<div class="dth-ov-hero-row">' +
            '<div class="dth-ov-hero-main"><span class="dth-ov-hero-num' + (value === '—' ? ' is-muted' : '') + '">' + e(value) + '</span>' +
            '<span class="dth-ov-hero-hint">' + e(hint) + '</span></div>' +
            (delta ? '<span class="dth-ov-pace-pill">' + e(delta) + '</span>' : '') + '</div>';

        if (key === 'slots') {
            return open(hero(number(openSlots), t('ovSlotsHintShort')));
        }
        if (key === 'pace') {
            const perDay = vel.per_day != null ? Number(vel.per_day) : null;
            const seriesOk = Array.isArray(values) && values.length === 7;
            return open(hero(perDay == null ? '—' : fmt(perDay), t('ovPaceHintShort')) +
                (seriesOk ? window.DthLive.chart(values, t('dthPaceHint')) : note(t('lfCollecting'))));
        }
        if (!Array.isArray(values) || values.length !== 7 || !values.every(n => Number.isInteger(n) && n >= 0)) {
            return open(hero('—', t('lfCollecting')) +
                (avgRet != null ? note(t('dthRetentionHint', {n: avgRet})) : ''));
        }
        const sum = values.reduce((a, b) => a + b, 0);
        const perDay = vel.per_day != null ? Number(vel.per_day) : Math.round(sum * 10 / 7) / 10;
        const peak = Math.max(...values);
        const expanded = !!detailByApp.get(Number(project.id));
        return open(hero(number(sum), t('ovInstallsHintShort'), fmt(perDay) + ' ' + t('ovPerDay')) +
            window.DthLive.chart(values, t('lwsGraph', {values: values.join(', ')})) +
            '<div class="dth-ov-pulse-foot">' +
            '<button type="button" class="dth-more" data-lf-action="ov-detail" aria-expanded="' + expanded + '">' +
            e(t(expanded ? 'dthHideDetails' : 'dthShowDetails')) + icon('down') + '</button></div>' +
            (expanded ? '<div class="dth-accordion"><div class="dth-kvs">' +
                kv(t('ovAvgPace'), fmt(perDay) + ' ' + t('ovPerDay'), 'num') +
                kv(t('dthPeak'), number(peak), 'num') + '</div></div>' : ''));
    }

    /* Tier 3A — Cooperation inline summary row */
    function renderCoopRow(project) {
        const main = mainRoute(project);
        const bridge = (project.live_campaign_rows || []).find(r => r.kind === 'closed_bridge');
        const brActive = !!(bridge && bridge.status === 'active');
        const mutualOn = !!(main && main.status === 'active');
        const contractsOn = !!(main && main.contracts_enabled);
        const brSeats = brActive && bridge.free_occupied != null && bridge.total_slots != null
            ? number(bridge.free_occupied) + '/' + number(bridge.total_slots)
            : (brActive ? t('mgStatusOn') : t('mgStatusOff'));
        const pill = (label, active, warn) => '<em class="dth-mon-pill' + (active ? ' is-on' : '') + (warn ? ' is-warn' : '') + '">' +
            '<i aria-hidden="true"></i>' + e(label) + '</em>';
        const pills = [
            pill('Bridge ' + brSeats, brActive, false),
            pill(t('ovShortMutual') + ' ' + t(!main ? 'mgStatusDraft' : (mutualOn ? 'ovShortOn' : 'ovShortOff')), mutualOn, false),
            pill(t('ovShortContracts') + ' ' + t(contractsOn ? 'ovShortOn' : 'ovShortOff'), contractsOn, false)
        ];
        if (intakeStopped(project)) pills.push(pill(t('dthIntakeStopped'), false, true));
        return '<button type="button" class="dth-mon-row" data-lf-action="open-manage">' +
            '<span class="dth-mon-ico">' + icon('repeat') + '</span>' +
            '<span class="dth-mon-copy"><span class="dth-mon-title">' + e(t('ovCooperation')) + '</span>' +
            '<span class="dth-mon-pills">' + pills.join('') + '</span></span>' +
            '<span class="dth-mon-end">' + icon('chev') + '</span></button>';
    }

    /* Tier 3B — Compact 2-up Pool & Retention split row */
    function renderKpisRow(project) {
        const avgRet = project.live_metrics?.avg_retention_days;
        const pool = project.live_project_control?.pool_available;
        return '<div class="dth-mon-split">' +
            '<button type="button" class="dth-mon-cell" data-lf-action="open-contracts">' +
            '<span class="dth-mon-ico">' + icon('wallet') + '</span>' +
            '<span class="dth-mon-cell-copy"><small>' + e(t('lfPool')) + '</small>' +
            '<strong>' + e(number(pool)) + ' <span>$BUST</span></strong></span></button>' +
            '<button type="button" class="dth-mon-cell" data-lf-action="pulse">' +
            '<span class="dth-mon-ico">' + icon('clock') + '</span>' +
            '<span class="dth-mon-cell-copy"><small>' + e(t('ovAvgRetention')) + '</small>' +
            '<strong>' + e(avgRet == null ? '—' : fmt(avgRet)) + (avgRet == null ? '' : ' <span>' + e(t('ovDaysShort')) + '</span>') + '</strong></span></button>' +
            '</div>';
    }

    /* Tier 3C — Search Visibility compact monitor row (no nested buttons) */
    function renderSearchRow(selectedId) {
        const st = window.LiveSearchIntelligence?.ensureSummary
            ? window.LiveSearchIntelligence.ensureSummary(selectedId)
            : {loaded: false, loading: false, error: null, unavailable: true, data: null};
        const d = st.data;
        let sub = '';
        let end = icon('chev');
        let extra = '';

        if (st.loading) {
            sub = t('ovSearchLoading');
        } else if (st.error) {
            sub = t('ovSearchError');
            end = '';
            extra = '<button type="button" class="dth-mon-chip" data-lf-action="si-summary-retry">' + e(t('ovSearchRetry')) + '</button>';
        } else if (!d || d.unavailable || (!d.tracked_count && (!d.items || !d.items.length))) {
            sub = t('lfNoMeasurements');
        } else {
            const topNum = d.recent_only ? number(d.measured_count || d.items.length) : number(d.tracked_count);
            const items = d.items || [];
            const first = items[0];
            const best = items.find(row => row.position != null) || null;
            const summary = d.recent_only
                ? t('ovSearchRecentShort', {n: topNum})
                : t('ovSearchTrackedShort', {n: topNum, obs: number(d.observed_count || 0)});
            sub = summary + (first?.query ? ' · «' + first.query + '»' : '');
            if (best && best.position != null) {
                const ch = best.change;
                const delta = ch != null && ch !== 0
                    ? '<em class="dth-mon-delta ' + (ch > 0 ? 'is-up' : 'is-down') + '">' + (ch > 0 ? '+' + ch : '−' + Math.abs(ch)) + '</em>'
                    : '';
                end = '<span class="dth-mon-rank"><strong>#' + e(number(best.position)) + '</strong>' + delta + '</span>' + icon('chev');
            }
        }

        return '<div class="dth-mon-item lf-ov-search-v2">' +
            '<button type="button" class="dth-mon-main" data-lf-action="search">' +
            '<span class="dth-mon-ico">' + icon('search') + '</span>' +
            '<span class="dth-mon-copy"><span class="dth-mon-title">' + e(t('ovSearchTitle')) + '</span>' +
            '<small class="dth-mon-sub">' + e(sub) + '</small></span>' +
            (end ? '<span class="dth-mon-end">' + end + '</span>' : '') +
            '</button>' + extra + '</div>';
    }

    /* Tier 3D — Telegram Announcement compact monitor row (no nested buttons) */
    function renderTopicRow(selectedId) {
        const topic = window.LiveTopic?.ensureSummary
            ? window.LiveTopic.ensureSummary(selectedId)
            : {loaded: false, loading: false, error: null, published: false, coolLeft: 0, bumpPrice: 100};
        let sub = '';
        let end = icon('chev');
        let extra = '';

        if (topic.loading) {
            sub = t('ovTopicLoading');
        } else if (topic.error) {
            sub = t('ovTopicError');
        } else if (!topic.published) {
            sub = t('ovTopicNoneShort');
            end = '<span class="dth-mon-accent">' + e(t('ovTopicPublish')) + '</span>' + icon('chev');
        } else {
            const refAt = topic.lastBumpAt && topic.updatedAt
                ? (Date.parse(topic.lastBumpAt) >= Date.parse(topic.updatedAt) ? topic.lastBumpAt : topic.updatedAt)
                : (topic.lastBumpAt || topic.updatedAt || null);
            const when = refAt ? relTime(refAt) : '';
            if (topic.positionAvailable && topic.position != null && topic.totalActive != null) {
                sub = '#' + number(topic.position) + ' ' + t('ovTopicOfTotal', {n: number(topic.totalActive)}) + (when ? ' · ' + when : '');
            } else {
                const reasonKey = topic.positionReason === 'not_public' ? 'ovTopicNotPublic' : 'ovTopicRankUnavailable';
                sub = t('ovTopicPublished') + ' · ' + t(reasonKey);
            }
            end = '';
            const price = number(topic.bumpPrice || 100);
            const disabled = topic.coolLeft > 0 || !topic.isPublic;
            const label = topic.coolLeft > 0
                ? t('ovTopicCooldown', {min: Math.ceil(topic.coolLeft / 60)})
                : ('↑ ' + price);
            extra = '<button type="button" class="dth-mon-chip" data-lf-action="mg-topic-bump"' + (disabled ? ' disabled' : '') + '>' +
                '<strong>' + e(label) + '</strong>' +
                (topic.coolLeft > 0 ? '' : '<span>$BUST</span>') + '</button>';
        }

        return '<div class="dth-mon-item lf-ov-topic-v2">' +
            '<button type="button" class="dth-mon-main" data-lf-action="mg-topic">' +
            '<span class="dth-mon-ico">' + icon('send') + '</span>' +
            '<span class="dth-mon-copy"><span class="dth-mon-title">' + e(t('ovTopicTitle')) + '</span>' +
            '<small class="dth-mon-sub">' + e(sub) + '</small></span>' +
            (end ? '<span class="dth-mon-end">' + end + '</span>' : '') +
            '</button>' + extra + '</div>';
    }

    /* Tier 4 — Proportionate Extensions strip */
    function renderExtensions(project, compact) {
        const appId = Number(project.id || project.app_id);
        const ext = window.LFExtensions?.get?.(appId);
        const headTitle = '<span class="dth-ov-sec-title">' + icon('puzzle') + '<span>' + e(t('dthExtensions')) + '</span></span>';

        if (ext && ext.loading && !ext.data) {
            return '<section class="dth-ov-ext-sec" aria-label="' + e(t('dthExtensions')) + '">' +
                '<div class="dth-ov-sec-head">' + headTitle + '</div>' +
                '<div class="dth-ext-skeleton" aria-busy="true"><div class="dth-ext-skel-line is-short"></div></div></section>';
        }
        if (ext && ext.error && !ext.data) {
            return '<section class="dth-ov-ext-sec" aria-label="' + e(t('dthExtensions')) + '">' +
                '<div class="dth-ov-sec-head">' + headTitle + '</div>' +
                '<div class="dth-ext-error" role="alert"><p>' + e(ext.error) + '</p>' +
                '<button type="button" class="dth-secondary dth-block" data-lf-action="ext-retry">' + e(t('extRetry')) + '</button></div></section>';
        }

        if (ext && ext.data && !ext.unavailable) {
            const cap = ext.data.capacity || {used: 0, limit: 3, free: 3};
            const used = Number(cap.used || 0);
            const limit = Math.max(1, Number(cap.limit || 3));
            const occ = window.LFExtensions.occupiedItems(ext.data);
            const useCompact = !!compact || limit > 3;
            const aside = '<button type="button" class="dth-link" data-lf-action="ext-manager">' +
                e(number(used) + ' / ' + number(limit) + ' · ' + t('extManagerShort')) + icon('chev') + '</button>';

            if (useCompact) {
                const pills = occ.map(row => {
                    const isDraining = row.state === 'draining';
                    let label = row.kind === 'bridge' ? 'Bridge'
                        : row.kind === 'keywords' ? t('dthExtKeywords')
                            : row.kind === 'scenario' ? (row.title || t('dthExtScenario'))
                                : (row.title || t('dthExtCampaign'));
                    if (row.kind === 'bridge') {
                        const seats = window.LFExtensions.bridgeSeats(project);
                        if (seats) label = 'Bridge · ' + number(seats.occupied) + '/' + number(seats.total) + ' ' + t('extSeatsUnit');
                    }
                    return '<button type="button" class="dth-ext-pill' + (isDraining ? ' is-draining' : '') + '" data-lf-action="ext-info-' + e(row.kind) + '-' + e(row.target_id || 0) + '">' +
                        icon(window.LFExtensions.itemGlyph(row.kind)) + '<span>' + e(label) + '</span></button>';
                }).join('');
                const freePill = used < limit
                    ? '<button type="button" class="dth-ext-pill is-free" data-lf-action="ext-catalog">' +
                        icon('plus') + '<span>' + e(t('extSlotIndexed', {n: number(used + 1)})) + '</span></button>'
                    : '';
                return '<section class="dth-ov-ext-sec" aria-label="' + e(t('dthExtensions')) + '">' +
                    '<div class="dth-ov-sec-head">' + headTitle + aside + '</div>' +
                    '<div class="dth-ext-compact"><div class="dth-ext-pills">' + pills + freePill + '</div></div></section>';
            }

            const slots = occ.slice(0, limit);
            while (slots.length < limit) slots.push(null);
            const cards = slots.map((slot, idx) => {
                if (!slot) {
                    return '<button type="button" class="dth-slot is-free" data-lf-action="ext-catalog">' +
                        '<div class="dth-slot-head">' + icon('plus') + '</div>' +
                        '<div><strong>' + e(t('extFreeSlotTitle')) + '</strong><small>' + e(t('extSlotIndexed', {n: number(idx + 1)})) + '</small></div></button>';
                }
                const isDraining = slot.state === 'draining';
                const title = slot.kind === 'bridge' ? 'Bridge'
                    : slot.kind === 'keywords' ? t('dthExtKeywords')
                        : slot.kind === 'scenario' ? t('dthExtScenario')
                            : t('dthExtCampaign');
                let sub = isDraining ? t('extStateDrainingShort') : t('mgStatusOn');
                if (!isDraining && slot.kind === 'bridge') {
                    const seats = window.LFExtensions.bridgeSeats(project);
                    if (seats) sub = number(seats.occupied) + ' / ' + number(seats.total) + ' ' + t('extSeatsUnit');
                }
                const badgeIcon = isDraining ? 'clock' : 'puzzle';
                return '<button type="button" class="dth-slot' + (isDraining ? ' is-draining' : '') + '" data-lf-action="ext-info-' + e(slot.kind) + '-' + e(slot.target_id || 0) + '">' +
                    '<div class="dth-slot-head">' + icon(window.LFExtensions.itemGlyph(slot.kind)) +
                    '<span class="dth-slot-badge">' + icon(badgeIcon) + '</span></div>' +
                    '<div><strong>' + e(title) + '</strong><small>' + e(sub) + '</small></div></button>';
            }).join('');
            return '<section class="dth-ov-ext-sec" aria-label="' + e(t('dthExtensions')) + '">' +
                '<div class="dth-ov-sec-head">' + headTitle + aside + '</div>' +
                '<div class="dth-slots">' + cards + '</div></section>';
        }

        // Fallback when /extensions endpoint is unavailable (older fixtures)
        const model = window.DthLive.extensionsModel(project);
        const slots = model.occupied.slice(0, 3);
        while (slots.length < 3) slots.push(null);
        const cards = slots.map(slot => {
            if (!slot) {
                return '<button type="button" class="dth-slot is-free" data-lf-action="ext-catalog">' +
                    '<div class="dth-slot-head">' + icon('plus') + '</div>' +
                    '<div><strong>' + e(t('dthSlotFree')) + '</strong><small>' + e(t('dthSlotPick')) + '</small></div></button>';
            }
            return '<button type="button" class="dth-slot" data-lf-action="open-' + e(slot.action) + '">' +
                '<div class="dth-slot-head">' + icon(slot.kind === 'bridge' ? 'link' : slot.kind === 'keywords' ? 'key' : 'route') + '</div>' +
                '<div><strong>' + e(t(slot.titleKey)) + '</strong><small>' + e(slot.detail || t('mgStatusOn')) + '</small></div></button>';
        }).join('');
        const body = compact
            ? '<div class="dth-list">' + window.DthLive.item({action: 'ext-catalog', icon: 'plus', title: t('dthExtOccupied', {n: model.occupied.length}), sub: t('dthSlotPick')}) + '</div>'
            : '<div class="dth-slots">' + cards + '</div>';
        return '<section class="dth-ov-ext-sec" aria-label="' + e(t('dthExtensions')) + '">' +
            '<div class="dth-ov-sec-head">' + headTitle + '<span class="dth-card-meta">' + e(t('dthExtRealOnly')) + '</span></div>' +
            body + note(t('dthExtNoUniversal')) + '</section>';
    }

    /* New unconfigured LIVE project: calm quick-start + 1-2-3 workspace map */
    function newProject(project) {
        const steps = [
            ['1', 'ovHowStep1T', 'ovHowStep1D', 'open-manage'],
            ['2', 'ovHowStep2T', 'ovHowStep2D', 'open-people'],
            ['3', 'ovHowStep3T', 'ovHowStep3D', 'open-results']
        ];
        return '<section class="dth-card dth-ov-new">' +
            '<div class="dth-ov-new-head"><span class="dth-ov-new-ico">' + icon('spark') + '</span>' +
            '<div><h2 class="dth-ov-new-title">' + e(t('dthNewTitle')) + '</h2>' +
            '<p class="dth-ov-new-body">' + e(t('dthNewBody')) + '</p></div></div>' +
            '<div class="dth-ov-new-actions">' +
            '<button type="button" class="dth-primary dth-block" data-lf-action="open-cooperation">' + e(t('dthNewCta')) + '</button>' +
            '<button type="button" class="dth-secondary dth-block" data-lf-action="open-bridge">' + icon('link') + '<span>' + e(t('ovNewBridgeCta')) + '</span></button>' +
            '</div></section>' +
            '<section class="dth-ov-monitor-sec">' +
            '<div class="dth-ov-sec-head"><span>' + e(t('ovHowLiveTitle')) + '</span></div>' +
            '<div class="dth-ov-monitor dth-ov-steps">' +
            steps.map(([num, tk, dk, actName]) =>
                '<button type="button" class="dth-mon-row" data-lf-action="' + actName + '">' +
                '<span class="dth-step-num">' + num + '</span>' +
                '<span class="dth-mon-copy"><span class="dth-mon-title">' + e(t(tk)) + '</span>' +
                '<small class="dth-mon-sub is-wrap">' + e(t(dk)) + '</small></span>' +
                '<span class="dth-mon-end">' + icon('chev') + '</span></button>'
            ).join('') +
            '</div></section>' +
            renderExtensions(project, false);
    }

    /* Tier 1 — Conditional compact Action Required card (0px when calm) */
    function attentionCard(events) {
        if (!events.length) return '';
        return '<section class="dth-ov-attention" aria-label="' + e(t('dthAttentionN', {n: events.length})) + '">' +
            '<div class="dth-ov-att-head">' +
            '<span class="dth-ov-att-kicker"><i class="dth-att-dot" aria-hidden="true"></i>' + e(t('ovAttentionTitle')) + '</span>' +
            '<span class="dth-ov-att-count">' + e(String(events.length)) + '</span>' +
            '</div>' +
            '<div class="dth-ov-att-list">' +
            events.map(ev =>
                '<button type="button" class="dth-ov-att-row is-' + ev.tone + '" data-lf-action="' + ev.action + '">' +
                '<span class="dth-ov-att-ico">' + icon(ev.glyph) + '</span>' +
                '<span class="dth-ov-att-copy"><strong>' + e(ev.title) + '</strong><small>' + e(ev.body) + '</small></span>' +
                '<span class="dth-ov-att-cta">' + e(ev.cta) + icon('chev') + '</span></button>'
            ).join('') +
            '</div></section>';
    }

    function render(project, ctx) {
        const selectedId = Number(project.id || project.app_id);
        const widgets = ctx.widgets || [];
        const events = attentionEvents(project);
        const ready = dataReady(project);
        const configured = cooperationReady(project);
        const first = ctx.first || '';

        const statusLabel = !ready
            ? '<span class="dth-ov-status-warn">' + icon('hourglass') + e(t('dthStatusUnknown')) + '</span>'
            : '<span class="dth-ov-kicker">' + e(t('ovMonitorLabel')) + '</span>';
        const toolbar = '<div class="dth-ov-bar lf-overview-title">' + statusLabel +
            '<button type="button" class="dth-ov-customize" data-lf-action="widgets" aria-expanded="' + !!ctx.editing + '">' +
            icon('sliders') + '<span>' + e(t(ctx.editing ? 'lfDone' : 'lfWidgets')) + '</span></button></div>' +
            (ctx.editing ? ctx.widgetSettings : '');

        const campaignsKnown = Array.isArray(project.live_campaign_rows);
        if (campaignsKnown && !configured && !(project.testers || []).length) {
            return first + '<div class="dth-workspace dth-ov-home">' + toolbar + newProject(project) + '</div>';
        }

        const blocks = {
            attention: () => attentionCard(events),
            pulse: () => dynamics(project),
            cooperation: () => renderCoopRow(project),
            kpis: () => renderKpisRow(project),
            topic: () => renderTopicRow(selectedId),
            search: () => renderSearchRow(selectedId),
            extensions: () => renderExtensions(project, !!ctx.compactExtensions)
        };

        const attentionHtml = widgets.includes('attention') ? blocks.attention() : '';
        const ordered = widgets.filter(key => key !== 'attention');
        const out = [];
        let monitorBuf = [];
        let monitorLabeled = false;
        const flushMonitor = () => {
            if (!monitorBuf.length) return;
            const head = !monitorLabeled
                ? '<div class="dth-ov-sec-head"><span>' + e(t('ovMonitorHeading')) + '</span></div>'
                : '';
            monitorLabeled = true;
            out.push('<section class="dth-ov-monitor-sec">' + head +
                '<div class="dth-ov-monitor">' + monitorBuf.join('') + '</div></section>');
            monitorBuf = [];
        };

        ordered.forEach(key => {
            if (MONITOR_KEYS.has(key)) {
                const html = blocks[key]?.() || '';
                if (html) monitorBuf.push(html);
            } else {
                flushMonitor();
                const html = blocks[key]?.() || '';
                if (html) out.push(html);
            }
        });
        flushMonitor();

        return first + '<div class="dth-workspace dth-ov-home">' + toolbar + attentionHtml +
            '<div class="lf-ov-stack">' + out.join('') + '</div></div>';
    }

    function act(action, appId) {
        if (action && action.startsWith('ov-metric-')) {
            metricByApp.set(Number(appId), action.slice('ov-metric-'.length));
            return true;
        }
        if (action === 'ov-detail') {
            const id = Number(appId);
            detailByApp.set(id, !detailByApp.get(id));
            return true;
        }
        return false;
    }

    window.LFOverview = {render, act, cooperationReady, attentionEvents};
})();
