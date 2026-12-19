/* Owner navigation over the existing project editors and signed API. */
(function () {
    'use strict';
    const areas = new Map([['publication',''], ['cooperation','parameters'], ['bridge','campaigns'], ['contracts','campaigns'], ['flow',''], ['campaigns','campaigns']]);
    const settingActions = {
        'mg-admission': id => window.LiveCampaigns?.openAdmission(id),
        'mg-pace': (id, button) => window.LiveCampaigns?.openPace(id, button),
        'mg-queue': id => window.LiveQueueUI?.ownerQueue(id),
        'mg-profile-filters': () => window.AutoAcceptFilters?.open(),
        'mg-pool': (id, button) => window.LiveCampaigns?.openPool(id, button),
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
        const summaries = {
            bridge:bridge ? t(bridge.status === 'active' ? 'mgEnabled' : 'mgDisabled') : null,
            contracts:control?.pool_available == null ? null : t('mgPool') + ' · ' + number(control.pool_available) + ' BUST',
            flow:control?.queue_count == null ? null : t('mgQueue') + ' · ' + number(control.queue_count),
            publication:visibilityLabel(project,t)
        };
        return groups.map(([label, keys]) => '<section class="lf-section lf-mg-group"><h3>' + e(t(label)) + '</h3>' +
            keys.map(key => row(t('lf_' + key), summaries[key] ?? t('lf_' + key + '_desc'),
                entries.find(entry => entry[0] === key)[1], key)).join('') + '</section>').join('');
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
            body = '<p>' + e(t('mgCooperation')) + '</p>' +
                row(t('mgRoute'), t('mgRouteDesc'), 'repeat', 'mg-route') +
                (mainRoute(project) ? row(t('mgRetention'), '', 'activity', 'mg-retention') +
                    row(t('mgScenario'), '', 'chart', 'mg-scenario') : '');
        }
        if (section === 'bridge') {
            const capacity = bridge?.total_slots, occupied = bridge?.free_occupied;
            body = bridge ? fields([[t('mgChannel'), openState(bridge.status === 'active')],
                [t('mgSlots'), capacity == null || occupied == null ? null : number(occupied) + ' / ' + number(capacity)],
                [t('mgFreeSlots'), capacity == null || occupied == null ? null : number(Math.max(0, capacity - occupied))],
                [t('mgDuration'), '14 ' + t('mgDays')],
                [t('mgCheckpoints'), bridge.control_days?.map(day => 'D' + day).join(' · ')],
                [t('mgOverlimit'), bridge.overlimit_cost == null ? null : number(bridge.overlimit_cost) + ' BUST'],
                [t('mgReports'), bridge.additional_reports?.length]], e) : '<p>' + e(t('mgBridgeMissing')) + '</p>';
        }
        if (section === 'contracts') {
            const control = project.live_project_control;
            const bust = amount => amount == null ? null : number(amount) + ' BUST';
            const reserves = control?.reserves;
            body = fields([[t('mgPool'), bust(control?.pool_available)], [t('mgReserved'), bust(reserves?.total ?? control?.reserved_bust)]], e);
            if (reserves) {
                body += '<details class="lf-mg-details"><summary>' + e(t('mgReserveBreakdown')) + '</summary>' +
                    fields(['checkpoints','bridge','contracts','scenarios','reviews','extensions']
                        .map(key => [t('mgReserve_' + key), bust(reserves[key])]), e) + '</details>';
            }
            body += '<p>' + e(t('mgAccounting')) + '</p>' +
                row(t('mgPoolAction'), '', 'wallet', 'mg-pool') +
                (mainRoute(project) ? row(t('mgContractRoute'), '', 'sliders', 'mg-contract-route') : '') +
                '<p>' + e(t('mgHiring')) + '</p>';
        }
        if (section === 'flow') {
            const control = project.live_project_control;
            const mode = control?.admission_mode;
            const modeLabel = mode === 'instant_install' ? t('mgInstant') : mode === 'request_only' ? t('mgManual') : null;
            body = '<p>' + e(t('mgQueueMeaning')) + '</p>' +
                row(t('mgMutualAdmission'), modeLabel, 'users', 'mg-admission') +
                row(t('mgProfileFilters'), t('mgProfileScope'), 'sliders', 'mg-profile-filters') +
                row(t('mgPace'), '', 'activity', 'mg-pace') +
                row(t('mgQueue'), control?.queue_count == null ? '' : number(control.queue_count), 'inbox', 'mg-queue') +
                '<p>' + e(t('mgContractAdmission')) + '</p>';
        }
        if (section === 'campaigns') {
            const primary = mainRoute(project);
            body = '<p>' + e(t('mgExtraRoutes')) + '</p>' + (primary ? row(t('mgPrimaryRoute'), primary.title || primary.name || '', 'repeat', 'mg-route') : '');
        }
        return '<button class="lf-return" data-lf-action="exit-detail" type="button">‹ ' + e(t('lfManage')) +
            '</button><section class="lf-section lf-management"><h3 tabindex="-1">' + e(t('lf_' + section)) + '</h3>' + body + '</section>';
    }

    function mainRoute(project) {
        const routes = project?.live_campaign_rows?.filter(route => route.definition && !route.parent_campaign_id && !route.scenario_deleted_at) || [];
        return routes.find(item => item.route_priority) || routes.find(item => item.status === 'active' || item.contracts_enabled) || routes[0];
    }

    for (const [action, step] of [['mg-route', 1], ['mg-retention', 2], ['mg-scenario', 3], ['mg-contract-route', 4]]) {
        settingActions[action] = id => {
            const project = (window.myProjects || []).find(item => Number(item.id || item.app_id) === id);
            const route = mainRoute(project);
            if (route) window.LiveCampaignWizard?.editAt(id, route, step);
            else if (step === 1 && project?.live_campaign_rows) window.LiveCampaignWizard?.open(id);
        };
    }

    window.LFManagement = {sections:areas, area:key => areas.get(key), render, menu,
        act:(action, id, button, event, card) => settingActions[action]?.(id, button, event, card)};
})();
