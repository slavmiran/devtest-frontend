/* LF-UI-01 v2 routes to the existing LIVE project components. */
(function () {
    'use strict';
    const paths = {
        "phone": "<rect x=\"6\" y=\"3\" width=\"12\" height=\"18\" rx=\"3\"/><path d=\"M11 18h2\"/>",
        "settings": "<path d=\"M4 7h16M4 17h16\"/><circle cx=\"8\" cy=\"7\" r=\"2\" fill=\"var(--bg)\"/><circle cx=\"16\" cy=\"17\" r=\"2\" fill=\"var(--bg)\"/>",
        "back": "<path d=\"m14 5-7 7 7 7M7 12h13\"/>",
        "chev": "<path d=\"m9 6 6 6-6 6\"/>",
        "down": "<path d=\"m6 9 6 6 6-6\"/>",
        "grid": "<rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/>",
        "sliders": "<path d=\"M4 7h16M4 17h16\"/><circle cx=\"8\" cy=\"7\" r=\"2\" fill=\"var(--bg)\"/><circle cx=\"16\" cy=\"17\" r=\"2\" fill=\"var(--bg)\"/>",
        "users": "<circle cx=\"9\" cy=\"8\" r=\"3\"/><path d=\"M3 20v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v1\"/>",
        "tasks": "<rect x=\"5\" y=\"4\" width=\"14\" height=\"17\" rx=\"2\"/><path d=\"M9 4V2h6v2M9 10h6m-6 4h6m-6 4h4\"/>",
        "chart": "<path d=\"M3 3v18h18M6 16l5-5 4 3 6-8\"/>",
        "spark": "<path d=\"m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5zM19 2v4m-2-2h4\"/>",
        "repeat": "<path d=\"M4 8h15l-4-4m4 4-4 4M20 16H5l4-4m-4 4 4 4\"/>",
        "shield": "<path d=\"m12 3 8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6zM8 12l3 3 5-6\"/>",
        "search": "<circle cx=\"10\" cy=\"10\" r=\"6\"/><path d=\"m15 15 5 5\"/>",
        "inbox": "<path d=\"M4 4h16l2 11v5H2v-5zM2 15h6l2 3h4l2-3h6\"/>",
        "check": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"m8 12 3 3 5-6\"/>",
        "activity": "<path d=\"M3 12h4l3-7 4 14 3-7h4\"/>",
        "store": "<path d=\"M3 10l2-6h14l2 6M4 10v10h16V10M3 10c0 4 5 4 5 0 0 4 4 4 4 0 0 4 4 4 4 0 0 4 5 4 5 0M10 20v-5h4v5\"/>",
        "layers": "<path d=\"m12 3 10 6-10 6L2 9zM2 13l10 6 10-6M2 17l10 6 10-6\"/>",
        "wallet": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"15\" rx=\"3\"/><path d=\"M21 10h-6v5h6\"/>",
        "clock": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 6v6l4 3\"/>",
        "message": "<path d=\"M4 4h16v12H9l-5 4zM8 9h8m-8 3h5\"/>"
    };
    Object.assign(paths, {
        eye:'<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
        eyeOff:'<path d="m3 3 18 18M10 6l2 0c6.5 0 10 6 10 6a17 17 0 0 1-3 3M6 7.5A16 16 0 0 0 2 12s3.5 6 10 6a10 10 0 0 0 4-1"/>',
        lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
        pin:'<path d="m16 3 5 5-4 1-3 5 1 3-3 1-3-3-6 6m6-6-3-3 1-3 3 1 5-3z"/>',
        close:'<path d="M6 6l12 12M18 6 6 18"/>',
        route:'<circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 5h10a4 4 0 0 1 0 8H7a3 3 0 0 0 0 6h10"/>',
        link:'<path d="m10 13 4-4M8 16l-2 2a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0m2 4a4 4 0 0 0 6 0l5-5a4 4 0 0 0-6-6l-2 2" transform="translate(1 2) scale(.9)"/>',
        globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z"/>',
        key:'<circle cx="8" cy="9" r="5"/><path d="m12 13 8 8m-3-3 3-3"/>',
        star:'<path d="m12 2 3 6.5 7 .9-5 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5-5 7-.9Z"/>',
        calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6M17 2v6M3 11h18"/>',
        camera:'<rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="4"/><path d="m8 6 2-3h4l2 3"/>',
        send:'<path d="m2 11 20-8-6 18-5-7-9-3Zm9 3 11-11"/>',
        plus:'<path d="M12 5v14M5 12h14"/>',
        target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
        archive:'<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v13h14V8M9 12h6"/>',
        book:'<path d="M3 4h7a2 2 0 0 1 2 2v15a3 3 0 0 0-3-2H3ZM21 4h-7a2 2 0 0 0-2 2v15a3 3 0 0 1 3-2h6Z"/>',
        bolt:'<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
        house:'<path d="M3 10.5 12 3l9 7.5M5 9.5V20h14V9.5M9.5 20v-6h5v6"/>',
        bug:'<path d="M8 9a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0zM9 4l1.5 2M15 4l-1.5 2M4 12h4m8 0h4M5 17l3-1m11 1-3-1M5 8l3 1m11-1-3 1"/>',
        bulb:'<path d="M9 18h6m-5 3h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2Z"/>',
        video:'<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3Z"/>',
        arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
        hourglass:'<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/>',
        bell:'<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
        puzzle:'<path d="M19.5 11.5h-1.2V8.2a1.7 1.7 0 0 0-1.7-1.7h-3.3V5.3a2 2 0 1 0-4 0v1.2H6A1.7 1.7 0 0 0 4.3 8.2v3.1h1.2a2 2 0 1 1 0 4H4.3v3.2A1.7 1.7 0 0 0 6 20.2h3.1V19a2 2 0 1 1 4 0v1.2h3.5a1.7 1.7 0 0 0 1.7-1.7v-3.3h1.2a2 2 0 1 0 0-3.7Z"/>',
        sync:'<path d="M7 8h13l-3-3m3 3-3 3M17 16H4l3-3m-3 3 3 3"/>',
        plusCircle:'<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
        alert:'<circle cx="12" cy="12" r="9"/><path d="M12 8v4m0 4h.01"/>'
    });
    const tabs = [
        ['overview', 'lfOverview', 'house'],
        ['manage', 'lfManage', 'sliders'],
        ['people', 'lfPeople', 'users'],
        ['results', 'lfResults', 'inbox'],
        ['growth', 'lfGrowth', 'chart']
    ];
    const menus = {
        manage: [
            ['cooperation', 'route'], ['bridge', 'link'],
            ['contracts', 'wallet'], ['flow', 'activity'], ['campaigns', 'grid']
        ],
        people: [['partners', 'users'], ['contractors', 'tasks'], ['history', 'clock']],
        results: [['assignments', 'tasks'], ['results', 'inbox']],
        growth: [
            ['pulse', 'activity'], ['search', 'search'], ['passport', 'phone'], ['feedback', 'message']
        ]
    };
    const futureGrowth = [['console', 'chart'], ['vitals', 'shield'], ['aso', 'chart'], ['competitors', 'users'], ['competitorReviews', 'message'], ['brief', 'spark']];
    const future = new Set(['catalog', 'console', 'vitals', 'keywords', 'aso', 'competitors', 'competitorReviews', 'brief']);
    let selected = null;
    let shell;
    let origin;
    let restoreScroll = 0;
    let paintFrame = 0;

    const t = (key, vars = {}) => String(window.t(key, vars, window.lang || 'ru'));
    const e = value => window.escapeHTML(String(value ?? ''));
    const idOf = project => Number(project.id || project.app_id);
    const account = () => String(window.Telegram?.WebApp?.initDataUnsafe?.user?.id || window.userId || 'guest');
    const live = () => (window.myProjects || []).filter(project => project.phase === 'live' && idOf(project) > 0);
    const cardOf = id => document.getElementById('project-card-' + id);
    const number = value => value == null ? '—' : new Intl.NumberFormat(window.lang === 'en' ? 'en' : 'ru').format(value);
    const icon = name => '<svg class="lf-icon" viewBox="0 0 24 24" aria-hidden="true">' + paths[name] + '</svg>';
    const nameOf = project => project.name || project.package_name || 'LIVE';

    function avatar(project) {
        const src = project.icon_url || project.play_store_raw?.icon_url || project.play_store_raw?.icon;
        return '<span class="lf-avatar">' + (/^https?:\/\//i.test(src || '') ?
            '<img src="' + e(src) + '" alt="">' : icon('phone')) + '</span>';
    }
    function statusText(project) {
        const status = window.LiveProjectControl?.status(project, project.live_pace, project.live_campaign_rows);
        if (status && !status.skeleton) return t(status.key === 'lpcStatusOpen' ? 'lwsIntakeOpen' : status.key, status.vars)
            .replace(/^[\p{Extended_Pictographic}\p{Variation_Selector}\s]+/u, '');
        return project.is_accepting_new_testers === true ? t('lwsIntakeEnabled') : t('lwsIntakeUnknown');
    }
    function row(title, description, glyph, action, disabled = false, value = '', mode = '', tone = '') {
        const switched = mode === 'switch';
        const toneCls = tone ? ' is-tone-' + tone : '';
        const dot = (tone === 'active-dot' || tone === 'warn') ? '<i class="lf-state-dot" aria-hidden="true"></i>' : '';
        return '<button type="button" class="lf-row' + (switched ? ' is-switch' : '') + toneCls + '" data-lf-action="' + action + '"' +
            (disabled ? ' disabled' : '') + (switched ? ' aria-pressed="' + (value ? 'true' : 'false') + '"' : '') + '>' +
            (glyph ? icon(glyph) : '') + '<span class="lf-row-copy"><strong>' + e(title) + '</strong>' +
            (description ? '<small>' + e(description) + '</small>' : '') +
            (disabled ? '<small>' + e(t('lfUnavailable')) + '</small>' : '') + '</span>' +
            (switched ? '<i class="lf-switch' + (value ? ' is-on' : '') + '" aria-hidden="true"></i>' :
                (value ? '<em class="lf-value">' + e(value) + '</em>' : '') + dot + (disabled ? '' : icon('chev'))) + '</button>';
    }
    function sectionRows(tab, project) {
        if (tab === 'manage' && window.LFManagement) {
            return window.LFManagement.menu(project, menus.manage, row, t, e, number);
        }
        const hist = project.live_metrics?.history_import;
        const hasPendingHist = !!(hist?.available && !hist?.imported);
        if (tab === 'people') {
            return window.LFParticipants ? window.LFParticipants.render(project) :
                '<section class="lf-section"><h3>' + e(t('lfPeople')) + '</h3>' +
                menus.people.map(([key, glyph]) => row(t('lf_' + key), t('lf_' + key + '_desc'), glyph, key)).join('') +
                row(t('paQueueShortcut'), t('paQueueShortcutDesc'), 'clock', 'mg-queue') +
                row(t('paResultsShortcut'), t('paResultsShortcutDesc'), 'inbox', 'open-results') +
                '</section>';
        }
        if (tab === 'results') {
            if (window.LFResults) return window.LFResults.render(project, icon, t, e, number);
            const qCount = Number(project.feedback_new_count || 0);
            return '<section class="lf-section"><h3>' + e(t('lfResults')) + '</h3>' +
                '<div class="lf-panel"><div class="lf-panel-body">' +
                row(t('resQueueTitle'), t('resQueueDesc'), 'inbox', 'review-queue', false, qCount > 0 ? number(qCount) : '', '', qCount > 0 ? 'warn' : '') +
                row(t('resCoverageTitle'), t('resCoverageDesc'), 'camera', 'results') +
                row(t('resScenariosTitle'), t('resScenariosDesc'), 'tasks', 'assignments') +
                '</div></div></section>';
        }
        if (tab === 'growth') {
            if (window.LFGrowth) return window.LFGrowth.render(project);
            const histRow = hasPendingHist ? row(t('lfoHistoryEntry'), t('lfoHistoryEntryDesc'), 'clock', 'history-import') : '';
            return '<section class="lf-section"><h3>' + e(t('lfGrowth')) + '</h3>' + histRow +
                row(t('lf_pulse'), t('lf_pulse_desc'), 'activity', 'pulse') + '</section>';
        }
        return '<section class="lf-section"><h3>' + e(t(tabs.find(item => item[0] === tab)?.[1] || 'lfOverview')) + '</h3>' +
            (menus[tab] || []).map(([key, glyph]) => row(t('lf_' + key), t('lf_' + key + '_desc'), glyph, key, future.has(key))).join('') +
            '</section>';
    }
    const widgetsDefault = ['attention','pulse','cooperation','kpis','topic','search','extensions'];

    function storageKey() {
        return 'dth.live.overview.v1:' + selected.actor + ':' + selected.id;
    }
    function preferences() {
        let saved = {};
        try { saved = JSON.parse(localStorage.getItem(storageKey())) || {}; } catch (_) {}
        let widgets;
        if (Array.isArray(saved.widgets)) {
            const migrated = saved.widgets.map(k => k === 'resources' ? 'kpis' : k).filter(k => widgetsDefault.includes(k));
            widgets = [...new Set(migrated)];
            // Append newly introduced widgets non-destructively only if user never explicitly hid them
            const hiddenSet = new Set(Array.isArray(saved.hiddenWidgets) ? saved.hiddenWidgets : []);
            const legacySet = new Set(['pulse','resources','kpis','search']);
            widgetsDefault.forEach(k => {
                if (!legacySet.has(k) && !widgets.includes(k) && !hiddenSet.has(k)) widgets.push(k);
            });
        } else {
            widgets = widgetsDefault.slice();
        }
        const hiddenWidgets = Array.isArray(saved.hiddenWidgets) ? saved.hiddenWidgets.filter(k => widgetsDefault.includes(k)) : [];
        return {
            steps: saved.steps === true,
            widgets,
            hiddenWidgets,
            compactExtensions: saved.compactExtensions === true
        };
    }
    function save() {
        if (selected.actor !== 'guest') {
            try { localStorage.setItem(storageKey(), JSON.stringify(selected.prefs)); } catch (_) {}
        }
    }
    function welcome() {
        const items = [['chart','Growth'],['users','Cooperation'],['tasks','Scenario'],['activity','Analytics'],['spark','Intelligence']];
        return '<section class="lf-section lf-welcome"><div class="lf-welcome-status">' + icon('check') +
            '<h3>' + e(t('lfPassportReady')) + '</h3><p>' + e(t('lfPassportIntro')) + '</p></div><h2>' +
            e(t('lfDevelop')) + '</h2>' + items.map(([glyph,key]) => '<div class="lf-row">' + icon(glyph) +
                '<span><strong>' + e(t('lfWelcome'+key)) + '</strong><small>' + e(t('lfWelcome'+key+'Desc')) +
                '</small></span></div>').join('') +
            '<div class="lf-welcome-actions">' +
            '<button type="button" class="lf-empty-cta" data-lf-action="continue">' + e(t('lfOpenLive')) + '</button>' +
            '<p class="lf-welcome-cta-note">' + e(t('lfOpenLiveNote')) + '</p>' +
            '<button type="button" class="lf-skip" data-lf-action="skip">' + e(t('lfSkip')) + '</button>' +
            '</div></section>';
    }
    function pulse(project) {
        const metrics = project.live_metrics || {};
        const values = metrics.installs?.daily_7d;
        const vel = metrics.install_velocity || {};
        const title = '<div class="lf-between"><button class="lf-link lf-widget-heading" data-lf-action="pulse" type="button">' +
            e(t('ovDynamics')) + '</button><small>' + e(t('lfSevenDays')) + '</small></div>';
        if (!Array.isArray(values) || values.length !== 7 || !values.every(n => Number.isInteger(n) && n >= 0)) {
            return '<section class="lf-ov-card">' + title + '<p class="lf-note">' + e(t('lfCollecting')) + '</p></section>';
        }
        const sum = values.reduce((a,b) => a+b, 0);
        const perDay = vel.per_day != null ? Number(vel.per_day) : Math.round(sum * 10 / 7) / 10;
        const trendOk = vel.trend_available && vel.trend_percent != null;
        const trendHtml = trendOk ? '<em class="lf-ov-trend ' + (Number(vel.trend_percent) >= 0 ? 'is-up' : 'is-down') + '">' +
            (Number(vel.trend_percent) >= 0 ? '↑ ' : '↓ ') + Math.abs(Number(vel.trend_percent)) + '%</em>' : '';
        const max = Math.max(1,...values);
        const points = values.map((n,i) => (i*60) + ',' + (92-74*n/max)).join(' ');
        return '<section class="lf-ov-card">' + title +
            '<div class="lf-ov-chart-stats"><div><small>' + e(t('ovInstalls')) + '</small><div class="lf-ov-stat-val"><strong>' + number(sum) + '</strong>' + trendHtml + '</div></div>' +
            '<div><small>' + e(t('ovAvgPace')) + '</small><div class="lf-ov-stat-val"><strong>' + e(new Intl.NumberFormat(window.lang === 'en' ? 'en' : 'ru', {maximumFractionDigits:1}).format(perDay)) + '</strong><small>' + e(t('ovPerDay')) + '</small></div></div></div>' +
            '<svg class="lf-graph" viewBox="0 0 360 102" preserveAspectRatio="none" role="img" aria-label="' +
            e(t('lwsGraph',{values:values.join(', ')})) + '"><path d="M0 94H360 M0 48H360"/><polygon points="0,102 ' +
            points + ' 360,102"/><polyline points="' + points + '"/></svg>' +
            '<small class="lf-ov-caption">' + e(t('ovObservedDthNote')) + '</small></section>';
    }
    function widgetSettings(widgets) {
        const labels = {attention:'ovWidgetAttention',pulse:'ovDynamics',cooperation:'ovWidgetCooperation',kpis:'ovWidgetKpis',topic:'ovWidgetTopic',search:'lf_search',extensions:'dthExtensions'};
        return '<div class="lf-widget-settings"><p>' + e(t('lfWidgetHint')) + '</p>' +
            widgetsDefault.map(key => '<label><input type="checkbox" data-lf-widget="' + key + '"' +
                (widgets.includes(key) ? ' checked' : '') + '> ' + e(t(labels[key])) + '</label>').join('') +
            (widgets.includes('extensions') ? '<label><input type="checkbox" data-lf-compact-ext="1"' +
                (selected.prefs.compactExtensions ? ' checked' : '') + '> ' + e(t('extCompactPrefLabel')) + '</label>' : '') +
            widgets.map((key,i) => '<div class="lf-between">' + e(t(labels[key])) + '<span>' +
                '<button type="button" class="lf-icon-button" data-lf-action="up-' + key + '" aria-label="' +
                e(t('lfMoveUp',{name:t(labels[key])})) + '"' + (i===0 ? ' disabled' : '') + '>↑</button>' +
                '<button type="button" class="lf-icon-button" data-lf-action="down-' + key + '" aria-label="' +
                e(t('lfMoveDown',{name:t(labels[key])})) + '"' + (i===widgets.length-1 ? ' disabled' : '') + '>↓</button></span></div>').join('') +
            '<button type="button" class="lf-link" data-lf-action="reset">' + e(t('lfResetWidgets')) + '</button></div>';
    }
    function overview(project) {
        const {widgets} = selected.prefs;
        const pool = project.live_project_control?.pool_available;
        const queueCount = Number(project.live_project_control?.queue_count || 0);
        const hist = project.live_metrics?.history_import;
        const hasPendingHist = !!(hist?.available && !hist?.imported);
        const onb = window.LFOnboarding;
        const showResume = !!onb?.shouldShowResumeRow?.(selected.id);
        const resumeMeta = showResume ? onb.getResumeMeta?.(selected.id) : null;
        const ctxRows = [];
        if (showResume) {
            ctxRows.push('<button type="button" class="lfo-resume-row" data-lf-action="resume-tour">' +
                icon('spark') +
                '<span class="lfo-ctx-label">' + e(t('lfoResumeTour')) + '</span>' +
                (resumeMeta?.label ? '<em class="lfo-ctx-badge">' + e(resumeMeta.label) + '</em>' : '') +
                icon('chev') + '</button>');
        }
        if (hasPendingHist) {
            ctxRows.push('<button type="button" class="lfo-history-pill" data-lf-action="history-import">' +
                icon('clock') +
                '<span class="lfo-ctx-label">' + e(t('lfoHistoryEntry')) + '</span>' +
                icon('chev') + '</button>');
        }
        const first = ctxRows.length ? '<div class="lfo-ctx-stack">' + ctxRows.join('') + '</div>' : '';

        const count = Number(project.feedback_new_count || 0);
        const routes = (project.live_campaign_rows || []).filter(r => r.definition && !r.parent_campaign_id && !r.scenario_deleted_at);
        const mainRoute = routes.find(r => r.route_priority) || routes.find(r => r.status === 'active' || r.contracts_enabled) || routes[0];
        const bridge = (project.live_campaign_rows || []).find(r => r.kind === 'closed_bridge');
        const brActive = !!(bridge && bridge.status === 'active');
        const mutualOn = !!(mainRoute && mainRoute.status === 'active');
        const contractsOn = !!(mainRoute && mainRoute.contracts_enabled);
        const avgRet = project.live_metrics?.retention?.avg_retention_days ?? project.live_metrics?.avg_retention_days;
        const relTime = iso => {
            if (!iso) return '';
            const ms = Date.parse(iso);
            if (!Number.isFinite(ms)) return '';
            const mins = Math.max(0, Math.floor((Date.now() - ms) / 60000));
            if (mins < 1) return window.lang === 'en' ? 'just now' : 'только что';
            if (mins < 60) return mins + (window.lang === 'en' ? 'm ago' : ' мин назад');
            const hrs = Math.floor(mins / 60);
            if (hrs < 48) return hrs + (window.lang === 'en' ? 'h ago' : ' ч назад');
            return Math.floor(hrs / 24) + (window.lang === 'en' ? 'd ago' : ' дн назад');
        };
        const renderTopicWidget = () => {
            const topic = window.LiveTopic?.ensureSummary ? window.LiveTopic.ensureSummary(selected.id) : {loaded:false,loading:false,error:null,published:false,coolLeft:0,bumpPrice:100};
            const head = '<button type="button" class="lf-ov-whead" data-lf-action="mg-topic"><span>' + icon('send') + '<strong>' + e(t('ovTopicTitle')) + '</strong></span>' + icon('chev') + '</button>';
            if (topic.loading) return '<section class="lf-ov-card lf-ov-topic-v2">' + head + '<p class="lf-note">' + e(t('ovTopicLoading')) + '</p></section>';
            if (topic.error) return '<section class="lf-ov-card lf-ov-topic-v2">' + head + '<p class="lf-note">' + e(t('ovTopicError')) + '</p></section>';
            if (!topic.published) {
                return '<section class="lf-ov-card lf-ov-topic-v2">' + head +
                    '<div class="lf-ov-topic-empty"><small>' + e(t('ovTopicNone')) + '</small>' +
                    '<button type="button" class="lf-ov-topic-btn" data-lf-action="mg-topic">' + e(t('ovTopicPublish')) + '</button></div></section>';
            }
            const refAt = topic.lastBumpAt && topic.updatedAt
                ? (Date.parse(topic.lastBumpAt) >= Date.parse(topic.updatedAt) ? {key:'ovTopicBumped', at:topic.lastBumpAt} : {key:'ovTopicUpdated', at:topic.updatedAt})
                : (topic.lastBumpAt ? {key:'ovTopicBumped', at:topic.lastBumpAt} : (topic.updatedAt ? {key:'ovTopicUpdated', at:topic.updatedAt} : null));
            const foot = refAt ? '<small class="lf-ov-caption">' + e(t(refAt.key, {when: relTime(refAt.at)})) + '</small>' : '';
            const price = number(topic.bumpPrice || 100) + ' $BUST';
            const disabled = topic.coolLeft > 0 || !topic.isPublic;
            const bumpBtn = '<button type="button" class="lf-ov-bump-btn" data-lf-action="mg-topic-bump"' + (disabled ? ' disabled' : '') + '>' +
                '<strong>' + e(topic.coolLeft > 0 ? t('ovTopicCooldown', {min:Math.ceil(topic.coolLeft/60)}) : ('↑ ' + t('ovTopicBumpShort'))) + '</strong>' +
                '<small>' + e(price) + '</small></button>';
            if (topic.positionAvailable && topic.position != null && topic.totalActive != null) {
                const pct = topic.totalActive > 1 ? Math.max(8, Math.min(100, Math.round(((topic.totalActive - topic.position) / (topic.totalActive - 1)) * 100))) : 100;
                return '<section class="lf-ov-card lf-ov-topic-v2">' + head +
                    '<div class="lf-ov-topic-main"><div class="lf-ov-topic-rank"><small>' + e(t('ovTopicRankLabel')) + '</small>' +
                    '<div class="lf-ov-rank-num"><strong>#' + e(number(topic.position)) + '</strong><span>' + e(t('ovTopicOfTotal', {n:number(topic.totalActive)})) + '</span></div></div>' +
                    bumpBtn + '</div>' +
                    '<div class="lf-ov-topic-bar"><i style="width:' + pct + '%"></i></div>' +
                    foot + '</section>';
            }
            const reasonKey = topic.positionReason === 'not_public' ? 'ovTopicNotPublic' : 'ovTopicRankUnavailable';
            return '<section class="lf-ov-card lf-ov-topic-v2">' + head +
                '<div class="lf-ov-topic-main"><div class="lf-ov-topic-rank"><small>' + e(t(reasonKey)) + '</small>' +
                '<strong>' + e(t('ovTopicPublished')) + '</strong></div>' + bumpBtn + '</div>' + foot + '</section>';
        };
        const renderSearchWidget = () => {
            const st = window.LiveSearchIntelligence?.ensureSummary ? window.LiveSearchIntelligence.ensureSummary(selected.id) : {loaded:false,loading:false,error:null,unavailable:true,data:null};
            const head = '<button type="button" class="lf-ov-whead" data-lf-action="search"><span>' + icon('search') + '<strong>' + e(t('ovSearchTitle')) + '</strong></span>' + icon('chev') + '</button>';
            if (st.loading) return '<section class="lf-ov-card lf-ov-search-v2">' + head + '<p class="lf-note">' + e(t('ovSearchLoading')) + '</p></section>';
            if (st.error) return '<section class="lf-ov-card lf-ov-search-v2">' + head + '<div class="lf-ov-search-err"><small>' + e(t('ovSearchError')) + '</small><button type="button" class="lf-link" data-lf-action="si-summary-retry">' + e(t('ovSearchRetry')) + '</button></div></section>';
            const d = st.data;
            if (!d || d.unavailable || (!d.tracked_count && (!d.items || !d.items.length))) {
                return '<section class="lf-ov-card lf-ov-search-v2">' + head + '<p class="lf-note">' + e(t('lfNoMeasurements')) + '</p>' +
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
            return '<section class="lf-ov-card lf-ov-search-v2">' + head +
                '<div class="lf-ov-search-stats"><div><small>' + e(topLabel) + '</small><strong>' + topNum + '</strong></div>' +
                '<div><small>' + e(t('ovSearchObservedCount')) + '</small><strong>' + number(d.observed_count || 0) + '</strong></div></div>' +
                '<div class="lf-si-list">' + rowsHtml + '</div>' +
                '<div class="lf-ov-search-foot"><small>' + e(footLeft) + '</small><button type="button" class="lf-link" data-lf-action="search">' + e(t('ovSearchMore')) + '</button></div></section>';
        };

        const blocks = {
            attention: () => {
                const items = [];
                if (count > 0) items.push('<button type="button" class="lf-ov-list-row" data-lf-action="review-queue"><span>' + e(t('ovNewResults')) + '</span><strong class="is-warn">' + number(count) + '</strong></button>');
                if (queueCount > 0) items.push('<button type="button" class="lf-ov-list-row" data-lf-action="mg-queue"><span>' + e(t('ovQueueCount')) + '</span><strong>' + number(queueCount) + '</strong></button>');
                return '<section class="lf-ov-card"><div class="lf-between"><button type="button" class="lf-link lf-widget-heading" data-lf-action="open-results">' + e(t('ovAttentionTitle')) + '</button>' + icon('chev') + '</div>' +
                    (items.length ? '<div class="lf-ov-list">' + items.join('') + '</div>' : '<p class="lf-note">' + e(t('ovAllClear')) + '</p>') + '</section>';
            },
            pulse: () => pulse(project),
            cooperation: () => '<section class="lf-ov-card"><div class="lf-between"><button type="button" class="lf-link lf-widget-heading" data-lf-action="open-manage">' + e(t('ovCooperation')) + '</button>' + icon('chev') + '</div>' +
                '<div class="lf-ov-list">' +
                '<div class="lf-ov-coop-row"><span>' + icon('link') + 'Bridge</span><em class="lf-status-chip' + (brActive ? ' is-good' : '') + '"><i></i>' + e(bridge ? (bridge.free_occupied != null && bridge.total_slots != null ? number(bridge.free_occupied) + ' / ' + number(bridge.total_slots) : t(brActive ? 'mgStatusBridgeOn' : 'mgStatusBridgeOff')) : '—') + '</em></div>' +
                '<div class="lf-ov-coop-row"><span>' + icon('repeat') + e(t('mgMutualFormat')) + '</span><em class="lf-status-chip' + (mutualOn ? ' is-good' : '') + '"><i></i>' + e(t(!mainRoute ? 'mgStatusDraft' : (mutualOn ? 'mgStatusOn' : 'mgStatusOff'))) + '</em></div>' +
                '<div class="lf-ov-coop-row"><span>' + icon('wallet') + e(t('mgContractsFormat')) + '</span><em class="lf-status-chip' + (contractsOn ? ' is-good' : '') + '"><i></i>' + e(t(contractsOn ? 'mgStatusOn' : 'mgStatusOff')) + '</em></div>' +
                '</div></section>',
            kpis: () => '<section class="lf-ov-metrics-2">' +
                '<button type="button" class="lf-ov-mini" data-lf-action="pulse"><small>' + e(t('ovAvgRetention')) + '</small><strong>' + (avgRet == null ? '—' : e(new Intl.NumberFormat(window.lang === 'en' ? 'en' : 'ru', {maximumFractionDigits:1}).format(Number(avgRet)))) + '</strong><small>' + e(t('mgDays')) + '</small></button>' +
                '<button type="button" class="lf-ov-mini" data-lf-action="open-contracts"><small>' + e(t('lfPool')) + '</small><strong>' + number(pool) + '</strong><small>BUST</small></button>' +
                '</section>',
            topic: () => renderTopicWidget(),
            search: () => renderSearchWidget()
        };
        if (window.LFOverview) {
            return window.LFOverview.render(project, {
                widgets,
                editing: selected.editing,
                first,
                compactExtensions: selected.prefs.compactExtensions === true,
                widgetSettings: widgetSettings(widgets)
            });
        }
        return first + '<div class="lf-between lf-overview-title"><h3>' + e(t('lfMyOverview')) +
            '</h3><button type="button" class="lf-link" data-lf-action="widgets" aria-expanded="' + !!selected.editing + '">' +
            icon('sliders') + e(t(selected.editing?'lfDone':'lfWidgets')) + '</button></div>' +
            (selected.editing ? widgetSettings(widgets) : '') +
            '<div class="lf-ov-stack">' + widgets.map(key => blocks[key]?.() || '').join('') + '</div>';
    }
    function ensureShell() {
        if (shell?.isConnected) return;
        shell = document.createElement('section');
        shell.className = 'lf-space dth-live';
        shell.id = 'lf-project-space';
        shell.hidden = true;
        document.getElementById('projects-list').before(shell);
        shell.addEventListener('click', clicked);
        shell.addEventListener('change', changed);
        shell.addEventListener('input', event => {
            if (event.target.matches('[data-lf-people-search]') && selected) {
                window.LFParticipants?.search(selected.id, event.target.value);
                clearTimeout(shell._lfSearchTimer);
                shell._lfSearchTimer = setTimeout(schedule, 80);
            }
            if (event.target.matches('[data-lf-results-search]') && selected) {
                window.LFResults?.search(selected.id, event.target.value);
                clearTimeout(shell._lfSearchTimer);
                shell._lfSearchTimer = setTimeout(schedule, 80);
            }
        });
        shell.addEventListener('keydown', event => {
            if (event.key === 'Escape' && !event.defaultPrevented && back()) event.preventDefault();
        });
    }
    function projectHeader(project) {
        const projects = live();
        const status = window.LiveProjectControl?.status(project,project.live_pace,project.live_campaign_rows);
        const visibility = window.getProjectVisibilityMeta?.(project);
        const pinned = cardOf(selected.id)?.querySelector('[data-pp-pin][aria-pressed="true"]');
        const indicator = visibility ? '<button type="button" data-lf-action="visibility" class="lf-visibility-mark is-' + e(visibility.mode) + '" aria-label="' +
            e(visibility.label) + '" title="' + e(visibility.label) + '">' +
            icon(visibility.mode === 'public' ? 'eye' : visibility.mode === 'isolated' ? 'lock' : 'eyeOff') + '</button>' : '';
        const tone = ['active','warning','paused'].includes(status?.tone) ? ' is-' + status.tone : '';
        const nested = !!(selected.settings || selected.legacy || selected.welcome || window.LFExtensions?.hasNested(selected.id) || window.LFParticipants?.hasDetail(selected.id) || window.LFResults?.hasNested(selected.id) || window.LFGrowth?.hasNested(selected.id));
        return '<header class="lf-project-head">' + (nested ? '<button class="lf-icon-button" type="button" data-lf-action="back" aria-label="' + e(t('lfBack')) + '">' +
            icon('back') + '</button>' : '') + '<span class="lf-project-avatar">' + avatar(project) + indicator + '</span><div class="lf-title">' +
            (projects.length > 1 ? '<button type="button" class="lf-picker" data-lf-action="switch-project" aria-haspopup="dialog"><span>' + e(nameOf(project)) + '</span>' + icon('down') + '</button>' :
                '<strong>' + e(nameOf(project)) + '</strong>') +
            '<small class="lf-status' + tone + '" data-lf-status><span class="dth-live-mark">LIVE</span> · ' + e(statusText(project)) + '</small></div>' +
            '<button class="lf-icon-button" type="button" data-lf-action="settings" aria-label="' + e(t('lfSettings')) + '">' + icon('settings') + (pinned ? '<span class="lf-header-pin" role="img" aria-label="' + e(t('ppUnpin')) + '">' +
                icon('pin') + '</span>' : '') + '</button></header>';
    }
    function navMeta(project) {
        const rows = project.live_campaign_rows || [];
        const routes = rows.filter(r => r.definition && !r.parent_campaign_id && !r.scenario_deleted_at);
        const main = routes.find(r => r.route_priority) || routes.find(r => r.status === 'active' || r.contracts_enabled) || routes[0];
        const bridge = rows.find(r => r.kind === 'closed_bridge');
        const brActive = !!(bridge && bridge.status === 'active');
        const mutualOn = !!(main && main.status === 'active');
        const contractsOn = !!(main && main.contracts_enabled);
        const activeFormats = [brActive && 'Bridge', mutualOn && t('ovShortMutual'), contractsOn && t('ovShortContracts')].filter(Boolean);

        const attEvents = window.LFOverview?.attentionEvents ? window.LFOverview.attentionEvents(project) : null;
        const attCount = attEvents ? attEvents.length : (Number(project.feedback_new_count || 0) > 0 ? 1 : 0);
        const isNew = Array.isArray(project.live_campaign_rows) &&
            !(window.LFOverview?.cooperationReady ? window.LFOverview.cooperationReady(project) : (brActive || mutualOn || contractsOn)) &&
            !(project.testers || []).length;

        let home;
        if (attCount > 0) home = {text: t('ovNavAttention', {n: number(attCount)}), tone: 'warn'};
        else if (isNew) home = {text: t('ovNavStart'), tone: 'muted'};
        else if (!project.live_metrics) home = {text: t('ovNavSync'), tone: 'muted'};
        else home = {text: t('ovNavCalm'), tone: 'ok'};

        const overdue = (project.testers || []).filter(x => !x.is_left_soft && !x.is_guest_tester && Number(x.consecutive_skips || 0) >= 3).length;
        const queue = Number(project.live_project_control?.queue_count || 0);
        const peopleAlert = overdue + queue;
        const activeUsers = Number(project.live_metrics?.active_users || 0);
        const newRes = Number(project.feedback_new_count || 0);

        return {
            home,
            manage: {
                sub: activeFormats.length ? activeFormats.join(' · ') : t('ovNavManageSub'),
                badge: '',
                badgeTone: ''
            },
            people: {
                sub: t('ovNavPeopleSub'),
                badge: peopleAlert > 0 ? number(peopleAlert) : (activeUsers > 0 ? number(activeUsers) : ''),
                badgeTone: peopleAlert > 0 ? 'warn' : 'muted'
            },
            results: {
                sub: t('ovNavResultsSub'),
                badge: newRes > 0 ? '+' + number(newRes) : '',
                badgeTone: newRes > 0 ? 'warn' : ''
            },
            growth: {
                sub: t('ovNavGrowthSub'),
                badge: '',
                badgeTone: ''
            }
        };
    }
    function projectNav(project) {
        const metrics = project.live_metrics || {};
        const score = project.live_market_score?.market_score ?? metrics.market?.market_score;
        const meta = navMeta(project);
        const [homeTab, ...sectionTabs] = tabs;
        const homeBtn = '<button type="button" class="dth-nav-home" data-lf-tab="' + homeTab[0] + '" aria-pressed="' + (selected.tab === homeTab[0]) + '">' +
            '<span class="dth-nav-home-main">' + icon(homeTab[2]) + '<span class="dth-nav-title">' + e(t(homeTab[1])) + '</span></span>' +
            '<span class="dth-nav-state is-' + meta.home.tone + '"><i aria-hidden="true"></i>' + e(meta.home.text) + '</span></button>';
        const tilesHtml = sectionTabs.map(([tab, label, glyph]) => {
            const tm = meta[tab] || {sub: '', badge: '', badgeTone: ''};
            return '<button type="button" class="dth-nav-tile" data-lf-tab="' + tab + '" aria-pressed="' + (selected.tab === tab) + '">' +
                '<span class="dth-nav-ico">' + icon(glyph) + '</span>' +
                '<span class="dth-nav-copy"><span class="dth-nav-title">' + e(t(label)) + '</span>' +
                '<small class="dth-nav-sub">' + e(tm.sub) + '</small></span>' +
                (tm.badge ? '<em class="dth-nav-badge is-' + tm.badgeTone + '">' + e(tm.badge) + '</em>' : '') +
                '</button>';
        }).join('');
        return '<section class="dth-shell">' +
            projectHeader(project) +
            '<div class="lf-kpis"><div><small>Health Index</small><strong>' + number(metrics.health_score) +
            (metrics.health_score == null ? '' : '<small>/100</small>') + '</strong></div><div><small>MarketScore</small><strong>' + number(score) +
            '</strong></div><div><small>' + e(t('lfPeople')) +
            '</small><strong>' + number(metrics.active_users) + '</strong></div></div>' +
            '<nav class="lf-project-nav" aria-label="LIVE">' + homeBtn + tilesHtml + '</nav></section>';
    }
    function workspaceModule(tab) {
        if (window.LFExtensions?.hasNested(selected.id)) return window.LFExtensions;
        if (tab === 'people') return window.LFParticipants?.hasDetail(selected.id) ? window.LFParticipants : null;
        if (tab === 'results') return window.LFResults?.hasNested(selected.id) ? window.LFResults : null;
        if (tab === 'growth') return window.LFGrowth?.hasNested(selected.id) ? window.LFGrowth : null;
        return null;
    }
    function contextBar(project, module) {
        const tabLabel = (tabs.find(([tab]) => tab === selected.tab) || [])[1];
        const label = module.backLabel?.(selected.id) || t(tabLabel || 'lfBack');
        const aside = module.headerAside?.(selected.id) || '<span class="dth-context-aside notranslate">' + e(nameOf(project)) + '</span>';
        return '<header class="dth-context">' +
            '<button type="button" class="dth-back" data-lf-action="back" aria-label="' + e(t('lfBack') + ': ' + label) + '">' +
            icon('back') + '<span>' + e(label) + '</span></button>' + aside + '</header>';
    }
    function paint() {
        paintFrame = 0;
        if (!selected || selected.actor !== account()) return;
        const project = live().find(p => idOf(p) === selected.id);
        if (!project) return;
        const tab = document.getElementById('tab-projects');
        ensureShell();
        const pinned = !!cardOf(selected.id)?.querySelector('[data-pp-pin][aria-pressed="true"]');
        const visibility = window.getProjectVisibilityMeta?.(project);
        const notifications = window.ProofPing?.isEnabled(project);
        const settings = selected.settings ? '<section class="lf-settings" aria-label="' + e(t('lfProjectSettings')) + '">' +
            '<h2>' + e(t('lfProjectSettings')) + '</h2>' +
            '<section class="lf-panel"><h4>' + e(t('lfSettingsProject')) + '</h4><div>' +
            row(t('mgVisibility'), t('mgVisibilityHint'), 'eye', 'visibility', false, visibility?.label || '') +
            row(t('ppPin'), t('mgPinHint'), 'pin', 'settings-pin', false, pinned, 'switch') +
            row(t('pcQuickSettingsEdit'), t('mgProjectDataHint'), 'sliders', 'settings-edit') +
            row(t('mgPassport'), t('mgPassportShort'), 'phone', 'mg-passport') +
            row(t('mgAnnouncement'), t('mgTopicShort'), 'send', 'mg-topic') +
            '</div></section><section class="lf-panel"><h4>' + e(t('mgNotifyGroup')) + '</h4><div>' +
            row(t('pcPingTitle'), t('mgNotifyHint'), 'message', 'settings-ping', false, notifications == null ? '' : t(notifications ? 'mgEnabled' : 'mgDisabled')) +
            row(t('lcardTelegramTopics'), t('mgTopicsHint'), 'message', 'settings-topics') +
            '</div></section><section class="lf-panel"><h4>' + e(t('lfSettingsHelp')) + '</h4><div>' +
            row(t('lfHow'), t('mgLiveHelpHint'), 'activity', 'intro') +
            row(t('lfoRelaunchTour'), t('lfoRelaunchTourHint'), 'spark', 'start-tour') +
            '</div></section><section class="lf-panel is-danger"><div>' +
            row(t('pcQuickSettingsArchive'), t('mgArchiveHint'), 'inbox', 'settings-archive') +
            '</div></section></section>' : '';
        const extNested = !!(window.LFExtensions?.hasNested(selected.id) && !selected.settings && !selected.welcome);
        const management = selected.management && !selected.settings && !extNested && window.LFManagement;
        const content = extNested ? window.LFExtensions.render(project) :
            management ? management.render(selected.management, project, row, t, e, number) : selected.legacy ? '<button class="lf-return" data-lf-action="exit-detail" type="button">' +
            icon('back') + e(t('lfBackSection')) + '</button>' +
            (selected.legacy === 'search' ? '<section class="lf-section"><h3>' + e(t('lf_search')) +
                '</h3><p>' + e(t('lfNoMeasurements')) + '</p>' + row(t('lfRouteKeywords'),t('lfRouteKeywordsDesc'),'search','campaigns') + '</section>' : '') :
            selected.tab === 'overview' ? overview(project) : sectionRows(selected.tab, project);
        const sub = !management && !selected.settings && !selected.welcome && !selected.legacy ? workspaceModule(selected.tab) : null;
        const markup = (management ? '' : (selected.settings || selected.welcome || selected.legacy ? projectHeader(project) : sub ? contextBar(project, sub) : projectNav(project))) +
            settings + (selected.settings ? '' : selected.welcome ? welcome() : content);
        if (shell._lfMarkup !== markup) {
            const focused = shell.contains(document.activeElement) ? document.activeElement : null;
            const searchFocused = focused && focused.matches?.('[data-lf-people-search]');
            const searchPos = searchFocused ? focused.selectionStart : null;
            const target = focused && ['lfAction', 'lfTab', 'lfSwitch', 'lfWidget'].find(key => key in focused.dataset);
            const priorValue = target == null ? null : focused.dataset[target];
            const openDetails = Array.from(shell.querySelectorAll('details.lf-preview-details, details.lf-mg-details')).map(d => d.open);
            shell.innerHTML = markup;
            shell._lfMarkup = markup;
            Array.from(shell.querySelectorAll('details.lf-preview-details, details.lf-mg-details')).forEach((d, idx) => {
                if (openDetails[idx]) d.open = true;
            });
            const subKey = sub ? selected.tab : '';
            if (shell._lfSubKey !== undefined && shell._lfSubKey !== subKey &&
                !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
                shell.querySelector('.dth-workspace')?.classList.add(subKey ? 'is-dth-enter-fwd' : 'is-dth-enter-back');
            }
            shell._lfSubKey = subKey;
            const animDir = selected._lfAnimDir;
            selected._lfAnimDir = '';
            if (animDir && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
                const targetEl = animDir === 'fwd'
                    ? shell.querySelector('.lf-management, .lf-settings')
                    : shell.querySelector('.lf-mg-lead, .lf-section');
                if (targetEl) targetEl.classList.add(animDir === 'fwd' ? 'is-enter-fwd' : 'is-enter-back');
                if (animDir === 'fade') shell.querySelector('.lf-preview-card')?.classList.add('is-fade');
            }
            if (searchFocused) {
                const input = shell.querySelector('[data-lf-people-search]');
                if (input) {
                    input.focus({preventScroll:true});
                    if (searchPos != null) input.setSelectionRange(searchPos, searchPos);
                }
            } else if (target) Array.from(shell.querySelectorAll('button,select')).find(node =>
                node.dataset[target] === priorValue)?.focus({preventScroll:true});
        }
        shell.hidden = false;
        tab.classList.add('lf-open');
        tab.classList.toggle('lf-legacy', !!selected.legacy && selected.legacy !== 'search');
        tab.dataset.lfManagement = selected.settings ? 'settings' : selected.management || '';
        tab.classList.toggle('lf-old-dashboard', selected.legacy === 'dashboard');
        const card = cardOf(selected.id);
        tab.querySelectorAll('.lf-selected').forEach(node => { if (node !== card) node.classList.remove('lf-selected'); });
        card?.classList.toggle('lf-selected', !!selected.legacy);
    }
    function schedule() {
        if (!paintFrame) paintFrame = requestAnimationFrame(paint);
    }
    function open(value, trigger, welcome = false) {
        const id = Number(value);
        if (!document.querySelector('#tab-projects #projects-list') || !live().some(p => idOf(p) === id)) return false;
        if (selected && selected.id !== id) window.LFOnboarding?.pauseTourForProjectSwitch?.(selected.id);
        if (!selected || account() !== selected.actor) {
            origin = trigger;
            restoreScroll = window.scrollY;
        }
        selected = {actor:account(), id, tab:'overview', legacy:'', welcome};
        selected.prefs = preferences();
        paint();
        window.scrollTo(0, 0);
        (shell.querySelector('[data-lf-action="back"]') || shell.querySelector('[data-lf-action="settings"]'))?.focus({preventScroll:true});
        window.LiveCampaigns?.activate(id);
        window.LFExtensions?.ensure?.(id);
        return true;
    }
    function exitDetail() {
        if (selected && window.LFExtensions?.hasNested(selected.id)) {
            const y = window.LFExtensions.closeNested(selected.id) || 0;
            paint();
            window.scrollTo(0, y);
            return true;
        }
        if (selected && window.LFParticipants?.hasDetail(selected.id)) {
            const y = window.LFParticipants.closeDetail(selected.id) || 0;
            paint();
            window.scrollTo(0, y);
            return true;
        }
        if (selected && window.LFResults?.hasNested(selected.id)) {
            const y = window.LFResults.closeNested(selected.id) || 0;
            paint();
            window.scrollTo(0, y);
            return true;
        }
        if (selected && window.LFGrowth?.hasNested(selected.id)) {
            const y = window.LFGrowth.closeNested(selected.id) || 0;
            paint();
            window.scrollTo(0, y);
            return true;
        }
        if (selected?.settings) {
            window.closeAllSettingsDrawers?.();
            const returnTo = selected.settingsReturn;
            Object.assign(selected, {management:returnTo.management, legacy:returnTo.legacy, settings:false, settingsReturn:null, _lfAnimDir:'back'});
            window.LiveProjectWorkspace?.open(selected.id, ['campaigns','team','results','parameters'].includes(selected.legacy) ? selected.legacy : '');
            paint();
            window.scrollTo(0, returnTo.scrollY);
            shell.querySelector('[data-lf-action="settings"]')?.focus({preventScroll:true});
            return true;
        }
        if (!selected?.legacy && !selected?.management) return false;
        const section = selected.management;
        const scrollY = section ? selected.managementScroll || 0 : 0;
        selected.management = '';
        const area = selected.legacy;
        selected.legacy = '';
        selected._lfAnimDir = 'back';
        if (area !== 'search') window.LiveProjectWorkspace?.open(selected.id, '');
        paint();
        window.scrollTo(0, scrollY);
        shell.querySelector(section ? '[data-lf-action="' + section + '"]' : '[aria-pressed="true"]')?.focus({preventScroll:true});
        return true;
    }
    function back() {
        if (!selected || !document.querySelector('#tab-projects.active')) return false;
        if (exitDetail()) return true;
        if (selected.welcome) { finish(false); return true; }
        const id = selected.id;
        window.LFOnboarding?.pauseTourForProjectSwitch?.(id);
        window.LiveProjectWorkspace?.open(id, '');
        selected = null;
        shell.hidden = true;
        document.getElementById('tab-projects').classList.remove('lf-open','lf-legacy','lf-old-dashboard');
        document.querySelectorAll('#tab-projects .lf-selected').forEach(node => node.classList.remove('lf-selected'));
        const trigger = origin?.isConnected ? origin : cardOf(id)?.querySelector('.pp-row-main');
        trigger?.focus({preventScroll:true});
        window.scrollTo(0, restoreScroll);
        return true;
    }
    function reveal(id, area) {
        if (!document.querySelector('#tab-projects.active #projects-list')) return;
        if (selected?.id === id && selected.legacy === area) return;
        if (selected?.id !== id && !open(id, cardOf(id)?.querySelector('.pp-row-main'))) return;
        selected.management = '';
        selected.legacy = area;
        paint();
    }
    function detail(area, key) {
        const id = selected.id;
        selected.legacy = area;
        paint();
        if (!window.LiveProjectWorkspace?.open(id, area)) return;
        if (key === 'history') window.pcSetActivityMode?.(id, 'history');
        if (key === 'bridge') window.LiveCampaigns?.activate(id).then(() => {
            if (selected?.id !== id || selected.legacy !== area) return;
            const target = cardOf(id)?.querySelector('.is-bridge-card details');
            if (target) target.open = true;
        });
    }
    function lfHaptic(kind) {
        try {
            const h = (window.Telegram?.WebApp || window.tg)?.HapticFeedback;
            if (!h) return;
            if (kind === 'select' && h.selectionChanged) h.selectionChanged();
            else if (h.impactOccurred) h.impactOccurred('light');
        } catch (_) {}
    }
    function lfAnimateDetails(summary) {
        const details = summary?.parentElement;
        if (!details || details.tagName !== 'DETAILS' || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return false;
        const body = Array.from(details.children).find(n => n !== summary);
        if (!body || typeof body.animate !== 'function') return false;
        const opening = details._lfState ? details._lfState === 'closed' : !details.open;
        if (details._lfAnim) { details._lfAnim.cancel(); details._lfAnim = null; }
        details._lfState = opening ? 'open' : 'closed';
        const prevOverflow = body.style.overflow;
        body.style.overflow = 'hidden';
        if (opening) {
            details.open = true;
            const h = body.scrollHeight;
            const a = body.animate([{height:'0px',opacity:0,transform:'translateY(-4px)'},{height:h+'px',opacity:1,transform:'translateY(0)'}],{duration:220,easing:'cubic-bezier(.22,1,.36,1)'});
            details._lfAnim = a;
            a.onfinish = () => {
                if (details._lfAnim !== a) return;
                body.style.height = ''; body.style.overflow = prevOverflow; details._lfAnim = null;
            };
            a.oncancel = () => {
                if (details._lfAnim !== a) return;
                body.style.height = ''; body.style.overflow = prevOverflow; details._lfAnim = null;
            };
        } else {
            const h = body.offsetHeight;
            const c = body.animate([{height:h+'px',opacity:1,transform:'translateY(0)'},{height:'0px',opacity:0,transform:'translateY(-4px)'}],{duration:180,easing:'cubic-bezier(.4,0,1,1)'});
            details._lfAnim = c;
            c.onfinish = () => {
                if (details._lfAnim !== c) return;
                details.open = false; body.style.height = ''; body.style.overflow = prevOverflow; details._lfAnim = null;
            };
            c.oncancel = () => {
                if (details._lfAnim !== c) return;
                body.style.height = ''; body.style.overflow = prevOverflow; details._lfAnim = null;
            };
        }
        return true;
    }
    function clicked(event) {
        const sum = event.target.closest('summary');
        if (sum && sum.parentElement?.matches('details.lf-preview-details, details.lf-mg-details, details.lf-future-group')) {
            lfHaptic('select');
            if (lfAnimateDetails(sum)) { event.preventDefault(); event.stopPropagation(); }
            return;
        }
        const button = event.target.closest('button');
        if (!button || !selected) return;
        if (button.dataset.lfTab) {
            lfHaptic('select');
            if (selected.tab === 'people') selected.peopleSnap = window.LFParticipants?.snapshot(selected.id);
            window.LFExtensions?.clearStack?.(selected.id);
            window.LFParticipants?.closeDetail(selected.id);
            if (selected.tab === 'results') window.LFResults?.closeNested(selected.id);
            if (selected.tab === 'growth') window.LFGrowth?.closeNested(selected.id);
            selected.tab = button.dataset.lfTab;
            selected.management = '';
            selected.legacy = '';
            selected.settings = false;
            selected._lfAnimDir = 'fade';
            if (selected.tab === 'people' && selected.peopleSnap) window.LFParticipants?.restore(selected.id, selected.peopleSnap);
            paint();
            return;
        }
        const action = button.dataset.lfAction;
        const id = selected.id;
        if (action === 'back') back();
        else if (window.LFOverview?.act(action, id)) { lfHaptic('select'); paint(); }
        else if (action === 'open-cooperation' || action === 'open-bridge' || action === 'open-campaigns') {
            window.LFExtensions?.clearStack?.(id);
            window.LFProjectSpace.openSection(id, action.replace('open-', ''));
        }
        else if (action && action.startsWith('ext-') && window.LFExtensions?.act(action, id)) { lfHaptic('select'); paint(); }
        else if (action === 'ext-catalog') { lfHaptic('light'); openExtensionCatalog(id); }
        else if (action === 'open-people-attention' || action === 'open-people-queue' || (action && action.startsWith('pa-'))) {
            window.LFExtensions?.clearStack?.(id);
            lfHaptic('select');
            const result = window.LFParticipants?.act(action, id, button);
            if (result === 'people') { selected.tab = 'people'; selected.management = ''; selected.legacy = ''; }
            paint();
            if (result === 'restore') window.scrollTo(0, window.LFParticipants.snapshot(id).scroll || 0);
        }
        else if (action === 'switch-project') { lfHaptic('light'); event.preventDefault(); event.stopPropagation(); setTimeout(openProjectPicker, 0); }
        else if (action === 'visibility') window.openVisibilityModeModal?.(id, event);
        else if (action === 'open-people') { window.LFExtensions?.clearStack?.(id); selected.tab = 'people'; selected.management = ''; selected.legacy = ''; paint(); }
        else if (action?.startsWith('res-')) {
            lfHaptic('select');
            window.LFResults?.act(action, id, button, event);
            paint();
        }
        else if (action?.startsWith('gr-')) {
            lfHaptic('select');
            window.LFGrowth?.act(action, id);
            paint();
        }
        else if (action === 'mg-topic-bump') { lfHaptic('light'); window.LiveTopic?.openBump?.(id); }
        else if (action === 'si-summary-retry') { lfHaptic('light'); window.LiveSearchIntelligence?.ensureSummary?.(id, true); }
        else if (action?.startsWith('mg-')) {
            if (action === 'mg-preview-market' || action === 'mg-preview-activity') { lfHaptic('select'); selected._lfAnimDir = 'fade'; }
            else if (action === 'mg-route-status') lfHaptic('select');
            window.LFManagement?.act(action, id, button, event, cardOf(id));
        }
        else if (window.LFManagement?.sections.has(action)) {
            lfHaptic('light');
            selected.tab = 'manage';
            selected.settings = false;
            selected.managementScroll = window.scrollY;
            selected.management = action;
            selected._lfAnimDir = 'fwd';
            const area = window.LFManagement.area(action);
            if (area) detail(area, action);
            else { selected.legacy = ''; paint(); }
            window.scrollTo(0, 0);
            shell.querySelector('[data-lf-action="exit-detail"]')?.focus({preventScroll:true});
        }
        else if (action === 'exit-detail') exitDetail();
        else if (action === 'continue' || action === 'skip') finish(action === 'continue');
        else if (action === 'intro') { window.closeAllSettingsDrawers?.(); window.LFOnboarding?.stopTour?.(false); Object.assign(selected, {settings:false, settingsReturn:null, legacy:'', management:'', welcome:true}); paint(); }
        else if (action === 'start-tour') {
            window.closeAllSettingsDrawers?.();
            Object.assign(selected, {settings:false, settingsReturn:null, legacy:'', management:'', welcome:false, tab:'overview'});
            paint();
            window.scrollTo(0, 0);
            window.LFOnboarding?.startGuidedExperience?.(id, 0);
        }
        else if (action === 'resume-tour') {
            const saved = Number(window.LFOnboarding?.getState?.(id)?.tourStep || 0);
            window.LFOnboarding?.startGuidedExperience?.(id, saved);
        }
        else if (action === 'history-import') { window.LiveHistoryImport?.open?.(id); }
        else if (action === 'widgets') { selected.editing = !selected.editing; paint(); }
        else if (action === 'reset') { selected.prefs.widgets = widgetsDefault.slice(); selected.prefs.hiddenWidgets = []; save(); paint(); }
        else if (action?.startsWith('up-') || action?.startsWith('down-')) {
            const [direction, widget] = action.split('-');
            const items = selected.prefs.widgets;
            const index = items.indexOf(widget);
            const other = index + (direction === 'up' ? -1 : 1);
            if (index >= 0 && other >= 0 && other < items.length) {
                [items[index],items[other]] = [items[other],items[index]];
                save(); paint();
            }
        }
        else if (action === 'legacy') {
            window.closeAllSettingsDrawers?.();
            Object.assign(selected, {settings:false, settingsReturn:null, management:'', legacy:'dashboard'});
            paint();
            const card = cardOf(id);
            if (card?.classList.contains('card-collapsed')) card.querySelector('[data-lws-analytics-toggle],[data-lws-fold]')?.click();
        }
        else if (action === 'search') {
            if (window.LiveCampaignWizard?.openResearch) window.LiveCampaignWizard.openResearch(id, 'menu');
            else { selected.tab = 'growth'; paint(); }
        }
        else if (action === 'open-results') { selected.tab = 'results'; selected.management = ''; selected.legacy = ''; paint(); }
        else if (action === 'open-manage') { selected.tab = 'manage'; selected.management = ''; selected.legacy = ''; paint(); }
        else if (action === 'open-contracts') { selected.tab = 'manage'; selected.management = 'contracts'; selected.legacy = ''; paint(); }
        else if (action === 'create-task') { selected.tab = 'manage'; selected.management = 'cooperation'; selected.legacy = ''; paint(); }
        else if (action === 'growth') { selected.tab = 'growth'; paint(); }
        else if (action === 'settings') {
            if (selected.settings) { exitDetail(); return; }
            selected.settingsReturn = {management:selected.management, legacy:selected.legacy, scrollY:window.scrollY};
            selected.settings = true;
            selected.legacy = '';
            paint();
            window.scrollTo(0, 0);
        }
        else if (action === 'settings-pin') { cardOf(id)?.querySelector('[data-pp-pin]')?.click(); schedule(); }
        else if (action === 'settings-edit') window.openEditModal?.(id);
        else if (action === 'settings-archive') window.openDeleteModal?.(id);
        else if (action === 'settings-topics') {
            window.ProjectFeedback?.openRoutes(id);
        }
        else if (action === 'settings-ping') {
            const target = cardOf(id)?.querySelector('[data-pc-ping-drawer] .pc-quick-tile__toggle');
            target?.click();
        }
        else if (action === 'pulse') {
            selected.tab = 'growth';
            selected.management = '';
            selected.legacy = '';
            window.LFGrowth?.openView(id, 'pulse');
            paint();
        }
        else if (action === 'passport') window.openPlayStorePassport?.(id, event);
        else if (action === 'feedback') window.openProjectResultsFeedback?.(id);
        else if (action === 'review-queue') { selected.tab = 'results'; selected.management = ''; selected.legacy = ''; window.LFResults?.openQueue(id); paint(); }
        else if (['partners','contractors','history'].includes(action)) detail('team', action);
        else if (action === 'results') detail('results', action);
        else if (action === 'assignments') detail('campaigns', action);
    }
    function finish(startGuided) {
        selected.welcome = false;
        selected.tab = 'overview';
        selected.prefs.steps = !!startGuided;
        const id = selected.id;
        if (id) window.LFOnboarding?.patchState?.(id, { welcomeDone: true });
        save(); paint();
        window.scrollTo(0,0);
        shell.querySelector('[data-lf-tab="overview"]')?.focus({preventScroll:true});
        if (!id) return;
        if (startGuided) {
            const launch = () => {
                if (selected?.id === id && !selected.welcome) {
                    window.LFOnboarding?.startGuidedExperience?.(id, 0);
                }
            };
            if (window.LFOnboarding?.maybeOfferHistoryAfterWelcome) {
                window.LFOnboarding.maybeOfferHistoryAfterWelcome(id, launch);
            } else {
                launch();
            }
        }
        // When skipping to project directly, do NOT start tour and do NOT mark history import declined.
    }
    function openSection(id, section) {
        const numId = Number(id);
        if (!live().some(p => idOf(p) === numId)) return false;
        if (!selected || selected.id !== numId) open(numId);
        if (!selected) return false;
        selected.welcome = false;
        selected.settings = false;
        selected.legacy = '';
        const alias = {participants:'people', tasks:'results', analytics:'growth', intelligence:'growth', publication:'overview'};
        const normalized = alias[section] || section;
        if (['overview','manage','people','results','growth'].includes(normalized)) {
            selected.tab = normalized; selected.management = '';
        } else {
            selected.tab = 'manage'; selected.management = normalized;
        }
        paint();
        window.scrollTo(0, 0);
        return true;
    }
    function openExtensionCatalog(appId) {
        const project = live().find(p => idOf(p) === Number(appId));
        if (!project) return;
        const model = window.DthLive.extensionsModel(project);
        const layer = document.createElement('div');
        layer.className = 'modal-overlay active project-instructions-overlay lf-project-picker';
        layer.style.zIndex = '12000';
        layer.innerHTML = '<section class="lf-picker-sheet" role="dialog" aria-modal="true" aria-label="' + e(t('dthExtCatalog')) + '">' +
            '<div class="lf-picker-handle" aria-hidden="true"></div>' +
            '<header class="lf-picker-head"><h2>' + e(t('dthExtCatalog')) + '</h2><button type="button" class="lf-picker-close" data-lf-picker-close aria-label="' + e(t('lmClose')) + '">' + icon('close') + '</button></header>' +
            '<p class="lf-note" style="padding:0 16px">' + e(t('dthExtCatalogHint')) + '</p>' +
            '<div class="lf-picker-list">' + model.catalog.map(item =>
                '<button type="button" class="lf-picker-row" data-lf-ext="' + e(item.action) + '"><span class="lf-picker-copy"><strong>' +
                e(t(item.titleKey)) + '</strong><small>' + e(t('dthExtOpenExisting')) + '</small></span>' + icon('chev') + '</button>'
            ).join('') + '</div></section>';
        document.body.appendChild(layer);
        const close = () => layer.remove();
        layer.addEventListener('click', event => {
            if (event.target === layer || event.target.closest('[data-lf-picker-close]')) { close(); return; }
            const pick = event.target.closest('[data-lf-ext]');
            if (!pick) return;
            close();
            openSection(appId, pick.dataset.lfExt);
        });
    }
    function openProjectPicker() {
        if (!selected) return;
        const projects = live();
        const layer = document.createElement('div');
        layer.className = 'modal-overlay active project-instructions-overlay lf-project-picker';
        layer.style.zIndex = '12000';
        layer.innerHTML = '<section class="lf-picker-sheet" role="dialog" aria-modal="true" aria-label="' + e(t('lfSwitch')) + '">' +
            '<div class="lf-picker-handle" aria-hidden="true"></div>' +
            '<header class="lf-picker-head"><h2>' + e(t('lfSwitch')) + '</h2><button type="button" class="lf-picker-close" data-lf-picker-close aria-label="' + e(t('lmClose')) + '">' + icon('close') + '</button></header>' +
            (projects.length > 6 ? '<input type="search" data-lf-picker-search placeholder="' + e(t('mkSearch')) + '">' : '') +
            '<div class="lf-picker-list">' + projects.map(project => {
                const current = idOf(project) === selected.id;
                return '<button type="button" class="lf-picker-row" data-lf-pick="' + idOf(project) + '"' +
                    (current ? ' aria-current="true"' : '') + '>' + avatar(project) +
                    '<span class="lf-picker-copy"><strong class="notranslate">' + e(nameOf(project)) + '</strong><small>LIVE</small></span>' +
                    (current ? icon('check') : '<span class="lf-picker-mark"></span>') + '</button>';
            }).join('') + '</div></section>';
        document.body.appendChild(layer);
        const close = () => {
            if (layer.classList.contains('is-closing')) return;
            if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { layer.remove(); return; }
            layer.classList.add('is-closing');
            setTimeout(() => layer.remove(), 165);
        };
        layer.addEventListener('click', event => {
            if (event.target === layer || event.target.closest('[data-lf-picker-close]')) { close(); return; }
            const pick = event.target.closest('[data-lf-pick]');
            if (!pick) return;
            const next = Number(pick.dataset.lfPick);
            close();
            if (next !== selected?.id) open(next);
        });
        layer.querySelector('[data-lf-picker-search]')?.addEventListener('input', event => {
            const query = event.target.value.trim().toLowerCase();
            layer.querySelectorAll('[data-lf-pick]').forEach(button => {
                button.hidden = query && !button.textContent.toLowerCase().includes(query);
            });
        });
        layer.querySelector('[data-lf-picker-close]').focus({preventScroll:true});
    }
    function changed(event) {
        if (event.target.matches('[data-lf-switch]')) open(event.target.value);
        if (event.target.matches('[data-lf-compact-ext]')) {
            selected.prefs.compactExtensions = !!event.target.checked;
            save(); paint();
            return;
        }
        const key = event.target.dataset.lfWidget;
        if (widgetsDefault.includes(key)) {
            const widgets = selected.prefs.widgets;
            const hidden = new Set(selected.prefs.hiddenWidgets || []);
            if (event.target.checked) {
                selected.prefs.widgets = [...new Set([...widgets,key])];
                hidden.delete(key);
            } else {
                selected.prefs.widgets = widgets.filter(widget => widget !== key);
                hidden.add(key);
            }
            selected.prefs.hiddenWidgets = [...hidden];
            save(); paint();
        }
    }
    function decorateRow(card, rowNode, project, phase) {
        const label = rowNode.querySelector('.pp-row-copy small');
        const toggle = rowNode.querySelector('.pp-chevron');
        if (toggle && !toggle.querySelector('.lf-icon')) toggle.innerHTML = icon('chev');
        const avatarSlot = rowNode.querySelector('.pp-row-avatar');
        if (avatarSlot && !avatarSlot.querySelector('img,.lf-icon')) avatarSlot.innerHTML = icon('phone');
        if (phase === 'live') {
            const sub = 'LIVE · ' + (project.live_metrics?.active_users == null ? statusText(project) :
                t('lfParticipantCount',{n:number(project.live_metrics.active_users)}) + ' · ' + statusText(project));
            if (label.textContent !== sub) label.textContent = sub;
        } else {
            const stage = t({testing:'lfTesting',moderation:'pipelinePhaseModeration',coordinated:'lfCoordination'}[phase]);
            if (!label.textContent.startsWith(stage + ' · ')) label.prepend(stage + ' · ');
        }
    }
    function sync(counts) {
        const tab = document.getElementById('tab-projects');
        if (!tab) return;
        tab.classList.add('lf-projects');
        const empty = tab.querySelector('#projects-list > .empty-state');
        if (empty && !empty.querySelector('.lf-empty-cta')) {
            empty.innerHTML = icon('phone') + '<h3>' + e(t('lfEmptyTitle')) + '</h3><p>' + e(t('lfEmptyDescription')) +
                '</p><button class="lf-empty-cta" type="button" onclick="openAddProjectChooser()">' + e(t('lfAdd')) + '</button>';
        }
        if (empty) empty.hidden = counts.all > 0 || !!tab.querySelector('.la-pending');
        if (selected && selected.actor !== account()) {
            window.LFOnboarding?.stopTour?.(false);
            selected = null;
            shell.hidden = true;
            tab.classList.remove('lf-open','lf-legacy','lf-old-dashboard');
        }
        if (selected && !live().some(p => idOf(p) === selected.id)) back();
        if (selected) schedule();
    }
    function projectUpdated(project) {
        if (selected && project && selected.id === idOf(project)) schedule();
    }
    window.addEventListener('live-campaigns:data', event => {
        if (selected?.id === event.detail.appId) schedule();
    });
    window.addEventListener('live-topic:updated', event => {
        if (selected?.id === event.detail?.appId) schedule();
    });
    window.addEventListener('live-search:updated', event => {
        if (selected?.id === event.detail?.appId) schedule();
    });
    window.addEventListener('live-results:updated', event => {
        if (selected?.id === event.detail?.appId) schedule();
    });
    window.addEventListener('live-growth:updated', event => {
        if (selected?.id === event.detail?.appId) schedule();
    });
    window.addEventListener('live-extensions:updated', event => {
        if (selected?.id === event.detail?.appId) schedule();
    });
    async function verified(id) {
        const actor = account();
        if (typeof window.loadProjects === 'function') await window.loadProjects(false, true);
        if (actor !== account() || !live().some(project => idOf(project) === Number(id))) return false;
        if (!document.querySelector('#tab-projects.active')) window.switchTab?.('projects');
        return open(id, null, true);
    }
    window.LFProjectSpace = {verified, openWelcome:id => open(id, null, true), open, openSection, back, reveal, decorateRow, sync, projectUpdated, icon, paint: schedule, currentTab: () => selected?.tab || 'overview'};
})();
