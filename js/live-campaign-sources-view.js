/* Allowed traffic sources. Listing/manual strings are escaped; links use fixed hosts. */
(function () {
    'use strict';
    var ICONS = {
        link:'<path d="m10 13 4-4M8 16l-2 2a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0m2 4a4 4 0 0 0 6 0l5-5a4 4 0 0 0-6-6l-2 2" transform="translate(1 2) scale(.9)"/>',
        web:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z"/>',
        keywords:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
        down:'<path d="m6 9 6 6 6-6"/>',
        chart:'<path d="M3 3v18h18M6 15l5-5 4 3 6-8"/>'
    };
    function svg(name){return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONS[name]||ICONS.link)+'</svg>';}
    function t(k,v){return LiveCampaignWizardView.text(k,v);}
    function e(v){return window.escapeHTML(String(v==null?'':v));}
    function n(v,digits){return LiveCampaignWizardView.number(v,digits);}
    function button(action,label,extra){return '<button type="button" class="meta-chip lcw-chip" data-lcw-action="'+action+'" '+(extra || '')+'>'+e(label)+'</button>';}
    function screenshot(key,media){
        return '<div class="lcw-attachment">'+(media?'<figure><img src="'+e(media.url)+'" alt="'+e(t('lcwReference'))+'"><figcaption>'+e(media.name)+'</figcaption></figure>'+button('remove-media',t('lcwRemoveImage'),'data-asset="'+key+'"'):'')+
            button('attach',t(media?'lcwReplaceImage':'lcwAttachImage'),'data-asset="'+key+'"')+
            '<input type="file" hidden accept="image/png,image/jpeg,image/webp" data-lcw-file="'+key+'"><small>'+e(t('lcwImageHint'))+'</small></div>';
    }
    function balance(d,ctx){
        var remaining=d;if(d.volume.limit_mode==='budget'){remaining=JSON.parse(JSON.stringify(d));remaining.volume.totalInstalls=0;}else if(ctx.editing){remaining=JSON.parse(JSON.stringify(d));remaining.volume.totalInstalls=Math.max(0,d.volume.totalInstalls-(ctx.confirmedInstalls||0));}
        var q=LiveCampaignTraffic.mix(remaining,ctx.sourceBaseline);
        var hasBaseline=!!ctx.sourceBaseline;
        var label=q.total>0?t('lcwInstalls',{n:n(q.total)}):t(hasBaseline?'mgSourcesMixZero':'mgSourcesMixEmpty');
        return '<section class="lcw-panel lcw-balance lcw-forecast"><details class="bp-mix-details"><summary><span>'+e(t('mgSourcesMixTitle'))+'</span><span>'+e(label)+'</span></summary>'+
            '<div class="lcw-mix-bar">'+q.channels.filter(function(c){return c.count>0;}).map(function(c){return '<i class="is-'+c.key+'" style="width:'+c.percent+'%"></i>';}).join('')+'</div>'+
            '<div class="lcw-mix-legend">'+q.channels.filter(function(c){return c.key!=='unknown'||c.count>0;}).map(function(c){return '<span><i class="is-'+c.key+'"></i>'+e(t(c.key==='link'?'lcwLink':c.key==='web'?'lcwWeb':c.key==='keywords'?'lcwKeywords':'lcwUnknown'))+' '+n(c.percent)+'% ('+n(c.count,0)+')</span>';}).join('')+'</div>'+
            '<p class="bp-mix-meta">'+e(t(q.dominant?'lcwConcentrated':q.status==='balanced'?'lcwBalanced':'lcwUncertain'))+'</p></details></section>';
    }
    function picker(d,ctx){
        var m=ctx.market || {},url='';try{var parsed=new URL(m.icon);if(parsed.protocol==='https:' && (parsed.hostname==='googleusercontent.com'||parsed.hostname.endsWith('.googleusercontent.com')))url=parsed.href;}catch(_){}
        var ideas=LiveCampaignKeywords.suggest({title:m.title || d.appTitle,summary:m.summary,description:m.description});
        var full=d.keywords.length>=LiveCampaignDraft.maxKeywords;
        return '<div class="lcw-aso-panel" id="lcw-aso-picker">'+
            '<label class="gtw-label" for="lcw-manual-key">'+e(t('lcwManualKey'))+'</label><div class="gtw-input-wrapper bp-key-input"><input class="gtw-input" id="lcw-manual-key" maxlength="80" autocomplete="off" data-lcw-input="manualKey" value="'+e(ctx.manualKey || '')+'" placeholder="'+e(t('lcwKeyPlaceholder'))+'"'+(full?' disabled':'')+'><button type="button" class="bp-add-btn" data-lcw-action="add-key"'+(full?' disabled':'')+'>'+e(t('lcwAdd'))+'</button></div>'+
            (ideas.length?'<h4>'+e(t('lcwIdeas'))+'</h4><div class="lcw-chips lcw-ideas">'+ideas.map(function(phrase){var selected=d.keywords.some(function(k){return LiveCampaignKeywords.identity(k.keyword)===LiveCampaignKeywords.identity(phrase);});return '<button type="button" class="meta-chip lcw-chip '+(selected?'accent-blue':'')+'" data-lcw-action="suggestion" data-keyword-text="'+e(phrase)+'"'+(selected||full?' disabled':'')+'>'+(selected?'✓ ':'+ ')+e(phrase)+'</button>';}).join('')+'</div><p class="bp-sec-note">'+e(t('lcwIdeasHint'))+'</p>':'')+
            '<details class="lcw-passport-ref"><summary>'+e(t('lcwPassportHelp'))+'</summary><div class="lcw-listing">'+(url?'<img src="'+e(url)+'" alt="" referrerpolicy="no-referrer">':'<span aria-hidden="true">'+svg('web')+'</span>')+'<div><strong>'+e(m.title || d.appTitle)+'</strong><small>'+e(m.genre || m.categories && m.categories.map(function(c){return c.name;}).filter(Boolean).join(' · ') || '')+'</small></div></div>'+
            (m.summary?'<p>'+e(m.summary)+'</p>':'')+(m.description?'<details class="lcw-description"'+(ctx.descriptionOpen?' open':'')+'><summary>'+e(t('lcwFullDescription'))+'</summary><p>'+e(m.description)+'</p></details>':'')+
            (!ctx.market?'<p class="gtw-helper-text">'+e(t(ctx.marketLoading?'lcwLoadingPassport':'lcwNoPassport'))+'</p>':'')+
            '</details><p class="bp-sources-note">'+e(t('mgSourcesToolsNote'))+'</p>'+(ctx.marketError?button('retry-data',t('lcwRetry')):'')+'</div>';
    }
    function keyword(row){
        var statusLabel=row.enabled===false?t('mgSourcesKeyPaused'):t('mgSourcesKeyActive');
        return '<article class="lcw-keyword" data-keyword-row="'+row.id+'"><header><strong>'+e(row.keyword)+' <em class="bp-tag">'+e(statusLabel)+'</em>'+(row.is_fallback?' <em class="bp-tag">· '+e(t('kwReserveKey'))+'</em>':'')+'</strong><button type="button" class="bp-icon-btn" data-lcw-action="remove-key" data-keyword="'+row.id+'" aria-label="'+e(t('lcwRemoveKey',{name:row.keyword}))+'">×</button></header>'+
            '<label class="gtw-label" for="lcw-position-'+row.id+'">'+e(t('lcwPosition'))+'</label><div class="gtw-input-wrapper"><input class="gtw-input" id="lcw-position-'+row.id+'" maxlength="80" data-lcw-input="position" data-keyword="'+row.id+'" value="'+e(row.position)+'" placeholder="'+e(t('lcwPositionHint'))+'"></div>'+
            '<div class="ct-key-geo">'+button('key-geo',t('kwGeo'),'data-keyword="'+row.id+'"')+(row.geo_countries||[]).map(function(code){return button('key-geo-remove',code+' ×','data-keyword="'+row.id+'" data-country="'+code+'"');}).join('')+'<button type="button" class="meta-chip lcw-chip" data-lcw-action="key-fallback" data-keyword="'+row.id+'" aria-pressed="'+!!row.is_fallback+'">'+e(t('kwReserveKey'))+'</button></div>'+
            '<details class="bp-key-proof"'+(row.screenshot?' open':'')+'><summary>'+e(t(row.screenshot?'lcwReference':'lcwAttachImage'))+'</summary>'+screenshot('keyword:'+row.id,row.screenshot)+'</details>'+
            '<a class="lcw-search-link" href="https://play.google.com/store/search?c=apps&amp;q='+e(encodeURIComponent(row.keyword))+'" target="_blank" rel="noopener noreferrer">'+e(t('lcwCheckPlay'))+'</a></article>';
    }
    function keywordLists(d){
        var primary=d.keywords.filter(function(k){return !k.is_fallback;}), reserve=d.keywords.filter(function(k){return !!k.is_fallback;});
        var html='<div class="bp-key-group-head"><span>'+e(t('mgSourcesPrimaryKeys'))+'</span><span>'+primary.length+' / '+LiveCampaignDraft.maxKeywords+'</span></div>'+
            '<div class="lcw-keywords-list">'+primary.map(keyword).join('')+'</div>';
        if(reserve.length){
            html+='<div class="bp-key-group-head"><span>'+e(t('mgSourcesReserveKeys'))+'</span><span>'+reserve.length+'</span></div>'+
                '<div class="lcw-keywords-list">'+reserve.map(keyword).join('')+'</div>';
        }
        return html;
    }
    function webSettings(d){
        var brand=d.web.mode==='web_brand',query=brand?LiveCampaignDraft.brandQuery(d):d.web.query,view=LiveCampaignWizardView;
        return view.segGroup(t('bpWebTitle'),[view.seg('webMode','web_brand',t('bpWebBrand')+' · '+t('bpFree'),brand),view.seg('webMode','web_custom',t('bpWebCustom')+' · '+t('bpPerInstall',{n:n(.15,2)}),!brand)])+
            '<label class="gtw-label" for="lcw-web-query">'+e(t('lcwBrowserQuery'))+'</label><div class="gtw-input-wrapper"><input class="gtw-input" id="lcw-web-query" maxlength="200" data-lcw-input="webQuery" value="'+e(query)+'"'+(brand?' readonly':'')+'></div>'+
            '<button type="button" class="bp-link-btn" data-lcw-action="web-search">'+e(t('growthCopyOpen'))+'</button>'+(brand?'':screenshot('web',d.web.screenshot));
    }
    function sourceCard(d,ctx,source,on,expanded){
        var name={keywords:'lcwKeywords',web:'lcwWeb',link:'lcwLink'}[source];
        var hint=t('bpSrcHint_'+source);
        if(source==='keywords'&&d.keywords.length){
            var prim=d.keywords.filter(function(k){return !k.is_fallback;}).length;
            var res=d.keywords.length-prim;
            hint=prim+' осн.'+(res?' · '+res+' резерв.':'');
            if(window.lang==='en')hint=prim+' primary'+(res?' · '+res+' reserve':'');
        }
        var expandable=on&&(source==='web'||source==='keywords');
        var inner=expandable?'<div class="bp-source-body"'+(expanded?'':' hidden')+'>'+(source==='web'?webSettings(d):picker(d,ctx)+keywordLists(d))+'</div>':'';
        var expandLabel=source==='web'?t('mgSourcesSearchSettings'):t('mgSourcesManage');
        return '<article class="bp-source-card" data-source-card="'+source+'">'+
            '<button type="button" class="bp-source-tile'+(on?' is-on':'')+'" data-lcw-field="allowedSource" data-value="'+source+'" aria-pressed="'+on+'">'+
            '<span class="bp-source-icon" aria-hidden="true">'+svg(source)+'</span>'+
            '<span class="bp-source-copy"><strong>'+e(t(name))+'</strong><small>'+e(hint)+'</small></span>'+
            '<span class="bp-source-price">'+e(LiveCampaignWizardView.sourcePrice(d,source))+'</span>'+
            '<span class="bp-check" aria-hidden="true"></span></button>'+
            (expandable?'<button type="button" class="bp-source-expand" data-lcw-action="expand-source" data-source="'+source+'" aria-expanded="'+!!expanded+'"><span>'+e(expandLabel)+'</span>'+svg('down')+'</button>':'')+
            inner+'</article>';
    }
    function body(d,ctx){
        var allowed=LiveCampaignDraft.allowed(d),view=LiveCampaignWizardView;
        var expandedSource=ctx.expandedSource || (allowed.includes('keywords')&&!d.keywords.length?'keywords':allowed.includes('web')&&d.web.mode!=='web_brand'&&!d.web.query.trim()?'web':'');
        var shortLabel=function(src){return window.lang==='en'?({link:'Link',web:'Web',keywords:'Keys'}[src]||src):({link:'Ссылка',web:'Web',keywords:'Ключи'}[src]||src);};
        var preferred=allowed.length>1&&!d.parentCampaignId?'<div class="bp-default"><span class="gtw-label">'+e(t('mgSourcesPreferred'))+'</span>'+view.segGroup(t('mgSourcesPreferred'),allowed.map(function(src){return view.seg('preferredSource',src,shortLabel(src),d.source===src);}))+'<p class="bp-sec-note">'+e(t('mgSourcesPreferredHint'))+'</p></div>':'';
        return (ctx.editing?'<p class="bp-sec-note">'+e(t('lceFuture'))+'</p>':'')+
            '<p class="bp-sec-lead">'+e(t('bpSourcesLead'))+'</p>'+
            '<div class="lcw-source-options">'+['link','web','keywords'].map(function(src){return sourceCard(d,ctx,src,allowed.includes(src),expandedSource===src);}).join('')+'</div>'+
            preferred+
            '<div data-lcw-balance>'+balance(d,ctx)+'</div>'+
            '<p class="lcw-input-error" data-lcw-validation role="status">'+e(!LiveCampaignDraft.valid(d,1)?t(allowed.includes('keywords')&&!d.keywords.length?'lcgNeedKey':'lcwQueryRequired'):'')+'</p>';
    }
    window.LiveCampaignSourcesView={body:body,balance:balance,screenshot:screenshot};
})();
