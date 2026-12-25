/* Owner navigation over the existing project editors and signed API (LF-MGMT-03 / v5.2). */
(function () {
    'use strict';
    const areas = new Map([['publication',''], ['cooperation',''], ['bridge',''], ['contracts',''], ['flow',''], ['campaigns','']]);
    const previewTabs = new Map();
    const draftsByApp = new Map();
    function draftFor(project) {
        const appId = Number(project.id || project.app_id);
        if (!draftsByApp.has(appId) && window.LiveCampaignDraft) {
            draftsByApp.set(appId, window.LiveCampaignDraft.create(project));
        }
        return draftsByApp.get(appId) || null;
    }
    function setDraft(appId, draft) {
        if (draft) draftsByApp.set(Number(appId), draft);
        else draftsByApp.delete(Number(appId));
        window.LFProjectSpace?.paint?.();
    }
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

    function staticRow(label, desc, glyph, value, e) {
        const ico = glyph && window.LFProjectSpace?.icon ? window.LFProjectSpace.icon(glyph) : '';
        return '<div class="lf-static-row">' + ico + '<span class="lf-row-copy"><strong>' + e(label) + '</strong>' +
            (desc ? '<small>' + e(desc) + '</small>' : '') + '</span>' +
            (value !== '' && value != null ? '<em class="lf-value">' + e(value) + '</em>' : '') + '</div>';
    }

    function panel(title, inner, extra = '', cls = '') {
        return '<section class="lf-panel' + (cls ? ' ' + cls : '') + '">' +
            (title ? '<div class="lf-mg-ghead"><span>' + title + '</span>' + extra + '</div>' : '') +
            '<div class="lf-panel-body">' + inner + '</div></section>';
    }

    function fields(items, e) {
        return '<dl class="lf-mg-values">' + items.map(([label, value]) =>
            '<div><dt>' + e(label) + '</dt><dd>' + e(value ?? '—') + '</dd></div>').join('') + '</dl>';
    }

    function visibilityLabel(project, t) {
        const key = {public:'mgPublic',hidden_manual:'mgHidden',isolated:'mgIsolated'}[window.getProjectVisibilityMode?.(project)];
        return key ? t(key) : null;
    }

    function mainRoute(project) {
        const routes = project?.live_campaign_rows?.filter(route => route.definition && !route.parent_campaign_id && !route.scenario_deleted_at) || [];
        return routes.find(item => item.route_priority) || routes.find(item => item.status === 'active' || item.contracts_enabled) || routes[0];
    }

    function routeIssue(route, t) {
        if (!route?.definition) return '';
        const def = route.definition;
        const allowed = def.allowed_sources || (def.source ? [def.source] : []);
        if (allowed.includes('keywords')) {
            const keys = route.keywords || def.keywords || [];
            if (!keys.some(k => k.enabled !== false && !k.is_fallback)) return t('mgNeedsKey');
        }
        if (allowed.includes('web') && def.web?.mode !== 'web_brand' && !String(def.web?.query || '').trim()) {
            return t('mgNeedsWebQuery');
        }
        return '';
    }

    function menu(project, entries, row, t, e, number) {
        const iconFn = window.LFProjectSpace?.icon;
        const ico = name => iconFn ? iconFn(name) : '';
        const control = project.live_project_control;
        const configured = project.live_campaign_rows;
        const bridge = configured?.find(item => item.kind === 'closed_bridge');
        const route = mainRoute(project);
        const def = route?.definition || {};
        const sources = def.allowed_sources || (def.source ? [def.source] : []);
        const sourceLabels = window.lang === 'en' ? {link:'Direct link', web:'Web search', keywords:'Google Play keys'} : {link:'Прямая ссылка', web:'Веб-поиск', keywords:'Ключи Google Play'};
        const sourceText = sources.map(s => sourceLabels[s] || s).join(' · ') || '—';
        const ret = def.retention || {};
        const days = def.preferred_track?.days || ret.days;
        const durShort = ret.min_days && ret.max_days && ret.min_days !== ret.max_days
            ? ret.min_days + '–' + ret.max_days + ' ' + t('mgDays')
            : (days ? days + ' ' + t('mgDays') : '—');
        const volume = def.volume || {};
        const limitVal = volume.limit_mode === 'installs' && Number.isFinite(Number(volume.totalInstalls)) ? number(volume.totalInstalls) : null;
        const limitShort = volume.limit_mode === 'budget' ? t('volModeUnlimited') : (limitVal ? t('mgParticipantsShort', {n:limitVal}) : '—');
        const summaryChip = route ? [durShort, limitVal ? t('mgParticipantsShort', {n:limitVal}) : ''].filter(Boolean).join(' · ') : t('mgStatusDraft');
        const scenarioOn = !!def.activity?.enabled;
        const mutualOn = !!(route && route.status === 'active');
        const contractsOn = !!(route && route.contracts_enabled);

        // Bridge standalone card (never mixed with custom campaign slots!)
        const brActive = !!(bridge && bridge.status === 'active');
        const brCap = Number(bridge?.total_slots || 0);
        const brOcc = Number(bridge?.free_occupied || 0);
        const brFree = bridge?.free_available != null ? Number(bridge.free_available) : Math.max(0, brCap - brOcc);
        const brPct = brCap > 0 ? Math.min(100, Math.round(brOcc * 100 / brCap)) : 0;
        const bridgeCard = '<section class="lf-mg-section">' +
            '<div class="lf-mg-ghead"><span>' + e(t('mgSecBridge')) + '</span></div>' +
            '<div class="lf-mg-card lf-mg-bridge-card">' +
            '<button type="button" class="lf-mg-card-head" data-lf-action="bridge">' +
            ico('link') +
            '<span class="lf-row-copy"><strong>Bridge</strong><small>' + e(t('mgMutualShort')) + '</small></span>' +
            '<em class="lf-mg-state' + (brActive ? ' is-good' : '') + '">' + e(t(bridge ? (brActive ? 'mgStatusBridgeOn' : 'mgStatusBridgeOff') : 'mgDisabled')) + '</em>' +
            ico('chev') + '</button>' +
            (bridge ? '<div class="lf-mg-bridge-body">' +
                '<div class="lf-between"><small class="lf-summary-meta">' + e(t('mgSlotsOccupied')) + '</small><strong class="lf-mg-slots-num">' + e(number(brOcc)) + ' / ' + e(number(brCap)) + ' ' + e(t('extSeatsUnit')) + '</strong></div>' +
                '<div class="lf-meter"><i style="width:' + brPct + '%"></i></div>' +
                '<div class="lf-between"><small class="lf-summary-meta">' + e(t('mgCycle14')) + '</small><small class="lf-summary-meta">' + e(t('mgSlotsFree', {n:number(brFree)})) + '</small></div>' +
            '</div>' : '') +
            '</div></section>';

        // Main cooperation card (status + collapsible read-only summary -> full editor)
        const extraRoutes = (configured || []).filter(item => item.kind !== 'closed_bridge' && item.definition && !item.parent_campaign_id && !item.scenario_deleted_at && Number(item.id) !== Number(route?.id));
        const extraItems = extraRoutes.map(item =>
            '<button type="button" class="lf-mg-extra-item" data-lf-action="campaigns">' +
            '<span class="lf-row-copy"><strong>' + e(item.name || t('lcCampaign')) + '</strong>' +
            '<small>' + e(t(item.contracts_enabled ? 'mgContractsFormat' : 'mgMutualFormat')) + ' · ' + e(t(item.status === 'active' ? 'mgEnabled' : 'mgDisabled')) + '</small></span>' +
            ico('chev') + '</button>'
        ).join('');
        const coopSection = '<section class="lf-mg-section">' +
            '<div class="lf-mg-ghead"><span>' + e(t('mgSecMain')) + '</span></div>' +
            '<div class="lf-mg-card lf-mg-coop-card">' +
            '<button type="button" class="lf-row lf-mg-status-row" data-lf-action="cooperation">' +
            ico('repeat') + '<span class="lf-row-copy"><strong>' + e(t('mgMutualFormat')) + '</strong></span>' +
            '<span class="lf-status-chip' + (mutualOn ? ' is-good' : '') + '"><i></i>' + e(t(!route ? 'mgStatusDraft' : (mutualOn ? 'mgStatusOn' : 'mgStatusOff'))) + '</span></button>' +
            '<button type="button" class="lf-row lf-mg-status-row" data-lf-action="cooperation">' +
            ico('wallet') + '<span class="lf-row-copy"><strong>' + e(t('mgContractsFormat')) + '</strong></span>' +
            '<span class="lf-status-chip' + (contractsOn ? ' is-good' : '') + '"><i></i>' + e(t(contractsOn ? 'mgStatusOn' : 'mgStatusOff')) + '</span></button>' +
            '<details class="lf-mg-details lf-coop-summary">' +
            '<summary><strong>' + e(t('mgCommonTerms')) + '</strong><span class="lf-mg-sum-right"><em>' + e(summaryChip) + '</em>' + ico('down') + '</span></summary>' +
            '<div class="lf-coop-sum-body">' +
            '<dl class="lf-mg-values">' +
            '<div><dt>' + e(t('mgSourcesEntry')) + '</dt><dd>' + e(sourceText) + '</dd></div>' +
            '<div><dt>' + e(t('mgRetention')) + '</dt><dd>' + e(durShort) + '</dd></div>' +
            '<div><dt>' + e(t('mgScenario')) + '</dt><dd>' + e(t(scenarioOn ? 'mgEnabled' : 'mgDisabled')) + '</dd></div>' +
            '<div><dt>' + e(t('mgVolume')) + '</dt><dd>' + e(limitShort) + '</dd></div>' +
            '</dl>' +
            '<button type="button" class="lf-mg-edit-link" data-lf-action="cooperation"><span>' + e(t('mgEditTerms')) + '</span>' + ico('chev') + '</button>' +
            '</div></details>' +
            '</div>' +
            '<div class="lf-mg-extra-card">' +
            '<details class="lf-mg-details lf-extra-details">' +
            '<summary><span class="lf-mg-extra-title">' + ico('route') + '<strong>' + e(t('mgExtraCampaigns')) + '</strong></span><span class="lf-mg-sum-right"><em>' + e(String(extraRoutes.length)) + '</em>' + ico('down') + '</span></summary>' +
            '<div class="lf-extra-body">' +
            (extraItems || '') +
            '<button type="button" class="lf-mg-create-link" data-lf-action="mg-campaign-create">+ ' + e(t('mgAddCampaign')) + '</button>' +
            (extraRoutes.length ? '<button type="button" class="lf-mg-edit-link" data-lf-action="campaigns"><span>' + e(t('mgManageCampaigns')) + '</span>' + ico('chev') + '</button>' : '') +
            '</div></details></div></section>';

        // Shared rules & resources
        const extState = window.LFExtensions?.get?.(Number(project.id || project.app_id));
        const extVal = extState?.data?.capacity && !extState.unavailable
            ? number(extState.data.capacity.used) + ' / ' + number(extState.data.capacity.limit)
            : '';
        const paceMode = control?.policy?.mode;
        const paceLabel = paceMode === 'auto' ? 'Auto' : paceMode === 'manual' ? (window.lang === 'en' ? 'Manual' : 'Ручной') : paceMode === 'free' ? (window.lang === 'en' ? 'Free' : 'Свободный') : '';
        const queueVal = control?.queue_count != null ? t('mgInQueue', {n:number(control.queue_count)}) : paceLabel;
        const poolVal = control?.pool_available == null ? '' : number(control.pool_available) + ' BUST';
        const rulesSection = panel(e(t('mgSecRules')),
            row(t('extManagerTitle'), t('extManagerRowDesc'), 'puzzle', 'ext-manager', false, extVal) +
            row(t('lf_flow'), t('mgDescFlow'), 'activity', 'flow', false, queueVal) +
            row(t('lf_contracts'), t('mgDescContracts'), 'wallet', 'contracts', false, poolVal));

        return '<p class="lf-mg-lead">' + e(t('mgManageLead')) + '</p>' + bridgeCard + coopSection + rulesSection;
    }

    function renderCooperation(project, row, t, e, number) {
        const campaignRows = project.live_campaign_rows;
        const route = mainRoute(project);
        const loaded = Array.isArray(campaignRows);
        const appId = Number(project.id || project.app_id);
        if (!loaded) return '<p class="lf-note">' + e(t('lmLoading')) + '</p>';

        const isDraft = !route;
        const draft = isDraft ? draftFor(project) : null;
        const definition = route?.definition || (draft ? {
            allowed_sources: window.LiveCampaignDraft ? window.LiveCampaignDraft.allowed(draft) : ['link'],
            source: draft.source,
            retention: draft.retention,
            activity: draft.activity,
            country: draft.country,
            volume: draft.volume,
            keywords: draft.keywords,
            web: draft.web,
            contracts: draft.contracts
        } : {});
        const sources = definition.allowed_sources || (definition.source ? [definition.source] : []);
        const sourceLabels = window.lang === 'en' ? {link:'Link', web:'Web', keywords:'Keywords'} : {link:'Ссылка', web:'Web', keywords:'Ключи'};
        const retention = definition.retention || {};
        const scenario = definition.activity || {};
        const preferredDays = definition.preferred_track?.days || retention.days;
        const checkpoints = preferredDays && window.LiveCampaignDraft && ['count','interval'].includes(retention.checkpoint_mode) ?
            window.LiveCampaignDraft.checkpoints(preferredDays, retention.checkpoint_count,
                retention.checkpoint_mode === 'interval' ? retention.checkpoint_interval : null) :
            retention.checkpoints;
        const count = Array.isArray(checkpoints) ? checkpoints.length : null;
        const durationText = retention.min_days && retention.max_days && retention.min_days !== retention.max_days
            ? retention.min_days + '–' + retention.max_days + ' ' + t('mgDays')
            : (preferredDays ? preferredDays + ' ' + t('mgDays') + (count ? ' · ' + t('mgReportCount', {n:count}) : '') : '—');
        const geo = definition.country || t('mgAllCountries');
        const sourceText = sources.map(source => sourceLabels[source] || source).join(' · ') || '—';
        const volume = definition.volume || {};
        const limit = volume.limit_mode === 'installs' && Number.isFinite(Number(volume.totalInstalls)) ? number(volume.totalInstalls) : null;
        const volumeText = volume.limit_mode === 'budget' ? t('volModeUnlimited') :
            (limit && route?.confirmed_installs != null ? number(route.confirmed_installs) + ' / ' + limit : limit || '—');
        const scenarioText = scenario.enabled && Array.isArray(scenario.steps) ?
            t('mgScenarioSteps', {n:scenario.steps.length}) : t(scenario.enabled ? 'mgEnabled' : 'mgDisabled');
        const impSettings = project.live_project_control?.feedback_settings?.impression;
        const impText = impSettings ? t('pfMode_' + impSettings.mode) : '';
        const hasComment = project.owner_comment_visible !== false && !!String(project.instructions || '').trim();
        const hasAccessData = !!(String(project.test_login || '').trim() || String(project.test_password || '').trim() || String(project.test_credentials_note || '').trim());
        const accessEnabled = project.test_access_enabled !== false;
        const accessValue = !hasAccessData ? t('mgAccessNotSet') : accessEnabled ? t('mgEnabled') : t('mgAccessPausedSaved');
        const minRel = Number(project.min_reliability || 0);
        const relText = minRel > 0 ? minRel + '%+' : t('mgNoThreshold');
        const issue = route ? routeIssue(route, t) : '';
        const mutualOn = isDraft ? draft?.draftMutual !== false : route.status === 'active';
        const contractsOn = isDraft ? !!draft?.contracts?.enabled : !!route.contracts_enabled;
        const anyFormatOn = mutualOn || contractsOn;
        const readinessBadge = isDraft
            ? '<span class="lf-readiness is-draft">' + e(t('mgDraftBadge')) + '</span>'
            : '<span class="lf-readiness' + (!anyFormatOn ? ' is-paused' : issue ? ' is-warn' : '') + '">' +
                (anyFormatOn && issue ? '<i class="lf-attention-dot" aria-hidden="true"></i>' : '') +
                e(!anyFormatOn ? t('mgMutualPausedBadge') : (issue || t('mgReady'))) + '</span>';

        let timeline = '';
        if (preferredDays && Array.isArray(checkpoints) && checkpoints.length >= 2 && window.LiveCampaignWizardView) {
            timeline = '<div class="lf-route-timeline">' + window.LiveCampaignWizardView.timeline({
                appId,
                retention:{...retention, days:preferredDays, checkpoints},
                activity:scenario
            }, true) + '</div>';
        }

        const formatPanel = '<section class="lf-panel" data-lf-group="format">' +
            '<div class="lf-mg-ghead"><span>' + e(t('mgGroupFormat')) + '</span>' + readinessBadge + '</div>' +
            '<div class="lf-panel-body">' +
            row(t('mgMutualChannel'), t('mgFormatMutualSub'), 'repeat', 'mg-route-status', false, mutualOn, 'switch', mutualOn ? 'active' : 'muted') +
            row(t('mgContractChannel'), t('mgContractChannelSub'), 'wallet', 'mg-contracts-toggle', false, contractsOn, 'switch', contractsOn ? 'active' : 'muted') +
            row(t('mgContractPayTitle'), t('mgContractPayHint'), '', 'mg-contract-route', false, '', '', 'link-row') +
            '</div></section>' +
            '<p class="lf-note lf-format-note">' + e(t('mgFormatSharedNote')) + '</p>';

        const basePanel = '<section class="lf-panel' + (anyFormatOn ? '' : ' is-route-paused') + '" data-lf-group="base">' +
            '<div class="lf-mg-ghead"><span>' + e(t('mgGroupBaseTerms')) + '</span></div>' +
            '<div class="lf-panel-body">' +
            (!anyFormatOn ? '<p class="lf-route-paused-note">' + e(t('mgMutualPausedBanner')) + '</p>' : '') +
            row(t('mgSourcesEntry'), t('mgSourcesHint'), 'route', 'mg-route', false, sourceText, '', !anyFormatOn ? 'muted' : issue ? 'warn' : 'active') +
            row(t('mgRetention'), t('mgRetentionHint'), 'calendar', 'mg-retention', false, durationText, '', anyFormatOn ? '' : 'muted') +
            row(t('mgVolume'), t('mgVolumeHint'), 'chart', 'mg-volume', false, volumeText, '', anyFormatOn ? '' : 'muted') +
            '</div></section>';

        const results = panel(e(t('mgGroupResults')),
            row(t('mgScenario'), t('mgScenarioHint'), 'target', 'mg-scenario', false, scenarioText, '', scenario.enabled ? 'active-dot' : 'muted') +
            row(t('pfModule'), t('mgImpressionHint'), 'star', 'mg-feedback', false, impText, '', impSettings && impSettings.mode !== 'off' ? 'active' : 'muted') +
            row(t('pcParamsBoost'), t('mgReportsHint'), 'camera', 'mg-reports', false, '', '', 'muted'), '', 'lf-group-results').replace('<section class="lf-panel lf-group-results">', '<section class="lf-panel" data-lf-group="results">');

        const langDisplay = window.LFManagementEditors?.languageLabel
            ? window.LFManagementEditors.languageLabel(project.target_lang, t)
            : (project.target_lang && project.target_lang !== 'ALL' ? project.target_lang : t('mgAnyLanguage'));
        const info = panel(e(t('mgGroupParticipant')),
            row(t('mgOwnerComment'), t('mgOwnerCommentHint'), 'message', 'mg-comment', false, t(hasComment ? 'mgEnabled' : 'mgDisabled'), '', hasComment ? 'active' : 'muted') +
            row(t('mgTestAccess'), t('mgTestAccessHint'), 'key', 'mg-access', false, accessValue, '', hasAccessData && accessEnabled ? 'active' : 'muted') +
            row(t('pcParamsLanguage'), t('mgLanguageRestrictHint'), 'globe', 'mg-language', false, langDisplay, '', project.target_lang && project.target_lang !== 'ALL' ? 'active' : 'muted'), '', 'lf-group-participant').replace('<section class="lf-panel lf-group-participant">', '<section class="lf-panel" data-lf-group="participant">');

        const audience = panel(e(t('mgGroupAudience')),
            row(t('mgGeography'), '', '', 'mg-geo', false, geo) +
            row(t('pcParamsAndroid'), '', '', 'mg-android', false, project.min_android_version ? 'Android ' + project.min_android_version + '+' : t('mgAnyVersion')) +
            row(t('lseBrandFilter'), '', '', 'mg-brands', false, t('mgAnyBrands')) +
            row(t('mgReputation'), '', '', 'mg-reputation', false, relText), '', 'lf-group-audience').replace('<section class="lf-panel lf-group-audience">', '<section class="lf-panel" data-lf-group="audience">');

        const activeTab = previewTabs.get(appId) || 'market';
        const previewCard = window.LFManagementEditors
            ? window.LFManagementEditors.participantPreview(project, route || (draft ? { definition } : null), activeTab, t, e)
            : '';
        const chevSvg = '<svg class="lf-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
        const calSvg = '<svg class="lf-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6M17 2v6M3 11h18"/></svg>';
        const storeSvg = '<svg class="lf-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3 10l2-6h14l2 6M4 10v10h16V10M10 20v-5h4v5"/></svg>';
        const preview = '<section class="lf-panel lf-preview-panel"><div class="lf-mg-ghead"><span>' + e(t('mgGroupPreview')) + '</span></div><div class="lf-panel-body">' +
            (timeline ? '<details class="lf-preview-details"><summary>' + calSvg + '<span class="lf-row-copy"><strong>' + e(t('mgSchedule')) + '</strong><small>' + e(durationText) + '</small></span>' + chevSvg + '</summary>' +
                '<div class="lf-preview-inner">' + timeline + '<p class="lf-note">' + e(t('mgPreviewNote')) + '</p></div></details>' : '') +
            '<details class="lf-preview-details"><summary>' + storeSvg + '<span class="lf-row-copy"><strong>' + e(t('mgParticipantPreview')) + '</strong><small>' + e(t('mgParticipantPreviewHint')) + '</small></span>' + chevSvg + '</summary>' +
                '<div class="lf-preview-inner"><div class="lf-preview-tabs">' +
                '<button type="button" data-lf-action="mg-preview-market" aria-pressed="' + (activeTab !== 'activity') + '">' + e(t('mgTabMarket')) + '</button>' +
                '<button type="button" data-lf-action="mg-preview-activity" aria-pressed="' + (activeTab === 'activity') + '">' + e(t('mgTabActivity')) + '</button></div>' +
                previewCard + '</div></details></div></section>';

        const saveBar = isDraft
            ? '<button type="button" class="lf-route-cta" data-lf-action="mg-save-draft">' + e(t('mgSaveMainRoute')) + '</button>'
            : '';

        return '<p class="lf-mg-lead">' + e(t('mgTermsLead')) + '</p>' +
            formatPanel + basePanel + results + info + audience + preview + saveBar +
            '<p class="lf-note">' + e(t(isDraft ? 'mgDraftExplain' : 'mgTermsNewOnly')) + '</p>';
    }

    function renderBridge(project, bridge, row, t, e, number) {
        if (!bridge) return '<p class="lf-mg-lead">' + e(t('mgBridgeLead')) + '</p><p class="lf-note">' + e(t('mgBridgeMissing')) + '</p>';
        const capacity = Number(bridge.total_slots || 0);
        const occupied = Number(bridge.free_occupied || 0);
        const pct = capacity > 0 ? Math.min(100, Math.round(occupied * 100 / capacity)) : 0;
        const free = bridge.free_available != null ? bridge.free_available : Math.max(0, capacity - occupied);
        const baseSlots = bridge.base_slots != null ? bridge.base_slots : 14;
        const purchased = bridge.purchased_slots != null ? bridge.purchased_slots : Math.max(0, capacity - baseSlots);
        const paidDays = Math.max(0, (bridge.control_days || [1,4,7,10,14]).length - 1);
        const perKd = 10;
        const trackTotal = bridge.overlimit_cost != null ? bridge.overlimit_cost : paidDays * perKd;
        const active = bridge.status === 'active';
        return '<p class="lf-mg-lead">' + e(t('mgBridgeLead')) + '</p>' +
            '<section class="lf-summary-card">' +
            '<div class="lf-summary-top"><div><small class="lf-summary-meta">' + e(t('mgSlots')) + '</small>' +
            '<div class="lf-summary-big">' + e(number(occupied)) + '<small> / ' + e(number(capacity)) + '</small></div></div>' +
            '<span class="lf-pill ' + (active ? 'is-good' : 'is-warn') + '">' + e(t(active ? 'mgEnabled' : 'mgDisabled')) + '</span></div>' +
            '<div class="lf-meter"><i style="width:' + pct + '%"></i></div>' +
            '<div class="lf-between"><small class="lf-summary-meta">' + e(t('mgBridgeBasePurchased', {base:number(baseSlots), purchased:number(purchased)})) + '</small>' +
            '<small class="lf-summary-meta">' + e(t('mgBridgeFreeLeft', {n:number(free)})) + '</small></div>' +
            '<div style="margin-top:10px;border-top:1px solid var(--lf-line);padding-top:4px">' +
            (!active ? row(t('lfoBridgeQuickBtn'), t('lfoBridgeQuickBtnHint'), 'bolt', 'mg-bridge-quick') : '') +
            row(t('lcStatusTitle'), t('mgDescBridge'), 'link', 'mg-bridge-status', false, t(active ? 'mgEnabled' : 'mgDisabled')) +
            (bridge.next_slot ? row(t('lcBuy', {n:bridge.next_slot, price:number(bridge.next_slot_price)}), t('mgBridgeManageSlots'), 'wallet', 'mg-bridge-buy') : '') +
            '</div></section>' +
            panel(e(t('mgBridgeConditions')),
                staticRow(t('mgDuration'), '', 'calendar', '14 ' + t('mgDays'), e) +
                '<div style="padding:10px 13px;border-bottom:1px solid var(--lf-line)">' +
                '<strong style="font:500 14px/19px Commissioner,sans-serif;display:block">' + e(t('lcControlTitle')) + '</strong>' +
                '<div class="lf-bridge-days">' +
                [1,4,7,10,14].map(day => '<button type="button" data-lf-action="mg-bridge-day-' + day +
                    '" aria-pressed="' + (bridge.control_days || []).includes(day) + '"' + (day === 1 ? ' disabled' : '') + '>D' + day + '</button>').join('') +
                '</div><small class="lf-summary-meta">' + e(t('mgBridgePerKd', {total:number(trackTotal)})) + '</small></div>' +
                row(t('mgReports'), t('mgBridgeReportsHint'), 'camera', 'mg-reports', false, bridge.additional_reports?.length != null ? String(bridge.additional_reports.length) : '0') +
                row(t('lcBridgeReviews'), t('mgBridgeTestReviewHint'), 'message', 'mg-bridge-reviews')) +
            panel(e(t('mgBridgeResources')),
                staticRow(t('mgOverlimit'), '', 'wallet', t('mgBridgeOverlimitUnit', {per:number(perKd), total:number(trackTotal)}), e));
    }

    function renderContracts(project, routes, row, t, e, number) {
        const control = project.live_project_control;
        const bust = amount => amount == null ? null : number(amount) + ' BUST';
        const reserves = control?.reserves;
        const availNum = control?.pool_available != null ? Number(control.pool_available) : null;
        const resNum = reserves?.total != null ? Number(reserves.total) : (control?.reserved_bust != null ? Number(control.reserved_bust) : null);
        const totalPool = (availNum || 0) + (resNum || 0);
        const availPct = totalPool > 0 && availNum != null ? Math.round(availNum * 100 / totalPool) : 0;
        const resPct = totalPool > 0 && resNum != null ? Math.max(0, 100 - availPct) : 0;
        const mainRoutes = routes?.filter(route => route.definition && !route.parent_campaign_id && !route.scenario_deleted_at) || [];
        const quotaVal = window.ReviewCredits?.get?.()?.available != null
            ? new Intl.NumberFormat(window.lang === 'en' ? 'en' : 'ru', {maximumFractionDigits:2}).format(Number(window.ReviewCredits.get().available))
            : (window.currentUser?.review_credits != null ? number(window.currentUser.review_credits) : '');
        const reserveKeys = ['checkpoints','bridge','contracts','scenarios','reviews','extensions'].concat(reserves?.impressions != null ? ['impressions'] : []);
        const route = mainRoute(project);
        const def = route?.definition || {};
        const bridge = project.live_campaign_rows?.find(item => item.kind === 'closed_bridge');
        const fmtQ = v => new Intl.NumberFormat(window.lang === 'en' ? 'en' : 'ru', {maximumFractionDigits:2}).format(Number(v || 0)) + ' ⚡';

        // Per-participant $BUST estimate (#11)
        const ret = def.retention || {};
        const prefDays = def.preferred_track?.days || ret.days || 14;
        const cps = Array.isArray(ret.checkpoints) && ret.checkpoints.length ? ret.checkpoints : [1, prefDays];
        const paidKd = Math.max(0, cps.length - 1);
        const kdCost = paidKd * 10;
        const scBonus = def.activity?.enabled ? Number(def.activity.owner_bonus_bust || 0) : 0;
        const impSettings = control?.feedback_settings?.impression;
        const impBonus = impSettings && impSettings.mode !== 'off' ? Number(impSettings.bonus_bust || 0) : 0;
        const mutualTotal = kdCost + scBonus + impBonus;
        let contractRangeText = '';
        if (route?.definition && window.LiveContracts?.range && route.contracts_enabled) {
            try {
                const cr = window.LiveContracts.range(Object.assign({}, route.definition, { allowedSources: route.definition.allowed_sources || [route.definition.source || 'link'], reviews: route.definition.reviews || { config: { mode: 'off' } } }));
                if (Number.isFinite(cr.min) && Number.isFinite(cr.max)) contractRangeText = number(cr.min) + (cr.min === cr.max ? '' : '–' + number(cr.max)) + ' $BUST';
            } catch (_) {}
        }
        const brOver = bridge?.overlimit_cost != null ? Number(bridge.overlimit_cost) : Math.max(0, ((bridge?.control_days || [1,4,7,10,14]).length - 1)) * 10;
        const perPersonRows = [
            [t('mgPerPersonKd', {n: paidKd}), number(kdCost) + ' $BUST'],
            ...(scBonus > 0 ? [[t('mgPerPersonScenario'), number(scBonus) + ' $BUST']] : []),
            ...(impBonus > 0 ? [[t('mgPerPersonImpression'), number(impBonus) + ' $BUST']] : []),
            ...(contractRangeText ? [[t('mgPerPersonContract'), contractRangeText]] : []),
            ...(bridge ? [[t('mgPerPersonBridge'), t('mgPerPersonBridgeFree', {over: number(brOver) + ' $BUST'})]] : [])
        ];
        const perPersonCard = '<section class="lf-est-card"><h4>' + e(t('mgPerPersonTitle')) + '</h4>' +
            fields(perPersonRows, e) +
            '<div class="lf-est-total"><span>' + e(t('mgPerPersonMutual')) + '</span><b>' + e(number(mutualTotal) + ' $BUST') + '</b></div></section>';

        // Project-level Growth Quotas estimate (#10)
        const allowed = def.allowed_sources || (def.source ? [def.source] : ['link']);
        const quotaRows = [];
        let maxSourceQuota = 0;
        if (allowed.includes('link') || (allowed.includes('web') && def.web?.mode === 'web_brand')) {
            quotaRows.push([t('mgQuotaSourceLink'), fmtQ(0)]);
        }
        if (allowed.includes('web') && def.web?.mode !== 'web_brand') {
            quotaRows.push([t('mgQuotaSourceWeb'), fmtQ(0.15)]);
            maxSourceQuota = Math.max(maxSourceQuota, 0.15);
        }
        if (allowed.includes('keywords')) {
            quotaRows.push([t('mgQuotaSourceKeys'), fmtQ(0.25)]);
            maxSourceQuota = Math.max(maxSourceQuota, 0.25);
        }
        let scQuota = 0;
        if (def.activity?.enabled) {
            if (window.LiveScenarioEditor?.cost) {
                const scCost = window.LiveScenarioEditor.cost(def.activity);
                scQuota = Number(scCost?.quota || 0) / 100;
            }
            if (!scQuota) {
                const steps = Array.isArray(def.activity.steps) ? def.activity.steps : [];
                const rounds = Math.max(1, Number(def.activity.iterations_count || 1));
                const proofs = steps.filter(st => st?.require_proof || st?.proof_required).length;
                const qs = steps.filter(st => st?.question && String(st.question.text || st.question).trim()).length;
                const hasVideo = def.activity.final_proof_type === 'video' ? 1 : 0;
                scQuota = Math.round(rounds * (0.50 + 0.20 * Math.min(5, proofs) + 0.15 * Math.min(12, qs) + 0.25 * hasVideo) * 100) / 100;
            }
            quotaRows.push([t('mgQuotaScenario'), fmtQ(scQuota)]);
        }
        const totalMaxQuota = Math.round((maxSourceQuota + scQuota) * 100) / 100;
        const quotaCard = '<section class="lf-est-card"><h4>' + e(t('mgQuotaEstimateTitle')) + '</h4>' +
            fields(quotaRows, e) +
            '<div class="lf-est-total"><span>' + e(t('mgQuotaTotal')) + '</span><b>' + e(fmtQ(totalMaxQuota)) + '</b></div>' +
            '<button type="button" class="lf-mg-edit-link" data-rv-wallet><span>' + e(t('mgQuotaManage')) + (quotaVal ? ' · ' + e(quotaVal) + ' ⚡' : '') + '</span>' + (window.LFProjectSpace?.icon ? window.LFProjectSpace.icon('chev') : '›') + '</button></section>';

        return '<p class="lf-mg-lead">' + e(t('mgContractsLead')) + '</p>' +
            '<section class="lf-summary-card lf-finance-card">' +
            '<small class="lf-summary-meta">' + e(t('mgBudgetTitle')) + '</small>' +
            '<div class="lf-finance-grid lf-fin-top">' +
            '<div><small>' + e(t('mgBudgetAvail')) + '</small><div class="lf-summary-big">' + e(availNum == null ? '—' : number(availNum)) + '</div><small>$BUST</small></div>' +
            '<div><small>' + e(t('mgBudgetReserved')) + '</small><div class="lf-summary-big is-warn">' + e(resNum == null ? '—' : number(resNum)) + '</div><small>$BUST</small></div>' +
            '</div>' +
            (totalPool > 0 ? '<div class="lf-fin-bar" aria-hidden="true"><i class="is-avail" style="width:' + availPct + '%"></i><i class="is-res" style="width:' + resPct + '%"></i></div>' : '') +
            '<div class="lf-fin-row-wrap">' + row(t('mgPoolDepositWithdraw'), '', '', 'mg-pool') + '</div>' +
            (reserves ? '<details class="lf-mg-details"><summary><span>' + e(t('mgReserveBreakdown')) +
                '</span><svg class="lf-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary>' +
                fields(reserveKeys.map(key => [t('mgReserve_' + key), bust(reserves[key])]), e) + '</details>' : '') +
            '</section>' +
            perPersonCard +
            quotaCard +
            panel('',
                row(t('mgOpsHistory'), '', 'clock', 'mg-wallet')) +
            '<p class="lf-note lf-ledger-note">' + e(t('mgLedgerNote')) + '</p>' +
            panel(e(t('mgContractRoutes')),
                mainRoutes.map((route, idx) => row(route.name || t('mgPrimaryRoute'),
                    idx === 0 ? t('mgContractMainHint') : t('mgContractExtraHint'), 'sliders', 'mg-contract-edit-' + Number(route.id), false,
                    t(route.contracts_enabled ? 'mgEnabled' : 'mgDisabled'))).join('') ||
                '<p class="lf-note" style="padding:12px">' + e(t('mgNoContractRoutes')) + '</p>') +
            '<p class="lf-note">' + e(t('mgAccounting')) + '</p>' +
            '<p class="lf-note">' + e(t('mgHiring')) + '</p>';
    }

    function renderFlow(project, row, t, e, number) {
        const control = project.live_project_control;
        const mode = control?.admission_mode;
        const modeLabel = mode === 'instant_install' ? t('mgInstant') : mode === 'request_only' ? t('mgManual') : '';
        const paceMode = control?.policy?.mode;
        const paceLabel = paceMode === 'auto' ? 'Auto' : paceMode === 'manual' ? (window.lang === 'en' ? 'Manual' : 'Ручной') : paceMode === 'free' ? (window.lang === 'en' ? 'Free' : 'Свободный') : '';
        return '<p class="lf-mg-lead">' + e(t('mgFlowLead')) + '</p>' +
            '<p class="lf-note lf-flow-note">' + e(t('mgFlowCompatNote')) + '</p>' +
            panel(e(t('mgFlowGroup1')),
                row(t('mgMutualAdmission'), t('mgFlowAdmissionHint'), 'users', 'mg-admission', false, modeLabel) +
                row(t('mgProfileFilters'), t('mgFlowFiltersHint'), 'sliders', 'mg-profile-filters')) +
            '<p class="lf-note">' + e(t('mgContractAdmission')) + '</p>' +
            panel(e(t('mgFlowGroup2')),
                row(t('mgPace'), t('mgFlowPaceHint'), 'activity', 'mg-pace', false, paceLabel)) +
            panel(e(t('mgFlowGroup3')),
                row(t('mgQueue'), t('mgFlowQueueHint'), 'inbox', 'mg-queue', false, control?.queue_count == null ? '' : String(number(control.queue_count)))) +
            '<p class="lf-note">' + e(t('mgQueueMeaning')) + '</p>';
    }

    function renderPublication(project, routes, bridge, campaignRows, row, t, e) {
        const openState = setting => setting == null ? '—' : t(setting ? 'mgEnabled' : 'mgDisabled');
        return '<p class="lf-mg-lead">' + e(t('mgPubLead')) + '</p>' +
            panel(e(t('mgPubMarket')),
                row(t('mgVisibility'), t('mgPubVisibilityHint'), 'eye', 'visibility', false, visibilityLabel(project, t) || '') +
                row(t('mgAnnouncement'), '', 'send', 'mg-topic') +
                row(t('mgPubCardPreview'), t('mgPubCardPreviewHint'), 'store', 'cooperation')) +
            panel(e(t('mgPubData')),
                row(t('mgPassport'), t('mgPassportSource'), 'phone', 'mg-passport')) +
            '<div class="lf-summary-card">' + fields([
                [t('mgMutual'), openState(routes?.some(route => route.status === 'active'))],
                [t('lf_contracts'), openState(campaignRows?.some(route => route.contracts_enabled || route.contracts?.enabled))],
                ['Bridge', openState(bridge ? bridge.status === 'active' : campaignRows ? false : null)]
            ], e) + '<p class="lf-note" style="margin:6px 0 0">' + e(t('mgConfigured')) + '</p></div>';
    }

    function renderCampaigns(project, routes, row, t, e, number) {
        const primary = mainRoute(project);
        const capacity = project.live_campaign_capacity;
        const additional = routes?.filter(route => route.definition && Number(route.id) !== Number(primary?.id)) || [];
        const appId = Number(project.id || project.app_id);
        return '<p class="lf-mg-lead">' + e(t('mgCampaignsLead')) + '</p>' +
            panel(e(t('mgRoutesGroup')),
                (primary ? row(primary.name || t('mgPrimaryRoute'), t('mgPrimaryBadge'), 'route', 'cooperation') : '') +
                row(t('mgAddCampaign'), t('mgAddCampaignHint'), 'plus', 'mg-campaign-create')) +
            panel(e(t('mgCapacity')),
                staticRow(t('mgActiveSlots'), capacity?.limit != null ? t('lcgActiveCapacity', {n:capacity.active ?? '—', limit:capacity.limit}) : '', 'grid',
                    capacity?.limit != null ? (capacity.active ?? '—') + ' / ' + capacity.limit : '—', e) +
                (capacity?.next_slot ? row(t('lcgExpandSlots', {price:capacity.next_price}), '', 'wallet', 'mg-campaign-slot') : '')) +
            '<p class="lf-note">' + e(t('mgExtraRoutes')) + '</p>' +
            additional.map(route => '<section class="lf-campaign-item"><header><h4>' + e(route.name || t('lcCampaign')) + '</h4>' +
                '<span class="lf-pill ' + (route.status === 'active' ? 'is-good' : 'is-warn') + '">' + e(t(route.status === 'active' ? 'mgEnabled' : 'mgDisabled')) + '</span></header><div>' +
                row(t('lceEdit'), route.parent_campaign_id ? t('lrScenario') : '', 'sliders', 'mg-campaign-edit-' + Number(route.id)) +
                row(t('lcStatusTitle'), t(route.status === 'active' ? 'mgEnabled' : 'mgDisabled'), 'activity', 'mg-campaign-status-' + Number(route.id)) +
                (!route.parent_campaign_id && routes.filter(candidate => candidate.definition && !candidate.parent_campaign_id && (candidate.status === 'active' || candidate.contracts_enabled)).length > 1 ?
                    '<button type="button" class="lf-row" data-lrs-priority="' + Number(route.id) + '" data-lrs-app="' + appId + '" data-lrs-priority-on="' + !route.route_priority + '">' +
                    e(t(route.route_priority ? 'ldxPriorityUnset' : 'ldxPrioritySet')) + '</button>' : '') +
                (!route.parent_campaign_id ? '<button type="button" class="lf-row" data-lrs-add="' + Number(route.id) +
                    '" data-lrs-app="' + appId + '" data-lrs-max-day="' + Number(route.definition.retention?.min_days || route.definition.retention?.days || 14) + '">' + e(t('lrAddScenario')) + '</button>' : '') +
                (route.parent_campaign_id ? '<button type="button" class="lf-row" data-lrs-remove="' + Number(route.id) +
                    '" data-lrs-app="' + appId + '">' + e(t('lcDelete')) + '</button>' :
                    row(t('lcDelete'), '', 'archive', 'mg-campaign-remove-' + Number(route.id))) +
                '</div></section>').join('');
    }

    function render(section, project, row, t, e, number) {
        const campaignRows = project.live_campaign_rows;
        const bridge = campaignRows?.find(campaign => campaign.kind === 'closed_bridge');
        const routes = campaignRows?.filter(campaign => campaign.kind !== 'closed_bridge' && !campaign.scenario_deleted_at);
        let body = '';
        if (section === 'publication') body = renderPublication(project, routes, bridge, campaignRows, row, t, e);
        else if (section === 'cooperation') body = renderCooperation(project, row, t, e, number);
        else if (section === 'bridge') body = renderBridge(project, bridge, row, t, e, number);
        else if (section === 'contracts') body = renderContracts(project, routes, row, t, e, number);
        else if (section === 'flow') body = renderFlow(project, row, t, e, number);
        else if (section === 'campaigns') body = renderCampaigns(project, routes, row, t, e, number);
        const appId = Number(project.id || project.app_id);
        const iconFn = window.LFProjectSpace?.icon;
        const backIcon = iconFn ? iconFn('back') : '‹';
        const settingsIcon = iconFn ? iconFn('settings') : '⚙';
        const pinned = document.getElementById('project-card-' + appId)?.querySelector('[data-pp-pin][aria-pressed="true"]');
        const pinBadge = pinned && iconFn ? '<span class="lf-header-pin" role="img" aria-label="' + e(t('ppUnpin')) + '">' + iconFn('pin') + '</span>' : '';
        const projectName = project.name || project.package_name || 'LIVE';
        return '<section class="lf-section lf-management">' +
            '<header class="lf-project-head lf-sub-head">' +
            '<button class="lf-icon-button lf-sub-back" data-lf-action="exit-detail" type="button" aria-label="' + e(t('lfManage')) + '">' + backIcon + '</button>' +
            '<div class="lf-sub-title"><h3 class="lf-mg-title" tabindex="-1">' + e(t('lf_' + section)) + '</h3>' +
            '<small>' + e(projectName) + ' · ' + e(t('lfManage')) + '</small></div>' +
            '<button class="lf-icon-button" type="button" data-lf-action="settings" aria-label="' + e(t('lfSettings')) + '">' + settingsIcon + pinBadge + '</button>' +
            '</header>' + body + '</section>';
    }

    for (const [action, step] of [['mg-route', 1], ['mg-geo', 'geo'], ['mg-retention', 2], ['mg-scenario', 3], ['mg-volume', 'volume'], ['mg-contract-route', 'contracts']]) {
        settingActions[action] = id => {
            const project = (window.myProjects || []).find(item => Number(item.id || item.app_id) === id);
            if (!project) return;
            const route = mainRoute(project);
            if (route) window.LiveCampaignWizard?.editAt(id, route, step);
            else if (window.LiveCampaignWizard?.editDraftAt) {
                const draft = draftFor(project);
                if (draft) window.LiveCampaignWizard.editDraftAt(id, draft, step, updated => setDraft(id, updated));
            }
        };
    }

    settingActions['mg-route-status'] = async (id, button) => {
        const project = (window.myProjects || []).find(item => Number(item.id || item.app_id) === id);
        if (!project) return;
        const route = mainRoute(project);
        if (!route) {
            const draft = draftFor(project);
            if (draft) {
                draft.draftMutual = draft.draftMutual === false;
                setDraft(id, draft);
            }
            return;
        }
        if (button) button.disabled = true;
        try {
            await window.LiveCampaigns?.ownerCampaignAction(id, Number(route.id), 'toggle-status', button);
        } finally {
            if (button && button.isConnected) button.disabled = false;
        }
    };
    settingActions['mg-contracts-toggle'] = async (id, button) => {
        const project = (window.myProjects || []).find(item => Number(item.id || item.app_id) === id);
        if (!project) return;
        const route = mainRoute(project);
        if (!route) {
            const draft = draftFor(project);
            if (!draft) return;
            if (!draft.contracts?.enabled) {
                window.LiveCampaignWizard?.editDraftAt?.(id, draft, 'contracts', updated => setDraft(id, updated), { autoEnableContracts: true });
            } else {
                draft.contracts.enabled = false;
                setDraft(id, draft);
            }
            return;
        }
        if (!route.contracts_enabled) {
            window.LiveCampaignWizard?.editAt?.(id, route, 'contracts', { autoEnableContracts: true });
            return;
        }
        if (button) button.disabled = true;
        try {
            await window.LiveContracts?.toggleOwner?.(Number(route.id), id);
        } finally {
            if (button && button.isConnected) button.disabled = false;
        }
    };
    settingActions['mg-save-draft'] = async (id, button) => {
        const project = (window.myProjects || []).find(item => Number(item.id || item.app_id) === id);
        if (!project || !window.LiveCampaignWizard?.createRouteFromDraft) return;
        const draft = draftFor(project);
        if (!draft) return;
        if (button) button.disabled = true;
        try {
            await window.LiveCampaignWizard.createRouteFromDraft(id, draft, {
                status: 'paused',
                enableContracts: !!draft.contracts?.enabled
            });
            draftsByApp.delete(id);
            if (window.showToast) window.showToast(window.t('lcgCreatedPaused', {}, window.lang === 'en' ? 'en' : 'ru'));
        } catch (_) {
            if (window.showToast) window.showToast(window.t('lcgSaveFailed', {}, window.lang === 'en' ? 'en' : 'ru'));
        } finally {
            if (button && button.isConnected) button.disabled = false;
        }
    };
    settingActions['mg-bridge-quick'] = id => {
        if (window.LFOnboarding?.openBridgeQuickLaunch) return window.LFOnboarding.openBridgeQuickLaunch(id, { fromBridgeSection: true });
    };
    settingActions['mg-wizard'] = id => {
        window.LFProjectSpace?.openSection?.(id, 'cooperation');
    };
    settingActions['mg-language'] = (id, button, event) => {
        const project = (window.myProjects || []).find(item => Number(item.id || item.app_id) === id);
        if (project && window.LFManagementEditors?.openLanguage) return window.LFManagementEditors.openLanguage(project);
        return window.ProjectParameters?.openLanguage('campaign-' + id + '-0', event);
    };
    for (const [action, method] of [['mg-android','openAndroid'], ['mg-reports','openBoost']]) {
        settingActions[action] = (id, button, event) => window.ProjectParameters?.[method]('campaign-' + id + '-0', event);
    }
    settingActions['mg-comment'] = id => {
        const project = (window.myProjects || []).find(item => Number(item.id || item.app_id) === id);
        if (project && window.LFManagementEditors) window.LFManagementEditors.openComment(project);
    };
    settingActions['mg-access'] = id => {
        const project = (window.myProjects || []).find(item => Number(item.id || item.app_id) === id);
        if (project && window.LFManagementEditors) window.LFManagementEditors.openAccess(project);
    };
    settingActions['mg-reputation'] = id => {
        const project = (window.myProjects || []).find(item => Number(item.id || item.app_id) === id);
        if (project && window.LFManagementEditors) window.LFManagementEditors.openReputation(project);
    };
    settingActions['mg-instructions'] = settingActions['mg-comment'];
    settingActions['mg-brands'] = id => window.LiveScenarioUI?.brandSettings(id);
    settingActions['mg-feedback'] = id => window.ProjectFeedback?.openSettings(id);
    settingActions['mg-bridge-status'] = (id, button) => window.LiveCampaigns?.ownerBridgeAction(id,'status',button);
    settingActions['mg-bridge-buy'] = (id, button) => window.LiveCampaigns?.ownerBridgeAction(id,'buy',button);
    settingActions['mg-bridge-reviews'] = id => window.LiveCampaigns?.openFeedback(id);
    settingActions['mg-campaign-create'] = id => window.LiveCampaignWizard?.open(id);
    settingActions['mg-campaign-slot'] = id => window.LiveCampaigns?.ownerBuySlot(id);
    settingActions['mg-preview-market'] = id => { previewTabs.set(id, 'market'); window.LFProjectSpace?.paint?.(); };
    settingActions['mg-preview-activity'] = id => { previewTabs.set(id, 'activity'); window.LFProjectSpace?.paint?.(); };

    window.LFManagement = {
        sections: areas,
        area: key => areas.get(key),
        render,
        menu,
        setDraft,
        draftFor,
        act: (action, id, button, event, card) => {
            const bridgeDay = /^mg-bridge-day-(4|7|10|14)$/.exec(action);
            if (bridgeDay) return window.LiveCampaigns?.ownerBridgeAction(id,'day',button,Number(bridgeDay[1]));
            const campaignAction = /^mg-campaign-(edit|status|remove)-(\d+)$/.exec(action);
            if (campaignAction) return window.LiveCampaigns?.ownerCampaignAction(id, Number(campaignAction[2]), campaignAction[1], button);
            const match = /^mg-contract-edit-(\d+)$/.exec(action);
            if (match) {
                const project = (window.myProjects || []).find(item => Number(item.id || item.app_id) === id);
                const route = project?.live_campaign_rows?.find(item => Number(item.id) === Number(match[1]));
                if (route?.definition) return window.LiveCampaignWizard?.editAt(id, route, 'contracts');
            }
            return settingActions[action]?.(id, button, event, card);
        }
    };
})();
