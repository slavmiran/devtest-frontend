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
        'mg-visibility': (id, button, event) => window.openVisibilityModeModal?.(id, event),
        'mg-passport': (id, button, event) => window.openPlayStorePassport?.(id, event),
        'mg-topic': (id, button, event, card) => card?.querySelector('[data-mtp-open]')?.click(),
        'mg-notifications': (id, button, event, card) => card?.querySelector('[data-pf-route]')?.click()
    };

    function fields(items, e) {
        return '<dl class="lf-mg-values">' + items.map(([label, value]) =>
            '<div><dt>' + e(label) + '</dt><dd>' + e(value ?? '—') + '</dd></div>').join('') + '</dl>';
    }

    function render(section, project, row, t, e, number) {
        const campaignRows = project.live_campaign_rows;
        const bridge = campaignRows?.find(campaign => campaign.kind === 'closed_bridge');
        const routes = campaignRows?.filter(campaign => campaign.kind !== 'closed_bridge' && !campaign.scenario_deleted_at);
        const openState = setting => setting == null ? '—' : t(setting ? 'mgEnabled' : 'mgDisabled');
        let body = '';
        if (section === 'publication') {
            const visibility = window.getProjectVisibilityMode?.(project);
            const listing = {public:'mgPublic',hidden_manual:'mgHidden',isolated:'mgIsolated'}[visibility];
            body = fields([[t('mgVisibility'), listing && t(listing)],
                [t('mgMutual'), openState(routes?.some(route => route.status === 'active'))],
                [t('lf_contracts'), openState(campaignRows?.some(route => route.contracts_enabled || route.contracts?.enabled))],
                ['Bridge', openState(bridge ? bridge.status === 'active' : campaignRows ? false : null)]], e) +
                '<p>' + e(t('mgConfigured')) + '</p>' +
                row(t('mgVisibility'), '', 'store', 'mg-visibility') +
                row(t('mgPassport'), t('mgPassportSource'), 'phone', 'mg-passport') +
                row(t('pcLiveTopic'), '', 'message', 'mg-topic') +
                row(t('lcardTelegramTopics'), '', 'sliders', 'mg-notifications');
        }
        if (section === 'cooperation') {
            body = '<p>' + e(t('mgCooperation')) + '</p>' +
                row(t('mgRoute'), t('mgRouteDesc'), 'repeat', 'mg-route');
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
        if (section === 'campaigns') body = '<p>' + e(t('mgExtraRoutes')) + '</p>';
        return '<button class="lf-return" data-lf-action="exit-detail" type="button">‹ ' + e(t('lfManage')) +
            '</button><section class="lf-section lf-management"><h3 tabindex="-1">' + e(t('lf_' + section)) + '</h3>' + body + '</section>';
    }

    settingActions['mg-route'] = id => {
        const project = (window.myProjects || []).find(item => Number(item.id || item.app_id) === id);
        const routes = project?.live_campaign_rows?.filter(route => route.definition && !route.parent_campaign_id && !route.scenario_deleted_at) || [];
        const route = routes.find(item => item.route_priority) || routes.find(item => item.status === 'active' || item.contracts_enabled) || routes[0];
        if (route) window.LiveCampaignWizard?.editAt(id, route, 1);
        else if (project?.live_campaign_rows) window.LiveCampaignWizard?.open(id);
    };

    window.LFManagement = {sections:areas, area:key => areas.get(key), render,
        act:(action, id, button, event, card) => settingActions[action]?.(id, button, event, card)};
})();
