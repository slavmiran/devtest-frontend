/* Presentation only: negotiation and validation remain in LiveDealUI and SQL. */
(function(){
 'use strict';var U=LiveMarketUI,t=U.t,e=U.e;
 function src(s,mode){if(s==='web'&&mode)return t(mode==='web_brand'?'growthWebBrand':'growthWebCustom');return t({link:'lcwLink',web:'lcwWeb',keywords:'lcwKeywords'}[s]);}
 function hasScenario(opt,value){
  return !!(opt&&opt.activity&&opt.activity.enabled&&(!opt.scenario_sources||opt.scenario_sources.includes(value.source))
   &&value.days>=Number(opt.activity.open_day||1)+(Number(opt.activity.iterations_count||1)-1)*Number(opt.activity.iterations_interval_days||1));
 }
 function dayControls(value,low,high,side,expanded,preferred){
  const detail=' data-ld-term="'+e(side)+'"';
  if(low===high)return '<strong>D'+e(value)+'</strong>';
  const controls=[7,14,21,28].filter(function(day){return day>=low&&day<=high;}).map(function(day){
   return '<button type="button" class="meta-chip'+(day===preferred?' mw-preferred-day':'')+'" data-ld-preset-day="'+e(side)+'" data-value="'+day+'" aria-pressed="'+(day===value)+'"'+(day===preferred?' title="'+e(t('mwOwnerPreference'))+'"':'')+'>D'+day+'</button>';
  }).join('');
  return '<div class="lcw-chips">'+controls+'</div><details class="mw-other-term"'+detail+(expanded?' open':'')+'><summary>'+e(t('mwOtherDays'))+'</summary>'+
   '<div class="mw-day-inputs"><input type="range" min="'+low+'" max="'+high+'" value="'+value+'" data-ld-range="'+e(side)+'" aria-label="'+e(t('mwOtherDays'))+'">'+
   '<input class="gtw-input" type="number" inputmode="numeric" min="'+low+'" max="'+high+'" value="'+value+'" data-ld-day="'+e(side)+'" aria-label="'+e(t('ldPreferredDays'))+'"></div></details>';
 }
 function calendar(opt,days){
  if(!opt)return [];
  var r=opt.retention||{};
  return ['count','interval'].includes(r.checkpoint_mode)?LiveCampaignDraft.checkpoints(days,r.checkpoint_count,r.checkpoint_mode==='interval'?r.checkpoint_interval:null):
   Array.from(new Set((opt.control_days||r.checkpoints||[1]).filter(function(d){return Number(d)<days;}).concat([days]))).sort(function(a,b){return a-b;});
 }
 function taskSummary(opt,value,name,side,shared,sideKey) {
  if(!opt||!value.days)return '';
  const mode=value.review_mode||opt.review_mode||'off';
  const reports=calendar(opt,value.days);
  const resolvedSide=sideKey||(side==='ldYourTask'?'target':'proposer');
  const scenarioActive=hasScenario(opt,value);
  const scTitle=opt.activity?.title||opt.name||t('mwScenario');
  const scSteps=(opt.activity?.steps||[]).length;
  const scBonus=Number(opt.activity?.owner_bonus_bust||0);
  const imp=opt.impression;
  let reviewRow='';
  if(imp&&imp.mode&&imp.mode!=='off'){
   const impBonus=Number(imp.bonus||0);
   const impVal=imp.mode==='mutual'?t('mwReviewCommentMutual'):(impBonus>0?t('mwReviewCommentBonus',{n:impBonus}):t('mwReviewCommentOptional'));
   reviewRow='<li class="mw-step-item"><span class="mw-step-idx">4</span><div><small>'+e(t('mwStepReview'))+'</small><b>'+e(impVal)+'</b></div></li>';
  }else if(mode!=='off'&&opt.market_phase!=='live'){
   reviewRow='<li class="mw-step-item"><span class="mw-step-idx">4</span><div><small>'+e(t('ldxReview'))+'</small><b>'+e(t('ldReview_'+mode))+'</b></div></li>';
  }
  const scStepNum=3;
  const scenarioRow=scenarioActive
   ?'<li class="mw-step-item"><span class="mw-step-idx">'+scStepNum+'</span><div><small>'+e(t('mwStepScenario'))+'</small><b>'+e(scTitle+(scSteps?' · '+scSteps:''))+(scBonus>0?' · +'+scBonus+' $BUST':'')+'</b></div>'+
    '<button type="button" class="mw-step-view" data-mw-view="'+e(resolvedSide)+'">'+e(t('mwScenarioViewSteps'))+' ›</button></li>'
   :'';
  const daysStr=window.MarketWorkspace?MarketWorkspace.dayLabel(value.days):t('mwDays',{n:value.days});
  const cpNodes=reports.map(function(day){return '<b>D'+day+'</b>';}).join('');
  return '<section class="ld-track-summary mw-side-task"><header><h4>'+e(t(side))+'</h4><strong class="notranslate">'+e(name||opt.name||t('lmProject'))+'</strong></header>'+
   '<ol class="mw-step-route">'+
   '<li class="mw-step-item"><span class="mw-step-idx">1</span><div><small>'+e(t('mwStepInstall'))+'</small><b>'+e(src(value.source,opt.web_mode))+'</b></div></li>'+
   '<li class="mw-step-item"><span class="mw-step-idx">2</span><div class="mw-step-hold"><small>'+e(t('mwStepHold'))+'</small><b>'+e(daysStr)+'</b><div class="mw-report-days mw-report-inline">'+cpNodes+'</div></div></li>'+
   scenarioRow+
   reviewRow+
   '</ol></section>';
 }
 function track(side,opt,value,label,pro,ours,selected,termState,routeChoices){
  if(!opt)return '<section class="ldx-track"><p class="lm-warning">'+e(t('ldNoMirror'))+'</p></section>';var mode=value.review_mode||opt.review_mode||'off',cp=calendar(opt,value.days);
  var routeSelector=routeChoices&&routeChoices.length>1?routePicker(routeChoices,opt.campaign_id):'';
  if(termState&&!pro){
   var low=Number(opt.min_days),high=Number(opt.max_days),methods=Array.from(new Set((opt.sources||[]).concat(
    (routeChoices||[]).filter(function(route){return route.available!==false;}).flatMap(function(route){return route.sources||[];})
   )));
   var methodOptions=methods.length===1?'<strong>'+e(src(methods[0],opt.web_mode))+'</strong>':
    '<div class="mw-install-options">'+methods.map(function(method){return '<button type="button" data-ld-source="'+e(side)+'" data-value="'+e(method)+'" role="radio" aria-checked="'+(method===value.source)+'"><span aria-hidden="true"></span>'+e(src(method,opt.web_mode))+'</button>';}).join('')+'</div>';
   var durationControls=low===high?'<strong>'+e(window.MarketWorkspace?MarketWorkspace.dayLabel(value.days):t('mwDays',{n:value.days}))+'</strong>':
    '<div class="mw-range-caption"><span>'+e(t('ldTrackRange',{min:low,max:high}))+'</span><b>'+e(window.MarketWorkspace?MarketWorkspace.dayLabel(value.days):t('mwDays',{n:value.days}))+'</b></div>'+
    '<div class="mw-day-inputs"><input type="range" min="'+low+'" max="'+high+'" value="'+value.days+'" data-ld-range="'+e(side)+'" aria-label="'+e(t('mwDurationLabel'))+'">'+
    '<input class="gtw-input" type="number" inputmode="numeric" min="'+low+'" max="'+high+'" value="'+value.days+'" data-ld-day="'+e(side)+'" aria-label="'+e(t('mwDurationLabel'))+'"></div>';
   return '<section class="ldx-track mw-simple-track"><section class="ldx-step"><h4>'+e(t('mwInstallMethod'))+'</h4>'+methodOptions+
    (value.source==='keywords'&&opt.keywords?.length?'<details class="ldx-keywords"><summary>'+e(t('ldxKeywords',{n:opt.keywords.length}))+'</summary>'+opt.keywords.map(function(k){return '<div><span>'+e(k.keyword)+'</span><small>'+e(t(k.installs?'ldxKeywordCount':'ldxNew',{n:k.installs||0}))+'</small></div>';}).join('')+'</details>':'')+
    '</section><section class="ldx-step"><h4>'+e(t('mwScenario'))+'</h4>'+(routeSelector||(hasScenario(opt,value)?LiveRouteUI.scenario(opt.activity,opt.campaign_id):'<small>'+e(t('lrNoScenario'))+'</small>'))+
    '</section><section class="ldx-step"><h4>'+e(t('mwDurationLabel'))+'</h4>'+durationControls+
    '</section><section class="ldx-step"><div class="mw-report-days"><span>'+e(t('mwReportsLabel'))+'</span><div data-mw-report-track="'+e(side)+'">'+cp.map(function(d){return '<b>D'+d+'</b>';}).join('')+'</div></div></section>'+
    (opt.market_phase==='live'?'': '<section class="ldx-step"><h4>'+e(t('ldxReview'))+'</h4><p>'+e(t('ldReview_'+mode))+'</p></section>')+
    (window.ProjectFeedback?ProjectFeedback.badge(opt.impression):'')+'</section>';
  }
  var duration='<section class="ldx-step"><h4>'+e(t(termState?'mwDurationLabel':'ldxRetention'))+'</h4>'+
   (Number(opt.min_days)!==Number(opt.max_days)?'<small>'+e(t('ldTrackRange',{min:opt.min_days,max:opt.max_days}))+'</small>':'')+
   dayControls(value.days,Number(opt.min_days),Number(opt.max_days),side,termState?termState[side]:true,Number(opt.preferred?.days))+
   '<div class="mw-report-days"><span>'+e(t('mwReportsLabel'))+'</span><div data-mw-report-track="'+side+'">'+cp.map(function(d){return '<b>D'+d+'</b>';}).join('')+'</div></div></section>';
  var heading='<h3>'+e(t(label))+'</h3>'+(opt.country?'<small>🌍 '+e(opt.country)+'</small>':'');
  var install='<section class="ldx-step"><h4>'+e(t(termState?'mwInstallMethod':'ldxSource'))+'</h4><div class="lcw-chips">'+(opt.sources||[]).map(function(s){return '<button type="button" class="meta-chip" data-ld-source="'+side+'" data-value="'+s+'" aria-pressed="'+(s===value.source)+'">'+e(src(s,opt.web_mode))+'</button>';}).join('')+'</div>'+(value.source==='keywords'?'<details class="ldx-keywords"><summary>'+e(t('ldxKeywords',{n:(opt.keywords||[]).length}))+'</summary>'+(opt.keywords||[]).map(function(k){return '<div><span>'+e(k.keyword)+'</span><small>'+e(t(k.installs?'ldxKeywordCount':'ldxNew',{n:k.installs||0}))+'</small></div>';}).join('')+'</details>':'')+'</section>';
  var scenario='<section class="ldx-step"><h4>'+e(t(termState?'mwScenario':'ldxScenario'))+'</h4>'+(side==='proposer'?campaigns(ours,selected):'')+(routeSelector||(hasScenario(opt,value)?LiveRouteUI.scenario(opt.activity,opt.campaign_id):'<small>'+e(t('lrNoScenario'))+'</small>'))+'</section>';
  var feedback=window.ProjectFeedback?ProjectFeedback.badge(opt.impression):'';
  if(opt.market_phase!=='live'&&opt.review_mode&&opt.review_mode!=='off')feedback+='<section class="ldx-step"><h4>'+e(t('ldxReview'))+'</h4><p>'+e(t('ldReview_'+mode))+(mode==='off'?'':' · '+e(t('rvDay',{n:Math.min(value.days,opt.review_unlock_day||7)}))+(opt.bonus_bust?' · +'+opt.bonus_bust+' $BUST':''))+'</p>'+(pro&&opt.review_mode==='voluntary'?'<div class="lcw-chips">'+['off','voluntary','required'].map(function(m){return '<button type="button" class="meta-chip" data-ld-review="'+side+'" data-value="'+m+'" aria-pressed="'+(m===mode)+'">'+e(t('ldReview_'+m))+'</button>';}).join('')+'</div>':'')+'</section>';
  var rows=[heading,duration,install,scenario,feedback];
  return '<section class="ldx-track">'+(pro?rows.map(function(row,index){
   return '<div data-ld-compare-row="'+index+'" data-ld-compare-side="'+side+'">'+row+'</div>';
  }).join(''):rows.join(''))+'</section>';
 }
 function campaigns(ours,selected){return '<div class="lcw-chips">'+ours.map(function(c,i){return '<button type="button" class="meta-chip" data-ld-campaign="'+i+'" aria-pressed="'+(selected===c)+'"'+(c.available===false?' disabled':'')+'>'+e(c.activity&&c.activity.enabled?c.activity.title||c.name||t('lrScenario'):t('lrNoScenario'))+'</button>';}).join('')+'</div>';}
 function priorityCard(c,preferred){
  if(!preferred)return '';var active=Number(preferred.campaign_id)===Number(c.target.campaign_id),low=c.target.min_days||14,high=c.target.max_days||low,r=c.target.retention||{},cp=r.checkpoint_mode==='count'||r.checkpoint_mode==='interval'?LiveCampaignDraft.checkpoints(c.target.preferred&&c.target.preferred.days||14,r.checkpoint_count,r.checkpoint_mode==='interval'?r.checkpoint_interval:null):c.target.control_days||r.checkpoints||[1,14];
  var detail=active?[src((c.target.preferred&&c.target.preferred.source)||c.target.sources&&c.target.sources[0]||'link'),'D'+(low===high?low:low+'–'+high),'📸 '+cp.length+' '+t('lrCheckpointsShort'),(c.target.activity&&c.target.activity.enabled?t('lrScenario'):''),(c.target.review_mode&&c.target.review_mode!=='off'?t('ldReview_'+c.target.review_mode):'')].filter(Boolean).join(' · '):(preferred.name||'D14');
  return '<section class="ldx-priority-card"><div><strong>⭐ '+e(t('mkOwnerPreferredRoute'))+': '+e(preferred.name||detail)+'</strong><small>'+e(detail)+'</small></div><button type="button" class="ldx-priority" data-ld-route="'+preferred.campaign_id+'" aria-pressed="'+active+'">'+e(t(active?'mkRouteSelected':'mkChooseOwnerRoute'))+'</button></section>';
 }
 function shortSrc(s){return t({link:'mwLink',keywords:'mwKeywords',web:'mwWeb'}[s]||'mwLink');}
 function icon(name,size){
  if(window.MarketWorkspace&&MarketWorkspace.icon){
   var mapped={list:'scenario',user:'profile'}[name]||name;
   return MarketWorkspace.icon(mapped,size||16);
  }
  var paths={
   link:'<path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.2 1.2"/><path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.2-1.2"/>',
   search:'<circle cx="11" cy="11" r="6"/><path d="m20 20-3.5-3.5"/>',
   globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
   list:'<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
   app:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/>',
   layers:'<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
   wallet:'<path d="M3 7a2 2 0 0 1 2-2h12v14H5a2 2 0 0 1-2-2Z"/><path d="M17 9h3a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-3a2 2 0 0 1 0-6Z"/>',
   star:'<path d="m12 3 2.4 5.4L20 9.2l-4 3.8.9 5.8L12 16.2 7.1 18.8 8 13 4 9.2l5.6-.8Z"/>',
   bolt:'<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
   clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6l4 2"/>',
   user:'<circle cx="12" cy="8" r="3"/><path d="M5 19a7 7 0 0 1 14 0"/>',
   info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 8h.01"/>',
   refresh:'<path d="M21 12a9 9 0 1 1-3.2-6.8"/><path d="M21 3v6h-6"/>'
  };
  var s=size||16;
  return '<svg viewBox="0 0 24 24" width="'+s+'" height="'+s+'" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||'')+'</svg>';
 }
 function marketBoard(s){
  const c=s.cfg, target=c.target, peer=s.selected;
  const doLabel=t('ldDealDo'), returnLabel=t('ldDealReturn');
  const proTag='<em class="mwx-pro-tag">PRO</em>';
  const header=(title,extras='')=>'<header><span>'+e(title)+'</span>'+extras+'</header>';
  const part=(side,name,contents)=>'<div class="mwx-part" data-mwx-side="'+side+'">'+
   (name?'<p class="mwx-part-label">'+e(name)+'</p>':'')+contents+'</div>';
  const targetRoutes=(c.target_routes||[]).filter((route)=>route.available!==false);
  const ownRoutes=s.ours.filter((route)=>route.available!==false);
  const union=(routes)=>Array.from(new Set(routes.flatMap((route)=>route.sources||[])));
  function sourcesRow(side,route,value,routes){
   if(!route)return '';
   const allowed=union([route,...routes]);
   const methods=['link','keywords','web'].filter((method)=>allowed.includes(method));
   const keywords=value.source==='keywords'||value.source==='web';
   const search=keywords?'<button type="button" class="mwx-chip" data-mw-keys="'+side+'">'+icon(value.source==='keywords'?'search':'globe',14)+
    '<em>'+e(value.source==='keywords'?t('ldDealKeywordsTitle')+' · '+(route.keywords||[]).length:t(route.web_mode==='web_brand'?'growthWebBrand':'growthWebCustom').replace(/^[^\p{L}\p{N}]+/u,''))+'</em></button>':'';
   const constrainedSources=side==='target'&&!s.pro&&(s.unavailableSources||[]).length>0;
   const constraintNote=constrainedSources?'<small class="mw-fixed-term is-constrained">'+e(t('mwSourcesConstrainedByOwn'))+
    (c.pro_available?' <button type="button" class="mw-inline-pro-link" data-mwx-pro-term>PRO</button>':'')+'</small>':'';
   if(methods.length<=1)return '<div class="mwx-inline-fixed"><b>'+e(shortSrc(value.source))+'</b>'+search+'</div>'+constraintNote;
   return '<div class="mwx-sources" data-method-count="'+methods.length+'" role="group" aria-label="'+e(t('mwInstallMethod'))+'">'+methods.map((method)=>{
    const needsPro=!s.pro&&s.proSources?.includes(method);
    const unavailable=!s.pro&&s.unavailableSources?.includes(method);
    return '<button type="button" data-ld-source="'+side+'" data-value="'+e(method)+'" role="radio" aria-checked="'+(method===value.source)+'"'+(unavailable?' disabled title="'+e(t('lmUnavailable'))+'"':'')+'>'+
     icon(method==='keywords'?'search':method==='web'?'globe':'link',16)+'<span>'+e(shortSrc(method))+'</span>'+(needsPro?proTag:'')+'</button>';
   }).join('')+'</div>'+(search?'<div class="mwx-search-detail">'+search+'</div>':'')+constraintNote;
  }
  const install='<section class="mwx-card mwx-install">'+header(t('ldDealInstall'),s.pro?proTag:'')+
   part('target',s.pro?doLabel:'',sourcesRow('target',target,s.target,targetRoutes))+
   (s.pro?part('proposer',returnLabel,sourcesRow('proposer',peer,s.peer,ownRoutes)):'')+'</section>';
  function scene(side,route,routes,label){
   const chooser=side==='target'?'data-ld-route-select':'data-ld-campaign-select';
   const name=(item)=>item?.activity?.enabled?(item.activity.title||item.name||t('mwScenario'))+
    (item.activity.steps?.length?' · '+item.activity.steps.length:''):t('lrNoScenario');
   const currentLabel=(route?name(route)+(route.proOnly?' · PRO':''):t('lrNoScenario'));
   const picker=routes.length>1?'<div class="mwx-picker-wrap">'+
    '<select class="mwx-sr-select" '+chooser+' aria-label="'+e(label)+'">'+routes.map((item)=>
    '<option value="'+e(item.campaign_id||0)+'"'+(item.campaign_id===route?.campaign_id?' selected':'')+'>'+e(name(item)+(item.proOnly?' · PRO':''))+'</option>'
    ).join('')+'</select>'+
    '<button type="button" class="mwx-picker-btn" data-mw-route-picker="'+side+'"><span>'+e(currentLabel)+'</span>'+icon('chevronDown',14)+'</button></div>':
    '<b>'+e(name(route))+'</b>';
   const ownerBonus=Number(route?.activity?.owner_bonus_bust)||0;
   const reward=ownerBonus>0?'<button type="button" class="mwx-scenario-bonus" data-mw-scenario-bonus="'+side+'">+'+e(ownerBonus)+' $BUST</button>':'';
   const view=route?.activity?.enabled?'<button type="button" class="mwx-icon" data-mw-view="'+side+'" aria-label="'+e(t('mwScenario'))+'">'+icon('list',15)+'</button>':'<span></span>';
   return '<div class="mwx-scene-row"><div class="mwx-line"><span>'+e(label)+'</span>'+picker+view+'</div>'+reward+'</div>';
  }
  const targetScenes=targetRoutes.map((route)=>({...route,proOnly:s.proTargetRoutes?.includes(Number(route.campaign_id))}));
  const ownScenes=ownRoutes.map((route)=>({...route,proOnly:s.proPeerRoutes?.includes(Number(route.campaign_id))}));
  const scenesAvailable=[target,peer,...targetScenes,...ownScenes].some((route)=>route?.activity?.enabled);
  const scenes='<section class="mwx-card mwx-scenes">'+header(t('ldDealScenarios'),s.pro?proTag:'')+
   (scenesAvailable?scene('target',target,targetScenes,doLabel)+scene('proposer',peer,ownScenes,returnLabel):
    '<b>'+e(t('ldDealNoScenarios'))+'</b>')+
   (s.scenePay&&s.scenePay!==t('ldDealPayNone')?'<div class="mwx-scene-cost"><span>'+e(s.sceneFromBonus?t('ldSceneFromBonus'):t('mwEconScenario'))+
    '</span><b class="mwx-pay '+(String(s.scenePay).startsWith('+')?'is-in':'is-out')+'">'+e(s.scenePay)+'</b></div>':'')+'</section>';
  const daysLabel=(days)=>window.MarketWorkspace?MarketWorkspace.dayLabel(days):t('mwDays',{n:days});
  const timelineHtml=(side,route,days)=>'<div class="mw-timeline" data-mw-report-track="'+side+'">'+calendar(route,days).map((d)=>'<span class="mw-tl-node">D'+d+'</span>').join('')+'</div>';
  function retentionRow(side,route,value,label,extraReports=''){
   if(!route)return '';
   const low=Number(route.min_days), high=Number(route.max_days);
   const presets=low<high?[7,14,21,28].filter((d)=>d>=low&&d<=high):[];
   const stepper=low<high?'<div class="mw-day-stepper">' +
    '<button type="button" class="mw-step-btn" data-ld-delta="'+side+'" data-value="-1" aria-label="−1" '+(value.days<=low?'disabled':'')+'>−</button>' +
    '<button type="button" class="mw-step-btn" data-ld-delta="'+side+'" data-value="1" aria-label="+1" '+(value.days>=high?'disabled':'')+'>+</button></div>':'';
   const presetRow=presets.length?'<div class="mw-day-presets">'+presets.map((d)=>
    '<button type="button" data-ld-preset-day="'+side+'" data-value="'+d+'" aria-pressed="'+(d===value.days)+'">D'+d+'</button>').join('')+'</div>':'';
   const rawT=side==='target'?s.rawTarget:null;
   const constrainedByOwn=!s.pro&&rawT&&Number(rawT.max_days)>Number(rawT.min_days)&&(low>Number(rawT.min_days)||high<Number(rawT.max_days));
   const fixedCopy=constrainedByOwn
    ? '<small class="mw-fixed-term is-constrained">'+e(t('mwConstrainedByOwn',{n:value.days,min:rawT.min_days,max:rawT.max_days}))+
      (c.pro_available?' <button type="button" class="mw-inline-pro-link" data-mwx-pro-term>PRO</button>':'')+'</small>'
    : '<small class="mw-fixed-term">'+e(t('mwFixedByCampaign',{n:value.days}))+'</small>';
   return part(side,label,'<div class="mwx-days-head"><strong class="mwx-days" data-mw-day-edit="'+side+'">'+e(daysLabel(value.days))+'</strong>'+stepper+'</div>'+
    presetRow+
    (low<high?'<input type="range" min="'+low+'" max="'+high+'" value="'+value.days+'" data-ld-range="'+side+'" aria-label="'+e(t('ldDealRetention')+' · '+(label||t('mwCommonTerms')))+'">'+
     '<div class="mwx-bounds"><span>'+e(daysLabel(low))+'</span><span>'+e(daysLabel(high))+'</span></div>':
     fixedCopy)+
    timelineHtml(side,route,value.days)+extraReports);
  }
  const separateReports=peer&&String(calendar(target,s.target.days))!==String(calendar(peer,s.peer.days));
  const retain='<section class="mwx-card mwx-retain">'+header(t('ldDealRetention'),s.pro?proTag:
    s.proTerm?'<button type="button" class="mwx-pro-tag" data-mwx-pro-term>PRO</button>':'')+
   retentionRow('target',target,s.target,s.pro?doLabel:'',!s.pro&&separateReports?'<small class="mw-muted-label">'+e(returnLabel)+'</small>'+timelineHtml('proposer',peer,s.peer.days):'')+
   (s.pro?retentionRow('proposer',peer,s.peer,returnLabel):'')+'</section>';
  const asymDiffs=[];
  if(s.pro&&target&&peer){
   if(s.target.days!==s.peer.days)asymDiffs.push(t('mwAsymTerm',{a:s.target.days,b:s.peer.days}));
   if(s.target.source!==s.peer.source)asymDiffs.push(t('mwAsymSource',{a:shortSrc(s.target.source),b:shortSrc(s.peer.source)}));
   const cTarget=calendar(target,s.target.days).length, cPeer=calendar(peer,s.peer.days).length;
   if(cTarget!==cPeer)asymDiffs.push(t('mwAsymKd',{a:cTarget,b:cPeer}));
   if(Boolean(target.activity?.enabled)!==Boolean(peer.activity?.enabled)||(target.activity?.title||'')!==(peer.activity?.title||''))asymDiffs.push(t('mwAsymScenario'));
  }
  const asymBox=asymDiffs.length?'<div class="mwx-asym-banner"><strong>'+e(t('mwAsymmetryTitle'))+'</strong><div class="mwx-asym-tags">'+asymDiffs.map((x)=>'<span>'+e(x)+'</span>').join('')+'</div><small>'+e(t('mwAsymmetryHint'))+'</small></div>':'';
  const payment=s.pro?'<section class="mwx-card mwx-payment">'+header(t('ldDealExtraPay'),
   '<button type="button" class="mwx-pro-tag" data-mwx-pay-info aria-label="'+e(t('ldDealEconomyTitle'))+'">PRO '+icon('info',13)+'</button>')+
   asymBox+
   '<div class="mwx-segs mwx-pay-segs" role="group" aria-label="'+e(t('ldBalancing'))+'">'+[['none',t('ldDealPayNone')],['offer',t('ldDealPayOffer')],['request',t('ldDealPayRequest')]].map(([mode,label])=>
    '<button type="button" data-mwx-pay="'+mode+'" aria-pressed="'+(mode===s.pay)+'">'+e(label)+'</button>').join('')+'</div>'+
   (s.pay!=='none'?'<label class="mwx-pay-value"><span>'+e(t('ldDealPayAmount'))+'</span><input type="number" min="1" max="500" value="'+s.bonus+'" data-ld-bonus aria-label="$BUST"><b>$BUST</b></label>':'')+'</section>':'';
  const econStrip=s.econ?'<div class="mw-econ-strip" data-mw-econ-strip>' +
   '<div class="mw-econ-box"><small>'+e(t('mwEconReward'))+'</small><b class="is-in" data-mw-econ-reward>'+e(s.econ.reward)+'</b></div>' +
   '<div class="mw-econ-box"><small>'+e(t('mwEconReserve'))+'</small><b class="is-out" data-mw-econ-reserve>'+e(s.econ.reserve)+'</b></div>' +
   '<div class="mw-econ-box"><small>'+e(t('mwEconScenario'))+'</small><b data-mw-econ-scene>'+e(s.econ.scenario)+'</b></div></div>':'';
  const switcher=c.pro_available?'<div class="mwx-segs mwx-mode" role="group" aria-label="'+e(t('ldDealProTitle'))+'">'+
   '<button type="button" data-mwx-mode="symmetric" aria-pressed="'+!s.pro+'">'+e(t('ldDealModeSym'))+'</button>'+
   '<button type="button" data-mwx-mode="pro" aria-pressed="'+s.pro+'">'+icon('bolt',14)+e(t('ldDealModePro'))+'</button></div>':'';
  return switcher+(s.needsPro?'<p class="mwx-mode-note">'+e(t('ldDealProNeeded'))+'</p>':'')+
   econStrip+install+scenes+retain+payment;
 }
 function html(s){if(s.market)return marketBoard(s);var c=s.cfg,p=(window.myProjects||[]).find(function(p){return Number(p.id||p.app_id)===Number(c.actor_target_owner?s.options.target_app_id:s.options.proposer_app_id);}),preferred=(c.target_routes||[]).find(function(r){return r.route_priority;})||(c.target&&c.target.route_priority?{campaign_id:c.target.campaign_id,name:c.target.name,route_priority:true}:null),left=c.actor_target_owner?'proposer':'target';
  return (s.market?'':priorityCard(c,preferred)+'<button type="button" class="ldx-own" data-ld-own'+(s.options.offer?' disabled':'')+'><span><small>'+e(t('ldxOwnProject'))+'</small><strong>'+e(p&&p.name||c.proposer_name||t('lmProject'))+'</strong><small>'+e(t(c.compatibility==='locked'?'ldxStatus_locked':c.queue_expected?'ldxQueued':s.pro?'ldxProCompatible':'ldxCompatible'))+'</small></span><span aria-hidden="true">⌄</span></button>')+(!s.market&&c.queue_expected?'<aside class="lcp-note">'+e(t('ldxQueueNotice'))+'</aside>':'')+(!s.market&&(c.target_routes||[]).length>1?'<div class="gtw-label">'+e(t('ldxTargetRoute'))+routePicker(c.target_routes,c.target.campaign_id)+'</div>':'')+(s.market&&!c.pro_available?'':'<button type="button" class="pc-project-param ld-pro" role="switch" aria-checked="'+s.pro+'" data-ld-pro'+(!c.pro_available?' disabled':'')+'>'+e(t(c.pro_available?'ldxPro':'ldProLocked'))+'</button>')+(s.pro?'<div class="ldx-columns">'+(left==='target'?track('target',c.target,s.target,'ldYourTask',true,s.ours,s.selected,s.termState,s.market?c.target_routes:null)+track('proposer',s.selected,s.peer,'ldPartnerTask',true,s.ours,s.selected,s.termState):track('proposer',s.selected,s.peer,'ldYourTask',true,s.ours,s.selected,s.termState)+track('target',c.target,s.target,'ldPartnerTask',true,s.ours,s.selected,s.termState,s.market?c.target_routes:null))+'</div><section class="ldx-balance"><h4>'+e(t('ldBalancing'))+'</h4><select class="gtw-input" data-ld-pay>'+['none','offer','request'].map(function(k){return '<option value="'+k+'"'+(s.pay===k?' selected':'')+'>'+e(t('ldxPay_'+k))+'</option>';}).join('')+'</select>'+(s.pay!=='none'?'<input class="gtw-input" type="number" min="1" max="500" value="'+s.bonus+'" data-ld-bonus aria-label="$BUST">':'')+'</section>':track('target',c.target,s.target,'ldxShared',false,s.ours,s.selected,s.termState,s.market?c.target_routes:null)+'<section class="ldx-step"><h4>'+e(t('ldxReturnScenario'))+'</h4>'+campaigns(s.ours,s.selected,s.termState)+(hasScenario(s.selected,s.peer)?LiveRouteUI.scenario(s.selected.activity,s.selected.campaign_id):'')+'<small>'+e(t(c.target_phase!=='live'||c.proposer_phase!=='live'?'ldPhase1Exception':'ldMirrorHint'))+'</small></section>');
 }
 function routePicker(routes,current){
  var selected=routes.find(function(route){return Number(route.campaign_id)===Number(current);});
  var active=selected?.activity||{},steps=active.steps||[];
  return '<div class="mw-route-options"><div class="mwx-picker-wrap"><select class="mwx-sr-select" data-ld-route-select aria-label="'+e(t('mwScenario'))+'">'+routes.map(function(route){
   var active=Number(route.campaign_id)===Number(current),activity=route.activity||{},steps=activity.steps||[];
   var title=activity.enabled?activity.title||route.name||t('mwScenario'):t('lrNoScenario');
   var cost=activity.enabled&&window.LiveScenarioEditor?LiveScenarioEditor.cost(activity).total:0;
   var facts=activity.enabled?[steps.length?t('mwSteps',{n:steps.length}):'',activity.proof_mode==='video'?t('mwVideo'):t('mwStepProof'),steps.filter(s=>s.question).length?t('mwQuestions',{n:steps.filter(s=>s.question).length}):'',
    'D'+Number(activity.open_day||1),cost?'+'+cost+' $BUST':''].filter(Boolean).join(' · '):
    [route.min_days&&route.max_days?(route.min_days===route.max_days?'D'+route.min_days:'D'+route.min_days+'–'+route.max_days):'',
     (route.sources||[]).map(function(source){return src(source);}).join(', ')].filter(Boolean).join(' · ');
   return '<option value="'+Number(route.campaign_id)+'"'+(active?' selected':'')+(route.available===false?' disabled':'')+'>'+e(title+(facts?' · '+facts:''))+'</option>';
  }).join('')+'</select><button type="button" class="mwx-picker-btn" data-mw-route-picker="target"><span>'+e(active.enabled?(active.title||selected?.name||t('mwScenario')):t('lrNoScenario'))+'</span>'+icon('chevronDown',14)+'</button></div>'+(active.enabled&&steps.length?LiveRouteUI.scenario(active,selected.campaign_id):'')+'</div>';
 }
 function proInfoDialog(proAvailable,proReason,tier){
  var body=proAvailable?t('mwProExplainActive'):(proReason==='phase1_closed'?t('mwProExplainLockedClosed'):t('mwProExplainLockedTier',{tier:tier?'Tier '+tier:'Tier 4–5'}));
  U.sheet(t('mwProExplainTitle'),'<div class="mwx-dialog-card"><p class="mwx-dialog-lead">'+e(body)+'</p></div>',{presentation:'dialog',className:'mwx-app-sheet'});
 }
 function ownProjectRowHtml(p,opts){
  var pid=Number(p.id||p.app_id),on=!!opts.selected,locked=!!opts.locked,isLive=p.phase==='live';
  var iconUrl=p.icon||p.icon_url,W=window.MarketWorkspace;
  var thumb=/^https:\/\//i.test(iconUrl||'')?'<img src="'+e(iconUrl)+'" alt="" referrerpolicy="no-referrer">':(W?W.icon('app',17):icon('app',17));
  var subParts=[isLive?(p.tier?'Live · Tier '+p.tier:t('mwPublished')):t('mkClosedTest')];
  if(p.isPriority)subParts.push(t('mwPriorityTag'));
  if(opts.subExtra)subParts.push(opts.subExtra);
  var proChip=p.pro_available===true?'<span role="button" tabindex="0" class="mw-pro-pill" data-mw-pro-info="1" data-pro-reason="'+e(p.pro_reason||'tier3_plus')+'" data-pro-tier="'+e(p.tier||'')+'" aria-label="'+e(t('mwProExplainTitle'))+'"><span>PRO</span>'+icon('info',12)+'</span>':'';
  var check=on?'<span class="mwx-own-check">'+(W?W.icon('checkCircle',16):'✓')+'</span>':'';
  var right='<span class="mwx-own-right">'+proChip+check+(opts.whyBtn||'')+'</span>';
  if(locked){
   return '<div class="ldx-own mwx-own-card is-locked"><span class="mwx-own-thumb">'+thumb+'</span><span class="mwx-own-meta"><strong class="notranslate">'+e(p.name)+'</strong><small>'+e(subParts.join(' · '))+'</small></span>'+right+'</div>';
  }
  return '<button type="button" class="ldx-own mwx-own-card'+(on?' is-current':'')+'" data-ld-pick="'+pid+'"><span class="mwx-own-thumb">'+thumb+'</span><span class="mwx-own-meta"><strong class="notranslate">'+e(p.name)+'</strong><small>'+e(subParts.join(' · '))+'</small></span>'+right+'</button>';
 }
 async function choose(options,onChoose){var who=U.auth(),known=window.LiveDealUI&&LiveDealUI.peekProjects&&LiveDealUI.peekProjects(options),sheet=U.sheet(t('ldxOwnProject'),known?'':('<p>'+e(t('lmLoading'))+'</p>'),{className:'mwx-app-sheet'});try{var rows=known||await LiveDealUI.readProjects(options);if(!sheet.isConnected||who!==U.auth())return;var priority=Number(options.priority_app_id)||0,reasons=[];rows=rows.slice().sort(function(a,b){return (Number(b.app_id)===priority)-(Number(a.app_id)===priority);});sheet.querySelector('.lm-sheet-body').innerHTML='<div class="mk-pick-list">'+rows.map(function(p){var locked=p.compatibility==='locked',reason=p.reason?(t('ldErr_'+p.reason)===('ldErr_'+p.reason)?t('lmUnavailable'):t('ldErr_'+p.reason)):'',why=reason?reasons.push(reason)-1:-1,current=!locked&&Number(p.app_id)===priority;return ownProjectRowHtml({...p,isPriority:false},{selected:current,locked:locked,subExtra:t('ldxStatus_'+(locked?'locked':(p.compatibility||'compatible'))),whyBtn:locked&&why>=0?'<span role="button" tabindex="0" class="meta-chip" data-ld-why="'+why+'">'+e(t('mkWhy'))+'</span>':''});}).join('')+'</div>';sheet.addEventListener('click',function(ev){var pro=ev.target.closest('[data-mw-pro-info]');if(pro){ev.preventDefault();ev.stopPropagation();proInfoDialog(pro.dataset.mwProInfo==='1',pro.dataset.proReason,pro.dataset.proTier);return;}var why=ev.target.closest('[data-ld-why]');if(why){ev.preventDefault();ev.stopPropagation();U.sheet(t('mkWhy'),'<div class="mwx-dialog-card"><p class="mwx-dialog-lead">'+e(reasons[Number(why.dataset.ldWhy)]||'')+'</p></div>',{presentation:'dialog',className:'mwx-app-sheet'});return;}var b=ev.target.closest('[data-ld-pick]');if(!b||b.disabled)return;U.close(sheet);onChoose(Number(b.dataset.ldPick));});}catch(error){var stale=error&&(error.status===404||error.status===409||/not_accepting|conflict|campaign/.test(String(error.message||'')));if(stale){window.dispatchEvent(new CustomEvent('live-offers:stale',{detail:{appId:options.target_app_id}}));if(sheet.isConnected)U.close(sheet);return;}if(sheet.isConnected)sheet.querySelector('.lm-sheet-body').textContent=t(error&&(error.status===401||error.status===403)?'lxNoPermission':'lmUnavailable');}}
 function chooseMarketProject(options,onChoose){
  var current=Number(options.proposer_app_id);
  var layer=U.sheet(t('ldxOwnProject'),'<div class="mk-pick-list">'+options.market_projects.map(function(project){
   return ownProjectRowHtml(project,{selected:Number(project.id)===current});
  }).join('')+'</div>',{className:'mwx-app-sheet'});
  layer.addEventListener('click',function(event){
   var pro=event.target.closest('[data-mw-pro-info]');
   if(pro){event.preventDefault();event.stopPropagation();proInfoDialog(pro.dataset.mwProInfo==='1',pro.dataset.proReason,pro.dataset.proTier);return;}
   var button=event.target.closest('[data-ld-pick]');
   if(button){U.close(layer);onChoose(Number(button.dataset.ldPick));}
  });
 }
 window.LiveDealForm={track,html,marketBoard,choose,chooseMarketProject,proInfoDialog,dayControls,taskSummary,calendar,routePicker,icon};
})();
