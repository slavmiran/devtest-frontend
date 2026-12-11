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
 function taskSummary(opt,value,name,side,shared) {
  if(!opt||!value.days)return '';
  const mode=value.review_mode||opt.review_mode||'off';
  const daily=opt.market_phase==='live'?'mwLiveDaily':'mwDaily';
  const reports=calendar(opt,value.days);
  return '<section class="ld-track-summary mw-side-task"><header><h4>'+e(t(side))+'</h4><strong class="notranslate">'+e(name||opt.name||t('lmProject'))+'</strong></header>'+
   (shared?'':'<dl class="mw-task-facts"><div><dt>'+e(t('mwDurationLabel'))+'</dt><dd>'+e(window.MarketWorkspace?MarketWorkspace.dayLabel(value.days):t('mwDays',{n:value.days}))+'</dd></div>'+
   '<div><dt>'+e(t('mwInstallMethod'))+'</dt><dd>'+e(src(value.source,opt.web_mode))+'</dd></div></dl>')+
   '<div class="mw-report-days"><span>'+e(t('mwReportsLabel'))+'</span><div>'+reports.map(function(day){return '<b>D'+day+'</b>';}).join('')+'</div></div>'+
   (opt.market_phase?'<small>'+e(t(daily))+'</small>':'')+
   (hasScenario(opt,value)?LiveRouteUI.scenario(opt.activity,opt.campaign_id):'')+
   (mode!=='off'&&opt.market_phase!=='live'?'<small>'+e(t('ldReview_'+mode))+'</small>':'')+(window.ProjectFeedback?ProjectFeedback.badge(opt.impression):'')+'</section>';
 }
 function track(side,opt,value,label,pro,ours,selected,termState,routeChoices){
  if(!opt)return '<p class="lm-warning">'+e(t('ldNoMirror'))+'</p>';var mode=value.review_mode||opt.review_mode||'off',cp=calendar(opt,value.days);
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
  return '<section class="ldx-track"><h3>'+e(t(label))+'</h3>'+(window.ProjectFeedback?ProjectFeedback.badge(opt.impression):'')+(opt.country?'<small>🌍 '+e(opt.country)+'</small>':'')+duration+'<section class="ldx-step"><h4>'+e(t(termState?'mwInstallMethod':'ldxSource'))+'</h4><div class="lcw-chips">'+(opt.sources||[]).map(function(s){return '<button type="button" class="meta-chip" data-ld-source="'+side+'" data-value="'+s+'" aria-pressed="'+(s===value.source)+'">'+e(src(s,opt.web_mode))+'</button>';}).join('')+'</div>'+(value.source==='keywords'?'<details class="ldx-keywords"><summary>'+e(t('ldxKeywords',{n:(opt.keywords||[]).length}))+'</summary>'+(opt.keywords||[]).map(function(k){return '<div><span>'+e(k.keyword)+'</span><small>'+e(t(k.installs?'ldxKeywordCount':'ldxNew',{n:k.installs||0}))+'</small></div>';}).join('')+'</details>':'')+'</section><section class="ldx-step"><h4>'+e(t(termState?'mwScenario':'ldxScenario'))+'</h4>'+(side==='proposer'?campaigns(ours,selected):'')+(routeSelector||(hasScenario(opt,value)?LiveRouteUI.scenario(opt.activity,opt.campaign_id):'<small>'+e(t('lrNoScenario'))+'</small>'))+'</section><section class="ldx-step"><h4>'+e(t('ldxReview'))+'</h4><p>'+e(t('ldReview_'+mode))+(mode==='off'?'':' · '+e(t('rvDay',{n:Math.min(value.days,opt.review_unlock_day||7)}))+(opt.bonus_bust?' · +'+opt.bonus_bust+' $BUST':''))+'</p>'+(pro&&opt.review_mode==='voluntary'?'<div class="lcw-chips">'+['off','voluntary','required'].map(function(m){return '<button type="button" class="meta-chip" data-ld-review="'+side+'" data-value="'+m+'" aria-pressed="'+(m===mode)+'">'+e(t('ldReview_'+m))+'</button>';}).join('')+'</div>':'')+'</section></section>';
 }
 function campaigns(ours,selected){return '<div class="lcw-chips">'+ours.map(function(c,i){return '<button type="button" class="meta-chip" data-ld-campaign="'+i+'" aria-pressed="'+(selected===c)+'"'+(c.available===false?' disabled':'')+'>'+e(c.activity&&c.activity.enabled?c.activity.title||c.name||t('lrScenario'):t('lrNoScenario'))+'</button>';}).join('')+'</div>';}
 function priorityCard(c,preferred){
  if(!preferred)return '';var active=Number(preferred.campaign_id)===Number(c.target.campaign_id),low=c.target.min_days||14,high=c.target.max_days||low,r=c.target.retention||{},cp=r.checkpoint_mode==='count'||r.checkpoint_mode==='interval'?LiveCampaignDraft.checkpoints(c.target.preferred&&c.target.preferred.days||14,r.checkpoint_count,r.checkpoint_mode==='interval'?r.checkpoint_interval:null):c.target.control_days||r.checkpoints||[1,14];
  var detail=active?[src((c.target.preferred&&c.target.preferred.source)||c.target.sources&&c.target.sources[0]||'link'),'D'+(low===high?low:low+'–'+high),'📸 '+cp.length+' '+t('lrCheckpointsShort'),(c.target.activity&&c.target.activity.enabled?t('lrScenario'):''),(c.target.review_mode&&c.target.review_mode!=='off'?t('ldReview_'+c.target.review_mode):'')].filter(Boolean).join(' · '):(preferred.name||'D14');
  return '<section class="ldx-priority-card"><div><strong>⭐ '+e(t('mkOwnerPreferredRoute'))+': '+e(preferred.name||detail)+'</strong><small>'+e(detail)+'</small></div><button type="button" class="ldx-priority" data-ld-route="'+preferred.campaign_id+'" aria-pressed="'+active+'">'+e(t(active?'mkRouteSelected':'mkChooseOwnerRoute'))+'</button></section>';
 }
 function html(s){var c=s.cfg,p=(window.myProjects||[]).find(function(p){return Number(p.id||p.app_id)===Number(c.actor_target_owner?s.options.target_app_id:s.options.proposer_app_id);}),preferred=(c.target_routes||[]).find(function(r){return r.route_priority;})||(c.target&&c.target.route_priority?{campaign_id:c.target.campaign_id,name:c.target.name,route_priority:true}:null),left=c.actor_target_owner?'proposer':'target';
  return (s.market?'':priorityCard(c,preferred)+'<button type="button" class="ldx-own" data-ld-own'+(s.options.offer?' disabled':'')+'><span><small>'+e(t('ldxOwnProject'))+'</small><strong>'+e(p&&p.name||c.proposer_name||t('lmProject'))+'</strong><small>'+e(t(c.compatibility==='locked'?'ldxStatus_locked':c.queue_expected?'ldxQueued':s.pro?'ldxProCompatible':'ldxCompatible'))+'</small></span><span aria-hidden="true">⌄</span></button>')+(!s.market&&c.queue_expected?'<aside class="lcp-note">'+e(t('ldxQueueNotice'))+'</aside>':'')+(!s.market&&(c.target_routes||[]).length>1?'<div class="gtw-label">'+e(t('ldxTargetRoute'))+routePicker(c.target_routes,c.target.campaign_id)+'</div>':'')+(s.market&&!c.pro_available?'':'<button type="button" class="pc-project-param ld-pro" role="switch" aria-checked="'+s.pro+'" data-ld-pro'+(!c.pro_available?' disabled':'')+'>'+e(t(c.pro_available?'ldxPro':'ldProLocked'))+'</button>')+(s.pro?'<div class="ldx-columns">'+(left==='target'?track('target',c.target,s.target,'ldYourTask',true,s.ours,s.selected,s.termState,left==='target'&&s.market?c.target_routes:null)+track('proposer',s.selected,s.peer,'ldPartnerTask',true,s.ours,s.selected,s.termState):track('proposer',s.selected,s.peer,'ldYourTask',true,s.ours,s.selected,s.termState)+track('target',c.target,s.target,'ldPartnerTask',true,s.ours,s.selected,s.termState,s.market?c.target_routes:null))+'</div><section class="ldx-balance"><h4>'+e(t('ldBalancing'))+'</h4><select class="gtw-input" data-ld-pay>'+['none','offer','request'].map(function(k){return '<option value="'+k+'"'+(s.pay===k?' selected':'')+'>'+e(t('ldxPay_'+k))+'</option>';}).join('')+'</select>'+(s.pay!=='none'?'<input class="gtw-input" type="number" min="1" max="500" value="'+s.bonus+'" data-ld-bonus aria-label="$BUST">':'')+'</section>':track('target',c.target,s.target,'ldxShared',false,s.ours,s.selected,s.termState,s.market?c.target_routes:null)+'<section class="ldx-step"><h4>'+e(t('ldxReturnScenario'))+'</h4>'+campaigns(s.ours,s.selected,s.termState)+(hasScenario(s.selected,s.peer)?LiveRouteUI.scenario(s.selected.activity,s.selected.campaign_id):'')+'<small>'+e(t(c.target_phase!=='live'||c.proposer_phase!=='live'?'ldPhase1Exception':'ldMirrorHint'))+'</small></section>');
 }
 function routePicker(routes,current){
  var selected=routes.find(function(route){return Number(route.campaign_id)===Number(current);});
  var active=selected?.activity||{},steps=active.steps||[];
  return '<div class="mw-route-options"><select class="gtw-input" data-ld-route-select aria-label="'+e(t('mwScenario'))+'">'+routes.map(function(route){
   var active=Number(route.campaign_id)===Number(current),activity=route.activity||{},steps=activity.steps||[];
   var title=activity.enabled?activity.title||route.name||t('mwScenario'):t('lrNoScenario');
   var cost=activity.enabled&&window.LiveScenarioEditor?LiveScenarioEditor.cost(activity).total:0;
   var facts=activity.enabled?[steps.length?t('mwSteps',{n:steps.length}):'',activity.proof_mode==='video'?t('mwVideo'):t('mwStepProof'),steps.filter(s=>s.question).length?t('mwQuestions',{n:steps.filter(s=>s.question).length}):'',
    'D'+Number(activity.open_day||1),cost?'+'+cost+' $BUST':''].filter(Boolean).join(' · '):
    [route.min_days&&route.max_days?(route.min_days===route.max_days?'D'+route.min_days:'D'+route.min_days+'–'+route.max_days):'',
     (route.sources||[]).map(function(source){return src(source);}).join(', ')].filter(Boolean).join(' · ');
   return '<option value="'+Number(route.campaign_id)+'"'+(active?' selected':'')+(route.available===false?' disabled':'')+'>'+e(title+(facts?' · '+facts:''))+'</option>';
  }).join('')+'</select>'+(active.enabled&&steps.length?LiveRouteUI.scenario(active,selected.campaign_id):'')+'</div>';
 }
 async function choose(options,onChoose){var who=U.auth(),sheet=U.sheet(t('ldxOwnProject'),'<p>'+e(t('lmLoading'))+'</p>');try{var q=new URLSearchParams({target_app_id:options.target_app_id});if(options.campaign_id)q.set('campaign_id',options.campaign_id);var r=await U.api('/live-deal-projects?'+q);if(!sheet.isConnected||who!==U.auth())return;var priority=Number(options.priority_app_id)||0,reasons=[];var rows=(r.result||[]).slice().sort(function(a,b){return (Number(b.app_id)===priority)-(Number(a.app_id)===priority);});sheet.querySelector('.lm-sheet-body').innerHTML='<div class="mk-pick-list">'+rows.map(function(p){var locked=p.compatibility==='locked',reason=p.reason?(t('ldErr_'+p.reason)===('ldErr_'+p.reason)?t('lmUnavailable'):t('ldErr_'+p.reason)):'',why=reason?reasons.push(reason)-1:-1,current=!locked&&Number(p.app_id)===priority;if(locked)return '<div class="ldx-own is-locked"><span><strong class="notranslate">'+e(p.name)+'</strong><small>'+e(t('ldxStatus_locked'))+'</small></span>'+(why>=0?'<button type="button" class="meta-chip" data-ld-why="'+why+'">'+e(t('mkWhy'))+'</button>':'')+'</div>';return '<button type="button" class="ldx-own'+(current?' is-current':'')+'" data-ld-pick="'+p.app_id+'"><span><strong class="notranslate">'+e(p.name)+'</strong><small>'+e(t('ldxStatus_'+(p.compatibility||'compatible')))+(current?' · '+e(t('mkPriorityReady')):'')+'</small></span></button>';}).join('')+'</div>';sheet.addEventListener('click',function(ev){var why=ev.target.closest('[data-ld-why]');if(why){U.sheet(t('mkWhy'),'<p>'+e(reasons[Number(why.dataset.ldWhy)]||'')+'</p>');return;}var b=ev.target.closest('[data-ld-pick]');if(!b||b.disabled)return;U.close(sheet);onChoose(Number(b.dataset.ldPick));});}catch(error){var stale=error&&(error.status===404||error.status===409||/not_accepting|conflict|campaign/.test(String(error.message||'')));if(stale){window.dispatchEvent(new CustomEvent('live-offers:stale',{detail:{appId:options.target_app_id}}));if(sheet.isConnected)U.close(sheet);return;}if(sheet.isConnected)sheet.querySelector('.lm-sheet-body').textContent=t(error&&(error.status===401||error.status===403)?'lxNoPermission':'lmUnavailable');}}
 function chooseMarketProject(options,onChoose){
  var layer=U.sheet(t('ldxOwnProject'),'<div class="mk-pick-list">'+options.market_projects.map(function(project){
   return '<button type="button" class="ldx-own" data-ld-pick="'+Number(project.id)+'"><span><strong class="notranslate">'+
    e(project.name)+'</strong><small>'+e(project.phase==='live'?t('mwPublished'):t('mkClosedTest'))+'</small></span></button>';
  }).join('')+'</div>');
  layer.addEventListener('click',function(event){
   var button=event.target.closest('[data-ld-pick]');
   if(button){U.close(layer);onChoose(Number(button.dataset.ldPick));}
  });
 }
 window.LiveDealForm={track,html,choose,chooseMarketProject,dayControls,taskSummary,calendar,routePicker};
})();
