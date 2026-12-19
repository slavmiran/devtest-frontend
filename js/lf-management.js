/* Owner navigation over the existing project editors and signed API. */
(function () {
    'use strict';
    const areas = new Map([['publication',''], ['cooperation','parameters']]);
    const settingActions = {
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
