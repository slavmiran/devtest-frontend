/* Presentation of owner-scoped search observations inside the Search Workspace. */
(function () {
    'use strict';
    const api = () => window.LiveSearchIntelligence;

    function position(point) {
        const {t} = api();
        if (!point) return t('noObservation');
        if (point.position) return '#' + point.position;
        return api().absence(point);
    }

    function bars(points) {
        const {esc, stamp} = api();
        if (points.filter(point => point.position != null).length < 3) return '';
        const maxPosition = Math.max(30, ...points.map(point => point.position || 0));
        const values = points.map(point => stamp(point.retrieved_at) + ' · ' + position(point));
        return '<span class="si-chart" role="img" aria-label="' + esc(values.join(', ')) + '">' +
            points.map((point, index) => {
                const height = point.position ? 4 + 20 * (maxPosition - point.position) / (maxPosition - 1) : 0;
                return '<i aria-hidden="true" title="' + esc(values[index]) + '" style="--si-height:' +
                    height + 'px"></i>';
            }).join('') + '</span>';
    }

    function status(row) {
        const {t, esc} = api();
        if (!row.attempt || row.attempt === 'complete') return '';
        return '<small class="si-status">' + esc(t(row.attempt)) + '</small>';
    }

    function detailButton(query, title) {
        const {esc} = api();
        return '<button type="button" class="sw-action-chip" data-lcw-action="open-research" data-research="rank" data-si-query="' +
            esc(query) + '">' + esc(title) + '</button>';
    }

    function stats(data) {
        const {t, esc} = api();
        return '<div class="si-stats">' +
            [['watched', data.tracked], ['top10', data.measured ? data.top10 : '—'],
             ['improved', data.rows.some(row => row.change != null) ? data.improved : '—']]
                .map(([key, value]) => '<div><b>' + esc(value) + '</b><small>' + esc(t(key)) + '</small></div>').join('') +
            '</div>';
    }

    function trackedRow(row, draft) {
        const {t, esc, stamp} = api();
        const route = draft.keywords.some(k => LiveCampaignKeywords.identity(k.keyword) === LiveCampaignKeywords.identity(row.query));
        const mark = row.change == null ? '' : ' · ' + (row.change > 0 ? '+' : '') + row.change;
        return '<div class="si-tracked-row"><button type="button" data-lcw-action="open-research" data-research="rank" data-si-query="' +
            esc(row.query) + '" class="si-tracked-open"><span><strong>' + esc(row.query) + '</strong>' +
            (route ? '<small>' + esc(t('route')) + '</small>' : '') +
            (row.latest ? '<small>' + esc(stamp(row.latest.data_at || row.latest.retrieved_at)) + '</small>' : '') +
            status(row) + '</span><span><b>' + esc(position(row.latest) + mark) + '</b>' + bars(row.positions) + '</span></button></div>';
    }

    function icon(raw) {
        try {
            const url = new URL(raw);
            if (url.protocol === 'https:' && (url.hostname === 'googleusercontent.com' || url.hostname.endsWith('.googleusercontent.com'))) {
                return '<img src="' + api().esc(url.href) + '" alt="" referrerpolicy="no-referrer">';
            }
        } catch (_) {}
        return '';
    }

    function dashboard(draft, ctx) {
        const {state, t, esc, note, button, waiting, marketControls, researchState} = api();
        const si = state(ctx), ws = si.workspace;
        const local = key => LiveCampaignWizardView.text(key);
        const slot = researchState(si);
        const data = slot.data;
        const market = ctx.market || {};
        const tools = [
            ['passport', local('swResPassport')], ['related', t('ownKeywords')], ['rank', local('swResRank')],
            ['apps', local('swResApps')], ['history', local('swResHistory')], ['play_data', t('cloud')],
        ];
        return '<div class="sw-subview" data-sw-research="menu">' +
            '<div class="sw-group-card si-context"><div class="si-app">' + icon(market.icon || market.icon_url || ctx.appIcon) +
            '<div><strong>' + esc(market.title || draft.appTitle) + '</strong>' +
            (ws ? '<small>' + esc(t(ws.mode === 'sandbox' ? 'sandboxMode' : ws.mode === 'live' ? 'activeSource' : 'inactiveSource')) +
                '</small>' + (ws.history.some(job => ['pending','submitting'].includes(job.state)) ?
                    '<small role="status">' + esc(t('pending')) + '</small>' :
                    ['provider_access','account_verification'].includes(ws.history[0]?.state)
                        ? '<small>' + esc(t(ws.history[0].state)) + '</small>' : '') : '') +
            '</div></div>' + (ws ? marketControls(si) : '') + '</div>' +
            (data ? stats(data) : '') +
            '<section aria-label="' + esc(t('watched')) + '"><div class="sw-group-card si-tracked">' +
            (data ? data.rows.map(row => trackedRow(row, draft)).join('') : '') +
            '<div class="si-track-form"><label><span class="si-accessible">' + esc(t('query')) +
            '</span><input class="sw-input" maxlength="80" data-si-input="watchQuery" value="' +
            esc(si.watchQuery || '') + '" placeholder="' + esc(t('query')) + '"></label>' +
            button('watch', 'startWatching', si.busy) + '</div></div>' +
            (data && !data.tracked ? note(t('watchHint')) : '') +
            (slot.loading && !data ? note(t('loading')) : '') +
            (slot.error ? note(t(slot.error), true) + button('refresh', 'retry') : '') +
            (si.watchError ? note(t(si.watchError), true) : '') + '</section>' +
            (!ws && (!si.loading || si.error) ? waiting(si) : '') +
            '<div class="sw-group-card si-tools">' + tools.map(([mode, title]) =>
                '<button type="button" class="sw-tool-row" data-lcw-action="open-research" data-research="' +
                mode + '"><span class="sw-tool-copy"><strong>' + esc(title) +
                '</strong></span><span aria-hidden="true">›</span></button>').join('') + '</div></div>';
    }

    function keyInsight(ctx, query, inDetails = false) {
        const {state, t, esc, stamp, note, locale, researchState, watchButton} = api();
        const si = state(ctx), market = locale(si);
        const row = researchState(si, query).data?.rows[0];
        if (!row?.latest && !inDetails) return '';
        if (!row) return '';
        const current = row.latest;
        const time = current && stamp(current.data_at || current.retrieved_at);
        const detail = current ? '<div class="si-observed-position"><strong>' + esc(position(current)) + '</strong>' +
            (row.change != null ? '<span>' + esc(t('improvement') + ' · ' + (row.change > 0 ? '+' : '') + row.change) + '</span>' : '') +
            '</div>' + note(api().marketName(market.country,'region') + ' · ' +
                api().marketName(market.language,'language') + ' · ' + time) + bars(row.positions) + status(row) : '';
        return '<div class="sw-group-card sw-kv-pad si-key-insight" data-si-key-insight>' + detail + (inDetails ?
            (row.positions.length ? '<details><summary>' + esc(t('details')) + '</summary>' +
                row.positions.slice().reverse().map(item => note(stamp(item.data_at || item.retrieved_at) + ' · ' + position(item))).join('') +
                '</details>' : '') + '<div class="si-actions">' + watchButton(query, row.watched, si.busy) + '</div>' :
            detailButton(query, t('details'))) + '</div>';
    }

    window.LiveSearchResearchView = {dashboard, keyInsight};
})();
