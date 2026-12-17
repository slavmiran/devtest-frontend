/* Composition of the owner card. Campaigns, participants and results keep their own state. */
(function () {
    'use strict';
    const areas = ['campaigns', 'team', 'results', 'parameters'];
    const icons = {
        campaigns: '<path d="m3 8 9-5 9 5-9 5-9-5Zm0 4 9 5 9-5m-18 4 9 5 9-5"/>',
        team: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5"/>',
        results: '<path d="M4 4v16h16M8 15v-3m4 3V8m4 7v-5"/>',
        parameters: '<path d="M3 6h18M3 12h18M3 18h18"/><path d="M8 4v4m8 2v4m-6 2v4"/>',
        fold: '<path d="m6 9 6 6 6-6"/>'
    };
    const selections = new Map();
    const t = (key, vars) => window.t(key, vars || {}, window.lang);
    const e = value => window.escapeHTML(String(value ?? ''));
    const number = value => Number(value).toLocaleString(window.lang === 'ru' ? 'ru' : 'en');
    const icon = key => '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[key] + '</svg>';
    const appId = project => Number(project.id || project.app_id);
    const key = id => String(window.userId || window.tg?.initDataUnsafe?.user?.id || '') + ':' + id;
    const cardOf = id => document.getElementById('project-card-' + Number(id));
    function projectOf(id) {
        return (window.myProjects || []).find(project => appId(project) === id) || {};
    }
    function foldButton(id, collapsed, attention) {
        return '<button type="button" class="card-footer pc-collapse-handle lws-fold" data-lws-fold aria-controls="lws-metrics-' +
            id + '" aria-expanded="' + !collapsed + '" aria-label="' + e(t(collapsed ? 'lwsExpand' : 'lwsCollapse')) + '">' +
            '<span class="card-expand-handle-circle">' + icon('fold') +
            (attention ? '<span class="lws-attention-dot" aria-hidden="true"></span>' : '') + '</span></button>';
    }
    function selectedArea(id) {
        return selections.get(key(Number(id))) || '';
    }
    function mountTeam(card) {
        if (card && typeof card._hydrateLiveTeam === 'function') card._hydrateLiveTeam();
    }
    function navigation(project) {
        const id = appId(project);
        const button = (area, compact) => '<button type="button" data-lws-open="' + area + '" aria-expanded="false" aria-controls="' +
            (area === 'campaigns' || area === 'parameters' ? 'lc-full-' : 'lws-' + area + '-') + id + '"' +
            (compact ? ' aria-label="' + e(t('lws_' + area)) + '" title="' + e(t('lws_' + area)) + '"' : '') + '>' +
            icon(area) + '<span' + (compact ? ' class="lws-sr-only"' : '') + '>' + e(t('lws_' + area)) + '</span><small data-lws-count="' + area + '"></small></button>';
        return '<div class="lws-dock"><nav class="lws-nav" aria-label="' + e(t('lwsNavigation')) + '">' + areas.slice(0,3).map(area => button(area, false)).join('') +
            '</nav><div class="lws-parameters-entry">' + button('parameters', true) + '</div></div>';
    }
    function mountResults(card, project) {
        const slot = card.querySelector('[data-lws-results-deferred]');
        if (!slot || !window.buildProjectResultsBlock) return;
        slot.innerHTML = window.buildProjectResultsBlock(project);
        slot.removeAttribute('data-lws-results-deferred');
    }
    function mount(card, project) {
        const id = appId(project);
        card.classList.add('lws-card');
        card.dataset.lwsArea = selections.get(key(id)) || '';
        if (card.dataset.lwsArea === 'team' || !card.classList.contains('card-collapsed')) mountTeam(card);
        if (card.dataset.lwsArea === 'results') mountResults(card, project);
        card.addEventListener('click', event => {
            const fold = event.target.closest('[data-lws-fold], [data-lws-analytics-toggle]');
            if (fold) { const wasCollapsed = card.classList.contains('card-collapsed');
                window.toggleProjectCard(id, event);
                window.ProjectWorkspace?.nativeToggle?.(id);
                if (wasCollapsed) {
                    mountTeam(card);
                    window.LiveCampaigns?.activate(id);
                    (card.querySelector('[data-lws-block="analytics"]') || card.querySelector('#lws-metrics-' + id))?.scrollIntoView({block:'nearest'});
                } else if (card.getBoundingClientRect().top < 0) {
                    card.scrollIntoView({block:'nearest'});
                }
                return; }
            const button = event.target.closest('[data-lws-open]');
            if (!button) return;
            const area = button.dataset.lwsOpen;
            const opening = card.dataset.lwsArea !== area;
            open(id, opening ? area : '');
            if (opening && area === 'team') window.pcToggleParticipantsCollapse?.(id, false);
        }, true);
        card.addEventListener('keydown', event => {
            if (event.key !== 'Escape' || event.defaultPrevented || !card.dataset.lwsArea) return;
            event.preventDefault();
            event.stopPropagation();
            closeArea(card);
        });
        sync(card, project);
    }
    function sync(card, project = projectOf(Number(card.id.replace('project-card-', '')))) {
        window.LFProjectSpace?.projectUpdated(project);
        const selected = card.dataset.lwsArea || '';
        card.querySelectorAll('[data-lws-open]').forEach(button => {
            button.setAttribute('aria-expanded', String(button.dataset.lwsOpen === selected));
        });
        const fold = card.querySelector('[data-lws-fold]');
        const collapsed = card.classList.contains('card-collapsed');
        if (fold) {
            fold.setAttribute('aria-expanded', String(!collapsed));
            fold.setAttribute('aria-label', t(collapsed ? 'lwsExpand' : 'lwsCollapse'));
        }
        const analyticsToggle = card.querySelector('[data-lws-analytics-toggle]');
        if (analyticsToggle) {
            analyticsToggle.setAttribute('aria-expanded', String(!collapsed));
            const label = analyticsToggle.querySelector('.lws-analytics-toggle-label');
            if (label) label.textContent = t(collapsed ? 'lwsAnalyticsOpen' : 'lwsAnalyticsClose');
        }
        const metrics = project.live_metrics;
        const campaignCount = window.LiveCampaigns?.workspaceCount?.(appId(project));
        const counts = {campaigns: campaignCount, team: metrics?.active_users,
            results: ['bugs', 'ideas', 'reviews', 'impressions'].reduce((sum, type) => sum + (Number(project[type + '_new_count']) || 0), 0)};
        Object.entries(counts).forEach(([area, count]) => {
            const node = card.querySelector('[data-lws-count="' + area + '"]');
            if (node) node.textContent = count == null || area === 'results' && !count ? '' : number(count);
        });
    }
    function open(id, area) {
        const card = cardOf(id);
        if (!card?.classList.contains('lws-card') || area && !areas.includes(area)) return false;
        if (area) window.LFProjectSpace?.reveal(Number(id), area);
        card.dataset.lwsArea = area;
        if (area === 'team') mountTeam(card);
        if (area === 'results') mountResults(card, projectOf(Number(id)));
        selections.delete(key(id));
        if (area) selections.set(key(id), area);
        sync(card);
        if (area === 'campaigns' || area === 'parameters') window.LiveCampaigns?.activate(Number(id));
        return true;
    }
    function closeArea(card) {
        const area = card.dataset.lwsArea;
        open(Number(card.id.replace('project-card-', '')), '');
        card.querySelector('[data-lws-open="' + area + '"]')?.focus({preventScroll:true});
        return true;
    }
    function closeActive() {
        const cards = Array.from(document.querySelectorAll('#tab-projects.active .lws-card[data-lws-area]:not([data-lws-area=""])'))
            .filter(card => card.querySelector('.lws-nav')?.getClientRects().length);
        const order = Array.from(selections.keys());
        const latest = card => order.indexOf(key(Number(card.id.replace('project-card-', ''))));
        cards.sort((a, b) => latest(b) - latest(a));
        return cards.length ? closeArea(cards[0]) : false;
    }
    function trendGraph(metrics) {
        const values = metrics?.installs?.daily_7d;
        if (!Array.isArray(values) || values.length !== 7 || !values.every(value => Number.isInteger(value) && value >= 0)) return '';
        const max = Math.max(1, ...values);
        return '<svg class="lws-install-chart" viewBox="0 0 91 28" role="img" aria-label="' + e(t('lwsGraph', {values: values.join(', ')})) + '">' +
            values.map((count, index) => {
                const height = Math.round(25 * count / max);
                return '<rect x="' + (index * 13 + 2) + '" y="' + (27 - height) + '" width="8" height="' + height + '" rx="1.5"/>';
            }).join('') + '<path d="M1 27.5h89" stroke="currentColor" opacity=".35"/></svg>';
    }
    function paceState(project, metrics) {
        const pace = project.live_pace;
        const control = project.live_project_control;
        const policy = control?.policy;
        const mode = pace?.mode || policy?.mode || (typeof pace?.paced === 'boolean' ? pace.paced ? 'manual' : 'free' : null);
        const runtime = mode === 'manual' && (pace?.manual_runtime || control?.manual_runtime);
        const status = window.LiveProjectControl?.status(project, pace, project.live_campaign_rows);
        const quota = mode !== 'free' ? runtime ? runtime.quota : pace?.quota : null;
        const used = runtime ? runtime.used : pace?.admitted;
        const hasQuota = Number.isFinite(quota) && quota >= 0 && Number.isFinite(used) && used >= 0;
        const next = Date.parse(runtime?.next_open_at || pace?.pause_until);
        const paused = next > Date.now();
        const date = paused ? new Intl.DateTimeFormat(window.lang === 'ru' ? 'ru' : 'en', {month:'short', day:'numeric', hour:'numeric', minute:'2-digit'}).format(next) : '';
        const reasons = {daily_quota:'lwsDailyFull', recovery:'lwsRecovery', spacing:'lwsSpacing'};
        const basis = runtime ? 'lwsDailyQuota' : mode === 'auto' ? 'lwsAutoQuota' : 'lwsLegacyQuota';
        const modeLabel = hasQuota ? t(basis, {used:number(used), total:number(quota)}) : t(mode === 'free' ? 'lwsFree' : 'lwsPaceOnDemand');
        const shortLabel = hasQuota ? (mode === 'auto' ? 'Auto ' : '') + number(used) + '/' + number(quota) : (mode === 'free' ? t('lwsFree') : t('lwsPaceEdit'));
        const wait = runtime && reasons[runtime.reason] ? t(reasons[runtime.reason]) :
            hasQuota && used >= quota ? t('lwsQuotaFull') : '';
        const strategy = runtime && {ramp:'lpRamp', wave:'lpWave', landing:'lppLanding'}[runtime.strategy];
        const spacing = runtime && {interval:'lppInterval', micro:'lpMicro', burst:'lppBurst'}[policy?.manualPlan?.spacing];
        const utcDay = new Date().toISOString().slice(0,10);
        const snapshotDay = typeof metrics?.as_of === 'string' ? metrics.as_of.slice(0,10) : '';
        const todayInstalls = snapshotDay === utcDay ? metrics.today_installs_utc : null;
        const closed = pace?.accepting === false || (!pace && project.is_accepting_new_testers === false);
        return { pace, control, policy, mode, runtime, status, quota, used, hasQuota, paused, date, modeLabel, shortLabel, wait, strategy, spacing, todayInstalls, closed };
    }
    function cockpitFlow(project, metrics) {
        const id = appId(project);
        const state = paceState(project, metrics);
        const installs = metrics?.installs;
        const total = installs ? number(installs.total) : '—';
        const today = Number(state.todayInstalls);
        const pct = state.hasQuota && state.quota > 0 ? Math.min(100, Math.round(100 * Math.min(state.quota, state.used) / state.quota)) : null;
        const subText = state.paused ? t('lpcStatusPaused') : state.closed ? t('lpcStatusClosed') : state.shortLabel;
        const perDay = installs && Number(installs.per_day) > 0
            ? Number(installs.per_day).toLocaleString(window.lang === 'ru' ? 'ru-RU' : 'en-US', {maximumFractionDigits: 1}) : '';
        const badgeHtml = Number.isFinite(today) && today > 0
            ? '<b class="lm-delta is-up">' + e(t('lwsTodayCompact', {n: number(today)})) + '</b>'
            : perDay
                ? '<small>' + e(t('lwsPerDayCompact', {n: perDay})) + '</small>'
                : '<small class="lm-result-link">' + e(t('lwsPaceEdit')) + ' ›</small>';
        return '<button type="button" class="lm-result-tile lws-cockpit-pace" data-lws-pace="' + id + '">' +
            '<span class="lm-result-kicker">' + e(t('lwsCockpitInstalls')) + '</span>' +
            '<strong>' + e(total) + '</strong>' +
            '<small class="lws-cockpit-pace-sub">' + e(subText) + '</small>' +
            (pct != null ? '<span class="lws-cockpit-meter" aria-hidden="true"><i style="width:' + pct + '%"></i></span>' : '') +
            badgeHtml +
        '</button>';
    }
    function movement(project, metrics) {
        const id = appId(project);
        const state = paceState(project, metrics);
        const chart = trendGraph(metrics);
        return '<section class="lws-movement'+(state.mode==='free'?' is-free':'')+'" data-lws-block="movement"><header><strong>' + e(t('lwsMovement')) + '</strong><button class="lws-inline-action" type="button" data-lws-pace="' + id + '">' +
            icon('parameters') + '<span>' + e(t('lwsPaceEdit')) + '</span></button></header><div class="lws-flow-grid"><div class="lws-facts"><div>' +
            '<b>' + e(state.todayInstalls == null ? '—' : number(state.todayInstalls)) + '</b> ' + e(t('lwsToday')) +
            (metrics?.installs?.count_7d == null ? '' : '<small>' + e(t('lwsWeek', {n:number(metrics.installs.count_7d)})) + '</small>') +
            '</div>' + chart + '</div><div class="lws-admission"><span>' + e(state.modeLabel) + '</span>' +
            (state.hasQuota && state.quota > 0 ? '<progress value="' + Math.min(state.quota, state.used) + '" max="' + state.quota + '" aria-label="' + e(state.modeLabel) + '"></progress>' : '') +
            (project.live_campaigns_stale ? '<small role="status">' + e(t('lwsStalePace')) + '</small>' : '') +
            (state.wait || state.paused ? '<small>' + e([state.wait, state.date && t('lwsNext', {time:state.date})].filter(Boolean).join(' · ')) + '</small>' : '') +
            (state.strategy || state.spacing ? '<small>' + [state.strategy, state.spacing].filter(Boolean).map(k => e(t(k))).join(' · ') + '</small>' : '') +
            (state.closed ? '<small>' + e(t('lpcStatusClosed')) + '</small>' : '') +
            (state.status?.key === 'lpcStatusIdle' ? '<small>' + e(t(state.status.key)) + '</small>' : '') +
            (state.control?.queue_count > 0 && window.LiveQueueUI ? '<button type="button" data-lq-owner-queue="' + id + '">' + e(t('lcQueueSummary', {n:state.control.queue_count})) + ' ›</button>' : '') +
            (state.paused && state.policy?.allowContracts ? '<small>' + e(t('lwsContractsException')) + '</small>' : '') + '</div></div></section>';
    }
    document.addEventListener('click', event => {
        const pace = event.target.closest('[data-lws-pace]');
        if (pace) {
            if (pace.disabled) return;
            pace.disabled = true;
            pace.setAttribute('aria-busy','true');
            Promise.resolve(window.LiveCampaigns?.openPace(Number(pace.dataset.lwsPace), pace))
                .then(opened => { if (!opened) window.showToast?.(t('lcError')); })
                .finally(() => { pace.disabled = false; pace.removeAttribute('aria-busy'); });
        }
        const keys = event.target.closest('[data-lws-keys]');
        if (keys) {
            const id = Number(keys.dataset.lwsKeys);
            if (!open(id, 'campaigns')) return;
            const panel = cardOf(id).querySelector('[data-live-campaigns]');
            const keyList = panel?.querySelector('[data-growth-keys]');
            const campaign = keyList?.closest('[data-campaign-id]');
            const campaignDetails = campaign?.querySelector('[data-lc-card]');
            if (campaignDetails) campaignDetails.open = true;
            if (keyList) keyList.open = true;
            (keyList || panel)?.scrollIntoView({block:'nearest'});
            (keyList?.querySelector('summary') || cardOf(id).querySelector('[data-lws-open="campaigns"]'))?.focus({preventScroll:true});
        }
    });
    document.addEventListener('change', event => {
        const region = event.target.closest('.lws-storefront [data-lrdr-country]');
        if (region) window.LiveRadarLayers?.setCountry(Number(region.dataset.lrdrId), region.value);
    });
    window.LiveProjectWorkspace = {foldButton, navigation, mount, mountTeam, selectedArea, sync, open, closeActive, movement, cockpitFlow};
})();
