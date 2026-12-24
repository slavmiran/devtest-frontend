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

    function dynamics(project) {
        const metrics = project.live_metrics || {};
        const key = metricState(project);
        const values = metrics.installs?.daily_7d;
        const vel = metrics.installs || metrics.install_velocity || {};
        const avgRet = metrics.avg_retention_days;
        const openSlots = metrics.active_users;
        const head = '<div class="lf-between"><h2 class="dth-h2">' + e(t('ovDynamics')) + '</h2>' +
            '<button type="button" class="lf-link" data-lf-action="pulse">' + e(t('dthMore')) + '</button></div>';
        const switcher = '<div class="dth-seg" role="tablist">' +
            [['installs', 'dthMetricInstalls'], ['pace', 'dthMetricPace'], ['slots', 'dthMetricSlots']].map(([id, label]) =>
                '<button type="button" data-lf-action="ov-metric-' + id + '" aria-pressed="' + (key === id) + '">' + e(t(label)) + '</button>'
            ).join('') + '</div>';

        if (key === 'slots') {
            return '<section class="dth-card" aria-label="' + e(t('ovDynamics')) + '">' + head + switcher +
                '<div><span class="dth-metric-lg">' + number(openSlots) + '</span>' +
                '<div class="dth-note">' + e(t('dthSlotsHint')) + '</div></div>' +
                '<p class="dth-note">' + e(t('dthNotDau')) + '</p></section>';
        }
        if (key === 'pace') {
            const perDay = vel.per_day != null ? Number(vel.per_day) : null;
            const seriesOk = Array.isArray(values) && values.length === 7;
            return '<section class="dth-card">' + head + switcher +
                '<div class="lf-between"><div><span class="dth-metric-lg">' +
                (perDay == null ? '—' : e(new Intl.NumberFormat(window.lang === 'en' ? 'en' : 'ru', {maximumFractionDigits: 1}).format(perDay))) +
                '</span><div class="dth-note">' + e(t('dthPaceHint')) + '</div></div></div>' +
                (seriesOk ? window.DthLive.chart(values, t('dthPaceHint')) : '<p class="dth-note">' + e(t('lfCollecting')) + '</p>') +
                '<p class="dth-note">' + e(t('dthNotDau')) + '</p></section>';
        }
        if (!Array.isArray(values) || values.length !== 7 || !values.every(n => Number.isInteger(n) && n >= 0)) {
            return '<section class="dth-card">' + head + switcher +
                '<p class="dth-note">' + e(t('lfCollecting')) + '</p>' +
                (avgRet != null ? '<p class="dth-note">' + e(t('dthRetentionHint', {n: avgRet})) + '</p>' : '') +
                '</section>';
        }
        const sum = values.reduce((a, b) => a + b, 0);
        const perDay = vel.per_day != null ? Number(vel.per_day) : Math.round(sum * 10 / 7) / 10;
        const peak = Math.max(...values);
        const open = !!detailByApp.get(Number(project.id));
        return '<section class="dth-card">' + head + switcher +
            '<div class="lf-between"><div><span class="dth-metric-lg">' + number(sum) + '</span>' +
            '<div class="dth-note">' + e(t('dthInstallsHint')) + '</div></div>' +
            '<span class="dth-metric-md">' + e(new Intl.NumberFormat(window.lang === 'en' ? 'en' : 'ru', {maximumFractionDigits: 1}).format(perDay)) +
            ' ' + e(t('ovPerDay')) + '</span></div>' +
            window.DthLive.chart(values, t('lwsGraph', {values: values.join(', ')})) +
            '<button type="button" class="lf-link" data-lf-action="ov-detail" aria-expanded="' + open + '">' +
            e(t(open ? 'dthHideDetails' : 'dthShowDetails')) + '</button>' +
            (open ? '<div class="dth-rows"><div class="dth-row"><span>' + e(t('ovAvgPace')) + '</span><strong>' +
                e(new Intl.NumberFormat(window.lang === 'en' ? 'en' : 'ru', {maximumFractionDigits: 1}).format(perDay)) +
                '</strong></div><div class="dth-row"><span>' + e(t('dthPeak')) + '</span><strong>' + number(peak) +
                '</strong></div></div>' : '') +
            '<p class="dth-note">' + e(t('dthNotDau')) + '</p></section>';
    }

    function renderTopic(project, selectedId) {
        const topic = window.LiveTopic?.ensureSummary ? window.LiveTopic.ensureSummary(selectedId) : {loaded: false, loading: false, error: null, published: false, coolLeft: 0, bumpPrice: 100};
        const head = '<button type="button" class="lf-ov-whead" data-lf-action="mg-topic"><span>' + icon('send') + '<strong>' + e(t('ovTopicTitle')) + '</strong></span>' + icon('chev') + '</button>';
        if (topic.loading) return '<section class="lf-ov-card lf-ov-topic-v2 dth-card">' + head + '<p class="lf-note">' + e(t('ovTopicLoading')) + '</p></section>';
        if (topic.error) return '<section class="lf-ov-card lf-ov-topic-v2 dth-card">' + head + '<p class="lf-note">' + e(t('ovTopicError')) + '</p></section>';
        if (!topic.published) {
            return '<section class="lf-ov-card lf-ov-topic-v2 dth-card">' + head +
                '<div class="lf-ov-topic-empty"><small>' + e(t('ovTopicNone')) + '</small>' +
                '<button type="button" class="lf-ov-topic-btn" data-lf-action="mg-topic">' + e(t('ovTopicPublish')) + '</button></div></section>';
        }
        const refAt = topic.lastBumpAt && topic.updatedAt
            ? (Date.parse(topic.lastBumpAt) >= Date.parse(topic.updatedAt) ? {key: 'ovTopicBumped', at: topic.lastBumpAt} : {key: 'ovTopicUpdated', at: topic.updatedAt})
            : (topic.lastBumpAt ? {key: 'ovTopicBumped', at: topic.lastBumpAt} : (topic.updatedAt ? {key: 'ovTopicUpdated', at: topic.updatedAt} : null));
        const foot = refAt ? '<small class="lf-ov-caption">' + e(t(refAt.key, {when: relTime(refAt.at)})) + '</small>' : '';
        const price = number(topic.bumpPrice || 100) + ' $BUST';
        const disabled = topic.coolLeft > 0 || !topic.isPublic;
        const bumpBtn = '<button type="button" class="lf-ov-bump-btn" data-lf-action="mg-topic-bump"' + (disabled ? ' disabled' : '') + '>' +
            '<strong>' + e(topic.coolLeft > 0 ? t('ovTopicCooldown', {min: Math.ceil(topic.coolLeft / 60)}) : ('↑ ' + t('ovTopicBumpShort'))) + '</strong>' +
            '<small>' + e(price) + '</small></button>';
        if (topic.positionAvailable && topic.position != null && topic.totalActive != null) {
            const pct = topic.totalActive > 1 ? Math.max(8, Math.min(100, Math.round(((topic.totalActive - topic.position) / (topic.totalActive - 1)) * 100))) : 100;
            return '<section class="lf-ov-card lf-ov-topic-v2 dth-card">' + head +
                '<div class="lf-ov-topic-main"><div class="lf-ov-topic-rank"><small>' + e(t('ovTopicRankLabel')) + '</small>' +
                '<div class="lf-ov-rank-num"><strong>#' + e(number(topic.position)) + '</strong><span>' + e(t('ovTopicOfTotal', {n: number(topic.totalActive)})) + '</span></div></div>' +
                bumpBtn + '</div><div class="lf-ov-topic-bar"><i style="width:' + pct + '%"></i></div>' + foot + '</section>';
        }
        const reasonKey = topic.positionReason === 'not_public' ? 'ovTopicNotPublic' : 'ovTopicRankUnavailable';
        return '<section class="lf-ov-card lf-ov-topic-v2 dth-card">' + head +
            '<div class="lf-ov-topic-main"><div class="lf-ov-topic-rank"><small>' + e(t(reasonKey)) + '</small>' +
            '<strong>' + e(t('ovTopicPublished')) + '</strong></div>' + bumpBtn + '</div>' + foot + '</section>';
    }

    function renderSearch(selectedId) {
        const st = window.LiveSearchIntelligence?.ensureSummary ? window.LiveSearchIntelligence.ensureSummary(selectedId) : {loaded: false, loading: false, error: null, unavailable: true, data: null};
        const head = '<button type="button" class="lf-ov-whead" data-lf-action="search"><span>' + icon('search') + '<strong>' + e(t('ovSearchTitle')) + '</strong></span>' + icon('chev') + '</button>';
        if (st.loading) return '<section class="lf-ov-card lf-ov-search-v2 dth-card">' + head + '<p class="lf-note">' + e(t('ovSearchLoading')) + '</p></section>';
        if (st.error) return '<section class="lf-ov-card lf-ov-search-v2 dth-card">' + head + '<div class="lf-ov-search-err"><small>' + e(t('ovSearchError')) + '</small><button type="button" class="lf-link" data-lf-action="si-summary-retry">' + e(t('ovSearchRetry')) + '</button></div></section>';
        const d = st.data;
        if (!d || d.unavailable || (!d.tracked_count && (!d.items || !d.items.length))) {
            return '<section class="lf-ov-card lf-ov-search-v2 dth-card">' + head + '<p class="lf-note">' + e(t('lfNoMeasurements')) + '</p>' +
                '<div class="lf-ov-search-foot"><span></span><button type="button" class="lf-link" data-lf-action="search">' + e(t('ovSearchMore')) + '</button></div></section>';
        }
        const topLabel = d.recent_only ? t('ovSearchRecentCount') : t('ovSearchTrackedCount');
        const topNum = d.recent_only ? number(d.measured_count || d.items.length) : number(d.tracked_count);
        const rowsHtml = (d.items || []).slice(0, 3).map(item => {
            const localeText = [item.country, item.language ? item.language.toUpperCase() : ''].filter(Boolean).join(' · ');
            const sbPill = item.source_mode === 'sandbox' ? '<em class="lf-si-pill">Sandbox</em>' : '';
            let rightHtml;
            if (item.position != null) {
                const ch = item.change;
                const delta = ch != null && ch !== 0
                    ? '<em class="lf-si-delta ' + (ch > 0 ? 'is-up' : 'is-down') + '">' + (ch > 0 ? '+' + ch : '−' + Math.abs(ch)) + '</em>'
                    : '';
                rightHtml = '<span class="lf-si-pos"><strong>#' + e(number(item.position)) + '</strong>' + delta + '</span>';
            } else if (item.quality === 'partial') {
                rightHtml = '<span class="lf-si-state is-warn">' + e(t('ovSearchPartial')) + '</span>';
            } else if (item.quality === 'empty') {
                rightHtml = '<span class="lf-si-state">' + e(t('ovSearchEmptySerp')) + '</span>';
            } else if (!item.measured_at) {
                rightHtml = '<span class="lf-si-state">' + e(t('ovSearchUnmeasured')) + '</span>';
            } else {
                rightHtml = '<span class="lf-si-state">' + e(t('ovSearchNotFound')) + '</span>';
            }
            return '<div class="lf-si-row"><div class="lf-si-copy"><strong>' + e(item.query) + '</strong>' +
                '<small>' + e(localeText || '—') + sbPill + '</small></div>' + rightHtml + '</div>';
        }).join('');
        const footLeft = d.last_measured_at ? t('ovSearchLastMeasure', {when: relTime(d.last_measured_at)}) : '';
        return '<section class="lf-ov-card lf-ov-search-v2 dth-card">' + head +
            '<div class="lf-ov-search-stats"><div><small>' + e(topLabel) + '</small><strong>' + topNum + '</strong></div>' +
            '<div><small>' + e(t('ovSearchObservedCount')) + '</small><strong>' + number(d.observed_count || 0) + '</strong></div></div>' +
            '<div class="lf-si-list">' + rowsHtml + '</div>' +
            '<div class="lf-ov-search-foot"><small>' + e(footLeft) + '</small><button type="button" class="lf-link" data-lf-action="search">' + e(t('ovSearchMore')) + '</button></div></section>';
    }

    function renderExtensions(project, compact) {
        const model = window.DthLive.extensionsModel(project);
        const slots = model.occupied.slice(0, 3);
        while (slots.length < 3) slots.push(null);
        const cards = slots.map((slot, index) => {
            if (!slot) {
                return '<button type="button" class="dth-slot is-free" data-lf-action="ext-catalog">' +
                    icon('plus') + '<div><strong>' + e(t('dthSlotFree')) + '</strong><small>' + e(t('dthSlotPick')) + '</small></div></button>';
            }
            return '<button type="button" class="dth-slot" data-lf-action="open-' + e(slot.action) + '">' +
                icon(slot.kind === 'bridge' ? 'link' : slot.kind === 'keywords' ? 'key' : 'route') +
                '<div><strong>' + e(t(slot.titleKey)) + '</strong><small>' + e(slot.detail || t('mgStatusOn')) + '</small></div></button>';
        }).join('');
        return '<section class="dth-card" aria-label="' + e(t('dthExtensions')) + '"><div class="lf-between"><h2 class="dth-h2">' +
            e(t('dthExtensions')) + '</h2><span class="dth-note">' + e(t('dthExtRealOnly')) + '</span></div>' +
            (compact ? '<p class="dth-note">' + e(t('dthExtOccupied', {n: model.occupied.length})) + '</p>' :
                '<div class="dth-slots">' + cards + '</div>') +
            '<p class="dth-note">' + e(t('dthExtNoUniversal')) + '</p></section>';
    }

    function newProject(project) {
        return '<section class="dth-card dth-empty">' + icon('users') +
            '<h2 class="dth-h2">' + e(t('dthNewTitle')) + '</h2>' +
            '<p>' + e(t('dthNewBody')) + '</p>' +
            '<button type="button" class="dth-primary" data-lf-action="open-cooperation">' + e(t('dthNewCta')) + '</button></section>' +
            '<section class="dth-card"><h2 class="dth-h2">' + e(t('dthHowAttract')) + '</h2><div class="dth-rows">' +
            '<div class="dth-row"><span>' + e(t('mgMutualFormat')) + '</span><strong>' + e(t('dthFmtMutual')) + '</strong></div>' +
            '<div class="dth-row"><span>Bridge</span><strong>' + e(t('dthFmtBridge')) + '</strong></div>' +
            '<div class="dth-row"><span>' + e(t('mgContractsFormat')) + '</span><strong>' + e(t('dthFmtContract')) + '</strong></div>' +
            '</div></section>' + renderExtensions(project, false);
    }

    function render(project, ctx) {
        const selectedId = Number(project.id || project.app_id);
        const widgets = ctx.widgets || [];
        const events = attentionEvents(project);
        const ready = dataReady(project);
        const configured = cooperationReady(project);
        const first = ctx.first || '';
        const title = '<div class="lf-between lf-overview-title"><h3>' + e(t('lfMyOverview')) +
            '</h3><button type="button" class="lf-link" data-lf-action="widgets" aria-expanded="' + !!ctx.editing + '">' +
            icon('sliders') + e(t(ctx.editing ? 'lfDone' : 'lfWidgets')) + '</button></div>' +
            (ctx.editing ? ctx.widgetSettings : '');

        const campaignsKnown = Array.isArray(project.live_campaign_rows);
        if (campaignsKnown && !configured && !(project.testers || []).length) {
            return first + title + '<div class="dth-workspace">' + newProject(project) + '</div>';
        }

        let status = '';
        if (!ready) {
            status = '<div class="dth-unknown">' + e(t('dthStatusUnknown')) + '</div>';
        } else if (!events.length) {
            status = '<div class="dth-calm"><span>' + icon('check') + ' ' + e(t('dthCalm')) + '</span></div>';
        }

        const blocks = {
            attention: () => events.length ? '<section class="dth-attention">' + events.map(ev =>
                '<article class="dth-event"><div class="dth-event-kicker is-' + ev.tone + '">' + e(ev.title) + '</div>' +
                '<p>' + e(ev.body) + '</p><div class="dth-event-actions">' +
                '<button type="button" class="dth-primary" data-lf-action="' + ev.action + '">' + e(ev.cta) + '</button>' +
                '</div></article>').join('') + '</section>' : '',
            pulse: () => dynamics(project),
            cooperation: () => {
                const main = mainRoute(project);
                const bridge = (project.live_campaign_rows || []).find(r => r.kind === 'closed_bridge');
                const brActive = !!(bridge && bridge.status === 'active');
                const mutualOn = !!(main && main.status === 'active');
                const contractsOn = !!(main && main.contracts_enabled);
                return '<section class="dth-card"><div class="lf-between"><button type="button" class="lf-link lf-widget-heading" data-lf-action="open-manage">' +
                    e(t('ovCooperation')) + '</button>' + icon('chev') + '</div><div class="dth-rows">' +
                    '<div class="dth-row"><span>Bridge</span><strong>' + e(bridge ? (brActive ? t('mgStatusBridgeOn') : t('mgStatusBridgeOff')) : '—') + '</strong></div>' +
                    '<div class="dth-row"><span>' + e(t('mgMutualFormat')) + '</span><strong>' + e(t(!main ? 'mgStatusDraft' : (mutualOn ? 'mgStatusOn' : 'mgStatusOff'))) + '</strong></div>' +
                    '<div class="dth-row"><span>' + e(t('mgContractsFormat')) + '</span><strong>' + e(t(contractsOn ? 'mgStatusOn' : 'mgStatusOff')) + '</strong></div>' +
                    (intakeStopped(project) ? '<div class="dth-row"><span>' + e(t('dthIntake')) + '</span><strong>' + e(t('dthIntakeStopped')) + '</strong></div>' : '') +
                    '</div></section>';
            },
            kpis: () => {
                const avgRet = project.live_metrics?.avg_retention_days;
                const pool = project.live_project_control?.pool_available;
                return '<section class="dth-card"><div class="dth-rows">' +
                    '<button type="button" class="dth-row" data-lf-action="pulse"><span>' + e(t('ovAvgRetention')) + '</span><strong>' +
                    (avgRet == null ? '—' : e(String(avgRet))) + '</strong></button>' +
                    '<button type="button" class="dth-row" data-lf-action="open-contracts"><span>' + e(t('lfPool')) + '</span><strong>' +
                    number(pool) + ' $BUST</strong></button></div></section>';
            },
            topic: () => renderTopic(project, selectedId),
            search: () => renderSearch(selectedId),
            extensions: () => renderExtensions(project, !!ctx.compactExtensions)
        };

        const attentionFirst = widgets.includes('attention') ? blocks.attention() : '';
        const rest = widgets.filter(key => key !== 'attention').map(key => blocks[key]?.() || '').join('');
        return first + title + '<div class="dth-workspace">' + status + attentionFirst +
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
