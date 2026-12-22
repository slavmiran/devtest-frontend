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
        book:'<path d="M3 4h7a2 2 0 0 1 2 2v15a3 3 0 0 0-3-2H3ZM21 4h-7a2 2 0 0 0-2 2v15a3 3 0 0 1 3-2h6Z"/>'
    });
    const tabs = [
        ['overview', 'lfOverview', 'grid'], ['manage', 'lfManage', 'sliders'],
        ['people', 'lfPeople', 'users'], ['tasks', 'lfTasks', 'tasks'],
        ['analytics', 'lfAnalytics', 'chart'], ['intelligence', 'Intelligence', 'spark']
    ];
    const menus = {
        manage: [
            ['publication', 'send'], ['cooperation', 'route'], ['bridge', 'link'],
            ['contracts', 'wallet'], ['flow', 'activity'], ['campaigns', 'grid']
        ],
        people: [['partners', 'users'], ['contractors', 'tasks'], ['history', 'clock']],
        tasks: [['assignments', 'tasks'], ['catalog', 'grid'], ['results', 'inbox']],
        analytics: [
            ['pulse', 'activity'], ['search', 'search'], ['passport', 'phone'],
            ['feedback', 'message'], ['console', 'chart'], ['vitals', 'shield']
        ],
        intelligence: [
            ['keywords', 'search'], ['aso', 'chart'], ['competitors', 'users'],
            ['competitorReviews', 'message'], ['brief', 'spark']
        ]
    };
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
        const id = idOf(project);
        const hist = project.live_metrics?.history_import;
        const histRow = tab === 'analytics' && hist?.available && !hist?.imported
            ? row(t('lfoHistoryEntry'), t('lfoHistoryEntryDesc'), 'clock', 'history-import')
            : '';
        return '<section class="lf-section"><h3>' + e(t(tabs.find(item => item[0] === tab)[1])) + '</h3>' +
            histRow +
            menus[tab].map(([key, glyph]) => row(t('lf_' + key), t('lf_' + key + '_desc'), glyph, key, future.has(key))).join('') +
            '</section>';
    }
    const widgetsDefault = ['pulse','resources','search'];

    function storageKey() {
        return 'dth.live.overview.v1:' + selected.actor + ':' + selected.id;
    }
    function preferences() {
        let saved = {};
        try { saved = JSON.parse(localStorage.getItem(storageKey())) || {}; } catch (_) {}
        return {
            steps: saved.steps === true,
            widgets: Array.isArray(saved.widgets) ? [...new Set(saved.widgets.filter(key => widgetsDefault.includes(key)))] : widgetsDefault.slice()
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
                '</small></span></div>').join('') + '<button type="button" class="lf-empty-cta" data-lf-action="continue">' +
            e(t('lfOpenLive')) + ' →</button><button type="button" class="lf-skip" data-lf-action="skip">' + e(t('lfSkip')) + '</button></section>';
    }
    function pulse(project) {
        const values = project.live_metrics?.installs?.daily_7d;
        const title = '<div class="lf-between"><button class="lf-link lf-widget-heading" data-lf-action="pulse" type="button">' +
            e(t('lf_pulse')) + '</button><small>' + e(t('lfSevenDays')) + '</small></div>';
        if (!Array.isArray(values) || values.length !== 7 || !values.every(n => Number.isInteger(n) && n >= 0)) {
            return '<section class="lf-section">' + title + '<p>' + e(t('lfCollecting')) + '</p></section>';
        }
        const max = Math.max(1,...values);
        const points = values.map((n,i) => (i*60) + ',' + (95-78*n/max)).join(' ');
        return '<section class="lf-section">' + title + '<p>' + e(t('lfObserved',{n:number(values.reduce((a,b) => a+b,0))})) +
            '</p><svg class="lf-graph" viewBox="0 0 360 105" preserveAspectRatio="none" role="img" aria-label="' +
            e(t('lwsGraph',{values:values.join(', ')})) + '"><path d="M0 96H360 M0 48H360"/><polygon points="0,105 ' +
            points + ' 360,105"/><polyline points="' + points + '"/></svg></section>';
    }
    function widgetSettings(widgets) {
        const labels = {pulse:'lf_pulse',resources:'lfResources',search:'lf_search'};
        return '<div class="lf-widget-settings"><p>' + e(t('lfWidgetHint')) + '</p>' +
            widgetsDefault.map(key => '<label><input type="checkbox" data-lf-widget="' + key + '"' +
                (widgets.includes(key) ? ' checked' : '') + '> ' + e(t(labels[key])) + '</label>').join('') +
            widgets.map((key,i) => '<div class="lf-between">' + e(t(labels[key])) + '<span>' +
                '<button type="button" class="lf-icon-button" data-lf-action="up-' + key + '" aria-label="' +
                e(t('lfMoveUp',{name:t(labels[key])})) + '"' + (i===0 ? ' disabled' : '') + '>↑</button>' +
                '<button type="button" class="lf-icon-button" data-lf-action="down-' + key + '" aria-label="' +
                e(t('lfMoveDown',{name:t(labels[key])})) + '"' + (i===widgets.length-1 ? ' disabled' : '') + '>↓</button></span></div>').join('') +
            '<button type="button" class="lf-link" data-lf-action="reset">' + e(t('lfResetWidgets')) + '</button></div>';
    }
    function overview(project) {
        const {steps,widgets} = selected.prefs;
        const onbHidden = !!window.LFOnboarding?.getState?.(selected.id)?.startHidden;
        const showStart = steps && !onbHidden;
        const pool = project.live_project_control?.pool_available;
        const hist = project.live_metrics?.history_import;
        const hasPendingHist = !!(hist?.available && !hist?.imported);
        const rocketSvg = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13c0-5 5-9 12-9 0 7-4 12-9 12l-3-3Z"/><path d="M12 10h.01M6 16l-2 4 4-2"/></svg>';
        const compassSvg = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5"/></svg>';
        const mapSvg = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2Z"/><path d="M9 4v14M15 6v14"/></svg>';
        const first = showStart ? '<section class="lf-section lfo-start-block">' +
            '<div class="lf-between"><h3>' + e(t('lfoStartBlockTitle')) + '</h3><button type="button" class="lf-link" data-lf-action="hide">' + e(t('lfHide')) + '</button></div>' +
            '<p class="lfo-start-lead">' + e(t('lfoStartBlockLead')) + '</p>' +
            '<div class="lfo-start-cards">' +
            '<button type="button" class="lfo-start-card" data-lf-action="start-cooperation">' +
                '<span class="lfo-start-ico">' + rocketSvg + '</span>' +
                '<span class="lfo-start-copy"><strong>' + e(t('lfoCardCoopTitle')) + '</strong><small class="lfo-start-kicker">' + e(t('lfoCardCoopKicker')) + '</small>' +
                '<p>' + e(t('lfoCardCoopDesc')) + '</p>' +
                '<span class="lfo-start-chips"><i>' + e(t('lfoChipMutual')) + '</i><i>Bridge</i><i>' + e(t('lfoChipContracts')) + '</i></span></span>' +
                icon('chev') + '</button>' +
            '<button type="button" class="lfo-start-card" data-lf-action="growth">' +
                '<span class="lfo-start-ico">' + compassSvg + '</span>' +
                '<span class="lfo-start-copy"><strong>' + e(t('lfoCardGrowthTitle')) + '</strong><small class="lfo-start-kicker">' + e(t('lfoCardGrowthKicker')) + '</small>' +
                '<p>' + e(t('lfoCardGrowthDesc')) + '</p></span>' +
                icon('chev') + '</button>' +
            '<button type="button" class="lfo-start-card" data-lf-action="start-tour">' +
                '<span class="lfo-start-ico">' + mapSvg + '</span>' +
                '<span class="lfo-start-copy"><strong>' + e(t('lfoCardTourTitle')) + '</strong><small class="lfo-start-kicker">' + e(t('lfoCardTourKicker')) + '</small>' +
                '<p>' + e(t('lfoCardTourDesc')) + '</p></span>' +
                icon('chev') + '</button>' +
            '</div>' +
            (hasPendingHist ? '<button type="button" class="lfo-hist-pill" data-lf-action="history-import">' + icon('clock') + '<span>' + e(t('lfoHistoryEntry')) + '</span></button>' : '') +
            '<p class="lfo-start-foot">' + e(t('lfoStartBlockFoot')) + '</p></section>'
            : (!showStart ? '<div class="lfo-restore-row"><button type="button" class="lf-link" data-lf-action="restore-start">' + e(t('lfoShowStart')) + '</button></div>' : '');
        const blocks = {
            pulse: () => pulse(project),
            resources: () => '<section class="lf-section lf-resources"><div><small>' + e(t('lfNewPeople')) +
                '</small><strong>—</strong></div><div><small>' + e(t('lfPool')) + '</small><strong>' +
                number(pool) + (pool == null ? '' : ' <small>BUST</small>') + '</strong></div></section>',
            search: () => '<section class="lf-section">' + row(t('lf_search'),t('lfNoMeasurements'),'search','search') + '</section>'
        };
        // The dashboard counts app_feedback rows in actionable statuses; photo views and unread badges are separate.
        const count = Number(project.feedback_new_count);
        const plural = new Intl.PluralRules(window.lang === 'en' ? 'en' : 'ru').select(count);
        const queue = count > 0
            ? row(t('lfReviewQueue_' + plural,{n:number(count)}),'','inbox','review-queue') : '';
        const queueIndex = widgets.includes('resources') ? widgets.indexOf('resources') + 1 :
            widgets.includes('search') ? widgets.indexOf('search') : widgets.length;
        const blocksWithQueue = widgets.map(key => blocks[key]());
        blocksWithQueue.splice(queueIndex,0,queue);
        return first + '<div class="lf-between lf-overview-title"><h3>' + e(t('lfMyOverview')) +
            '</h3><button type="button" class="lf-link" data-lf-action="widgets" aria-expanded="' + !!selected.editing + '">' +
            icon('sliders') + e(t(selected.editing?'lfDone':'lfWidgets')) + '</button></div>' +
            (selected.editing ? widgetSettings(widgets) : '') + blocksWithQueue.join('');
    }
    function ensureShell() {
        if (shell?.isConnected) return;
        shell = document.createElement('section');
        shell.className = 'lf-space';
        shell.id = 'lf-project-space';
        shell.hidden = true;
        document.getElementById('projects-list').before(shell);
        shell.addEventListener('click', clicked);
        shell.addEventListener('change', changed);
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
        const nested = !!(selected.settings || selected.legacy || selected.welcome);
        return '<header class="lf-project-head">' + (nested ? '<button class="lf-icon-button" type="button" data-lf-action="back" aria-label="' + e(t('lfBack')) + '">' +
            icon('back') + '</button>' : '') + '<span class="lf-project-avatar">' + avatar(project) + indicator + '</span><div class="lf-title">' +
            (projects.length > 1 ? '<button type="button" class="lf-picker" data-lf-action="switch-project" aria-haspopup="dialog"><span>' + e(nameOf(project)) + '</span>' + icon('down') + '</button>' :
                '<strong>' + e(nameOf(project)) + '</strong>') +
            '<small>LIVE · Google Play</small><small class="lf-status' + tone + '" data-lf-status>' + e(statusText(project)) + '</small></div>' +
            '<button class="lf-icon-button" type="button" data-lf-action="settings" aria-label="' + e(t('lfSettings')) + '">' + icon('settings') + (pinned ? '<span class="lf-header-pin" role="img" aria-label="' + e(t('ppUnpin')) + '">' +
                icon('pin') + '</span>' : '') + '</button></header>';
    }
    function projectNav(project) {
        const metrics = project.live_metrics || {};
        const score = project.live_market_score?.market_score ?? metrics.market?.market_score;
        return '<div class="lf-kpis"><div><small>MarketScore</small><strong>' + number(score) +
            '</strong></div><div><small>Health Index</small><strong>' + number(metrics.health_score) +
            (metrics.health_score == null ? '' : '<small>/100</small>') + '</strong></div><div><small>' + e(t('lfPeople')) +
            '</small><strong>' + number(metrics.active_users) + '</strong></div></div>' +
            '<nav class="lf-project-nav" aria-label="LIVE">' + tabs.map(([tab, label, glyph]) =>
                '<button type="button" data-lf-tab="' + tab + '" aria-pressed="' + (selected.tab === tab) + '">' +
                icon(glyph) + e(label === 'Intelligence' ? label : t(label)) + '</button>').join('') + '</nav>';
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
            '</div></section><section class="lf-panel"><h4>' + e(t('mgNotifyGroup')) + '</h4><div>' +
            row(t('pcPingTitle'), t('mgNotifyHint'), 'message', 'settings-ping', false, notifications == null ? '' : t(notifications ? 'mgEnabled' : 'mgDisabled')) +
            row(t('lcardTelegramTopics'), t('mgTopicsHint'), 'message', 'settings-topics') +
            '</div></section><section class="lf-panel"><h4>' + e(t('lfSettingsHelp')) + '</h4><div>' +
            row(t('lfHow'), t('mgLiveHelpHint'), 'activity', 'intro') +
            '</div></section><section class="lf-panel is-danger"><div>' +
            row(t('pcQuickSettingsArchive'), t('mgArchiveHint'), 'inbox', 'settings-archive') +
            '</div></section></section>' : '';
        const management = selected.management && !selected.settings && window.LFManagement;
        const content = management ? management.render(selected.management, project, row, t, e, number) : selected.legacy ? '<button class="lf-return" data-lf-action="exit-detail" type="button">' +
            icon('back') + e(t('lfBackSection')) + '</button>' +
            (selected.legacy === 'search' ? '<section class="lf-section"><h3>' + e(t('lf_search')) +
                '</h3><p>' + e(t('lfNoMeasurements')) + '</p>' + row(t('lfRouteKeywords'),t('lfRouteKeywordsDesc'),'search','campaigns') + '</section>' : '') :
            selected.tab === 'overview' ? overview(project) : sectionRows(selected.tab, project);
        const markup = (management ? '' : projectHeader(project)) + settings + (selected.settings ? '' : selected.welcome ? welcome() : (management ? '' : projectNav(project)) + content);
        if (shell._lfMarkup !== markup) {
            const focused = shell.contains(document.activeElement) ? document.activeElement : null;
            const target = focused && ['lfAction', 'lfTab', 'lfSwitch', 'lfWidget'].find(key => key in focused.dataset);
            const priorValue = target == null ? null : focused.dataset[target];
            const openDetails = Array.from(shell.querySelectorAll('details.lf-preview-details, details.lf-mg-details')).map(d => d.open);
            shell.innerHTML = markup;
            shell._lfMarkup = markup;
            Array.from(shell.querySelectorAll('details.lf-preview-details, details.lf-mg-details')).forEach((d, idx) => {
                if (openDetails[idx]) d.open = true;
            });
            const animDir = selected._lfAnimDir;
            selected._lfAnimDir = '';
            if (animDir && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
                const targetEl = animDir === 'fwd'
                    ? shell.querySelector('.lf-management, .lf-settings')
                    : shell.querySelector('.lf-mg-lead, .lf-section');
                if (targetEl) targetEl.classList.add(animDir === 'fwd' ? 'is-enter-fwd' : 'is-enter-back');
                if (animDir === 'fade') shell.querySelector('.lf-preview-card')?.classList.add('is-fade');
            }
            if (target) Array.from(shell.querySelectorAll('button,select')).find(node =>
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
        return true;
    }
    function exitDetail() {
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
        if (sum && sum.parentElement?.matches('details.lf-preview-details, details.lf-mg-details')) {
            lfHaptic('select');
            if (lfAnimateDetails(sum)) { event.preventDefault(); event.stopPropagation(); }
            return;
        }
        const button = event.target.closest('button');
        if (!button || !selected) return;
        if (button.dataset.lfTab) {
            lfHaptic('select');
            selected.tab = button.dataset.lfTab;
            selected.management = '';
            selected.legacy = '';
            selected.settings = false;
            selected._lfAnimDir = 'fade';
            paint();
            return;
        }
        const action = button.dataset.lfAction;
        const id = selected.id;
        if (action === 'back') back();
        else if (action === 'switch-project') { lfHaptic('light'); event.preventDefault(); event.stopPropagation(); setTimeout(openProjectPicker, 0); }
        else if (action === 'visibility') window.openVisibilityModeModal?.(id, event);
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
        else if (action === 'intro') { window.closeAllSettingsDrawers?.(); Object.assign(selected, {settings:false, settingsReturn:null, legacy:'', management:'', welcome:true}); paint(); }
        else if (action === 'hide') { selected.prefs.steps = false; window.LFOnboarding?.patchState?.(id, { startHidden: true }); save(); paint(); }
        else if (action === 'restore-start') { selected.prefs.steps = true; window.LFOnboarding?.patchState?.(id, { startHidden: false }); save(); paint(); }
        else if (action === 'start-cooperation') {
            const p = live().find(item => idOf(item) === id);
            if (p && window.LFOnboarding?.openStartCooperation) window.LFOnboarding.openStartCooperation(p);
            else { selected.tab = 'manage'; selected.management = 'cooperation'; paint(); }
        }
        else if (action === 'start-tour') { window.LFOnboarding?.startTour?.(id); }
        else if (action === 'history-import') { window.LiveHistoryImport?.open?.(id); }
        else if (action === 'widgets') { selected.editing = !selected.editing; paint(); }
        else if (action === 'reset') { selected.prefs.widgets = widgetsDefault.slice(); save(); paint(); }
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
            else { selected.tab = 'intelligence'; paint(); }
        }
        else if (action === 'create-task') { selected.tab = 'manage'; selected.management = 'cooperation'; selected.legacy = ''; paint(); }
        else if (action === 'growth') { selected.tab = 'intelligence'; paint(); }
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
        else if (action === 'pulse') window.LiveMetricsAnalytics?.open(id);
        else if (action === 'passport') window.openPlayStorePassport?.(id, event);
        else if (action === 'feedback') window.openProjectResultsFeedback?.(id);
        else if (action === 'review-queue') window.openProjectFeedback?.(id, false, {preferUnprocessed:true});
        else if (['partners','contractors','history'].includes(action)) detail('team', action);
        else if (action === 'results') detail('results', action);
        else if (action === 'assignments') detail('campaigns', action);
    }
    function finish(steps) {
        selected.welcome = false;
        selected.tab = 'overview';
        selected.prefs.steps = steps;
        if (selected.id) window.LFOnboarding?.patchState?.(selected.id, { welcomeDone: true, startHidden: false });
        save(); paint();
        window.scrollTo(0,0);
        shell.querySelector('[data-lf-tab="overview"]')?.focus({preventScroll:true});
        if (selected.id && window.LFOnboarding?.maybeOfferHistoryAfterWelcome) {
            window.LFOnboarding.maybeOfferHistoryAfterWelcome(selected.id);
        }
    }
    function openSection(id, section) {
        const numId = Number(id);
        if (!live().some(p => idOf(p) === numId)) return false;
        if (!selected || selected.id !== numId) open(numId);
        if (!selected) return false;
        selected.welcome = false;
        selected.settings = false;
        selected.legacy = '';
        if (['overview','analytics','participants','tasks','intelligence','manage'].includes(section)) {
            selected.tab = section; selected.management = '';
        } else {
            selected.tab = 'manage'; selected.management = section;
        }
        paint();
        window.scrollTo(0, 0);
        return true;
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
        const key = event.target.dataset.lfWidget;
        if (widgetsDefault.includes(key)) {
            const widgets = selected.prefs.widgets;
            selected.prefs.widgets = event.target.checked ? [...new Set([...widgets,key])] : widgets.filter(widget => widget !== key);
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
    async function verified(id) {
        const actor = account();
        if (typeof window.loadProjects === 'function') await window.loadProjects(false, true);
        if (actor !== account() || !live().some(project => idOf(project) === Number(id))) return false;
        if (!document.querySelector('#tab-projects.active')) window.switchTab?.('projects');
        return open(id, null, true);
    }
    window.LFProjectSpace = {verified, openWelcome:id => open(id, null, true), open, openSection, back, reveal, decorateRow, sync, projectUpdated, icon, paint: schedule};
})();
