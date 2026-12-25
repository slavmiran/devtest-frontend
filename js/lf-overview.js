/* LF-UX-IMPLEMENTATION-01 Package A: contextual Overview. */
(function () {
    'use strict';

    const metricByApp = new Map();
    const detailByApp = new Map();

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
    function item(options) { return window.DthLive.item(options); }
    function kv(label, value, kind) { return window.DthLive.kv(label, value, kind); }
    function section(title, body, aside, label) {
        return '<section class="dth-section" aria-label="' + e(label || title) + '"><div class="dth-section-head"><h2 class="dth-h2">' + e(title) + '</h2>' +
            (aside || '') + '</div>' + body + '</section>';
    }
    function cardHead(title, aside) {
        return '<div class="dth-card-head"><h2 class="dth-h2">' + e(title) + '</h2>' + (aside || '') + '</div>';
    }

    function dynamics(project) {
        const metrics = project.live_metrics || {};
        const key = metricState(project);
        const values = metrics.installs?.daily_7d;
        const vel = metrics.installs || metrics.install_velocity || {};
        const avgRet = metrics.avg_retention_days;
        const openSlots = metrics.active_users;
        const head = cardHead(t('ovDynamics'),
            '<button type="button" class="dth-link" data-lf-action="pulse">' + e(t('dthMore')) + icon('arrow') + '</button>');
        const switcher = '<div class="dth-seg" role="tablist">' +
            [['installs', 'dthMetricInstalls'], ['pace', 'dthMetricPace'], ['slots', 'dthMetricSlots']].map(([id, label]) =>
                '<button type="button" data-lf-action="ov-metric-' + id + '" aria-pressed="' + (key === id) + '">' + e(t(label)) + '</button>'
            ).join('') + '</div>';
        const open = (body) => '<section class="dth-card is-roomy" aria-label="' + e(t('ovDynamics')) + '">' + head + switcher + body + '</section>';
        const metric = (value, hint, delta) => '<div class="dth-metric-row"><div><span class="dth-metric-lg">' + e(value) + '</span>' +
            '<span class="dth-body">' + e(hint) + '</span></div>' + (delta ? '<span class="dth-delta">' + e(delta) + '</span>' : '') + '</div>';

        if (key === 'slots') {
            return open(metric(number(openSlots), t('dthSlotsHint')) + note(t('dthNotDau')));
        }
        if (key === 'pace') {
            const perDay = vel.per_day != null ? Number(vel.per_day) : null;
            const seriesOk = Array.isArray(values) && values.length === 7;
            return open(metric(perDay == null ? '—' : fmt(perDay), t('dthPaceHint')) +
                (seriesOk ? window.DthLive.chart(values, t('dthPaceHint')) : note(t('lfCollecting'))) +
                note(t('dthNotDau')));
        }
        if (!Array.isArray(values) || values.length !== 7 || !values.every(n => Number.isInteger(n) && n >= 0)) {
            return open('<div class="dth-metric-row"><div><span class="dth-metric-lg is-muted">—</span>' +
                '<span class="dth-body">' + e(t('lfCollecting')) + '</span></div></div>' +
                (avgRet != null ? note(t('dthRetentionHint', {n: avgRet})) : ''));
        }
        const sum = values.reduce((a, b) => a + b, 0);
        const perDay = vel.per_day != null ? Number(vel.per_day) : Math.round(sum * 10 / 7) / 10;
        const peak = Math.max(...values);
        const expanded = !!detailByApp.get(Number(project.id));
        return open(metric(number(sum), t('dthInstallsHint'), fmt(perDay) + ' ' + t('ovPerDay')) +
            window.DthLive.chart(values, t('lwsGraph', {values: values.join(', ')})) +
            '<div class="dth-card-head"><span class="dth-note">' + e(t('dthNotDau')) + '</span>' +
            '<button type="button" class="dth-more" data-lf-action="ov-detail" aria-expanded="' + expanded + '">' +
            e(t(expanded ? 'dthHideDetails' : 'dthShowDetails')) + icon('down') + '</button></div>' +
            (expanded ? '<div class="dth-accordion"><div class="dth-kvs">' +
                kv(t('ovAvgPace'), fmt(perDay) + ' ' + t('ovPerDay'), 'num') +
                kv(t('dthPeak'), number(peak), 'num') + '</div></div>' : ''));
    }

    function renderTopic(project, selectedId) {
        const topic = window.LiveTopic?.ensureSummary ? window.LiveTopic.ensureSummary(selectedId) : {loaded: false, loading: false, error: null, published: false, coolLeft: 0, bumpPrice: 100};
        const head = cardHead(t('ovTopicTitle'),
            '<button type="button" class="dth-link" data-lf-action="mg-topic" aria-label="' + e(t('ovTopicTitle')) + '">' + icon('chev') + '</button>');
        const wrap = body => '<section class="dth-card lf-ov-topic-v2">' + head + body + '</section>';
        if (topic.loading) return wrap(note(t('ovTopicLoading')));
        if (topic.error) return wrap(note(t('ovTopicError')));
        if (!topic.published) {
            return wrap('<p class="dth-body">' + e(t('ovTopicNone')) + '</p>' +
                '<button type="button" class="dth-secondary dth-block" data-lf-action="mg-topic">' + icon('send') + '<span>' + e(t('ovTopicPublish')) + '</span></button>');
        }
        const refAt = topic.lastBumpAt && topic.updatedAt
            ? (Date.parse(topic.lastBumpAt) >= Date.parse(topic.updatedAt) ? {key: 'ovTopicBumped', at: topic.lastBumpAt} : {key: 'ovTopicUpdated', at: topic.updatedAt})
            : (topic.lastBumpAt ? {key: 'ovTopicBumped', at: topic.lastBumpAt} : (topic.updatedAt ? {key: 'ovTopicUpdated', at: topic.updatedAt} : null));
        const foot = refAt ? note(t(refAt.key, {when: relTime(refAt.at)})) : '';
        const price = number(topic.bumpPrice || 100) + ' $BUST';
        const disabled = topic.coolLeft > 0 || !topic.isPublic;
        const bumpBtn = '<button type="button" class="dth-secondary" data-lf-action="mg-topic-bump"' + (disabled ? ' disabled' : '') + '>' +
            '<span>' + e(topic.coolLeft > 0 ? t('ovTopicCooldown', {min: Math.ceil(topic.coolLeft / 60)}) : ('↑ ' + t('ovTopicBumpShort'))) + '</span>' +
            '<span class="dth-item-mono">' + e(price) + '</span></button>';
        if (topic.positionAvailable && topic.position != null && topic.totalActive != null) {
            const pct = topic.totalActive > 1 ? Math.max(8, Math.min(100, Math.round(((topic.totalActive - topic.position) / (topic.totalActive - 1)) * 100))) : 100;
            return wrap('<div class="dth-metric-row"><div><span class="dth-body">' + e(t('ovTopicRankLabel')) + '</span>' +
                '<span class="dth-metric-md">#' + e(number(topic.position)) + ' <small>' + e(t('ovTopicOfTotal', {n: number(topic.totalActive)})) + '</small></span></div>' +
                bumpBtn + '</div><div class="dth-progress"><i style="width:' + pct + '%"></i></div>' + foot);
        }
        const reasonKey = topic.positionReason === 'not_public' ? 'ovTopicNotPublic' : 'ovTopicRankUnavailable';
        return wrap('<div class="dth-metric-row"><div><span class="dth-title-sm">' + e(t('ovTopicPublished')) + '</span>' +
            '<span class="dth-body">' + e(t(reasonKey)) + '</span></div>' + bumpBtn + '</div>' + foot);
    }

    function renderSearch(selectedId) {
        const st = window.LiveSearchIntelligence?.ensureSummary ? window.LiveSearchIntelligence.ensureSummary(selectedId) : {loaded: false, loading: false, error: null, unavailable: true, data: null};
        const head = cardHead(t('ovSearchTitle'),
            '<button type="button" class="dth-link" data-lf-action="search">' + e(t('dthMore')) + icon('arrow') + '</button>');
        const wrap = body => '<section class="dth-card lf-ov-search-v2">' + head + body + '</section>';
        if (st.loading) return wrap(note(t('ovSearchLoading')));
        if (st.error) {
            return wrap('<div class="dth-card-head"><span class="dth-note">' + e(t('ovSearchError')) + '</span>' +
                '<button type="button" class="dth-link" data-lf-action="si-summary-retry">' + e(t('ovSearchRetry')) + '</button></div>');
        }
        const d = st.data;
        if (!d || d.unavailable || (!d.tracked_count && (!d.items || !d.items.length))) return wrap(note(t('lfNoMeasurements')));
        const topLabel = d.recent_only ? t('ovSearchRecentCount') : t('ovSearchTrackedCount');
        const topNum = d.recent_only ? number(d.measured_count || d.items.length) : number(d.tracked_count);
        const rows = (d.items || []).slice(0, 3).map(row => {
            const localeText = [row.country, row.language ? row.language.toUpperCase() : ''].filter(Boolean).join(' · ');
            const sub = (localeText || '—') + (row.source_mode === 'sandbox' ? ' · Sandbox' : '');
            let value;
            let mono = false;
            let warn = false;
            if (row.position != null) {
                const ch = row.change;
                value = '#' + number(row.position) + (ch != null && ch !== 0 ? ' ' + (ch > 0 ? '+' + ch : '−' + Math.abs(ch)) : '');
                mono = true;
            } else if (row.quality === 'partial') {
                value = t('ovSearchPartial');
                warn = true;
            } else if (row.quality === 'empty') {
                value = t('ovSearchEmptySerp');
            } else if (!row.measured_at) {
                value = t('ovSearchUnmeasured');
            } else {
                value = t('ovSearchNotFound');
            }
            return item({title: row.query, sub, small: true, value, mono, text: !mono, cls: warn ? 'is-warn' : ''});
        }).join('');
        return wrap('<div class="dth-tiles">' +
            '<div class="dth-tile"><small>' + e(topLabel) + '</small><strong>' + topNum + '</strong></div>' +
            '<div class="dth-tile"><small>' + e(t('ovSearchObservedCount')) + '</small><strong>' + number(d.observed_count || 0) + '</strong></div></div>' +
            (rows ? '<div class="dth-list">' + rows + '</div>' : '') +
            (d.last_measured_at ? note(t('ovSearchLastMeasure', {when: relTime(d.last_measured_at)})) : ''));
    }

    function renderExtensions(project, compact) {
        const appId = Number(project.id || project.app_id);
        const ext = window.LFExtensions?.get?.(appId);
        const headTitle = '<span class="dth-ext-head-title">' + icon('puzzle') + '<h2 class="dth-h2">' + e(t('dthExtensions')) + '</h2></span>';

        if (ext && ext.loading && !ext.data) {
            return '<section class="dth-section" aria-label="' + e(t('dthExtensions')) + '">' +
                '<div class="dth-section-head">' + headTitle + '</div>' +
                '<div class="dth-ext-skeleton" aria-busy="true"><div class="dth-ext-skel-line is-short"></div></div></section>';
        }
        if (ext && ext.error && !ext.data) {
            return '<section class="dth-section" aria-label="' + e(t('dthExtensions')) + '">' +
                '<div class="dth-section-head">' + headTitle + '</div>' +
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
                e(numText(used) + ' / ' + numText(limit) + ' · ' + t('extManagerShort')) + icon('chev') + '</button>';

            if (useCompact) {
                const pills = occ.map(row => {
                    const isDraining = row.state === 'draining';
                    let label = row.kind === 'bridge' ? 'Bridge'
                        : row.kind === 'keywords' ? t('dthExtKeywords')
                            : row.kind === 'scenario' ? (row.title || t('dthExtScenario'))
                                : (row.title || t('dthExtCampaign'));
                    if (row.kind === 'bridge') {
                        const seats = window.LFExtensions.bridgeSeats(project);
                        if (seats) label = 'Bridge · ' + numText(seats.occupied) + '/' + numText(seats.total) + ' ' + t('extSeatsUnit');
                    }
                    return '<button type="button" class="dth-ext-pill' + (isDraining ? ' is-draining' : '') + '" data-lf-action="ext-info-' + e(row.kind) + '-' + e(row.target_id || 0) + '">' +
                        icon(window.LFExtensions.itemGlyph(row.kind)) + '<span>' + e(label) + '</span></button>';
                }).join('');
                const freePill = used < limit
                    ? '<button type="button" class="dth-ext-pill is-free" data-lf-action="ext-catalog">' +
                        icon('plus') + '<span>' + e(t('extSlotIndexed', {n: numText(used + 1)})) + '</span></button>'
                    : '';
                return '<section class="dth-section" aria-label="' + e(t('dthExtensions')) + '">' +
                    '<div class="dth-section-head">' + headTitle + aside + '</div>' +
                    '<div class="dth-ext-compact"><div class="dth-ext-pills">' + pills + freePill + '</div></div></section>';
            }

            const slots = occ.slice(0, limit);
            while (slots.length < limit) slots.push(null);
            const cards = slots.map((slot, idx) => {
                if (!slot) {
                    return '<button type="button" class="dth-slot is-free" data-lf-action="ext-catalog">' +
                        icon('plus') + '<div><strong>' + e(t('extFreeSlotTitle')) + '</strong><small>' + e(t('extSlotIndexed', {n: numText(idx + 1)})) + '</small></div></button>';
                }
                const isDraining = slot.state === 'draining';
                const title = slot.kind === 'bridge' ? 'Bridge'
                    : slot.kind === 'keywords' ? t('dthExtKeywords')
                        : slot.kind === 'scenario' ? t('dthExtScenario')
                            : t('dthExtCampaign');
                let sub = isDraining ? t('extStateDrainingShort') : t('mgStatusOn');
                if (!isDraining && slot.kind === 'bridge') {
                    const seats = window.LFExtensions.bridgeSeats(project);
                    if (seats) sub = numText(seats.occupied) + ' / ' + numText(seats.total) + ' ' + t('extSeatsUnit');
                }
                const badgeIcon = isDraining ? 'clock' : 'puzzle';
                return '<button type="button" class="dth-slot' + (isDraining ? ' is-draining' : '') + '" data-lf-action="ext-info-' + e(slot.kind) + '-' + e(slot.target_id || 0) + '">' +
                    '<div class="dth-slot-head">' + icon(window.LFExtensions.itemGlyph(slot.kind)) +
                    '<span class="dth-slot-badge">' + icon(badgeIcon) + '</span></div>' +
                    '<div><strong>' + e(title) + '</strong><small>' + e(sub) + '</small></div></button>';
            }).join('');
            return '<section class="dth-section" aria-label="' + e(t('dthExtensions')) + '">' +
                '<div class="dth-section-head">' + headTitle + aside + '</div>' +
                '<div class="dth-slots">' + cards + '</div></section>';
        }

        // Legacy fallback ONLY when /extensions endpoint is unavailable (e.g., older test fixtures)
        const model = window.DthLive.extensionsModel(project);
        const slots = model.occupied.slice(0, 3);
        while (slots.length < 3) slots.push(null);
        const cards = slots.map(slot => {
            if (!slot) {
                return '<button type="button" class="dth-slot is-free" data-lf-action="ext-catalog">' +
                    icon('plus') + '<div><strong>' + e(t('dthSlotFree')) + '</strong><small>' + e(t('dthSlotPick')) + '</small></div></button>';
            }
            return '<button type="button" class="dth-slot" data-lf-action="open-' + e(slot.action) + '">' +
                icon(slot.kind === 'bridge' ? 'link' : slot.kind === 'keywords' ? 'key' : 'route') +
                '<div><strong>' + e(t(slot.titleKey)) + '</strong><small>' + e(slot.detail || t('mgStatusOn')) + '</small></div></button>';
        }).join('');
        const body = compact
            ? '<div class="dth-list">' + item({action: 'ext-catalog', icon: 'plus', title: t('dthExtOccupied', {n: model.occupied.length}), sub: t('dthSlotPick')}) + '</div>'
            : '<div class="dth-slots">' + cards + '</div>';
        return section(t('dthExtensions'), body + note(t('dthExtNoUniversal')),
            '<span class="dth-card-meta">' + e(t('dthExtRealOnly')) + '</span>');
    }

    function numText(value) { return number(value); }

    function newProject(project) {
        return '<section class="dth-card is-roomy dth-empty"><span class="dth-badge">' + icon('users') + '</span>' +
            '<h2 class="dth-h2">' + e(t('dthNewTitle')) + '</h2>' +
            '<p>' + e(t('dthNewBody')) + '</p>' +
            '<button type="button" class="dth-primary dth-block" data-lf-action="open-cooperation">' + e(t('dthNewCta')) + '</button></section>' +
            section(t('dthHowAttract'), '<div class="dth-list">' +
                item({icon: 'users', title: t('mgMutualFormat'), sub: t('dthFmtMutual'), wrap: true}) +
                item({icon: 'link', title: 'Bridge', sub: t('dthFmtBridge'), wrap: true}) +
                item({icon: 'star', title: t('mgContractsFormat'), sub: t('dthFmtContract'), wrap: true}) +
                '</div>') +
            renderExtensions(project, false);
    }

    function attentionCard(events) {
        if (!events.length) return '';
        const [lead, ...rest] = events;
        return '<section class="dth-card is-roomy is-warn dth-attention" aria-label="' + e(t('dthAttentionN', {n: events.length})) + '">' +
            '<div class="dth-card-head is-top"><div><span class="dth-event-kicker is-warn">' + e(t('dthAttentionN', {n: events.length})) + '</span>' +
            '<h2 class="dth-h2">' + e(lead.title) + '</h2></div>' + icon('bell') + '</div>' +
            '<p class="dth-body">' + e(lead.body) + '</p>' +
            (rest.length ? '<div class="dth-well dth-list">' + rest.map(ev => item({
                action: ev.action, title: ev.title, sub: ev.body, small: true, wrap: true, warn: ev.tone === 'error',
                value: ev.cta, text: true, accent: true
            })).join('') + '</div>' : '') +
            '<button type="button" class="dth-primary dth-block" data-lf-action="' + lead.action + '">' + e(lead.cta) + icon('arrow') + '</button>' +
            '</section>';
    }

    function render(project, ctx) {
        const selectedId = Number(project.id || project.app_id);
        const widgets = ctx.widgets || [];
        const events = attentionEvents(project);
        const ready = dataReady(project);
        const configured = cooperationReady(project);
        const first = ctx.first || '';
        const title = '<div class="dth-section-head lf-overview-title"><h2 class="dth-group-title">' + e(t('lfMyOverview')) +
            '</h2><button type="button" class="dth-link" data-lf-action="widgets" aria-expanded="' + !!ctx.editing + '">' +
            icon('sliders') + e(t(ctx.editing ? 'lfDone' : 'lfWidgets')) + '</button></div>' +
            (ctx.editing ? ctx.widgetSettings : '');

        const campaignsKnown = Array.isArray(project.live_campaign_rows);
        if (campaignsKnown && !configured && !(project.testers || []).length) {
            return first + '<div class="dth-workspace">' + title + newProject(project) + '</div>';
        }

        let status = '';
        if (!ready) {
            status = '<div class="dth-unknown"><span>' + icon('hourglass') + e(t('dthStatusUnknown')) + '</span></div>';
        } else if (!events.length) {
            status = '<div class="dth-calm"><span>' + icon('check') + e(t('dthCalm')) + '</span></div>';
        }

        const blocks = {
            attention: () => attentionCard(events),
            pulse: () => dynamics(project),
            cooperation: () => {
                const main = mainRoute(project);
                const bridge = (project.live_campaign_rows || []).find(r => r.kind === 'closed_bridge');
                const brActive = !!(bridge && bridge.status === 'active');
                const mutualOn = !!(main && main.status === 'active');
                const contractsOn = !!(main && main.contracts_enabled);
                return section(t('ovCooperation'), '<div class="dth-list">' +
                    item({icon: 'link', title: 'Bridge', value: bridge ? (brActive ? t('mgStatusBridgeOn') : t('mgStatusBridgeOff')) : '—', text: true, accent: brActive}) +
                    item({icon: 'users', title: t('mgMutualFormat'), value: t(!main ? 'mgStatusDraft' : (mutualOn ? 'mgStatusOn' : 'mgStatusOff')), text: true, accent: mutualOn}) +
                    item({icon: 'star', title: t('mgContractsFormat'), value: t(contractsOn ? 'mgStatusOn' : 'mgStatusOff'), text: true, accent: contractsOn}) +
                    (intakeStopped(project) ? item({icon: 'lock', title: t('dthIntake'), value: t('dthIntakeStopped'), text: true, cls: 'is-warn'}) : '') +
                    '</div>',
                    '<button type="button" class="dth-link lf-widget-heading" data-lf-action="open-manage">' + e(t('dthMore')) + icon('chev') + '</button>');
            },
            kpis: () => {
                const avgRet = project.live_metrics?.avg_retention_days;
                const pool = project.live_project_control?.pool_available;
                return '<div class="dth-list">' +
                    item({action: 'pulse', icon: 'clock', title: t('ovAvgRetention'), value: avgRet == null ? '—' : String(avgRet), mono: true}) +
                    item({action: 'open-contracts', icon: 'wallet', title: t('lfPool'), value: number(pool) + ' $BUST', mono: true}) +
                    '</div>';
            },
            topic: () => renderTopic(project, selectedId),
            search: () => renderSearch(selectedId),
            extensions: () => renderExtensions(project, !!ctx.compactExtensions)
        };

        const attentionFirst = widgets.includes('attention') ? blocks.attention() : '';
        const rest = widgets.filter(key => key !== 'attention').map(key => blocks[key]?.() || '').join('');
        return first + '<div class="dth-workspace">' + title + status + attentionFirst +
            '<div class="lf-ov-stack">' + rest + '</div></div>';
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
