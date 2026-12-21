/* LF-SEARCH-01: Search Workspace, Single Keyword Editor, Research Hub & Observed Sources. */
(function () {
    'use strict';
    var ICONS = {
        link: '<path d="m10 13 4-4M8 16l-2 2a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0m2 4a4 4 0 0 0 6 0l5-5a4 4 0 0 0-6-6l-2 2" transform="translate(1 2) scale(.9)"/>',
        web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z"/>',
        keywords: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
        down: '<path d="m6 9 6 6 6-6"/>',
        chev: '<path d="m9 6 6 6-6 6"/>',
        chart: '<path d="M3 3v18h18M7 15l4-4 3 3 5-6"/>',
        spark: '<path d="m12 3 2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-5-5L5 20"/>',
        trash: '<path d="M3 6h18M9 6V3h6v3M6 6l1 14h10l1-14M10 10v6M14 10v6"/>',
        copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
        ext: '<path d="M14 3h7v7M10 14 21 3M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/>',
        upload: '<path d="M12 16V4m0 0-4 4m4-4 4 4M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
        info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'
    };
    function svg(name, size) {
        size = size || 18;
        return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.link) + '</svg>';
    }
    function t(k, v) { return LiveCampaignWizardView.text(k, v); }
    function e(v) { return window.escapeHTML(String(v == null ? '' : v)); }
    function n(v, digits) { return LiveCampaignWizardView.number(v, digits); }

    function countryLabel(code) {
        if (!window.LiveCampaignGeo) return code;
        return LiveCampaignGeo.label(code);
    }

    function screenshotControl(key, media, compactLabel) {
        var has = !!media;
        return '<div class="sw-media">' +
            (has ? '<figure class="sw-media-preview"><img src="' + e(media.url) + '" alt="' + e(t('lcwReference')) + '">' +
                '<figcaption><span>' + e(media.name || t('lcwReference')) + '</span>' +
                '<span class="sw-media-actions">' +
                '<button type="button" class="sw-text-btn" data-lcw-action="attach" data-asset="' + e(key) + '">' + e(t('swKeyShotReplace')) + '</button>' +
                '<button type="button" class="sw-text-btn is-danger" data-lcw-action="remove-media" data-asset="' + e(key) + '">' + e(t('swKeyShotRemove')) + '</button>' +
                '</span></figcaption></figure>'
                : '<button type="button" class="sw-attach-row" data-lcw-action="attach" data-asset="' + e(key) + '">' +
                svg('image', 17) + '<span>' + e(compactLabel || t('swKeyShotAdd')) + '</span>' + svg('plus', 16) + '</button>') +
            '<input type="file" hidden accept="image/png,image/jpeg,image/webp" data-lcw-file="' + e(key) + '">' +
            (has ? '' : '<small class="sw-hint">' + e(t('lcwImageHint')) + '</small>') +
            '</div>';
    }

    /* Observed sources: ONLY actual confirmed baseline counts — NEVER mixes planned volume! */
    function balance(d, ctx) {
        var obs = LiveCampaignTraffic.observed(ctx.sourceBaseline);
        var rightLabel = !obs.available ? t('swObsNoData') : obs.total === 0 ? t('swObsZero') : t('swObsCount', { n: n(obs.total, 0) });
        var bar = obs.available && obs.total > 0
            ? '<div class="sw-obs-bar">' + obs.channels.filter(function (c) { return c.count > 0; }).map(function (c) {
                return '<i class="is-' + c.key + '" style="width:' + c.percent + '%"></i>';
            }).join('') + '</div>'
            : '<div class="sw-obs-bar is-empty"></div>';
        var legend = obs.available && obs.total > 0
            ? '<div class="sw-obs-list">' + obs.channels.map(function (c) {
                var name = t(c.key === 'link' ? 'lcwLink' : c.key === 'web' ? 'lcwWeb' : c.key === 'keywords' ? 'lcwKeywords' : 'lcwUnknown');
                return '<div class="sw-obs-row"><span><i class="is-' + c.key + '"></i>' + e(name) + '</span><b>' + n(c.count, 0) + ' <small>' + n(c.percent, 1) + '%</small></b></div>';
            }).join('') + '</div>'
            : '';
        var asOf = '';
        if (obs.asOf) {
            try {
                var dt = new Date(obs.asOf);
                if (!isNaN(dt.getTime())) {
                    asOf = '<small class="sw-obs-meta">' + e(t('swObsAsOf', { date: dt.toLocaleString(window.lang === 'ru' ? 'ru-RU' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }) })) + '</small>';
                }
            } catch (_) {}
        }
        return '<section class="sw-obs" aria-label="' + e(t('swObsTitle')) + '">' +
            '<details class="sw-obs-details">' +
            '<summary><span class="sw-obs-head">' + svg('chart', 15) + '<span>' + e(t('swObsTitle')) + '</span></span>' +
            '<span class="sw-obs-right"><b>' + e(rightLabel) + '</b>' + svg('down', 15) + '</span></summary>' +
            bar +
            '<div class="sw-obs-body">' +
            (!obs.available ? '<p>' + e(t('swObsUnavailable')) + '</p>'
                : obs.total === 0 ? '<p>' + e(t('swObsZeroDesc')) + '</p>'
                    : legend + '<p>' + e(t('swObsDescNote')) + '</p>') +
            asOf +
            '<small class="sw-obs-origin">' + e(t('swObsOrigin')) + '</small>' +
            '</div></details></section>';
    }

    function keyRow(row) {
        var geos = row.geo_countries || [];
        var geoText = geos.length ? geos.slice(0, 2).map(countryLabel).join(' · ') + (geos.length > 2 ? ' +' + (geos.length - 2) : '') : t('lcGeoAny');
        var meta = [geoText];
        if (row.enabled === false) meta.push(t('mgSourcesKeyPaused'));
        if (row.position && row.position.trim()) meta.push(t('swKeyHintShort'));
        if (row.screenshot) meta.push(t('swKeyShotShort'));
        return '<button type="button" class="sw-key-row' + (row.enabled === false ? ' is-paused' : '') + '" data-keyword-row="' + e(row.id) + '" data-lcw-action="edit-key" data-keyword="' + e(row.id) + '">' +
            '<i class="sw-key-dot' + (row.enabled === false ? ' is-paused' : '') + '" aria-hidden="true"></i>' +
            '<span class="sw-key-copy"><strong>' + e(row.keyword) + '</strong><small>' + e(meta.join(' · ')) + '</small></span>' +
            svg('chev', 16) + '</button>';
    }

    function webPanel(d) {
        var brand = d.web.mode === 'web_brand';
        var query = brand ? LiveCampaignDraft.brandQuery(d) : d.web.query;
        var view = LiveCampaignWizardView;
        var customPrice = t('bpPerInstall', { n: n(0.15, 2) });
        return '<div class="sw-web-panel">' +
            view.segGroup(t('bpWebTitle'), [
                view.seg('webMode', 'web_brand', t('bpWebBrand') + ' · ' + t('bpFree'), brand),
                view.seg('webMode', 'web_custom', t('bpWebCustom') + ' · ' + customPrice, !brand)
            ]) +
            (brand
                ? '<div class="sw-query-box"><small>' + e(t('swWebBrandNote')) + '</small><p>' + e(query) + '</p></div>'
                : '<label class="sw-field" for="lcw-web-query"><span>' + e(t('lcwBrowserQuery')) + '</span>' +
                    '<textarea class="sw-textarea" id="lcw-web-query" rows="2" maxlength="200" data-lcw-input="webQuery" placeholder="' + e(t('lcwQueryRequired')) + '">' + e(query) + '</textarea></label>') +
            '<div class="sw-inline-actions">' +
            '<button type="button" class="sw-action-chip" data-lcw-action="copy-query">' + svg('copy', 15) + '<span>' + e(t('lcwCopy')) + '</span></button>' +
            '<button type="button" class="sw-action-chip" data-lcw-action="web-search">' + svg('ext', 15) + '<span>' + e(t('swWebOpenBrowser')) + '</span></button>' +
            '</div>' +
            (brand ? '' : '<div class="sw-sub-block"><span class="sw-mini-label">' + e(t('swKeyShotLabel')) + '</span>' + screenshotControl('web', d.web.screenshot) + '</div>') +
            '<button type="button" class="sw-tool-row is-compact" data-lcw-action="open-research" data-research="web">' +
            svg('web', 16) + '<span class="sw-tool-copy"><strong>' + e(t('swWebResearch')) + '</strong><small>' + e(t('swWebResearchHint')) + '</small></span>' + svg('chev', 16) +
            '</button></div>';
    }

    function keywordsPanel(d, ctx) {
        var primary = d.keywords.filter(function (k) { return !k.is_fallback; });
        var reserve = d.keywords.filter(function (k) { return !!k.is_fallback; });
        var full = d.keywords.length >= LiveCampaignDraft.maxKeywords;
        return '<div class="sw-keys-panel">' +
            '<div class="sw-group-head"><span>' + e(t('mgSourcesPrimaryKeys')) + '</span><b>' + primary.length + '</b></div>' +
            '<div class="sw-key-list">' +
            (primary.length ? primary.map(keyRow).join('') : '<p class="sw-empty-inline">' + e(t('swKeysEmptyHint')) + '</p>') +
            '<div class="sw-quick-add">' +
            '<input type="text" class="sw-quick-input" id="lcw-manual-key" maxlength="80" autocomplete="off" data-lcw-input="manualKey" value="' + e(ctx.manualKey || '') + '" placeholder="' + e(t('lcwKeyPlaceholder')) + '"' + (full ? ' disabled' : '') + '>' +
            '<button type="button" class="sw-quick-btn" data-lcw-action="add-key"' + (full ? ' disabled' : '') + '>' + e(t('lcwAdd')) + '</button>' +
            '</div></div>' +
            '<div class="sw-group-head"><span>' + e(t('mgSourcesReserveKeys')) + '</span><b>' + reserve.length + '</b></div>' +
            '<div class="sw-key-list">' +
            reserve.map(keyRow).join('') +
            '<button type="button" class="sw-add-row" data-lcw-action="new-reserve-key"' + (full ? ' disabled' : '') + '>' + svg('plus', 15) + '<span>' + e(t('swAddReserve')) + '</span></button>' +
            '<p class="sw-hint">' + e(t('swKeysReserveHint')) + '</p>' +
            '</div>' +
            (d.keywords.length >= 15 ? '<p class="sw-hint">' + e(t('swKeysCapNote', { n: d.keywords.length, max: LiveCampaignDraft.maxKeywords })) + '</p>' : '') +
            '<div class="sw-group-head"><span>' + e(t('swToolsTitle')) + '</span></div>' +
            '<button type="button" class="sw-tool-row" data-lcw-action="open-research" data-research="menu">' +
            '<span class="sw-tool-ico">' + svg('spark', 17) + '</span>' +
            '<span class="sw-tool-copy"><strong>' + e(t('swResearchEntry')) + '</strong><small>' + e(t('swResearchEntryHint')) + '</small></span>' +
            svg('chev', 16) + '</button>' +
            '</div>';
    }

    function sourceCard(d, ctx, source, on, expanded) {
        var name = { keywords: 'lcwKeywords', web: 'lcwWeb', link: 'lcwLink' }[source];
        var hint = t('bpSrcHint_' + source);
        if (source === 'link') {
            hint = (window.lang === 'en' ? 'Google Play link · ' : 'По ссылке Google Play · ') + t('bpFree');
        } else if (source === 'web') {
            hint = d.web.mode === 'web_brand'
                ? t('bpWebBrand') + ' · ' + t('bpFree')
                : t('bpWebCustom') + ' · ' + t('bpPerInstall', { n: n(0.15, 2) });
        } else if (source === 'keywords') {
            var prim = d.keywords.filter(function (k) { return !k.is_fallback; }).length;
            var res = d.keywords.length - prim;
            hint = d.keywords.length
                ? (res ? t('swKeysCountSummary', { p: prim, r: res }) : t('swKeysPrimaryOnly', { p: prim })) + ' · ' + t('bpPerInstall', { n: n(0.25, 2) })
                : t('bpPerInstall', { n: n(0.25, 2) });
        }
        var expandable = on && (source === 'web' || source === 'keywords');
        var inner = expandable
            ? '<div class="bp-source-body" aria-hidden="' + (!expanded) + '"' + (expanded ? '' : ' inert') + '><div class="bp-source-body-inner">' +
                (source === 'web' ? webPanel(d) : keywordsPanel(d, ctx)) + '</div></div>'
            : '';
        var expandLabel = source === 'web' ? t('mgSourcesSearchSettings') : t('mgSourcesManage');
        return '<article class="bp-source-card' + (expandable && expanded ? ' is-expanded' : '') + '" data-source-card="' + source + '">' +
            '<button type="button" class="bp-source-tile' + (on ? ' is-on' : '') + '" data-lcw-field="allowedSource" data-value="' + source + '" aria-pressed="' + on + '">' +
            '<span class="bp-source-icon" aria-hidden="true">' + svg(source) + '</span>' +
            '<span class="bp-source-copy"><strong>' + e(t(name)) + '</strong><small>' + e(hint) + '</small></span>' +
            '<span class="bp-check" aria-hidden="true"></span></button>' +
            (expandable ? '<button type="button" class="bp-source-expand" data-lcw-action="expand-source" data-source="' + source + '" aria-expanded="' + !!expanded + '"><span>' + e(expandLabel) + '</span>' + svg('down', 16) + '</button>' : '') +
            inner + '</article>';
    }

    /* Sub-view: Single Keyword Editor (Image 1.2) */
    function keywordEditor(d, ctx, keyId) {
        var row = d.keywords.find(function (k) { return k.id === keyId; });
        if (!row) return mainBody(d, ctx);
        var enabled = row.enabled !== false;
        var geos = row.geo_countries || [];
        var geoSummary = geos.length ? geos.map(countryLabel).join(' · ') : t('lcGeoAny');
        var isReserve = !!row.is_fallback;
        var err = ctx.keyError || '';
        return '<div class="sw-subview" data-sw-keyword-editor="' + e(row.id) + '">' +
            '<div class="sw-group-card">' +
            '<label class="sw-field is-bare"><span>' + e(t('swKeyQuery')) + '</span>' +
            '<input type="text" class="sw-input" maxlength="80" data-lcw-input="editKeywordText" data-keyword="' + e(row.id) + '" value="' + e(ctx.editKeywordText != null ? ctx.editKeywordText : row.keyword) + '" autocomplete="off"></label>' +
            (err ? '<p class="sw-inline-error" role="alert">' + e(err) + '</p>' : '') +
            '<button type="button" class="sw-switch-row" data-lcw-action="key-enabled" data-keyword="' + e(row.id) + '" aria-pressed="' + enabled + '">' +
            '<span><strong>' + e(t('swKeyEnabled')) + '</strong><small>' + e(t('swKeyEnabledHint')) + '</small></span>' +
            '<i class="lf-switch' + (enabled ? ' is-on' : '') + '" aria-hidden="true"></i></button>' +
            '<div class="sw-kv-row sw-kv-stack"><span>' + e(t('swKeyType')) + '</span>' +
            '<div class="sw-seg" role="group">' +
            '<button type="button" data-lcw-action="key-type" data-keyword="' + e(row.id) + '" data-reserve="false" aria-pressed="' + (!isReserve) + '">' + e(t('swKeyTypePrimary')) + '</button>' +
            '<button type="button" data-lcw-action="key-type" data-keyword="' + e(row.id) + '" data-reserve="true" aria-pressed="' + isReserve + '">' + e(t('swKeyTypeReserve')) + '</button>' +
            '</div></div>' +
            '<div class="sw-kv-row-wrap">' +
            '<button type="button" class="sw-kv-row" data-lcw-action="key-geo" data-keyword="' + e(row.id) + '">' +
            '<span>' + e(t('mgGeography')) + '</span><b>' + e(geoSummary) + '</b>' + svg('chev', 16) + '</button>' +
            (geos.length ? '<div class="sw-geo-chips">' + geos.map(function (code) {
                return '<button type="button" class="sw-geo-chip" data-lcw-action="key-geo-remove" data-keyword="' + e(row.id) + '" data-country="' + e(code) + '">' + e(countryLabel(code)) + ' ×</button>';
            }).join('') + '</div>' : '') +
            '<small class="sw-hint sw-hint-pad">' + e(t('swKeyGeoNote')) + '</small>' +
            '</div></div>' +

            '<div class="sw-group-head"><span>' + e(t('swKeyGuideHead')) + '</span></div>' +
            '<div class="sw-group-card">' +
            '<label class="sw-field is-bare"><span>' + e(t('swKeyNoteLabel')) + '</span>' +
            '<textarea class="sw-textarea" rows="2" maxlength="80" data-lcw-input="position" data-keyword="' + e(row.id) + '" placeholder="' + e(t('swKeyNotePlaceholder')) + '">' + e(row.position || '') + '</textarea></label>' +
            '<div class="sw-kv-pad">' + screenshotControl('keyword:' + row.id, row.screenshot, t('swKeyShotLabel')) + '</div>' +
            '<a class="sw-link-row" href="https://play.google.com/store/search?c=apps&amp;q=' + e(encodeURIComponent(row.keyword)) + '" target="_blank" rel="noopener noreferrer">' +
            '<span>' + e(t('lcwCheckPlay').replace(/\s*↗\s*$/, '')) + '</span>' + svg('ext', 15) + '</a>' +
            '</div>' +

            '<div class="sw-group-head"><span>' + e(t('swKeyDataHead')) + '</span></div>' +
            '<div class="sw-info-card">' +
            '<div class="sw-info-row"><span>' + e(t('swKeyIndepPos')) + '</span><b>' + e(t('swKeyNoMeasure')) + '</b></div>' +
            '<div class="sw-info-row"><span>' + e(t('swKeyLastCheck')) + '</span><b>—</b></div>' +
            '</div>' +

            '<button type="button" class="sw-delete-row" data-lcw-action="remove-key-close" data-keyword="' + e(row.id) + '">' +
            '<span>' + e(t('swKeyDelete')) + '</span>' + svg('trash', 17) + '</button>' +
            '<button type="button" class="sw-primary-btn" data-lcw-action="sub-back">' + e(t('swKeySave')) + '</button>' +
            '</div>';
    }

    /* Sub-view: Research Hub & Directions (Image 1.3) */
    function researchMenu() {
        return '<div class="sw-subview" data-sw-research="menu">' +
            '<p class="bp-sec-lead">' + e(t('swResearchLead')) + '</p>' +
            '<div class="sw-group-card">' +
            '<button type="button" class="sw-tool-row" data-lcw-action="open-research" data-research="passport">' +
            '<span class="sw-tool-ico">' + svg('spark', 18) + '</span>' +
            '<span class="sw-tool-copy"><strong>' + e(t('swResPassport')) + '</strong><small>' + e(t('swResPassportHint')) + '</small></span>' + svg('chev', 16) + '</button>' +
            '<button type="button" class="sw-tool-row" data-lcw-action="open-research" data-research="play_data">' +
            '<span class="sw-tool-ico">' + svg('chart', 18) + '</span>' +
            '<span class="sw-tool-copy"><strong>' + e(t('swResPlayData')) + '</strong><small>' + e(t('swResPlayDataHint')) + '</small><em class="sw-tool-meta">' + e(t('swResPlayConnect')) + '</em></span>' + svg('chev', 16) + '</button>' +
            '</div>' +
            '<div class="sw-group-head"><span>' + e(t('swResIndepHead')) + '</span></div>' +
            '<div class="sw-group-card">' +
            [['related', 'swResRelated', 'swResRelatedHint'],
             ['rank', 'swResRank', 'swResRankHint'],
             ['apps', 'swResApps', 'swResAppsHint'],
             ['history', 'swResHistory', 'swResHistoryHint']].map(function (item) {
                return '<button type="button" class="sw-tool-row is-plain" data-lcw-action="open-research" data-research="' + item[0] + '">' +
                    '<span class="sw-tool-copy"><strong>' + e(t(item[1])) + '</strong><small>' + e(t(item[2])) + '</small></span>' +
                    svg('chev', 16) + '</button>';
            }).join('') +
            '</div></div>';
    }

    function researchPassport(d, ctx) {
        var m = ctx.market || {};
        var url = '';
        try {
            var parsed = new URL(m.icon);
            if (parsed.protocol === 'https:' && (parsed.hostname === 'googleusercontent.com' || parsed.hostname.endsWith('.googleusercontent.com'))) url = parsed.href;
        } catch (_) {}
        var ideas = LiveCampaignKeywords.suggest({ title: m.title || d.appTitle, summary: m.summary, description: m.description });
        var picked = ctx.passportPicked || [];
        var expanded = !!ctx.passportShowAll;
        var visible = expanded ? ideas : ideas.slice(0, 8);
        var full = d.keywords.length >= LiveCampaignDraft.maxKeywords;
        var canAddCount = picked.length;
        return '<div class="sw-subview" data-sw-research="passport">' +
            '<div class="sw-info-note">' + svg('info', 16) + '<p>' + e(t('swResLocalNote')) + '</p></div>' +
            (ideas.length
                ? '<div class="sw-group-card sw-idea-list">' + visible.map(function (phrase) {
                    var exists = d.keywords.some(function (k) { return LiveCampaignKeywords.identity(k.keyword) === LiveCampaignKeywords.identity(phrase); });
                    var checked = picked.includes(phrase);
                    return '<button type="button" class="sw-idea-row' + (exists ? ' is-exists' : checked ? ' is-picked' : '') + '" data-lcw-action="passport-pick" data-keyword-text="' + e(phrase) + '"' + (exists || full ? ' disabled' : '') + ' aria-pressed="' + (exists || checked) + '">' +
                        '<i class="sw-checkbox" aria-hidden="true">' + (exists || checked ? '✓' : '') + '</i>' +
                        '<span>' + e(phrase) + '</span>' +
                        (exists ? '<small>' + e(window.lang === 'en' ? 'Added' : 'Добавлен') + '</small>' : '') +
                        '</button>';
                }).join('') +
                (ideas.length > 8 ? '<button type="button" class="sw-more-row" data-lcw-action="passport-more">' + e(expanded ? t('swResShowLess') : t('swResShowMore', { n: ideas.length - 8 })) + '</button>' : '') +
                '</div>' +
                '<button type="button" class="sw-primary-btn" data-lcw-action="passport-add-selected"' + (!canAddCount || full ? ' disabled' : '') + '>' + e(t('swResAddSelected', { n: canAddCount })) + '</button>'
                : '<p class="sw-empty-inline">' + e(t('swResNoIdeas')) + '</p>') +
            '<details class="sw-listing-ref"><summary>' + e(t('lcwPassportHelp')) + '</summary>' +
            '<div class="lcw-listing">' + (url ? '<img src="' + e(url) + '" alt="" referrerpolicy="no-referrer">' : '<span>' + svg('web', 18) + '</span>') +
            '<div><strong>' + e(m.title || d.appTitle) + '</strong><small>' + e(m.genre || '') + '</small></div></div>' +
            (m.summary ? '<p>' + e(m.summary) + '</p>' : '') +
            (m.description ? '<details class="lcw-description"' + (ctx.descriptionOpen ? ' open' : '') + '><summary>' + e(t('lcwFullDescription')) + '</summary><p>' + e(m.description) + '</p></details>' : '') +
            (!ctx.market ? '<p class="sw-hint">' + e(t(ctx.marketLoading ? 'lcwLoadingPassport' : 'lcwNoPassport')) + '</p>' : '') +
            '</details>' +
            (ctx.marketError ? '<button type="button" class="sw-action-chip" data-lcw-action="retry-data">' + e(t('lcwRetry')) + '</button>' : '') +
            '</div>';
    }

    function researchPlayData(d, ctx) {
        var rows = ctx.csvRows || [];
        var picked = ctx.csvPicked || [];
        var full = d.keywords.length >= LiveCampaignDraft.maxKeywords;
        return '<div class="sw-subview" data-sw-research="play_data">' +
            '<p class="bp-sec-lead">' + e(t('swCsvLead')) + '</p>' +
            '<button type="button" class="sw-attach-card" data-lcw-action="csv-attach">' +
            svg('upload', 20) + '<span>' + e(t(rows.length ? 'swCsvReplace' : 'swCsvUpload')) + '</span></button>' +
            '<input type="file" hidden accept=".csv,text/csv,text/tab-separated-values" data-lcw-csv>' +
            '<p class="sw-hint">' + e(t('swCsvNote')) + '</p>' +
            (ctx.csvError ? '<p class="sw-inline-error" role="alert">' + e(ctx.csvError) + '</p>' : '') +
            (rows.length ? '<div class="sw-group-head"><span>' + e(t('swCsvRows', { n: rows.length })) + '</span></div>' +
                '<div class="sw-group-card sw-idea-list">' + rows.slice(0, 40).map(function (item) {
                    var exists = d.keywords.some(function (k) { return LiveCampaignKeywords.identity(k.keyword) === LiveCampaignKeywords.identity(item.query); });
                    var checked = picked.includes(item.query);
                    return '<button type="button" class="sw-idea-row' + (exists ? ' is-exists' : checked ? ' is-picked' : '') + '" data-lcw-action="csv-pick" data-keyword-text="' + e(item.query) + '"' + (exists || full ? ' disabled' : '') + ' aria-pressed="' + (exists || checked) + '">' +
                        '<i class="sw-checkbox" aria-hidden="true">' + (exists || checked ? '✓' : '') + '</i>' +
                        '<span>' + e(item.query) + '</span>' +
                        (item.metric ? '<small>' + e(item.metric) + '</small>' : '') +
                        '</button>';
                }).join('') + '</div>' +
                '<button type="button" class="sw-primary-btn" data-lcw-action="csv-add-selected"' + (!picked.length || full ? ' disabled' : '') + '>' + e(t('swResAddSelected', { n: picked.length })) + '</button>'
                : '') +
            '<div class="sw-info-note is-muted">' + svg('info', 16) + '<p>' + e(t('swCsvCloudStatus')) + '</p></div>' +
            '</div>';
    }

    function researchService(mode) {
        var meta = {
            related: ['swResRelated', 'swIndepRelatedDesc'],
            rank: ['swResRank', 'swIndepRankDesc'],
            apps: ['swResApps', 'swIndepAppsDesc'],
            history: ['swResHistory', 'swIndepHistoryDesc'],
            web: ['swWebResearch', 'swWebResearchBody']
        }[mode] || ['swResIndepHead', 'swIndepDesc'];
        return '<div class="sw-subview" data-sw-research="' + e(mode) + '">' +
            '<div class="sw-status-card">' +
            '<span class="sw-status-ico">' + svg(mode === 'web' ? 'web' : 'spark', 22) + '</span>' +
            '<strong>' + e(t(mode === 'web' ? meta[0] : 'swIndepNotConnected')) + '</strong>' +
            '<p>' + e(t(meta[1])) + '</p>' +
            (mode === 'web' ? '' : '<small>' + e(t('swIndepDesc')) + '</small>') +
            '</div></div>';
    }

    function mainBody(d, ctx) {
        var allowed = LiveCampaignDraft.allowed(d), view = LiveCampaignWizardView;
        var expandedSource = ctx.expandedSource != null
            ? ctx.expandedSource
            : (allowed.includes('keywords') && !d.keywords.length ? 'keywords' : allowed.includes('web') && d.web.mode !== 'web_brand' && !d.web.query.trim() ? 'web' : '');
        var shortLabel = function (src) { return window.lang === 'en' ? ({ link: 'Link', web: 'Web', keywords: 'Keys' }[src] || src) : ({ link: 'Ссылка', web: 'Web', keywords: 'Ключи' }[src] || src); };
        var preferred = allowed.length > 1 && !d.parentCampaignId
            ? '<div class="sw-preferred"><span class="sw-group-label">' + e(t('mgSourcesPreferred')) + '</span>' +
                view.segGroup(t('mgSourcesPreferred'), allowed.map(function (src) { return view.seg('preferredSource', src, shortLabel(src), d.source === src); })) +
                '<p class="sw-hint">' + e(t('mgSourcesPreferredHint')) + '</p></div>'
            : '';
        return (ctx.editing ? '<p class="sw-hint">' + e(t('lceFuture')) + '</p>' : '') +
            '<p class="bp-sec-lead">' + e(t('bpSourcesLead')) + '</p>' +
            '<div class="lcw-source-options">' + ['link', 'web', 'keywords'].map(function (src) {
                return sourceCard(d, ctx, src, allowed.includes(src), expandedSource === src);
            }).join('') + '</div>' +
            preferred +
            '<div data-lcw-balance>' + balance(d, ctx) + '</div>' +
            '<p class="lcw-input-error" data-lcw-validation role="status">' + e(!LiveCampaignDraft.valid(d, 1) ? t(allowed.includes('keywords') && !d.keywords.length ? 'lcgNeedKey' : 'lcwQueryRequired') : '') + '</p>';
    }

    function body(d, ctx) {
        var sub = ctx && ctx.sourceSubView;
        if (sub && sub.type === 'keyword') return keywordEditor(d, ctx, sub.id);
        if (sub && sub.type === 'research') {
            if (sub.mode === 'menu') return researchMenu();
            if (sub.mode === 'passport') return researchPassport(d, ctx);
            if (sub.mode === 'play_data') return researchPlayData(d, ctx);
            return researchService(sub.mode);
        }
        return mainBody(d, ctx);
    }

    function parseCsvQueries(rawText) {
        var clean = String(rawText || '').replace(/^\uFEFF/, '');
        var lines = clean.split(/\r?\n/).filter(function (l) { return l.trim(); });
        if (!lines.length) return [];
        var sample = lines[0];
        var delim = (sample.match(/\t/g) || []).length > (sample.match(/;/g) || []).length && (sample.match(/\t/g) || []).length > (sample.match(/,/g) || []).length
            ? '\t' : (sample.match(/;/g) || []).length > (sample.match(/,/g) || []).length ? ';' : ',';
        function splitLine(line) {
            var out = [], cur = '', q = false;
            for (var i = 0; i < line.length; i++) {
                var ch = line[i];
                if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
                else if (ch === delim && !q) { out.push(cur.trim()); cur = ''; }
                else cur += ch;
            }
            out.push(cur.trim());
            return out;
        }
        var header = splitLine(lines[0]).map(function (h) { return h.toLowerCase(); });
        var qIdx = header.findIndex(function (h) { return /query|keyword|search\s*term|term|запрос|ключ/.test(h); });
        var mIdx = header.findIndex(function (h) { return /install|visitor|acquisition|click|установ|посетит|переход/.test(h); });
        var startRow = qIdx >= 0 ? 1 : 0;
        if (qIdx < 0) qIdx = 0;
        var seen = new Set(), result = [];
        for (var r = startRow; r < lines.length && result.length < 100; r++) {
            var cols = splitLine(lines[r]);
            var phrase = LiveCampaignKeywords.clean(cols[qIdx] || '');
            if (!phrase || phrase.length > 80 || /^(total|итого|all|все)$/i.test(phrase)) continue;
            var id = LiveCampaignKeywords.identity(phrase);
            if (seen.has(id)) continue;
            seen.add(id);
            result.push({ query: phrase, metric: mIdx >= 0 && cols[mIdx] ? cols[mIdx] : '' });
        }
        return result;
    }

    function subTitle(sub) {
        if (!sub) return '';
        if (sub.type === 'keyword') return t(sub.isNewReserve ? 'swKeyNewReserveTitle' : 'swKeyEditorTitle');
        if (sub.type === 'research') {
            return t({
                menu: 'swResearchTitle',
                passport: 'swResPassport',
                play_data: 'swResPlayData',
                related: 'swResRelated',
                rank: 'swResRank',
                apps: 'swResApps',
                history: 'swResHistory',
                web: 'swWebResearch'
            }[sub.mode] || 'swResearchTitle');
        }
        return '';
    }

    window.LiveCampaignSourcesView = { body: body, balance: balance, screenshot: screenshotControl, parseCsvQueries: parseCsvQueries, subTitle: subTitle };
})();
