/* Campaign orchestration; ProjectParameters owns the shared tiles and editors. */
(function () {
    'use strict';
    var states = new Map(), scopeSequence = 0;
    function tr(key, vars) { return window.t(key, vars || {}, typeof lang === 'undefined' ? 'en' : lang); }
    function esc(value) { return window.escapeHTML(String(value == null ? '' : value)); }
    function amount(value) { return Number(value || 0).toLocaleString(typeof lang !== 'undefined' && lang === 'ru' ? 'ru-RU' : 'en-US'); }
    function actor() { try { return window.getTelegramInitDataRaw(); } catch (_) { return ''; } }
    function uuid() {
        if (crypto.randomUUID) return crypto.randomUUID();
        var bytes = new Uint8Array(16); crypto.getRandomValues(bytes);
        bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
        return Array.from(bytes, function (b, i) { return ([4, 6, 8, 10].includes(i) ? '-' : '') + b.toString(16).padStart(2, '0'); }).join('');
    }
    function state(id) {
        var key = Number(id) + ':' + actor();
        if (!states.has(key)) states.set(key, { id:Number(id), actor:actor(), scope:++scopeSequence, project:null,
            rows:null, pending:new Set(), requests:new Map(), error:false, loaded:false, readAt:0, seq:0 });
        return states.get(key);
    }
    function current(s, id) { return s.actor === actor() && s.rows && s.rows.find(function (row) { return row.id === Number(id); }); }
    function endpoint(id, path) { return String(window.API_BASE || '/api').replace(/\/$/, '') + '/apps/' + Number(id) + '/campaigns' + (path || ''); }
    var errors = { campaign_country_mismatch:'lcGeoMismatch',campaign_cycle_limit:'lpcCycleLimit',live_project_offer_exists:'lpcDuplicate',insufficient_bust_balance:'lcBalanceLow', campaign_conflict:'lcConflict', campaign_price_changed:'lcConflict',
        live_pace_paused:'lcpGateError',live_contract_disabled:'lcpContractOff',contract_rate_locked:'lcpContractRateLocked',contract_limit_below_committed:'lcpContractLimit',active_campaign_limit:'lcgLimitReached',last_active_keyword:'lcgLastKey',invalid_campaign_image:'lcwInvalidImage',invalid_control_days:'lcMinimumCheckpoint', pool_reserved:'lcReservedError', request_key_reused:'lcKeyError', not_owner:'lcNoAccess', app_not_found:'lcNoAccess', invalid_init_data:'lcNoAccess',
        slot_limit_reached:'lcSlotLimit', bridge_fixed_terms:'lcTermsFixed', campaign_budget_insufficient:'lcBudgetInsufficient', campaign_paused:'lcPausedError',
        campaign_screenshot_required:'lcScreenshotRequired', campaign_test_complete:'lcSessionClosed', bridge_requires_mutual_offer:'lcBridgeOffer',
        campaign_language_mismatch:'lcFilterMismatch', campaign_android_mismatch:'lcFilterMismatch',
        campaign_has_active_participants:'lcDeleteBusy' };
    function toastCode(code) { if (window.showToast) window.showToast(tr(errors[code] || 'lcFailed')); }
    async function parse(response) {
        var data = await response.json();
        if (!response.ok || data.status !== 'success') { var error = new Error(data.code || 'failed'); error.status = response.status; throw error; }
        return data;
    }
    function button(action, label, c, busy, classes, extra) {
        return '<button type="button" class="lc-action ' + (classes || '') + '" data-lc-action="' + action + '"' +
            (c ? ' data-campaign="' + Number(c.id) + '"' : '') + (busy ? ' disabled' : '') + ' ' + (extra || '') + '>' + esc(label) + '</button>';
    }
    function project(s) {
        var list = typeof myProjects !== 'undefined' ? myProjects : [];
        return list.find(function (p) { return Number(p.id || p.app_id) === s.id; }) || s.project || {};
    }
    function settings(c) {
        return { revision:c.revision, duration_days:14, install_source:'link', control_days:c.control_days,
            request_reviews:c.request_reviews, target_lang:c.target_lang, min_android_version:c.min_android_version,
            instructions:c.instructions || '', additional_reports:c.additional_reports || [] };
    }
    function controls(c, s) {
        return '<div class="pc-project-param pc-project-param--boost lc-checkpoints">' +
            '<span class="pc-project-param__label">' + ProjectParameters.icon('camera') + '<span>' + esc(tr('lcControlTitle')) + '</span></span>' +
            '<div class="lc-checkpoint-row">' + [1,4,7,10,14].map(function (day) {
                var selected = c.control_days.includes(day);
                return button('day', (selected ? '✓ ' : '') + tr(day === 1 ? 'lcFirstChip' : 'lcDayCompact', {n:day}), c,
                    day === 1 || s.pending.has(c.id), 'lc-checkpoint' + (selected ? ' is-selected' : ''),
                    'data-day="' + day + '" aria-pressed="' + selected + '" title="' + esc(tr(day === 1 ? 'lcDayOne' : 'lcDay', {n:day})) + '"');
            }).join('') + '</div><small class="lc-note">' + esc(tr('lcControlCost')) + '</small><small class="lc-note">' + esc(tr('lcFutureTerms')) + '</small></div>';
    }
    function parameters(c, s) {
        var ref = 'campaign-' + s.id + '-0';
        ProjectParameters.registerTarget(ref, {
            key:ref + ':scope-' + s.scope, appId:s.id, titleKey:'pcParamsTitle',
            hideActions:true, inline:!!window.LiveProjectWorkspace, instructionsMax:5000,
            get:function () { return s.control && Object.assign({},project(s),s.control.parameters,{id:s.id,phase:'live',test_mode:'google_group'}); },
            liveControls:function () { return {pace:paceLabel(s), admission:admissionLabel(s),
                summary:tr('lcardParametersSummary',{pace:paceLabel(s),admission:admissionLabel(s)}),
                signals:project(s).live_metrics?.pace_signals, paused:!!(s.pace?.pause_until&&Date.parse(s.pace.pause_until)>Date.now()),
                feedback:s.control.feedback_settings, bridge:!!s.rows?.some(function(row){return row.kind==='closed_bridge';})}; },
            extraNotices:function(){var c=s.control||{};return (window.LiveQueueUI&&Number(c.queue_count)>0?
             '<button type="button" class="lm-action lc-queue-summary" data-lq-owner-queue="'+s.id+'">'+esc(tr('lcQueueSummary',{n:c.queue_count}))+' ›</button>':'')+
             (c.keyword_assist_count?'<button type="button" class="lm-action" data-lr-assist="'+s.id+'">'+esc(tr('lrAssistTitle'))+' · '+c.keyword_assist_count+'</button>':'')+
             (window.LiveRetentionUI?LiveRetentionUI.alerts(c):'');},
            busy:function () { return s.pending.has(-1); },
            save:function (field,value) { if(!s.control)return false;var payload=Object.assign({revision:s.control.revision},s.control.parameters);payload[field]=value;return projectChange(s,'parameters','PATCH',payload); },
            openBoost:function (event) { return window.openScreenshotBoostSettings(s.id,event); },
            onChange:function () { repaint(s); },
            activeCount:function (value) {
                var boost=value.screenshot_boost_campaign || {};
                return Number(!!value.target_lang && value.target_lang !== 'ALL') + Number(value.min_android_version > 0) +
                    Number(!!String(value.instructions || '').trim()) + Number(!!(boost.enabled && boost.pool_remaining >= boost.reward_bust && boost.reward_bust > 0));
            }
        });
        return ProjectParameters.buildTarget(ref);
    }
    function campaign(c,s) {
        var allocation=s.control&&(s.control.allocations||[]).find(function(a){return a.campaign_id===c.id;});c=Object.assign({},c,{cycle_used:allocation&&allocation.used||0,project_paced:!!(s.control&&s.control.policy.paced&&s.control.policy.mode!=='auto'),project_reviews:s.control&&s.control.parameters.request_reviews});
        if(c.definition){
            var eligible=(s.rows||[]).filter(function(row){return row.definition&&!row.parent_campaign_id&&!row.scenario_deleted_at&&(row.status==='active'||row.contracts_enabled);});
            c.show_route_priority=eligible.length>1&&eligible.some(function(row){return row.id===c.id;});
            return LiveCampaignGrowthCard.build(c,s.pending.has(c.id)||s.pending.has(-1));
        }
        var busy=s.pending.has(c.id)||s.pending.has(-1), cost=Number(c.overlimit_cost || 0);
        var bridgeIco='<span class="lc-head-ico-wrap is-bridge"><svg class="lc-head-ico" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 16v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/><path d="M2 16h20"/><path d="M8 16v-3M16 16v-3"/></svg></span>';
        var trashIco='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></svg>';
        return '<article class="card lc-campaign'+(c.kind==='closed_bridge'?' is-bridge-card':'')+'" data-campaign-id="' + Number(c.id) + '">' +
            '<header class="lc-campaign__head"><div class="lc-head-copy"><strong class="lc-head-title">' + (c.kind==='closed_bridge'?bridgeIco:'') + '<span>' + esc(c.kind==='closed_bridge' ? tr('lcBridge') : c.name || tr('lcCampaign')) +
            '</span></strong>'+(c.kind==='closed_bridge'?'<small class="lc-note">'+esc(tr('lcBadge'))+'</small>':'')+'</div>' +
            LiveCampaignControls.toggle('toggle-status',tr(c.kind==='closed_bridge'?'lcpMutual':'lcCampaignToggle'),c,busy,c.status==='active')+'</header>'+LiveCampaignGrowthCard.summary(c,'D14 · '+tr('lpcCheckpointCount',{n:c.control_days.length-1})+' · '+tr('lcOccupied',{used:amount(c.free_occupied),total:c.total_slots})+(LiveCampaignGrowthCard.capTag(c)?' · '+LiveCampaignGrowthCard.capTag(c):''))+
            '<div class="lc-card-expanded">'+(c.kind==='custom'?'<div class="lc-campaign__section lc-campaign-actions">'+button('delete',trashIco+' <span>'+tr('lcDelete')+'</span>',c,busy,'lc-delete')+'</div>':'')+
            '<div class="lc-campaign__section"><div class="lc-slot-line"><span>'+esc(tr('lcSlots'))+'</span><strong data-slot-total="'+Number(c.total_slots)+'">'+
            esc(tr('lcOccupied',{used:amount(c.free_occupied),total:c.total_slots}))+'</strong></div>'+
            '<small class="lc-note">'+esc(tr('lcFreeHint'))+'</small>'+
            (c.next_slot ? button('buy','+ '+tr('lcBuy',{n:c.next_slot,price:amount(c.next_slot_price)}),c,busy,'lc-buy') : '<small class="lc-note">'+esc(tr('lcMaxSlots'))+'</small>')+
            (c.paid_active ? '<small class="lc-note">'+esc(tr('lcPaidActive',{n:amount(c.paid_active)}))+'</small>' : '')+'</div>'+
            '<div class="lc-campaign__section lc-budget"><strong>'+esc(tr('lcOver',{price:amount(cost)}))+'</strong></div>'+controls(c,s)+'</div></details></article>';
    }
    function content(s) {
        var rows=s.rows || [], active=rows.filter(function(c){return c.status==='active'||(c.kind!=='closed_bridge'&&c.contracts_enabled);});var capacity=s.capacity||{limit:3}, workspace=!!window.LiveProjectWorkspace;
        var visible=rows.filter(function(c){return c.definition||c.kind==='closed_bridge'||c.status==='active';});
        var paused=rows.filter(function(c){return !c.definition&&c.kind!=='closed_bridge'&&c.status!=='active';});
        function create(action){return '<button type="button" class="lc-action lc-create" data-lc-action="'+action+'" aria-label="'+esc(tr('lcCreate'))+'" title="'+esc(tr('lcCreate'))+'">'+plusIcon()+'</button>';}
        var compact='<div class="lc-compact"><div><strong>🚀 '+esc(tr('lcCompactTitle'))+'</strong><small>'+esc(s.rows?tr('lcCompactBody',{n:active.length,limit:capacity.limit,pool:amount(s.control?.pool_available),pace:paceLabel(s)}):tr(s.error?'lcError':'lcLoading'))+'</small></div>'+
            button('toggle-list',tr(s.compactExpanded?'lcCollapseList':'lcExpandList')+' '+(s.compactExpanded?'▴':'▾'),null,false,'lc-compact-toggle','aria-expanded="'+!!s.compactExpanded+'" aria-controls="lc-full-'+s.id+'"')+create('create-compact')+'</div>';
        return compact+'<div class="lc-full" id="lc-full-'+s.id+'">'+(workspace?'<div data-lws-campaign-content>':'')+'<div class="lc-section-head"><div class="lc-section-heading"><h3>'+esc(tr('lcTitle'))+'</h3>'+projectBudget(s)+'</div><div class="lc-section-actions"><small data-lc-capacity data-slot-total="'+Number(capacity.limit)+'">'+esc(s.rows ? tr('lcgActiveCapacity',{n:active.length,limit:capacity.limit}) : '')+'</small>'+
            create('create')+'</div></div>'+
            (s.rows&&active.length>=capacity.limit?button('buy-active',tr('lcgExpandSlots',{price:(capacity.limit-1)*1000}),null,s.pending.has(0),'lc-buy-active'):'')+
            (!s.rows ? (s.error ? '<p class="lc-error" role="alert">'+esc(tr('lcError'))+' '+button('retry',tr('lcRetry'))+'</p>' : '<p class="lc-note" role="status">'+esc(tr('lcLoading'))+'</p>') : visible.filter(function(c){return !c.parent_campaign_id;}).map(function(c){return family(c,s,visible);}).join('')+
                (paused.length ? '<details class="lc-paused"><summary>'+esc(tr('lcPaused',{n:paused.length}))+'</summary>'+paused.map(function(c){return campaign(c,s);}).join('')+'</details>' : '')+(workspace?'</div><div data-lws-parameters>':'')+(s.control?parameters(null,s):workspace?'<p class="lc-note" role="status">'+esc(tr(s.error?'lcError':'lcLoading'))+(s.error?' '+button('retry',tr('lcRetry')):'')+'</p>':'')+(workspace?'</div>':''))+'</div>';
    }
    function family(c,s,rows){if(c.kind==='closed_bridge')return campaign(c,s);var children=rows.filter(function(r){return Number(r.parent_campaign_id)===Number(c.id);});return '<section class="lr-family">'+campaign(c,s)+(window.LiveScenarioUI?LiveScenarioUI.info(c):'')+children.map(function(child,index){return '<div class="lr-family-branch"><span class="lr-slot">'+esc(tr('lrScenarioSlot',{n:index+2}))+'</span>'+(window.LiveScenarioUI?LiveScenarioUI.info(child):'')+campaign(child,s)+'</div>';}).join('')+'</section>';}

    function plusIcon(){return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';}
    function lockIcon(){return '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';}
    function projectBudget(s){
        if(!s.control)return '';var c=s.control;
        var hint=tr('lcPoolEdit')+': '+amount(c.pool_available)+' $BUST'+(c.reserved_bust?' · '+tr('lcReserved',{n:amount(c.reserved_bust)}):'');
        return '<div class="lc-section-balance"><button type="button" class="lc-action lpc-project-budget" data-lc-action="project-pool" aria-haspopup="dialog" aria-label="'+esc(hint)+'" title="'+esc(hint)+'"'+(s.pending.has(-1)?' disabled':'')+'><strong>'+esc(amount(c.pool_available))+' <span>$BUST</span></strong><span class="lc-pool-topup-icon" aria-hidden="true">'+plusIcon()+'</span></button>'+(c.reserves?'<button type="button" class="lc-action ct-locked" data-ct-reserves="'+s.id+'">'+lockIcon()+'<span>'+esc(tr('ctLockedAmount',{n:amount(c.reserved_bust||0)}))+'</span></button>':'')+(c.allow_wallet_spending?'<span class="lc-wallet-badge" title="'+esc(tr('lcWalletEnabled'))+'" aria-label="'+esc(tr('lcWalletEnabled'))+'"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="2" y="4" width="16" height="12" rx="2"/><path d="M13 8h5v4h-5z"/></svg><span aria-hidden="true">✓</span></span>':'')+'</div>';
    }
    function paceLabel(s) {
        if(!s.control)return tr('lmWaiting');
        var policy=s.control.policy||{},pace=s.pace||{},mode=policy.mode||(policy.paced?'manual':'free');
        var label=tr(mode==='auto'?'lcPaceAuto':mode==='manual'?'lcPaceManual':'lcpFree');
        var quota=Number(pace.quota||policy.dailyInstalls||0);
        return mode!=='free'&&quota>0?label+' ('+(pace.admitted||0)+'/'+quota+')':label;
    }
    function admissionLabel(s) {
        return tr(s.control?.admission_mode==='instant_install'?'lcAdmissionInstant':'lcAdmissionRequest');
    }

    function build(p) { var s=state(p.id||p.app_id);s.project=p;return '<section class="lc-section'+(s.compactExpanded?' is-list-open':'')+'" data-live-campaigns="'+s.id+'">'+content(s)+'</section>'; }
    function controlSelector(node){return node&&node.dataset.lcAction&&node.dataset.campaign?'[data-campaign-id="'+Number(node.dataset.campaign)+'"] [data-lc-action="'+node.dataset.lcAction+'"]'+(node.dataset.keyword?'[data-keyword="'+Number(node.dataset.keyword)+'"]':''):null;}
    function repaint(s, preserveContractDrafts) {
        if(s.actor!==actor())return;
        if(s.keyboardAction){s.repaintAfterKey=true;return;}
        var panel=document.querySelector('[data-live-campaigns="'+s.id+'"]');if(!panel)return;
        var html=content(s);
        if (panel._liveCampaignMarkup===html){
            var stableCard=panel.closest('.lws-card');if(stableCard)window.LiveProjectWorkspace.sync(stableCard,project(s));
            return;
        }
        panel._liveCampaignMarkup=html;
        var focus=panel.contains(document.activeElement)?document.activeElement:null;
        var selector=focus && focus.dataset.projectParam ? '[data-project-param="'+focus.dataset.projectParam+'"]' : null;
        if(focus&&focus.dataset.contractField)selector='#'+focus.id;
        if(controlSelector(focus))selector=controlSelector(focus);
        if(focus?.dataset.lcAction==='toggle-list')selector='[data-lc-action="toggle-list"]';
        var drafts=preserveContractDrafts?Array.from(panel.querySelectorAll('[data-contract-details]')).map(function(el){return {id:el.dataset.contractDetails,fields:Array.from(el.querySelectorAll('[data-contract-field]')).map(function(n){return {field:n.dataset.contractField,value:n.value};})};}):[];
        var contractOpen=Array.from(panel.querySelectorAll('[data-contract-details][open]')).map(function(el){return el.dataset.contractDetails;});
        var cardsOpen=Array.from(panel.querySelectorAll('[data-lc-card][open]')).map(function(el){return el.dataset.lcCard;});
        var keysOpen=Array.from(panel.querySelectorAll('[data-growth-keys][open]')).map(function(el){return el.dataset.growthKeys;});var pausedOpen=panel.querySelector('.lc-paused[open]');
        panel.classList.toggle('is-list-open',!!s.compactExpanded);
        panel.innerHTML=html;keysOpen.forEach(function(id){var el=panel.querySelector('[data-growth-keys="'+id+'"]');if(el)el.open=true;});
        cardsOpen.forEach(function(id){var el=panel.querySelector('[data-lc-card="'+id+'"]');if(el)el.open=true;});
        contractOpen.forEach(function(id){var el=panel.querySelector('[data-contract-details="'+id+'"]');if(el)el.open=true;});
        drafts.forEach(function(d){var el=panel.querySelector('[data-contract-details="'+d.id+'"]');if(el){d.fields.forEach(function(f){var n=el.querySelector('[data-contract-field="'+f.field+'"]');if(n)n.value=f.value;});ProjectContractPricing.update(el);}});
        if(pausedOpen && panel.querySelector('.lc-paused'))panel.querySelector('.lc-paused').open=true;
        if(selector){var next=panel.querySelector(selector);if(next&&!next.disabled)next.focus({preventScroll:true});}
        var card=panel.closest('.lws-card');if(card)window.LiveProjectWorkspace.sync(card,project(s));
    }
    function workspaceCard(s) {
        return document.querySelector('[data-live-campaigns="' + s.id + '"]')?.closest('.lws-card');
    }
    function needsCampaigns(s) {
        var card = workspaceCard(s);
        if (!card) return true;
        var area = card.dataset.lwsArea;
        return area === 'campaigns' || area === 'parameters' || !card.classList.contains('card-collapsed');
    }
    function queueRead(s, delay, forced) {
        clearTimeout(s.paceTimer);
        s.paceTimer = setTimeout(function () {
            var panel = document.querySelector('[data-live-campaigns="' + s.id + '"]');
            var card = panel?.closest('.lws-card');
            if (s.actor === actor() && panel && (forced || !card || needsCampaigns(s) && card === s.visibleCard && card.getClientRects().length)) read(s);
        }, delay);
    }
    function read(s) {
        if (s.readPromise && s.controller && !s.controller.signal.aborted) return s.readPromise;
        var request = performRead(s);
        s.readPromise = request;
        request.finally(function () { if (s.readPromise === request) s.readPromise = null; });
        return request;
    }
    async function performRead(s) {
        if(s.keyboardAction){queueRead(s,100,true);return;}
        if(s.pending.size){queueRead(s,1000,true);return;}
        var seq=++s.seq;if(s.controller)s.controller.abort();var controller=s.controller=new AbortController();
        try {
            var data=await parse(await fetch(endpoint(s.id)+'?init_data='+encodeURIComponent(s.actor),{cache:'no-store',signal:controller.signal}));
            if(seq!==s.seq||s.actor!==actor())return;
            if(!Array.isArray(data.campaigns))throw new Error('invalid_campaigns');
            s.control=data.project_control||null;s.pace=data.pace||null;s.rows=data.campaigns;s.capacity=data.capacity||s.capacity;s.hud=data.hud||null;
            s.error=false;s.loaded=true;s.readAt=Date.now();
            project(s).live_campaign_hud=s.hud;project(s).live_campaign_capacity=s.capacity;project(s).live_project_control=s.control;project(s).live_campaign_pace=s.pace;project(s).live_tier_event=s.control&&s.control.tier_event||null;project(s).live_campaigns_stale=false;LiveProjectControl.updateStatus(project(s),s.pace,s.rows);if(window.LiveProjectMetrics&&LiveProjectMetrics.repaint)LiveProjectMetrics.repaint(s.id);
            window.dispatchEvent(new CustomEvent('live-campaigns:data',{detail:{appId:s.id,control:s.control}}));
            clearTimeout(s.paceTimer);if(s.pace&&(s.pace.pause_until||s.pace.policies&&s.pace.policies.length))queueRead(s,Math.max(1000,Math.min(60000,Date.parse(s.pace.pause_until||'')-Date.now()||60000)));
        } catch(error) {
            if(error.name==='AbortError'||seq!==s.seq)return;
            s.error=true;
            var staleProject=project(s);
            staleProject.live_campaigns_stale=!!s.rows;
            if([401,403,404].includes(error.status)){
                s.rows=null;s.control=null;s.pace=null;s.loaded=false;
                staleProject.live_project_control=null;
                staleProject.live_campaign_pace=null;
                staleProject.live_campaigns_stale=false;
                LiveProjectControl.updateStatus(staleProject,null,null);
            }
            if(window.LiveProjectWorkspace)window.LiveProjectMetrics?.repaint(s.id);
        } finally {if(s.controller===controller)s.controller=null;if(seq===s.seq){repaint(s,true);if(s.slotGlow){var glow=s.slotGlow;s.slotGlow=null;celebrate(s,glow.selector,glow.previous);}}}
    }
    async function mutate(s,c,path,method,data,financial) {
        if(s.pending.has(c.id)||s.actor!==actor())return false;
        var returnFocus=controlSelector(document.activeElement);
        var key=JSON.stringify([c.id,path,data]),request=s.requests.get(key);
        if(financial&&!request){request=uuid();s.requests.set(key,request);}
        s.pending.add(c.id);++s.seq;if(s.controller){s.controller.abort();s.controller=null;}repaint(s);
        try {
            var response=await parse(await fetch(endpoint(s.id,'/'+c.id+'/'+path),{method:method,headers:{'Content-Type':'application/json'},
                body:JSON.stringify(Object.assign({init_data:s.actor},data,financial?{request_key:request}:{}))}));
            if(s.actor!==actor())return false;
            s.rows=s.rows.map(function(row){return row.id===c.id?Object.assign({},row,response.campaign):row;});s.error=false;s.requests.delete(key);s.readAt=Date.now();
            if(typeof visibilityStats!=='undefined'&&visibilityStats&&Number.isFinite(response.campaign.wallet_balance))visibilityStats.balance_bust=response.campaign.wallet_balance;
            window.dispatchEvent(new CustomEvent('live-campaigns:changed',{detail:{appId:s.id,campaignId:c.id}}));return true;
        } catch(error) {
            s.slotGlow=null;toastCode(error.message);if([401,403,404].includes(error.status)){s.rows=null;s.loaded=false;}
            if(error.status===409){s.pending.delete(c.id);await read(s);}return false;
        } finally {s.pending.delete(c.id);repaint(s);if(returnFocus&&document.activeElement===document.body){var next=document.querySelector('[data-live-campaigns="'+s.id+'"] '+returnFocus);if(next&&!next.disabled)next.focus({preventScroll:true});}if(s.rows)queueRead(s,100,true);}
    }
    async function removeCampaign(s,c) {
        if(s.pending.has(c.id)||s.actor!==actor())return;
        var requested=false;
        s.pending.add(c.id);
        try {
            if(!await confirmBuy(tr('lcDeleteConfirm'))||s.actor!==actor())return;
            requested=true;
            ++s.seq;
            if(s.controller){s.controller.abort();s.controller=null;}
            repaint(s,true);
            var result=await parse(await fetch(endpoint(s.id,'/'+c.id),{method:'DELETE',headers:{'Content-Type':'application/json'},
                body:JSON.stringify({init_data:s.actor})}));
            if(s.actor!==actor())return;
            var removed=new Set((result.campaign_ids||[c.id]).map(Number));
            s.rows=s.rows.filter(function(row){return !removed.has(row.id);});
            if(window.showToast)window.showToast(tr('lcDeleted'));
        } catch(error) {
            toastCode(error.message);
        } finally {
            s.pending.delete(c.id);
            if(requested&&s.actor===actor())await read(s);
        }
    }
    async function projectChange(s,path,method,data,request){
        if(s.pending.has(-1)||s.actor!==actor())return false;
        var key=JSON.stringify(['project',path,data]),id=request||s.requests.get(key)||uuid();s.requests.set(key,id);s.pending.add(-1);++s.seq;if(s.controller){s.controller.abort();s.controller=null;}repaint(s);
        try{
            var response=await parse(await fetch(endpoint(s.id,'/'+path),{method:method,headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({init_data:s.actor,request_key:id},path==='pace'?{control:data}:data))}));
            if(s.actor!==actor())return false;s.control=response.project_control;s.pace=response.pace;s.requests.delete(key);project(s).live_project_control=s.control;project(s).live_campaign_pace=s.pace;Object.assign(project(s),s.control.parameters);LiveProjectControl.updateStatus(project(s),s.pace,s.rows);
            window.LiveProjectMetrics?.repaint(s.id);
            if(typeof visibilityStats!=='undefined'&&visibilityStats)visibilityStats.balance_bust=s.control.wallet_balance;
            if(path==='pool')window.dispatchEvent(new CustomEvent('live-project:pool-saved',{detail:{appId:s.id,control:s.control}}));
            return true;
        }catch(error){toastCode(error.message);return false;}
        finally{s.pending.delete(-1);if(s.actor===actor())await read(s);}
    }
    async function buyActive(s){
        if(s.pending.has(0)||s.confirmingSlot||s.actor!==actor())return;var limit=s.capacity?s.capacity.limit:3,price=(limit-1)*1000;
        s.confirmingSlot=true;var accepted=await confirmSlot({current:limit,cost:price,balance:walletBalance(s)});s.confirmingSlot=false;
        if(!accepted||s.actor!==actor())return;
        var key='active-slot:'+limit,request=s.requests.get(key);if(!request){request=uuid();s.requests.set(key,request);}s.pending.add(0);repaint(s);
        s.slotGlow={selector:'[data-lc-capacity]',previous:limit};
        try{var data=await parse(await fetch(endpoint(s.id,'/active-slot'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({init_data:s.actor,request_key:request,expected_slot:limit+1,expected_price:price})}));if(s.actor!==actor())return;s.capacity=Object.assign({},s.capacity,data.capacity);s.requests.delete(key);if(typeof visibilityStats!=='undefined'&&visibilityStats)visibilityStats.balance_bust=data.capacity.wallet_balance;}
        catch(error){s.slotGlow=null;toastCode(error.message);}finally{s.pending.delete(0);await read(s);}
    }
    function walletBalance(s){if(typeof visibilityStats!=='undefined'&&visibilityStats&&visibilityStats.balance_bust!=null)return visibilityStats.balance_bust;return s.control&&s.control.wallet_balance!=null?s.control.wallet_balance:'—';}
    function confirmSlot(opts){return new Promise(function(resolve){var layer=document.createElement('div');layer.className='modal-overlay project-instructions-overlay active';layer.id='lc-slot-sheet';var current=Number(opts.current)||0,next=current+1,cost=amount(opts.cost),balance=opts.balance==null?'—':amount(opts.balance);layer.innerHTML='<section class="project-instructions-sheet lc-slot-sheet" role="dialog" aria-modal="true"><div class="project-instructions-sheet__handle"></div><header class="project-instructions-sheet__head"><h3>'+esc(tr('lcSlotTitle'))+'</h3></header><p class="lc-slot-change">'+esc(tr('lcSlotCapacity',{current:current,next:next}))+'</p><p class="lc-note">'+esc(tr('lcSlotBody'))+'</p><p class="lc-slot-price"><strong>'+esc(tr('lcSlotCost',{cost:cost}))+'</strong><span>'+esc(tr('lcSlotBalance',{balance:balance}))+'</span></p><div class="lc-slot-actions"><button type="button" class="meta-chip" data-slot-cancel>'+esc(tr('lcSlotCancel'))+'</button><button type="button" class="btn btn-primary" data-slot-buy>'+esc(tr('lcSlotBuy',{cost:cost}))+'</button></div></section>';function close(value){layer.remove();document.body.style.overflow='';resolve(value);}document.body.style.overflow='hidden';document.body.appendChild(layer);layer.addEventListener('click',function(event){if(event.target===layer||event.target.closest('[data-slot-cancel]'))close(false);if(event.target.closest('[data-slot-buy]'))close(true);});});}
    function celebrate(s,selector,previous){var root=document.querySelector('[data-live-campaigns="'+s.id+'"]');var node=root&&root.querySelector(selector);if(!node)return;var total=Number(node.dataset.slotTotal),parts=node.textContent.split('/');if(parts.length>1&&Number.isFinite(previous)){var nextText=parts[parts.length-1];parts[parts.length-1]=nextText.replace(String(total),String(previous));node.textContent=parts.join('/');requestAnimationFrame(function(){parts[parts.length-1]=nextText;node.textContent=parts.join('/');});}node.classList.add('is-slot-flash');var badge=document.createElement('span');badge.className='lc-slot-plus';badge.textContent=tr('lcSlotPlus');node.parentElement.appendChild(badge);var haptic=window.Telegram&&Telegram.WebApp&&Telegram.WebApp.HapticFeedback;if(haptic&&haptic.notificationOccurred)haptic.notificationOccurred('success');setTimeout(function(){badge.remove();node.classList.remove('is-slot-flash');},1600);}
    async function confirmBuy(message) { return new Promise(function(resolve){if(window.tg&&window.tg.showConfirm)window.tg.showConfirm(message,resolve);else resolve(window.confirm(message));}); }
    function mount(card,p) {
        if(p.phase!=='live')return;
        var s=state(p.id||p.app_id);s.project=p;var panel=card.querySelector('[data-live-campaigns]');if(!panel)return;
        // A native checkbox toggles on Space keyup. Replacing it between
        // keydown and keyup loses the action, even if focus is restored.
        panel.onkeydown=function(event){if(event.code==='Space'&&event.target.matches('input[role="switch"]'))s.keyboardAction=true;};
        panel.onkeyup=function(event){if(event.code!=='Space')return;s.keyboardAction=false;setTimeout(function(){if(s.repaintAfterKey){s.repaintAfterKey=false;repaint(s,true);}},0);};
        panel.onfocusout=function(){if(s.keyboardAction)setTimeout(function(){if(!panel.contains(document.activeElement)){s.keyboardAction=false;if(s.repaintAfterKey){s.repaintAfterKey=false;repaint(s,true);}}},0);};
        panel.oninput=function(event){var editor=event.target.closest('.lc-contract-editor');if(editor)ProjectContractPricing.update(editor);};
        panel.onclick=async function(event) {
            var paceToggle=event.target.closest('[data-lps-toggle]');
            if(paceToggle){event.preventDefault();event.stopPropagation();var body=panel.querySelector('[data-lps-detail]');if(body)body.hidden=!body.hidden;return;}
            var summary=event.target.closest('summary');
            if(summary&&summary.parentElement.tagName==='DETAILS'){event.preventDefault();event.stopPropagation();summary.parentElement.open=!summary.parentElement.open;return;}
            if(event.target.closest('.lc-switch'))event.stopPropagation();
            var control=event.target.closest('[data-lc-action]');if(!control)return;
            event.stopPropagation();var action=control.dataset.lcAction,c=current(s,control.dataset.campaign);
            if(action==='showcase'||action==='guests'){if(window.switchTab)window.switchTab('market');if(window.switchMarketSubTab)window.switchMarketSubTab('seeking');if(action==='guests'){var guests=document.getElementById('guest-projects-section');if(guests){if(!guests.classList.contains('expanded')&&window.toggleGuestProjectsAccordion)window.toggleGuestProjectsAccordion();guests.scrollIntoView({behavior:'smooth',block:'start'});}}return;}
            if(action==='create'||action==='create-compact')return window.LiveCampaignWizard.open(s.id,event);
            if(action==='toggle-list'){s.compactExpanded=!s.compactExpanded;repaint(s,true);return;}
            if(action==='retry')return read(s);
            if(action==='project-pool')return openPool(s.id,control);
            if(action==='project-admission'&&window.LiveAdmission)return LiveAdmission.open(s.id,s.control);
            if(action==='project-pace')return openPace(s.id,control);
            if(action==='show-parameters'){
                window.LiveProjectWorkspace?.open(s.id,'parameters');
                var ref='campaign-'+s.id+'-0',params=document.getElementById('project-parameters-'+ref);
                if(params){if(!params.classList.contains('is-expanded'))ProjectParameters.toggle(ref,event);params.scrollIntoView({behavior:'smooth',block:'nearest'});}
                return;
            }
            if(action==='buy-active')return buyActive(s);
            if(action==='keyword'&&c)return mutate(s,c,'keywords/'+Number(control.dataset.keyword),'PATCH',{revision:c.revision,enabled:control.dataset.enabled==='true'});
            if(!c||s.pending.has(c.id))return;
            if(action==='delete')return removeCampaign(s,c);
            if(action==='edit-contracts')return window.LiveCampaignWizard.editAt(s.id,c,4);
            if(action==='edit'){
                if(c.definition)return window.LiveCampaignWizard.edit(s.id,c,event);
                window.LiveProjectWorkspace?.open(s.id,'parameters');
                var ref='campaign-'+s.id+'-0',params=document.getElementById('project-parameters-'+ref);
                if(params){if(!params.classList.contains('is-expanded'))ProjectParameters.toggle(ref,event);params.scrollIntoView({behavior:'smooth',block:'center'});var first=params.querySelector('.pc-project-param');if(first)first.focus({preventScroll:true});}return;
            }
            if(action==='toggle-status')return mutate(s,c,c.definition?'growth-status':'status','PATCH',{revision:c.revision,status:control.checked?'active':'paused'});
            if(action==='status')return window.LiveCampaignWallet.openStatus({get:function(){return current(s,c.id);},change:function(value){var row=current(s,c.id);return row&&mutate(s,row,row.definition?'growth-status':'status','PATCH',{revision:row.revision,status:value});}},control);
            if(action==='buy'){var before=c.total_slots;if(!(await confirmSlot({current:before,cost:c.next_slot_price,balance:walletBalance(s)})))return;s.slotGlow={selector:'.lc-slot-line strong',previous:before};if(!(await mutate(s,c,'buy-slot','POST',{expected_slot:c.next_slot,expected_price:c.next_slot_price},true)))s.slotGlow=null;return;}
            if(action==='day') {
                var day=Number(control.dataset.day);if(day===1||![4,7,10,14].includes(day))return;
                var days=new Set(c.control_days);
                if(days.has(day) && Array.from(days).filter(function(d){return d!==1;}).length===1){
                    if(window.showToast)window.showToast(tr('lcMinimumCheckpoint'));return;
                }
                if(days.has(day))days.delete(day);else days.add(day);
                var payload=settings(c);payload.control_days=Array.from(days).sort(function(a,b){return a-b;});return mutate(s,c,'settings','PATCH',payload);
            }
        };
        if (!card.classList.contains('lws-card')) {
            if (!s.controller && (!s.loaded || Date.now() - s.readAt > 30000)) read(s);
            else repaint(s);
            return;
        }
        if (s.loaded) {
            p.live_project_control = s.control;
            p.live_campaign_pace = s.pace;
            p.live_campaign_hud = s.hud;
            p.live_tier_event = s.control?.tier_event || null;
            LiveProjectControl.updateStatus(p, s.pace, s.rows);
            window.LiveProjectMetrics?.repaint(s.id);
        }
        if (s.observedCard) visibility?.unobserve(s.observedCard);
        s.observedCard = card;
        if (visibility) visibility.observe(card);
        else if (needsCampaigns(s)) activate(s.id);
        if (['campaigns', 'parameters'].includes(card.dataset.lwsArea)) activate(s.id);
    }
    var visibility = window.IntersectionObserver ? new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (!entry.target.isConnected) { visibility.unobserve(entry.target); return; }
            var s = state(Number(entry.target.querySelector('[data-live-campaigns]').dataset.liveCampaigns));
            if (s.observedCard !== entry.target) return;
            s.visibleCard = entry.isIntersecting ? entry.target : null;
            if (!entry.isIntersecting) return;
            if (needsCampaigns(s)) {
                var activeArea = entry.target.dataset.lwsArea;
                if (activeArea === 'campaigns' || activeArea === 'parameters') { activate(s.id); return; }
                var run = function () { if (s.visibleCard === entry.target && entry.target.isConnected && needsCampaigns(s)) activate(s.id); };
                if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 120 });
                else setTimeout(run, 32);
            }
        });
    }, {rootMargin:'160px 0px'}) : null;
    function activate(id) {
        var s = state(id);
        if (!s.loaded || s.error || Date.now() - s.readAt > 30000) return read(s);
        var card = workspaceCard(s);
        if (card && card === s.visibleCard && (s.pace?.pause_until || s.pace?.policies?.length)) queueRead(s, Math.max(1000, 60000 - (Date.now() - s.readAt)));
        return Promise.resolve();
    }

 function marketBadges(item){if(!item.live_bridge)return '';var days=item.live_bridge.control_days||[1,4,7,10,14];return '<button type="button" class="meta-chip lc-market-live" data-lc-hint="live">Live</button>'+(days.length<5?'<button type="button" class="meta-chip lc-market-days" data-lc-hint="days" data-days="'+days.join(' · ')+'">📸 '+days.join(' · ')+'</button>':'');}
 document.addEventListener('click',function(event){var target=event.target.closest('[data-lc-hint]');if(!target)return;event.stopPropagation();if(window.showToast)window.showToast(tr(target.dataset.lcHint==='live'?'lcLiveHint':'lcDaysHint',{days:target.dataset.days||''}));});
 function normalActions(test,day) {
    if(test.live_bridge?.billing==='live_contract'&&window.LiveContracts)return LiveContracts.testActions(test,day);
    var id=Number(test.id||test.app_id),user=esc(String(test.owner_username||'').replace(/[^A-Za-z0-9_]/g,''));
    if(day>14)return '<p class="lc-note">'+esc(tr('lcComplete'))+'</p><button type="button" class="btn" onclick="openCheckinOptionsModal('+id+',\''+user+'\')">📎 '+esc(tr('checkinOptionsTitle'))+'</button>';
    var offer=typeof getScreenshotBoostOffer==='function'?getScreenshotBoostOffer(test,day):null;
    var clip=typeof getScreenshotBoostPaperclipContent==='function'&&typeof myTests!=='undefined'?getScreenshotBoostPaperclipContent(id):'';
    var pkg=String(test.package||test.package_name||test.external_package_name||'').replace(/\\/g,'\\\\').replace(/'/g,"\\'");
    var openLabel=esc(typeof window.t==='function'?window.t('openBtn',{},window.lang||'ru'):'Open');
    return '<div class="action-row extension-checkin-row'+(offer?' extension-boost-confirm-row':'')+'"><button type="button" class="btn btn-secondary checkin-open-btn extension-open-btn" onclick="openProtectionBoostApp('+id+', \''+pkg+'\')" aria-label="'+openLabel+'"><span class="extension-open-btn__icon" aria-hidden="true"></span></button><div class="split-btn-group" style="width:100%;flex:1"><button id="btn-confirm-'+id+'" class="btn btn-success split-btn-main" onclick="confirmStart('+id+', {})">'+esc(tr('lcConfirm'))+'</button><button class="btn btn-success split-btn-options'+(offer?' has-screenshot-boost':'')+'" onclick="openCheckinOptionsModal('+id+',\''+user+'\')" title="'+esc(tr('checkinOptionsTitle'))+'" aria-label="'+esc(tr('checkinOptionsTitle'))+'">'+clip+'</button></div></div>';
 }
 function reports(test){var values=test.live_bridge&&test.live_bridge.additional_reports||[];return values.length?'<details class="lc-report-tasks"><summary>'+esc(tr('lcReportsTask'))+'</summary><ul>'+values.map(function(v){return '<li>'+esc(v)+'</li>';}).join('')+'</ul></details>':'';}

 window.addEventListener('live-campaigns:refresh',async function(event){var s=state(event.detail.appId);await read(s);if(s.actor!==actor())return;if(document.getElementById('tab-projects')?.classList.contains('lf-open'))return;var row=event.detail.reveal&&document.querySelector('[data-live-campaigns="'+s.id+'"] [data-campaign-id="'+Number(event.detail.campaignId)+'"]');if(row){window.LiveProjectWorkspace?.open(s.id,'campaigns');row.scrollIntoView({behavior:'smooth',block:'start'});var edit=row.querySelector('[data-lc-action="edit"]');if(edit)edit.focus({preventScroll:true});}});
 async function ready(id,force){var s=state(id);if(force&&(s.pending.size||s.keyboardAction))return null;if(force||!s.control||Date.now()-s.readAt>30000)await read(s);return s.actor===actor()&&s.control&&!s.error?s:null;}
 async function openPool(id,trigger){var s=await ready(id);if(!s)return false;LiveCampaignWallet.open({get:function(){return s.actor===actor()?s.control:null;},change:function(data){return projectChange(s,'pool','POST',data);}},trigger);return true;}
 async function openPace(id,trigger,mode){var s=await ready(id);if(!s)return false;LiveProjectControl.open({appId:s.id,get:function(){return s.actor===actor()?s.control:null;},project:function(){return project(s);},rows:function(){return s.rows;},save:function(data,key){return projectChange(s,'pace','PATCH',data,key);}},trigger,mode);return true;}
 async function openAdmission(id){var s=await ready(id);if(s&&window.LiveAdmission)LiveAdmission.open(s.id,s.control);}
 async function openParameters(id){var s=await ready(id);if(!s)return false;return window.ProjectFeedback?.openSettings(s.id);}
 async function openFeedback(id){
     var s=await ready(id);if(!s)return;
     return ProjectParameters.openBridgeReviews('campaign-'+s.id+'-0');
 }
 function collapse(card){var panel=card.querySelector('[data-live-campaigns]');if(!panel)return;var s=state(panel.dataset.liveCampaigns);s.compactExpanded=false;repaint(s,true);}
 window.addEventListener('blur',function(){states.forEach(function(s){if(!s.keyboardAction)return;s.keyboardAction=false;if(s.repaintAfterKey){s.repaintAfterKey=false;repaint(s,true);}});});
 async function ownerCampaignAction(id, campaignId, action, trigger) {
     var s=await ready(id), c=s&&current(s,campaignId);
     if(!s||!c||c.kind==='closed_bridge'||!c.definition)return false;
     if(action==='edit')return window.LiveCampaignWizard?.edit(id,c);
     if(action==='remove')return removeCampaign(s,c);
     if(action==='toggle-status'){
         if(s.pending.has(c.id))return false;
         return mutate(s,c,'growth-status','PATCH',{revision:c.revision,status:c.status==='active'?'paused':'active'});
     }
     if(action==='status')return LiveCampaignWallet.openStatus({
         get:function(){return current(s,c.id);},
         change:function(value){var row=current(s,c.id);return row&&mutate(s,row,'growth-status','PATCH',{revision:row.revision,status:value});}
     },trigger);
 }
 async function ownerBridgeAction(id,action,trigger,day){
     var s=await ready(id), c=s&&s.rows?.find(function(row){return row.kind==='closed_bridge';});
     if(!s||!c||s.pending.has(c.id))return false;
     if(action==='status')return LiveCampaignWallet.openStatus({
         get:function(){return current(s,c.id);},
         change:function(value){var row=current(s,c.id);return row&&mutate(s,row,'status','PATCH',{revision:row.revision,status:value});}
     },trigger);
     if(action==='buy'){
         if(!c.next_slot||s.confirmingSlot)return false;
         s.confirmingSlot=true;
         var accepted;
         try{accepted=await confirmSlot({current:c.total_slots,cost:c.next_slot_price,balance:walletBalance(s)});}
         finally{s.confirmingSlot=false;}
         if(!accepted||s.actor!==actor())return false;
         return mutate(s,c,'buy-slot','POST',{expected_slot:c.next_slot,expected_price:c.next_slot_price},true);
     }
     if(action==='day'&&[4,7,10,14].includes(day)){
         var days=new Set(c.control_days);
         if(days.has(day)&&Array.from(days).filter(function(value){return value!==1;}).length===1){
             if(window.showToast)window.showToast(tr('lcMinimumCheckpoint'));return false;
         }
         if(days.has(day))days.delete(day);else days.add(day);
         var payload=settings(c);payload.control_days=Array.from(days).sort(function(a,b){return a-b;});
         return mutate(s,c,'settings','PATCH',payload);
     }
 }
 async function ownerBuySlot(id){var s=await ready(id);if(s)return buyActive(s);}
 window.LiveCampaigns={ownerBridgeAction:ownerBridgeAction,ownerCampaignAction:ownerCampaignAction,ownerBuySlot:ownerBuySlot,activate:activate,workspaceCount:function(id){if(!id)return null;var s=state(id);return s.rows?s.rows.filter(function(c){return c.status==='active'||(c.kind!=='closed_bridge'&&c.contracts_enabled);}).length:null;},workspace:async function(id){var s=await ready(id,true);return s?{control:s.control,rows:s.rows||[]}:null;},openPool:openPool,openPace:openPace,openParameters:openParameters,openAdmission:openAdmission,openFeedback:openFeedback,requestKey:uuid,build:build,mount:mount,collapse:collapse,toastCode:toastCode,marketBadges:marketBadges,normalActions:normalActions,reports:reports,isControl:function(test,day){return !!(test&&test.live_bridge&&(test.live_bridge.control_days||[]).includes(Number(day)));}};
})();
