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
        info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
        puzzle: '<path d="M19.5 11.5h-1.2V8.2a1.7 1.7 0 0 0-1.7-1.7h-3.3V5.3a2 2 0 1 0-4 0v1.2H6A1.7 1.7 0 0 0 4.3 8.2v3.1h1.2a2 2 0 1 1 0 4H4.3v3.2A1.7 1.7 0 0 0 6 20.2h3.1V19a2 2 0 1 1 4 0v1.2h3.5a1.7 1.7 0 0 0 1.7-1.7v-3.3h1.2a2 2 0 1 0 0-3.7Z"/>'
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
            '<span class="sw-tool-copy"><strong>' + e(LiveSearchIntelligence.t('research')) + '</strong><small>' + e(t('swResearchEntryHint')) + '</small></span>' +
            svg('chev', 16) + '</button>' +
            '</div>';
    }

    function sourceBar(obs, source) {
        if (!obs || !obs.available || !(obs.total > 0)) return '';
        var ch = (obs.channels || []).find(function (c) { return c.key === source; });
        var pct = ch ? Math.round(ch.percent) : 0;
        var w = Math.max(0, Math.min(100, ch ? ch.percent : 0));
        return '<div class="dth-src-bar">' +
            '<div class="dth-src-track"><i class="is-' + source + '" style="width:' + w.toFixed(1) + '%"></i></div>' +
            '<span class="dth-src-pct">' + pct + '%</span></div>';
    }

    function sourceCard(d, ctx, source, on, expanded, obs) {
        var name = { keywords: 'lcwKeywords', web: 'lcwWeb', link: 'lcwLink' }[source];
        var hint = t('bpSrcHint_' + source);
        var hasEdit = false;
        if (source === 'link') {
            hint = t('extSrcLinkBase');
        } else if (source === 'web') {
            hasEdit = true;
            hint = d.web.mode === 'web_brand'
                ? t('bpWebBrand')
                : t('bpWebCustom') + ' · ' + t('bpPerInstall', { n: n(0.15, 2) });
        } else if (source === 'keywords') {
            hasEdit = true;
            var prim = d.keywords.filter(function (k) { return !k.is_fallback; }).length;
            var res = d.keywords.length - prim;
            hint = d.keywords.length
                ? (res ? t('swKeysCountSummary', { p: prim, r: res }) : t('swKeysPrimaryOnly', { p: prim })) + ' · ' + t('bpPerInstall', { n: n(0.25, 2) })
                : t('bpPerInstall', { n: n(0.25, 2) });
        }
        var expandable = on && hasEdit;
        var inner = expandable
            ? '<div class="bp-source-body" aria-hidden="' + (!expanded) + '"' + (expanded ? '' : ' inert') + '><div class="bp-source-body-inner">' +
                (source === 'web' ? webPanel(d) : keywordsPanel(d, ctx)) + '</div></div>'
            : '';
        var editLabel = source === 'web' ? t('extEditShort') : t('extConfigureKeys');
        var subHtml = '<span>' + e(hint) + '</span>' +
            (expandable
                ? '<span>·</span><button type="button" class="dth-src-edit-link" data-lcw-action="expand-source" data-source="' + source + '" aria-expanded="' + !!expanded + '">' + e(editLabel) + '</button>'
                : '');
        return '<div class="dth-src-row' + (on ? ' is-on' : '') + (expandable && expanded ? ' is-expanded' : '') + '" data-source-card="' + source + '">' +
            '<div class="dth-src-top">' +
            '<div class="dth-src-main">' +
            '<span class="dth-src-ico" aria-hidden="true">' + svg(source, 20) + '</span>' +
            '<div class="dth-src-copy"><strong>' + e(t(name)) + '</strong>' +
            '<div class="dth-src-sub">' + subHtml + '</div></div></div>' +
            '<button type="button" class="dth-src-switch" data-lcw-field="allowedSource" data-value="' + source + '" aria-pressed="' + on + '" aria-label="' + e(t(name)) + '"><span></span></button>' +
            '</div>' +
            sourceBar(obs, source) +
            inner + '</div>';
    }

    function keywordsExtensionRow(d, ctx) {
        var ext = window.LFExtensions?.get?.(d.appId);
        var kwItem = window.LFExtensions?.keywordsItem?.(d.appId);
        var isDraining = kwItem?.state === 'draining';
        var cap = ext?.data?.capacity || { used: 0, limit: 3, free: 3 };
        var isFull = Number(cap.used) >= Number(cap.limit);
        var open = !!ctx.kwExtDisclosure;
        var busy = !!ctx.kwExtBusy;
        var subText = isDraining ? t('extSrcKwDrainingSub') : t('extSrcKwOffSub');
        var disclosure = open
            ? '<div class="dth-src-ext-disclosure" data-kw-ext-disclosure>' +
                '<p>' + e(isFull
                    ? t('extSrcKwFullDesc', { limit: n(cap.limit, 0) })
                    : t('extSrcKwDesc', { free: n(Math.max(0, cap.limit - cap.used), 0), limit: n(cap.limit, 0) })) + '</p>' +
                (ctx.kwExtError ? '<div class="dth-src-ext-error" role="alert">' + e(ctx.kwExtError) + '</div>' : '') +
                '<div class="dth-src-ext-actions">' +
                (isFull && !isDraining
                    ? '<button type="button" class="dth-src-ext-btn" data-lcw-action="ext-open-manager">' + e(t('extOpenManagerBtn')) + '</button>'
                    : '<button type="button" class="dth-src-ext-btn" data-lcw-action="ext-keywords-connect"' + (busy ? ' disabled' : '') + '>' +
                        e(busy ? t('extWorking') : t(isDraining ? 'extResumeBtn' : 'extConnectOneSlot')) + '</button>') +
                '<button type="button" class="dth-src-ext-cancel" data-lcw-action="ext-keywords-disclosure">' + e(t('extCancelBtn')) + '</button>' +
                '</div></div>'
            : '';
        return '<div class="dth-src-ext-wrap" data-source-card="keywords">' +
            '<button type="button" class="dth-src-ext-row" data-lcw-action="ext-keywords-disclosure" aria-expanded="' + open + '">' +
            '<span class="dth-src-main">' +
            '<span class="dth-src-ico" aria-hidden="true">' + svg('puzzle', 19) + '</span>' +
            '<span class="dth-src-copy"><strong>' + e(t('lcwKeywords')) + '</strong><small>' + e(subText) + '</small></span>' +
            '</span>' +
            '<span class="dth-src-chev" aria-hidden="true">' + svg('chev', 18) + '</span></button>' +
            disclosure + '</div>';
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

            '<button type="button" class="sw-tool-row" data-lcw-action="open-research" data-research="rank">' +
            '<span class="sw-tool-copy"><strong>' + e(t('swResRank')) + '</strong><small>' +
            e(t('swResRankHint')) + '</small></span>' + svg('chev', 16) + '</button>' +

            (window.LiveSearchResearchView ? LiveSearchResearchView.keyInsight(ctx, ctx.editKeywordText ?? row.keyword) : '') +

            '<button type="button" class="sw-delete-row" data-lcw-action="remove-key-close" data-keyword="' + e(row.id) + '">' +
            '<span>' + e(t('swKeyDelete')) + '</span>' + svg('trash', 17) + '</button>' +
            '<button type="button" class="sw-primary-btn" data-lcw-action="sub-back">' + e(t('swKeySave')) + '</button>' +
            '</div>';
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
                    return '<div class="si-passport-idea"><button type="button" class="sw-idea-row' + (exists ? ' is-exists' : checked ? ' is-picked' : '') + '" data-lcw-action="passport-pick" data-keyword-text="' + e(phrase) + '"' + (exists || full ? ' disabled' : '') + ' aria-pressed="' + (exists || checked) + '">' +
                        '<i class="sw-checkbox" aria-hidden="true">' + (exists || checked ? '✓' : '') + '</i>' +
                        '<span>' + e(phrase) + '</span>' +
                        (exists ? '<small>' + e(window.lang === 'en' ? 'Added' : 'Добавлен') + '</small>' : '') +
                        '</button>' + LiveSearchIntelligence.watchButton(phrase) + '</div>';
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

    function mainBody(d, ctx) {
        var allowed = LiveCampaignDraft.allowed(d), view = LiveCampaignWizardView;
        var obs = LiveCampaignTraffic.observed(ctx.sourceBaseline);
        var kwActive = window.LFExtensions?.isKeywordsActive ? window.LFExtensions.isKeywordsActive(d.appId) : null;
        var expandedSource = ctx.expandedSource != null
            ? ctx.expandedSource
            : (kwActive !== false && allowed.includes('keywords') && !d.keywords.length ? 'keywords' : allowed.includes('web') && d.web.mode !== 'web_brand' && !d.web.query.trim() ? 'web' : '');
        var shortLabel = function (src) { return window.lang === 'en' ? ({ link: 'Link', web: 'Web', keywords: 'Keys' }[src] || src) : ({ link: 'Ссылка', web: 'Web', keywords: 'Ключи' }[src] || src); };
        var visibleAllowed = kwActive === false ? allowed.filter(function (s) { return s !== 'keywords'; }) : allowed;
        var preferred = visibleAllowed.length > 1 && !d.parentCampaignId
            ? '<div class="sw-preferred"><span class="sw-group-label">' + e(t('mgSourcesPreferred')) + '</span>' +
                view.segGroup(t('mgSourcesPreferred'), visibleAllowed.map(function (src) { return view.seg('preferredSource', src, shortLabel(src), d.source === src); })) +
                '<p class="sw-hint">' + e(t('mgSourcesPreferredHint')) + '</p></div>'
            : '';
        var obsNote = obs.available && obs.total > 0
            ? '<p class="dth-src-obs-note">' + e(t('extSrcObsNote')) + '</p>'
            : '<p class="dth-src-obs-note">' + e(t('extSrcObsEmpty')) + '</p>';
        return (ctx.editing ? '<p class="sw-hint">' + e(t('lceFuture')) + '</p>' : '') +
            '<p class="bp-sec-lead">' + e(t('bpSourcesLead')) + '</p>' +
            '<div class="dth-src-group" role="group" aria-label="' + e(t('mgSourcesEntry')) + '">' +
            sourceCard(d, ctx, 'link', allowed.includes('link'), false, obs) +
            sourceCard(d, ctx, 'web', allowed.includes('web'), expandedSource === 'web', obs) +
            (kwActive === false ? keywordsExtensionRow(d, ctx) : sourceCard(d, ctx, 'keywords', allowed.includes('keywords'), expandedSource === 'keywords', obs)) +
            '</div>' +
            obsNote +
            preferred +
            '<div data-lcw-balance>' + balance(d, ctx) + '</div>' +
            '<p class="lcw-input-error" data-lcw-validation role="status">' + e(!LiveCampaignDraft.valid(d, 1) ? t(allowed.includes('keywords') && !d.keywords.length ? 'lcgNeedKey' : 'lcwQueryRequired') : '') + '</p>';
    }

    function body(d, ctx) {
        var sub = ctx && ctx.sourceSubView;
        if (sub && sub.type === 'keyword') return keywordEditor(d, ctx, sub.id);
        if (sub && sub.type === 'research') {
            if (sub.mode === 'menu') return LiveSearchResearchView.dashboard(d, ctx);
            if (sub.mode === 'passport') return researchPassport(d, ctx);
            return '<div class="sw-subview" data-sw-research="' + e(sub.mode) + '">' +
                (sub.mode === 'play_data' ? LiveSearchIntelligence.playData(ctx) :
                    LiveSearchIntelligence.measureView(ctx, sub.mode)) + '</div>';
        }
        return mainBody(d, ctx);
    }

    function subTitle(sub) {
        if (!sub) return '';
        if (sub.type === 'keyword') return t(sub.isNewReserve ? 'swKeyNewReserveTitle' : 'swKeyEditorTitle');
        if (sub.type === 'research') {
            if (sub.mode === 'menu') return LiveSearchIntelligence.t('research');
            if (sub.mode === 'info' || sub.mode === 'reviews') return LiveSearchIntelligence.label(sub.mode);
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

    window.LiveCampaignSourcesView = { body: body, balance: balance, screenshot: screenshotControl, subTitle: subTitle };
})();
