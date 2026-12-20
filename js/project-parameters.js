/* Project requirements: compact metrics footer and focused settings actions. */
(function () {
    'use strict';

    var expanded = new Set();
    var targets = new Map();
    var changes = new Map();
    var emailPending = false;
    var languageProjectKey = '';
    var languageTrigger = null;
    var emailSettingsTrigger = null;
    var instructionsProjectKey = '';
    var instructionsTrigger = null;
    var CHEVRON = '<svg viewBox="0 0 10 6" fill="none" aria-hidden="true"><path d="M1 1L5 5L9 1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var ICONS = {
        document:'<path d="M6 3h8l4 4v14H6zM14 3v5h5M9 12h6M9 16h6"/>',
        market:'<path d="m3 11 18-7v16l-18-6zM7 15l2 6h4l-2-5M7 10v5"/>',
        chat:'<path d="M21 11a8 8 0 0 1-8 8H7l-5 3 2-6a8 8 0 1 1 17-5z"/>',
        pin:'<path d="m16 3 5 5-3 1-4 5v4l-2 2-3-7-6-3 2-2h4l5-4zM9 15l-6 6"/>',
        edit:'<path d="M12 4H4v16h16v-8M17 3l4 4-9 9-5 1 1-5z"/>',
        archive:'<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v12h14V9M10 13h4"/>',
        bell:'<path d="M5 17h14l-2-3V8a5 5 0 0 0-10 0v6zM10 21h4"/>',
        reviews: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>',
        clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
        language: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18z"/>',
        android: '<path d="m7 6-2-3m12 3 2-3M4 14v-3a8 8 0 0 1 16 0v3zM8 9h.01M16 9h.01M7 14v6m10-6v6M4 17h16"/>',
        email: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 6 8 7 8-7"/>',
        camera: '<path d="M4 7h4l2-3h4l2 3h4v13H4z"/><circle cx="12" cy="13" r="4"/>',
        flask: '<path d="M9 3h6M10 3v6L4 19a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2L14 9V3M7 15h10"/>',
        instructions: '<path d="M7 4h10a2 2 0 0 1 2 2v14H7a2 2 0 0 0-2 2V6a2 2 0 0 1 2-2z"/><path d="M9 9h7M9 13h7M9 17h4"/>',
    };

    function text(key, params) {
        return window.t(key, params || {}, typeof lang !== 'undefined' ? lang : 'en');
    }
    function esc(value) { return window.escapeHTML(String(value == null ? '' : value)); }
    function parameterId(project) { return project._parametersRef || Number(project.id || project.app_id); }
    function target(project) { return targets.get(String(project._parametersRef || '')); }
    function projectKey(project) {
        if (project._parametersKey) return project._parametersKey;
        return Number(project.id || project.app_id || 0) + ':' + Math.max(1, Number(project.run_iteration || 1));
    }
    function projects() { return typeof myProjects !== 'undefined' && Array.isArray(myProjects) ? myProjects : []; }
    function projectById(id) {
        var adapter=targets.get(String(id));
        if(adapter){
            var value=adapter.get();
            return value ? Object.assign({},value,{_parametersRef:String(id),_parametersKey:adapter.key}) : null;
        }
        return projects().find(function(project){return Number(project.id || project.app_id)===Number(id);});
    }
    function projectByKey(key) {
        for(var entry of targets.entries()){if(entry[1].key===key)return projectById(entry[0]);}
        return projects().find(function(project){return projectKey(project)===key;});
    }
    function userEmail() {
        return String(typeof getCurrentUserEmail === 'function' ? getCurrentUserEmail() : (window.App && window.App.userEmail || '')).trim();
    }
    function emailPreferenceOn() {
        if (window.App && typeof window.App.emailProjectsEnabled === 'boolean') return window.App.emailProjectsEnabled;
        return projects().some(emailOn);
    }
    // Email-project consent belongs to the account, not to a particular card.
    // The API mirrors the effective account preference to every own project.
    function emailOn(project) { return project.accepts_email_testers === true; }
    function androidVersion(project) {
        return typeof normalizeMinAndroidVersion === 'function' ? normalizeMinAndroidVersion(project.min_android_version) : Number(project.min_android_version || 0);
    }
    function language(project) {
        var code = String(project.target_lang || 'ALL').toUpperCase();
        return ['RU', 'EN'].includes(code) ? code : 'ALL';
    }
    function boostMeta(project) {
        var campaign = project.screenshot_boost_campaign || {};
        var reward = Math.max(0, Number(campaign.reward_bust || 0));
        var pool = Math.max(0, Number(campaign.pool_remaining || 0));
        var enabled = campaign.enabled === true;
        return {
            reward: reward,
            pool: pool,
            on: enabled && reward > 0 && pool >= reward,
            reports: reward > 0 ? Math.floor((pool + 1e-8) / reward) : 0,
            depleted: enabled && reward > 0 && pool + 1e-8 < reward
        };
    }
    function boostCueHtml() {
        return '<span class="pc-project-params__boost-cue" title="' + esc(text('pcParamsBoostDepletedHint')) + '" aria-hidden="true"></span>';
    }
    function relocateBoostCue(panel, open) {
        var cue = panel && panel.querySelector('.pc-project-params__boost-cue');
        var slot = panel && panel.querySelector(open
            ? '.pc-project-params__boost-cue-slot--pool'
            : '.pc-project-params__boost-cue-slot--head');
        if (!cue || !slot || cue.parentElement === slot) return;
        var from = cue.getBoundingClientRect();
        slot.appendChild(cue);
        var to = cue.getBoundingClientRect();
        if (!from.width || !to.width) return;
        var dx = from.left - to.left;
        var dy = from.top - to.top;
        if ((Math.abs(dx) < 1 && Math.abs(dy) < 1) || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
        cue.animate(
            [{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }],
            { duration: 240, easing: 'cubic-bezier(.2,.7,.2,1)' }
        );
    }
    function amount(value) { return typeof formatScreenshotBoostAmount === 'function' ? formatScreenshotBoostAmount(value) : String(value); }
    function plural(count, one, few, many) {
        if (typeof lang === 'undefined' || lang !== 'ru') return text(count === 1 ? one : many, { count: count });
        var mod100 = count % 100;
        var mod10 = count % 10;
        return text(mod100 >= 11 && mod100 <= 19 ? many : mod10 === 1 ? one : mod10 >= 2 && mod10 <= 4 ? few : many, { count: count });
    }
    function commentContent(project) {
        return !!(String(project && project.instructions || '').trim()
            || String(project && project.test_login || '').trim()
            || String(project && project.test_password || '').trim()
            || String(project && project.test_credentials_note || '').trim());
    }
    function commentShown(project) {
        return !!(project && project.owner_comment_visible !== false && commentContent(project));
    }
    function hasCredentials(project) {
        return !!(String(project && project.test_login || '').trim()
            || String(project && project.test_password || '').trim()
            || String(project && project.test_credentials_note || '').trim());
    }
    function commentValue(project) {
        if (commentShown(project)) return text('pcParamsOn');
        if (project && project.owner_comment_visible === false && commentContent(project)) return text('pcParamsOff');
        return text('pcParamsInstructionsEmpty');
    }
    function commentValueHtml(project) {
        var value = commentValue(project);
        if (!(commentShown(project) && hasCredentials(project))) return esc(value);
        var icon = (window.PaidAppSetup && typeof window.PaidAppSetup.keyIcon === 'function')
            ? window.PaidAppSetup.keyIcon('pc-project-param__key')
            : '';
        return '<span class="pc-project-param__on">' + esc(value) + '</span><span class="pc-project-param__plus" aria-hidden="true">+</span>' + icon;
    }
    function activeCount(project) {
        var adapter=target(project); if(adapter && adapter.activeCount){var count=Number(adapter.activeCount(project));return Number.isFinite(count)?Math.max(0,Math.trunc(count)):0;}
        return Number(project.phase !== 'live' && project.request_reviews !== false) + Number(language(project) !== 'ALL') + Number(androidVersion(project) > 0)
            + Number(boostMeta(project).on) + Number(project.test_mode === 'email_list') + Number(commentShown(project));
    }
    function icon(name, className) {
        return '<svg' + (className ? ' class="' + className + '"' : '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>';
    }
    function pending(project, field) {
        var adapter=target(project); if(adapter)return !!adapter.busy();
        var change = changes.get(projectKey(project) + ':' + field);
        return !!(change && change.pending) || (field === 'accepts_email_testers' && emailPending);
    }
    function tile(project, field, label, value, iconName, on, action, toggle) {
        var busy = pending(project, field);
        return '<button type="button" class="pc-project-param' + (on ? ' is-active' : '') + '" data-project-param="' + field + '" onclick="' + action + '"' +
            (toggle ? ' role="switch" aria-checked="' + on + '"' : ' aria-haspopup="dialog"') + ' aria-label="' + esc(text(label) + ': ' + value) + '"' + (busy ? ' disabled aria-busy="true"' : '') + '>' +
            '<span class="pc-project-param__label">' + icon(iconName) + '<span>' + esc(text(label)) + '</span></span>' +
            '<span class="pc-project-param__value' + (toggle ? ' pc-project-param__value--state' : '') + '">' + esc(value) + '</span>' +
            (!toggle ? '<span class="pc-project-param__edit" aria-hidden="true">' + CHEVRON + '</span>' : '') + '</button>';
    }
    function commentTile(project, id) {
        var busy = pending(project, 'instructions');
        var on = commentShown(project);
        var value = commentValue(project);
        var ariaExtra = (on && hasCredentials(project)) ? (' + ' + text('credentialsTitle')) : '';
        return '<button type="button" class="pc-project-param' + (on ? ' is-active' : '') + (on && hasCredentials(project) ? ' has-key' : '') + '" data-project-param="instructions" onclick="ProjectParameters.openInstructions(' + id + ',event)" aria-haspopup="dialog" aria-label="' + esc(text('pcParamsInstructions') + ': ' + value + ariaExtra) + '"' + (busy ? ' disabled aria-busy="true"' : '') + '>' +
            '<span class="pc-project-param__label">' + icon('instructions') + '<span>' + esc(text('pcParamsInstructions')) + '</span></span>' +
            '<span class="pc-project-param__value">' + commentValueHtml(project) + '</span>' +
            '<span class="pc-project-param__edit" aria-hidden="true">' + CHEVRON + '</span></button>';
    }
    function content(project) {
        var id = parameterId(project);
        var argument = esc(JSON.stringify(id));
        var adapter = target(project);
        var live = adapter?.liveControls?.();
        var paceNotice = live && window.LivePaceSignals ? LivePaceSignals.inline(live.signals,live.paused) : null;
        var appId = Number(project.id || project.app_id);
        var open = adapter?.inline || expanded.has(projectKey(project));
        var count = activeCount(project);
        var version = androidVersion(project);
        var code = language(project);
        var boost = boostMeta(project);
        var depleted = boost.depleted;
        var toggleLabel = text(open ? 'pcParamsCollapse' : 'pcParamsExpand');
        var languageValue = code === 'RU' ? '🇷🇺 RU' : code === 'EN' ? '🇬🇧 EN' : live ? text('lcAnyLanguage') : 'ALL';
        var onLabel = text('pcParamsOn');
        var offLabel = text('pcParamsOff');
        var countLabel = plural(count, 'pcParamsCountOne', 'pcParamsCountFew', 'pcParamsCountMany');
        var campaign = project.screenshot_boost_campaign || {};
        var isEnabled = campaign.enabled === true;
        var rewardAmountText = amount(boost.reward) + '$';
        var poolAmountText = amount(boost.pool) + '$';
        var boostAriaValue = isEnabled
            ? '$BUST ' + poolAmountText + ' ' + text('pcParamsBoostPoolLead') + ' • ' + rewardAmountText + ' ' + text('pcParamsBoostRewardRest')
            : text('pcParamsBoostNoteInactive');
        var cue = depleted ? boostCueHtml() : '';
        // Keep the BUST label visually distinct, matching the compact state
        // chips used by the other project settings while leaving the amounts
        // and explanatory text quiet and readable.
        var boostValueHtml = isEnabled
            ? '<span class="pc-project-boost-bust-state">$BUST</span> <span class="pc-project-boost-pool"><span class="pc-project-params__boost-cue-slot pc-project-params__boost-cue-slot--pool">' + (open ? cue : '') + '</span>' + esc(poolAmountText) + '</span> ' + esc(text('pcParamsBoostPoolLead')) + ' • ' + esc(rewardAmountText) + ' ' + esc(text('pcParamsBoostRewardRest'))
            : esc(text('pcParamsBoostNoteInactive'));
        return '<div class="pc-project-params__head">' +
            (adapter?.inline ? '<div class="pc-project-params__toggle">' : '<button type="button" class="pc-project-params__toggle" onclick="ProjectParameters.toggle(' + argument + ',event)" aria-expanded="' + open + '" aria-controls="project-parameters-body-' + id + '" title="' + esc(toggleLabel) + '"' + (depleted ? ' aria-description="' + esc(text('pcParamsBoostDepletedHint')) + '"' : '') + '>') +
                '<span class="pc-project-params__heading"><span class="pc-project-params__title">' + esc(text(adapter && adapter.titleKey || 'pcParamsTitle')) + '</span>' +
                (live ? '<span class="pc-project-params__summary">'+esc(live.summary || '')+
                 (!adapter?.inline && window.LivePaceSignals ? LivePaceSignals.compact(live.signals,live.paused) : '')+'</span>':'')+'</span>' +
                (live && !count ? '' : '<span class="pc-project-params__count" title="' + esc(text('pcParamsCountHint')) + '"><i aria-hidden="true"></i>' + esc(countLabel) + '</span>') +
                '<span class="pc-project-params__boost-cue-slot pc-project-params__boost-cue-slot--head">' + (!open ? cue : '') + '</span>' +
                (adapter?.inline ? '' : '<span class="pc-project-params__chevron" aria-hidden="true">' + CHEVRON + '</span>') +
            (adapter?.inline ? '</div>' : '</button>') +
            (adapter && adapter.hideActions ? '' : (window.SmartPing && typeof window.SmartPing.buttonHtml === 'function'
                ? window.SmartPing.buttonHtml(id)
                : '<button type="button" class="pc-smart-ping-btn" data-smart-ping="' + id + '" onclick="event.stopPropagation(); if(window.SmartPing) SmartPing.open(' + id + ')" aria-label="' + esc(text('smartPingAria')) + '"><span class="pc-smart-ping-btn__bolt" aria-hidden="true">⚡</span><span class="pc-smart-ping-btn__full">' + esc(text('smartPingLabelFull')) + '</span><span class="pc-smart-ping-btn__short">' + esc(text('smartPingLabelShort')) + '</span></button>') +
            '<span class="pc-ping-slot" data-pc-ping-slot="' + id + '">' +
                '<button type="button" class="telegram-community-chip pc-ping-mini" data-pc-ping-mini="' + id + '" onclick="event.stopPropagation(); if(typeof pcProofPingOpenCommunity===\'function\'){pcProofPingOpenCommunity(event);}else if(typeof openCommunityChat===\'function\'){openCommunityChat(event);}" aria-label="' + esc(text('pulseChat')) + '" title="' + esc(text('pulseChat')) + '">' +
                    '<svg class="telegram-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m20.665 3.717-17.73 6.837c-1.21.486-1.203 1.161-.222 1.462l4.552 1.42 10.532-6.645c.498-.303.953-.14.579.192l-8.533 7.701h-.002l-.313 4.674c.459 0 .661-.21.918-.46l2.204-2.143 4.585 3.387c.845.466 1.455.226 1.666-.784l3.007-14.167c.309-1.238-.473-1.8-1.471-1.317z"/></svg>' +
                '</button>' +
            '</span>') +
        '</div>' +
        '<div class="pc-project-params__body" id="project-parameters-body-' + id + '"' + (open ? '' : ' inert aria-hidden="true"') + '><div class="pc-project-params__clip"><div class="pc-project-params__content">' +
            (paceNotice?.panel ? adapter?.inline ?
                '<details class="lws-pace-notice"><summary>' + esc(text('lwsPaceNotice')) +
                LivePaceSignals.compact(live.signals,live.paused) + '</summary>' + paceNotice.panel.replace(' hidden','') + '</details>' :
                paceNotice.panel.replace(' hidden','') : '') +
            (live && adapter.extraNotices ? adapter.extraNotices() : '')+
            '<div class="pc-project-params__grid">' +
                (live ? tile(project, 'pace', 'lcPaceTitle', live.pace, 'clock', false, 'event.stopPropagation(); LiveCampaigns.openPace(' + appId + ',this)', false) +
                tile(project, 'admission', 'lcAdmissionTitle', live.admission, 'email', false, 'event.stopPropagation(); LiveCampaigns.openAdmission(' + appId + ')', false) +
                (window.ProjectFeedback?ProjectFeedback.splitSettings(appId,live.feedback,project.request_reviews):'') : '') +
                (project.phase === 'live' ? '' : tile(project, 'request_reviews', 'pcParamsReviews', project.request_reviews !== false ? onLabel : offLabel, 'reviews', project.request_reviews !== false, 'ProjectParameters.toggleReviews(' + argument + ',event)', false)) +
                tile(project, 'target_lang', 'pcParamsLanguage', languageValue, 'language', code !== 'ALL', 'ProjectParameters.openLanguage(' + argument + ',event)', false) +
                (live && window.LiveScenarioUI ? tile(project, 'device_brands', 'lseBrandFilter', text('lseBrandConfigure'), 'android', false, 'event.stopPropagation(); LiveScenarioUI.brandSettings(' + appId + ')', false) : '') +
                tile(project, 'min_android_version', 'pcParamsAndroid', version > 0 ? 'Android ' + version + '+' : text('pcParamsAndroidAny'), 'android', version > 0, 'ProjectParameters.openAndroid(' + argument + ',event)', false) +
                commentTile(project, argument) +
                (adapter && adapter.extraHtml ? adapter.extraHtml(project) : '') +
                (!live && window.ProjectFeedback ? ProjectFeedback.ownerTools(id, project.phase === 'live') : '') +
                '<button type="button" class="pc-project-param pc-project-param--boost" data-project-param="screenshot_boost_campaign" onclick="ProjectParameters.openBoost(' + argument + ',event)" aria-haspopup="dialog" aria-label="' + esc(text('pcParamsBoost') + ': ' + boostAriaValue) + '">' +
                    '<span class="pc-project-param__label">' + icon('camera') + '<span>' + esc(text('pcParamsBoost')) + '</span></span>' +
                    '<span class="pc-project-param__value">' + boostValueHtml + '</span>' +
                    '<span class="pc-project-param__edit" aria-hidden="true">' + CHEVRON + '</span>' +
                '</button>' +
            '</div>' +
            accessFooter(project, id) +
        '</div></div></div>';
    }
    function isEmailList(project) {
        return String(project && project.test_mode || '').toLowerCase() === 'email_list';
    }
    function isPaid(project) {
        return String(project && project.app_type || '') === 'paid';
    }
    function paidDollarIcon() {
        return '<svg class="pc-project-params__access-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>';
    }
    function accessFooter(project, id) {
        var email = isEmailList(project);
        var paid = isPaid(project);
        if (!email && !paid) return '';
        var both = email && paid;
        var parts = [];
        if (email) {
            parts.push(
                '<button type="button" class="pc-project-params__access' + (both ? ' pc-project-params__access--split' : '') + '" onclick="event.stopPropagation(); openEditModal(' + id + ',{focusSetup:true})">' +
                    icon('email', 'pc-project-params__access-icon') +
                    '<span>' + esc(text(both ? 'pcParamsEmailAccessShort' : 'pcParamsEmailAccess')) + '</span>' +
                    CHEVRON +
                '</button>'
            );
        }
        if (paid) {
            parts.push(
                '<button type="button" class="pc-project-params__access pc-project-params__access--paid' + (both ? ' pc-project-params__access--split' : '') + '" onclick="event.stopPropagation(); openEditModal(' + id + ',{focusPaid:true})">' +
                    paidDollarIcon() +
                    '<span>' + esc(text(both ? 'pcParamsPaidAccessShort' : 'pcParamsPaidAccess')) + '</span>' +
                    CHEVRON +
                '</button>'
            );
        }
        if (!both) return parts[0];
        return '<div class="pc-project-params__access-row" role="group" aria-label="' + esc(text('pcParamsAccessRowAria')) + '">' + parts.join('') + '</div>';
    }
    function build(project) {
        return '<section class="pc-project-params' +
            (target(project)?.inline ? ' is-expanded pc-project-params--inline' : expanded.has(projectKey(project)) ? ' is-expanded' : '') +
            (isEmailList(project) ? ' is-email-list' : '') +
            (isPaid(project) ? ' is-paid' : '') +
            (boostMeta(project).depleted ? ' has-boost-depleted' : '') +
            '" id="project-parameters-' + parameterId(project) + '" aria-label="' + esc(text('pcParamsTitle')) + '">' + content(project) + '</section>';
    }
    function stop(event) { if (event) { event.preventDefault(); event.stopPropagation(); } }
    function toggle(id, event) {
        stop(event);
        var project = projectById(id);
        var panel = document.getElementById('project-parameters-' + id);
        if (!project || !panel || target(project)?.inline) return;
        var open = !panel.classList.contains('is-expanded');
        if (open) expanded.add(projectKey(project)); else expanded.delete(projectKey(project));
        if (!open) relocateBoostCue(panel, false);
        panel.classList.toggle('is-expanded', open);
        panel.querySelector('.pc-project-params__toggle').setAttribute('aria-expanded', String(open));
        panel.querySelector('.pc-project-params__toggle').title = text(open ? 'pcParamsCollapse' : 'pcParamsExpand');
        var body = panel.querySelector('.pc-project-params__body');
        body.inert = !open;
        if (open) body.removeAttribute('aria-hidden'); else body.setAttribute('aria-hidden', 'true');
        if (open) relocateBoostCue(panel, true);
        if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();
    }
    function update(project) {
        var panel = document.getElementById('project-parameters-' + parameterId(project));
        if (!panel) return;
        var focusKey = panel.contains(document.activeElement) ? document.activeElement.getAttribute('data-project-param') : null;
        panel.classList.toggle('is-expanded', !!target(project)?.inline || expanded.has(projectKey(project)));
        panel.classList.toggle('is-email-list', isEmailList(project));
        panel.classList.toggle('is-paid', isPaid(project));
        panel.classList.toggle('has-boost-depleted', boostMeta(project).depleted);
        var noticeWasOpen = !!panel.querySelector('.lws-pace-notice[open]');
        panel.innerHTML = content(project);
        var notice = panel.querySelector('.lws-pace-notice');
        if (notice && noticeWasOpen) notice.open = true;
        if (focusKey) {
            var target = panel.querySelector('[data-project-param="' + focusKey + '"]');
            if (target && !target.disabled) target.focus({ preventScroll: true });
        }
    }
    function cache() {
        if (typeof setProjectsCache === 'function') setProjectsCache({ projects: projects(), visibilityStats: typeof visibilityStats !== 'undefined' ? visibilityStats : null, ts: Date.now() });
    }
    function remember(project, field, value, isPending) {
        changes.set(projectKey(project) + ':' + field, { key: projectKey(project), field: field, value: value, at: Date.now(), pending: !!isPending });
    }
    function recordSaved(project, field) {
        targets.forEach(function(adapter){if(adapter.appId===Number(project.id || project.app_id) && adapter.onChange)adapter.onChange();});
        remember(project, field, project[field], false);
        update(project);
    }
    // Only responses that began before a local save may carry the old setting.
    function reconcile(records, requestedAt) {
        changes.forEach(function (change, key) {
            var project = records.find(function (item) { return projectKey(item) === change.key; });
            if (!project) return;
            if (change.pending || change.at >= requestedAt) project[change.field] = change.value;
            else changes.delete(key);
        });
        return records;
    }
    async function save(id, field, value, options) {
        options = options || {};
        var project = projectById(id);
        if (!project || pending(project, field)) return false;
        var adapter=target(project);
        if(adapter){var saved=await adapter.save(field,value);if(saved && options.onSuccess)options.onSuccess();return !!saved;}
        var key = projectKey(project);
        var previous = project[field];
        remember(project, field, options.defer ? previous : value, true);
        if (!options.defer) project[field] = value;
        if (field === 'accepts_email_testers') emailPending = true;
        projects().forEach(update);
        try {
            var apiBase = (window.App && window.App.API_BASE) || window.API_BASE || (typeof API_BASE !== 'undefined' ? API_BASE : '');
            var initData = typeof getTelegramInitDataRaw === 'function' ? getTelegramInitDataRaw() : ((window.tg && window.tg.initData) || '');
            var payload = Object.assign({}, options.extra || {}, { init_data: initData });
            payload[field] = value;
            var response = await fetch(String(apiBase).replace(/\/+$/, '') + '/projects/' + Number(id), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            var result = await response.json().catch(function () { return {}; });
            if (!response.ok || result.status !== 'success') throw new Error(result.code || result.message || 'save_failed');
            var current = projectByKey(key);
            if (current) {
                current[field] = value;
                remember(current, field, value, false);
            }
            if (options.onSuccess) options.onSuccess();
            return true;
        } catch (_) {
            changes.delete(key + ':' + field);
            var current = projectByKey(key);
            if (current) current[field] = previous;
            if (typeof showToast === 'function') showToast(text('pcParamsSaveError'));
            return false;
        } finally {
            if (field === 'accepts_email_testers') emailPending = false;
            cache();
            projects().forEach(update);
        }
    }
    function toggleReviews(id, event, legacy) {
        if(projectById(id)?.phase==='live'){stop(event);return;}
        if(window.ReviewCredits&&!legacy){stop(event);return ReviewCredits.refresh().then(function(w){return w.enabled===false?toggleReviews(id,null,true):ReviewCredits.openSettings(Number((projectById(id)||{}).id||(projectById(id)||{}).app_id||id));}).catch(function(){if(window.showToast)showToast(ReviewCredits.t('rvUnavailable'));});}
        return openReviews(id,event);
    }
    function showChoice(id,event,field,title,hint,choices,select) {
        stop(event);
        var project=projectById(id),modal=document.getElementById('project-language-modal');
        if(!project || !modal || pending(project,field))return;
        languageProjectKey=projectKey(project);
        languageTrigger=event && event.currentTarget || document.activeElement;
        document.getElementById('project-language-title').textContent=text(title);
        document.getElementById('project-language-hint').textContent=text(hint);
        document.getElementById('project-language-options').innerHTML=choices.map(function(choice){
            var value=field==='request_reviews' ? project.request_reviews!==false : language(project);
            var selected=value===choice.value;
            return '<button type="button" class="android-version-option'+(selected?' is-selected':'')+'" aria-pressed="'+selected+'" onclick="ProjectParameters.'+select+'('+esc(JSON.stringify(choice.value))+')"><span>'+esc(text(choice.label))+'</span><span class="android-version-option__mark" aria-hidden="true">'+(selected?'✓':'')+'</span></button>';
        }).join('');
        modal.classList.add('active');modal.querySelector('.is-selected').focus({preventScroll:true});
        if(typeof syncTelegramBackButton==='function')syncTelegramBackButton();
    }
    function openReviews(id,event) {
        showChoice(id,event,'request_reviews','pcParamsReviews','requestReviewsHint',[
            {value:true,label:'pcParamsOn'},{value:false,label:'pcParamsOff'}],'selectReview');
    }
    function openBridgeReviews(id) {
        var project = projectById(id);
        if (!project || !target(project)?.liveControls?.().bridge) return;
        showChoice(id,null,'request_reviews','lcBridgeReviews','lcBridgeReviewsHint',[
            {value:true,label:'pcParamsOn'},{value:false,label:'pcParamsOff'}],'selectReview');
    }
    function selectReview(value) {
        var project=projectByKey(languageProjectKey);closeLanguage();
        if(project && typeof value==='boolean' && (project.request_reviews!==false)!==value)return save(parameterId(project),'request_reviews',value);
    }
    function openAndroid(id, event) {
        stop(event);
        var project = projectById(id);
        if (!project || pending(project, 'min_android_version') || typeof openAndroidVersionPicker !== 'function') return;
        var key = projectKey(project);
        openAndroidVersionPicker('project', { value: androidVersion(project), onSelect: function (value) {
            var current = projectByKey(key);
            if (current && androidVersion(current) !== value) save(id, 'min_android_version', value);
        } });
    }
    function openLanguage(id,event) {
        showChoice(id,event,'target_lang','projectLanguageLabel','projectLanguageHint',[
            {value:'RU',label:'projectLanguageRu'}, {value:'EN',label:'projectLanguageEn'}, {value:'ALL',label:'projectLanguageAll'}],'selectLanguage');
    }
    function closeLanguage(event) {
        var modal = document.getElementById('project-language-modal');
        if (!modal || !modal.classList.contains('active') || (event && event.target !== modal)) return;
        modal.classList.remove('active');
        if (languageTrigger && document.body.contains(languageTrigger)) languageTrigger.focus({ preventScroll: true });
        languageTrigger = null;
        if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
    }
    function selectLanguage(code) {
        if (!['RU', 'EN', 'ALL'].includes(code)) return;
        var project = projectByKey(languageProjectKey);
        closeLanguage();
        if (project && language(project) !== code) return save(parameterId(project), 'target_lang', code);
    }
    function openInstructions(id, event) {
        stop(event);
        var project = projectById(id);
        if (!project || pending(project, 'instructions')) return;
        instructionsProjectKey = projectKey(project);
        instructionsTrigger = event && event.currentTarget || document.activeElement;
        var modal = ensureInstructionsModal();
        renderInstructionsModal(project);
        modal.classList.add('active');
        var input = document.getElementById('project-instructions-input');
        if (input) input.focus({ preventScroll: true });
        if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
        if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();
    }
    function ensureInstructionsModal() {
        var modal = document.getElementById('project-instructions-modal');
        if (modal) return modal;
        document.body.insertAdjacentHTML('beforeend',
            '<div id="project-instructions-modal" class="modal-overlay project-instructions-overlay" onclick="ProjectParameters.closeInstructions(event)">' +
                '<section class="project-instructions-sheet" role="dialog" aria-modal="true" aria-labelledby="project-instructions-title" aria-describedby="project-instructions-description" onclick="event.stopPropagation()">' +
                    '<div class="project-instructions-sheet__handle" aria-hidden="true"></div>' +
                    '<header class="project-instructions-sheet__head"><div><h3 id="project-instructions-title"></h3><p id="project-instructions-description"></p></div></header>' +
                    '<label class="project-email-settings-switch"><span><strong id="project-instructions-toggle-label"></strong></span><input id="project-instructions-visible" type="checkbox"><i aria-hidden="true"></i></label>' +
                    '<label class="project-instructions-field" for="project-instructions-input"><span id="project-instructions-label"></span><textarea id="project-instructions-input" rows="5" maxlength="1000" oninput="ProjectParameters.onInstructionsInput()"></textarea></label>' +
                    '<div id="chips-project-instructions" class="chip-scroll"></div>' +
                    '<div class="project-instructions-meta"><span id="project-instructions-note"></span><output id="project-instructions-count" for="project-instructions-input"></output></div>' +
                    '<section class="project-instructions-login">' +
                        '<button type="button" class="project-instructions-login__toggle" id="project-instructions-login-toggle" aria-expanded="false" aria-controls="project-instructions-login-body" onclick="ProjectParameters.toggleLogin()"><span class="project-instructions-login__mark" aria-hidden="true">' + ((window.PaidAppSetup && window.PaidAppSetup.keyIcon) ? window.PaidAppSetup.keyIcon('project-instructions-login__key') : '') + '</span><span><strong id="project-instructions-login-title"></strong><small id="project-instructions-login-hint"></small></span><i aria-hidden="true"></i></button>' +
                        '<div id="project-instructions-login-body" hidden>' +
                            '<label class="project-instructions-field"><span id="project-instructions-login-label"></span><input id="project-instructions-login" maxlength="150" autocomplete="off" spellcheck="false"></label>' +
                            '<label class="project-instructions-field"><span id="project-instructions-password-label"></span><input id="project-instructions-password" maxlength="150" autocomplete="off" spellcheck="false"></label>' +
                            '<button type="button" class="account-access-extra-add" id="project-instructions-extra-add" onclick="ProjectParameters.showExtra()"></button>' +
                            '<div class="account-access-extra-wrap" id="project-instructions-extra-wrap" hidden>' +
                                '<label class="project-instructions-field">' +
                                    '<span class="account-access-field__head"><span id="project-instructions-extra-label"></span><button type="button" class="account-access-extra-remove" id="project-instructions-extra-remove" onclick="ProjectParameters.removeExtra()"></button></span>' +
                                    '<textarea id="project-instructions-extra" rows="2" maxlength="300"></textarea>' +
                                '</label>' +
                            '</div>' +
                        '</div>' +
                    '</section>' +
                    '<p id="project-instructions-error" class="project-instructions-error" role="alert" hidden></p>' +
                    '<button id="project-instructions-save" type="button" class="project-instructions-save" onclick="ProjectParameters.saveInstructions()"></button>' +
                '</section>' +
            '</div>'
        );
        return document.getElementById('project-instructions-modal');
    }
    function setInstructionsError(message) {
        var error = document.getElementById('project-instructions-error');
        if (!error) return;
        error.hidden = !message;
        error.textContent = message || '';
    }
    function renderInstructionsModal(project) {
        var input = document.getElementById('project-instructions-input');
        if (!input) return;
        document.getElementById('project-instructions-title').textContent = text('pcParamsInstructionsModalTitle');
        document.getElementById('project-instructions-description').textContent = text('pcParamsInstructionsModalDescription');
        document.getElementById('project-instructions-toggle-label').textContent = text('ownerCommentToggle');
        document.getElementById('project-instructions-visible').checked = project.owner_comment_visible !== false;
        document.getElementById('project-instructions-label').textContent = text('pcParamsInstructionsModalLabel');
        document.getElementById('project-instructions-note').textContent = text('pcParamsInstructionsModalNote');
        document.getElementById('project-instructions-login-title').textContent = text('credentialsTitle');
        document.getElementById('project-instructions-login-hint').textContent = text('credentialsHint');
        document.getElementById('project-instructions-login-label').textContent = text('testLoginLabel');
        document.getElementById('project-instructions-password-label').textContent = text('testPasswordLabel');
        document.getElementById('project-instructions-extra-label').textContent = text('testCredentialsNoteLabel');
        var extraAddBtn = document.getElementById('project-instructions-extra-add');
        var extraRemoveBtn = document.getElementById('project-instructions-extra-remove');
        if (extraAddBtn) extraAddBtn.textContent = text('testCredentialsAddBtn');
        if (extraRemoveBtn) extraRemoveBtn.textContent = text('testCredentialsRemoveBtn');
        document.getElementById('project-instructions-save').textContent = text('pcParamsInstructionsSave');
        input.maxLength = target(project) && target(project).instructionsMax || 1000;
        input.placeholder = text('instPlaceholder');
        input.value = String(project.instructions || '');
        document.getElementById('project-instructions-login').value = String(project.test_login || '');
        document.getElementById('project-instructions-password').value = String(project.test_password || '');
        var extraVal = String(project.test_credentials_note || '');
        document.getElementById('project-instructions-extra').value = extraVal;
        document.getElementById('project-instructions-extra').placeholder = text('testCredentialsPlaceholder');
        syncExtra(!!extraVal.trim());
        var hasLogin = !!(String(project.test_login || '').trim() || String(project.test_password || '').trim() || extraVal.trim());
        var loginBody = document.getElementById('project-instructions-login-body');
        var loginToggle = document.getElementById('project-instructions-login-toggle');
        if (loginBody) loginBody.hidden = !hasLogin;
        if (loginToggle) loginToggle.setAttribute('aria-expanded', String(hasLogin));
        renderInstructionChips();
        setInstructionsError('');
        onInstructionsInput();
    }
    function instructionChipTexts() {
        return [
            text('chipBrowse'),
            text('chipScreenshot3'),
            text('chipJustOpen'),
            text('chipTryFeatures'),
            text('chipLeaveReview')
        ];
    }
    function renderInstructionChips() {
        var element = document.getElementById('chips-project-instructions');
        if (!element) return;
        element.innerHTML = instructionChipTexts().map(function (chipText) {
            return '<button type="button" class="chip" onclick="ProjectParameters.insertInstructionChip(this.dataset.text)" data-text="' + String(chipText).replace(/"/g, '&quot;') + '">' + esc(chipText) + '</button>';
        }).join('');
    }
    function insertInstructionChip(chipText) {
        var input = document.getElementById('project-instructions-input');
        var addition = String(chipText || '');
        if (!input || !addition) return;
        var next = String(input.value || '');
        if (next.length > 0 && !next.endsWith('\n')) next += '\n';
        next += addition;
        if (next.length > input.maxLength) next = next.slice(0, input.maxLength);
        input.value = next;
        input.focus({ preventScroll: true });
        onInstructionsInput();
        if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();
    }
    function onInstructionsInput() {
        var input = document.getElementById('project-instructions-input');
        var count = document.getElementById('project-instructions-count');
        if (!input || !count) return;
        count.textContent = text('pcParamsInstructionsCount', { count: String(input.value || '').length, max: input.maxLength });
        setInstructionsError('');
    }
    function closeInstructions(event) {
        var modal = document.getElementById('project-instructions-modal');
        if (!modal || !modal.classList.contains('active') || (event && event.target !== modal)) return;
        modal.classList.remove('active');
        if (instructionsTrigger && document.body.contains(instructionsTrigger)) instructionsTrigger.focus({ preventScroll: true });
        instructionsProjectKey = '';
        instructionsTrigger = null;
        if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
    }
    function clipField(id, max) {
        var node = document.getElementById(id);
        return String(node && node.value || '').trim().slice(0, max);
    }
    async function saveMany(id, values) {
        var project = projectById(id);
        if (!project) return false;
        var fields = Object.keys(values);
        if (fields.some(function (field) { return pending(project, field); })) return false;
        var key = projectKey(project);
        var previous = {};
        fields.forEach(function (field) {
            previous[field] = project[field];
            remember(project, field, values[field], true);
            project[field] = values[field];
        });
        projects().forEach(update);
        try {
            var apiBase = (window.App && window.App.API_BASE) || window.API_BASE || (typeof API_BASE !== 'undefined' ? API_BASE : '');
            var initData = typeof getTelegramInitDataRaw === 'function' ? getTelegramInitDataRaw() : ((window.tg && window.tg.initData) || '');
            var response = await fetch(String(apiBase).replace(/\/+$/, '') + '/projects/' + Number(id), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(Object.assign({ init_data: initData }, values))
            });
            var result = await response.json().catch(function () { return {}; });
            if (!response.ok || result.status !== 'success') throw new Error(result.code || result.message || 'save_failed');
            var current = projectByKey(key);
            if (current) {
                fields.forEach(function (field) {
                    current[field] = values[field];
                    remember(current, field, values[field], false);
                });
            }
            return true;
        } catch (_) {
            var current = projectByKey(key);
            fields.forEach(function (field) {
                changes.delete(key + ':' + field);
                if (current) current[field] = previous[field];
            });
            return false;
        } finally {
            cache();
            projects().forEach(update);
        }
    }
    function toggleLogin() {
        var body = document.getElementById('project-instructions-login-body');
        var toggle = document.getElementById('project-instructions-login-toggle');
        if (!body) return;
        body.hidden = !body.hidden;
        if (toggle) toggle.setAttribute('aria-expanded', String(!body.hidden));
    }
    function toggleComment(id, event) {
        if (event) event.stopPropagation();
        var project = projectById(id);
        var input = event && event.target;
        if (!project || !input || pending(project, 'owner_comment_visible')) return;
        return save(id, 'owner_comment_visible', !!input.checked);
    }
    async function saveInstructions() {
        var project = projectByKey(instructionsProjectKey);
        var input = document.getElementById('project-instructions-input');
        var button = document.getElementById('project-instructions-save');
        var visible = document.getElementById('project-instructions-visible');
        if (!project || !input || !button || !visible || pending(project, 'instructions')) return;
        button.disabled = true;
        var extraWrap = document.getElementById('project-instructions-extra-wrap');
        var saved = target(project) ? await save(parameterId(project), 'instructions', String(input.value || '').trim()) : await saveMany(parameterId(project), {
            instructions: String(input.value || '').trim(),
            test_login: clipField('project-instructions-login', 150),
            test_password: clipField('project-instructions-password', 150),
            test_credentials_note: (!extraWrap || !extraWrap.hidden) ? clipField('project-instructions-extra', 300) : '',
            owner_comment_visible: !!visible.checked
        });
        button.disabled = false;
        if (!saved) {
            setInstructionsError(text('pcParamsSaveError'));
            return;
        }
        closeInstructions();
        if (typeof showToast === 'function') showToast(text('pcParamsInstructionsSaved'));
        if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.notificationOccurred('success');
    }
    function syncEmailPreference(email, enabled) {
        var effective = !!enabled;
        window.App = window.App || {};
        window.App.userEmail = email;
        window.App.emailProjectsEnabled = effective;
        if (window.App.state) window.App.state._userEmail = email;
        if (typeof _userEmail !== 'undefined') _userEmail = email;
        projects().forEach(function (project) {
            project.accepts_email_testers = effective;
            remember(project, 'accepts_email_testers', effective, false);
            update(project);
        });
        if (typeof syncSettingsEmailRowUi === 'function') syncSettingsEmailRowUi();
        cache();
    }
    function ensureEmailSettingsModal() {
        var modal = document.getElementById('project-email-settings-modal');
        if (modal) return modal;
        document.body.insertAdjacentHTML('beforeend',
            '<div id="project-email-settings-modal" class="modal-overlay project-email-settings-overlay" onclick="ProjectParameters.closeEmailSettings(event)">' +
                '<section class="project-email-settings-sheet" role="dialog" aria-modal="true" aria-labelledby="project-email-settings-title" onclick="event.stopPropagation()">' +
                    '<div class="project-email-settings-sheet__handle" aria-hidden="true"></div>' +
                    '<header class="project-email-settings-sheet__head"><div><h3 id="project-email-settings-title"></h3><p id="project-email-settings-description"></p></div></header>' +
                    '<label class="project-email-settings-switch"><span><strong id="project-email-settings-toggle-label"></strong><small id="project-email-settings-scope"></small></span><input id="project-email-settings-enabled" type="checkbox" onchange="ProjectParameters.onEmailSettingsToggle()"><i aria-hidden="true"></i></label>' +
                    '<label class="project-email-settings-field" for="project-email-settings-input"><span id="project-email-settings-email-label"></span><input id="project-email-settings-input" type="email" autocomplete="email" inputmode="email" oninput="ProjectParameters.clearEmailSettingsError()"></label>' +
                    '<p id="project-email-settings-error" class="project-email-settings-error" role="alert" hidden></p>' +
                    '<div class="project-email-settings-note"><span aria-hidden="true">i</span><div><strong id="project-email-settings-note-title"></strong><ul><li id="project-email-settings-note-offers"></li><li id="project-email-settings-note-manual"></li></ul></div></div>' +
                    '<button id="project-email-settings-save" type="button" class="project-email-settings-save" onclick="ProjectParameters.saveEmailSettings()"></button>' +
                '</section>' +
            '</div>'
        );
        return document.getElementById('project-email-settings-modal');
    }
    function setEmailSettingsError(message) {
        var error = document.getElementById('project-email-settings-error');
        if (!error) return;
        error.hidden = !message;
        error.textContent = message || '';
    }
    function renderEmailSettings() {
        var modal = document.getElementById('project-email-settings-modal');
        if (!modal) return;
        var input = document.getElementById('project-email-settings-input');
        var enabled = document.getElementById('project-email-settings-enabled');
        document.getElementById('project-email-settings-title').textContent = text('pcParamsEmailSettingsTitle');
        document.getElementById('project-email-settings-description').textContent = text('pcParamsEmailSettingsDescription');
        document.getElementById('project-email-settings-toggle-label').textContent = text('pcParamsEmailSettingsToggle');
        document.getElementById('project-email-settings-scope').textContent = text('pcParamsEmailGlobal');
        document.getElementById('project-email-settings-email-label').textContent = text('pcParamsEmailAddress');
        document.getElementById('project-email-settings-note-title').textContent = text('pcParamsEmailSettingsNoteTitle');
        document.getElementById('project-email-settings-note-offers').textContent = text('pcParamsEmailSettingsNoteOffers');
        document.getElementById('project-email-settings-note-manual').textContent = text('pcParamsEmailSettingsNoteManual');
        document.getElementById('project-email-settings-save').textContent = text('pcParamsEmailSettingsSave');
        input.value = (typeof canonicalizeTesterEmail === 'function') ? canonicalizeTesterEmail(userEmail()) : userEmail();
        enabled.checked = emailPreferenceOn();
        setEmailSettingsError('');
    }
    function openEmailSettings(id, event) {
        stop(event);
        var project = projectById(id);
        if (Number(id || 0) > 0 && !project) return;
        if (emailPending) return;
        emailSettingsTrigger = event && event.currentTarget || document.activeElement;
        var modal = ensureEmailSettingsModal();
        renderEmailSettings();
        modal.classList.add('active');
        if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
        if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();
    }
    function closeEmailSettings(event) {
        var modal = document.getElementById('project-email-settings-modal');
        if (!modal || !modal.classList.contains('active') || (event && event.target !== modal)) return;
        modal.classList.remove('active');
        if (emailSettingsTrigger && document.body.contains(emailSettingsTrigger)) emailSettingsTrigger.focus({ preventScroll: true });
        emailSettingsTrigger = null;
        if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
    }
    function clearEmailSettingsError() { setEmailSettingsError(''); }
    function onEmailSettingsToggle() {
        var enabled = document.getElementById('project-email-settings-enabled');
        var input = document.getElementById('project-email-settings-input');
        if (enabled && enabled.checked && input && !String(input.value || '').trim()) {
            setEmailSettingsError(text('pcParamsEmailRequired'));
        }
    }
    async function saveEmailSettings() {
        var modal = document.getElementById('project-email-settings-modal');
        var input = document.getElementById('project-email-settings-input');
        var enabledInput = document.getElementById('project-email-settings-enabled');
        var button = document.getElementById('project-email-settings-save');
        if (!modal || !input || !enabledInput || emailPending) return;
        var email = String(input.value || '').trim();
        var enabled = !!enabledInput.checked;
        if (enabled && !email) {
            setEmailSettingsError(text('pcParamsEmailRequired'));
            input.focus();
            return;
        }
        if (email && typeof isValidEmail === 'function' && !isValidEmail(email)) {
            setEmailSettingsError(text('pcParamsEmailInvalid'));
            input.focus();
            return;
        }
        emailPending = true;
        if (button) button.disabled = true;
        projects().forEach(update);
        try {
            if (email) {
                var emailResult = typeof commitTesterEmail === 'function' ? await commitTesterEmail(email, { persistSame: true }) : { ok: false };
                if (emailResult && emailResult.declined) {
                    input.value = emailResult.email || userEmail();
                    return;
                }
                if (!emailResult || !emailResult.ok) throw new Error(emailResult && emailResult.message || 'email_save_failed');
                email = String(emailResult.email || email).trim();
            }
            var apiBase = (window.App && window.App.API_BASE) || window.API_BASE || (typeof API_BASE !== 'undefined' ? API_BASE : '');
            var initData = typeof getTelegramInitDataRaw === 'function' ? getTelegramInitDataRaw() : ((window.tg && window.tg.initData) || '');
            var response = await fetch(String(apiBase).replace(/\/+$/, '') + '/users/me/email-projects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ init_data: initData, enabled: enabled }) });
            var result = await response.json().catch(function () { return {}; });
            if (!response.ok || result.status !== 'success') {
                var errorCode = String(result.code || result.detail || '');
                var errorMessage = errorCode === 'tester_email_required'
                    ? text('pcParamsEmailRequired')
                    : String(result.message || (result.details && result.details.message) || '');
                throw new Error(errorMessage || text('pcParamsSaveError'));
            }
            syncEmailPreference(String(result.email || email || userEmail()).trim(), result.enabled === true);
            closeEmailSettings();
            if (typeof showToast === 'function') showToast(text('pcParamsEmailSettingsSaved'));
        } catch (error) {
            setEmailSettingsError(String(error && error.message || text('pcParamsSaveError')));
        } finally {
            emailPending = false;
            if (button) button.disabled = false;
            projects().forEach(update);
        }
    }
    document.addEventListener('keydown', function (event) {
        var modal = document.querySelector('#project-email-settings-modal.active, #project-language-modal.active, #project-instructions-modal.active');
        if (!modal) return;
        if (event.key === 'Escape') {
            event.preventDefault(); event.stopPropagation();
            if (modal.id === 'project-email-settings-modal') closeEmailSettings();
            else if (modal.id === 'project-instructions-modal') closeInstructions();
            else closeLanguage();
        }
        if (event.key === 'Tab') {
            var focusable = Array.from(modal.querySelectorAll('button:not(:disabled), input:not(:disabled), textarea:not(:disabled)'));
            var index = focusable.indexOf(document.activeElement);
            if (index < 0 || (!event.shiftKey && index === focusable.length - 1) || (event.shiftKey && index === 0)) {
                event.preventDefault();
                focusable[event.shiftKey ? focusable.length - 1 : 0].focus();
            }
        }
    });
    function syncExtra(visible) {
        var wrap = document.getElementById('project-instructions-extra-wrap');
        var addBtn = document.getElementById('project-instructions-extra-add');
        if (wrap) wrap.hidden = !visible;
        if (addBtn) addBtn.hidden = !!visible;
    }
    function showExtra() {
        syncExtra(true);
        var node = document.getElementById('project-instructions-extra');
        if (node && typeof node.focus === 'function') node.focus();
    }
    function removeExtra() {
        var node = document.getElementById('project-instructions-extra');
        if (node) node.value = '';
        syncExtra(false);
    }
    function registerTarget(ref, adapter) {
        if (!/^campaign-[0-9]+-[0-9]+$/.test(ref)) throw new Error('Invalid parameter target');
        targets.set(ref,adapter);
    }
    function buildTarget(ref) { var project=projectById(ref); return project ? build(project) : ''; }
    function openBoost(id,event) {
        stop(event); var project=projectById(id); if(!project)return;
        var adapter=target(project);
        if(adapter && adapter.openBoost)return adapter.openBoost(event);
        if(typeof openScreenshotBoostSettings==='function')return openScreenshotBoostSettings(Number(project.id || project.app_id),event);
    }
    window.ProjectParameters = { registerTarget:registerTarget, buildTarget:buildTarget, openBoost:openBoost, icon:icon, selectReview:selectReview, build: build, update: update, recordSaved: recordSaved, toggle: toggle, toggleReviews: toggleReviews, toggleComment: toggleComment, toggleLogin: toggleLogin, showExtra: showExtra, removeExtra: removeExtra, openAndroid: openAndroid, openLanguage: openLanguage, closeLanguage: closeLanguage, selectLanguage: selectLanguage, openInstructions: openInstructions, openBridgeReviews: openBridgeReviews, closeInstructions: closeInstructions, onInstructionsInput: onInstructionsInput, renderInstructionChips: renderInstructionChips, insertInstructionChip: insertInstructionChip, saveInstructions: saveInstructions, openEmailSettings: openEmailSettings, closeEmailSettings: closeEmailSettings, onEmailSettingsToggle: onEmailSettingsToggle, clearEmailSettingsError: clearEmailSettingsError, saveEmailSettings: saveEmailSettings, reconcile: reconcile };
    window.ProjectParameters.openBridgeReviews = openBridgeReviews;
})();
