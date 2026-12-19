/* Phase-2 offer list, unified monochrome icon registry, 3-tier benchmark cards & reputation helpers.
 * The storefront owns feed and filter state. Unified 3-tab sheet owns terms, app info & owner profile. */
(function () {
    'use strict';
    const U = window.LiveMarketUI;
    const {t, e, n} = U;

    const paths = {
        search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4.5 4.5"/>',
        tune: '<path d="M4 6h16M7 12h10M10 18h4"/>',
        sort: '<path d="M3 7h12M3 12h9M3 17h6m10-9v11m0 0-3-3m3 3 3-3"/>',
        shield: '<path d="M12 22s7-3.2 7-9V5l-7-3-7 3v8c0 5.8 7 9 7 9Z"/>',
        karma: '<circle cx="12" cy="12" r="9"/><path d="M12 3a4.5 4.5 0 0 0 0 9 4.5 4.5 0 0 1 0 9"/>',
        clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v4.5l3 2"/>',
        profile: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1a7 7 0 0 1 14 0v1"/>',
        approval: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 10-4.5m2 3 2 2 4-5"/>',
        schedule: '<rect x="3" y="5" width="14" height="14" rx="2"/><path d="M7 3v4m6-4v4M3 9h14"/><circle cx="17" cy="17" r="4"/><path d="M17 15v2l1.4.9"/>',
        calendar: '<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 4v4m8-4v4M4 10h16"/>',
        link: '<path d="M10 13a4.5 4.5 0 0 0 6.8.5l1.8-1.8a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 11a4.5 4.5 0 0 0-6.8-.5l-1.8 1.8a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
        globe: '<circle cx="12" cy="12" r="9"/><path d="M3.5 12h17M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18"/>',
        reports: '<path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="3"/>',
        checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.4 2.4L16 9.2"/>',
        check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
        scenario: '<path d="m4 7 2 2 3-4m-5 10 2 2 3-4m3-6h8m-8 8h8"/>',
        projects: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
        bolt: '<path d="m13 2-8 11h6l-1 9 9-12h-6l1-8Z"/>',
        trophy: '<path d="M7 4h10v6a5 5 0 0 1-10 0V4ZM7 6H4v1.5A3.5 3.5 0 0 0 7 11m10-5h3v1.5A3.5 3.5 0 0 1 17 11m-5 4v5m-3.5 0h7"/>',
        app: '<rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="M10.5 17.5h3"/>',
        lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
        alertTriangle: '<path d="M10.3 3.9 2.4 18a1.9 1.9 0 0 0 1.7 2.8h15.8a1.9 1.9 0 0 0 1.7-2.8L13.7 3.9a1.9 1.9 0 0 0-3.4 0Z"/><path d="M12 9v4.5m0 3.5h.01"/>',
        exchange: '<path d="M7 16V4m0 0-3 3m3-3 3 3M17 8v12m0 0 3-3m-3 3-3-3"/>',
        diamond: '<path d="M6 4h12l4 5.5L12 21 2 9.5 6 4Z"/>',
        usersPlus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3.5"/><path d="M19 8v6m-3-3h6"/>',
        wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v14H5a2 2 0 0 1-2-2V7Z"/><path d="M18 9h2a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-2a2 2 0 0 1 0-6Z"/>',
        star: '<path d="m12 3 2.4 5.3L20 9.1l-4 3.9.9 5.7-4.9-2.6-4.9 2.6.9-5.7-4-3.9 5.6-.8Z"/>',
        spark: '<path d="m12 3 2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3Z"/>',
        info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5h.01"/>',
        chevronDown: '<path d="m6 9 6 6 6-6"/>',
        chevronRight: '<path d="m9 6 6 6-6 6"/>',
        close: '<path d="M18 6 6 18M6 6l12 12"/>',
        refresh: '<path d="M21 12a9 9 0 1 1-3.2-6.8"/><path d="M21 3v6h-6"/>',
        externalLink: '<path d="M14 4h6v6m0-6-9 9M10 6H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>',
        send: '<path d="m22 2-7 20-4-9-9-4 20-7Z"/>',
        back: '<path d="m15 6-6 6 6 6"/>',
        layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
        bridge: '<path d="M4 15h16M7 15v4m10-4v4M6 15a6 6 0 0 1 12 0"/>',
        dollar: '<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
        mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'
    };

    const icon = (name, size) => {
        const s = size || 16;
        return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[name] || '') + '</svg>';
    };

    const sourceKey = (source) => ({link: 'mwLink', web: 'mwWeb', keywords: 'mwKeywords'}[source] || 'mwLink');
    const days = (offer) => [Number(offer.min_days || offer.duration_days || 14), Number(offer.max_days || offer.duration_days || 14)];
    const sources = (offer) => offer.allowed_sources || [offer.source || 'link'];
    const range = (offer, key) => Number(offer[key] || offer.duration_days || 14);
    const usable = (offer) => offer.available !== false && (offer.ready || offer.request_queue || offer.instant_install || offer.schemaVersion === 6);
    const phase = (row) => row._kind === 'live' ? 'live' : 'closed';

    const pluralRu = new Intl.PluralRules('ru');
    function amount(value, en, ru) {
        return n(value, 0) + ' ' + (window.lang === 'ru' ? (ru[pluralRu.select(value)] || ru.other) : (value === 1 ? en[0] : en[1]));
    }
    const dayLabel = (value) => amount(value, ['day', 'days'], {one: 'день', few: 'дня', many: 'дней', other: 'дня'});
    const reportLabel = (value) => amount(value, ['report', 'reports'], {one: 'отчёт', few: 'отчёта', many: 'отчётов', other: 'отчёта'});
    const stepLabel = (value) => amount(value, ['step', 'steps'], {one: 'шаг', few: 'шага', many: 'шагов', other: 'шага'});
    const campaignLabel = (value) => amount(value, ['campaign', 'campaigns'], {one: 'кампания', few: 'кампании', many: 'кампаний', other: 'кампании'});
    const ratingCountLabel = (value) => amount(value, [t('mwRatingsWordOne'), t('mwRatingsWordMany')], {one: t('mwRatingsWordOne'), few: t('mwRatingsWordFew'), many: t('mwRatingsWordMany'), other: t('mwRatingsWordFew')});
    const sourceCountLabel = (count) => window.lang === 'ru'
        ? amount(count, ['method', 'methods'], {one: 'способ', few: 'способа', many: 'способов', other: 'способа'})
        : amount(count, ['method', 'methods'], {});

    function matching(offer, view, mode) {
        if ((offer.offer_type === 'contract') !== (mode === 'contracts')) return false;
        const style = offer.review_mode || 'off';
        const [low, high] = days(offer);
        let reportLow = Number(offer.control_day_min || offer.control_day_count || 3);
        let reportHigh = Number(offer.control_day_max || reportLow);
        const retention = offer.retention || {};
        if (view.kd && view.term && view.term !== '28+' && window.LiveCampaignDraft && ['count', 'interval'].includes(retention.checkpoint_mode)) {
            reportLow = reportHigh = LiveCampaignDraft.checkpoints(
                Number(view.term),
                retention.checkpoint_count,
                retention.checkpoint_mode === 'interval' ? retention.checkpoint_interval : null
            ).length;
        }
        return (!view.country || !offer.country || offer.country === view.country) &&
            (!view.source || sources(offer).includes(view.source)) &&
            (!view.term || (view.term === '28+' ? high >= 28 : Number(view.term) >= low && Number(view.term) <= high)) &&
            (!view.kd || (view.kd === 'light' ? reportLow <= 2 : reportHigh >= 3 && reportLow <= 5)) &&
            (!view.scenario || !!(offer.scenario_enabled || offer.activity?.enabled) &&
                (!view.source || !offer.scenario_sources || offer.scenario_sources.includes(view.source))) &&
            (!view.instant || offer.instant_install) &&
            (!view.reviews || (view.reviews === 'not_required' ? style !== 'required' :
                !!offer.reviews_available && (view.reviews !== 'required' || style === 'required')));
    }

    function combinations(offer, projects, view) {
        const own = [];
        for (const project of projects) {
            if (project.phase !== 'live') {
                if (offer.impression?.mode !== 'mutual') {
                    own.push({project, low: range(offer, 'min_days'), high: range(offer, 'max_days'), sources: sources(offer)});
                }
                continue;
            }
            if (offer.kind === 'closed_bridge') continue;
            for (const peer of (project.offers || [])) {
                if (peer.offer_type === 'contract' || peer.kind === 'closed_bridge' || peer.available === false) continue;
                const low = Math.max(range(offer, 'min_days'), range(peer, 'min_days'));
                const high = Math.min(range(offer, 'max_days'), range(peer, 'max_days'));
                const common = sources(offer).filter((source) => sources(peer).includes(source) && (!view.source || source === view.source));
                if (low > high || !common.length || (offer.impression?.mode === 'mutual') !== (peer.impression?.mode === 'mutual')) continue;
                if (!!offer.scenario_enabled !== !!peer.scenario_enabled || (offer.review_mode === 'required') !== (peer.review_mode === 'required')) continue;
                if (view.term && (view.term === '28+' ? high < 28 : Number(view.term) < low || Number(view.term) > high)) continue;
                own.push({project, low, high, sources: common});
            }
        }
        return own;
    }

    function recommendation(row, offers, context) {
        const {view, mode, projects} = context;
        const list = offers.filter((offer) => matching(offer, view, mode)).sort((a, b) =>
            Number(!!b.route_priority) - Number(!!a.route_priority) ||
            Number(!!b.preferred_track) - Number(!!a.preferred_track) || Number(a.campaign_id || 0) - Number(b.campaign_id || 0));
        if (!list.length) return null;
        const candidates = list.filter(usable).map((offer) => {
            const compatible = phase(row) === 'live' && mode !== 'contracts' ? combinations(offer, projects, view) : [];
            return {offer, compatible};
        });
        const bridge = context.projectSelected && projects[0]?.phase !== 'live'
            ? candidates.find((entry) => entry.offer.kind === 'closed_bridge' && entry.compatible.length) : null;
        const selected = bridge || candidates.find((entry) => entry.offer.kind !== 'closed_bridge' && entry.compatible.length) ||
            candidates.find((entry) => entry.offer.kind !== 'closed_bridge') ||
            candidates[0] || {offer: list[0], compatible: []};
        const offer = selected.offer, pair = selected.compatible[0], availableSources = pair?.sources || sources(offer);
        const low = pair?.low || range(offer, 'min_days'), high = pair?.high || range(offer, 'max_days');
        const desired = view.term ? (view.term === '28+' ? Math.max(28, low) : Number(view.term)) : Number(offer.preferred_track?.days || offer.duration_days || low);
        const source = view.source || (availableSources.includes(offer.preferred_track?.source) ? offer.preferred_track.source : availableSources[0]);
        const selectedDays = Math.max(low, Math.min(high, desired));
        const retention = offer.retention || {};
        const recalculated = window.LiveCampaignDraft && ['count', 'interval'].includes(retention.checkpoint_mode) ?
            LiveCampaignDraft.checkpoints(selectedDays, retention.checkpoint_count, retention.checkpoint_mode === 'interval' ? retention.checkpoint_interval : null).length : null;
        const count = recalculated ?? offer.control_day_count ?? offer.control_day_min;

        function termsSignature(entry, compatible) {
            const route = entry.offer, activity = route.activity || {};
            return JSON.stringify([
                compatible?.low ?? range(route, 'min_days'), compatible?.high ?? range(route, 'max_days'),
                [...(compatible?.sources || sources(route))].sort(),
                route.web_mode || '', route.country || '', !!(route.scenario_enabled || activity.enabled),
                activity.title || '', activity.steps || [], activity.proof_mode || '', activity.open_day || null,
                activity.iterations_count || 1, activity.iterations_interval_days || 0, activity.owner_bonus_bust || 0,
                route.impression || null, route.control_day_min ?? route.control_day_count,
                route.control_day_max ?? route.control_day_count
            ]);
        }

        const comparable = candidates.filter((entry) => mode === 'contracts' ||
            entry.compatible.some((item) => item.project.id === pair?.project.id));
        const distinctTerms = new Set(comparable.map((entry) => termsSignature(entry,
            entry.compatible.find((item) => item.project.id === pair?.project.id))));
        const flexible = mode === 'contracts'
            ? distinctTerms.size > 1 || low < high || availableSources.length > 1
            : phase(row) === 'live' && !!pair && (low < high || availableSources.length > 1 || distinctTerms.size > 1);
        const inspectRoute = phase(row) === 'live' && candidates.some(({offer: route}) =>
            route.kind !== 'closed_bridge' && (range(route, 'min_days') < range(route, 'max_days') ||
                sources(route).length > 1 || route.scenario_enabled || route.activity?.enabled));
        return {offer, campaign: offer.campaign_id, pair, source, days: selectedDays, count, flexible, inspectRoute, candidates, offers: list, projectSelected: context.projectSelected};
    }

    let sprint = {actor: '', expires: 0, pending: false, ranks: new Map()};
    function loadSprint(onUpdate) {
        const actor = U.auth();
        if (sprint.actor !== actor) sprint = {actor, expires: 0, pending: false, ranks: new Map()};
        if (!actor || sprint.pending || Date.now() < sprint.expires || typeof window.fetchContributionCurrent !== 'function') return;
        const current = sprint;
        current.pending = true;
        Promise.resolve().then(() => window.fetchContributionCurrent()).then((response) => {
            if (current !== sprint || actor !== U.auth() || response?.status !== 'success') return;
            current.ranks = new Map((response.leaderboard || []).map((row, index) =>
                [String(row.user_id), Number(row.rank ?? row.position ?? index + 1)]).filter(([, rank]) => rank > 0 && rank <= 10));
            onUpdate?.();
        }).catch(() => {}).finally(() => { current.pending = false; current.expires = Date.now() + 60000; });
    }

    function sprintRank(userId) {
        return sprint.ranks.get(String(userId)) || 0;
    }

    function reputation(owner, contract, key) {
        const known = (value) => value != null && value !== '' && Number.isFinite(Number(value));
        const trustScore = owner.trust && known(owner.trust.score) ? Number(owner.trust.score) : null;
        const rel = trustScore != null ? trustScore : owner.reliability_index;
        const rank = Number(owner.sprint_rank || owner.trust?.sprint_rank || sprintRank(owner.user_id) || 0);
        const value = known(rel) ? n(rel, 0) + '%' : t('mwNew');
        const label = t('mwTrustLabel');
        return '<button type="button" class="mw-trust-pill" data-mw-open-tab="owner" data-mw-key="' + e(key) + '" aria-label="' + e(label + ' · ' + value) + '">' +
            '<span class="mw-trust-top">' + icon('shield', 12) + '<b>' + e(value) + '</b></span>' +
            '<span class="mw-trust-sub">' + (rank ? '<i class="mw-sprint-tag">#' + e(rank) + '</i>' : '') + '<span>' + e(label) + '</span></span>' +
            '</button>';
    }

    function showReputation(owner, breakdown) {
        const user = String(owner.username || '').replace(/^@+/, '');
        const rank = sprintRank(owner.user_id);
        const metric = (value, suffix) => value == null ? t('mwUnknown') : n(value) + (suffix || '');
        U.sheet(t('mwReputation'), '<div class="mw-rep-sheet">' +
            (owner.full_name || user ? '<strong>' + e(owner.full_name || '@' + user) + '</strong>' + (owner.full_name && user ? '<small>@' + e(user) + '</small>' : '') : '') +
            '<dl><div><dt>' + e(t('mkReliability')) + '</dt><dd>' + e(metric(owner.reliability_index, '%')) + '</dd></div><div><dt>' +
            e(t('mkKarmaFilter')) + '</dt><dd>' + e(metric(owner.karma)) + '</dd></div><div><dt>' + e(t('mkContributionFilter')) + '</dt><dd>' +
            e(metric(owner.contribution_score)) + '</dd></div>' + (rank ? '<div><dt>' + e(t('mwSprint')) + '</dt><dd>#' + e(rank) + '</dd></div>' : '') + '</dl>' +
            breakdown + (/^[A-Za-z0-9_]{1,32}$/.test(user) ? '<a class="lm-action" href="https://t.me/' + e(user) + '" target="_blank" rel="noopener noreferrer">' + e(t('mwProfile')) + ' ↗</a>' : '') + '</div>',
            {presentation: 'dialog', className: 'mwx-app-sheet'});
    }

    function accessModeForRow(row) {
        var mode = String(row.access_issue_mode || '');
        if (mode) return mode;
        if (String(row.test_mode || '').toLowerCase() === 'email_list') return 'email_list';
        var group = String(row.google_group_url || '').trim().replace(/\/$/, '');
        return group && group !== 'https://groups.google.com/g/google-play-dev-test' ? 'custom_google_group' : 'google_group';
    }

    function botContactDot(row) {
        if (row.owner_bot_unreachable !== true) return '';
        return '<button type="button" class="market-bot-contact-dot" data-mk-bot aria-label="' + e(t('marketBotUnreachableHint')) + '" title="' + e(t('marketBotUnreachableHint')) + '"><span aria-hidden="true"></span></button>';
    }

    function accessIssueRow(row, owner) {
        if (!row.has_access_issue) {
            if (row.blocked_by_me || row.blocked_by_owner) {
                return '<div class="mw-access-row"><button type="button" class="mw-block-chip" data-mk-block="' + (row.blocked_by_me ? 'me' : 'owner') + '">' + icon('lock', 12) + '<span>' + e(t('mwBlockedUserBadge')) + '</span></button></div>';
            }
            return '';
        }
        const paidIssue = String(row.access_issue_kind || '') === 'paid_license_misconfigured';
        const isOwn = !!(row.own || row.is_own_project);
        const username = String(row.owner_username || owner.username || '').replace(/^@+/, '');
        const mode = paidIssue ? 'paid_license' : accessModeForRow(row);
        const label = t(paidIssue ? 'paidSetupIssueBadge' : 'accessIssueBadge');
        return '<div class="mw-access-row">' +
            '<button type="button" class="market-access-issue-chip" data-mk-access data-app="' + e(Number(row.app_id || row.id || 0)) + '" data-own="' + (isOwn ? '1' : '0') + '" data-user="' + e(username) + '" data-mode="' + e(mode) + '">' +
            icon(paidIssue ? 'alertTriangle' : 'lock', 12) + '<span>' + e(label) + '</span></button>' +
            (!isOwn ? '<span class="mw-access-hint">' + e(t('mwAccessPausedTag')) + '</span>' : '') +
            '</div>';
    }

    function statusChipHtml(activityObj) {
        if (!activityObj || !activityObj.hours_ago) {
            return '<span class="mw-online is-' + e(activityObj?.status || 'unknown') + '"><i aria-hidden="true"></i><span>' + e(activityObj?.text || t('mkUnknownActivity')) + '</span></span>';
        }
        return '<span class="mw-online is-' + e(activityObj.status) + '"><i aria-hidden="true"></i><span>' + e(activityObj.text) + '</span></span>';
    }

    function activityModel(row) {
        var a = row.owner_activity, stamp = row.last_seen_at || row.last_owner_activity;
        if (!a && stamp) {
            var hours = Math.max(0, (Date.now() - Date.parse(stamp)) / 3600000);
            if (Number.isFinite(hours)) a = {status: hours < 5 ? 'online' : hours < 24 ? 'today' : hours < 48 ? 'yesterday' : 'away', hours_ago: hours};
        }
        if (!a || a.hours_ago == null) return {status: 'unknown', text: t('mkUnknownActivity')};
        var text = t(a.status === 'online' ? 'mkOnline' : a.status === 'yesterday' ? 'mkYesterday' : a.status === 'away' ? 'mkDaysAgo' : 'mkHoursShort', {
            n: Math.max(1, Math.floor(a.hours_ago / (a.status === 'away' ? 24 : 1)))
        });
        return {status: a.status, text: text};
    }

    function offerRestriction(offer) {
        if (offer.available !== false) return '';
        const reason = offer.disabled_reason;
        if (reason === 'growth_quota_insufficient') return t('growthQuotaLow');
        if (reason === 'scenario_capacity_reached') return t('lrScenarioFull');
        if (reason === 'campaign_reliability_mismatch' && offer.required_reliability != null) {
            return offer.viewer_reliability == null
                ? t('mwReliabilityNoHistory', {required:n(offer.required_reliability, 1)})
                : t('mwReliabilityRequirement', {current:n(offer.viewer_reliability, 1), required:n(offer.required_reliability, 1)});
        }
        const keys = [offer.offer_type === 'contract' ? 'ctErr_' + reason : '', 'ldErr_' + reason];
        for (const key of keys) {
            if (key && t(key) !== key) return t(key);
        }
        return t('ctUnavailable');
    }

    function appCard(row, model, context) {
        const {mode, owner} = context;
        const contract = mode === 'contracts', live = phase(row) === 'live';
        const o = model.offer, p = row.passport || {}, url = row.icon_url || p.icon_url;
        const trust = reputation(owner, contract, row._key), scenario = o.activity?.enabled ? o.activity : null;
        const steps = scenario?.steps || [];
        const hasScenario = (scenario || o.scenario_enabled) && (!o.scenario_sources || o.scenario_sources.includes(model.source));
        const listed = model.offers || model.candidates.map(({offer}) => offer);
        const liveOffers = listed.filter((offer) => offer.kind !== 'closed_bridge');
        const bridgeSelected = model.projectSelected && o.kind === 'closed_bridge' && model.pair;
        const applicable = bridgeSelected ? [o] : live && liveOffers.length ? liveOffers : listed;

        const intervals = applicable.map((offer) => [range(offer, 'min_days'), range(offer, 'max_days')]).sort((a, b) => a[0] - b[0]);
        const merged = [];
        intervals.forEach(([low, high]) => {
            const last = merged[merged.length - 1];
            if (last && low <= last[1] + 1) last[1] = Math.max(last[1], high);
            else merged.push([low, high]);
        });
        const termMain = live && merged.length
            ? merged.map(([low, high]) => (low === high ? String(low) : low + '–' + high)).join(' · ')
            : String(model.days);
        const termUnit = window.lang === 'ru' ? 'дн.' : 'd';
        const prefDay = Number(o.preferred_track?.days || 0);
        const isFixedTerm = live && merged.length === 1 && merged[0][0] === merged[0][1];
        const termFoot = live
            ? (isFixedTerm ? t('mwFixedTermShort') : prefDay > 0 ? t('mwOptTerm', {n: prefDay}) : t('mwScheduleShort'))
            : t('mwDailyShort');

        const availableSources = new Set(applicable.flatMap(sources));
        const reportCounts = applicable.flatMap((offer) =>
            [offer.control_day_min ?? offer.control_day_count, offer.control_day_max ?? offer.control_day_count]
                .filter((value) => value != null).map(Number).filter(Number.isFinite));
        const reportRange = reportCounts.length ? [Math.min(...reportCounts), Math.max(...reportCounts)] : null;
        const reportVal = reportRange && reportRange[0] !== reportRange[1]
            ? reportRange[0] + '–' + reportRange[1]
            : String(reportRange ? reportRange[0] : (model.count != null ? Number(model.count) : 5));
        const reportUnit = live ? (window.lang === 'ru' ? 'КД' : 'CP') : (window.lang === 'ru' ? 'отч.' : 'rep.');
        const reportFoot = live ? t('mwScheduleShort') : t('mwStandardShort');

        const occupied = Number(row.mutual_testers_count ?? row.mutual_count ?? row.current_testers ?? 0);
        const cap = Number(row.limit_mutual ?? 12);
        const pct = cap > 0 ? Math.max(0, Math.min(100, Math.round((occupied / cap) * 100))) : 0;

        const srcOrder = ['link', 'web', 'keywords'];
        const sortedSources = Array.from(availableSources).sort((a, b) => srcOrder.indexOf(a) - srcOrder.indexOf(b));
        const srcNames = sortedSources.map((s) => t(sourceKey(s)));
        const sourceSlashLine = srcNames.join(' / ');
        const hasBridge = live && !contract && model.candidates.some(({offer}) => offer.kind === 'closed_bridge' || offer.closed_test_compatible);
        const anyScenario = hasScenario || listed.some((offer) => offer.scenario_enabled || offer.activity?.enabled);

        // Layer 3: Strictly secondary options in chips (no duplication with Install / Scenario / Bridge base rows)
        const chips = [];
        let hiddenExtras = 0;

        if (live) {
            if (contract && anyScenario) {
                const scParts = [t('mwScenario')];
                if (hasScenario && steps.length) scParts.push(stepLabel(steps.length));
                else if (hasScenario && scenario?.proof_mode === 'video') scParts.push(t('mwVideo'));
                chips.push({cls: 'is-scenario', icon: 'scenario', text: scParts.join(' · ')});
            }
            if (applicable.some((offer) => offer.impression?.mode === 'mutual' || offer.review_mode === 'required')) {
                chips.push({cls: 'is-impression', icon: 'spark', text: t('mwMutualImpressionBadge')});
            }
            if (Number(row.min_android_version) > 0) {
                chips.push({cls: '', icon: 'app', text: 'Android ' + Number(row.min_android_version) + '+'});
            }
            if (row.target_lang && String(row.target_lang).toUpperCase() !== 'ALL') hiddenExtras += 1;
            if (row.is_paid_app || String(row.app_type || '').toLowerCase() === 'paid') hiddenExtras += 1;
            if (row.instructions && String(row.instructions).trim()) hiddenExtras += 1;
        } else {
            if (String(row.test_mode || '').toLowerCase() === 'email_list') {
                chips.push({cls: 'is-method', icon: 'mail', text: t('mwClosedEmailMode')});
            }
            if (row.request_reviews) {
                chips.push({cls: 'is-impression', icon: 'star', text: t('mwReviewVoluntaryChip')});
            }
            if (row.extra_reports_enabled && Number(row.extra_reports_reward) > 0) {
                chips.push({cls: 'is-extra', icon: 'reports', text: t('mwClosedExtraReportsChip', {n: n(row.extra_reports_reward, 0)})});
            }
            if (Number(row.min_android_version) > 0) {
                chips.push({cls: '', icon: 'app', text: 'Android ' + Number(row.min_android_version) + '+'});
            }
            if (row.target_lang && String(row.target_lang).toUpperCase() !== 'ALL') hiddenExtras += 1;
            if (row.is_paid_app || String(row.app_type || '').toLowerCase() === 'paid') hiddenExtras += 1;
            if (row.instructions && String(row.instructions).trim()) hiddenExtras += 1;
        }
        const geo = Array.from(new Set(applicable.map((offer) => offer.country).filter(Boolean))).join(', ');
        if (geo) chips.push({cls: '', icon: 'globe', text: geo});

        const bounty = Number(o.reward_bust || 0);
        const estimated = !live && contract && typeof window.getContractPossibleTotalReward === 'function'
            ? Number(window.getContractPossibleTotalReward(bounty)?.total || bounty) : bounty;

        let wellBody = '';
        if (contract) {
            const rMin = o.reward_min || bounty;
            const rMax = o.reward_max;
            const heroAmount = live
                ? (rMax && rMax !== rMin ? n(rMin, 0) + '–' + n(rMax, 0) : n(rMin, 0))
                : ((estimated > bounty ? '≈ ' : '') + n(estimated || bounty, 0));
            const subLine = live
                ? (termMain + ' ' + termUnit + (sourceSlashLine ? ' · ' + sourceSlashLine : ''))
                : (estimated > bounty ? t('mwBountyBreakdown', {owner: n(bounty, 0), grant: n(estimated - bounty, 0)}) : t('mwDailyShort'));
            const minDays = Number(o.min_days || o.duration_days || 14);
            const guardTag = live && minDays >= 3
                ? '<span class="mw-mini-tag is-guard">' + icon('shield', 11) + '<span>' + e(t('mwStartGuardShort')) + '</span></span>'
                : '';
            const countTag = live
                ? '<span class="mw-mini-tag">' + e(reportVal + ' ' + reportUnit) + '</span>'
                : (cap > 0 ? '<span class="mw-mini-tag">' + e(t('mwRecruitShort') + ' ' + occupied + '/' + cap) + '</span>' : '');
            wellBody = '<div class="mw-contract-well">' +
                '<div class="mw-reward-hero"><span class="mw-kpi-eyebrow">' + e(t('mwRewardTrackEyebrow')) + '</span>' +
                '<strong class="mw-reward-num">' + e(heroAmount) + ' $BUST</strong>' +
                '<span class="mw-reward-sub">' + e(subLine) + '</span></div>' +
                '<div class="mw-reward-tags">' + guardTag + countTag + '</div></div>';
        } else if (live) {
            const baseRows = [];
            const prioritySrc = o.preferred_track?.source && sortedSources.includes(o.preferred_track.source)
                ? o.preferred_track.source
                : (sortedSources.includes(o.source) ? o.source : sortedSources[0] || 'link');
            const installIcon = prioritySrc === 'keywords' ? 'search' : prioritySrc === 'web' ? 'globe' : 'link';
            const altSourceCount = Math.max(0, sortedSources.length - 1);
            const hasExtraSources = sortedSources.length > 1;
            const installInteractive = hasExtraSources ? ' data-mw-terms="' + e(row._key) + '" role="button" tabindex="0"' : '';
            baseRows.push(
                '<div class="mw-base-row is-install' + (hasExtraSources ? ' is-clickable' : '') + '"' + installInteractive + '>' +
                '<span class="mw-base-key">' + icon(installIcon, 13) + '<span>' + e(t('mwBaseInstall')) + '</span></span>' +
                '<span class="mw-base-val"><span>' + e(t(sourceKey(prioritySrc))) + '</span>' +
                (altSourceCount > 0 ? '<span class="mw-alt-count">+' + e(altSourceCount) + '</span>' : '') + '</span></div>'
            );
            if (anyScenario) {
                const scMeta = [];
                if (hasScenario && scenario?.title) scMeta.push(scenario.title);
                if (hasScenario && steps.length) scMeta.push(stepLabel(steps.length));
                if (hasScenario && scenario?.proof_mode === 'video') scMeta.push(t('mwVideo'));
                const scText = scMeta.length ? scMeta.join(' · ') : t('mwScenarioAvailable');
                const scBonus = hasScenario && Number(scenario?.owner_bonus_bust) > 0
                    ? '<span class="mw-base-bonus">+' + e(n(scenario.owner_bonus_bust, 0)) + ' $BUST</span>'
                    : '';
                const scenarioRoutesCount = new Set(liveOffers.filter((offer) => offer.scenario_enabled || offer.activity?.enabled).map((offer) => offer.campaign_id)).size;
                const altScenarioCount = Math.max(0, scenarioRoutesCount - 1);
                const scenarioInteractive = scenarioRoutesCount > 1 ? ' data-mw-terms="' + e(row._key) + '" role="button" tabindex="0"' : '';
                baseRows.push(
                    '<div class="mw-base-row is-scenario' + (scenarioRoutesCount > 1 ? ' is-clickable' : '') + '"' + scenarioInteractive + '>' +
                    '<span class="mw-base-key">' + icon('scenario', 13) + '<span>' + e(t('mwBaseScenario')) + '</span></span>' +
                    '<span class="mw-base-val"><span>' + e(scText) + '</span>' + scBonus +
                    (altScenarioCount > 0 ? '<span class="mw-alt-count">+' + e(altScenarioCount) + '</span>' : '') + '</span></div>'
                );
            }
            const bridgeKpiCol = hasBridge
                ? '<div class="mw-kpi-cell is-bridge" data-mw-bridge>' +
                  '<span class="mw-kpi-eyebrow">' + e(t('mwBridgeKpiEyebrow')) + '</span>' +
                  '<div class="mw-kpi-val is-text">' + icon('bridge', 13) + '<span>' + e(t('mwBridgeKpiVal')) + '</span></div>' +
                  '<span class="mw-kpi-foot">' + e(t('mwBridgeKpiFoot')) + '</span></div>'
                : '';
            wellBody = '<div class="mw-kpi-grid ' + (hasBridge ? 'is-three-col' : 'is-two-col') + '">' +
                '<div class="mw-kpi-cell"><span class="mw-kpi-eyebrow">' + e(t('mwDurationLabel').split(' ')[0]) + '</span>' +
                '<div class="mw-kpi-val">' + e(termMain) + '<small>' + e(termUnit) + '</small></div>' +
                '<span class="mw-kpi-foot">' + e(termFoot) + '</span></div>' +
                '<div class="mw-kpi-cell"><span class="mw-kpi-eyebrow">' + e(t('mwReportsLabel')) + '</span>' +
                '<div class="mw-kpi-val">' + e(reportVal) + '<small>' + e(reportUnit) + '</small></div>' +
                '<span class="mw-kpi-foot">' + e(reportFoot) + '</span></div>' +
                bridgeKpiCol + '</div>' +
                '<div class="mw-base-rows">' + baseRows.join('') + '</div>';
        } else {
            const col3 = '<div class="mw-kpi-cell"><span class="mw-kpi-eyebrow">' + e(t('mwRecruitShort')) + '</span>' +
                '<div class="mw-kpi-val">' + e(occupied) + '<small>/' + e(cap) + '</small></div>' +
                '<div class="mw-micro-bar" aria-label="' + e(t('mwRecruit')) + '"><i style="width:' + pct + '%"></i></div></div>';
            wellBody = '<div class="mw-kpi-grid">' +
                '<div class="mw-kpi-cell"><span class="mw-kpi-eyebrow">' + e(t('mwDurationLabel').split(' ')[0]) + '</span>' +
                '<div class="mw-kpi-val">' + e(termMain) + '<small>' + e(termUnit) + '</small></div>' +
                '<span class="mw-kpi-foot">' + e(termFoot) + '</span></div>' +
                '<div class="mw-kpi-cell"><span class="mw-kpi-eyebrow">' + e(t('mwReportsLabel')) + '</span>' +
                '<div class="mw-kpi-val">' + e(reportVal) + '<small>' + e(reportUnit) + '</small></div>' +
                '<span class="mw-kpi-foot">' + e(reportFoot) + '</span></div>' +
                col3 + '</div>';
        }

        const maxVisibleChips = 3;
        const visibleChips = chips.slice(0, maxVisibleChips);
        const overflowCount = Math.max(0, chips.length - maxVisibleChips) + hiddenExtras;
        const moreChipHtml = overflowCount > 0
            ? '<button type="button" class="mw-feat-chip mw-more-chip" data-mw-terms="' + e(row._key) + '">' + e(t('mwMoreInTerms', {n: overflowCount})) + '</button>'
            : '';
        const featFooter = (visibleChips.length || moreChipHtml)
            ? '<div class="mw-well-footer">' + visibleChips.map((c) =>
                '<span class="mw-feat-chip ' + c.cls + '">' + icon(c.icon, 12) + '<span>' + (c.html || e(c.text)) + '</span></span>'
              ).join('') + moreChipHtml + '</div>'
            : '';

        const instant = live ? !contract && o.instant_install && o.impression?.mode !== 'mutual' && o.review_mode !== 'required' : o.instant_install === true;
        const scheduled = live && o.scheduled_cooldown;
        const action = contract ? 'mwTakeContract' : instant ? 'mwJoin' : 'mwPropose';
        const canAct = usable(o) && (contract || context.projects.length) && context.available;
        const restriction = live ? offerRestriction(o) : '';
        const statuses = !contract && canAct ? [...(instant ? ['auto'] : []), ...(scheduled ? ['schedule'] : [])] : [];
        const statusIcons = {auto: 'bolt', approval: 'approval', schedule: 'schedule', queue: 'clock'};
        const statusKeys = {auto: 'mwAuto', approval: 'mwByApproval', schedule: 'mwSchedule', queue: 'mwQueueStatus'};
        const statusNames = statuses.map((key) => t(statusKeys[key])).join(' · ');

        const closedProt = !live ? Math.max(0, Number(row.purchased_protection_days || 0)) : 0;
        const closedSynced = !live && Boolean(row.last_sync_date) && Number(row.google_sync_day) >= 1;
        const closedSyncDay = closedSynced ? Number(row.google_sync_day) : 0;
        const iconBadgeHtml = live
            ? '<small class="mw-icon-badge is-live">' + e(row.scoring?.tier ? 'T' + row.scoring.tier : 'Live') + '</small>'
            : (closedProt > 0
                ? '<small class="mw-icon-badge is-prot">+' + e(closedProt) + icon('shield', 9) + '</small>'
                : closedSynced
                    ? '<small class="mw-icon-badge is-sync">D' + e(closedSyncDay) + '</small>'
                    : '');
        const actObj = activityModel(row);
        const appName = row.name || p.title || t('lmProject');

        let actionsHtml = '';
        if (row.has_access_issue && !row.own && !row.is_own_project) {
            const paidIssue = String(row.access_issue_kind || '') === 'paid_license_misconfigured';
            const username = String(row.owner_username || owner.username || '').replace(/^@+/, '');
            const accMode = paidIssue ? 'paid_license' : accessModeForRow(row);
            actionsHtml = '<div class="mw-actions is-single"><button type="button" class="mw-btn-access-help" data-mk-access data-app="' + e(Number(row.app_id || row.id || 0)) + '" data-own="0" data-user="' + e(username) + '" data-mode="' + e(accMode) + '">' +
                icon(paidIssue ? 'alertTriangle' : 'lock', 14) + '<span>' + e(t('mwAccessHelpShort')) + '</span></button></div>';
        } else {
            const termsBtn = '<button type="button" class="lm-action mw-btn-terms" data-mw-terms="' + e(row._key) + '">' + e(t('mwTerms')) + '</button>';
            const ctaBtn = canAct
                ? (statuses.length
                    ? '<div class="mw-split-action' + (contract ? ' is-contract' : '') + '">' +
                      '<button type="button" class="mw-split-info" data-mw-status="' + e(statuses.join(',')) + '" aria-label="' + e(statusNames) + '" title="' + e(statusNames) + '">' +
                      statuses.map((key) => icon(statusIcons[key], 14)).join('') + '</button>' +
                      '<button type="button" class="lm-action lm-action-primary" data-mw-confirm="' + e(row._key) + '">' + e(t(action)) + '</button></div>'
                    : '<button type="button" class="lm-action lm-action-primary' + (contract ? ' is-contract' : '') + '" data-mw-confirm="' + e(row._key) + '">' + e(t(action)) + '</button>')
                : '';
            actionsHtml = '<div class="mw-actions' + (!ctaBtn ? ' is-single' : '') + '">' + termsBtn + ctaBtn + '</div>';
        }

        return '<article class="mw-card' + (row.has_access_issue ? ' is-access-issue' : '') + (contract ? ' is-contract' : '') + '" data-mw-card="' + e(row._key) + '">' +
            '<header class="mw-card-header">' +
            '<div role="button" tabindex="0" class="mw-card-ident-hit" data-mw-open-tab="overview" data-mw-key="' + e(row._key) + '">' +
            '<span class="mw-app-icon">' +
            (/^https:\/\//i.test(url || '') ? '<img src="' + e(url) + '" loading="lazy" alt="" referrerpolicy="no-referrer">' : icon('app', 22)) +
            iconBadgeHtml + '</span>' +
            '<span class="mw-identity"><strong class="notranslate" title="' + e(appName) + '">' + e(appName) + '</strong>' +
            '<span class="mw-subline">' + statusChipHtml(actObj) + botContactDot(row) +
            '<i class="mw-sub-sep" aria-hidden="true">·</i><span>' + e(live ? t('mwLiveBadge') : t('mwClosedTestShort')) + '</span>' +
            '</span></span></div>' +
            trust + '</header>' +
            accessIssueRow(row, owner) +
            '<div class="mw-kpi-well">' + wellBody + featFooter + '</div>' +
            (restriction ? '<small class="lm-caption">' + e(restriction) + '</small>' : '') + actionsHtml + '</article>';
    }

    function compactCard(row, context) {
        const owner = context?.owner || {};
        const p = row.passport || {}, url = row.icon_url || p.icon_url;
        const live = row._kind === 'live' || String(row.phase || '').toLowerCase() === 'live';
        const isIsolated = row._kind === 'isolated';
        const isReturn = row._kind === 'returns';
        const actObj = activityModel(row);
        const appName = row.name || p.title || row.package_name || t('lmProject');
        const subBadge = isIsolated
            ? t(row.visibility_mode === 'hidden_from_showcase' ? 'mutualHiddenMode' : 'mutualIsolationMode')
            : isReturn ? t('mutualReturnsSectionTitle')
            : live ? (row.scoring?.tier ? 'Tier ' + row.scoring.tier : 'Live')
            : t('mwClosedTestShort');
        const closedProt = !live ? Math.max(0, Number(row.purchased_protection_days || 0)) : 0;
        const closedSynced = !live && Boolean(row.last_sync_date) && Number(row.google_sync_day) >= 1;
        const closedSyncDay = closedSynced ? Number(row.google_sync_day) : 0;
        const iconBadgeHtml = live
            ? '<small class="mw-icon-badge is-live">' + e(row.scoring?.tier ? 'T' + row.scoring.tier : 'Live') + '</small>'
            : (closedProt > 0
                ? '<small class="mw-icon-badge is-prot">+' + e(closedProt) + icon('shield', 9) + '</small>'
                : closedSynced
                    ? '<small class="mw-icon-badge is-sync">D' + e(closedSyncDay) + '</small>'
                    : '');
        return '<article class="mw-card is-compact' + (row.has_access_issue ? ' is-access-issue' : '') + '" data-mw-card="' + e(row._key) + '">' +
            '<header class="mw-card-header">' +
            '<div role="button" tabindex="0" class="mw-card-ident-hit" data-mk-project="' + e(row._key) + '">' +
            '<span class="mw-app-icon">' +
            (/^https:\/\//i.test(url || '') ? '<img src="' + e(url) + '" loading="lazy" alt="" referrerpolicy="no-referrer">' : icon('app', 22)) +
            iconBadgeHtml + '</span>' +
            '<span class="mw-identity"><strong class="notranslate">' + e(appName) + '</strong>' +
            '<span class="mw-subline">' + statusChipHtml(actObj) + botContactDot(row) +
            '<i class="mw-sub-sep" aria-hidden="true">·</i><span>' + e(subBadge) + '</span></span>' +
            '</span></div>' +
            (isIsolated ? '' : reputation(owner, false, row._key)) +
            '</header>' +
            accessIssueRow(row, owner) +
            '</article>';
    }

    // Score each phase within its own scale, then blend only comparable offers.
    function interleave(rows, score, elevated) {
        const sorted = (items) => items.sort((a, b) => elevated(b) - elevated(a) || score(b) - score(a) || Number(a.app_id || a.id) - Number(b.app_id || b.id));
        const closed = sorted(rows.filter((row) => phase(row) === 'closed'));
        const live = sorted(rows.filter((row) => phase(row) === 'live'));
        const result = [];
        let last = 'live';
        while (closed.length && live.length) {
            const best = elevated(live[0]) - elevated(closed[0]);
            last = best === 0 ? (last === 'live' ? 'closed' : 'live') : best > 0 ? 'live' : 'closed';
            result.push((last === 'live' ? live : closed).shift());
        }
        return result.concat(closed, live);
    }

    const tabScroll = new Map();
    function rememberTab(tab) {
        if (tab === 'market' || tab === 'community') tabScroll.set(tab, window.scrollY);
    }
    function restoreTab(tab) {
        if (tab === 'market' || tab === 'community') requestAnimationFrame(() => {
            if (document.querySelector('#tab-' + tab + '.active')) window.scrollTo(0, tabScroll.get(tab) || 0);
        });
    }

    window.MarketWorkspace = {
        icon, recommendation, matching, appCard, offerRestriction, compactCard, showReputation, loadSprint,
        interleave, dayLabel, reportLabel, stepLabel, campaignLabel, sourceCountLabel,
        ratingCountLabel, rememberTab, restoreTab, sprintRank, accessModeForRow
    };
})();
