/* Shared negotiation sheet. Eligibility, money and signatures are rechecked by SQL. */
(function(){
 'use strict';
 var U=window.LiveMarketUI,t=U.t,e=U.e,n=U.n;
 function uuid(){if(window.ReviewCredits)return ReviewCredits.uuid();if(crypto.randomUUID)return crypto.randomUUID();var bytes=new Uint8Array(16);crypto.getRandomValues(bytes);bytes[6]=bytes[6]&15|64;bytes[8]=bytes[8]&63|128;return Array.from(bytes,function(b,i){return ([4,6,8,10].includes(i)?'-':'')+b.toString(16).padStart(2,'0');}).join('');}
 function source(s){return t({link:'lcwLink',web:'lcwWeb',keywords:'lcwKeywords'}[s]);}
 function summary(track){return 'D'+n(track.days,0)+' · '+source(track.source)+(track.review_mode&&track.review_mode!=='off'?' · '+t('ldReview_'+track.review_mode):'');}
 // Keep this feature's RU/EN copy together while the shared dictionaries are edited elsewhere.
 var copy={
  mine:['Мой проект','My project'],partner:['Проект партнёра','Partner project'],closed:['🧪 Закрытый тест','🧪 Closed test'],closedDay:['🧪 Закрытый тест · Д{n}/14','🧪 Closed test · D{n}/14'],live:['🚀 Live','🚀 Live'],liveTier:['🚀 Live · Tier {n}','🚀 Live · Tier {n}'],
  equal:['🤝 Равноценный обмен','🤝 Equal exchange'],bridge:['🤝 Live ⇄ Закрытый тест','🤝 Live ⇄ Closed test'],bridgeHint:['У Live-проекта облегчённый график КД. У закрытого теста сохраняется его график.','The Live project uses a lighter checkpoint schedule. The closed test keeps its own schedule.'],bridgeRoutes:['У каждой фазы свой согласованный маршрут и график КД.','Each phase keeps its agreed route and checkpoint schedule.'],pro:['⚡ PRO-обмен с индивидуальными условиями','⚡ PRO exchange with individual terms'],different:['У сторон разные условия выбранных кампаний','Each side follows its campaign’s terms'],
  receive:['Доплата по сделке: +{n} $BUST вам','Deal payment: +{n} $BUST to you'],from:['от {name}','from {name}'],pay:['Ваша доплата партнёру: {n} $BUST','Your payment to the partner: {n} $BUST'],counter:['✏️ Партнёр предложил встречные условия','✏️ Partner proposed different terms'],counterSent:['✏️ Вы отправили встречные условия','✏️ You proposed different terms'],
  checkpoints:['КД: {days}','Checkpoints: {days}'],days:['{n} дн.','{n} days'],scenario:['Сценарий','Scenario'],none:['Без сценария','No scenario'],source:['Источник','Source'],retention:['Удержание','Retention'],review:['Отзыв','Review'],
  more:['Подробнее о партнёре и маршруте','Partner and route details'],play:['Ознакомиться в Google Play ↗','View on Google Play ↗'],reliability:['Надёжность {n}%','Reliability {n}%'],contribution:['Вклад {n}','Contribution {n}'],
  pending:['Предложение обмена','Exchange request'],pendingOut:['Ждём решения партнёра','Waiting for the partner’s decision'],accept:['✓ Принять обмен','✓ Accept exchange'],decline:['✕ Отклонить','✕ Decline'],change:['Предложить встречные условия','Propose different terms'],
  queued:['🔒 В очереди темпа','🔒 In the pace queue'],queueClock:['Установка откроется через','Installation opens in'],freeze:['Таймер ответственности заморожен до открытия окна','Your response timer is paused until the window opens'],freezeInfo:['Пока система откладывает старт, время на установку не расходуется. После открытия окна будет 24 активных часа на подтверждение D1.','Waiting in the system queue does not use your installation time. Once the window opens, you have 24 active hours to confirm D1.'],
  ready:['🟢 Окно установки открыто','🟢 Installation window open'],readyClock:['На установку осталось','Time left to install'],start:['🚀 Перейти к установке · День 1','🚀 Start installation · Day 1'],proof:['📸 Подтвердить установку D1','📸 Confirm D1 installation'],deadline:['до {date}','by {date}'],
  partnerInstalled:['✅ {name} уже установил ваше приложение','✅ {name} has installed your app'],partnerFallback:['Партнёр','The partner'],ticker:['Партнёр уже держит ваше приложение. Выполните ответную установку до конца открытого окна, чтобы обмен продолжился.','The partner is already keeping your app installed. Complete your installation before the open window ends to keep the exchange going.'],
  installed:['✅ Вы установили приложение','✅ You installed the app'],await:['Ждём ответную установку от {name}','Waiting for {name} to install your app'],peerQueued:['Партнёр в очереди темпа вашего проекта','The partner is in your project’s pace queue'],peerClock:['До открытия окна партнёра','Until the partner’s window opens'],peerReady:['Окно у партнёра открыто','The partner’s window is open'],peerRemaining:['На ответную установку осталось','Time left for the partner to install'],allow:['⚡ Разрешить партнёру установку сейчас','⚡ Let the partner install now'],
  checking:['Уточняем состояние окна…','Checking the window…'],finished:['Обмен завершён','Exchange completed'],expired:['Время на установку истекло','Installation time has expired'],cancelFree:['✕ Отменить обмен без штрафа','✕ Cancel exchange without penalty'],assist:['🔍 Ожидается помощь по ключу','🔍 Waiting for keyword assistance'],assistFrozen:['На время помощи по ключу таймер установки остановлен.','The installation timer is paused during keyword assistance.'],paused:['🔒 Приём временно приостановлен владельцем','🔒 Admission paused by the owner'],pausedCampaign:['🔒 Кампания временно выключена','🔒 Campaign temporarily disabled'],
  hours:['{h} ч {m} мин','{h}h {m}m'],unavailable:['Состояние сделки изменилось. Карточка обновлена — проверьте доступные действия.','The exchange changed. The card has been refreshed; check the available actions.'],allStarted:['Обмен запущен. Продолжайте выполнение в карточке задания.','The exchange has started. Continue in the task card.']
 };
 function text(key,args){var pair=copy[key];if(!pair)return t(key,args);return pair[window.lang==='ru'?0:1].replace(/\{(\w+)\}/g,function(_,k){return args&&args[k]!=null?String(args[k]):'—';});}
 function targetOwner(row){var id=window.tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user&&tg.initDataUnsafe.user.id||window.Telegram&&Telegram.WebApp.initDataUnsafe&&Telegram.WebApp.initDataUnsafe.user&&Telegram.WebApp.initDataUnsafe.user.id;return Number(row.owner_id)===Number(id)||(window.myProjects||[]).some(function(p){return Number(p.id||p.app_id)===Number(row.target_app_id);});}
 function projectPair(row){var mine=targetOwner(row),all=(window.myProjects||[]).concat(window.myTests||[]);
  function project(id,name){var p=all.find(function(p){return Number(p.id||p.app_id)===Number(id);})||{},phase=(row.project_phases||[]).find(function(p){return Number(p.app_id)===Number(id);})||{},partner=Number((row.partner||{}).app_id)===Number(id)?row.partner:{};return Object.assign({},p,phase,partner,{app_id:Number(id),name:name||partner.name||p.name||t('lmProject'),icon_url:p.icon_url||p.icon||partner.icon_url||phase.icon_url,day:partner.day||phase.day||p.day||p.testing_day||p.google_sync_day});}
  var a=project(row.target_app_id,row.target_app_name),b=project(row.proposer_app_id,row.proposer_app_name);return {mine:mine?a:b,partner:mine?b:a};
 }
 function track(value){var v=value||{},q=v.queue_definition||{},a=v.activity||q.activity||{},r=v.reviews||q.reviews&&q.reviews.config||{};
  return {raw:v,days:Number(v.days||v.duration_days||0),source:v.source||v.install_source||'link',cp:Array.from(new Set((v.control_days||v.checkpoints||[]).map(Number))).filter(function(x){return x>0;}).sort(function(a,b){return a-b;}),review:v.review_mode||r.mode||'off',activity:a,scenario:a.enabled?JSON.stringify([a.title||'',a.instructions||'',a.steps||[]]):'',country:v.country||q.country||''};
 }
 function tracks(row){var d=row.deal||{},a=(row.legs||[]).find(function(l){return l.mine;}),b=(row.legs||[]).find(function(l){return !l.mine;}),mine=targetOwner(row);return {mine:track(a&&a.terms||(mine?d.proposer:d.target)||row.partner_terms),partner:track(b&&b.terms||(mine?d.target:d.proposer))};}
 function trackValues(v){return {source:source(v.source),retention:text('days',{n:v.days||'—'}),checkpoints:text('checkpoints',{days:v.cp.length?v.cp.map(function(d){return 'D'+d;}).join(', '):'—'}),review:t('ldReview_'+v.review),scenario:v.activity.enabled?(v.activity.title||text('scenario')):text('none')};}
 function scenarioPayment(clearing,actorTarget){
  if(clearing?.amount==null)return '';
  if(clearing.amount===0)return '<p class="lx-equal">'+e(t('lseScenarioNoClearing'))+'</p>';
  var payer=clearing.from===(actorTarget?'target':'proposer');
  return '<p class="ld-bonus lx-payment"><strong>'+e(t(payer?'lseScenarioPays':'lseScenarioReceives',{n:n(clearing.amount,0)}))+'</strong></p>';
 }
 function comparison(row){var pair=tracks(row),a=pair.mine,b=pair.partner,av=trackValues(a),bv=trackValues(b),keys=['source','retention','checkpoints','review','scenario'],different=keys.filter(function(k){return k==='scenario'?a.scenario!==b.scenario:av[k]!==bv[k];}),d=row.deal||{},bonus=Number(d.balancing_bust&&d.balancing_bust.amount||d.balancing_bust||0),projects=projectPair(row),bridge=(projects.mine.phase==='live')!==(projects.partner.phase==='live'),who=targetOwner(row),payer=(d.balancing_from||'proposer')==='target'?who:!who,name=(row.partner&&row.partner.owner||{}).username;
  var html='<div class="ld-comparison lx-comparison">';
  if(Number(d.revision)>1&&row.status==='pending')html+='<p class="lx-counter-badge">'+e(text(d.can_accept?'counter':'counterSent'))+'</p>';
  var lighter=projects.mine.phase==='live'?b.cp.length<a.cp.length:a.cp.length<b.cp.length;
  if(different.length)html+='<div class="lx-terms-reason"><strong>'+e(text(bridge?'bridge':d.asymmetric?'pro':'different'))+'</strong>'+(bridge?'<small>'+e(text(lighter?'bridgeHint':'bridgeRoutes'))+'</small>':'')+'</div>';
  else if(bonus)html+='<div class="lx-terms-reason"><strong>'+e(text('pro'))+'</strong></div>';
  var activityOnBoth=a.activity.enabled&&b.activity.enabled;
  if(d.scenario_clearing&&(a.activity.enabled||b.activity.enabled))html+=scenarioPayment(d.scenario_clearing,who);
  if(bonus>0&&(!d.scenario_clearing?.amount||bridge||activityOnBoth))html+='<p class="ld-bonus lx-payment"><strong>'+e(text(payer?'pay':'receive',{n:n(bonus,0)}))+'</strong>'+(!payer&&name?'<small>'+e(text('from',{name:'@'+name.replace(/^@/,'')}))+'</small>':'')+'</p>';
  if(!different.length)html+='<div class="lx-equal"><strong>'+e(text('equal'))+'</strong><span>'+e(({link:'🔗',keywords:'🔍',web:'🌐'}[a.source]||'🔗')+' '+av.source+' · 📅 '+av.retention+' · 📸 '+av.checkpoints)+'</span>'+(a.review!=='off'?'<small>⭐ '+e(av.review)+'</small>':'')+(a.activity.enabled?'<small>🎮 '+e(av.scenario)+'</small>':'')+'</div>';
  else html+='<div class="lx-tracks">'+[{v:av,label:'ldYourTask'},{v:bv,label:'ldPartnerTask'}].map(function(p){return '<section class="ld-track-summary"><h4>'+e(t(p.label))+'</h4>'+keys.map(function(k){return '<div class="lx-term'+(different.includes(k)?' is-different':'')+'" data-lx-term="'+k+'"><small>'+e(k==='checkpoints'?'📸':text(k))+'</small><span>'+e(p.v[k])+'</span></div>';}).join('')+'</section>';}).join('')+'</div>';
  return html+'</div>';
 }
 var recentOptions=new Map(), projectCache=new Map(), FRESH=15000, KEEP=180000;
 function optionQuery(options){
  var query=new URLSearchParams({target_app_id:options.target_app_id,proposer_app_id:options.proposer_app_id});
  if(options.campaign_id)query.set('campaign_id',options.campaign_id);
  if(options.offer)query.set('offer_id',options.offer.offer_id);
  return query;
 }
 function remember(map,key,data){
  map.set(key,{data:data,fresh:Date.now()+FRESH,keep:Date.now()+KEEP});
  if(map.size>24)map.delete(map.keys().next().value);
 }
 function cached(map,key){
  var entry=map.get(key);
  if(!entry||!entry.data||Date.now()>entry.keep)return null;
  return entry;
 }
 function peekOptions(options){
  if(options.offer||!options.market)return null;
  var entry=cached(recentOptions,U.auth()+'|'+optionQuery(options));
  return entry?JSON.parse(JSON.stringify(entry.data)):null;
 }
 async function readOptions(options){
  var query=optionQuery(options), key=U.auth()+'|'+query;
  if(options.offer||!options.market)return (await U.api('/live-deal-options?'+query)).result;
  var entry=cached(recentOptions,key);
  if(entry){
   if(Date.now()>entry.fresh&&!entry.refreshing){
    entry.refreshing=true; entry.fresh=Date.now()+FRESH;
    U.api('/live-deal-options?'+query).then(function(response){remember(recentOptions,key,response.result);},function(){}).finally(function(){entry.refreshing=false;});
   }
   return JSON.parse(JSON.stringify(entry.data));
  }
  var pending=recentOptions.get(key);
  if(pending&&pending.pending)return JSON.parse(JSON.stringify((await pending.pending).result));
  pending={pending:U.api('/live-deal-options?'+query),fresh:Infinity,keep:Infinity};
  recentOptions.set(key,pending);
  try{var response=await pending.pending; remember(recentOptions,key,response.result); return JSON.parse(JSON.stringify(response.result));}
  catch(error){if(recentOptions.get(key)===pending)recentOptions.delete(key); throw error;}
 }
 function projectQuery(options){
  var query=new URLSearchParams({target_app_id:options.target_app_id});
  if(options.campaign_id)query.set('campaign_id',options.campaign_id);
  if(options.proposer_app_id)query.set('proposer_app_id',options.proposer_app_id);
  return query;
 }
 function peekProjects(options){
  var entry=cached(projectCache,U.auth()+'|'+projectQuery(options));
  return entry?JSON.parse(JSON.stringify(entry.data)):null;
 }
 async function readProjects(options){
  var query=projectQuery(options), key=U.auth()+'|'+query, entry=cached(projectCache,key);
  if(entry){
   if(Date.now()>entry.fresh&&!entry.refreshing){
    entry.refreshing=true; entry.fresh=Date.now()+FRESH;
    U.api('/live-deal-projects?'+query).then(function(response){remember(projectCache,key,response.result||[]);},function(){}).finally(function(){entry.refreshing=false;});
   }
   return JSON.parse(JSON.stringify(entry.data));
  }
  var pending=projectCache.get(key);
  if(pending&&pending.pending)return JSON.parse(JSON.stringify((await pending.pending).result||[]));
  pending={pending:U.api('/live-deal-projects?'+query),fresh:Infinity,keep:Infinity};
  projectCache.set(key,pending);
  try{var response=await pending.pending; remember(projectCache,key,response.result||[]); return JSON.parse(JSON.stringify(response.result||[]));}
  catch(error){if(projectCache.get(key)===pending)projectCache.delete(key); throw error;}
 }
 window.addEventListener('live-market:changed',function(){recentOptions.clear();projectCache.clear();});
 async function open(options){
  var actor=U.auth(),cfg=options.initialOptions||await readOptions(options);
  if(actor!==U.auth()||options.loadingSheet&&!options.loadingSheet.isConnected)return null;
  if(options.loadingSheet)U.close(options.loadingSheet);
  if(!options.offer&&cfg.target.available===false&&['growth_quota_insufficient','campaign_device_brand_mismatch'].includes(cfg.target.disabled_reason)){
   U.sheet(t('ldComposeTitle'),'<p>'+e(t(cfg.target.disabled_reason==='campaign_device_brand_mismatch'?'lseBrandBlocked':'growthQuotaLow'))+'</p>');return null;
  }
  var market=!!options.market, editing=!market||!!options.editing, termState={}, initialCampaign=cfg.target.campaign_id;
  function decorate() {
   cfg.target.market_phase=cfg.target_phase;
   (cfg.proposer_campaigns||[]).forEach(function(c){c.market_phase=cfg.proposer_phase;});
   if(!market)return;
   var allowed=new Map((options.market_routes||[]).map(function(o){return [Number(o.campaign_id),o];}));
   if(allowed.size)cfg.target_routes=(cfg.target_routes||[]).filter(function(r){return allowed.has(Number(r.campaign_id));}).map(function(r){
    var offer=allowed.get(Number(r.campaign_id));
    var pair=(offer.matching_projects||[]).find(function(p){return p.id===Number(options.proposer_app_id);});
    var forProject=offer.kind!=='closed_bridge'||Number(r.campaign_id)===Number(cfg.target.campaign_id)||cfg.proposer_phase!=='live';
    return Object.assign({},r,{activity:Number(r.campaign_id)===Number(cfg.target.campaign_id)?(cfg.target.activity||offer.activity):offer.activity,available:offer.available!==false&&forProject,
     sources:pair?.sources||offer.allowed_sources||[offer.source||'link'],min_days:pair?.low??offer.min_days,max_days:pair?.high??offer.max_days});
   });

  }
  decorate();
  var requested={};
  if(!options.offer&&Number.isInteger(options.days)&&options.days>=Number(cfg.target.min_days)&&options.days<=Number(cfg.target.max_days))requested.days=options.days;
  if(!options.offer&&cfg.target.sources.includes(options.source))requested.source=options.source;
  return new Promise(function(resolve){var done=false,busy=false,version=0,attempt=null,current=options.offer&&options.offer.deal,pro=!!(current&&current.asymmetric||market&&cfg.asymmetry_required),bonus=current&&current.balancing_bust||0,pay=current&&current.balancing_bust?((current.balancing_from||'proposer')===(cfg.actor_target_owner?'target':'proposer')?'offer':'request'):'none',ours=cfg.proposer_campaigns||[],target=Object.assign({},cfg.target.preferred,requested,current?{days:current.target.days,source:current.target.source,review_mode:current.target.review_mode}:{}),cid=current&&current.proposer.campaign_id,selected=ours.find(function(c){return Number(c.campaign_id)===Number(cid);})||ours[0],peer=Object.assign({},selected&&selected.preferred,current?{days:current.proposer.days,source:current.proposer.source,review_mode:current.proposer.review_mode}:{});
   var layer=U.sheet(t(options.offer?'ldCounterTitle':market?'mwTerms':'ldComposeTitle'),'<div data-ld-body></div>',{onclose:function(){if(!done)resolve(null);}}),body=layer.querySelector('[data-ld-body]');layer.classList.add('ld-sheet','ldx-sheet');
   var footer=null;
   if(market){
    layer.classList.add('mw-deal-sheet');
    footer=document.createElement('footer');
    footer.className='mw-deal-foot';
    body.closest('.lm-sheet-body').after(footer);
   }
   function mirror(){if(pro)return;if(cfg.target_phase==='live'&&cfg.proposer_phase==='live'){if(!selected||!compatible(selected)||Number(selected.min_days)>target.days||Number(selected.max_days)<target.days||!selected.sources.includes(target.source)||selected.available===false)selected=ours.find(function(c){return compatible(c)&&Number(c.min_days)<=target.days&&Number(c.max_days)>=target.days&&c.sources.includes(target.source);});if(!selected){selected=ours.find(compatible);if(selected){target.days=Math.max(cfg.target.min_days,selected.min_days,Math.min(target.days,cfg.target.max_days,selected.max_days));target.source=cfg.target.sources.find(function(s){return selected.sources.includes(s);});}}if(selected){cid=selected.campaign_id;peer={days:target.days,source:target.source};}}else if(selected){peer=Object.assign({},selected.preferred);cid=selected.campaign_id;}}
   function explicit(){return pro||cfg.target.impression?.mode==='mutual'||selected?.impression?.mode==='mutual'||(target.review_mode||cfg.target.review_mode)==='required'||(peer.review_mode||selected&&selected.review_mode)==='required';}
   function premiumProblem(){var a=target.review_mode||cfg.target.review_mode||'off',b=peer.review_mode||selected&&selected.review_mode||'off';return a==='required'&&b!=='required'&&Number(cfg.target.bonus_bust||0)<70||b==='required'&&a!=='required'&&Number(selected&&selected.bonus_bust||0)<70;}
   function scenarioActivity(route,track){
    var a=route?.activity;
    if(!a?.enabled||route.scenario_sources&&!route.scenario_sources.includes(track.source))return null;
    var last=Number(a.open_day||1)+(Number(a.iterations_count||1)-1)*Number(a.iterations_interval_days||1);
    return track.days>=last?a:null;
   }
   function clearing(){
    var a=scenarioActivity(cfg.target,target),b=scenarioActivity(selected,peer);
    if(!window.LiveScenarioEditor||(!a&&!b))return {};
    var ca=a?LiveScenarioEditor.cost(a).total:0,cb=b?LiveScenarioEditor.cost(b).total:0;
    if(bonus&&pro&&cfg.target_phase==='live'&&cfg.proposer_phase==='live'&&!!a!==!!b){
     var side=a?'target':'proposer', customSide=(pay==='offer')===(!!cfg.actor_target_owner)?'target':'proposer';
     return {amount:bonus,from:side,invalid:side!==customSide};
    }
    return {amount:Math.abs(ca-cb),from:ca>=cb?'target':'proposer'};
   }
   function updateClearing(){
    var slot=body.querySelector('[data-ld-scenario-payment]');
    if(slot)slot.innerHTML=scenarioPayment(clearing(),!!cfg.actor_target_owner);
    var error=body.querySelector('[data-ld-error]');
    if(error&&clearing().invalid)error.textContent=t('ldErr_scenario_bonus_direction');
   }
   function scenePayLabel(){
    var bill=clearing();
    if(!bill||bill.amount==null||!bill.amount)return ruLabel('Без доплаты','No extra pay');
    var userPays=bill.from===(cfg.actor_target_owner?'target':'proposer');
    return (userPays?'−':'+')+n(bill.amount,0)+' $BUST';
   }
   function ruLabel(a,b){return window.lang==='ru'?a:b;}
   function openDialog(title,html){
    var layerDialog=U.sheet(title,html,{presentation:'dialog'});
    return layerDialog;
   }
   function valid(){return cfg.compatibility!=='locked'&&!clearing().invalid&&!premiumProblem()&&cfg.target.available!==false&&!!selected&&selected.available!==false&&[target,peer].every(function(v){return Number.isInteger(v.days);})&&target.days>=Number(cfg.target.min_days)&&target.days<=Number(cfg.target.max_days)&&peer.days>=Number(selected.min_days)&&peer.days<=Number(selected.max_days)&&cfg.target.sources.includes(target.source)&&selected.sources.includes(peer.source)&&Number.isInteger(bonus)&&bonus>=0&&bonus<=500;}
   function summary() {
    var targetOwner=cfg.actor_target_owner;
    var shared=cfg.target_phase==='live'&&cfg.proposer_phase==='live'&&target.days===peer.days&&target.source===peer.source&&
      (target.source!=='web'||cfg.target.web_mode===selected?.web_mode);
    var left=LiveDealForm.taskSummary(targetOwner?selected:cfg.target,targetOwner?peer:target,targetOwner?cfg.proposer_name:cfg.target_name||options.target_name,'ldYourTask',shared);
    var right=LiveDealForm.taskSummary(targetOwner?cfg.target:selected,targetOwner?target:peer,targetOwner?cfg.target_name||options.target_name:cfg.proposer_name,'ldPartnerTask',shared);
    var common=shared?'<p class="mw-common-terms"><strong>'+e(t('mwCommonTerms'))+'</strong> · '+e((window.MarketWorkspace?MarketWorkspace.dayLabel(target.days):t('mwDays',{n:target.days}))+' · '+summarySource(target.source))+'</p>':'';
    return '<h3 class="mw-deal-section-title">'+e(t('mwExchangeTracks'))+'</h3>'+common+'<div class="mw-deal-summary">'+left+right+'</div>'+
     '<div class="mw-deal-admission"><strong>'+e(t(options.mode==='instant'&&!explicit()?'mwAuto':'mwByApproval'))+'</strong>'+
     '<p>'+e(t(options.mode==='instant'&&!explicit()?'mwAutoHint':'mwApprovalHint'))+'</p>'+
     (cfg.queue_expected?'<p>'+e(t('ldxQueueNotice'))+'</p>':'')+'</div>';
   }
   function markDifferences(){
    if(!pro||!selected)return;
    var scenario=function(route){var a=route.activity||{};return a.enabled?[a.title,a.steps,a.proof_mode,a.open_day,a.iterations_count]:null;};
    var differs=[
     (cfg.target.country||'')!==(selected.country||''),
     target.days!==peer.days||String(LiveDealForm.calendar(cfg.target,target.days))!==String(LiveDealForm.calendar(selected,peer.days)),
     target.source!==peer.source||(target.source==='web'&&cfg.target.web_mode!==selected.web_mode),
     JSON.stringify(scenario(cfg.target))!==JSON.stringify(scenario(selected)),
     (cfg.target.impression?.mode||'off')!==(selected.impression?.mode||'off')||
       Number(cfg.target.impression?.bonus||0)!==Number(selected.impression?.bonus||0)||
       (target.review_mode||cfg.target.review_mode||'off')!==(peer.review_mode||selected.review_mode||'off')
    ];
    body.querySelectorAll('[data-ld-compare-row]').forEach(function(el){
     el.classList.toggle('is-different',!!differs[Number(el.dataset.ldCompareRow)]);
    });
   }
   function paint(){
    var focusInBody=body.contains(document.activeElement);
    mirror();
    var editorCfg=cfg;
    if(market&&!pro&&cfg.target_phase==='live'&&cfg.proposer_phase==='live'&&selected){
     var low=Math.max(cfg.target.min_days,selected.min_days),high=Math.min(cfg.target.max_days,selected.max_days);
     var sources=cfg.target.sources.filter(function(source){return selected.sources.includes(source);});
     if(low<=high&&sources.length)editorCfg=Object.assign({},cfg,{target:Object.assign({},cfg.target,{min_days:low,max_days:high,sources:sources})});
    }
    var editor=(!market||editing||market)?LiveDealForm.html({cfg:editorCfg,options:options,pro:pro,bonus:bonus,pay:pay,ours:ours,selected:selected,target:target,peer:peer,termState:market?termState:null,market:market,scenePay:market&&!pro?scenePayLabel():''}):'';
    var multiple=(cfg.target_routes||[]).length>1;
    var iconUrl=options.target_icon||'';
    var partnerIcon=/^https:\/\//i.test(iconUrl)?'<img class="mwx-app" src="'+e(iconUrl)+'" alt="" referrerpolicy="no-referrer">':'<span class="mwx-app mwx-app-fallback"></span>';
    var phaseLabel=cfg.target_phase==='live'?t('mwPublished'):t('mkClosedTest');
    var campaignCount=(cfg.target_routes||[]).length;
    var overviewBtn='<button type="button" class="mwx-icon mwx-overview'+(multiple?' has-layers':'')+'" data-mw-overview aria-label="'+e(ruLabel('Обзор приложения','App overview'))+'">'+(window.LiveDealForm.icon?LiveDealForm.icon('app'):'')+(multiple?'<i>'+LiveDealForm.icon('layers')+'</i>':'')+'</button>';
    var party=market?'<section class="mwx-party"><div class="mwx-partner">'+partnerIcon+'<div><strong class="notranslate">'+e(cfg.target_name||options.target_name||t('lmProject'))+'</strong><small>'+e(phaseLabel)+(campaignCount>1?' · '+campaignCount+' '+(window.lang==='ru'?'кампании':'campaigns'):'')+'</small></div>'+overviewBtn+'</div><div class="mwx-own"><span>'+e(ruLabel('Мой проект','My project'))+'</span><button type="button" data-ld-own><b class="notranslate">'+e(cfg.proposer_name||t('lmProject'))+'</b><span aria-hidden="true">▾</span></button></div></section>':'';
    var impression=market&&cfg.target.impression&&cfg.target.impression.mode&&cfg.target.impression.mode!=='off'?'<button type="button" class="mwx-pill" data-mw-impression>'+(window.LiveDealForm.icon?LiveDealForm.icon('star'):'')+'<span>'+e(cfg.target.impression.mode==='mutual'?ruLabel('Взаимный отклик','Mutual response'):ruLabel('Добровольный отклик','Voluntary response'))+(Number(cfg.target.impression.bonus)?' · +'+n(cfg.target.impression.bonus,0)+' $BUST':'')+'</span></button>':'';
    var money=market?'<button type="button" class="mwx-pill" data-mw-money>'+(window.LiveDealForm.icon?LiveDealForm.icon('wallet'):'')+'<span>'+e(scenePayLabel())+'</span></button>':'';
    var admit=market?'<button type="button" class="mwx-admit" data-mw-admit>'+(window.LiveDealForm.icon?LiveDealForm.icon(cfg.queue_expected?'clock':options.mode==='instant'&&!explicit()?'bolt':'user'):'')+'<span>'+e(t(cfg.queue_expected?'ldxQueueNotice':options.mode==='instant'&&!explicit()?'mwAuto':'mwByApproval'))+'</span></button>':'';
    var label=busy?'lcgSaving':options.offer?'ldCounterSend':options.mode==='instant'&&!explicit()?'mwJoin':'mwPropose';
    var submit='<button type="button" class="lm-action lm-action-primary" data-ld-send'+(!valid()||busy?' disabled':'')+'>'+e(t(label==='mwJoin'?'lmInstall':label==='mwPropose'?'lmRequest':label))+'</button>';
    var errorHtml='<p class="lm-error" role="alert" data-ld-error>'+(!selected?e(t('ldNoMirror')):premiumProblem()?e(t('ldErr_review_premium_required')):'')+'</p>';
    if(market&&!editing)body.innerHTML=party+'<div data-mw-deal-summary>'+summary()+'</div>'+errorHtml;
    else if(market)body.innerHTML=party+editor+'<div class="mwx-pills">'+impression+money+'</div>'+admit+errorHtml;
    else body.innerHTML=editor+'<div data-ld-scenario-payment></div>'+errorHtml+submit;
    markDifferences();
    var head=layer.querySelector('.lm-sheet-header');
    var resetBtn=head&&head.querySelector('[data-mw-reset-route]');
    if(market&&editing&&options.flexible!==false){if(!resetBtn)head.querySelector('h2').insertAdjacentHTML('afterend','<button type="button" class="lm-icon mwx-reset" data-mw-reset-route aria-label="'+e(ruLabel('Сбросить','Reset'))+'">↺</button>');}
    else if(resetBtn)resetBtn.remove();
    if(footer){
     var canEdit=market&&!editing&&(options.flexible!==false||(cfg.target_routes||[]).length>1||Number(cfg.target.max_days)>Number(cfg.target.min_days)||(cfg.target.sources||[]).length>1||(ours||[]).length>1);
     var editBtn=canEdit?'<button type="button" class="lm-action mwx-edit" data-mw-edit>'+e(ruLabel('Изменить условия','Edit terms'))+'</button>':'';
     footer.innerHTML=market?'<div class="mwx-foot">'+editBtn+'<button type="button" class="lm-action lm-action-primary mwx-go" data-ld-send'+(!valid()||busy?' disabled':'')+'>'+e(editing?ruLabel('К подтверждению →','Continue →'):t(label==='mwJoin'?'lmInstall':label==='mwPropose'?'lmRequest':label))+'</button></div>':'';
    }
    updateClearing();
    if(busy)layer.querySelectorAll('[data-ld-body] :is(button,input,select),.mw-deal-foot button').forEach(function(el){el.disabled=true;});
    if(focusInBody&&!layer.contains(document.activeElement))layer.querySelector('[data-lm-close]').focus({preventScroll:true});
   }
   function summarySource(source){return t({link:'mkSrcLink',web:'mkSrcWeb',keywords:'mkSrcKeys'}[source]||'mkSrcLink');}
   function updatePreview(){
    markDifferences();
    updateClearing();
    var total=footer?.querySelector('[data-mw-deal-total]'), summaryNode=body.querySelector('[data-mw-deal-summary]');
    if(total)total.textContent=(window.MarketWorkspace?MarketWorkspace.dayLabel(target.days):t('mwDays',{n:target.days}))+' · '+summarySource(target.source);
    if(summaryNode)summaryNode.innerHTML=summary();
    body.querySelectorAll('[data-mw-report-track]').forEach(function(line){
     var isTarget=line.dataset.mwReportTrack==='target';
     line.innerHTML=LiveDealForm.calendar(isTarget?cfg.target:selected,isTarget?target.days:peer.days).map(function(day){return '<b>D'+day+'</b>';}).join('');
    });
   }

   async function reload(app,campaign,reset,requestedSource){
    if(busy)return;
    var previous=target, previousPeer=peer, previousCampaign=cid, wasPro=pro;
    busy=true;paint();
    try{
     var alternative=app&&(options.market_routes||[]).find(function(route){
      return (route.matching_projects||[]).some(function(pair){return pair.id===app;});
     });
     var next=await readOptions({market:options.market,target_app_id:options.target_app_id,proposer_app_id:app||options.proposer_app_id,
      campaign_id:campaign||alternative?.campaign_id||options.campaign_id});
     if(actor!==U.auth()||!layer.isConnected)return;
     cfg=next;
     options.proposer_app_id=app||options.proposer_app_id;
     decorate();
     options.mode=options.market_mode_by_campaign?.[cfg.target.campaign_id]||options.mode;
     options.campaign_id=cfg.target.campaign_id;
     ours=cfg.proposer_campaigns||[];target=Object.assign({},cfg.target.preferred);
     if(market&&!reset){
      if(previous.days>=cfg.target.min_days&&previous.days<=cfg.target.max_days)target.days=previous.days;
      if(cfg.target.sources.includes(previous.source))target.source=previous.source;
     }
     if(requestedSource&&cfg.target.sources.includes(requestedSource))target.source=requestedSource;
     selected=ours.find(function(c){return !app&&c.campaign_id===previousCampaign&&c.available!==false;})||ours.find(function(c){return c.available!==false;})||ours[0];cid=selected&&selected.campaign_id;
     peer=Object.assign({},selected&&selected.preferred);
     pro=!!cfg.pro_available&&(wasPro||!ours.some(compatible));
     if(wasPro&&pro&&!app&&!reset&&selected&&cid===previousCampaign){
      if(previousPeer.days>=selected.min_days&&previousPeer.days<=selected.max_days)peer.days=previousPeer.days;
      if(selected.sources.includes(previousPeer.source))peer.source=previousPeer.source;
     }
     if(!wasPro||!pro||app||reset){bonus=0;pay='none';}
     version++;attempt=null;
    }catch(error){
     var stale=error&&(error.status===404||error.status===409||/not_accepting|conflict|campaign/.test(String(error.message||'')));
     if(stale){window.dispatchEvent(new CustomEvent('live-offers:stale',{detail:{appId:options.target_app_id}}));if(layer.isConnected)U.close(layer);return;}
     if(window.showToast)showToast(t('lmUnavailable'));
    }finally{busy=false;if(layer.isConnected)paint();}
   }
   function scenarioHtml(route, trackValue){
    if(!route)return '<p>'+e(ruLabel('Сценарий не задан','No scenario'))+'</p>';
    var activity=route.activity||{};
    if(window.LiveRouteUI&&activity.enabled)return '<div class="mwx-scenario">'+LiveRouteUI.scenario(activity,route.campaign_id)+'</div>';
    return '<p>'+e(ruLabel('Без сценария','No scenario'))+'</p>';
   }
   function openScenario(side){
    var route=side==='proposer'?selected:cfg.target;
    U.sheet(ruLabel('Сценарий','Scenario'),scenarioHtml(route,side==='proposer'?peer:target),{presentation:'dialog'});
   }
   function openKeys(){
    var rows=(cfg.target.keywords||[]).map(function(k){return '<div class="mwx-key"><b>'+e(k.keyword)+'</b><small>'+e(k.installs||0)+'</small></div>';}).join('');
    U.sheet(ruLabel('Ключевые слова','Keywords'),rows||'<p>'+e(ruLabel('Список откроется после старта','The list opens after the start'))+'</p>',{presentation:'dialog'});
   }
   function openMoney(){
    var bill=clearing();
    var lines='<div class="mwx-money"><p>'+e(ruLabel('Экономика взаимки','Exchange economics'))+'</p>';
    if(bill&&bill.amount)lines+='<div><span>'+e(ruLabel('Разница сценариев','Scenario difference'))+'</span><b>'+e(scenePayLabel())+'</b></div>';
    else lines+='<div><span>'+e(ruLabel('Доплата за сценарии','Scenario top-up'))+'</span><b>'+e(ruLabel('Без доплаты','No extra pay'))+'</b></div>';
    lines+='<p>'+e(t('ldMoneyAtAccept'))+'</p></div>';
    U.sheet(ruLabel('Экономика взаимки','Exchange economics'),lines,{presentation:'dialog'});
   }
   function openImpression(){
    var mode=cfg.target.impression&&cfg.target.impression.mode;
    U.sheet(ruLabel('Отклик','Response'),'<p>'+e(mode==='mutual'?ruLabel('Взаимный отклик: обе стороны оставляют внутреннюю оценку.','Mutual response: both sides leave an internal rating.'):ruLabel('Добровольный отклик. Положительная оценка не обязательна.','Voluntary response. A positive rating is not required.'))+'</p>',{presentation:'dialog'});
   }
   function openOverview(){
    var profile=options.appProfile||{};
    var passport=profile.passport||{};
    var shots=(passport.screenshots_preview||[]).filter(function(src){return /^https:\/\//.test(src);}).map(function(src,index){return '<button type="button" class="mk-shot" data-mk-shot="'+index+'" data-mk-src="'+e(src)+'"><img src="'+e(src)+'" alt="" referrerpolicy="no-referrer"></button>';}).join('');
    var icon=profile.icon&&/^https:\/\//.test(profile.icon)?'<img class="mwx-app" src="'+e(profile.icon)+'" alt="" referrerpolicy="no-referrer">':'<span class="mwx-app"></span>';
    var play=profile.package_name?'<a class="mwx-play" href="https://play.google.com/store/apps/details?id='+encodeURIComponent(profile.package_name)+'" target="_blank" rel="noopener noreferrer">'+e(ruLabel('Открыть в Google Play','Open in Google Play'))+'</a>':'';
    var flex=(cfg.target_routes||[]).length>1?'<section class="mwx-flex"><strong>'+e(ruLabel('Гибкие условия взаимки','Flexible exchange terms'))+'</strong><small>'+e((cfg.target_routes||[]).length+' '+(window.lang==='ru'?'кампании':'campaigns'))+'</small><p>'+e(ruLabel('Условия приложения формируются из нескольких кампаний. Доступные варианты зависят от вашего проекта и выбранных параметров. Система автоматически подбирает подходящую комбинацию.','Terms come from several campaigns. Available options depend on your project and the chosen parameters. The system picks a matching combination.'))+'</p></section>':'';
    var shortText=passport.short_description||passport.summary||'';
    var owner=String(profile.owner||'').replace(/^@/,'');
    var handle=/^[A-Za-z0-9_]{1,32}$/.test(owner)?owner:'';
    var ownerRow=handle||profile.ownerName?'<div class="mwx-ov-owner"><span>'+e(handle?'@'+handle:profile.ownerName)+'</span>'+
     (handle?'<a href="https://t.me/'+e(handle)+'" target="_blank" rel="noopener noreferrer">'+e(t('mwProfile'))+' ›</a>':'')+'</div>':'';
    var meta=[profile.category,profile.tier?'Tier '+profile.tier:''].filter(Boolean).join(' · ');
    var stats=function(internal){
     var values=internal?(profile.impressions||{}):passport;
     var rated=internal?values.rated:values.ratings;
     var installs=internal?profile.installs:passport.installs;
     var criteria=internal&&Array.isArray(values.criteria)?values.criteria:[];
     var labels=[ruLabel('Удобство','Usability'),ruLabel('Стабильность','Stability'),ruLabel('Польза','Usefulness')];
     return '<div class="mwx-store"><span><b>'+(values.rating!=null?e(n(values.rating,1))+' ★':'—')+
      '</b><small>'+e(rated!=null?n(rated,0)+' '+ruLabel('оценок','ratings'):ruLabel('Оценки','Ratings'))+'</small></span>'+
      '<span><b>'+e(installs==null||installs===''?'—':typeof installs==='number'?n(installs,0):installs)+'</b><small>'+e(ruLabel('Установки','Installs'))+'</small></span></div>'+
      (criteria.some(function(value){return value!=null;})?'<div class="mwx-criteria">'+criteria.slice(0,3).map(function(value,index){
       return value==null?'':'<span>'+e(labels[index])+' <b>'+e(n(value,1))+'</b></span>';
      }).join('')+'</div>':'');
    };
    var tabs='<div class="mwx-store-tabs" role="group" aria-label="'+e(ruLabel('Источник статистики','Statistics source'))+'">'+
     '<button type="button" data-mwx-stats="play" aria-pressed="true">Google Play</button><button type="button" data-mwx-stats="hub" aria-pressed="false">DevTestHub</button></div>';
    var html='<section class="mwx-overview"><div class="mwx-ov-identity"><header class="mwx-ov-head">'+icon+
     '<div><strong class="notranslate">'+e(profile.name||cfg.target_name||'')+'</strong>'+(meta?'<small>'+e(meta)+'</small>':'')+'</div></header>'+ownerRow+'</div>'+
     tabs+'<div data-mwx-stats-panel>'+stats(false)+'</div>'+
     (shortText?'<p class="mwx-blurb">'+e(shortText)+'</p>':'')+(shots?'<div class="mk-gallery mwx-gallery">'+shots+'</div>':'')+
     (passport.description?'<details class="mwx-desc"><summary>'+e(ruLabel('Описание приложения','App description'))+'</summary><p>'+e(passport.description)+'</p></details>':'')+
     flex+play+'</section>';
    var dialog=U.sheet(ruLabel('Обзор приложения','App overview'),html);
    dialog.classList.add('mwx-app-sheet');
    dialog.addEventListener('click',function(event){
     var tab=event.target.closest('[data-mwx-stats]');
     if(tab){
      dialog.querySelectorAll('[data-mwx-stats]').forEach(function(button){button.setAttribute('aria-pressed',String(tab===button));});
      dialog.querySelector('[data-mwx-stats-panel]').innerHTML=stats(tab.dataset.mwxStats==='hub');
      return;
     }
     var shot=event.target.closest('[data-mk-shot]');if(shot&&typeof window.openFeedbackImageSlider==='function'){window.feedbackMediaRegistry=window.feedbackMediaRegistry||{};window.feedbackMediaRegistry.market=Array.from(dialog.querySelectorAll('[data-mk-src]')).map(function(node){return node.dataset.mkSrc;});openFeedbackImageSlider('market',Number(shot.dataset.mkShot)||0);}});
   }
   function compatible(c){return c&&c.available!==false&&(c.impression?.mode==='mutual')===(cfg.target.impression?.mode==='mutual')&&(cfg.target_phase!=='live'||cfg.proposer_phase!=='live'||Math.max(c.min_days,cfg.target.min_days)<=Math.min(c.max_days,cfg.target.max_days)&&c.sources.some(function(s){return cfg.target.sources.includes(s);})&&(c.review_mode==='required')===(cfg.target.review_mode==='required')&&!!(c.activity&&c.activity.enabled)===!!(cfg.target.activity&&cfg.target.activity.enabled));}
   layer.addEventListener('input',function(ev){if(busy)return;var el=ev.target,v=Number(el.value);var side=el.dataset.ldDay||el.dataset.ldRange;if(side){var opt=side==='target'?cfg.target:selected,good=/^\d+$/.test(el.value)&&Number.isInteger(v)&&v>=Number(el.min||opt.min_days)&&v<=Number(el.max||opt.max_days);el.setAttribute('aria-invalid',String(!good));el.setCustomValidity(good?'':t('ldInvalidTrack'));if(good){(side==='target'?target:peer).days=v;version++;mirror();var other=el.dataset.ldDay?'ld-range':'ld-day',sibling=body.querySelector('[data-'+other+'='+side+']');if(sibling)sibling.value=(side==='target'?target:peer).days;updatePreview();}layer.querySelector('[data-ld-send]').disabled=!good||!valid();}else if(el.hasAttribute('data-ld-bonus')){bonus=v;version++;body.querySelector('[data-ld-error]').textContent='';updateClearing();layer.querySelector('[data-ld-send]').disabled=!/^\d+$/.test(el.value)||!valid();}});
   layer.addEventListener('toggle',function(ev){if(ev.target.dataset.ldTerm)termState[ev.target.dataset.ldTerm]=ev.target.open;},true);
   layer.addEventListener('change',function(ev){if((ev.target.dataset.ldDay||ev.target.dataset.ldRange)&&!busy&&!body.querySelector('[aria-invalid=true]'))paint();if(ev.target.hasAttribute('data-ld-pay')&&!busy){pay=ev.target.value;bonus=pay==='none'?0:Math.max(1,bonus);version++;paint();}if(ev.target.hasAttribute('data-ld-route-select'))reload(null,Number(ev.target.value));if(ev.target.hasAttribute('data-ld-campaign-select')&&!busy){selected=ours.find(function(c){return Number(c.campaign_id)===Number(ev.target.value);})||selected;cid=selected&&selected.campaign_id;peer=Object.assign({},selected&&selected.preferred);version++;paint();}});
   layer.addEventListener('click',async function(ev){var b=ev.target.closest('button');if(!b||busy||actor!==U.auth())return;if(b.hasAttribute('data-mw-overview')){openOverview();return;}if(b.hasAttribute('data-mw-view')){openScenario(b.dataset.mwView);return;}if(b.hasAttribute('data-mw-keys')){openKeys();return;}if(b.hasAttribute('data-mw-money')){openMoney();return;}if(b.hasAttribute('data-mw-impression')){openImpression();return;}if(b.hasAttribute('data-mw-admit')){U.sheet(t(cfg.queue_expected?'ldxQueueNotice':options.mode==='instant'&&!explicit()?'mwAuto':'mwByApproval'),'<p>'+e(t(cfg.queue_expected?'ldxQueueNotice':options.mode==='instant'&&!explicit()?'mwAutoHint':'mwApprovalHint'))+'</p>'+(cfg.queue_expected?'':('<p>'+e(t('ldMoneyAtAccept'))+'</p>')),{presentation:'dialog'});return;}if(b.hasAttribute('data-mw-day-edit')){var field=body.querySelector('[data-ld-range=target]');if(field)field.focus();return;}if(b.hasAttribute('data-mw-campaign-info')){openOverview();return;}if(b.hasAttribute('data-mw-edit')){editing=true;paint();return;}if(b.hasAttribute('data-mw-reset-route')){reload(null,initialCampaign,true);return;}if(b.dataset.ldPresetDay){(b.dataset.ldPresetDay==='target'?target:peer).days=Number(b.dataset.value);version++;paint();return;}if(b.hasAttribute('data-ld-own')){var choose=options.market_projects?.length?LiveDealForm.chooseMarketProject:LiveDealForm.choose;choose(options,function(app){if(app!==Number(options.proposer_app_id))reload(app);});return;}if(b.hasAttribute('data-ld-route')){reload(null,Number(b.dataset.ldRoute));return;}if(b.dataset.ldDelta){var value=b.dataset.ldDelta==='target'?target:peer,opt=b.dataset.ldDelta==='target'?cfg.target:selected;value.days=Math.max(Number(opt.min_days),Math.min(Number(opt.max_days),value.days+Number(b.dataset.value)));version++;paint();return;}if(b.hasAttribute('data-ld-pro')){pro=!pro;if(!pro){bonus=0;pay='none';}version++;paint();return;}if(b.dataset.ldSource){var sourceValue=b.dataset.value;if(market&&!pro&&b.dataset.ldSource==='target'&&!cfg.target.sources.includes(sourceValue)){var route=(cfg.target_routes||[]).find(function(r){return r.available!==false&&(r.sources||[]).includes(sourceValue);});if(route)reload(null,Number(route.campaign_id),false,sourceValue);return;}(b.dataset.ldSource==='target'?target:peer).source=sourceValue;version++;paint();return;}if(b.dataset.ldReview){(b.dataset.ldReview==='target'?target:peer).review_mode=b.dataset.value;version++;paint();return;}if(b.hasAttribute('data-ld-campaign')){selected=ours[Number(b.dataset.ldCampaign)];cid=selected.campaign_id;peer=Object.assign({},selected.preferred);version++;paint();return;}if(!b.hasAttribute('data-ld-send')||!valid())return;if(market&&editing){editing=false;paint();layer.querySelector('.lm-sheet-body').scrollTop=0;return;}
    var choice={target:target,asymmetric:pro,balancing_bust:pro?bonus:0,proposer_campaign_id:cid};if(pro){choice.proposer=peer;if(bonus)choice.balancing_from=(pay==='offer')===(!!cfg.actor_target_owner)?'target':'proposer';}if(!attempt||attempt.version!==version)attempt={version:version,key:uuid()};busy=true;paint();try{var result=options.offer?await U.api('/live-exchanges/'+options.offer.offer_id+'/counter','POST',{revision:options.offer.deal.revision,request_key:attempt.key,proposal:choice}):await U.api('/live-exchanges/'+(options.mode==='instant'&&!explicit()?'instant':'request'),'POST',{target_app_id:options.target_app_id,proposer_app_id:options.proposer_app_id,campaign_id:cfg.target.campaign_id||options.campaign_id,request_key:attempt.key,proposal:choice});recentOptions.clear();if(actor!==U.auth()){done=true;resolve(null);return;}if(!layer.isConnected){if(window.LiveExchanges)LiveExchanges.load(true);window.dispatchEvent(new CustomEvent('live-market:changed'));return;}done=true;U.close(layer);resolve(result);}catch(err){if(layer.isConnected){var key='ldErr_'+err.message;body.querySelector('[data-ld-error]').textContent=t(key)===key?t('lmUnavailable'):t(key);}}finally{busy=false;if(layer.isConnected){var errorText=body.querySelector('[data-ld-error]').textContent;paint();body.querySelector('[data-ld-error]').textContent=errorText;layer.querySelector('[data-ld-send]').focus({preventScroll:true});}}
   });if(!current&&!ours.some(compatible)&&cfg.pro_available)pro=true;paint();
  });
 }
 window.LiveDealUI={open:open,readOptions:readOptions,peekOptions:peekOptions,readProjects:readProjects,peekProjects:peekProjects,comparison:comparison,summary:summary,text:text,tracks:tracks,projectPair:projectPair,targetOwner:targetOwner};
})();
