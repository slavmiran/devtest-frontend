/* Compact campaign summaries. Expanded controls retain the shared switches and frames. */
(function(){
 'use strict';function t(k,v){return window.t(k,v||{},window.lang==='ru'?'ru':'en');}function e(x){return window.escapeHTML(String(x==null?'':x));}
 var chevron='<svg class="lc-card-chevron" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
 var pin='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m16 3 5 5-3 1-4 5v4l-2 2-3-7-6-3 2-2h4l5-4z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="m9 15-6 6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
 var trash='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></svg>';
 function priority(c,busy){if(c.show_route_priority===false)return '';var label=t(c.route_priority?'ldxPriorityUnset':'ldxPrioritySet');
  return '<button type="button" class="lc-priority'+(c.route_priority?' is-priority':'')+'" data-lrs-priority="'+c.id+
   '" data-lrs-app="'+c.app_id+'" data-lrs-priority-on="'+!c.route_priority+'" title="'+e(label)+'" aria-label="'+e(label)+
   '" aria-pressed="'+!!c.route_priority+'"'+(busy?' disabled':'')+'>'+pin+'</button>';}
 var svgIcon=function(d,s){return '<svg class="lc-head-ico" viewBox="0 0 24 24" width="'+(s||15)+'" height="'+(s||15)+'" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';};
 var icons={
  rocket:svgIcon('<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>'),
  search:svgIcon('<circle cx="11" cy="11" r="6"/><path d="m20 20-3.5-3.5"/>'),
  globe:svgIcon('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
  link:svgIcon('<path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.2 1.2"/><path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.2-1.2"/>'),
  chart:svgIcon('<path d="M3 3v18h18"/><path d="m7 14 4-4 4 3 5-6"/>'),
  target:svgIcon('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>')
 };
 var cameraIco=svgIcon('<path d="M4 8h3l2-2h6l2 2h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="14" r="3"/>',13);
 var diamondIco=svgIcon('<path d="M6 4h12l3 5-9 11L3 9Z"/><path d="M3 9h18"/>',13);
 function capTag(c){return c.cycle_limit&&c.project_paced?t(c.cycle_used>=c.cycle_limit?'lpcCycleWaiting':'lpcCapTag',{n:c.cycle_limit,used:c.cycle_used||0}):'';}
 function summary(c,tags){
  var parts=String(tags||'').split(' · ').map(function(s){return s.trim();}).filter(Boolean);
  var pillsHtml=parts.map(function(part){return '<span class="lc-tag-chip">'+e(part)+'</span>';}).join('');
  return '<details class="lc-card-details" data-lc-card="'+Number(c.id)+'"><summary><span class="lc-card-tags">'+pillsHtml+'</span><span class="lc-card-disclose">'+e(t('lpcDetails'))+chevron+'</span></summary>';
 }
 function build(c,busy){
  var d=c.definition,q=d.volume,sources=d.allowed_sources||[d.source],
   total=q.paced&&q.paceVersion!==2?q.dailyInstalls*q.acquisitionDays:q.totalInstalls,unit=(d.retention.checkpoints.length-1)*10;
  var sourceLabels={link:'lcwLink',web:'lcwWeb',web_brand:'lcwWeb',web_custom:'lcwWeb',keywords:'lcwKeywords'};
  var sourceChips={link:t('lcChipLink'),web:t('lcChipWeb'),web_brand:t('lcChipWeb'),
   web_custom:t('lcChipWeb'),keywords:t('lcChipKeywords')};
  var generated=sources.map(function(src){return t(sourceLabels[src]);}).join(' / ');
  var name=String(c.name||'').trim();
  if(!name||name===generated)name=sources.length>1?t('lcMultiEntry',{n:c.id}):t('lcCustomName',{n:c.id});
  var chips=[d.country||t('lrGeoAll')].concat(Array.from(new Set(sources.map(function(src){return sourceChips[src];}).filter(Boolean))));
  var active=(c.keywords||[]).filter(function(k){return k.enabled;}).length;
  function action(name,label,cls,ico){return '<button type="button" class="lc-action '+(cls||'')+'" data-lc-action="'+name+'" data-campaign="'+c.id+'"'+(busy?' disabled':'')+'>'+(ico||'')+'<span>'+e(label)+'</span></button>';}
  var r=d.retention,lo=r.min_days||r.days,hi=r.max_days||r.days,kd=function(day){return ['count','interval'].includes(r.checkpoint_mode)?LiveCampaignDraft.checkpoints(day,r.checkpoint_count,r.checkpoint_mode==='interval'?r.checkpoint_interval:null).length:r.checkpoints.length;},klo=kd(lo),khi=kd(hi),cap=capTag(c),tags=(d.activity.enabled?(window.LiveRouteUI?LiveRouteUI.badge(d.activity):t('lrScenario'))+(d.activity.title?' · '+d.activity.title:'')+' · ':'')+(window.ProjectFeedback&&ProjectFeedback.badgeLabel(d.impression)?ProjectFeedback.badgeLabel(d.impression)+' · ':'')+'D'+(lo===hi?lo:lo+'–'+hi)+' · '+(klo===khi?klo:klo+'–'+khi)+' '+t('lrCheckpointsShort')+' · '+Number(c.confirmed_installs||0)+'/'+(q.limit_mode==='budget'?'∞':total)+' '+t('lcwInstallUnit')+(cap?' · '+cap:'');
  var contracts=window.LiveContracts;
  var toggle=LiveCampaignControls.toggle('toggle-status',t(c.contracts_enabled?'ctMutuals':'lcCampaignToggle'),c,busy,c.status==='active');
  return '<article class="card lc-campaign lc-growth'+(c.route_priority?' is-featured':'')+'" data-campaign-id="'+c.id+'"><header class="lc-campaign__head"><div class="lc-head-copy"><strong class="lc-head-title">'+(d.icon===null?'':'<span class="lc-head-ico-wrap">'+(icons[d.icon]||icons.rocket)+'</span>')+'<span>'+e(name)+'</span></strong>'+(c.route_priority?'<small class="lc-priority-label">'+e(t('lcardPriority'))+'</small>':'')+'</div>'+
    '<div class="lc-bridge-channels">'+priority(c,busy)+toggle+(contracts&&c.contracts_enabled?contracts.ownerToggle(c):'')+'</div></header>'+
    summary(c,chips.join(' · ')+' · '+tags)+'<div class="lc-card-expanded">'+(contracts&&c.contracts_enabled?contracts.ownerCard(c):'')+
    '<div class="lc-campaign__section lc-growth-budget"><span>'+e(t(c.contracts_enabled?'ctMutualRate':'lpcRate',{n:unit,days:d.retention.checkpoints.length-1}))+'</span>'+
    (contracts&&!c.contracts_enabled?action('edit-contracts',t('lcContractsConfigure'),'lc-contract-shortcut',diamondIco):'')+'</div>'+
    '<div class="lc-campaign__section lc-campaign-actions">'+action('edit',t('lceEdit'),'lc-edit')+
    '<button type="button" class="lc-action lc-delete" data-lc-action="delete" data-campaign="'+c.id+'" title="'+e(t('lcDelete'))+'" aria-label="'+e(t('lcDelete'))+'"'+(busy?' disabled':'')+'>'+trash+'</button>'+'</div>'+
    '<div class="lc-campaign__section lc-check-meta"><small class="lc-note lc-note-inline">'+cameraIco+'<span>'+e(d.retention.checkpoints.join(' · '))+'</span></small><small class="lc-note">'+e(t('lcwActivity'))+': '+e(t(d.activity.enabled?'pcParamsOn':'pcParamsOff'))+'</small>'+(d.activity.enabled&&window.LiveRouteUI?LiveRouteUI.scenario(d.activity,c.id):'')+'</div>'+
   ((d.allowed_sources||[d.source]).includes('keywords')?'<details class="lc-growth-keys" data-growth-keys="'+c.id+'"><summary>'+e(t('lcgCampaignKeys'))+'</summary>'+(c.keywords||[]).map(function(k){return '<div class="lc-growth-key"><span>'+e(k.keyword)+' <small>'+e(t('lcwInstalls',{n:Number(k.installs||0)}))+'</small></span>'+LiveCampaignControls.toggle('keyword',k.keyword,c,busy||(c.status==='active'&&k.enabled&&active===1),k.enabled,'data-keyword="'+k.id+'" data-enabled="'+!k.enabled+'"'+(c.status==='active'&&k.enabled&&active===1?' title="'+e(t('lcgLastKey'))+'"':''))+'</div>';}).join('')+'</details>':'')+
    (window.LiveScenarioUI?'<button type="button" class="lm-action lr-add-scenario" data-lrs-add="'+c.id+'" data-lrs-max-day="'+
     Number(d.retention.min_days||d.retention.days||14)+'" data-lrs-app="'+c.app_id+'">'+e(t('lrAddScenario'))+'</button>':'')+'</div></details></article>';
 }
 window.LiveCampaignGrowthCard={build:build,summary:summary,capTag:capTag,chevron:chevron,icons:icons};
})();
