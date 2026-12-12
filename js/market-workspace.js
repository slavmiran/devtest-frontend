/* Phase-2 offer list, compact reputation and community navigation.
 * The storefront owns the feed and filter state. Deal forms own admission. */
(function () {
    'use strict';
    const U = window.LiveMarketUI;
    const {t, e, n} = U;
    const paths = {
        search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
        tune: '<path d="M3 6h4m4 0h10M3 12h10m4 0h4M3 18h2m4 0h12M9 3v6m6 0v6m-8 0v6"/>',
        shield: '<path d="M12 22s7-3.2 7-9V5l-7-3-7 3v8c0 5.8 7 9 7 9Z"/>',
        clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
        profile: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1a7 7 0 0 1 14 0v1"/>',
        approval: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 10-4.5m2 3 2 2 4-5"/>',
        schedule: '<rect x="3" y="5" width="15" height="15" rx="2"/><path d="M7 3v4m7-4v4M3 9h15"/><circle cx="17" cy="17" r="4"/><path d="M17 15v2l1.5 1"/>',
        calendar: '<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 4v4m8-4v4M4 10h16"/>',
        link: '<path d="M10 13l4-4m-6 7-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m2 1 1-1a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0" transform="translate(1 0)"/>',
        reports: '<path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="3"/>',
        checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/>',
        scenario: '<path d="m4 7 2 2 3-4m-5 10 2 2 3-4m3-6h8m-8 8h8"/>',
        projects: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
        bolt: '<path d="m13 2-8 11h6l-1 9 9-12h-6l1-8Z"/>',
        trophy: '<path d="M7 3h10v7a5 5 0 0 1-10 0V3ZM7 5H4v2a4 4 0 0 0 3 4m10-6h3v2a4 4 0 0 1-3 4m-5 4v5m-4 0h8"/>',
        app: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M11 17h2"/>'
    };
    const icon = (name) => '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[name] + '</svg>';
    const sourceKey = (source) => ({link:'mwLink', web:'mwWeb', keywords:'mwKeywords'}[source] || 'mwLink');
    const days = (offer) => [Number(offer.min_days || offer.duration_days || 14), Number(offer.max_days || offer.duration_days || 14)];
    const sources = (offer) => offer.allowed_sources || [offer.source || 'link'];
    const range = (offer, key) => Number(offer[key] || offer.duration_days || 14);
    const usable = (offer) => offer.available !== false && (offer.ready || offer.request_queue || offer.instant_install || offer.schemaVersion === 6);
    const phase = (row) => row._kind === 'live' ? 'live' : 'closed';
    const pluralRu = new Intl.PluralRules('ru');
    function amount(value, en, ru) {
        return n(value,0) + ' ' + (window.lang === 'ru' ? ru[pluralRu.select(value)] || ru.other : value === 1 ? en[0] : en[1]);
    }
    const dayLabel = (value) => amount(value, ['day','days'], {one:'день',few:'дня',many:'дней',other:'дня'});
    const reportLabel = (value) => amount(value, ['report','reports'], {one:'отчёт',few:'отчёта',many:'отчётов',other:'отчёта'});
    const stepLabel = (value) => amount(value, ['step','steps'], {one:'шаг',few:'шага',many:'шагов',other:'шага'});

    function matching(offer, view, mode) {
        if ((offer.offer_type === 'contract') !== (mode === 'contracts')) return false;
        const style = offer.review_mode || 'off';
        const [low, high] = days(offer);
        let reportLow = Number(offer.control_day_min || offer.control_day_count || 3);
        let reportHigh = Number(offer.control_day_max || reportLow);
        const retention = offer.retention || {};
        if (view.kd && view.term && view.term !== '28+' && window.LiveCampaignDraft && ['count','interval'].includes(retention.checkpoint_mode)) {
            reportLow = reportHigh = LiveCampaignDraft.checkpoints(Number(view.term), retention.checkpoint_count,
                retention.checkpoint_mode === 'interval' ? retention.checkpoint_interval : null).length;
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
                if (offer.impression?.mode !== 'mutual') own.push({project, low:range(offer,'min_days'), high:range(offer,'max_days'), sources:sources(offer)});
                continue;
            }
            if (offer.kind === 'closed_bridge') continue;
            for (const peer of (project.offers || [])) {
                if (peer.offer_type === 'contract' || peer.kind === 'closed_bridge' || peer.available === false) continue;
                const low = Math.max(range(offer,'min_days'), range(peer,'min_days'));
                const high = Math.min(range(offer,'max_days'), range(peer,'max_days'));
                const common = sources(offer).filter((source) => sources(peer).includes(source) && (!view.source || source === view.source));
                if (low > high || !common.length || (offer.impression?.mode === 'mutual') !== (peer.impression?.mode === 'mutual')) continue;
                if (!!offer.scenario_enabled !== !!peer.scenario_enabled || (offer.review_mode === 'required') !== (peer.review_mode === 'required')) continue;
                if (view.term && (view.term === '28+' ? high < 28 : Number(view.term) < low || Number(view.term) > high)) continue;
                own.push({project, low, high, sources:common});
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
            candidates[0] || {offer:list[0], compatible:[]};
        const offer = selected.offer, pair = selected.compatible[0], availableSources = pair?.sources || sources(offer);
        const low = pair?.low || range(offer,'min_days'), high = pair?.high || range(offer,'max_days');
        const desired = view.term ? (view.term === '28+' ? Math.max(28, low) : Number(view.term)) : Number(offer.preferred_track?.days || offer.duration_days || low);
        const source = view.source || (availableSources.includes(offer.preferred_track?.source) ? offer.preferred_track.source : availableSources[0]);
        const selectedDays = Math.max(low, Math.min(high, desired));
        const retention = offer.retention || {};
        const recalculated = window.LiveCampaignDraft && ['count','interval'].includes(retention.checkpoint_mode) ?
            LiveCampaignDraft.checkpoints(selectedDays, retention.checkpoint_count, retention.checkpoint_mode === 'interval' ? retention.checkpoint_interval : null).length : null;
        const count = recalculated ?? offer.control_day_count ?? offer.control_day_min;
        // For exchanges compact flexibility requires a demonstrated local intersection;
        // server deal-options rechecks the pair before any commitment.
        function termsSignature(entry, compatible) {
            const route=entry.offer, activity=route.activity||{};
            return JSON.stringify([
                compatible?.low ?? range(route,'min_days'), compatible?.high ?? range(route,'max_days'),
                [...(compatible?.sources || sources(route))].sort(),
                route.web_mode||'', route.country||'', !!(route.scenario_enabled||activity.enabled),
                activity.title||'', activity.steps||[], activity.proof_mode||'', activity.open_day||null,
                activity.iterations_count||1, activity.iterations_interval_days||0, activity.owner_bonus_bust||0,
                route.impression||null, route.control_day_min ?? route.control_day_count,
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
            route.kind !== 'closed_bridge' && (range(route,'min_days') < range(route,'max_days') ||
                sources(route).length > 1 || route.scenario_enabled || route.activity?.enabled));
        return {offer, campaign:offer.campaign_id, pair, source, days:selectedDays, count, flexible, inspectRoute, candidates, offers:list, projectSelected:context.projectSelected};
    }

    let sprint = {actor:'', expires:0, pending:false, ranks:new Map()};
    function loadSprint(onUpdate) {
        const actor = U.auth();
        if (sprint.actor !== actor) sprint = {actor, expires:0, pending:false, ranks:new Map()};
        if (!actor || sprint.pending || Date.now() < sprint.expires || typeof window.fetchContributionCurrent !== 'function') return;
        const current = sprint;
        current.pending = true;
        Promise.resolve().then(() => window.fetchContributionCurrent()).then((response) => {
            if (current !== sprint || actor !== U.auth() || response?.status !== 'success') return;
            current.ranks = new Map((response.leaderboard || []).map((row, index) =>
                [String(row.user_id), Number(row.rank ?? row.position ?? index + 1)]).filter(([,rank]) => rank > 0 && rank <= 10));
            onUpdate?.();
        }).catch(() => {}).finally(() => {current.pending = false; current.expires = Date.now() + 60000;});
    }
    function reputation(owner, contract, key) {
        const known = (value) => value != null && value !== '' && Number.isFinite(Number(value));
        const rel = owner.reliability_index, karma = owner.karma, points = owner.contribution_score;
        const tiers = (value, cutoffs) => known(value) ? (1 + cutoffs.filter((x) => Number(value) >= x).length) / (1 + cutoffs.length) : 0;
        const levels = [known(rel) ? Math.max(0, Math.min(1, Number(rel) / 100)) : 0, tiers(karma,[50,100,250]), tiers(points,[25,100])];
        const rank = sprint.ranks.get(String(owner.user_id));
        const label = contract ? t('mkKarmaFilter') : t('mkReliability');
        const value = contract ? (known(karma) ? n(karma) : t('mwNew')) : (known(rel) ? n(rel,0) + '%' : t('mwNew'));
        return '<div class="mw-reputation">' + (rank ? '<span class="mw-trophy" title="' + e(t('mwSprintRank',{n:rank})) + '">' + icon('trophy') + e(rank) + '</span>' : '') +
            '<button type="button" class="mw-rep-button" data-mw-rep="' + e(key) + '" aria-haspopup="dialog" aria-label="' + e(label + ' · ' + value) + '">' +
            '<span class="mw-rep-score">' + (contract ? '<span aria-hidden="true">☯</span>' : icon('shield')) + e(value) + '</span><span class="mw-rep-bars" aria-hidden="true">' +
            levels.map((level) => '<i style="--mw-fill:' + Math.round(level * 100) + '%"></i>').join('') + '</span></button></div>';
    }
    function showReputation(owner, breakdown) {
        const user = String(owner.username || '').replace(/^@+/, '');
        const rank = sprint.ranks.get(String(owner.user_id));
        const metric = (value, suffix) => value == null ? t('mwUnknown') : n(value) + (suffix || '');
        U.sheet(t('mwReputation'), '<div class="mw-rep-sheet">' +
            (owner.full_name || user ? '<strong>' + e(owner.full_name || '@' + user) + '</strong>' + (owner.full_name && user ? '<small>@' + e(user) + '</small>' : '') : '') +
            '<dl><div><dt>' + e(t('mkReliability')) + '</dt><dd>' + e(metric(owner.reliability_index,'%')) + '</dd></div><div><dt>' +
            e(t('mkKarmaFilter')) + '</dt><dd>' + e(metric(owner.karma)) + '</dd></div><div><dt>' + e(t('mkContributionFilter')) + '</dt><dd>' +
            e(metric(owner.contribution_score)) + '</dd></div>' + (rank ? '<div><dt>' + e(t('mwSprint')) + '</dt><dd>#' + e(rank) + '</dd></div>' : '') + '</dl>' +
            breakdown + (/^[A-Za-z0-9_]{1,32}$/.test(user) ? '<a class="lm-action" href="https://t.me/' + e(user) + '" target="_blank" rel="noopener noreferrer">' + e(t('mwProfile')) + ' ↗</a>' : '') + '</div>',
            {presentation:'dialog'});
    }

    function appCard(row, model, context) {
        const {mode, owner, activity} = context;
        const contract = mode === 'contracts', live = phase(row) === 'live';
        const o = model.offer, p = row.passport || {}, url = row.icon_url || p.icon_url;
        const trust = reputation(owner, contract, row._key), scenario = o.activity?.enabled ? o.activity : null;
        const steps = scenario?.steps || [];
        const effort = [scenario?.proof_mode === 'video' ? t('mwVideo') : '', steps.some((s) => s.question) ? t('mwQuestion') : '',
            steps.some((s) => s.require_proof) ? t('mwStepProof') : ''].filter(Boolean);
        const hasScenario = (scenario || o.scenario_enabled) && (!o.scenario_sources || o.scenario_sources.includes(model.source));
        const listed = model.offers || model.candidates.map(({offer}) => offer);
        const liveOffers = listed.filter((offer) => offer.kind !== 'closed_bridge');
        const bridgeSelected = model.projectSelected && o.kind === 'closed_bridge' && model.pair;
        const applicable = bridgeSelected ? [o] : live && liveOffers.length ? liveOffers : listed;
        const intervals = applicable.map((offer) =>
            [range(offer,'min_days'), range(offer,'max_days')]).sort((a,b) => a[0]-b[0]);
        const merged = [];
        intervals.forEach(([low,high]) => {
            const last=merged[merged.length-1];
            if(last && low<=last[1]+1)last[1]=Math.max(last[1],high);
            else merged.push([low,high]);
        });
        const date = live && merged.length ? merged.map(([low,high]) => low===high ? dayLabel(low) :
            (window.lang==='ru' ? low+'–'+high+' дней' : low+'–'+high+' days')).join(' · ') : dayLabel(model.days);
        const availableSources = new Set(applicable.flatMap(sources));
        const reportCounts = applicable.flatMap((offer) =>
            [offer.control_day_min ?? offer.control_day_count, offer.control_day_max ?? offer.control_day_count]
                .filter((value) => value != null).map(Number).filter(Number.isFinite));
        const reportRange = reportCounts.length ? [Math.min(...reportCounts),Math.max(...reportCounts)] : null;
        const reports = reportRange && reportRange[0] !== reportRange[1]
            ? t('mwReportRange',{min:reportRange[0],max:reportRange[1]})
            : reportRange ? reportLabel(reportRange[0]) : model.count != null ? reportLabel(Number(model.count)) : '';
        const alternativeScenario = !hasScenario && listed.some((offer) => offer.scenario_enabled || offer.activity?.enabled);
        const duration = live ? date : date + ' · ' + t('mwDaily');
        const details = [duration, reports,
            live ? (availableSources.size>1 ? t('mwSourceCount',{n:availableSources.size}) : t(sourceKey(availableSources.values().next().value||model.source))) : '',
            hasScenario ? [t('mwScenario') + (steps.length ? ' (' + stepLabel(steps.length) + ')' : ''), ...effort].join(' · ') : alternativeScenario ? t('mwScenarioAvailable') : ''];
        const occupied = Number(row.mutual_testers_count ?? row.mutual_count ?? row.current_testers ?? 0);
        const cap = Number(row.limit_mutual ?? 12);
        const bounty = Number(o.reward_bust || 0);
        const estimated = !live && contract && typeof window.getContractPossibleTotalReward === 'function' ?
            Number(window.getContractPossibleTotalReward(bounty)?.total || bounty) : bounty;
        const reward = contract && (bounty || o.reward_min) ? '<p class="mw-reward"><strong>' +
            e(live ? (o.reward_max && o.reward_max !== (o.reward_min || bounty) ? n(o.reward_min || bounty,0) + '–' + n(o.reward_max,0) : n(o.reward_min || bounty,0)) : (estimated > bounty ? '≈ ' : '') + n(estimated || bounty,0)) +
            ' $BUST</strong>' + (!live && estimated > bounty ? '<small>' + e(t('mwBountyBreakdown',{owner:n(bounty,0),grant:n(estimated-bounty,0)})) + '</small>' : '') + '</p>' : '';
        const instant = live ? !contract && o.instant_install && o.impression?.mode !== 'mutual' && o.review_mode !== 'required' : o.instant_install === true;
        const scheduled = live && o.scheduled_cooldown;
        const action = contract ? 'mwTakeContract' : instant ? 'mwJoin' : 'mwPropose';
        const canAct = usable(o) && (contract || context.projects.length) && context.available;
        const statuses = !contract && canAct ? [...(instant ? ['auto'] : []), ...(scheduled ? ['schedule'] : [])] : [];
        const statusIcons = {auto:'bolt', approval:'approval', schedule:'schedule', queue:'clock'};
        const statusKeys = {auto:'mwAuto', approval:'mwByApproval', schedule:'mwSchedule', queue:'mwQueueStatus'};
        const statusNames = statuses.map((key) => t(statusKeys[key])).join(' · ');
        return '<article class="mw-card" data-mw-card="' + e(row._key) + '"><header class="mw-card-header">' +
            '<span class="mw-app-icon">' + (/^https:\/\//i.test(url || '') ? '<img src="' + e(url) + '" loading="lazy" alt="" referrerpolicy="no-referrer">' : icon('app')) + '</span>' +
            '<div class="mw-identity"><strong class="notranslate">' + e(row.name || p.title || t('lmProject')) + '</strong><small>' +
            e(live ? ['Live', row.scoring?.tier ? 'Tier ' + row.scoring.tier : ''].filter(Boolean).join(' · ') : t('mwClosedTesting')) + '</small></div>' + trust + '</header>' +
            (!live && !contract && cap > 0 ? '<div class="mw-recruit-progress"><small>' + activity + '</small><b>' + e(occupied) + '/' + e(cap) + '</b><progress max="' + e(cap) + '" value="' + e(Math.min(cap,occupied)) + '" aria-label="' + e(t('mwRecruit')) + '"></progress></div>' : '') +
            '<div class="mw-track mw-track-blocks">' + details.map((item,index) => item ? '<span>' + icon(['calendar','reports','link','scenario'][index]) + e(item) + '</span>' : '').join('') + '</div>' +
            (live && !contract && model.candidates.some(({offer}) => offer.kind==='closed_bridge' || offer.closed_test_compatible) ? '<small class="mw-bridge-label">'+icon('checkCircle')+e(t('mwClosedBridge'))+'</small>' : '') + reward +
            '<div class="mw-actions">' + (model.flexible || model.inspectRoute || !canAct ? '<button type="button" class="lm-action" data-mw-terms="' + e(row._key) + '">' +
            e(t('mwTerms')) + '</button>' : '') +
            (canAct ? (statuses.length ? '<div class="mw-split-action"><button type="button" class="mw-split-info" data-mw-status="'+e(statuses.join(','))+'" aria-label="'+e(statusNames)+'" title="'+e(statusNames)+'">'+statuses.map((key)=>icon(statusIcons[key])).join('')+'</button><button type="button" class="lm-action lm-action-primary" data-mw-confirm="'+e(row._key)+'">'+e(t(action))+'</button></div>' :
             '<button type="button" class="lm-action lm-action-primary" data-mw-confirm="' + e(row._key) + '">' + e(t(action)) + '</button>') : '') + '</div>'  + '</article>';
    }

    // Score each phase within its own scale, then blend only comparable offers.
    function interleave(rows, score, elevated) {
        const sorted = (items) => items.sort((a,b) => elevated(b) - elevated(a) || score(b) - score(a) || Number(a.app_id || a.id) - Number(b.app_id || b.id));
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
    window.MarketWorkspace = {icon, recommendation, matching, appCard, showReputation, loadSprint, interleave, dayLabel, reportLabel, stepLabel, rememberTab, restoreTab};
})();
