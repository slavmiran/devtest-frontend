/* Unified store presentation. Admissions remain in the established Live/Closed/Guest handlers. */
(function () {
    'use strict';
    var U = window.LiveMarketUI, data = null, root = null, frame = 0, searchTimer;
    var view = {section:'all', search:'', content:'', country:'', reviews:'', instant:false, scenario:false, source:'', term:'', kd:'', league:'', tier:''};
    var author = {reliability:'', karma:'', contribution:'', activity:''};
    var projectId='', phase='all', recruitOpen=false, extrasOpen=false, activeOfferRows=new Map(), selectedOffers=new Map(), uiRequests=new Set();
    var projectChoicesCache=new Map(), pageSize=15, visibleOffers=pageSize, guestLoading=false;
    var inactiveFilter='',inactiveOpen=false,radarOpen=false,actor='',condensed=false,catalogInView=false,searchOpen=false,recTab='all',pulseTimer=0,contributionKeys=['bugs_count','ideas_count','play_reviews_count','five_screens_count','text_reports_count','video_reports_count'];
    var CHEV='<svg class="mk-chevron" viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4.5L6 8L9.5 4.5"/></svg>';
    function t(key,vars) { return window.t(key,vars||{},window.lang||'ru'); }
    function e(value) { return window.escapeHTML(String(value==null?'':value)); }
    function money(value) { return U.n(value,0); }
    function array(name) { return Array.isArray(window[name])?window[name]:[]; }
    function id(row) { return Number(row.app_id||row.id)||0; }
    function publishedLive(item){return String(item.phase||item.app_phase||'').toLowerCase()==='live'||!!item.live_activated_at||!!item.live_bridge;}
    function owner(row) { return row.owner_public||{reliability_index:row.owner_reliability_index,karma:row.owner_karma,contribution_score:row.owner_contribution_score}; }
    function activity(row,short) {
        var a=row.owner_activity,stamp=row.last_seen_at||row.last_owner_activity;
        if(!a&&stamp){var hours=Math.max(0,(Date.now()-Date.parse(stamp))/3600000);if(Number.isFinite(hours))a={status:hours<5?'online':hours<24?'today':hours<48?'yesterday':'away',hours_ago:hours};}
        if(!a||a.hours_ago==null)return '<span class="mk-online is-unknown">'+e(t('mkUnknownActivity'))+'</span>';
        var text=t(a.status==='online'?'mkOnline':a.status==='yesterday'?'mkYesterday':a.status==='away'?'mkDaysAgo':'mkHoursAgo',{n:Math.max(1,Math.floor(a.hours_ago/(a.status==='away'?24:1)))});
        return '<span class="mk-online is-'+e(a.status)+'" title="'+e(text)+'"><i aria-hidden="true"></i>'+e(short&&a.status==='today'?t('mkHoursShort',{n:Math.floor(a.hours_ago)}):text)+'</span>';
    }
    function contribution(row) {
        var o=owner(row);
        return '<details class="mk-contribution"><summary>⚡ '+e(t('mkContribution',{n:money(o.contribution_score||0)}))+'</summary><div>'+contributionKeys.map(function(key,i){return '<span>'+e(t('mkContribution'+i))+': <b>'+e(money(o[key]||0))+'</b></span>';}).join('')+'</div></details>';
    }
    function metadata(row) {
        var p=row.passport||{},category=String(row.category||''),knownType=['APP','GAME'].includes(category.toUpperCase()),type=p.content_type||(knownType?(category.toUpperCase()==='GAME'?'game':'app'):'');
        return [type?t(type==='game'?'mkGames':'mkApps'):'',p.category||(!knownType?category:''),p.subcategory||row.subcategory,p.app_size_text||row.app_size_text].filter(Boolean).filter(function(v,i,a){return a.indexOf(v)===i;}).join(' · ');
    }
    function offers(row) {
        if(row.offers)return row.offers;
        return [{source:'link',duration_days:14,offer_type:row._kind==='bounty'?'contract':'exchange',instant_install:row.can_join_directly===true,reviews_available:!!row.request_reviews,review_mode:row.request_reviews?'voluntary':'off',scenario_enabled:!!row.instructions}];
    }
    function reviewMatches(o){var rule=view.reviews,mode=o.review_mode||'off';if(!rule)return true;if(rule==='available')return !!o.reviews_available;if(rule==='not_required')return mode!=='required';if(rule==='required')return mode==='required'&&!!o.reviews_available;return true;}
    function available(row) {
        if(row.own||row.is_own_project)return false;
        if(row.showcase_read_only||row.blocked_by_me||row.blocked_by_owner||row.has_access_issue)return false;
        if(!row.offers&&typeof window.getStoredAndroidMajorVersion==='function'&&Number(row.min_android_version)>getStoredAndroidMajorVersion())return false;
        if(!row.offers&&typeof window.getMutualFeedJoinUnavailableLabel==='function'&&row._kind!=='guest'&&getMutualFeedJoinUnavailableLabel(row))return false;
        return row.offers?row.offers.some(function(o){return o.available!==false&&(o.ready||o.request_queue||o.instant_install);}):!row.is_own_project;
    }
    function visible(row, skipOfferFilters) {
        var p=row.passport||{},text=[row.name,p.title,p.category,p.subcategory].join(' ').toLocaleLowerCase();
        if(view.tier&&row._kind==='live'&&Number(row.scoring&&row.scoring.tier)!==Number(view.tier))return false;
        if(view.search&&!text.includes(view.search.toLocaleLowerCase()))return false;
        var content=p.content_type||((row.category||'').toUpperCase()==='GAME'?'game':(row.category||'').toUpperCase()==='APP'?'app':'');
        if(view.content&&content!==view.content)return false;
        if(!skipOfferFilters){
        if(view.country&&!offers(row).some(function(o){return !o.country||o.country===view.country;}))return false;
        if(view.reviews&&!offers(row).some(reviewMatches))return false;
        if(view.instant&&!offers(row).some(function(o){return o.instant_install;}))return false;
        if(view.scenario&&!offers(row).some(function(o){return o.scenario_enabled;})&&!row.instructions)return false;
        if(view.source&&!offers(row).some(function(o){return (o.allowed_sources||[o.source]).includes(view.source);} ))return false;
        if(view.term&&!offers(row).some(function(o){var min=o.min_days||o.duration_days,max=o.max_days||o.duration_days;return view.term==='28+'?max>=28:min<=Number(view.term)&&max>=Number(view.term);} ))return false;
        if(view.kd&&!offers(row).some(function(o){var kmin=Number(o.control_day_min||o.control_day_count||3),kmax=Number(o.control_day_max||kmin);return view.kd==='light'?kmin<=2:kmax>=3&&kmin<=5;}))return false;
        }
        var person=owner(row),status=row.owner_activity&&row.owner_activity.status,seenAt=row.last_seen_at||row.last_owner_activity;
        if(!status&&seenAt){var hours=(Date.now()-Date.parse(seenAt))/3600000;if(Number.isFinite(hours))status=hours<5?'online':hours<24?'today':hours<48?'yesterday':'away';}
        if(author.reliability&&!(Number(person.reliability_index)>=Number(author.reliability)))return false;
        if(author.karma&&!(Number(person.karma)>=Number(author.karma)))return false;
        if(author.contribution&&!(Number(person.contribution_score)>=Number(author.contribution)))return false;
        if(author.activity==='online'&&status!=='online')return false;
        if(author.activity==='day'&&status!=='online'&&status!=='today')return false;
        return true;
    }
    function allRows() {
        var rows=[],seen=new Set();
        function add(values,kind){(values||[]).forEach(function(item){var rowKind=kind;if(rowKind!=='guest'&&rowKind!=='live'&&publishedLive(item))rowKind='live';var ident=rowKind==='guest'?String(item.id||item.package_name||''):id(item),key=(rowKind==='guest'?'guest:':'app:')+ident;if(!ident)return;var row=Object.assign({},item,{_kind:rowKind,_key:key});if(seen.has(key)){
            var prior=rows.find(function(x){return x._key===key;});
            if(kind==='live'&&Array.isArray(item.offers)){
                var byCampaign=new Map((prior.offers||[]).map(function(offer){return [offer.campaign_id+'|'+offer.offer_type,offer];}));
                item.offers.forEach(function(offer){
                    var routeKey=offer.campaign_id+'|'+offer.offer_type;
                    byCampaign.set(routeKey,Object.assign({},byCampaign.get(routeKey),offer));
                });
                prior.offers=Array.from(byCampaign.values());
            }
            if(rowKind==='bounty'){prior._contract=item;prior._hasContract=true;}if(rowKind==='returns')prior._return=true;if((kind==='mutual-seeking'||kind==='mutual-prelaunch')&&prior&&prior._kind==='bounty')prior._mutual=Object.assign({},item,{_kind:kind});return;}
            seen.add(key);if(rowKind==='bounty')row._hasContract=true;if(rowKind==='returns')row._return=true;rows.push(row);});}
        add(data?data.queue:[],'live');add(data?data.ranking:[],'live');
        add(data?data.inactivePreviews:[],'live');
        var clean=typeof window._showcaseAvailableFeedItems==='function'?window._showcaseAvailableFeedItems:function(x){return x||[];};
        add(clean(array('mutualSeeking')),'mutual-seeking');add(clean(array('bountyContracts')),'bounty');add(clean(array('mutualPrelaunch')),'mutual-prelaunch');add(clean(array('mutualReturns')),'returns');add(array('guestProjects'),'guest');add(array('mutualIsolated'),'isolated');
        return rows.filter(function(row){return visible(row,!['guest','isolated','returns','mutual-prelaunch'].includes(row._kind));});
    }
    function dormant(row){var a=row.owner_activity;if(a&&a.hours_ago!=null)return a.hours_ago>=168;var stamp=Date.parse(row.last_seen_at||row.last_owner_activity);return Number.isFinite(stamp)&&Date.now()-stamp>=7*86400000;}
    function inactiveShelf(rows){if(!rows.length)return '';var selected=rows.filter(function(r){var tier=r.scoring&&r.scoring.tier;return !inactiveFilter||inactiveFilter==='instant'&&offers(r).some(function(o){return o.instant_install;})||inactiveFilter==='high'&&tier<=3||inactiveFilter==='low'&&tier>=4||inactiveFilter==='sandbox'&&r._kind!=='live';});return '<details class="mk-inactive" data-mk-shelf="inactive" '+(inactiveOpen?'open':'')+'><summary>'+e(t('mkInactive',{n:Math.max(rows.length,data&&data.inactiveTotal||0)}))+'</summary><div class="mk-leagues">'+[['','mkAll'],['instant','mkInstant'],['high','mkHighTiers'],['low','mkLowTiers'],['sandbox','mkSandboxChip']].map(function(v){return '<button type="button" data-mk-inactive="'+v[0]+'" aria-pressed="'+(inactiveFilter===v[0])+'">'+e(t(v[1]))+'</button>';}).join('')+'</div><div class="mk-carousel">'+pages(selected,2)+'</div>'+((data&&data.inactiveOffset||12)<(data&&data.inactiveTotal||0)?'<button class="lm-action" data-mk-inactive-more>'+e(t('lmMore'))+'</button>':'')+'</details>';}
    function sourceText(source) {return t({keywords:'lmKeywords',key:'lmKeywords',web:'lmWeb',browser:'lmWeb',link:'lmLink'}[source]||'lmLink');}
    function myProjects(){var live=(data&&data.radar||[]).map(function(p){var own=array('myProjects').find(function(x){return Number(x.id||x.app_id)===Number(p.app_id);})||{};return {id:p.app_id,name:p.name,phase:'live',icon:p.icon_url,score:p.scoring&&p.scoring.market_score,tier:p.scoring&&p.scoring.tier,rank:p.rank,takesClosed:own.takes_closed!==false};});var closed=((data&&data.sandbox||{}).own_projects||[]).filter(function(p){return !live.some(function(item){return Number(item.id)===Number(p.app_id);});}).map(function(p){return {id:p.app_id,name:p.name,phase:'testing',day:p.day,team:p.team};});return live.concat(closed);}
    function currentFocus(){if(!data||data.radarAll)return null;return myProjects().find(function(p){return Number(p.id)===Number(data.radarId);})||myProjects()[0]||null;}
    function pairCompatible(row,own){if(!own||!available(row)||row.own||row.is_own_project)return false;var isLive=row._kind==='live'||publishedLive(row),tasks=offers(row);if(own.phase==='testing')return !isLive?row._kind!=='bounty':tasks.some(function(o){return o.offer_type!=='contract'&&o.available!==false&&(o.ready||o.request_queue||o.instant_install);});if(!isLive)return own.takesClosed!==false&&row._kind!=='bounty';return tasks.some(function(o){return o.offer_type!=='contract'&&o.available!==false&&(o.ready||o.request_queue||o.instant_install);})||Number(own.score)>=400&&tasks.some(function(o){return o.available!==false;});}
    function matchProject(row){var focus=currentFocus();if(focus)return pairCompatible(row,focus)?focus:null;var mine=myProjects();if(!mine.length)return available(row)&&!row.own&&!row.is_own_project?{name:''}:null;return mine.find(function(own){return pairCompatible(row,own);})||null;}
    function candidateScore(row){var o=owner(row),rel=Number(o.reliability_index)||0,karma=Number(o.karma)||0,act=row.owner_activity||{},hours=act.hours_ago,stamp=Date.parse(row.last_seen_at||row.last_owner_activity);if(hours==null&&Number.isFinite(stamp))hours=Math.max(0,(Date.now()-stamp)/3600000);if(row._kind==='live'||publishedLive(row)){var th=row.scoring&&row.scoring.thermal||{},temp=th.T_t==null?50:Number(th.T_t),def=Math.max(0,(Number(th.L_floor)||0)-(Number(th.C_t)||0));return (temp<25?140:temp<=75?60:-40)+def*18+(act.status==='online'||hours<5?35:hours<=24?10:-40)+rel*0.5+karma*0.2+(Number(row.scoring&&row.scoring.market_score)||0)*0.05;}var count=Number(row.mutual_testers_count!=null?row.mutual_testers_count:row.mutual_count||row.current_testers||0),created=Date.parse(row.created_at||row.published_at||row.added_at);return (count<12?100:-50)+rel*0.5+karma+(Number.isFinite(created)&&Date.now()-created<3*3600000?30:0)+(hours!=null&&hours>24?-100:0);}
    function accessMode(row){var mode=String(row.access_issue_mode||'');if(mode)return mode;if(String(row.test_mode||'').toLowerCase()==='email_list')return 'email_list';var group=String(row.google_group_url||'').trim().replace(/\/$/,'');return group&&group!=='https://groups.google.com/g/google-play-dev-test'?'custom_google_group':'google_group';}
    function botDot(row){return row.owner_bot_unreachable===true?'<span class="market-bot-contact-dot mk-bot-dot" role="button" tabindex="0" data-mk-bot title="'+e(t('marketBotUnreachableHint'))+'"><span aria-hidden="true"></span></span>':'';}
    function accessChip(row){if(!row.has_access_issue)return '';return '<span class="meta-chip accent-red market-access-issue-chip" role="button" tabindex="0" data-mk-access data-app="'+id(row)+'" data-own="'+(row.own||row.is_own_project?'1':'0')+'" data-user="'+e(String(row.owner_username||(row.owner_public&&row.owner_public.username)||'').replace(/^@+/,''))+'" data-mode="'+e(accessMode(row))+'">🚨 '+e(t('accessIssueBadge'))+'</span>';}
    function guestCard(row){var text=String(row.instructions||row.description||row.pitch||'');return '<article class="mk-guest-card"><button type="button" data-mk-project="'+e(row._key)+'"><strong class="notranslate">'+e(row.name||row.app_name||row.package_name||t('lmProject'))+'</strong><small>'+e(row.owner_username?'@'+String(row.owner_username).replace(/^@+/,''):t('mkGuestsChip'))+'</small></button>'+(text?'<details><summary>'+e(t('mkGuestDetails'))+'</summary><p>'+e(text)+'</p></details>':'')+'</article>';}
    function card(row,shelfKey) {
        var p=row.passport||{},o=owner(row),sc=row.scoring||{},tasks=offers(row),tier=sc.tier,isLive=row._kind==='live'||publishedLive(row);
        var icon=U.safeImage?U.safeImage(row.icon_url||p.icon_url):/^https:\/\//.test(row.icon_url||p.icon_url||'');
        var chosen=data&&((data.radar||[]).find(function(p){return Number(p.app_id)===Number(data.radarId);})||(!data.radarId?(data.radar||[])[0]:null)),priority=row.own&&chosen&&id(chosen)===id(row);
        var tags=[],th=sc.thermal||{},needsPace=isLive&&(Number(th.L_floor||0)>Number(th.C_t||0)||th.T_t!=null&&Number(th.T_t)<25);
        var contract=tasks.find(function(x){return x.offer_type==='contract';}),reward=contract&&(contract.reward_min||contract.reward_bust)||row.bounty_per_tester||row._contract&&row._contract.bounty_per_tester,rmax=contract&&contract.reward_max;
        var contractTag=(contract||row._hasContract)?'💎 '+(reward?'+'+money(reward)+(rmax&&rmax!==reward?'–'+money(rmax):'')+' $BUST':t('lmContracts')):'';
        if((shelfKey==='contracts'||view.section==='contracts')&&contractTag)tags.push(contractTag);
        if(row.own)tags.push(t(priority?'lmPriorityOwn':'lmOwnRank',{rank:row.rank}));
        else if(available(row)){
            if(data&&data.radarAll){var matched=matchProject(row);if(matched&&matched.name)tags.push(t('mkForProject',{name:matched.name}));}
            if(needsPace)tags.push(t('mkNeedPace'));
            else if(tasks.some(function(x){return x.instant_install;}))tags.push(t('mkInstant'));
            else if(tasks.some(function(x){return x.preferred_track;}))tags.push(t('mkAuthorRoute'));
        }
        var srcMap={link:'🔗 '+t('lmLink'),keywords:'🔍 '+t('lmKeywords'),key:'🔍 '+t('lmKeywords'),web:'🌐 '+t('lmWeb'),browser:'🌐 '+t('lmWeb')},sources=[];
        tasks.forEach(function(task){var label=srcMap[task.source]||('🔗 '+sourceText(task.source));if(sources.indexOf(label)<0)sources.push(label);});
        if(sources.length)tags.push(sources.join(' · '));
        var bridge=tasks.find(function(o){return o.closed_test_compatible&&o.ready;});if(bridge)tags.push(t('mkTakesClosed'));
        var minDay=null,maxDay=null,kmin=null,kmax=null;
        tasks.forEach(function(task){var min=Number(task.min_days||task.duration_days||14),max=Number(task.max_days||task.duration_days||min),cmin=Number(task.control_day_min||task.control_day_count||0),cmax=Number(task.control_day_max||cmin);if(minDay==null||min<minDay)minDay=min;if(maxDay==null||max>maxDay)maxDay=max;if(cmin>0&&(kmin==null||cmin<kmin))kmin=cmin;if(cmax>0&&(kmax==null||cmax>kmax))kmax=cmax;});
        if(minDay!=null){var dText='📅 D'+(minDay===maxDay?minDay:minDay+'–'+maxDay);if(bridge&&bridge.control_day_count&&bridge.control_day_count<5)tags.push(dText+' · '+t('mkFewerReports',{n:bridge.control_day_count}));else if(kmin!=null)tags.push(dText+' · 📸 '+(kmin===kmax?kmin:kmin+'–'+kmax)+' '+t('lrCheckpointsShort'));else tags.push(dText);}
        if(shelfKey!=='contracts'&&view.section!=='contracts'&&contractTag)tags.push(contractTag);
        if(row.instructions||tasks.some(function(x){return x.scenario_enabled;}))tags.push(window.LiveRouteUI&&tasks.find(function(x){return x.activity&&x.activity.enabled;})?LiveRouteUI.badge(tasks.find(function(x){return x.activity&&x.activity.enabled;}).activity):t('mkScenario'));
        var impression=tasks.find(function(task){return task.impression&&task.impression.mode==='mutual';})||
            tasks.find(function(task){return task.impression;});
        if(impression&&window.ProjectFeedback)tags.unshift(ProjectFeedback.badgeLabel(impression.impression));
        var reqRev=tasks.some(function(x){return x.review_mode==='required'&&x.reviews_available;}),volRev=tasks.some(function(x){return x.reviews_available;});
        if(reqRev||volRev)tags.push(t(reqRev?'mkReviewRequiredChip':'mkReviewVoluntaryChip'));
        var geo=tasks.map(function(x){return x.country;}).filter(Boolean).filter(function(v,i,a){return a.indexOf(v)===i;}).join(', ');
        var mark=tier?'T'+tier:(publishedLive(row)?'L':row._kind==='guest'?'👽':'🧪');
        return '<button type="button" class="mk-card'+(row.own?' is-own':'')+(priority?' is-priority':'')+(row.has_access_issue?' is-access':'')+(!available(row)?' is-unavailable':'')+'" data-mk-project="'+e(row._key)+'"><span class="mk-app-icon">'+(icon?'<img src="'+e(row.icon_url||p.icon_url)+'" loading="lazy" referrerpolicy="no-referrer" alt="">':'📱')+'<small>'+e(mark)+'</small></span><span class="mk-card-copy"><strong class="notranslate">'+e(row.name||p.title||row.package_name||t('lmProject'))+'</strong><span class="mk-owner-mini">'+activity(row,true)+botDot(row)+'<span>🛡 '+e(o.reliability_index==null?'—':money(o.reliability_index)+'%')+'</span><span>⚡ '+e(money(o.contribution_score||0))+'</span><span>'+e(t('mkKarma',{n:o.karma==null?'—':U.n(o.karma)}))+'</span>'+(row.rank?'<span>#'+e(row.rank)+'</span>':'')+'</span>'+(metadata(row)||geo?'<small class="mk-meta">'+e([metadata(row),geo].filter(Boolean).join(' · '))+'</small>':'')+accessChip(row)+'<span class="mk-tags">'+tags.slice(0,8).map(function(tag){return '<i>'+e(tag)+'</i>';}).join('')+'</span>'+(available(row)&&!row.own?'<span class="mk-mutual-jump" data-mk-mutual="1">'+e(t('mkMutualJump'))+'</span>':'')+'</span></button>';
    }
    function pages(rows,height,shelfKey) {var html='',size=(height||3)*(matchMedia('(min-width:760px)').matches?2:1);for(var i=0;i<rows.length;i+=size)html+='<div class="mk-page">'+rows.slice(i,i+size).map(function(r){return card(r,shelfKey);}).join('')+'</div>';return html;}
    function recSubtabs(rows){var closed=rows.filter(function(r){return r._kind!=='live'&&!publishedLive(r);}).length,live=rows.length-closed;return '<div class="mk-rec-tabs">'+[['all',t('mkRecAll',{n:rows.length})],['closed',t('mkRecClosed',{n:closed})],['live',t('mkRecLive',{n:live})]].map(function(v){return '<button type="button" data-mk-rec-tab="'+v[0]+'" aria-pressed="'+(recTab===v[0])+'">'+e(v[1])+'</button>';}).join('')+'</div>';}
    function filterRec(rows){return recTab==='closed'?rows.filter(function(r){return r._kind!=='live'&&!publishedLive(r);}):recTab==='live'?rows.filter(function(r){return r._kind==='live'||publishedLive(r);}):rows;}
    function shelf(key,rows,title) {
        if(!rows.length&&key==='returns')return '';
        var shown=key==='recommended'?filterRec(rows):rows,total=rows.length,height=key==='recommended'?4:3;
        if(key!=='recommended'&&data&&data.sectionTotals&&data.sectionTotals[key]!=null)total=Math.max(total,data.sectionTotals[key]+rows.filter(function(r){return r._kind!=='live';}).length);
        else if(data&&key==='live'&&!view.search&&!view.league)total=Math.max(total,data.totals.ranking||0);
        var heading=key==='recommended'?recommendedHeading(total):key==='contracts'?t('mkEarnCount',{n:total}):key==='guests'?t('mkGuestShelf',{n:total}):t(title);
        var carousel=key==='guests'?'<div class="mk-carousel mk-guest-row" style="--mk-rows:1" tabindex="0" aria-label="'+e(heading)+'">'+(shown.length?shown.map(guestCard).join(''):(data&&data.loading?'':'<p class="mk-empty">'+e(t('mkNoResults'))+'</p>'))+'</div>':'<div class="mk-carousel" style="--mk-rows:'+height+'" tabindex="0" aria-label="'+e(heading)+'">'+(shown.length?pages(shown,height,key):(data&&data.loading?'':'<p class="mk-empty">'+e(t('mkNoResults'))+'</p>'))+'</div>';
        return '<section class="mk-shelf" data-mk-shelf="'+key+'"><header><h2>'+e(heading)+'</h2>'+(key==='recommended'?'<button type="button" class="lm-icon" data-mk-rec-info aria-label="'+e(t('mkRecInfoTitle'))+'">ⓘ</button>':'')+'<button type="button" data-mk-all="'+key+'">'+e(t('mkSeeAll',{n:total}))+' ›</button></header>'+(key==='recommended'?ownPills()+recSubtabs(rows):'')+(key==='live'?leagueTabs():'')+carousel+'</section>';
    }
    function liveShelves(rows){
        return '<section class="mk-live-leagues"><h2 class="mk-live-heading">'+e(t('mkLive'))+'</h2>'+[['1',[1],'mkTier1'],['2',[2],'mkTier2'],['3',[3],'mkTier3'],['4',[4],'mkTier4'],['5',[5,null],'mkTier5']].map(function(group){
            if(view.tier&&view.tier!==group[0])return '';
            var projects=rows.filter(function(p){return group[1].includes(p.scoring&&p.scoring.tier||null);}),total=data&&data.leagueTotals&&data.leagueTotals[group[0]];
            if(!projects.length&&!total)return '';
            return '<section class="mk-shelf mk-league is-'+group[0]+'" data-mk-shelf="'+group[0]+'"><header><span class="mk-league-emblem" aria-hidden="true">'+({1:'♜',2:'◆',3:'ϟ',4:'↗',5:'◦'}[group[0]])+'</span><h2>'+e(t(group[2]))+'</h2><button type="button" data-mk-league-all="'+group[0]+'">'+e(t('mkSeeAll',{n:total==null?projects.length:total}))+' ›</button></header><div class="mk-carousel" style="--mk-rows:'+({1:5,2:4,3:3,4:2,5:2}[group[0]])+'" tabindex="0" aria-label="'+e(t(group[2]))+'">'+pages(projects,{1:5,2:4,3:3,4:2,5:2}[group[0]])+'</div></section>';
        }).join('')+'</section>';
    }
    function leagueTabs(){return '<div class="mk-leagues">'+[['','mkAll'],['leaders','mkLeaders'],['flow','mkFlow'],['start','mkStart']].map(function(v){return '<button type="button" data-mk-league="'+v[0]+'" aria-pressed="'+(view.league===v[0])+'">'+e(t(v[1]))+'</button>';}).join('')+'</div>';}
    function menu(name,idleKey,options){var current=options.filter(function(v){return String(view[name])===String(v[0]);})[0];var active=!!view[name]&&current;return '<button type="button" data-mk-menu="'+name+'" aria-pressed="'+!!active+'" aria-haspopup="dialog" aria-label="'+e(t('mkFilter'+name))+'">'+e(active?t(current[1]):t(idleKey)+' ▾')+(active?' <span data-mk-clear="'+name+'">✕</span>':'')+'</button>';}
    function focusName(){if(!data||data.radarAll)return '';var live=(data.radar||[]).find(function(r){return Number(r.app_id)===Number(data.radarId);});if(live)return live.name;var closed=((data.sandbox||{}).own_projects||[]).find(function(p){return Number(p.app_id)===Number(data.radarId);});return closed?closed.name:'';}
    function recommendedHeading(total){var name=focusName(),title=t('mkPaceMatch',{n:total==null?0:total});return name?title+' · '+name:title;}
    function ownPills(){var items=myProjects();if(items.length<2)return '';return '<div class="mk-own-pills">'+items.map(function(p){var on=!data.radarAll&&Number(data.radarId)===Number(p.id);return '<button type="button" data-mk-pick="'+e(p.id)+'" aria-pressed="'+on+'">'+(p.phase==='live'?'🚀 ':'🧪 ')+e(p.name)+'</button>';}).join('')+'<button type="button" data-mk-pick="all" aria-pressed="'+(!!data.radarAll)+'">'+e(t('mkAllMine'))+'</button></div>';}
    function miniProject(){if(!data||data.radarAll)return '<button type="button" class="mk-mini" data-mk-radar-pick><span>'+e(t('mkAllMine'))+'</span>'+CHEV+'</button>';var live=(data.radar||[]).find(function(r){return Number(r.app_id)===Number(data.radarId);}),closed=((data.sandbox||{}).own_projects||[]).find(function(p){return Number(p.app_id)===Number(data.radarId);}),icon=live&&/^https:\/\//.test(live.icon_url||'')?'<img src="'+e(live.icon_url)+'" alt="" referrerpolicy="no-referrer">':'<b>'+(live?'🚀':'🧪')+'</b>',label=live?money(live.scoring.market_score):(closed?'D'+(closed.day||'—'):'—');return '<button type="button" class="mk-mini" data-mk-radar-pick>'+icon+'<span>'+e(label)+'</span>'+CHEV+'</button>';}
    function termKdChip(){var on=!!(view.term||view.kd),parts=[];if(view.term)parts.push('📅 D'+view.term);if(view.kd)parts.push(t(view.kd==='light'?'mkKdShortLight':'mkKdShortStd'));return '<button type="button" data-mk-menu="termkd" aria-pressed="'+on+'" aria-haspopup="dialog" aria-label="'+e(t('mkFilterterm'))+'">'+e(on?parts.join(' · '):t('mkTermKdBtn')+' ▾')+(on?' <span data-mk-clear="termkd">✕</span>':'')+'</button>';}
    function activityQuickChip(){var cur=author.activity,on=!!cur,label=cur==='online'?'🟢 '+t('mkOnline'):cur==='day'?'🕒 '+t('mkSeenDay'):'🟢 '+t('mkOnline')+' ▾';return '<button type="button" data-mk-menu="activity" aria-pressed="'+on+'" aria-haspopup="dialog">'+e(label)+(on?' <span data-mk-clear="author:activity">✕</span>':'')+'</button>';}
    function workspaceMode(){return view.section==='contracts'?'contracts':'mutual';}
    function projectOptions(){
        var result=new Map(myProjects().map(function(p){return [Number(p.id),p];}));
        array('myProjects').forEach(function(p){
            var key=id(p);
            if(!key||p.blocked_at||!['active','completed','pending_completion'].includes(p.status))return;
            var item=result.get(key);
            if(item){item.icon=item.icon||p.icon_url||p.icon;return;}
            result.set(key,{id:key,name:p.name,icon:p.icon_url||p.icon,phase:p.phase||'testing',takesClosed:p.takes_closed!==false});
        });
        (data&&data.radar||[]).forEach(function(p){var own=result.get(id(p));if(own)own.offers=p.offers||[];});
        return Array.from(result.values());
    }
    function matchScope(){var items=projectOptions();return projectId?items.filter(function(p){return String(p.id)===projectId;}):items;}
    function recruitmentProjects(){
        var loaded=new Set(array('myProjects').map(id));
        return projectOptions().filter(function(p){return loaded.has(Number(p.id));});
    }
    function controls(){
        var W=window.MarketWorkspace, projects=projectOptions(), mutual=workspaceMode()==='mutual';
        var count=[view.source,view.term,view.kd,view.scenario,view.reviews,view.instant,view.country,view.tier,view.content,view.league,author.reliability,author.karma,author.contribution,author.activity].filter(Boolean).length;
        var menuOptions=menus(), labels=[['source',view.source],['term',view.term],['kd',view.kd],['country',view.country],['reviews',view.reviews],['tier',view.tier],
            ['content',view.content],['instant',view.instant?'mwAuto':''],['scenario',view.scenario?'mwScenario':''],['league',view.league],
            ['author:reliability',author.reliability?author.reliability+'%':''],['author:karma',author.karma?'☯ '+author.karma+'+':''],
            ['author:contribution',author.contribution?'✦ '+author.contribution+'+':''],['author:activity',author.activity==='online'?'mkOnlineNow':author.activity==='day'?'mkSeenDay':'']];
        var active=labels.filter(function(item){return item[1];}).map(function(item){
            var key=item[0],value=item[1],option=(menuOptions[key]||[]).find(function(row){return String(row[0])===String(value);});
            var text=option?t(option[1]):key==='instant'||key==='scenario'||key==='author:activity'?t(value):
              key==='league'?t({leaders:'mkLeaders',flow:'mkFlow',start:'mkStart'}[value]):value;
            return '<button type="button" class="meta-chip" data-mk-clear="'+e(key)+'">'+e(text)+' ×</button>';
        }).join('');
        function group(items,key,current,attr){return '<div class="mw-segment '+key+'" role="group" aria-label="'+e(t(key==='mw-mode'?'mwOfferType':'mwPhase'))+'">'+items.map(function(item){return '<button type="button" '+attr+'="'+item[0]+'" aria-pressed="'+(current===item[0])+'">'+e(t(item[1]))+'</button>';}).join('')+'</div>';}
        var current=projects.find(function(p){return String(p.id)===projectId;});
        var avatar=current&&/^https:\/\//i.test(current.icon||'')?'<img src="'+e(current.icon)+'" alt="" referrerpolicy="no-referrer">':W.icon(current?'app':'projects');
        var project=mutual&&projects.length?'<label class="mw-project mw-project-icon" title="'+e(current?.name||t('mkAllMine'))+'">'+avatar+CHEV+'<select data-mw-project-context aria-label="'+e(t('mwForProject')+' · '+(current?.name||t('mkAllMine')))+'"><option value="">'+e(t('mkAllMine'))+'</option>'+projects.map(function(p){return '<option value="'+e(p.id)+'"'+(String(p.id)===projectId?' selected':'')+'>'+e(p.name)+'</option>';}).join('')+'</select></label>':'';
        var recruit='<button type="button" data-mw-recruit aria-haspopup="dialog">'+e(t('mwRecruitTools'))+' '+CHEV+'</button>';
        return '<header class="mw-market-title"><h1>'+e(t('navMarket'))+'</h1>'+project+'</header>'+
          group([['mutual','mwMutual'],['contracts','mwContractsMode']],'mw-mode',workspaceMode(),'data-mw-mode')+
          group([['all','mkAll'],['closed','mkClosedTest'],['live','mwPublished']],'mw-phase',phase,'data-mw-phase')+
          '<div class="mw-tools"><div class="mw-tool-row">'+recruit+'<button type="button" data-mk-search-toggle aria-expanded="'+searchOpen+'" aria-label="'+e(t('mkSearch'))+'">'+W.icon('search')+'</button>'+
          '<button type="button" data-mk-author>'+W.icon('tune')+e(t('mwFilters'))+(count?' · '+count:'')+'</button>'+(count?'<button type="button" data-mk-clear-all aria-label="'+e(t('mkReset'))+'">×</button>':'')+'</div>'+
          (searchOpen?'<input class="gtw-input" type="search" maxlength="100" data-mk-search value="'+e(view.search)+'" placeholder="'+e(t('mkSearch'))+'" aria-label="'+e(t('mkSearch'))+'">':'')+'</div>'+
          (active?'<div class="mw-active-filters" aria-label="'+e(t('mwFilters'))+'">'+active+'</div>':'');
    }
    function offerRows(row,mode){
        if(row._kind==='live')return row.offers||[];
        var legacy=mode==='contracts'?row._contract||(row._kind==='bounty'?row:null):row._mutual||(row._kind!=='bounty'?row:null);
        if(!legacy)return [];
        return [{offer_type:mode==='contracts'?'contract':'mutual',source:'link',duration_days:14,control_day_count:5,ready:available(legacy),
          instant_install:legacy.auto_accept_available===true,
          reward_bust:legacy.bounty_per_tester, review_mode:legacy.request_reviews?'voluntary':'off', reviews_available:!!legacy.request_reviews, scenario_enabled:!!legacy.instructions}];
    }
    function paintWorkspace(host){
        var W=window.MarketWorkspace, mode=workspaceMode(), scope=matchScope(), combined=allRows(), previewIds=new Set((data&&data.inactivePreviews||[]).map(id));
        activeOfferRows=new Map();selectedOffers=new Map();
        var list=[], others=[], inactive=combined.filter(dormant);
        combined.forEach(function(row){
            if(row._kind==='guest')return;
            if(dormant(row)||previewIds.has(id(row))||row.own||row.is_own_project)return;
            if(phase==='live'&&row._kind!=='live'||phase==='closed'&&row._kind==='live')return;
            if(['returns','mutual-prelaunch','isolated'].includes(row._kind)){others.push(row);return;}
            var model=W.recommendation(row,offerRows(row,mode),{view:view,mode:mode,projects:scope,projectSelected:!!projectId});
            if(!model)return;
            activeOfferRows.set(row._key,row);selectedOffers.set(row._key,model);
            list.push(row);
        });
        function level(row){var model=selectedOffers.get(row._key),o=model.offer;if(o.available===false||!available(row))return 0;
          if(mode==='mutual'&&row._kind==='live'&&!model.pair)return 1;
          if(projectId&&mode==='mutual'&&row._kind!=='live'&&scope[0]?.phase==='live'&&!scope[0]?.takesClosed)return 1;
          return o.instant_install||o.ready?3:2;}
        var ordered=W.interleave(list,candidateScore,level);
        if(data?.loading && !data.offset && !data.refreshingCached)ordered=[];
        var special=['guests','returns','isolated','prelaunch'].includes(view.section)?view.section:'';
        var title=t(mode==='contracts'?'mwContractsHeading':'mwMutualHeading');
        var noOwn=!scope.length&&mode==='mutual'&&!(data&&data.loading)?'<div class="mw-note">'+e(t('lmNoProject'))+' <button type="button" class="lm-action" data-mw-new-project>'+e(t('mwCreateProject'))+'</button> <button type="button" class="lm-action" data-mw-mode="contracts">'+e(t('mkContracts'))+'</button></div>':'';
        var intro=phase==='live'&&!publishedIntroSeen()?'<div class="mw-note">'+e(t('mwLiveIntro'))+' <button type="button" class="lm-action" data-mw-intro>'+e(t('mwGotIt'))+'</button></div>':'';
        var body=ordered.slice(0,visibleOffers).map(function(row){return W.appCard(row,selectedOffers.get(row._key),{mode:mode,owner:reputationOwner(row),activity:activity(row,true),projects:scope,available:available(row)});}).join('');
        var skeleton='<div class="mw-loading-cards" aria-hidden="true">'+[1,2,3].map(function(){
            return '<div class="mw-loading-card"><div class="mw-loading-head"><i></i><div><b></b><b></b></div></div><div class="mw-loading-tags"><b></b><b></b><b></b></div><div class="mw-loading-actions"><b></b><b></b></div></div>';
        }).join('')+'</div>';
        var activeTests=document.getElementById('showcase-active-tests');
        var guestPanel='<button type="button" class="lm-action" data-mw-load-guests aria-haspopup="dialog">'+e(t('mkGuestsChip'))+'</button>';
        var extras='<details class="mw-secondary"'+(special||extrasOpen?' open':'')+'><summary>'+e(t('mwExtras'))+'</summary><div class="mw-extra-items"><div data-mw-active-tests></div>'+
            guestPanel+others.map(function(p){return card(p,view.section);}).join('')+
            inactiveShelf(inactive)+'<button type="button" class="lm-action" data-mk-guide>'+e(t('mkGuideBtn'))+'</button></div></details>';
        var total=data&&data.totals||{}, more=ordered.length>visibleOffers||Math.max(total.queue||0,total.ranking||0)>data.offset&&phase!=='closed';
        activeTests?.remove();
        host.innerHTML=controls()+noOwn+intro+(mode==='contracts'?'<p class="mw-contract-intro">'+e(t('mwContractsIntro'))+'</p>':'')+
          '<section class="mw-offer-list"><header><h2>'+e(title)+'</h2><span aria-live="polite">'+(data?.loading?'':ordered.length)+'</span></header>'+
          ((data?.loading?'<p role="status" class="mk-sync">'+e(t('mkSyncing'))+'</p>':'')+(body?(data?.refreshingCached?'<div class="mw-cached-results" inert aria-busy="true">'+body+'</div>':body):(data?.loading?skeleton:'<p class="mk-empty">'+e(t('mkNoResults'))+'</p>')))+'</section>'+
          (data&&data.error?'<p role="alert" class="lm-error">'+e(t(data.routeMissing?'mwPhaseApiMissing':'lmError'))+'</p>':'')+
          (more?'<button type="button" class="lm-action" data-mw-more'+(data.loading?' disabled':'')+'>'+e(t('mwMoreOffers'))+'</button>':'')+extras;
        if(activeTests)host.querySelector('[data-mw-active-tests]').appendChild(activeTests);
        host.querySelector('.mw-secondary').addEventListener('toggle',function(event){
            if(event.currentTarget.isConnected)extrasOpen=event.currentTarget.open;
        });
        host.classList.add('mw-enabled');
        W.loadSprint(paint);
    }
    var introDismissed=false;
    function introKey(){return 'mw-live-intro:'+String(window.userId||'');}
    function publishedIntroSeen(){try{return introDismissed||localStorage.getItem(introKey())==='1';}catch(_){return introDismissed;}}
    function contractMode(){return workspaceMode()==='contracts';}
    function reputationOwner(row){return Object.assign({user_id:row.owner_id,username:row.owner_username,full_name:row.owner_full_name},owner(row));}
    function projectChoices(query, identity){
        if(window.LiveDealUI&&LiveDealUI.readProjects){
            return LiveDealUI.readProjects({target_app_id:query.get('target_app_id'),campaign_id:query.get('campaign_id'),proposer_app_id:query.get('proposer_app_id')}).then(function(rows){return {result:rows};});
        }
        var key=identity+'|'+query.toString(),now=Date.now(),entry=projectChoicesCache.get(key);
        if(entry&&entry.expires>now)return entry.promise;
        var promise=U.api('/live-deal-projects?'+query).catch(function(error){projectChoicesCache.delete(key);throw error;});
        projectChoicesCache.set(key,{expires:now+5000,promise:promise});
        if(projectChoicesCache.size>30)projectChoicesCache.delete(projectChoicesCache.keys().next().value);
        return promise;
    }
    async function openWorkspaceOffer(key, edit, button){
        var row=activeOfferRows.get(key), model=selectedOffers.get(key);
        if(!row||!model||uiRequests.has(key))return;
        var contract=contractMode(), scope=matchScope(), identity=U.auth();
        if(row._kind!=='live'){
            var launch=function(){if(contract&&typeof window.joinBounty==='function')return window.joinBounty(id(row));
                if(typeof window.createMutualOffer==='function')return window.createMutualOffer(id(row),Number(row.owner_id||row.owner_public?.user_id),null,{projectId:projectId,market:true});};
            if(!edit&&model.offer.ready)return launch();
            var sheet=U.sheet(t('mwTerms'),passportHead(row)+closedModes(row)+
                (model.offer.ready?'<button type="button" class="lm-action lm-action-primary" data-mw-legacy-start>'+e(t(contract?'mwTakeContract':'mwPropose'))+'</button>':'')+passportRest(row));
            var action=sheet.querySelector('[data-mw-legacy-start]');
            if(action)action.onclick=function(){U.close(sheet);launch();};
            return;
        }
        if(model.offer.available===false||(!contract&&!scope.length))return U.sheet(t('mwTerms'),passportHead(row)+
            '<p class="lm-caption">'+e(t(!contract&&!scope.length?'lmNoProject':model.offer.disabled_reason==='growth_quota_insufficient'?'growthQuotaLow':'lmUnavailable'))+'</p>'+passportRest(row));
        if(contract){
            if(model.offer.schemaVersion!==6)return window.joinBounty(id(row));
            return LiveContracts.join(model.campaign,model.offer.min_days||model.offer.duration_days,model.offer.max_days||model.offer.duration_days,
                model.offer.allowed_sources||[model.source],function(){LiveMarket.refresh();},model.offer.web_mode,
                {market:true,editing:edit,days:model.days,source:model.source,about:passportHead(row)+passportRest(row),
                 routes:model.candidates.map(function(c){return c.offer;}),filters:{source:view.source,term:view.term}});
        }
        // The feed is an inexpensive projection. Confirm the pair against the
        // same signed options used by the deal editor before advertising it.
        button.disabled=true;uiRequests.add(key);
        var peeked=window.LiveDealUI&&LiveDealUI.peekOptions&&LiveDealUI.peekOptions({market:true,target_app_id:id(row),proposer_app_id:Number((model.candidates.find(function(c){return c.offer===model.offer;})||model.candidates[0]||{}).compatible?.[0]?.project?.id||projectId),campaign_id:model.offer.campaign_id});
        var loadingSheet=U.sheet(t('mwTerms'),passportHead(row)+(peeked?'':('<p role="status" class="lm-caption">'+e(t('lmLoading'))+'</p>')));
        try{
            var ordered=[model.candidates.find(function(c){return c.offer===model.offer;})||{offer:model.offer,compatible:[]}].concat(model.candidates.filter(function(c){return c.offer!==model.offer;}));
            if(edit&&model.offer.kind==='closed_bridge')ordered.sort(function(a,b){return Number(a.offer.kind==='closed_bridge')-Number(b.offer.kind==='closed_bridge');});
            var ownProjects=projectOptions();
            var choicesModel=projectId?MarketWorkspace.recommendation(row,offerRows(row,'mutual'),{view:view,mode:'mutual',projects:ownProjects}):model;
            var unavailableReason, preview;
            for(var candidate of ordered){
                var offer=candidate.offer;
                var query=new URLSearchParams({target_app_id:id(row),campaign_id:offer.campaign_id});
                if(projectId)query.set('proposer_app_id',projectId);
                var response, initialOptions;
                try{
                    var projected=Number(candidate.compatible[0]?.project?.id||projectId||(edit&&scope.find(function(p){return p.phase==='live';})?.id));
                    if(projected){
                        initialOptions=await LiveDealUI.readOptions({market:true,target_app_id:id(row),proposer_app_id:projected,campaign_id:offer.campaign_id});
                        response={result:[{app_id:projected,compatibility:initialOptions.compatibility,reason:initialOptions.compatibility_reason,asymmetry_required:initialOptions.asymmetry_required}]};
                        if(edit&&offer.kind!=='closed_bridge'&&initialOptions.compatibility==='locked'&&!preview)
                            preview={offer, initialOptions, app:projected};
                    }
                    if(!response||(!projectId&&response.result[0].compatibility==='locked')){initialOptions=null;response=await projectChoices(query,identity);}
                }
                catch(error){if(error.status===404||error.status===409){unavailableReason ||= error.message;continue;}throw error;}
                if(identity!==U.auth()||!document.querySelector('#tab-market.active')||!loadingSheet.isConnected)return;
                var choices=(response.result||[]).filter(function(p){return p.compatibility!=='locked'&&scope.some(function(own){return Number(own.id)===Number(p.app_id);});});
                if(edit&&offer.kind==='closed_bridge'&&preview)choices=[];
                if(!choices.length&&preview&&candidate===ordered.at(-1)){
                    offer=preview.offer;initialOptions=preview.initialOptions;choices=[{app_id:preview.app}];
                }
                var preferred=candidate.compatible[0]?.project?.id;
                choices.sort(function(a,b){return Number(a.compatibility==='pro'||a.asymmetry_required)-Number(b.compatibility==='pro'||b.asymmetry_required)||Number(b.app_id===preferred)-Number(a.app_id===preferred);});
                if(!choices.length){unavailableReason ||= response.result?.find(function(p){return p.reason;})?.reason;continue;}
                var result=await LiveDealUI.open({target_app_id:id(row),proposer_app_id:Number(choices[0].app_id),
                    campaign_id:offer.campaign_id,source:offer===model.offer?model.source:view.source,
                    days:offer===model.offer?model.days:view.term&&view.term!=='28+'?Number(view.term):null,
                    mode:offer.instant_install?'instant':'request',market:true,editing:edit,flexible:model.flexible,initialOptions:initialOptions,target_name:row.name,target_icon:row.icon_url||row.passport?.icon_url,about:passportHead(row)+passportRest(row),appProfile:{ownerId:Number(row.owner_id||row.owner_public?.user_id)||0,name:row.name,icon:row.icon_url||row.passport?.icon_url,passport:row.passport||{},package_name:row.package_name,owner:row.owner_public?.username||row.owner_username,ownerName:row.owner_public?.full_name||row.owner_full_name,installs:row.scoring?.installs_total,impressions:row.scoring?.impressions,category:metadata(row),tier:row.scoring&&row.scoring.tier},loadingSheet:loadingSheet,
                    market_projects:ownProjects,market_routes:(choicesModel?.candidates||ordered).map(function(c){return Object.assign({},c.offer,{
                     matching_projects:c.compatible.map(function(pair){return {id:Number(pair.project.id),sources:pair.sources,low:pair.low,high:pair.high};})
                    });}),market_mode_by_campaign:Object.fromEntries(ordered.map(function(c){return [c.offer.campaign_id,c.offer.instant_install?'instant':'request'];}))});
                if(result&&identity===U.auth()){
                    if(window.LiveExchanges)LiveExchanges.load(true);
                    if(window.showToast)showToast(t(result.result?.status==='pending'?'lmSent':'lmCreated'));
                    LiveMarket.refresh();
                    if(typeof window.switchTab==='function')switchTab('tests');
                }
                return;
            }
            if(loadingSheet.isConnected){
                var reasonKey='ldErr_'+unavailableReason, reason=t(reasonKey);
                loadingSheet.querySelector('.lm-sheet-body').innerHTML=passportHead(row)+'<p class="lm-caption">'+e(reason===reasonKey?t('ldNoMirror'):reason)+'</p>'+passportRest(row);
            }
        }catch(error){
            if(identity===U.auth()&&loadingSheet.isConnected)loadingSheet.querySelector('.lm-sheet-body').innerHTML=passportHead(row)+'<p role="alert" class="lm-error">'+e(t(error.status===401||error.status===403?'lxNoPermission':'lmUnavailable'))+'</p>';
        }finally{button.disabled=false;uiRequests.delete(key);}
    }
    document.addEventListener('click',function(event){
        var button=event.target.closest('[data-mw-mode],[data-mw-phase],[data-mw-recruit],[data-mw-mass],[data-mw-rep],[data-mw-terms],[data-mw-confirm],[data-mw-status],[data-mw-new-project],[data-mw-load-guests],[data-mw-more],[data-mw-intro]');
        if(!button)return;
        var d=button.dataset;
        if(d.mwMode){view.section=d.mwMode==='contracts'?'contracts':'all';refreshQuery();return;}
        if(d.mwPhase){phase=d.mwPhase;paint();return;}
        if('mwRecruit' in d){
            var projects=recruitmentProjects(),chosen=projects.find(function(p){return String(p.id)===projectId;});
            if(chosen&&typeof window.openAttractTestersSheet==='function'){window.openAttractTestersSheet(Number(chosen.id),{fromMarket:true});return;}
            var picker=!chosen&&projects.length>1?'<select class="gtw-input" data-mw-recruit-project aria-label="'+e(t('mwForProject'))+'">'+projects.map(function(p){return '<option value="'+e(p.id)+'">'+e(p.name)+'</option>';}).join('')+'</select>':'';
            var sheet=U.sheet(t('mwRecruitTools'),'<div class="mw-recruit-tools"><strong>'+e(t('mwForProject'))+'</strong>'+(picker||((projects[0]&&e(projects[0].name))||''))+
                (projects.length?'<button type="button" class="lm-action" data-mw-mass>'+e(t('mwOpen'))+'</button>':'<small>'+e(t('lmNoProject'))+'</small>')+'</div>');
            sheet.dataset.mwRecruitSheet='1';
            return;
        }
        if('mwMass' in d){
            var projects=recruitmentProjects();
            var sheet=button.closest('[data-mw-recruit-sheet]');
            var selected=sheet?.querySelector('[data-mw-recruit-project]')?.value||
                projects.find(function(p){return String(p.id)===projectId;})?.id||projects[0]?.id;
            if(selected&&typeof window.openAttractTestersSheet==='function'){if(sheet)U.close(sheet);window.openAttractTestersSheet(Number(selected),{fromMarket:true});}
            return;
        }
        if(d.mwRep){var row=activeOfferRows.get(d.mwRep);if(row)MarketWorkspace.showReputation(reputationOwner(row),contribution(row));return;}
        if(d.mwTerms||d.mwConfirm){openWorkspaceOffer(d.mwTerms||d.mwConfirm,!!d.mwTerms,button);return;}
        if(d.mwStatus){
            var statusKeys={auto:['mwAuto','mwAutoHint'],approval:['mwByApproval','mwApprovalHint'],schedule:['mwSchedule','mwScheduleHint'],queue:['mwQueueStatus','ldxQueueNotice']};
            var details=d.mwStatus.split(',').filter(function(key){return statusKeys[key];}).map(function(key){
                var item=statusKeys[key];return '<section class="mw-status-explanation"><strong>'+e(t(item[0]))+'</strong><p>'+e(t(item[1]))+'</p></section>';
            }).join('');
            U.sheet(t('mwStatusTitle'),details,{presentation:'dialog'});return;
        }
        if('mwNewProject' in d){if(typeof window.switchTab==='function')switchTab('projects');if(typeof window.openAddProjectChooser==='function')window.openAddProjectChooser();return;}
        if('mwLoadGuests' in d){showGuests();return;}
        if('mwMore' in d){var shown=Number(root.querySelector('.mw-offer-list header span')?.textContent);if(visibleOffers>=shown)LiveMarket.more();visibleOffers+=pageSize;paint();return;}
        if('mwIntro' in d){introDismissed=true;try{localStorage.setItem(introKey(),'1');}catch(_){}paint();}
    });
    document.addEventListener('change',function(event){if(event.target.hasAttribute('data-mw-project-context')){projectId=event.target.value;visibleOffers=pageSize;recruitOpen=false;paint();root.querySelector('[data-mw-project-context]')?.focus();}});
    function update(node,snapshot) {
        root=node;data=snapshot;
        var who=U.auth();if(actor!==who){actor=who;projectId='';phase='all';recruitOpen=false;extrasOpen=false;introDismissed=false;radarOpen=false;searchOpen=false;condensed=false;catalogInView=false;recTab='all';author={reliability:'',karma:'',contribution:'',activity:''};view={section:'all',search:'',content:'',country:'',reviews:'',instant:false,scenario:false,source:'',term:'',kd:'',league:'',tier:''};}
        var radar=root.querySelector('.lm-radar');
        if(radar){var chosen=(data.radar||[]).find(function(r){return Number(r.app_id)===Number(data.radarId);}),closed=((data.sandbox||{}).own_projects||[]).find(function(p){return Number(p.app_id)===Number(data.radarId);}),capsule=document.createElement('details');capsule.className='mk-radar-capsule';capsule.open=radarOpen;capsule.hidden=true;
            var title=data.radarAll?t('mkAllMine'):chosen?t('lmRadar')+': '+chosen.name:closed?closed.name:t('lmRadar');
            var count=closed?Number(closed.team)||0:0,meta=data.radarAll?t('mkPickProject'):chosen?'Tier '+(chosen.scoring.tier||'—')+' · #'+chosen.rank+' / '+chosen.out_of+' · '+money(chosen.scoring.market_score)+'/1000':closed?t(count<12?'mkTeamMinimum':'mkTeamReserve',{day:closed.day,n:count,left:Math.max(0,(count<12?12:20)-count)}):t('lmNoLiveRadar');
            capsule.innerHTML='<summary><span class="mk-radar-symbol">'+(closed&&!chosen?'🧪':'◎')+'</span><button type="button" data-mk-radar-pick><strong class="notranslate">'+e(title)+'</strong><small>'+e(meta)+'</small></button><span class="mk-radar-next">'+e(chosen&&chosen.next_rank_score!=null?t('mkNextRank',{n:chosen.rank-1,diff:money(chosen.points_to_next_rank)}):'')+'</span>'+CHEV+'</summary>';
            radar.replaceWith(capsule);capsule.appendChild(radar);capsule.addEventListener('toggle',function(){radarOpen=capsule.open;});}
        root.classList.add('mk-enabled');
        var host=document.createElement('div');host.id='market-storefront';root.appendChild(host);paint();
        document.querySelectorAll('[data-market-radar]').forEach(function(b){var r=(data.radar||[]).find(function(row){return Number(row.app_id)===Number(b.dataset.marketRadar);});if(r)b.textContent=t('mkRadarBadge',{tier:r.scoring.tier||'—',rank:r.rank});});
    }
    function paint() {
        if(!root)return;var host=root.querySelector('#market-storefront');if(!host)return;
        var active=document.activeElement,searchFocused=active&&active.hasAttribute('data-mk-search'),cursor=searchFocused?active.selectionStart:null;
        paintWorkspace(host);
        if(searchFocused){var input=host.querySelector('[data-mk-search]');if(input){input.focus({preventScroll:true});if(cursor!=null)try{input.setSelectionRange(cursor,cursor);}catch(_){}}}
    }
    function pulse(){var host=root&&root.querySelector('#market-storefront');if(!host)return;host.classList.remove('is-filtering');void host.offsetWidth;host.classList.add('is-filtering');clearTimeout(pulseTimer);pulseTimer=setTimeout(function(){if(host)host.classList.remove('is-filtering');},220);}
    function refreshQuery(){visibleOffers=pageSize;var pending;if(window.LiveMarket&&LiveMarket.filter)pending=LiveMarket.filter({source:view.source,term:view.term,kd:view.kd,country:view.country,instant:view.instant,reviews:view.reviews==='available',reviewFilter:view.reviews,contracts:view.section==='contracts',offerMode:workspaceMode()==='contracts'?'contract':'mutual',search:view.search,content:view.content,scenario:view.scenario,league:view.league,tier:view.tier,minReliability:author.reliability,minKarma:author.karma,minContribution:author.contribution,ownerActivity:author.activity});paint();pulse();return pending;}
    function passportHead(row) {
        var p=row.passport||{},o=owner(row),fact=[metadata(row),row.scoring&&row.scoring.tier?'Tier '+row.scoring.tier:publishedLive(row)?'Live':t('mkClosedTest')].filter(Boolean).join(' · ');
        return '<section class="mk-passport mk-passport-compact"><div class="mk-passport-heading">'+(/^https:\/\//.test(row.icon_url||'')?'<img src="'+e(row.icon_url)+'" alt="" referrerpolicy="no-referrer">':'')+'<div><strong class="notranslate">'+e(row.name||p.title)+'</strong><div class="mk-passport-owner">'+e(o.username?'@'+o.username:row.owner_username?'@'+row.owner_username:o.full_name||row.owner_full_name||'')+' '+activity(row,false)+botDot(row)+'<span>🛡 '+e(o.reliability_index==null?'—':money(o.reliability_index)+'%')+'</span></div></div></div>'+accessChip(row)+(fact?'<p class="mk-passport-fact">'+e(fact)+'</p>':'')+'</section>';
    }
    function passportRest(row) {
        var p=row.passport||{},url=row.package_name?'https://play.google.com/store/apps/details?id='+encodeURIComponent(row.package_name):null;
        return '<section class="mk-passport">'+contribution(row)+(url?'<a class="lm-action" href="'+e(url)+'" target="_blank" rel="noopener noreferrer">'+e(t('mkOpenPlay'))+' ↗</a>':'')+'<div class="mk-passport-stats"><span>'+e(metadata(row)||t('mkMetadataUnknown'))+'</span><span>'+e(row.scoring?'Tier '+(row.scoring.tier||'—'):t('mkClosedTest'))+'</span><span>'+e(p.rating!=null?U.n(p.rating)+' ★'+(p.ratings!=null?' · '+money(p.ratings):''):t('mkNoStoreRating'))+'</span></div><div class="mk-gallery">'+(p.screenshots_preview||[]).filter(function(src){return /^https:\/\//.test(src);}).map(function(src,index){return '<button type="button" class="mk-shot" data-mk-shot="'+index+'" data-mk-src="'+e(src)+'"><img src="'+e(src)+'" alt="'+e(t('mkStoreScreenshot'))+'" loading="lazy" referrerpolicy="no-referrer"></button>';}).join('')+'</div>'+(p.description?'<details><summary>'+e(t('mkDescription'))+'</summary><p class="mk-description">'+e(p.description)+'</p></details>':'')+'</section>';
    }
    function about(row) { return passportHead(row)+passportRest(row); }
    function closedModes(row){var count=Number(row.mutual_testers_count!=null?row.mutual_testers_count:row.current_testers||0),limit=Number(row.limit_mutual||12)||12,left=Math.max(0,limit-count);return '<section class="mk-deal-modes"><p>'+e(t('mkClosedSlots',{left:left,limit:limit}))+'</p><p>'+e(t('mkClosedFixed'))+'</p></section>';}
    function feedBlock(item,kind){return typeof window.renderFeedCard==='function'?renderFeedCard(item,kind):'';}
    function open(key, focusDeal) {
        var row=allRows().find(function(p){return p._key===key;});if(!row&&key.startsWith('guest:')){
            var guest=array('guestProjects').find(function(item){return 'guest:'+String(item.id||item.package_name)===key;});
            if(guest)row=Object.assign({},guest,{_kind:'guest',_key:key});
        }
        if(!row){if(String(key).indexOf('app:')===0){var missing=Number(String(key).slice(4));if(LiveMarket.open(missing,focusDeal)===false&&LiveMarket.openFromLink)LiveMarket.openFromLink(missing);}return;}
        if(row._kind==='live'||publishedLive(row)){if(LiveMarket.open(id(row),focusDeal)===false&&LiveMarket.openFromLink)LiveMarket.openFromLink(id(row));return;}
        var body=passportHead(row)+(row._kind==='guest'?'':closedModes(row));
        if(row._kind==='guest'&&typeof window.renderGuestProjectCard==='function')body+=renderGuestProjectCard(row);
        else {
            var mutual=row._mutual||(row._kind!=='bounty'?row:null),contract=row._contract||(row._kind==='bounty'?row:null),preferContract=view.section==='contracts'&&contract;
            var mutualKind=(mutual&&mutual._kind)==='mutual-prelaunch'||row._kind==='mutual-prelaunch'?'mutual-prelaunch':'mutual-seeking';
            var first=preferContract?contract:mutual,second=preferContract?mutual:contract,firstKind=preferContract?'bounty':mutualKind,secondKind=preferContract?mutualKind:'bounty';
            if(first)body+=feedBlock(first,firstKind);
            if(second&&second!==first)body+='<h3 class="mk-also">'+e(t(preferContract?'mkAlsoMutual':'mkAlsoContract'))+'</h3>'+feedBlock(second,secondKind);
        }
        body+=passportRest(row);
        var layer=U.sheet(t('mkAbout'),body);
        // Hand off before an original inline handler opens its legacy modal.
        // Keeping the About sheet would cover that modal with a higher z-index.
        layer.addEventListener('click',function(ev){var shot=ev.target.closest('[data-mk-shot]');if(shot&&typeof window.openFeedbackImageSlider==='function'){var urls=Array.from(layer.querySelectorAll('[data-mk-src]')).map(function(node){return node.dataset.mkSrc;});window.feedbackMediaRegistry=window.feedbackMediaRegistry||{};window.feedbackMediaRegistry.market=urls;openFeedbackImageSlider('market',Number(shot.dataset.mkShot)||0);return;}var action=ev.target.closest('.market-card button[onclick]');if(action&&!action.disabled)U.close(layer);},true);
    }
    function show(section){view.section=section;if(section==='live')phase='live';if(section==='sandbox')phase='closed';return refreshQuery();}
    function menus(){return {content:[['','mkAllContent'],['app','mkApps'],['game','mkGames']],source:[['','mkAllSources'],['link','mkSourceChip_link'],['keywords','mkSourceChip_keywords'],['web','mkSourceChip_web']],tier:[['','mkAllLeagues'],[1,'mkT1'],[2,'mkT2'],[3,'mkT3'],[4,'mkT4'],[5,'mkT5']],term:[['','mkAnyTerm'],[7,'mkTermChip_7'],[14,'mkTermChip_14'],[21,'mkTermChip_21'],['28+','mkTermChip_28']],kd:[['','mkKdAny'],['light','mkKdLight'],['standard','mkKdStandard']],activity:[['','mkAll'],['online','mkOnlineNow'],['day','mkSeenDay']],reviews:[['','mkRevAll'],['available','mkRevAvailable'],['not_required','mkRevNotRequired'],['required','mkRevRequired']]};}
    function openTermKd(){var dTerm=view.term,dKd=view.kd,m=menus();var layer=U.sheet(t('mkTermKdTitle'),'<div class="mk-author-group"><p>'+e(t('lmTerm'))+'</p>'+m.term.map(function(v){return '<button type="button" data-mk-tk="term" data-val="'+e(v[0])+'" aria-pressed="'+(String(dTerm)===String(v[0]))+'">'+e(t(v[1]))+'</button>';}).join('')+'</div><div class="mk-author-group"><p>'+e(t('mkKdLoadTitle'))+'</p>'+m.kd.map(function(v){return '<button type="button" data-mk-tk="kd" data-val="'+e(v[0])+'" aria-pressed="'+(String(dKd)===String(v[0]))+'">'+e(t(v[1]))+'</button>';}).join('')+'</div><div class="mk-author-actions"><button type="button" data-mk-tk-reset>'+e(t('mkReset'))+'</button><button type="button" class="lm-action lm-action-primary" data-mk-tk-apply>'+e(t('mkApply'))+'</button></div>');function sync(){layer.querySelectorAll('[data-mk-tk]').forEach(function(b){var cur=b.dataset.mkTk==='term'?dTerm:dKd;b.setAttribute('aria-pressed',String(cur)===String(b.dataset.val));});}layer.addEventListener('click',function(ev){var b=ev.target.closest('[data-mk-tk]');if(b){if(b.dataset.mkTk==='term')dTerm=b.dataset.val;else dKd=b.dataset.val;sync();return;}if(ev.target.closest('[data-mk-tk-reset]')){dTerm='';dKd='';sync();return;}if(ev.target.closest('[data-mk-tk-apply]')){view.term=dTerm;view.kd=dKd;U.close(layer);refreshQuery();}});}
    function openMenu(name){if(name==='termkd')return openTermKd();var options=menus()[name]||[],cur=name==='activity'?author.activity:view[name];var layer=U.sheet(t('mkFilter'+name),'<div class="mk-pick-list">'+options.map(function(v){return '<button type="button" data-mk-choice="'+e(v[0])+'" aria-pressed="'+(String(cur)===String(v[0]))+'">'+e(t(v[1]))+'</button>';}).join('')+'</div>');layer.addEventListener('click',function(ev){var choice=ev.target.closest('[data-mk-choice]');if(!choice)return;if(name==='activity')author.activity=choice.dataset.mkChoice;else view[name]=choice.dataset.mkChoice;U.close(layer);refreshQuery();});}
    function counted(next,dView){var saved=author,savedView=Object.assign({},view);author=next;Object.assign(view,dView);var total=allRows().filter(function(p){return !dormant(p);}).length;author=saved;Object.assign(view,savedView);return total;}
    function openAuthor(){var draft=Object.assign({},author),dView={tier:view.tier,content:view.content,term:view.term,kd:view.kd,source:view.source,reviews:view.reviews,country:view.country,scenario:view.scenario,instant:view.instant,league:view.league},m=menus();function group(key,label,options,inView){return '<div class="mk-author-group"><p>'+e(label)+'</p>'+options.map(function(v){var cur=inView?dView[key]:draft[key];if(key==='scenario'||key==='instant')cur=cur?'on':'';return '<button type="button" data-mk-author-choice="'+(inView?'v:'+key:key)+'" data-mk-value="'+e(v[0])+'" aria-pressed="'+(String(cur)===String(v[0]))+'">'+e(t(v[1]))+'</button>';}).join('')+'</div>';}var flags=[['','mwAny'],['on','mwOnly']];var layer=U.sheet(t('mwFilters'),
        '<h3>'+e(t('mwParticipation'))+'</h3>'+group('source',t('mkFiltersource'),m.source,true)+group('term',t('mkTermKdTitle'),m.term,true)+group('kd',t('mkKdLoadTitle'),m.kd,true)+group('scenario',t('mkScenariosChip'),flags,true)+group('reviews',t('rvFilter'),m.reviews,true)+group('instant',t('mwAuto'),flags,true)+
        '<h3>'+e(t('mwPartner'))+'</h3>'+group('activity',t('mkActivityFilter'),m.activity)+group('reliability',t('mkReliability'),[['','mkAny'],['70','mkRel70'],['85','mkRel85'],['95','mkRel95']])+group('karma',t('mkKarmaFilter'),[['','mkAnyKarma'],['50','mkKarma50'],['100','mkKarma100'],['250','mkKarma250']])+group('contribution',t('mkContributionFilter'),[['','mkAnyContribution'],['25','mkContrib25'],['100','mkContrib100']])+
        '<h3>'+e(t('mwApplication'))+'</h3><button type="button" class="lm-action" data-mw-filter-geo>'+e(t('lmGeo')+(dView.country?' · '+dView.country:''))+'</button>'+group('content',t('mkFiltercontent'),m.content,true)+group('tier',t('mkFiltertier'),m.tier,true)+group('league',t('mkAllLeagues'),[['','mkAll'],['leaders','mkLeaders'],['flow','mkFlow'],['start','mkStart']],true)+'<p class="lm-caption">'+e(t('mkAuthorHint'))+'</p><div class="mk-author-actions"><button type="button" data-mk-author-reset>'+e(t('mkReset'))+'</button><button type="button" class="lm-action lm-action-primary" data-mk-author-apply>'+e(t('mkShowCount',{n:counted(draft,dView)}))+'</button></div>');function paintApply(){layer.querySelectorAll('[data-mk-author-choice]').forEach(function(node){var k=node.dataset.mkAuthorChoice,cur=k.indexOf('v:')===0?dView[k.slice(2)]:draft[k];if(k==='v:scenario'||k==='v:instant')cur=cur?'on':'';node.setAttribute('aria-pressed',String(cur)===String(node.dataset.mkValue));});var apply=layer.querySelector('[data-mk-author-apply]');if(apply)apply.textContent=t('mkShowCount',{n:counted(draft,dView)});};layer.addEventListener('click',function(ev){if(ev.target.closest('[data-mw-filter-geo]')&&window.ShowcaseGeo){ShowcaseGeo.openPicker({value:dView.country,titleKey:'lmGeo',anyKey:'lmAll',onChoose:function(v){dView.country=v||'';layer.querySelector('[data-mw-filter-geo]').textContent=t('lmGeo')+(v?' · '+v:'');paintApply();}});return;}var choice=ev.target.closest('[data-mk-author-choice]');if(choice){var k=choice.dataset.mkAuthorChoice;if(k.indexOf('v:')===0)dView[k.slice(2)]=k==='v:scenario'||k==='v:instant'?choice.dataset.mkValue==='on':choice.dataset.mkValue;else draft[k]=choice.dataset.mkValue;paintApply();return;}if(ev.target.closest('[data-mk-author-reset]')){draft={reliability:'',karma:'',contribution:'',activity:''};dView={tier:'',content:'',term:'',kd:'',source:'',reviews:'',country:'',scenario:false,instant:false,league:''};layer.querySelector('[data-mw-filter-geo]').textContent=t('lmGeo');paintApply();return;}if(ev.target.closest('[data-mk-author-apply]')){author=draft;Object.assign(view,dView);U.close(layer);refreshQuery();}});}
    function recCardsHtml(){return '<div class="mk-rec-cards">'+[['🔗','mkRecCard1Title','mkRecInfo1'],['🔥','mkRecCard2Title','mkRecInfo2'],['🛡️','mkRecCard3Title','mkRecInfo3']].map(function(c){return '<article class="mk-rec-card"><span>'+c[0]+'</span><div><strong>'+e(t(c[1]))+'</strong><p>'+e(t(c[2]))+'</p></div></article>';}).join('')+'</div>';}
    function openRecInfo(){U.sheet(t('mkRecInfoTitle'),recCardsHtml());}
    function openGuide(){
        function item(target,titleKey,descKey,extra){return '<div class="mk-guide-item"><button type="button" class="mk-guide-jump" data-mk-guide-go="'+target+'"><div><strong>'+e(t(titleKey))+'</strong><p>'+e(t(descKey))+'</p></div><span>'+e(t('mkGuideJump'))+' ›</span></button>'+(extra||'')+'</div>';}
        var layer=U.sheet(t('mkGuideTitle'),'<section class="mk-guide-block"><h3>'+e(t('mkFloor1Title'))+'</h3>'+item('recommended','mkGuideRecTitle','mkGuideRecDesc','<details class="mk-guide-details"><summary>'+e(t('mkGuideHowRec'))+' ▾</summary>'+recCardsHtml()+'</details>')+item('contracts','mkGuideContractsTitle','mkGuideContractsDesc')+item('guests','mkGuideGuestsTitle','mkGuideGuestsDesc')+'</section><section class="mk-guide-block"><h3>'+e(t('mkFloor2Title'))+'</h3>'+item('sandbox','mkSandbox','mkGuideClosedDesc')+item('live','mkGuideLiveTitle','mkGuideLiveDesc','<details class="mk-guide-details"><summary>'+e(t('mkGuideMetricsSpoil'))+' ▾</summary><p>'+e(t('mkPulseExplain'))+'</p><p>'+e(t('mkScoreExplain'))+'</p></details>')+item('inactive','mkGuideInactiveTitle','mkGuideInactiveDesc')+item('active-tests','mkGuideActiveTitle','mkGuideActiveDesc')+'</section>');
        layer.addEventListener('click',function(ev){var go=ev.target.closest('[data-mk-guide-go]');if(!go)return;var target=go.dataset.mkGuideGo;U.close(layer);if(target==='inactive'){var det=document.querySelector('.mk-inactive');if(det){det.open=true;det.scrollIntoView({block:'start',behavior:'smooth'});}return;}if(target==='active-tests'){var act=document.getElementById('showcase-active-tests');if(act){var extras=act.closest('.mw-secondary');if(extras)extras.open=true;act.classList.add('active');act.scrollIntoView({block:'start',behavior:'smooth'});}return;}if(view.section!=='all'){show(target);return;}var shelfNode=document.querySelector(target==='live'?'.mk-live-leagues':'[data-mk-shelf="'+target+'"]');if(shelfNode)shelfNode.scrollIntoView({block:'start',behavior:'smooth'});else show(target);});
    }
    function openPicker(){var items=myProjects();U.sheet(t('mkPickProject'),'<div class="mk-pick-list">'+items.map(function(p){var on=!!(data&&!data.radarAll&&Number(data.radarId)===Number(p.id));return '<button type="button" data-mk-pick="'+e(p.id)+'" aria-pressed="'+on+'"><strong class="notranslate">'+(p.phase==='live'?'🚀 ':'🧪 ')+e(p.name)+'</strong><small>'+e(p.phase==='live'?t('mkLiveShort',{tier:p.tier||'—',score:money(p.score)}):t('mkClosedDay',{day:p.day||'—'}))+'</small></button>';}).join('')+'<button type="button" data-mk-pick="all" aria-pressed="'+(!!(data&&data.radarAll))+'"><strong>🌐 '+e(t('mkAllMine'))+'</strong></button></div>');}
    document.addEventListener('click',function(ev){var pick=ev.target.closest('[data-mk-radar-pick]');if(!pick)return;ev.preventDefault();ev.stopPropagation();openPicker();},true);
    document.addEventListener('click',function(ev){var bot=ev.target.closest('[data-mk-bot]');if(bot){ev.preventDefault();ev.stopPropagation();if(window.showToast)showToast(t('marketBotUnreachableHint'),6000);return;}var issue=ev.target.closest('[data-mk-access]');if(issue){ev.preventDefault();ev.stopPropagation();if(typeof window.openMarketAccessIssue==='function')openMarketAccessIssue(Number(issue.dataset.app||0),issue.dataset.own==='1',issue.dataset.user||'',issue.dataset.mode||'google_group',ev);return;}var clear=ev.target.closest('[data-mk-clear]');if(clear){ev.preventDefault();ev.stopPropagation();var k=clear.dataset.mkClear;if(k==='termkd'){view.term='';view.kd='';}else if(k.indexOf('author:')===0)author[k.slice(7)]='';else if(k==='instant'||k==='scenario')view[k]=false;else view[k]='';refreshQuery();return;}var b=ev.target.closest('[data-mk-section],[data-mk-all],[data-mk-toggle],[data-mk-league],[data-mk-league-all],[data-mk-geo],[data-mk-project],[data-market-radar],[data-mk-more],[data-mk-inactive],[data-mk-inactive-more],[data-mk-menu],[data-mk-author],[data-mk-pick],[data-mk-search-toggle],[data-mk-suitable],[data-mk-rec-tab],[data-mk-rec-info],[data-mk-clear-all],[data-mk-clear-refines],[data-mk-guide]');if(!b)return;
        if(b.hasAttribute('data-mk-guide'))return openGuide();
        if(b.hasAttribute('data-mk-clear-refines')){view.content='';view.tier='';author.reliability='';author.karma='';author.contribution='';refreshQuery();return;}
        if(b.hasAttribute('data-mk-clear-all')){view.content='';view.country='';view.reviews='';view.instant=false;view.scenario=false;view.source='';view.term='';view.kd='';view.tier='';view.league='';author={reliability:'',karma:'',contribution:'',activity:''};refreshQuery();return;}
        if(b.hasAttribute('data-mk-rec-info'))return openRecInfo();
        if(b.hasAttribute('data-mk-rec-tab')){recTab=b.dataset.mkRecTab;paint();pulse();return;}
        if(b.hasAttribute('data-mk-inactive-more')){LiveMarket.loadDormant(true);return;}
        if(b.hasAttribute('data-mk-inactive')){inactiveFilter=b.dataset.mkInactive;inactiveOpen=true;paint();return;}
        if(b.hasAttribute('data-market-radar')){ev.preventDefault();LiveMarket.openRadar(Number(b.dataset.marketRadar));return;}
        if(b.hasAttribute('data-mk-project'))return open(b.dataset.mkProject,!!ev.target.closest('[data-mk-mutual]'));
        if(b.hasAttribute('data-mk-section'))return show(b.dataset.mkSection);
        if(b.hasAttribute('data-mk-all'))return show(b.dataset.mkAll);
        if(b.hasAttribute('data-mk-more'))return LiveMarket.more();
        if(b.hasAttribute('data-mk-league-all')){view.section='live';view.league='';view.tier=b.dataset.mkLeagueAll;refreshQuery();return;}
        if(b.hasAttribute('data-mk-league')){view.league=b.dataset.mkLeague;refreshQuery();return;}
        if(b.hasAttribute('data-mk-toggle')){view[b.dataset.mkToggle]=!view[b.dataset.mkToggle];refreshQuery();return;}
        if(b.hasAttribute('data-mk-geo')&&window.ShowcaseGeo)ShowcaseGeo.openPicker({value:view.country,titleKey:'lmGeo',anyKey:'lmAll',onChoose:function(code){view.country=code||'';refreshQuery();}});
        if(b.hasAttribute('data-mk-menu'))return openMenu(b.dataset.mkMenu);
        if(b.hasAttribute('data-mk-author'))return openAuthor();
        if(b.hasAttribute('data-mk-pick')){LiveMarket.selectPriority(b.dataset.mkPick);var sheet=b.closest('.lm-sheet-overlay');if(sheet)U.close(sheet);return;}
        if(b.hasAttribute('data-mk-search-toggle')){searchOpen=!searchOpen;if(!searchOpen&&view.search){view.search='';clearTimeout(searchTimer);refreshQuery();}else paint();if(searchOpen)root.querySelector('[data-mk-search]')?.focus();else root.querySelector('[data-mk-search-toggle]')?.focus();return;}
        if(b.hasAttribute('data-mk-suitable')){view.section='recommended';refreshQuery();var shelf=document.querySelector('[data-mk-shelf="recommended"]');if(shelf)shelf.scrollIntoView({block:'start',behavior:'smooth'});}
    });
    document.addEventListener('focusout',function(ev){if(!ev.target.hasAttribute||!ev.target.hasAttribute('data-mk-search')||ev.target.value)return;searchOpen=false;var host=document.getElementById('market-storefront');if(host)host.classList.toggle('is-search-open',!!view.search||view.section==='sandbox'||view.section==='live'||catalogInView);});
    var watchers=[];
    function watch(){watchers.forEach(function(obs){obs.disconnect();});watchers=[];if(!window.IntersectionObserver)return;var host=document.getElementById('market-storefront');if(!host)return;var top=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--smart-top-height'))||0;var cap=document.querySelector('#live-market-slot .mk-radar-capsule');if(cap){var capObs=new IntersectionObserver(function(entries){var en=entries[0];var next=en.boundingClientRect.top<top+1;if(next===condensed)return;condensed=next;host.classList.toggle('is-condensed',condensed);},{root:null,rootMargin:'-'+(Math.max(0,top))+'px 0px 0px 0px',threshold:[0,1]});capObs.observe(cap);watchers.push(capObs);}var div=host.querySelector('[data-mk-catalog-divider]');if(div){var divObs=new IntersectionObserver(function(entries){var en=entries[0];var inCat=en.boundingClientRect.top<=innerHeight*0.45;if(inCat===catalogInView)return;catalogInView=inCat;host.classList.toggle('is-catalog',inCat||view.section==='sandbox'||view.section==='live'||!!author.activity);host.classList.toggle('is-search-open',searchOpen||!!view.search||view.section==='sandbox'||view.section==='live'||catalogInView);},{root:null,rootMargin:'0px 0px -55% 0px',threshold:[0,1]});divObs.observe(div);watchers.push(divObs);}}
    document.addEventListener('toggle',function(ev){if(ev.target.classList&&ev.target.classList.contains('mk-inactive')){inactiveOpen=ev.target.open;if(inactiveOpen&&window.LiveMarket)LiveMarket.loadDormant(false);}},true);
    document.addEventListener('input',function(ev){if(ev.target.hasAttribute('data-mk-search')){view.search=ev.target.value;clearTimeout(searchTimer);searchTimer=setTimeout(refreshQuery,300);}});
    document.addEventListener('change',function(ev){if(ev.target.dataset&&ev.target.dataset.mkFilter){view[ev.target.dataset.mkFilter]=ev.target.value;refreshQuery();}});
    document.addEventListener('DOMContentLoaded',function(){var sources=document.getElementById('live-market-legacy');if(sources){var observer=new MutationObserver(function(){if(frame)return;frame=requestAnimationFrame(function(){frame=0;paint();});});observer.observe(sources,{childList:true,subtree:true});}});
    function openRadar(){
        var scope=projectOptions(), current=data&&!data.radarAll&&data.radarId, layer=U.sheet(t('lmRadar'),
            '<label class="mw-project"><span>'+e(t('mkPickProject'))+'</span><select data-mw-radar-context><option value="all">'+e(t('mkAllMine'))+'</option>'+
            scope.map(function(p){return '<option value="'+e(p.id)+'"'+(Number(current)===Number(p.id)?' selected':'')+'>'+e(p.name)+'</option>';}).join('')+
            '</select></label><div data-mw-radar-body>'+LiveMarket.radarHtml()+'</div>');
        layer.addEventListener('change',function(event){if(!event.target.matches('[data-mw-radar-context]'))return;current=event.target.value;LiveMarket.selectPriority(current);layer.querySelector('[data-mw-radar-body]').innerHTML=LiveMarket.radarHtml();});
        layer.addEventListener('click',function(event){
            var tier=event.target.closest('[data-lm-tier],[data-lm-tier-show]');
            if(tier){if(tier.dataset.lmTierShow){U.close(layer);switchTab('market');selectTier(tier.dataset.lmTierShow);refreshQuery();}
            else {LiveMarket.expandTier(Number(tier.dataset.lmTier));layer.querySelector('[data-mw-radar-body]').innerHTML=LiveMarket.radarHtml();}return;}
            if(event.target.closest('[data-mk-suitable]')){U.close(layer);switchTab('market');showForProject(current);}
        });
    }
    function selectTier(tier){view.section='live';phase='live';view.league='';view.tier=String(tier||'');}
    function showForProject(id){projectId=Number(id)>0?String(id):'';phase='all';view.section='all';return refreshQuery();}
    async function showGuests(){
        if(guestLoading)return;
        var sheet=U.sheet(t('mkGuestsChip'),'<p role="status">'+e(t('lmLoading'))+'</p>');
        guestLoading=true;
        try{
            if(typeof window.loadGuestApps==='function')await window.loadGuestApps();
            if(!sheet.isConnected)return;
            var guests=array('guestProjects').map(function(row){return Object.assign({},row,{_key:'guest:'+String(row.id||row.package_name)});});
            var demo=!guests.length&&location.hostname==='devtest-frontend-git-phase-2front-slav-miran-s-projects.vercel.app';
            sheet.querySelector('.lm-sheet-body').innerHTML=guests.length?guests.map(guestCard).join(''):
                demo?'<p>'+e(t('mwGuestDemo'))+'</p>'+['Orbit Notes','Pocket Garden','Trail Planner'].map(function(name){
                    return '<article class="mk-guest-card"><strong>'+e(name)+'</strong></article>';
                }).join(''):'<p>'+e(t(window._guestProjectsLoadError?'lmError':'mwGuestEmpty'))+'</p>';
        }catch(_){
            if(sheet.isConnected)sheet.querySelector('.lm-sheet-body').textContent=t('lmError');
        }finally{guestLoading=false;}
    }
    function catalogue(){
        var identity=U.auth(), offset=0, pending=false, rows=new Map();
        var sheet=U.sheet(t('mwCatalogue'),'<div class="mw-community-links"><button type="button" data-mw-catalogue-radar>'+e(t('lmRadar'))+' ›</button></div>'+
            '<div class="mw-catalogue-list" data-mw-catalogue-list></div><p class="lm-caption" data-mw-catalogue-status role="status"></p><button type="button" class="lm-action" data-mw-catalogue-more hidden>'+e(t('lmMore'))+'</button>');
        var list=sheet.querySelector('[data-mw-catalogue-list]'), status=sheet.querySelector('[data-mw-catalogue-status]'), more=sheet.querySelector('[data-mw-catalogue-more]');
        function add(items){
            items.forEach(function(row){
                if(id(row)&&!row.showcase_read_only&&row._kind!=='isolated')rows.set(id(row),row);
            });
            var groups=new Map([1,2,3,4,5,'live','closed'].map(function(group){return [group,[]];}));
            rows.forEach(function(row){
                var tier=Number(row.scoring?.tier);
                groups.get(groups.has(tier)?tier:publishedLive(row)?'live':'closed').push(row);
            });
            list.innerHTML=Array.from(groups).filter(function(group){return group[1].length;}).map(function(group){
                var key=group[0], title=typeof key==='number'?t('lmTier',{n:key}):t(key==='live'?'mwCatalogueCalibrating':'mkClosedTest');
                return '<section class="mw-catalogue-group"><h3>'+e(title)+'</h3>'+group[1].map(function(row){
                    var name=row.name||t('lmProject'),icon=row.icon_url||row.passport?.icon_url;
                    return '<button type="button" class="lm-action mw-catalogue-app" data-mw-catalogue-app="'+id(row)+'"><span class="mw-app-icon">'+
                        (/^https:\/\//i.test(icon||'')?'<img src="'+e(icon)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':e(name.slice(0,1)))+
                        '</span><strong class="notranslate">'+e(name)+'</strong><span aria-hidden="true">›</span></button>';
                }).join('')+'</section>';
            }).join('');
        }
        async function load(){
            if(pending)return;pending=true;more.disabled=true;status.textContent=t('lmLoading');
            try{
                var response=await U.api('/live-market/catalogue?limit=30&offset='+offset);
                if(!sheet.isConnected||identity!==U.auth())return;
                add(response.rows||[]);offset+=30;more.hidden=!response.has_more;more.textContent=t('lmMore');status.textContent=rows.size?'':t('mkNoResults');
            }catch(error){
                if(!sheet.isConnected||identity!==U.auth())return;
                status.textContent=t(error.status===404?'mwPhaseApiMissing':'mwLoadError');
                more.hidden=false;more.textContent=t('mwCatalogueRetry');
            }
            finally{pending=false;more.disabled=false;}
        }
        sheet.addEventListener('click',function(event){
            if(event.target.closest('[data-mw-catalogue-more]'))return load();
            if(event.target.closest('[data-mw-catalogue-radar]'))return LiveMarket.openRadar();
            var app=event.target.closest('[data-mw-catalogue-app]');
            if(app){var row=rows.get(Number(app.dataset.mwCatalogueApp));if(row)U.sheet(t('mwPassport'),about(row));}
        });
        load();
    }
    document.addEventListener('click',function(event){
        if(event.target.closest('[data-mw-community-sprint]')&&typeof window.showContributionInfo==='function')window.showContributionInfo({tab:'current'});
        if(event.target.closest('[data-mw-community-catalogue]'))catalogue();
    });
    window.MarketStorefront={update:update,about:about,passportHead:passportHead,passportRest:passportRest,
        contractsFirst:contractMode,projectContext:function(){return projectId||null;},show:show,showGuests:showGuests,showForProject:showForProject,selectTier:selectTier,openRadar:openRadar};
})();
