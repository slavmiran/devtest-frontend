/* Custom contracts share the project pool, canonical proofs and LiveMarket sheets. */
(function(){
 'use strict';var U=LiveMarketUI,t=U.t,e=U.e,n=U.n,items=[],actor='',seq=0,busy=new Set();
 var defaults={enabled:false,limit:10,daily_rate_bust:10,kd_rate_bust:10,source_bonus_bust:{link:0,web:20,keywords:40},scenario_bonus_bust:30,required_review_bonus_bust:70,payout_mode:'daily'};
 function toast(key,args){if(window.showToast)showToast(t(key,args));}
 function error(err){return t('ctErr_'+err.message)===('ctErr_'+err.message)?t('lmUnavailable'):t('ctErr_'+err.message);}
 function button(key,attrs,primary){return '<button type="button" class="lm-action'+(primary?' lm-action-primary':'')+'" '+attrs+'>'+e(t(key))+'</button>';}
 function cfg(d){var saved=d.contracts||{};d.contracts=Object.assign({},defaults,saved,{source_bonus_bust:Object.assign({},defaults.source_bonus_bust,saved.source_bonus_bust||{})});return d.contracts;}
 function input(key,value,min,max){return '<label class="ct-field"><span>'+e(t('ctField_'+key))+'</span><span class="gtw-input-wrapper"><input class="gtw-input" type="number" inputmode="numeric" min="'+min+'" max="'+max+'" value="'+value+'" data-ct-field="'+key+'"></span></label>';}
 function costs(d,days,src){var c=cfg(d),r=d.retention,kd=['count','interval'].includes(r.checkpoint_mode)?LiveCampaignDraft.checkpoints(days,r.checkpoint_count||r.checkpoints.length-1,r.checkpoint_mode==='interval'?r.checkpoint_interval:null):Array.from(new Set(r.checkpoints.concat([days]))),review=d.reviews.config&&d.reviews.config.mode==='required',core=days*c.daily_rate_bust+(kd.length-1)*c.kd_rate_bust+(c.source_bonus_bust[src]||0)+(window.LiveScenarioEditor?LiveScenarioEditor.cost(d.activity).total:0);return core+(review?c.required_review_bonus_bust:0);}
 function range(d){var r=d.retention,values=[];for(var day=r.min_days||r.days;day<=(r.max_days||r.days);day++)LiveCampaignDraft.allowed(d).forEach(function(src){values.push(costs(d,day,src));});return {min:Math.min.apply(Math,values),max:Math.max.apply(Math,values)};}
 function ownerSettings(d,opts){opts=opts||{};var c=cfg(d);if(opts.hideToggle)c.enabled=true;var r=range(d),sw=opts.hideToggle?'':'<button type="button" class="pc-project-param lcw-toggle" role="switch" aria-checked="'+c.enabled+'" data-ct-enable><span>💎 '+e(t('ctOffer'))+'</span><span class="meta-chip">'+e(t(c.enabled?'pcParamsOn':'pcParamsOff'))+'</span></button>';return '<section class="lcw-panel ct-settings">'+sw+(c.enabled?'<p class="gtw-helper-text">'+e(t('ctOfferHint'))+'</p><div class="ct-price-range"><span>'+e(t('ctTrackRange'))+'</span><strong data-ct-price>'+(r.min===r.max?n(r.max,0):n(r.min,0)+'–'+n(r.max,0))+' $BUST</strong></div><div class="ct-fields">'+input('limit',c.limit,1,10000)+input('daily_rate_bust',c.daily_rate_bust,7,50)+input('kd_rate_bust',c.kd_rate_bust,0,100)+LiveCampaignDraft.allowed(d).filter(function(src){return src!=='link';}).map(function(src){return input('source_'+src,c.source_bonus_bust[src],0,src==='web'?100:200);}).join('')+(d.reviews.config?.mode==='required'?input('required_review_bonus_bust',c.required_review_bonus_bust,70,500):'')+'</div><div class="lcw-chips">'+['daily','retention'].map(function(mode){return '<button type="button" class="meta-chip" data-ct-mode="'+mode+'" aria-pressed="'+(c.payout_mode===mode)+'">'+e(t('ctMode_'+mode))+'</button>';}).join('')+'</div><p class="gtw-helper-text">'+e(t('ctBufferTerms'))+'</p><details><summary>'+e(t('ctPriceDetails'))+'</summary><p>'+e(t('ctPriceFormula'))+'</p><p>'+e(t('ctReviewSeparate'))+'</p></details>':'')+'</section>';}
 function ownerToggle(c){return '<label class="project-email-settings-switch lc-switch"><span>'+e(t('ctContracts'))+'</span><input type="checkbox" role="switch" aria-checked="'+!!c.contracts_enabled+'"'+(c.contracts_enabled?' checked':'')+' data-ct-toggle="'+c.id+'" data-ct-app="'+c.app_id+'"><i aria-hidden="true"></i></label>';}
 function ownerCard(c){var d=Object.assign({},c.definition,{allowedSources:c.definition.allowed_sources}),cost=range(d),limit=(c.definition.contracts||defaults).limit||10;return '<div class="ct-card-contract"><small class="lc-note">'+e(t('ctCardTerms'))+'</small><small class="lc-note">'+e(t('ctHired',{n:c.contract_hired||0,limit:limit}))+' · '+n(cost.min,0)+(cost.min===cost.max?'':'–'+n(cost.max,0))+' $BUST</small></div>';}
 async function toggleOwner(id,app){var w=await LiveCampaigns.workspace(app),c=w&&w.rows.find(function(row){return Number(row.id)===id;});if(!c)return;var settings=Object.assign({},defaults,c.definition.contracts||{}, {enabled:!c.contracts_enabled});try{await U.api('/live-contract-campaigns/'+id,'PATCH',{revision:c.revision,settings:settings,request_key:LiveCampaigns.requestKey()});window.dispatchEvent(new CustomEvent('live-campaigns:refresh',{detail:{appId:app}}));}catch(err){toast('lmUnavailable');}}
 async function join(campaign,low,high,sources,onSuccess,webMode,options){
  options=options||{};var market=!!options.market,editing=!!options.editing,routes=options.routes||[],initialRoute=routes.find(function(o){return Number(o.campaign_id)===Number(campaign);}),
   chosenDay=Number(options.days||low),chosenSource=sources.includes(options.source)?options.source:sources[0];
  var identity=U.auth(),request=LiveCampaigns.requestKey(),selected={days:chosenDay,source:chosenSource},revision=0,valid=false,quoteKey='',submitting=false,quotedRevision=0,quotedHash='';
  var activeTab=options.openTab||'terms',cameFromEdit=false,quoteTimer=0,quoteAbort=null;
  var MS=window.MarketStorefront,W=window.MarketWorkspace;
  var appInfo=Object.assign({app_id:options.row?.app_id||options.appProfile?.app_id||0,name:options.row?.name||options.appProfile?.name||t('ctTake'),icon:options.row?.icon_url||options.appProfile?.icon,tier:options.row?.scoring?.tier||options.appProfile?.tier,category:options.appProfile?.category,passport:options.row?.passport||options.appProfile?.passport||{},package_name:options.row?.package_name||options.appProfile?.package_name,live:true},options.appProfile||{});
  var marketBody='<div data-ct-terms-panel><p class="lm-caption">'+e(t('ctNoProject'))+'</p><div data-ct-controls></div><div class="ct-quote" data-ct-quote aria-live="polite"></div><p class="lm-caption">'+e(t('ctDailyTerms'))+'</p><p class="lm-error" data-ct-error role="alert"></p></div><div data-ct-overview-panel hidden></div><div data-ct-owner-panel hidden></div>';
  var legacyBody='<p class="lm-caption">'+e(t('ctNoProject'))+'</p><div data-ct-controls></div><div class="ct-quote" data-ct-quote aria-live="polite"></div><p class="lm-caption">'+e(t('ctDailyTerms'))+'</p><p class="lm-error" data-ct-error role="alert"></p>'+button('ctAccept','data-ct-accept disabled',true);
  var layer=U.sheet(t('ctTake'),market?marketBody:legacyBody,market?{
   className:'mw-deal-sheet',
   customHeader:(MS&&MS.renderUnifiedHeader?MS.renderUnifiedHeader(appInfo):'<h2>'+e(t('ctTake'))+'</h2>')+'<button type="button" data-lm-close aria-label="'+e(t('lmClose'))+'">'+(W?W.icon('close',17):'×')+'</button>',
   onBack:function(){
    if(activeTab!=='terms'){activeTab='terms';syncMode();return true;}
    if(!editing&&cameFromEdit){editing=true;cameFromEdit=false;syncMode();return true;}
    return false;
   },
   onclose:function(){clearTimeout(quoteTimer);if(quoteAbort)try{quoteAbort.abort();}catch(_){}}
  }:{});
  var tabsSlot=null,footEl=null;
  if(market){
   tabsSlot=document.createElement('div');tabsSlot.className='mw-sheet-tabs-slot';
   layer.querySelector('.lm-sheet-header').insertAdjacentElement('afterend',tabsSlot);
   footEl=document.createElement('footer');footEl.className='mw-deal-foot';
   footEl.innerHTML='<small data-ct-glance></small><div class="mw-foot-actions"><button type="button" class="mw-back-edit" data-ct-edit>'+e(t('mwBackToEdit'))+'</button><button type="button" class="mwx-go is-contract" data-ct-accept disabled>'+e(t('ctAccept'))+'</button><button type="button" class="mwx-go" data-mw-back-terms hidden>'+e(t('mwTerms'))+'</button></div>';
   layer.querySelector('.lm-sheet-body').after(footEl);
   if(MS&&MS.bindSharedTabClicks){
    MS.bindSharedTabClicks(layer,function(){return appInfo.app_id;},function(){return activeTab;},function(v){activeTab=v;},syncMode);
   }
  }
  var controls=layer.querySelector('[data-ct-controls]');
  function label(src){return t(src==='web'&&webMode?(webMode==='web_brand'?'growthWebBrand':'growthWebCustom'):{link:'lcwLink',web:'lcwWeb',keywords:'lcwKeywords'}[src]);}
  function daysLabel(d){return W?W.dayLabel(d):t('mwDays',{n:d});}
  function contractTimeline(daysVal, cpList){
   var cp=Array.isArray(cpList)&&cpList.length?cpList:(initialRoute?.control_days?.length?initialRoute.control_days.filter(function(d){return d<=daysVal;}):[1,daysVal]);
   if(!cp.includes(daysVal))cp=cp.concat([daysVal]);
   cp=Array.from(new Set(cp)).sort(function(a,b){return a-b;});
   return '<div class="mw-timeline" data-ct-timeline>'+cp.map(function(d){return '<span class="mw-tl-node">D'+d+'</span>';}).join('')+'</div>';
  }
  function draw(){
   var focusInControls=controls.contains(document.activeElement);
   var optsHtml=sources.map(function(src){return '<option value="'+e(src)+'"'+(src===chosenSource?' selected':'')+'>'+e(label(src))+'</option>';}).join('');
   if(market){
    var lo=Number(low), hi=Number(high), presets=lo<hi?[7,14,21,28].filter(function(d){return d>=lo&&d<=hi;}):[];
    var stepper=lo<hi?'<div class="mw-day-stepper"><button type="button" class="mw-step-btn" data-ld-delta="contract" data-value="-1"'+(chosenDay<=lo?' disabled':'')+'>−</button><button type="button" class="mw-step-btn" data-ld-delta="contract" data-value="1"'+(chosenDay>=hi?' disabled':'')+'>+</button></div>':'';
    var presetHtml=presets.length?'<div class="mw-day-presets">'+presets.map(function(d){return '<button type="button" data-ld-preset-day="contract" data-value="'+d+'" aria-pressed="'+(d===chosenDay)+'">D'+d+'</button>';}).join('')+'</div>':'';
    var sliderHtml=lo<hi?'<input type="range" min="'+lo+'" max="'+hi+'" value="'+chosenDay+'" data-ld-range="contract" aria-label="'+e(t('ctChooseDays'))+'"><div class="mwx-bounds"><span>'+e(daysLabel(lo))+'</span><span>'+e(daysLabel(hi))+'</span></div>':'';
    controls.innerHTML='<section class="mwx-card mwx-retain"><header><span>'+e(t('ctChooseDays'))+'</span></header>'+
     '<div class="mwx-days-head"><strong class="mwx-days" data-ct-day-readout>'+e(daysLabel(chosenDay))+'</strong>'+stepper+'</div>'+
     presetHtml+sliderHtml+'<input type="hidden" data-ld-day="contract" value="'+chosenDay+'">'+contractTimeline(chosenDay)+'</section>'+
     '<section class="mwx-card mwx-install"><header><span>'+e(t('ldxSource'))+'</span></header><div class="mwx-sources" data-method-count="'+sources.length+'">'+sources.map(function(src){
      var ico=src==='keywords'?'search':src==='web'?'globe':'link';
      return '<button type="button" data-ct-source-choice="'+e(src)+'" role="radio" aria-checked="'+(chosenSource===src)+'">'+(W?W.icon(ico,16):'')+'<span>'+e(label(src))+'</span></button>';
     }).join('')+'</div><select hidden data-ct-source>'+optsHtml+'</select></section>'+
     (routes.length>1?LiveDealForm.routePicker(routes,campaign):'')+button('mwResetRoute','data-ct-reset');
   }else{
    controls.innerHTML='<div class="ct-fields"><label>'+e(t('ctChooseDays'))+'<input class="gtw-input" data-ct-days type="number" inputmode="numeric" min="'+low+'" max="'+high+'" value="'+chosenDay+'"></label><label>'+e(t('lcwStep1'))+'<select class="gtw-input" data-ct-source>'+optsHtml+'</select></label></div>';
   }
   syncMode();
   if(focusInControls&&!layer.contains(document.activeElement))layer.querySelector('[data-lm-close]')?.focus({preventScroll:true});
  }
  function syncMode(){
   if(!market)return;
   if(tabsSlot&&MS&&MS.renderUnifiedTabs)tabsSlot.innerHTML=MS.renderUnifiedTabs(activeTab);
   var tPanel=layer.querySelector('[data-ct-terms-panel]'),oPanel=layer.querySelector('[data-ct-overview-panel]'),wPanel=layer.querySelector('[data-ct-owner-panel]');
   tPanel.hidden=activeTab!=='terms';
   oPanel.hidden=activeTab!=='overview';
   wPanel.hidden=activeTab!=='owner';
   if(activeTab==='overview'&&MS&&MS.renderOverviewTab)oPanel.innerHTML=MS.renderOverviewTab(appInfo,function(){if(layer.isConnected&&activeTab==='overview')syncMode();});
   if(activeTab==='owner'&&MS&&MS.renderOwnerTab)wPanel.innerHTML=MS.renderOwnerTab(options.owner||options.appProfile?.owner||{},options.row||{});
   controls.hidden=!editing;
   var editBtn=layer.querySelector('[data-ct-edit]'),accBtn=layer.querySelector('[data-ct-accept]'),backBtn=layer.querySelector('[data-mw-back-terms]'),actionsBox=footEl?.querySelector('.mw-foot-actions');
   if(activeTab!=='terms'){
    editBtn.hidden=true;accBtn.hidden=true;backBtn.hidden=false;actionsBox?.classList.remove('is-two');
   }else{
    backBtn.hidden=true;accBtn.hidden=false;
    editBtn.hidden=editing;
    actionsBox?.classList.toggle('is-two',!editing);
    accBtn.textContent=t(editing?'mwContinue':'ctAccept');
   }
  }
  function applyRoute(route,desiredDay,desiredSource){
   if(!route)return;
   campaign=route.campaign_id;low=Number(route.min_days||route.duration_days);high=Number(route.max_days||route.duration_days);
   sources=route.allowed_sources||[route.source];webMode=route.web_mode;
   chosenDay=Math.max(low,Math.min(high,desiredDay||route.preferred_track?.days||route.duration_days||low));
   chosenSource=[desiredSource,route.preferred_track?.source,route.source].find(function(s){return sources.includes(s);})||sources[0];
   quoteKey='';draw();scheduleQuote(true);
  }
  draw();
  function updateLocalPreview(days,source){
   var ro=controls.querySelector('[data-ct-day-readout]');if(ro)ro.textContent=daysLabel(days);
   controls.querySelectorAll('[data-ld-preset-day="contract"]').forEach(function(btn){btn.setAttribute('aria-pressed',String(Number(btn.dataset.value)===days));});
   controls.querySelectorAll('[data-ld-delta="contract"]').forEach(function(btn){var d=Number(btn.dataset.value);btn.disabled=(d<0&&days<=low)||(d>0&&days>=high);});
   var route=routes.find(function(o){return Number(o.campaign_id)===Number(campaign);})||initialRoute;
   if(route&&high>=low){
    var rMin=Number(route.reward_min||route.reward_bust||0),rMax=Number(route.reward_max||rMin);
    var ratio=high>low?(days-low)/(high-low):0;
    var est=rMax>rMin?Math.round(rMin+(rMax-rMin)*ratio):rMin;
    if(est>0){
     var qEl=layer.querySelector('[data-ct-quote]');
     if(qEl&&!qEl.dataset.quotedDays){qEl.innerHTML='<strong>~'+n(est,0)+' $BUST</strong><span>'+e(t('ctReward'))+'</span>';}
     var glance=layer.querySelector('[data-ct-glance]');
     if(glance)glance.textContent=daysLabel(days)+' · ~'+n(est,0)+' $BUST';
    }
   }
  }
  function scheduleQuote(immediate){
   clearTimeout(quoteTimer);
   var days=Number(controls.querySelector('[data-ct-days],[data-ld-day]')?.value??chosenDay);
   var source=controls.querySelector('[data-ct-source]').value;
   updateLocalPreview(days,source);
   if(immediate){quote();return;}
   var submit=layer.querySelector('[data-ct-accept]');if(submit)submit.disabled=true;
   quoteTimer=setTimeout(quote,220);
  }
  async function quote(){
   if(submitting)return;
   var days=Number(controls.querySelector('[data-ct-days],[data-ld-day]')?.value??chosenDay),source=controls.querySelector('[data-ct-source]').value,key=campaign+':'+days+':'+source;
   if(key===quoteKey)return;
   quoteKey=key;valid=false;chosenDay=days;chosenSource=source;
   var current=++revision,submit=layer.querySelector('[data-ct-accept]');submit.disabled=true;
   if(!Number.isInteger(days)||days<low||days>high||!sources.includes(source)){layer.querySelector('[data-ct-quote]').textContent=t('lcwInvalidCount');return;}
   if(quoteAbort)try{quoteAbort.abort();}catch(_){}
   quoteAbort=typeof AbortController==='function'?new AbortController():null;
   try{
    var response=await U.api('/live-contract-campaigns/'+campaign+'/quote?days='+days+'&source='+source,'GET',null,quoteAbort?{signal:quoteAbort.signal}:undefined);
    if(identity!==U.auth()||current!==revision||!layer.isConnected)return;
    var q=response.result.selected;selected={days:days,source:source};quotedRevision=response.result.revision;quotedHash=response.result.terms_hash;
    var qNode=layer.querySelector('[data-ct-quote]');qNode.dataset.quotedDays=String(days);
    qNode.innerHTML='<strong>'+n(q.track_reward,0)+' $BUST</strong><span>'+e(t('ctReward'))+'</span><small>'+e(t('ctQuoteDetails',{days:days,kd:q.control_days.join(' · '),hold:q.hold_total}))+'</small>'+(days>=7?'<small class="ct-start-guard">🛡 '+e(t('mkStartProtection'))+'</small>':'')+(q.scenario_economy?.total_bust?'<small>'+e(t('lseContractReward',{n:q.scenario_economy.total_bust}))+'</small>':'')+(q.components.review?'<small>'+e(t('ctReviewPremium',{n:q.components.review}))+'</small>':'')+(q.scenario_enabled&&window.LiveRouteUI?LiveRouteUI.scenario(q.scenario_preview,campaign):'')+(window.ProjectFeedback?ProjectFeedback.badge(q.project_impression):'');
    var tl=controls.querySelector('[data-ct-timeline]');if(tl&&Array.isArray(q.control_days))tl.outerHTML=contractTimeline(days,q.control_days);
    layer.querySelector('[data-ct-error]').textContent=response.result.growth_funded===false?t('growthQuotaLow'):response.result.funded===false?t('ctErr_campaign_budget_insufficient'):'';
    valid=response.result.funded!==false&&response.result.growth_funded!==false;submit.disabled=!valid;
    var glance=layer.querySelector('[data-ct-glance]');if(glance)glance.textContent=daysLabel(days)+' · '+n(q.track_reward,0)+' $BUST';
   }catch(err){if(err&&err.name==='AbortError')return;if(current===revision)layer.querySelector('[data-ct-error]').textContent=error(err);}
  }
  layer.addEventListener('change',function(ev){if(ev.target.matches('[data-ct-days],[data-ct-source],[data-ld-day],[data-ld-range]'))scheduleQuote(true);});
  layer.addEventListener('input',function(ev){
   var field=ev.target;
   if(field.dataset.ldRange){var exact=controls.querySelector('[data-ld-day]');if(exact)exact.value=field.value;}
   if(field.dataset.ldDay){var rng=controls.querySelector('[data-ld-range]');if(rng&&field.value)rng.value=field.value;}
   if(field.matches('[data-ct-days],[data-ct-source],[data-ld-day],[data-ld-range]'))scheduleQuote(false);
  });
  layer.addEventListener('click',function(ev){
   if(!market||submitting)return;var b=ev.target.closest('button');if(!b)return;
   if(b.hasAttribute('data-mw-back-terms')){activeTab='terms';syncMode();return;}
   if(b.hasAttribute('data-ct-edit')){editing=true;cameFromEdit=false;syncMode();return;}
   if(b.hasAttribute('data-ct-reset')){applyRoute(initialRoute,options.ownerDays||options.days,options.source);return;}
   if(b.dataset.ldRoute){var route=routes.find(function(o){return Number(o.campaign_id)===Number(b.dataset.ldRoute);});if(route&&route.available!==false)applyRoute(route,selected.days,selected.source);return;}
   if(b.dataset.ldDelta==='contract'){
    var curVal=Number(controls.querySelector('[data-ld-day]')?.value||chosenDay);
    var nextVal=Math.max(low,Math.min(high,curVal+Number(b.dataset.value)));
    controls.querySelectorAll('[data-ld-day],[data-ld-range]').forEach(function(el){el.value=nextVal;});
    scheduleQuote(true);return;
   }
   if(b.dataset.ldPresetDay){var d=Number(b.dataset.value);controls.querySelectorAll('[data-ld-day],[data-ld-range]').forEach(function(el){el.value=d;});scheduleQuote(true);return;}
   if(b.dataset.ctSourceChoice){controls.querySelector('[data-ct-source]').value=b.dataset.ctSourceChoice;controls.querySelectorAll('[data-ct-source-choice]').forEach(function(chip){chip.setAttribute('aria-checked',String(chip===b));chip.setAttribute('aria-pressed',String(chip===b));});scheduleQuote(true);}
  });
  layer.querySelector('[data-ct-accept]').onclick=async function(){if(!valid||submitting||identity!==U.auth())return;if(market&&editing){editing=false;cameFromEdit=true;syncMode();layer.querySelector('.lm-sheet-body').scrollTop=0;return;}submitting=true;this.disabled=true;layer.querySelectorAll('[data-ct-days],[data-ct-source],[data-ld-day],[data-ld-range],[data-ld-delta],[data-ld-route],[data-ld-preset-day],[data-ct-source-choice],[data-ct-reset]').forEach(function(el){el.disabled=true;});try{var response=await U.api('/live-contract-campaigns/'+campaign+'/join','POST',{days:selected.days,source:selected.source,request_key:request,revision:quotedRevision,terms_hash:quotedHash});if(identity!==U.auth())return;U.close(layer);if(onSuccess)onSuccess(response.result);await load();if(window.refreshMyTestsNow)await refreshMyTestsNow();if(window.switchTab)switchTab('tests');detail(response.result.id);}catch(err){if(layer.isConnected){layer.querySelector('[data-ct-error]').textContent=error(err);submitting=false;this.disabled=false;if(err.status&&err.status<500){request=LiveCampaigns.requestKey();layer.querySelectorAll('[data-ct-days],[data-ct-source],[data-ld-day],[data-ld-range],[data-ld-delta],[data-ld-route],[data-ld-preset-day],[data-ct-source-choice],[data-ct-reset]').forEach(function(el){el.disabled=false;});if(err.message==='contract_terms_changed'){quoteKey='';await quote();layer.querySelector('[data-ct-error]').textContent=t('ctErr_contract_terms_changed');}}}}};
  scheduleQuote(true);
 }
 function stateKey(c){return c.leg.state==='KEYWORD_ASSIST_PENDING'?'ctAssist':c.state==='awaiting_review'?'ctReviewWaiting':c.state==='completed'?'ctCompleted':c.state!=='open'?'ctClosed':{SCHEDULED_COOLDOWN:'lxWaiting',READY:'lxReady',STARTED:'lxStarted',INSTALLED:'ctDaily'}[c.leg.state]||'lxWaiting';}
 function buffer(c){if(c.buffer_unlocked||c.state!=='open'||Number(c.terms&&c.terms.duration_days||0)<7)return '';var day=Math.min(3,Math.max(1,c.current_day||1));return '<p class="ct-buffer">🛡 '+e(t('ctBuffer',{day:day,n:n(c.buffer_bust,0)}))+'</p>';}
 function card(c){var active=c.state==='open',l=c.leg;return '<article class="lm-task ct-test"><header><strong>💎 '+e(c.app_name||'#'+c.app_id)+'</strong><span>'+e(t(stateKey(c)))+'</span></header><p class="ct-progress">D'+(c.current_day||1)+' / '+c.terms.duration_days+' · '+n(c.paid_bust,0)+' / '+n(c.track_reward,0)+' $BUST</p>'+buffer(c)+(window.LiveQueueUI?LiveQueueUI.html(c,l):'')+'<div class="lx-actions">'+(active&&l.state==='READY'?button('lxStart','data-ct-start="'+c.id+'"',true):'')+(active&&l.state==='STARTED'?button('lxProof','data-ct-install="'+c.id+'"',true):'')+(c.can_checkin?button(c.needs_proof?'lxProof':'ctCheckin','data-ct-checkin="'+c.id+'"',true):'')+(active&&['STARTED','KEYWORD_ASSIST_PENDING'].includes(l.state)&&l.keyword_id?button('kwHelp','data-ct-help="'+l.id+'"'):'')+button('lpcDetails','data-ct-detail="'+c.id+'"')+'</div></article>';}
 function testActions(test,day){var c=test.live_contract;if(!c)return '<p class="lc-note">'+e(t('lmLoading'))+'</p>';return buffer(c)+'<div class="lx-actions">'+(c.can_checkin?button(c.needs_proof?'lxProof':'ctCheckin','data-ct-checkin="'+c.id+'"',true):'')+button('lpcDetails','data-ct-detail="'+c.id+'"')+'</div>';}
 function taggedContract(c){var ready=c.leg&&['READY','STARTED'].includes(c.leg.state),flag=ready?'<p class="tests-ready-flag">'+e(typeof window.t==='function'?window.t('testsQueueReady',{},window.lang||'ru'):t('lxReady'))+'</p>':'';return card(c).replace('<article class="lm-task ct-test">','<article class="lm-task ct-test tests-queue-card'+(ready?' is-ready':'')+'" data-lx-source="contract" data-contract="1" data-queue-ready="'+(ready?'1':'0')+'">'+flag);}
 function render(){var root=document.getElementById('live-contracts-slot'),scroll=document.getElementById('install-queue-scroll'),queued=items.filter(function(c){return c.state==='open'&&c.leg.state!=='INSTALLED';}),history=items.filter(function(c){return c.state!=='open';});
  if(scroll){scroll.querySelectorAll('[data-lx-source="contract"]').forEach(function(node){node.remove();});scroll.insertAdjacentHTML('beforeend',queued.map(taggedContract).join(''));Array.from(scroll.children).sort(function(a,b){return Number(b.dataset.queueReady||0)-Number(a.dataset.queueReady||0);}).forEach(function(node){scroll.appendChild(node);});if(root)root.innerHTML=history.length?'<details class="tests-contracts-history"><summary>💎 '+e(t('lxHistory'))+' · '+history.length+'</summary>'+history.map(card).join('')+'</details>':'';if(typeof window.applyTestsFilters==='function')window.applyTestsFilters();return;}
  if(root)root.innerHTML=queued.length||history.length?'<section class="lx-section"><h2>💎 '+e(t('ctMyContracts'))+'</h2>'+queued.map(card).join('')+(history.length?'<details><summary>'+e(t('lxHistory'))+' · '+history.length+'</summary>'+history.map(card).join('')+'</details>':'')+'</section>':'';}
 async function load(){var identity=U.auth(),ticket=++seq;if(!identity)return;actor=identity;try{var result=await U.api('/live-contracts');if(ticket!==seq||identity!==U.auth())return;items=(result.result||[]).filter(function(c){return c.is_tester;}).map(function(c){c._received=performance.now();return c;});render();}catch(_){if(identity!==U.auth()){items=[];render();}}}
 function mount(){var root=document.getElementById('live-contracts-slot'),anchor=document.getElementById('live-exchanges-slot');if(!root&&anchor){root=document.createElement('div');root.id='live-contracts-slot';anchor.after(root);}if(actor!==U.auth()){items=[];render();}load();}
 async function detail(id){var identity=U.auth();try{var response=await U.api('/live-contracts/'+id);if(identity!==U.auth())return;var c=response.result;c._received=performance.now();var layer=U.sheet(t('ctContract'),card(c)+(Number(c.terms&&c.terms.duration_days||0)>=7?'<p>'+e(t('ctBufferTerms'))+'</p>':'')+'<p>'+e(t('ctCheckinTimezone',{zone:c.leg.timezone}))+'</p><p>'+e(t('ctTrackCP',{days:c.terms.control_days.join(' · ')}))+'</p><p>'+e(t('ctMode_'+c.terms.pricing.payout_mode))+'</p>'+(c.terms.queue_definition.activity.enabled&&!c.terms.separate_scenario_proof?'<p class="ct-instructions">'+e(c.terms.queue_definition.activity.instructions)+'</p><p>'+e(t('ctScenarioProof'))+'</p>':'')+'<p>'+e(t('ctReviewSeparate'))+'</p>'+button('lxCancel','data-ct-cancel="'+id+'"'));}catch(err){toast('lmUnavailable');}}
 async function install(leg) {
  var terms=leg.terms||{}, d=terms.queue_definition||{}, source=terms.install_source||d.source;
  if(source==='keywords') return help(leg.id,true,leg.app_id);
  var project=(window.myTests||[]).find(function(row){return Number(row.id||row.app_id)===Number(leg.app_id);});
  var url='https://play.google.com/store/apps/details?id='+encodeURIComponent(leg.package_name||project&&project.package_name||'');
  var query=d.web&&d.web.query||project&&project.name||'';
  if(source==='web') url='https://www.google.com/search?q='+encodeURIComponent(query);
  var ref=source==='web'&&d.web&&(d.web.asset_id||d.web.screenshot&&d.web.screenshot.asset_id);
  var asset=ref&&String(window.API_BASE||'/api').replace(/\/$/,'')+'/live-campaigns/'+Number(terms.campaign_id)+'/scenario-assets/'+Number(ref)+'?init_data='+encodeURIComponent(U.auth());
  var layer=U.sheet(t('lxStarted'),'<p>'+e(source==='web'?query:t('lcwLinkHint'))+'</p>'+
   (asset?'<img class="lr-web-reference" src="'+e(asset)+'" alt="'+e(t('lcwReference'))+'">':'')+
   '<a class="lm-action" data-growth-open href="'+e(url)+'" target="_blank" rel="noopener noreferrer">'+e(t(source==='web'?'growthCopyOpen':'ctOpenSource'))+'</a>'+
   button('lxProof','data-ct-proof-app="'+Number(leg.app_id)+'"',true));
  if(source==='web') layer.querySelector('[data-growth-open]').addEventListener('click',function(event){
   if(window.LiveRouteUI) LiveRouteUI.copy(query).catch(function(){});
   var webApp=window.Telegram&&window.Telegram.WebApp||window.tg;
   if(webApp&&typeof webApp.openLink==='function'){
    webApp.openLink(url);
    event.preventDefault();
   }
  });
 }
 async function help(leg,initial,app){
  var identity=U.auth();try{var response=await U.api('/live-exchange-legs/'+leg+'/keyword-assist','POST',{});if(identity!==U.auth())return;var c=response.result,a=c.attempt||{},waiting=c.state==='owner_pending'||c.state==='reshoot',html='<div class="ct-key-current"><small>'+e(t(a.is_fallback?'kwReserveKey':'kwSearchKey'))+'</small><strong>'+e(a.keyword||'—')+'</strong>'+(a.position?'<p>'+e(a.position)+'</p>':'')+'<a class="lm-action" href="https://play.google.com/store/search?c=apps&amp;q='+e(encodeURIComponent(a.keyword||''))+'" target="_blank" rel="noopener noreferrer">'+e(t('ctOpenSource'))+'</a>'+(c.owner_hint?'<p>'+e(c.owner_hint)+'</p>':'')+'</div>'+(a.asset_id?'<img class="ct-reference" src="'+e(String(window.API_BASE||'/api').replace(/\/$/,'')+'/live-keyword-cases/'+c.id+'/reference?init_data='+encodeURIComponent(identity))+'" alt="'+e(t('lcwReference'))+'" referrerpolicy="no-referrer">':'')+(waiting?'<p class="ct-buffer">🛡 '+e(t('kwFrozen'))+'</p>':'')+(initial?button('lxProof','data-ct-proof-app="'+Number(app||c.app_id)+'"',true):'')+'<details '+(!initial?'open':'')+'><summary>'+e(t('kwHelp'))+'</summary><p>'+e(t('kwVideoInstruction'))+'</p><details class="ct-compression"><summary>ⓘ '+e(t('kwCompress'))+'</summary><img src="images/Change%20Size.png" alt="'+e(t('kwCompress'))+'" loading="lazy"></details>'+(['searching','reshoot'].includes(c.state)?button('kwSendVideo','data-ct-video="'+c.id+'"',true):'<p>'+e(t('kwOwnerPending'))+'</p>')+'</details>',layer=U.sheet(t('kwSearchHelp'),html);
   if(window.LiveAssistUI)LiveAssistUI.attach(layer,c);
   layer.querySelector('[data-ct-video]')?.addEventListener('click',async function(){this.disabled=true;try{var ticket=await U.api('/live-keyword-cases/'+c.id+'/upload-ticket','POST',{}),tg=window.Telegram&&Telegram.WebApp;if(identity!==U.auth())return;if(tg&&tg.openTelegramLink)tg.openTelegramLink(ticket.result.bot_url);else window.open(ticket.result.bot_url,'_blank','noopener,noreferrer');}catch(err){toast('lmUnavailable');}finally{this.disabled=false;if(layer.isConnected)this.focus({preventScroll:true});}});
  }catch(err){toast('lmUnavailable');}
 }
 function receipt(result){var c=result&&result.live_contract||result,r=c&&c.receipt;if(!r)return '';return r.buffer_released&&r.final_bonus?t('ctBufferAndHold',{n:n(r.buffer_released,0),hold:n(r.final_bonus,0)}):r.buffer_released?t('ctBufferReleased',{n:n(r.buffer_released,0)}):r.paid?t('ctPaid',{n:n(r.paid,0)}):t('ctBufferSaved',{n:n(c.buffer_bust||0,0)});}
 async function reserveSheet(app){var identity=U.auth();try{var response=await U.api('/apps/'+app+'/live-reserves');if(identity!==U.auth())return;var r=response.result;U.sheet(t('ctLocked'),'<dl class="lc-wallet-summary">'+['contracts','checkpoints','reviews','bridge','extensions'].concat(r.impressions?['impressions']:[]).map(function(key){return '<div><dt>'+e(t('ctReserve_'+key))+'</dt><dd>'+n(r[key]||0,0)+' $BUST</dd></div>';}).join('')+'</dl><p class="lm-caption">'+e(t('ctReserveHint'))+'</p>');}catch(err){toast('lmUnavailable');}}
 document.addEventListener('click',async function(event){var b=event.target.closest('[data-ct-detail],[data-ct-start],[data-ct-install],[data-ct-checkin],[data-ct-help],[data-ct-proof-app],[data-ct-cancel],[data-ct-toggle],[data-ct-reserves]');if(!b||b.disabled)return;event.stopPropagation();if(b.dataset.ctToggle)return toggleOwner(Number(b.dataset.ctToggle),Number(b.dataset.ctApp));if(b.dataset.ctReserves)return reserveSheet(Number(b.dataset.ctReserves));if(b.dataset.ctDetail)return detail(Number(b.dataset.ctDetail));if(b.dataset.ctHelp)return help(Number(b.dataset.ctHelp));if(b.dataset.ctProofApp){U.close(b.closest('.lm-sheet-overlay'));if(window.openCheckinProofUploadModal)openCheckinProofUploadModal(Number(b.dataset.ctProofApp));return;}
  var id=Number(b.dataset.ctStart||b.dataset.ctInstall||b.dataset.ctCheckin||b.dataset.ctCancel);if(busy.has(id))return;busy.add(id);b.disabled=true;try{var response=await U.api('/live-contracts/'+id),c=response.result;if(b.dataset.ctStart){await U.api('/live-exchange-legs/'+c.leg.id+'/start','POST',{});c=(await U.api('/live-contracts/'+id)).result;c.leg.terms=c.terms;install(c.leg);}else if(b.dataset.ctInstall){c.leg.terms=c.terms;install(c.leg);}else if(b.dataset.ctCheckin){if(c.needs_proof){if(window.openCheckinProofUploadModal)openCheckinProofUploadModal(c.app_id);}else{var result=await U.api('/live-contracts/'+id+'/checkin','POST',{});toast(result.result.receipt?.buffer_released?'ctBufferReleased':result.result.receipt?.paid?'ctPaid':'ctBufferSaved',{n:n(result.result.receipt?.buffer_released||result.result.receipt?.paid||result.result.buffer_bust||0,0)});}}else if(b.dataset.ctCancel){var tg=window.Telegram&&Telegram.WebApp,ok=await new Promise(function(resolve){if(tg&&tg.showConfirm)tg.showConfirm(t('ctCancelHint'),resolve);else resolve(window.confirm(t('ctCancelHint')));});if(ok)await U.api('/live-contracts/'+id+'/cancel','POST',{});}await load();if(window.refreshMyTestsNow)await refreshMyTestsNow();}catch(err){toast('lmUnavailable');}finally{busy.delete(id);if(b.isConnected)b.disabled=false;}});
 window.addEventListener('live-market:changed',function(){if(document.querySelector('#tab-tests.active'))load();});
 document.addEventListener('visibilitychange',function(){if(!document.hidden&&document.querySelector('#tab-tests.active'))load();});
  window.LiveContracts={defaults:defaults,ownerSettings:ownerSettings,ownerCard:ownerCard,ownerToggle:ownerToggle,toggleOwner:toggleOwner,range:range,join:join,mount:mount,load:load,install:install,help:help,receipt:receipt,testActions:testActions};
})();

