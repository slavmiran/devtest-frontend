/* Owner navigation over the existing project editors and signed API. */
(function () {
    'use strict';
    const areas = new Map([['publication',''], ['cooperation',''], ['bridge',''], ['contracts',''], ['flow',''], ['campaigns','']]);
    const settingActions = {
        'mg-admission': id => window.LiveCampaigns?.openAdmission(id),
        'mg-pace': (id, button) => window.LiveCampaigns?.openPace(id, button),
        'mg-queue': id => window.LiveQueueUI?.ownerQueue(id),
        'mg-profile-filters': () => window.AutoAcceptFilters?.open(),
        'mg-pool': (id, button) => window.LiveCampaigns?.openPool(id, button),
        'mg-wallet': () => window.openEarnBustModal?.(),
        'mg-passport': (id, button, event) => window.openPlayStorePassport?.(id, event),
        'mg-topic': id => window.LiveTopic?.open(id)
    };

    function fields(items, e) {
        return '<dl class="lf-mg-values">' + items.map(([label, value]) =>
            '<div><dt>' + e(label) + '</dt><dd>' + e(value ?? '—') + '</dd></div>').join('') + '</dl>';
    }

    function menu(project, entries, row, t, e, number) {
        const groups = [
            ['mgGroupCooperation', ['cooperation','bridge','contracts','flow']],
            ['mgGroupPresentation', ['publication']],
            ['mgGroupAdvanced', ['campaigns']]
        ];
        const control = project.live_project_control;
        const configured = project.live_campaign_rows;
        const bridge = configured?.find(item => item.kind === 'closed_bridge');
        const route = mainRoute(project);
        const definition = route?.definition || {};
        const sources = definition.allowed_sources || (definition.source ? [definition.source] : []);
        const days = definition.preferred_track?.days || definition.retention?.days;
        const cooperationValue = route ? [days ? days + ' ' + t('mgDays') : '', sources.length ? String(sources.length) : ''].filter(Boolean).join(' · ') : '';
        const bridgeValue = !configured ? '' : !bridge ? t('mgDisabled') :
            (bridge.free_occupied != null && bridge.total_slots != null ? number(bridge.free_occupied) + ' / ' + number(bridge.total_slots) : t(bridge.status === 'active' ? 'mgEnabled' : 'mgDisabled'));
        const poolValue = control?.pool_available == null ? '' : number(control.pool_available) + ' BUST';
        const queueValue = control?.queue_count == null ? '' : String(number(control.queue_count));
        const extra = (configured || []).filter(item => item.kind !== 'closed_bridge' && item.definition && !item.parent_campaign_id && !item.scenario_deleted_at && Number(item.id) !== Number(route?.id));
        const activeExtra = extra.filter(item => item.status === 'active').length;
        const limit = project.live_campaign_capacity?.limit;
        const campaignValue = !configured ? '' : number(activeExtra) + (limit == null ? '' : ' / ' + number(limit));
        const values = {
            cooperation: cooperationValue,
            bridge: bridgeValue,
            contracts: poolValue,
            flow: queueValue,
            publication: visibilityLabel(project, t) || '',
            campaigns: campaignValue
        };
        const descriptions = {
            cooperation: 'mgDescCooperation', bridge: 'mgDescBridge', contracts: 'mgDescContracts',
            flow: 'mgDescFlow', publication: 'mgDescPublication', campaigns: 'mgDescCampaigns'
        };
        return groups.map(([label, keys]) => '<section class="lf-panel lf-mg-group"><h4>' + e(t(label)) + '</h4><div>' +
            keys.map(key => row(t('lf_' + key), t(descriptions[key]),
                entries.find(entry => entry[0] === key)[1], key, false, values[key] || '')).join('') + '</div></section>').join('');
    }

    function visibilityLabel(project,t) {
        const key = {public:'mgPublic',hidden_manual:'mgHidden',isolated:'mgIsolated'}[window.getProjectVisibilityMode?.(project)];
        return key ? t(key) : null;
    }

    function render(section, project, row, t, e, number) {
        const campaignRows = project.live_campaign_rows;
        const bridge = campaignRows?.find(campaign => campaign.kind === 'closed_bridge');
        const routes = campaignRows?.filter(campaign => campaign.kind !== 'closed_bridge' && !campaign.scenario_deleted_at);
        const openState = setting => setting == null ? '—' : t(setting ? 'mgEnabled' : 'mgDisabled');
        let body = '';
        if (section === 'publication') {
            body = fields([[t('mgVisibility'), visibilityLabel(project,t)],
                [t('mgMutual'), openState(routes?.some(route => route.status === 'active'))],
                [t('lf_contracts'), openState(campaignRows?.some(route => route.contracts_enabled || route.contracts?.enabled))],
                ['Bridge', openState(bridge ? bridge.status === 'active' : campaignRows ? false : null)]], e) +
                '<p>' + e(t('mgConfigured')) + '</p>' +
                row(t('mgVisibility'), '', 'settings', 'settings') +
                row(t('mgPassport'), t('mgPassportSource'), 'phone', 'mg-passport') +
                row(t('mgAnnouncement'), '', 'message', 'mg-topic');
        }
        if (section === 'cooperation') {
            const route = mainRoute(project);
            const loaded = Array.isArray(campaignRows);
            const definition = route?.definition || {};
            const sources = definition.allowed_sources || (definition.source ? [definition.source] : []);
            const sourceLabels = {link:t('lcwLink'), web:t('lcwWeb'), keywords:t('lcwKeywords')};
            const retention = definition.retention || {};
            const scenario = definition.activity || {};
            const preferredDays = definition.preferred_track?.days || retention.days;
            const checkpoints = preferredDays && window.LiveCampaignDraft && ['count','interval'].includes(retention.checkpoint_mode) ?
                window.LiveCampaignDraft.checkpoints(preferredDays, retention.checkpoint_count,
                    retention.checkpoint_mode === 'interval' ? retention.checkpoint_interval : null) :
                retention.checkpoints;
            const count = Array.isArray(checkpoints) ? checkpoints.length : null;
            const durationText = preferredDays ? preferredDays + ' ' + t('mgDays') + (count ? ' · ' + t('mgReportCount', {n:count}) : '') :
                (retention.min_days && retention.max_days ? retention.min_days + '–' + retention.max_days + ' ' + t('mgDays') : '—');
            const geo = definition.country || t('mgAllCountries');
            const sourceText = sources.map(source => sourceLabels[source] || source).join(' · ') || '—';
            const volume = definition.volume || {};
            const limit = volume.limit_mode === 'installs' && Number.isFinite(Number(volume.totalInstalls)) ? number(volume.totalInstalls) : null;
            const volumeText = volume.limit_mode === 'budget' ? t('mgByBudget') :
                (limit && route?.confirmed_installs != null ? number(route.confirmed_installs) + ' / ' + limit : limit || '—');
            const scenarioText = scenario.enabled && Array.isArray(scenario.steps) ?
                t('mgScenarioSteps', {n:scenario.steps.length}) : t(scenario.enabled ? 'mgEnabled' : 'mgDisabled');
            let timeline = '';
            if (route && preferredDays && Array.isArray(checkpoints) && checkpoints.length >= 2 && window.LiveCampaignWizardView) {
                timeline = '<div class="lf-route-timeline">' + window.LiveCampaignWizardView.timeline({
                    appId:Number(project.id || project.app_id),
                    retention:{...retention, days:preferredDays, checkpoints},
                    activity:scenario
                }, true) + '</div>';
            }
            const panel = (title, inner) => '<section class="lf-panel"><h4>' + e(title) + '</h4><div>' + inner + '</div></section>';
            const audience = panel(t('mgGroupAudience'),
                (route ? row(t('mgGeography'), t('mgGeographyHint'), 'repeat', 'mg-geo', false, geo) : '') +
                row(t('pcParamsLanguage'), t('mgLanguageHint'), 'message', 'mg-language', false, project.target_lang && project.target_lang !== 'ALL' ? project.target_lang : t('mgAnyLanguage')) +
                row(t('pcParamsAndroid'), t('mgAndroidHint'), 'phone', 'mg-android', false, project.min_android_version ? 'Android ' + project.min_android_version + '+' : '') +
                row(t('lseBrandFilter'), t('mgBrandsHint'), 'shield', 'mg-brands'));
            const results = panel(t('mgGroupResults'),
                (route ? row(t('mgScenario'), t('mgScenarioHint'), 'chart', 'mg-scenario', false, scenarioText) : '') +
                row(t('pfModule'), t('mgImpressionHint'), '', 'mg-feedback') +
                row(t('pcParamsBoost'), t('mgReportsHint'), '', 'mg-reports'));
            const info = panel(t('mgGroupParticipant'),
                row(t('pcParamsInstructions'), t('mgCommentHint'), '', 'mg-instructions'));
            const preview = route && timeline ? '<section class="lf-panel"><h4>' + e(t('mgGroupPreview')) + '</h4><div><details class="lf-schedule"><summary><span><strong>' +
                e(t('mgSchedule')) + '</strong><small>' + e(durationText) + '</small></span></summary>' + timeline +
                '<p class="lf-note">' + e(t('mgPreviewNote')) + '</p></details></div></section>' : '';
            if (!loaded) body = '<p class="lf-note">' + e(t('lmLoading')) + '</p>';
            else if (!route) body = '<p class="lf-note">' + e(t('mgNoRoute')) + '</p>' +
                '<button type="button" class="lf-route-cta" data-lf-action="mg-wizard">' + e(t('mgCreateRoute')) + '</button>' + results + info + audience;
            else body = '<p class="lf-note">' + e(t('mgTermsNewOnly')) + '</p>' +
                panel(t('mgPrimaryRoute'),
                    row(t('mgMutualChannel'), t('mgMutualHint'), 'repeat', 'mg-route-status', false, t(route.status === 'active' ? 'mgEnabled' : 'mgDisabled')) +
                    row(t('mgSourcesEntry'), t('mgSourcesHint'), 'repeat', 'mg-route', false, sourceText) +
                    row(t('mgRetention'), t('mgRetentionHint'), 'activity', 'mg-retention', false, durationText) +
                    row(t('mgVolume'), t('mgVolumeHint'), '', 'mg-volume', false, volumeText)) +
                results + info + audience + preview;
        }
        if (section === 'bridge') {
            const capacity = bridge?.total_slots, occupied = bridge?.free_occupied;
            body = bridge ? '<section class="lf-bridge-card">' + fields([[t('mgChannel'), openState(bridge.status === 'active')],
                [t('mgSlots'), capacity == null || occupied == null ? null : number(occupied) + ' / ' + number(capacity)],
                [t('mgFreeSlots'), bridge.free_available == null ? null : number(bridge.free_available)],
                [t('mgDuration'), '14 ' + t('mgDays')],
                [t('mgCheckpoints'), bridge.control_days?.map(day => 'D' + day).join(' · ')],
                [t('mgOverlimit'), bridge.overlimit_cost == null ? null : number(bridge.overlimit_cost) + ' BUST'],
                [t('mgReports'), bridge.additional_reports?.length]], e) + '</section>' +
                row(t('lcStatusTitle'), openState(bridge.status === 'active'), 'sliders', 'mg-bridge-status') +
                (bridge.next_slot ? row(t('lcBuy', {n:bridge.next_slot,price:number(bridge.next_slot_price)}), '', 'wallet', 'mg-bridge-buy') : '') +
                '<h4>' + e(t('lcControlTitle')) + '</h4><div class="lf-bridge-days">' +
                [1,4,7,10,14].map(day => '<button type="button" data-lf-action="mg-bridge-day-' + day +
                    '" aria-pressed="' + (bridge.control_days || []).includes(day) + '"' + (day === 1 ? ' disabled' : '') + '>D' + day + '</button>').join('') +
                '</div><p>' + e(t('lcControlCost')) + '</p>' +
                row(t('lcBridgeReviews'), '', 'message', 'mg-bridge-reviews') +
                row(t('lfLegacy'), t('lfSettingsFallback'), 'chart', 'legacy') : '<p>' + e(t('mgBridgeMissing')) + '</p>';
        }
        if (section === 'contracts') {
            const control = project.live_project_control;
            const bust = amount => amount == null ? null : number(amount) + ' BUST';
            const reserves = control?.reserves;
            const money = amount => amount == null ? null : number(amount);
            const unit = amount => amount == null ? '' : '$BUST';
            body = '<section class="lf-finance-card"><div class="lf-finance-summary"><div><span>' + e(t('mgPool')) +
                '</span><strong>' + e(money(control?.pool_available) ?? '—') + '</strong><small>' + e(unit(control?.pool_available)) +
                '</small></div><div><span>' + e(t('mgReserved')) + '</span><b>' +
                e(money(reserves?.total ?? control?.reserved_bust) ?? '—') + '</b><small>' +
                e(unit(reserves?.total ?? control?.reserved_bust)) + '</small></div></div>';
            if (reserves) {
                body += '<details class="lf-mg-details"><summary><span>' + e(t('mgReserveBreakdown')) +
                    '</span><svg class="lf-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary>' +
                    fields(['checkpoints','bridge','contracts','scenarios','reviews','extensions']
                        .map(key => [t('mgReserve_' + key), bust(reserves[key])]), e) + '</details>';
            }
            body += '<div class="lf-finance-actions"><button type="button" data-lf-action="mg-pool">' + e(t('mgTopUp')) +
                '</button><button type="button" data-lf-action="mg-pool">' + e(t('mgPoolAction')) + '</button></div></section><p class="lf-note">' +
                e(t('mgAccounting')) + '</p>' +
                row(t('walletTitle'), t('mgPersonalWallet'), 'wallet', 'mg-wallet') +
                '<h4>' + e(t('mgContractRoutes')) + '</h4>' +
                (routes?.filter(route => route.definition && !route.parent_campaign_id && !route.scenario_deleted_at)
                    .map(route => row(route.name || t('mgPrimaryRoute'),
                        t(route.contracts_enabled ? 'mgEnabled' : 'mgDisabled'), 'sliders',
                        'mg-contract-edit-' + Number(route.id))).join('') || '<p>' + e(t('mgNoContractRoutes')) + '</p>') +
                '<p>' + e(t('mgHiring')) + '</p>';
        }
        if (section === 'flow') {
            const control = project.live_project_control;
            const mode = control?.admission_mode;
            const modeLabel = mode === 'instant_install' ? t('mgInstant') : mode === 'request_only' ? t('mgManual') : null;
            body = '<section class="lf-quiet"><h4>' + e(t('mgMutualAdmission')) + '</h4>' +
                row(t('mgMutualAdmission'), modeLabel, 'users', 'mg-admission') + '</section>' +
                '<section class="lf-quiet"><h4>' + e(t('mgProfileFilters')) + '</h4>' +
                row(t('mgProfileFilters'), t('mgProfileScope'), 'sliders', 'mg-profile-filters') + '</section>' +
                '<section class="lf-quiet"><h4>' + e(t('mgPace')) + '</h4>' +
                row(t('mgPace'), '', 'activity', 'mg-pace') + '</section>' +
                '<section class="lf-quiet"><h4>' + e(t('mgQueue')) + '</h4><p class="lf-note">' + e(t('mgQueueMeaning')) + '</p>' +
                row(t('mgQueue'), control?.queue_count == null ? '' : number(control.queue_count), 'inbox', 'mg-queue') +
                '<p class="lf-note">' + e(t('mgContractAdmission')) + '</p></section>';
        }
        if (section === 'campaigns') {
            const primary = mainRoute(project);
            const capacity = project.live_campaign_capacity;
            const additional = routes?.filter(route => route.definition && Number(route.id) !== Number(primary?.id)) || [];
            body = '<p>' + e(t('mgExtraRoutes')) + '</p>' +
                (primary ? row(t('mgPrimaryRoute'), primary.name || '', 'repeat', 'cooperation') : '') +
                (capacity?.limit != null ? '<p>' + e(t('lcgActiveCapacity', {n:capacity.active ?? '—', limit:capacity.limit})) + '</p>' : '') +
                row(t('lcCreate'), '', 'layers', 'mg-campaign-create') +
                (capacity?.next_slot ? row(t('lcgExpandSlots', {price:capacity.next_price}), '', 'wallet', 'mg-campaign-slot') : '') +
                additional.map(route => '<section class="lf-campaign-item"><h4>' + e(route.name || t('lcCampaign')) + '</h4>' +
                    row(t('lceEdit'), route.parent_campaign_id ? t('lrScenario') : '', 'sliders', 'mg-campaign-edit-' + Number(route.id)) +
                    row(t('lcStatusTitle'), t(route.status === 'active' ? 'mgEnabled' : 'mgDisabled'), 'activity', 'mg-campaign-status-' + Number(route.id)) +
                    (!route.parent_campaign_id && routes.filter(candidate => candidate.definition && !candidate.parent_campaign_id && (candidate.status === 'active' || candidate.contracts_enabled)).length > 1 ?
                        '<button type="button" class="lf-row" data-lrs-priority="' + Number(route.id) + '" data-lrs-app="' + Number(project.id || project.app_id) + '" data-lrs-priority-on="' + !route.route_priority + '">' +
                        e(t(route.route_priority ? 'ldxPriorityUnset' : 'ldxPrioritySet')) + '</button>' : '') +
                    (!route.parent_campaign_id ? '<button type="button" class="lf-row" data-lrs-add="' + Number(route.id) +
                        '" data-lrs-app="' + Number(project.id || project.app_id) + '" data-lrs-max-day="' + Number(route.definition.retention?.min_days || route.definition.retention?.days || 14) + '">' + e(t('lrAddScenario')) + '</button>' : '') +
                    (route.parent_campaign_id ? '<button type="button" class="lf-row" data-lrs-remove="' + Number(route.id) +
                        '" data-lrs-app="' + Number(project.id || project.app_id) + '">' + e(t('lcDelete')) + '</button>' :
                        row(t('lcDelete'), '', 'inbox', 'mg-campaign-remove-' + Number(route.id))) + '</section>').join('') +
                row(t('lfLegacy'), t('lfSettingsFallback'), 'chart', 'legacy');
        }
        return '<button class="lf-return" data-lf-action="exit-detail" type="button">‹ ' + e(t('lfManage')) +
            '</button><section class="lf-section lf-management"><h3 tabindex="-1">' + e(t('lf_' + section)) + '</h3>' + body + '</section>';
    }

    function mainRoute(project) {
        const routes = project?.live_campaign_rows?.filter(route => route.definition && !route.parent_campaign_id && !route.scenario_deleted_at) || [];
        return routes.find(item => item.route_priority) || routes.find(item => item.status === 'active' || item.contracts_enabled) || routes[0];
    }

    for (const [action, step] of [['mg-route', 1], ['mg-geo', 'geo'], ['mg-retention', 2], ['mg-scenario', 3], ['mg-volume', 4], ['mg-contract-route', 4]]) {
        settingActions[action] = id => {
            const project = (window.myProjects || []).find(item => Number(item.id || item.app_id) === id);
            const route = mainRoute(project);
            if (route) window.LiveCampaignWizard?.editAt(id, route, step);
            else if (step === 1 && project?.live_campaign_rows) window.LiveCampaignWizard?.open(id);
        };
    }

    settingActions['mg-route-status'] = id => {
        const project = (window.myProjects || []).find(item => Number(item.id || item.app_id) === id);
        const route = mainRoute(project);
        if (route) window.LiveCampaigns?.ownerCampaignAction(id, Number(route.id), 'status');
    };
    settingActions['mg-wizard'] = id => {
        const project = (window.myProjects || []).find(item => Number(item.id || item.app_id) === id);
        const route = mainRoute(project);
        if (route) window.LiveCampaignWizard?.edit(id, route);
        else if (project?.live_campaign_rows) window.LiveCampaignWizard?.open(id);
    };
    for (const [action, method] of [['mg-language','openLanguage'], ['mg-android','openAndroid'],
                                    ['mg-reports','openBoost'], ['mg-instructions','openInstructions']]) {
        settingActions[action] = (id, button, event) => window.ProjectParameters?.[method]('campaign-' + id + '-0', event);
    }
    settingActions['mg-brands'] = id => window.LiveScenarioUI?.brandSettings(id);
    settingActions['mg-feedback'] = id => window.ProjectFeedback?.openSettings(id);

    settingActions['mg-bridge-status'] = (id, button) => window.LiveCampaigns?.ownerBridgeAction(id,'status',button);
    settingActions['mg-bridge-buy'] = (id, button) => window.LiveCampaigns?.ownerBridgeAction(id,'buy',button);
    settingActions['mg-bridge-reviews'] = id => window.LiveCampaigns?.openFeedback(id);
    settingActions['mg-campaign-create'] = id => window.LiveCampaignWizard?.open(id);
    settingActions['mg-campaign-slot'] = id => window.LiveCampaigns?.ownerBuySlot(id);
    window.LFManagement = {sections:areas, area:key => areas.get(key), render, menu,
        act:(action, id, button, event, card) => {
            const bridgeDay = /^mg-bridge-day-(4|7|10|14)$/.exec(action);
            if (bridgeDay) return window.LiveCampaigns?.ownerBridgeAction(id,'day',button,Number(bridgeDay[1]));
            const campaignAction = /^mg-campaign-(edit|status|remove)-(\d+)$/.exec(action);
            if (campaignAction) return window.LiveCampaigns?.ownerCampaignAction(id, Number(campaignAction[2]), campaignAction[1], button);
            const match = /^mg-contract-edit-(\d+)$/.exec(action);
            if (match) {
                const project = (window.myProjects || []).find(item => Number(item.id || item.app_id) === id);
                const route = project?.live_campaign_rows?.find(item => Number(item.id) === Number(match[1]));
                if (route?.definition) return window.LiveCampaignWizard?.editAt(id, route, 4);
            }
            return settingActions[action]?.(id, button, event, card);
        }};
})();
