const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'C:/Users/moska/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const {marketFixture}=require('./fixtures/live-market-fixture.cjs');
const root=path.resolve(__dirname,'..'),out=path.resolve(root,'../phase2-market-split-status-20261212');fs.mkdirSync(out,{recursive:true});
function decorate(row){return {...row,package_name:'com.example.notes',icon_url:'https://cdn.fixture/icon.svg',
 passport:{title:row.name,category:'Productivity',content_type:'app',app_size_text:'24 MB',description:'Plan notes. <script>Never execute</script>',rating:4.6,ratings:120,
 screenshots_preview:['https://cdn.fixture/screen.svg']},owner_public:{user_id:row.app_id===100?881:882,full_name:'Alex Morgan',username:'developer',reliability_index:94,karma:26.9,contribution_score:57,sprint_rank:row.app_id===100?2:0,sprint_score:row.app_id===100?42:0,trust:{score:92,level:'high',is_newbie:false,capped_by_reliability:false,sprint_rank:row.app_id===100?2:null,sprint_score:row.app_id===100?42:0},bugs_count:3,ideas_count:2,play_reviews_count:4,five_screens_count:5,text_reports_count:6,video_reports_count:7},owner_activity:{status:'online',hours_ago:2}};}
const activity={enabled:true,title:'Reminder check',open_day:5,proof_mode:'screenshot',steps:[{text:'Set a reminder'},{text:'Check notification',require_proof:true,question:{type:'text',prompt:'Did it fire?'}}]};
const routeBase={campaign_id:200,name:'Preferred route',offer_type:'mutual',source:'link',allowed_sources:['link'],min_days:7,max_days:28,duration_days:14,preferred_track:{days:14,source:'link'},control_day_count:3,retention:{checkpoint_mode:'count',checkpoint_count:2},
   ready:true,request_queue:true,instant_install:true,scheduled_cooldown:true,available:true,scenario_enabled:true,activity,route_priority:true};
const child={...routeBase,campaign_id:201,parent_campaign_id:200,route_priority:false,source:'web',allowed_sources:['web','keywords'],preferred_track:{days:14,source:'web'},activity:{...activity,title:'Accessibility walkthrough',proof_mode:'video'}};
const contract={...routeBase,campaign_id:305,offer_type:'contract',schemaVersion:6,reward_min:140,reward_max:350};
const fixed={...routeBase,campaign_id:209,min_days:14,max_days:14,allowed_sources:['link'],activity:{enabled:false},scenario_enabled:false,scheduled_cooldown:false,instant_install:false};
const bridge={...fixed,campaign_id:199,kind:'closed_bridge',closed_test_compatible:true,control_day_count:5};
function retryShot(proto){const orig=proto.screenshot;proto.screenshot=async function(opts){let last;for(let i=0;i<5;i++){try{return await orig.call(this,opts);}catch(error){last=error;await new Promise(resolve=>setTimeout(resolve,300*(i+1)));}}throw last;};}
(async()=>{const browser=await chromium.launch({headless:true,channel:'chrome'});try{
 for(const lang of (process.env.MARKET_TEST_LANG||'ru,en').split(','))for(const width of (process.env.MARKET_TEST_WIDTH||'320,360,390,430').split(',').map(Number)){
  const page=await browser.newPage({viewport:{width,height:844}}),errors=[],queries=[],feedReads=[],dealReads=[];
  if(lang==='ru'&&width===360){retryShot(Object.getPrototypeOf(page));retryShot(Object.getPrototypeOf(page.locator('body')));}
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(lang=>{window.Telegram={WebApp:{initDataUnsafe:{user:{id:880,language_code:lang}},themeParams:{},colorScheme:'dark',expand(){},ready(){},onEvent(){},offEvent(){},BackButton:{show(){},hide(){},onClick(fn){window.tgBack=fn;},offClick(){}}}};},lang);
  await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.hostname==='cdn.fixture')return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="160" height="260"><rect width="160" height="260" rx="20" fill="#37b9a2"/><text x="32" y="140" fill="white" font-size="40">N</text></svg>'});
   if(url.pathname==='/api/events')return route.fulfill({json:{events:[
    {created_at:new Date(Date.now()-25*60*1000).toISOString(),text_ru:'<b>Новая лига</b> · Orbit Notes перешёл в Tier 3',text_en:'<b>New league</b> · Orbit Notes moved to Tier 3'},
    {created_at:new Date(Date.now()-45*60*1000).toISOString(),text_ru:'<b>Опубликовано приложение</b> · Pocket Journal',text_en:'<b>App published</b> · Pocket Journal'}
   ]}});
   if(url.pathname==='/api/stats/countries')return route.fulfill({json:{status:'success',total_registered:168,total_active:42,
    countries:[{country_code:'US',total_count:76,active_count:18},{country_code:'TH',total_count:52,active_count:16},{country_code:'BR',total_count:40,active_count:8}]}});
   if(url.pathname==='/api/live-market/apps/100')return route.fulfill({json:{status:'success',result:{app_id:100,name:'Orbit Notes 100',package_name:'com.example.notes',min_android_version:10,description:'Full lazy description for Orbit Notes.',screenshots:['https://cdn.fixture/screen.svg'],passport:{rating:4.6,ratings:120},impressions:{rated:6,rating:4.8,criteria:[4.9,4.7,4.8]},public_reviews:[{scores:[5,5,5],text:'Clean UX and reliable offline sync.'}],my_history:{runs_count:2,days_completed:14}}}});
   if(url.pathname==='/api/live-market/catalogue')return route.fulfill({json:{status:'success',rows:[
    decorate({app_id:9999,name:'Published app without an offer',phase:'live'}),
    decorate({app_id:9998,name:'Live app in Tier 2',phase:'live',scoring:{tier:2}}),
    decorate({app_id:9997,name:'Live app in Tier 4',phase:'live',scoring:{tier:4}})
   ],has_more:false}});
   if(url.pathname==='/api/live-deal-projects'){dealReads.push('projects');return route.fulfill({json:{status:'success',result:[{app_id:42,name:'My Notes',phase:'live',tier:3,pro_available:true,pro_reason:'tier3_plus',compatibility:'symmetric'},{app_id:110,name:'Other Notes',phase:'live',tier:5,pro_available:false,pro_reason:'tier_below_3',compatibility:'symmetric'}]}});}
   if(url.pathname==='/api/live-deal-options'){
    const campaign=Number(url.searchParams.get('campaign_id')), item=campaign===201?child:campaign===199?bridge:campaign===209?fixed:routeBase;
    dealReads.push(campaign);
    const target={...item,sources:item.allowed_sources,preferred:item.preferred_track,review_mode:'off',impression:{mode:'voluntary',bonus:20},control_days:[1,8,14]};
    return route.fulfill({json:{status:'success',result:{target_name:'Orbit Notes 100',actor_target_owner:false,target_phase:'live',proposer_phase:'live',proposer_name:'My Notes',queue_expected:true,compatibility:'symmetric',pro_available:true,
      target,proposer_campaigns:[{...target,campaign_id:999,sources:['link','web'],activity:campaign===209?{enabled:false}:activity,retention:{checkpoint_mode:'count',checkpoint_count:3}},{...target,campaign_id:1001,sources:['link'],activity:{enabled:false},preferred:{days:14,source:'link'}}],target_routes:[{campaign_id:200,route_priority:true,name:'Preferred route'},{campaign_id:201,name:'Accessibility walkthrough'}]}}});
   }
   if(url.pathname==='/api/live-contract-campaigns/305/quote'){
    const days=Number(url.searchParams.get('days'));
    return route.fulfill({json:{status:'success',result:{revision:1,terms_hash:'fixture-hash',funded:true,growth_funded:true,selected:{track_reward:days*10,control_days:[1,days],hold_total:30,components:{review:0},scenario_enabled:true,scenario_preview:activity}}}});
   }
   if(url.pathname==='/api/live-market/snapshot'){
    queries.push(Object.fromEntries(url.searchParams));const data=marketFixture(40,url.searchParams,true);
    const league={};for(let tier=1;tier<=5;tier++){league[String(tier)]=data.ranking.filter(p=>p.scoring.tier===tier).slice(0,10);if(tier<=2)league[String(tier)]=[{...decorate(marketFixture(40,new URLSearchParams(),true).ranking[0]),app_id:9000+tier,own:false,scoring:{...marketFixture(40,new URLSearchParams(),true).ranking[0].scoring,market_score:1050-tier*200,tier}}];}
    data.league_previews=league;data.league_totals=Object.fromEntries(Object.entries(league).map(([k,v])=>[k,v.length]));
    if(url.searchParams.get('tier_group')){data.ranking=league[url.searchParams.get('tier_group')]||[];data.queue=data.ranking.filter(p=>!p.own);}
    if(url.searchParams.has('app_id'))data.ranking=[decorate({...marketFixture(40,new URLSearchParams(),true).ranking[1],app_id:Number(url.searchParams.get('app_id'))})];
    for(const k of ['ranking','queue','radar'])data[k]=data[k].map(row=>{
      const item=decorate(row);
      if(row.own){
        const ownTier=Number(item.app_id)===110?5:(item.scoring?.tier||3);
        item.scoring={...(item.scoring||{}),tier:ownTier};
        item.pro_available=ownTier<=3;
        item.pro_reason=item.pro_available?'tier3_plus':'tier_below_3';
        item.offers=[{...routeBase,campaign_id:999,allowed_sources:['link','web']}];
      }
      else if(row.app_id===100){item.min_android_version=10;item.target_lang='RU';item.instructions='Check offline sync.';item.offers=[bridge,routeBase,child,contract];}
      else if(row.app_id===102){item.offers=[{...routeBase,campaign_id:202,country:'TH',impression:{mode:'mutual',bonus:20},allowed_sources:['link','web','keywords']}];}
      else if(row.app_id===101){item.name='Very Long Decision Planner and Independent Offline Journal';item.offers=[fixed];item.owner_public={user_id:882};}
      else item.offers=row.offers;
      if(!row.own&&url.searchParams.has('offer_mode'))item.offers=item.offers.filter(o=>(o.offer_type==='contract')===(url.searchParams.get('offer_mode')==='contract'));
      return item;
    }).filter(p=>p.own||p.offers.length);
    if(url.searchParams.get('search'))for(const k of ['ranking','queue'])data[k]=data[k].filter(p=>p.name.toLowerCase().includes(url.searchParams.get('search').toLowerCase()));
    return route.fulfill({json:data});
   }
   if(/^\/api\/(feed\/(mutual|bounty)\/|guest-apps$)/.test(url.pathname)){feedReads.push(url.pathname);assert.equal(url.searchParams.get('init_data'),'signed-fixture','Legacy market reads must carry the signed actor');}
   if(url.pathname==='/api/guest-apps')return route.fulfill({json:{status:'success',items:[{id:'4c3e5189-c424-4929-ab2e-63adf648cd39',name:'Guest Notes',package_name:'com.example.guest'}],total:1}});
   if(url.pathname.startsWith('/api/'))return route.fulfill({json:{status:'success',projects:[],tests:[],result:[],countries:[]}});
   if(url.hostname!=='fixture.local')return route.fulfill({contentType:'application/javascript',body:''});
   const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));assert(file.startsWith(root+path.sep));
   return route.fulfill({contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});
  });
  await page.goto('http://fixture.local/',{waitUntil:'load'});
  await page.waitForSelector('#no-username-overlay.active');
  await page.evaluate(lang=>{
   document.getElementById('no-username-overlay').classList.remove('active');document.getElementById('no-username-overlay').style.display='none';
   window.lang=lang;window.API_BASE='/api';window.userId=880;window.getTelegramInitDataRaw=()=> 'signed-fixture';
   window.myProjects=[{id:42,name:'My Notes',phase:'live',status:'active',tier:3,pro_available:true,pro_reason:'tier3_plus'},{id:110,name:'Other Notes',phase:'live',status:'active',tier:5,pro_available:false,pro_reason:'tier_below_3'}];window.myTests=[];
   const make=(id,extra={})=>({id,app_id:id,name:'Closed Notes '+id,package_name:'com.example.notes',owner_id:881,owner_full_name:'Developer',owner_username:'developer',status:'active',phase:'testing',current_day:11,limit_mutual:12,mutual_testers_count:4,target_lang:'ALL',test_mode:'google_group',...extra});
   window.mutualSeeking=Array.from({length:9},(_,i)=>make(1000+i,
    i===0?{google_sync_day:11,last_sync_date:'2026-12-14',test_mode:'email_list',request_reviews:true,extra_reports_enabled:true,extra_reports_reward:10,min_android_version:10,instructions:'Check login'}:
    i===1?{owner_bot_unreachable:true,google_sync_day:12,last_sync_date:'2026-12-14',purchased_protection_days:3,request_reviews:true}:
    i===2?{has_access_issue:true,access_issue_kind:'paid_license_misconfigured'}:
    i===3?{google_sync_day:1,last_sync_date:null}:{}));window.mutualReturns=[make(1020)];window.mutualPrelaunch=[make(1021)];window.mutualIsolated=[make(1022,{showcase_read_only:true})];window.bountyContracts=[make(1030,{bounty_per_tester:160,limit_bounty:3})];window.guestProjects=[{id:'4c3e5189-c424-4929-ab2e-63adf648cd39',name:'Guest Notes',package_name:'com.example.guest',owner_username:'guest',owner_telegram_id:882,category:'game'}];
   document.querySelectorAll('.tab-content').forEach(n=>n.classList.remove('active'));document.getElementById('tab-market').classList.add('active');
   document.querySelectorAll('.bottom-nav .nav-item').forEach((n,i)=>n.classList.toggle('active',i===2));
   window.ShowcaseGeo.openPicker=o=>o.onChoose('TH');
   window.openMassInviteModal=id=>{window.selectedMassApp=id;LiveMarketUI.sheet('Mass Invite','<p>Project '+id+'</p>');};
   window.openAttractTestersSheet=id=>{window.selectedMassApp=id;LiveMarketUI.sheet('Recruitment','<p>Project '+id+'</p>');};
   window.getContractPossibleTotalReward=bounty=>({total:bounty+75});
   window.fetchContributionCurrent=async()=>({status:'success',leaderboard:[{user_id:881,rank:2}]});
   LiveMarket.mount(true);
  },lang);
  await page.waitForSelector('.mw-card[data-mw-card="app:100"]');
  await page.waitForFunction(()=>!document.querySelector('.mk-sync'));
  await page.route('**/api/live-market/snapshot?*',async route=>{
   await new Promise(resolve=>setTimeout(resolve,500));
   return route.fallback();
  });
  await page.evaluate(()=>{window.LiveMarket.refresh();});
  await page.locator('.mw-cached-results[aria-busy=true]').waitFor();
  assert(await page.locator('.mw-cached-results[inert] .mw-card').count());
  await page.waitForFunction(()=>!document.querySelector('.mw-cached-results'));
  await page.unroute('**/api/live-market/snapshot?*');

  await page.waitForTimeout(150);
  const fits=async()=>assert.equal(JSON.stringify(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('.lm-sheet,.lm-sheet-body')].filter(el=>el.scrollWidth>el.clientWidth).map(el=>[el.className,el.clientWidth,el.scrollWidth,[...el.querySelectorAll('*')].filter(child=>child.getBoundingClientRect().right>innerWidth+1).slice(0,12).map(child=>child.className?.baseVal||child.className)]))), '[]','No horizontal overflow');
  const shot=async key=>{if(width===390)await page.screenshot({path:path.join(out,key+'-'+lang+'.png')});};
  const market=page.locator('#market-storefront');
  const live=page.locator('.mw-card[data-mw-card="app:100"]');
  const rangePresentation=await page.evaluate(()=>{
   const view={};
   const rows=[
    {campaign_id:1,offer_type:'contract',source:'link',allowed_sources:['link'],min_days:7,max_days:10,ready:true},
    {campaign_id:2,offer_type:'contract',source:'web',allowed_sources:['web'],min_days:21,max_days:28,ready:true}
   ];
   const row={_kind:'live',_key:'app:500',name:'Range example'};
   const model=MarketWorkspace.recommendation(row,rows,{view,mode:'contracts',projects:[]});
   return MarketWorkspace.appCard(row,model,{mode:'contracts',owner:{},activity:'',projects:[],available:true});
  });
  assert.match(rangePresentation,/7–10.*21–28/);
  assert.doesNotMatch(rangePresentation,/7–28/);
  const bridgeDays=await page.evaluate(() => {
   const row={_kind:'live', _key:'app:500', name:'Mixed routes'};
   const offers=[
    {campaign_id:1,offer_type:'mutual',kind:'closed_bridge',ready:true,min_days:14,max_days:14,source:'link'},
    {campaign_id:2,offer_type:'mutual',kind:'custom',ready:true,min_days:26,max_days:35,source:'web',scenario_enabled:true}
   ];
   const projects=[{id:741,phase:'testing'}];
   const model=MarketWorkspace.recommendation(row,offers,{view:{},mode:'mutual',projects,projectSelected:true});
   return {campaign:model.campaign,inspectRoute:model.inspectRoute,days:model.days};
  });
  assert.deepEqual(bridgeDays,{campaign:1,inspectRoute:true,days:14});
  assert.equal(await market.locator('[data-mw-mode=mutual]').getAttribute('aria-pressed'),'true');
  assert.equal(await market.locator('[data-mw-mode=contracts] svg').count(),1);
  assert.equal(await market.locator('[data-mw-phase=all]').getAttribute('aria-pressed'),'true');
  assert.equal(await market.locator('[data-mw-recruit]').getAttribute('aria-haspopup'),'dialog');
  assert.equal(await market.locator('.mw-secondary #showcase-active-tests').count(),1);
  assert.equal(await market.locator('[data-mk-search]').count(),0);
  assert.equal(await live.locator('[data-mw-terms]').count(),4);
  assert.equal(await live.locator('.mw-kpi-well').count(),1);
  assert.equal(await live.locator('.mw-kpi-grid.is-three-col').count(),1);
  assert.match(await live.locator('.mw-kpi-grid').innerText(),/7–28/);
  assert.match(await live.locator('.mw-kpi-grid').innerText(),/Мост|Bridge/i);
  assert.equal(await live.locator('.mw-kpi-cell.is-bridge[data-mw-bridge]').count(),1);
  assert.match(await live.locator('.mw-base-rows').innerText(),/Сценарий|Scenario/);
  assert.equal(await live.locator('.mw-base-row.is-install .mw-alt-count').count(),1);
  assert.equal(await live.locator('.mw-more-chip').count(),1);
  assert.equal(await page.locator('.mw-card[data-mw-card="app:101"] [data-mw-terms]').count(),0);
  assert.equal(await live.locator('[data-mw-status] svg').count(),2);
  assert.equal(await live.locator('.mw-trust-pill').count(),1);
  assert.match(await live.locator('.mw-trust-pill').innerText(),/92%/);
  assert.equal(await live.locator('.mw-status').count(),0);
  assert(await market.locator('.mw-offer-list .mw-card').count()<=15,'Offers are revealed in batches');
  await market.locator('[data-mw-phase=closed]').click();
  assert.equal(await market.locator('.mw-card[data-mw-card="app:1000"]').count(),1);
  assert.match(await market.locator('.mw-card[data-mw-card="app:1000"] .mw-icon-badge.is-sync').innerText(),/D11/);
  assert.match(await market.locator('.mw-card[data-mw-card="app:1000"] .mw-well-footer').innerText(),/Google Play тест-отзыв|Google Play test review/);
  assert.equal(await market.locator('.mw-card[data-mw-card="app:1000"] .mw-more-chip').count(),1);
  assert.match(await market.locator('.mw-card[data-mw-card="app:1001"] .mw-icon-badge.is-prot').innerText(),/\+3/);
  assert.equal(await market.locator('.mw-card[data-mw-card="app:1003"] .mw-icon-badge').count(),0,'Unsynced closed cards (even with default day=1 and no last_sync_date) show no D1 badge');
  assert.match(await market.locator('.mw-card[data-mw-card="app:1001"] .mw-identity strong').innerText(),/Closed Notes 1001/);
  if(width===390){
   await market.locator('.mw-card[data-mw-card="app:1000"]').screenshot({path:path.join(out,'closed-chips-showcase-'+lang+'.png')});
   await market.locator('.mw-card[data-mw-card="app:1002"]').screenshot({path:path.join(out,'access-issue-card-'+lang+'.png')});
  }
  await fits();await shot('closed-feed');
  await market.locator('[data-mk-bot]').first().click();
  await page.evaluate(()=>document.querySelectorAll('.toast,.show-toast,#toast,#custom-toast').forEach(n=>{clearTimeout(n._timeout);clearTimeout(n._reshowTimeout);n.remove();}));
  await market.locator('[data-mk-access]').first().click();
  await page.waitForSelector('#custom-alert-overlay.active');
  assert.match(await page.locator('#custom-alert-overlay').innerText(),/Google Play|лиценз|Paid|доступа|access/i);
  await page.evaluate(()=>document.getElementById('custom-alert-overlay').classList.remove('active'));
  await market.locator('[data-mk-author]').click();
  assert.equal(await page.locator('[data-mk-author-choice="v:league_tier"]').count(),0,'Live league filter hidden in Closed phase');
  await page.keyboard.press('Escape');
  await market.locator('[data-mw-phase=all]').click();
  const statusVariants=await page.evaluate(()=>{
   const make=(offer,contract=false)=>{
    const row={_kind:'live',_key:'app:900',name:'Example'};
    const model=MarketWorkspace.recommendation(row,[offer],{view:{},mode:contract?'contracts':'mutual',projects:[]});
    return MarketWorkspace.appCard(row,model,{mode:contract?'contracts':'mutual',owner:{},projects:[{id:1}],available:true});
   };
   const base={campaign_id:1,offer_type:'mutual',source:'link',ready:true};
   return [make({...base,instant_install:true}),make(base),make({...base,instant_install:true,scheduled_cooldown:true}),make({...base,scheduled_cooldown:true}),make({...base,offer_type:'contract'},true)];
  });
  assert.match(statusVariants[0],/data-mw-status="auto"/);
  assert.doesNotMatch(statusVariants[1],/data-mw-status=/);
  assert.match(statusVariants[2],/data-mw-status="auto,schedule"/);
  assert.match(statusVariants[3],/data-mw-status="schedule"/);
  assert.doesNotMatch(statusVariants[4],/data-mw-status/);
  const keys=await market.locator('.mw-card').evaluateAll(nodes=>nodes.map(n=>n.dataset.mwCard));
  assert.equal(new Set(keys).size,keys.length);
  assert((await market.locator('.mw-card').first().boundingBox()).y < 500);
  await fits();
  if(width===390){await market.locator('[data-mw-phase=live]').click();await shot('market');if(await market.locator('.mw-card[data-mw-card="app:102"]').count())await market.locator('.mw-card[data-mw-card="app:102"]').screenshot({path:path.join(out,'live-review-showcase-'+lang+'.png')});await market.locator('[data-mw-phase=all]').click();}
  const beforeStatus=dealReads.length;
  await live.locator('[data-mw-status]').click();
  assert.equal(await page.locator('.mw-status-explanation').count(),2);
  assert.equal(dealReads.length,beforeStatus,'Status info does not initiate exchange');
  await shot('status-info');
  assert.match(await page.locator('.mw-status-explanation').first().innerText(),/Автопринятие|Auto-accept/);
  await page.keyboard.press('Escape');
  await live.locator('[data-mw-open-tab="owner"]').click();
  await page.waitForSelector('.mw-owner-tab-card');
  assert.equal(await page.locator('[data-mw-sheet-tab="owner"]').getAttribute('aria-selected'),'true');
  assert.match(await page.locator('.mw-owner-tab-card').innerText(),/Alex Morgan/);
  assert.match(await page.locator('.mw-owner-tab-card').innerText(),/@developer/);
  assert.equal(await page.locator('.mw-owner-stat').count(),3);
  await fits();await shot('reputation');
  await page.keyboard.press('Escape');
  if(await page.locator('.mw-deal-sheet').count())await page.locator('.mw-deal-sheet [data-lm-close]').click();
  await live.locator('[data-mw-confirm]').click();
  await page.waitForSelector('.mw-deal-summary');
  assert.deepEqual(dealReads,[200],'A known pair loads authoritative Live options directly, even with a priority bridge');
  assert.equal(await page.locator('.mw-deal-summary .mw-side-task').count(),2);
  assert.equal(await page.locator('.ldx-track').count(),0);
  await fits();await shot('confirmation');
  await page.locator('[data-mw-sheet-tab="overview"]').click();
  await page.waitForFunction(()=>document.querySelector('.mwx-desc')?.textContent.includes('Full lazy description'));
  assert.equal(await page.locator('.mwx-store span').count(),2);
  assert.equal(await page.locator('.mwx-criteria-grid > div').count(),3);
  assert.equal(await page.locator('.mwx-reviews-acc').count(),1);
  assert.equal(await page.locator('.mwx-history-note').count(),1);
  await shot('app-overview');
  await page.locator('[data-mw-sheet-tab="owner"]').click();
  assert.match(await page.locator('[data-mw-sheet-tab="owner"]').innerText(),/Разработчик|Developer/);
  assert.equal(await page.locator('.mw-trust-card').count(),1);
  assert.equal(await page.locator('.mw-trust-summary').count(),1);
  assert.equal(await page.locator('[data-mw-sprint-callout]').count(),1);
  assert.equal(await page.locator('.mw-owner-tab-card details').count(),0,'Contribution accordion header is not duplicated');
  assert.doesNotMatch(await page.locator('.mw-owner-stats').innerText(),/разработчика/i);
  await page.locator('[data-mw-toggle-contrib]').click();
  assert.equal(await page.locator('[data-mw-contrib-drawer]').isHidden(),false);
  await shot('owner-tab');
  await page.locator('[data-mw-dossier-user]').click();
  await page.waitForSelector('#dossier-modal.active');
  assert.equal(await page.evaluate(()=>Number(getComputedStyle(document.querySelector('#dossier-modal')).zIndex)>Number(getComputedStyle(document.querySelector('.mw-deal-sheet')).zIndex)),true,'Dossier appears above unified sheet');
  await shot('owner-dossier');
  await page.evaluate(()=>closeDossierModal());
  await page.locator('[data-mw-sheet-tab="terms"]').click();
  await page.locator('[data-mw-edit]').click();
  assert.equal(await page.locator('.mw-deal-sheet [data-mw-refresh]').count(),1);
  assert.equal(await page.locator('.mw-deal-sheet [data-mw-reset-route]').count(),0);
  assert.equal(await page.locator('.mw-deal-summary').count(),0);
  assert.equal(await page.locator('[data-mw-econ-strip]').count(),1);
  assert.equal(await page.locator('[data-ld-range=target]').count(),1);
  await page.locator('[data-ld-preset-day=target][data-value="21"]').click();
  assert.match(await page.locator('[data-mw-day-edit]').innerText(),/21/);
  await page.locator('[data-ld-delta=target][data-value="-1"]').click();
  assert.match(await page.locator('[data-mw-day-edit]').innerText(),/20/);
  assert(await page.locator('[data-mw-report-track=target] .mw-tl-node').count()>=2);
  await page.locator('[data-ld-range=target]').fill('19');
  assert.match(await page.locator('[data-mw-day-edit]').innerText(),/19/);
  await page.locator('[data-ld-source=target][data-value=web]').click();
  await page.waitForFunction(()=>document.querySelector('[data-ld-route-select]')?.value==='201');
  assert.equal(await page.locator('[data-ld-source=target][data-value=web]').getAttribute('aria-checked'),'true');
  assert.match(await page.locator('[data-ld-route-select] option:checked').innerText(),/Accessibility walkthrough/);
  await page.locator('[data-mw-keys=target]').click();
  assert.match(await page.locator('.lm-centered-dialog').innerText(),/Google|бренд|brand/i);
  await page.keyboard.press('Escape');
  await page.locator('[data-ld-send]').click();
  await page.waitForSelector('.mw-deal-summary');
  assert.equal(await page.locator('.mw-back-edit[data-mw-edit]').count(),1);
  await page.keyboard.press('Escape');
  await page.waitForSelector('[data-ld-range=target]');
  await page.locator('.lm-sheet-body').evaluate(node=>{node.scrollTop=0;});
  await fits();await shot('terms');
  await page.locator('[data-ld-route-select]').scrollIntoViewIfNeeded();
  await shot('scenario-options');
  await page.locator('[data-mw-route-picker="target"]').click();
  await page.locator('.mwx-picker-opt').first().waitFor();
  await shot('scenario-picker');
  await page.keyboard.press('Escape');
  await page.locator('.mw-deal-sheet [data-ld-own]').click();
  await page.locator('.mwx-own-card').first().waitFor();
  await shot('own-projects-pro');
  await page.locator('.mwx-own-card [data-mw-pro-info]').first().click();
  await page.locator('.mwx-dialog-card').first().waitFor();
  await shot('own-pro-explain');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.locator('[data-mwx-mode=pro]').click();
  const panel=page.locator('.mw-deal-sheet');
  assert.equal(await panel.locator('.ldx-columns').count(),0);
  assert.equal(await panel.locator('.mwx-install .mwx-part').count(),2);
  const sides=await panel.locator('.mwx-install .mwx-part').evaluateAll(nodes=>nodes.map(node=>({x:node.getBoundingClientRect().x,w:node.getBoundingClientRect().width,y:node.getBoundingClientRect().y})));
  assert(sides[0].x===sides[1].x&&sides[0].w===sides[1].w&&sides[0].y<sides[1].y);
  await panel.locator('[data-ld-source=proposer][data-value=link]').click();
  await panel.locator('[data-ld-range=proposer]').fill('14');
  assert.match(await panel.locator('[data-mw-day-edit="proposer"]').innerText(),/14/);
  assert.match(await panel.locator('[data-mw-day-edit="target"]').innerText(),/19/);
  assert.equal(await panel.locator('.mwx-asym-banner').count(),1);
  await panel.locator('[data-mwx-pay=offer]').click();
  await panel.locator('[data-ld-bonus]').fill('30');
  await fits();
  if(width===390){
   await page.setViewportSize({width,height:1580});
   await panel.locator('.lm-sheet-body').evaluate(node=>{node.scrollTop=0;});
   await shot('pro-full');
   await page.setViewportSize({width,height:844});
  }
  assert.match(await panel.locator('[data-mw-impression] small').innerText(),/По желанию|Optional/);
  await panel.locator('[data-mw-money]').click();
  assert.match(await page.locator('.mwx-money').innerText(),/Бонус мне за отклик|My response bonus/);
  await shot('pro-economy');
  await page.keyboard.press('Escape');
  assert.equal(await panel.locator('[data-mwx-mode=pro]').getAttribute('aria-pressed'),'true');
  assert.equal(await panel.locator('[data-ld-bonus]').inputValue(),'30');
  await panel.locator('[data-mw-view=target]').click();
  assert.match(await page.locator('.mwx-scenario').first().innerText(),/Did it fire/);
  await shot('pro-scenario');
  await page.keyboard.press('Escape');
  await panel.locator('[data-mwx-mode=symmetric]').click();
  await page.locator('[data-mwx-confirm-sym]').click();
  assert.equal(await panel.locator('[data-ld-range=proposer]').count(),0);
  const readsBefore=dealReads.length;
  await panel.locator('[data-ld-source=target][data-value=keywords]').click();
  assert.equal(await panel.locator('[data-mwx-mode=pro]').getAttribute('aria-pressed'),'false');
  await shot('pro-transition');
  await page.locator('[data-mwx-accept-pro]').click();
  assert.equal(await panel.locator('[data-ld-source=target][data-value=keywords]').getAttribute('aria-checked'),'true');
  assert.equal(await panel.locator('[data-ld-bonus]').inputValue(),'30');
  await panel.locator('[data-ld-campaign-select]').selectOption('1001');
  assert.equal(await panel.locator('[data-mwx-mode=pro]').getAttribute('aria-pressed'),'true');
  assert.equal(await panel.locator('[data-ld-send]').isDisabled(),true);
  await panel.locator('[data-mwx-pay=request]').click();
  assert.equal(await panel.locator('[data-ld-send]').isDisabled(),false);
  assert.match(await panel.locator('.mwx-scene-cost b').innerText(),/\+30/);
  assert.match(await panel.locator('.mwx-scene-cost').innerText(),/из индивидуальной доплаты|from individual payment/);
  await panel.locator('[data-mw-money]').click();
  assert.match(await page.locator('.mwx-money').innerText(),/одна выплата|one payment/i);
  await page.keyboard.press('Escape');
  assert.equal(dealReads.length,readsBefore,'Changing modes, return campaign and payment reuses signed options');
  if(width===390){
   await page.setViewportSize({width,height:1510});
   await panel.locator('.lm-sheet-body').evaluate(node=>{node.scrollTop=0;});
   await shot('pro-one-sided');
   await page.setViewportSize({width,height:844});
  }
  await page.locator('.mw-deal-sheet [data-lm-close]').click();
  await page.evaluate(()=>scrollTo(0,0));
  if(width===390){
   await page.evaluate(()=>{void LiveDealUI.open({market:true,editing:true,flexible:false,target_app_id:101,
    proposer_app_id:42,campaign_id:209,market_routes:[{campaign_id:209,allowed_sources:['link'],available:true}]});});
   const fixedPanel=page.locator('.mw-deal-sheet');
   await fixedPanel.locator('.mwx-retain').waitFor();
   assert.equal(await fixedPanel.locator('[data-ld-range]').count(),0);
   assert.equal(await fixedPanel.locator('.mwx-sources').count(),0);
   assert.equal(await fixedPanel.locator('.mw-fixed-term').count(),1);
   await shot('fixed-terms');
   await fixedPanel.locator('[data-lm-close]').click();
  }
  await market.locator('.mw-secondary > summary').click();
  await market.locator('[data-mw-load-guests]').click();
  await page.locator('.lm-sheet .mk-guest-card').getByText('Guest Notes').waitFor();
  await page.keyboard.press('Escape');
  const requestsBeforeProjectChange=queries.length;
  await market.locator('[data-mw-project-context]').selectOption('42');
  assert.equal(await market.locator('.mw-project-icon img').count(),1);
  assert.equal(queries.length,requestsBeforeProjectChange,'Changing the project redraws from the current snapshot');
  await market.locator('[data-mw-recruit]').click();
  await fits();await shot('recruitment');
  assert.equal(await page.evaluate(()=>window.selectedMassApp),42);
  await page.keyboard.press('Escape');
  await market.locator('[data-mk-search-toggle]').click();
  await market.locator('[data-mk-search]').fill('Orbit Notes 100');
  await page.waitForFunction(()=>document.querySelectorAll('.mw-offer-list .mw-card').length===1);
  assert(queries.some(q=>q.search==='Orbit Notes 100'));
  await market.locator('[data-mk-search-toggle]').click();
  await page.waitForFunction(()=>!document.querySelector('.mk-sync'));
  for(let pageIndex=0;pageIndex<4&&!await market.locator('.mw-card[data-mw-card="app:101"]').count();pageIndex++){
   const more=market.locator('[data-mw-more]:enabled');
   if(!await more.count())break;
   await more.click();
  }
  await market.locator('.mw-card[data-mw-card="app:101"]').waitFor();
  await market.locator('[data-mk-author]').click();
  assert.equal(await page.locator('.mw-filter-acc').count(),3);
  for(const k of ['v:source','v:term','v:kd','v:scenario','v:reviews','v:instant','activity','reliability','karma','contribution','v:content','v:league_tier'])
   assert(await page.locator('[data-mk-author-choice="'+k+'"]').count());
  await page.locator('[data-mw-acc-sum="app"]').click();
  await page.locator('[data-mw-filter-geo]').click();
  await page.locator('[data-mw-acc-sum="partner"]').click();
  await page.locator('[data-mk-author-choice="reliability"][data-mk-value="95"]').click();
  await page.locator('[data-mk-author-apply]').click();
  await page.waitForTimeout(180);assert(queries.some(q=>q.country==='TH'&&q.min_reliability==='95'));
  await market.locator('[data-mk-clear-all]').click();
  await market.locator('[data-mw-sort]').click();
  await page.locator('[data-mk-choice="reliability"]').click();
  assert.match(await market.locator('[data-mw-sort]').innerText(),/надёж|reliab/i);
  await market.locator('[data-mw-mode=contracts]').click();
  await page.waitForFunction(()=>!document.querySelector('.mk-sync'));
  assert(queries.some(q=>q.offer_mode==='contract'));
  const cachedQueriesBefore=queries.length;
  await market.locator('[data-mw-mode=mutual]').click();
  assert.equal(queries.length,cachedQueriesBefore,'Returning to Mutual within TTL hits memory cache with 0 requests');
  await market.locator('[data-mw-mode=contracts]').click();
  assert.equal(queries.length,cachedQueriesBefore,'Returning to Contracts within TTL hits memory cache with 0 requests');
  assert.equal(await market.locator('[data-mw-project-context]').count(),0);
  assert.match(await page.locator('.mw-card[data-mw-card="app:1030"] .mw-reward-num').innerText(),/235/);
  assert.match(await live.locator('.mw-trust-pill').innerText(),/92%/,'Contract cards show Trust Index too');
  assert.equal(await page.locator('.mw-card[data-mw-card="app:1030"] .mw-mini-tag.is-guard').count(),0,'Closed contracts do not display LIVE D3 buffer tag');
  assert.match(await live.locator('.mw-mini-tag.is-guard').innerText(),/Выплата с D3|Payout from D3/);
  await fits();await shot('contracts');
  await live.locator('.mw-btn-terms[data-mw-terms]').click();
  await page.waitForFunction(()=>document.querySelector('[data-ct-quote]')?.textContent.includes('140'));
  await page.locator('[data-ld-preset-day=contract][data-value="21"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-ct-quote]')?.textContent.includes('210'));
  await page.locator('[data-ct-accept]').click();
  assert.equal(await page.locator('[data-ct-controls]').isVisible(),false);
  await fits();await shot('contract-terms');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('[data-ct-controls]').isVisible(),true,'Escape returns Contract confirmation back to edit');
  await page.keyboard.press('Escape');
  await page.locator('.mw-community-nav').click();
  assert.equal(await page.locator('#tab-community').isVisible(),true);
  assert.equal(await page.locator('#tab-community #community-pulse').count(),1);
  assert.equal(await page.locator('#pulse-collapsed-view').isVisible(),true);
  assert.equal(await page.locator('#pulse-expanded-view').isVisible(),false);
  await page.waitForFunction(()=>document.querySelector('#events-list')?.textContent.includes('Pocket Journal'));
  assert.equal(await page.locator('#showcase-geo-widget .showcase-geo-cta,#showcase-geo-widget .showcase-geo-change').count(),1);
  await fits();await shot('community');
  await page.locator('#pulse-expand-btn').click();
  assert.equal(await page.locator('#pulse-expanded-view').isVisible(),true);
  await page.locator('#events-toggle').click();
  assert.equal(await page.locator('#pulse-collapsed-view').isVisible(),true);
  await page.locator('[data-mw-community-catalogue]').click();
  await page.waitForSelector('[data-mw-catalogue-app]');
  assert.equal(await page.locator('.mw-catalogue-group').count(),3);
  assert.match(await page.locator('.mw-catalogue-group').first().innerText(),/Tier 2/);
  await fits();await shot('catalogue');
  await page.locator('[data-mw-catalogue-radar]').click();
  await page.waitForSelector('[data-mw-radar-context]');
  await page.evaluate(()=>handleAppBack());
  assert.equal(await page.locator('[data-mw-radar-context]').count(),0);
  assert.equal(await page.locator('[data-mw-catalogue-list]').count(),1);
  await page.keyboard.press('Escape');
  await page.evaluate(()=>switchTab('market'));
  assert.equal(await market.locator('[data-mw-mode=contracts]').getAttribute('aria-pressed'),'true');
  // Verify <=5 days Play Console incoming mutual offer obligation guard
  await page.route('**/api/offers/incoming/**',route=>route.fulfill({json:{status:'success',offers:[{offer_id:777,owner_id:880,target_app_id:501,target_app_name:'My Synced Closed App',target_sync_day:11,target_days_remaining:3,requires_obligation_confirm:true,proposer_id:881,proposer_username:'developer',proposer_full_name:'Alex Morgan',proposer_karma:12,proposer_reliability_index:94,proposer_reliability_status:'expert',proposer_completed_full_cycles:5,proposer_app_id:601,proposer_app_name:'Partner Notes',status:'pending',created_at:new Date().toISOString()}],bounty_applications:[]}}));
  await page.evaluate(async()=>{
   switchTab('tests');
   if(window.LiveExchanges)await window.LiveExchanges.load(true);
   if(typeof loadIncomingOffers==='function')await loadIncomingOffers({background:false});
   if(typeof renderIncomingOffers==='function')renderIncomingOffers(true);
  });
  await page.locator('.offer-card[data-offer-id="777"] .offer-short-guard').waitFor();
  assert.equal(await page.locator('.offer-card[data-offer-id="777"] .bounty-app-accept-btn').isDisabled(),true,'Accept disabled until <=5d commitment checkbox checked');
  await fits();await shot('incoming-short-guard');
  await page.locator('[data-offer-short-confirm="777"]').check();
  assert.equal(await page.locator('.offer-card[data-offer-id="777"] .bounty-app-accept-btn').isDisabled(),false,'Checking commitment unlocks accept');
  await page.unroute('**/api/offers/incoming/**');
  await page.evaluate(()=>switchTab('market'));
  if(lang==='ru'&&width===360){
   await page.route('**/api/live-market/snapshot?*',route=>route.fulfill({status:404,json:{detail:'Not Found'}}));
   await page.route('**/api/review-credits?*',route=>route.fulfill({status:404,json:{detail:'Not Found'}}));
   await page.evaluate(()=>LiveMarket.refresh());
   assert.match(await market.locator('[role=alert]').innerText(),/API Phase/);
   assert.equal(await market.locator('.mw-card[data-mw-card="app:1030"]').count(),1,'Closed offers survive a Live API outage');
   const wallet=await page.evaluate(async()=>{
    await ReviewCredits.refresh().catch(()=>{});
    return ReviewCredits.widget();
   });
   assert.match(wallet,/Повторить/);
  }
  assert.deepEqual(errors,[]);await page.close();
  console.log(lang+' '+width+' OK');
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
