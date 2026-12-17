/* LF-UI-01 v2 routes to the existing LIVE project components. */
(function () {
    'use strict';
    const paths = {
        "phone": "<rect x=\"6\" y=\"3\" width=\"12\" height=\"18\" rx=\"3\"/><path d=\"M11 18h2\"/>",
        "settings": "<circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2\"/>",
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
    const tabs = [
        ['overview', 'lfOverview', 'grid'], ['manage', 'lfManage', 'sliders'],
        ['people', 'lfPeople', 'users'], ['tasks', 'lfTasks', 'tasks'],
        ['analytics', 'lfAnalytics', 'chart'], ['intelligence', 'Intelligence', 'spark']
    ];
    const menus = {
        manage: [
            ['publication', 'store'], ['cooperation', 'repeat'], ['bridge', 'layers'],
            ['contracts', 'wallet'], ['flow', 'sliders'], ['campaigns', 'layers']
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
        if (status && !status.skeleton) return t(status.key, status.vars);
        return project.is_accepting_new_testers === true ? t('lwsIntakeEnabled') : t('lwsIntakeUnknown');
    }
    function row(title, description, glyph, action, disabled = false) {
        return '<button type="button" class="lf-row" data-lf-action="' + action + '"' +
            (disabled ? ' disabled' : '') + '>' + icon(glyph) + '<span><strong>' + e(title) + '</strong>' +
            (description ? '<small>' + e(description) + '</small>' : '') +
            (disabled ? '<small>' + e(t('lfUnavailable')) + '</small>' : '') + '</span>' +
            (disabled ? '' : icon('chev')) + '</button>';
    }
    function sectionRows(tab) {
        return '<section class="lf-section"><h3>' + e(t(tabs.find(item => item[0] === tab)[1])) + '</h3>' +
            menus[tab].map(([key, glyph]) => row(t('lf_' + key), t('lf_' + key + '_desc'), glyph, key, future.has(key))).join('') +
            '</section>';
    }
    function overview(project) {
        return '<section class="lf-section">' + row(t('lf_pulse'), t('lf_pulse_desc'), 'activity', 'pulse') +
            row(t('lf_search'), t('lfNoMeasurements'), 'search', 'search') + '</section>';
    }
    function ensureShell(tab) {
        if (shell?.isConnected) return;
        shell = document.createElement('section');
        shell.className = 'lf-space';
        shell.id = 'lf-project-space';
        shell.hidden = true;
        document.getElementById('projects-list').before(shell);
        shell.addEventListener('click', clicked);
        shell.addEventListener('change', changed);
    }
    function projectHeader(project) {
        const projects = live();
        const options = projects.map(p => '<option value="' + idOf(p) + '"' +
            (idOf(p) === selected.id ? ' selected' : '') + '>' + e(nameOf(p)) + '</option>').join('');
        return '<header class="lf-project-head"><button class="lf-icon-button" type="button" data-lf-action="back" aria-label="' + e(t('lfBack')) + '">' +
            icon('back') + '</button>' + avatar(project) + '<div class="lf-title">' +
            (projects.length > 1 ? '<label class="lf-picker"><span>' + e(nameOf(project)) + '</span>' + icon('down') +
                '<select data-lf-switch aria-label="' + e(t('lfSwitch')) + '">' + options + '</select></label>' :
                '<strong>' + e(nameOf(project)) + '</strong>') +
            '<small>LIVE · Google Play</small><small class="lf-status" data-lf-status>' + e(statusText(project)) + '</small></div>' +
            '<button class="lf-icon-button" type="button" data-lf-action="settings" aria-label="' + e(t('lfSettings')) + '">' + icon('settings') + '</button></header>';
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
        ensureShell(tab);
        const settings = selected.settings ? '<div class="lf-settings">' +
            row(t('lfProjectSettings'), '', 'settings', 'publication') + '</div>' : '';
        const content = selected.legacy ? '<button class="lf-return" data-lf-action="exit-detail" type="button">' +
            icon('back') + e(t('lfBackSection')) + '</button>' :
            selected.tab === 'overview' ? overview(project) : sectionRows(selected.tab);
        const markup = projectHeader(project) + settings + projectNav(project) + content;
        if (shell._lfMarkup !== markup) {
            const focused = shell.contains(document.activeElement) ? document.activeElement : null;
            const target = focused && ['lfAction', 'lfTab', 'lfSwitch'].find(key => key in focused.dataset);
            const priorValue = target == null ? null : focused.dataset[target];
            shell.innerHTML = markup;
            shell._lfMarkup = markup;
            if (target) Array.from(shell.querySelectorAll('button,select')).find(node =>
                node.dataset[target] === priorValue)?.focus({preventScroll:true});
        }
        shell.hidden = false;
        tab.classList.add('lf-open');
        tab.classList.toggle('lf-legacy', !!selected.legacy);
        const card = cardOf(selected.id);
        tab.querySelectorAll('.lf-selected').forEach(node => { if (node !== card) node.classList.remove('lf-selected'); });
        card?.classList.toggle('lf-selected', !!selected.legacy);
    }
    function schedule() {
        if (!paintFrame) paintFrame = requestAnimationFrame(paint);
    }
    function open(value, trigger) {
        const id = Number(value);
        if (!document.querySelector('#tab-projects #projects-list') || !live().some(p => idOf(p) === id)) return false;
        if (!selected || account() !== selected.actor) {
            origin = trigger;
            restoreScroll = window.scrollY;
        }
        selected = {actor:account(), id, tab:'overview', legacy:''};
        paint();
        window.scrollTo(0, 0);
        shell.querySelector('[data-lf-action="back"]')?.focus({preventScroll:true});
        window.LiveCampaigns?.activate(id);
        return true;
    }
    function exitDetail() {
        if (!selected?.legacy) return false;
        selected.legacy = '';
        paint();
        window.scrollTo(0, 0);
        shell.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
        return true;
    }
    function back() {
        if (!selected || !document.querySelector('#tab-projects.active')) return false;
        if (exitDetail()) return true;
        const id = selected.id;
        selected = null;
        shell.hidden = true;
        document.getElementById('tab-projects').classList.remove('lf-open','lf-legacy');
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
        selected.legacy = area;
        paint();
    }
    function detail(area, key) {
        const id = selected.id;
        selected.legacy = area;
        paint();
        if (!window.LiveProjectWorkspace?.open(id, area)) return;
        if (key === 'history') window.pcSelectSpecialTabAndExpand?.(id, 'history');
        if (key === 'bridge') window.LiveCampaigns?.activate(id).then(() => {
            if (selected?.id !== id || selected.legacy !== area) return;
            const target = cardOf(id)?.querySelector('.lc-bridge');
            if (target?.tagName === 'DETAILS') target.open = true;
        });
    }
    function clicked(event) {
        const button = event.target.closest('button');
        if (!button || !selected) return;
        if (button.dataset.lfTab) {
            selected.tab = button.dataset.lfTab;
            selected.legacy = '';
            selected.settings = false;
            paint();
            return;
        }
        const action = button.dataset.lfAction;
        const id = selected.id;
        if (action === 'back') { if (selected.legacy) exitDetail(); back(); }
        else if (action === 'exit-detail') exitDetail();
        else if (action === 'settings') { selected.settings = !selected.settings; paint(); }
        else if (action === 'publication') {
            selected.settings = false;
            detail('parameters', action);
            window.toggleProjectSettingsDrawer?.(id, event);
        } else if (action === 'pulse') window.LiveMetricsAnalytics?.open(id);
        else if (action === 'passport') window.openPlayStorePassport?.(id, event);
        else if (action === 'feedback') window.openProjectResultsFeedback?.(id);
        else if (action === 'flow') window.LiveCampaigns?.openPace(id, button);
        else if (['partners','contractors','history'].includes(action)) detail('team', action);
        else if (action === 'results') detail('results', action);
        else if (['cooperation','bridge','contracts','campaigns','assignments'].includes(action)) detail('campaigns', action);
    }
    function changed(event) {
        if (event.target.matches('[data-lf-switch]')) open(event.target.value);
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
            tab.classList.remove('lf-open','lf-legacy');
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
    window.LFProjectSpace = {open, back, reveal, decorateRow, sync, projectUpdated, icon};
})();
