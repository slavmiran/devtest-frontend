/* Internal ratings, participant tickets and owner Telegram destinations. */
(function () {
    'use strict';
    var U = window.LiveMarketUI;
    var t = U.t, e = U.e;
    var criteria = ['pfEase', 'pfPerformance', 'pfUseful'];
    var modes = ['off', 'voluntary', 'mutual'];
    var inbox = {tickets: [], tasks: {}}, inboxActor = '', inboxKey = '', pending, loadedAt = 0;
    var threadState = new WeakMap();

    var settingsCache=new Map(), settingsLoads=new Map();
    function settingsKey(app){return U.auth()+':'+Number(app);}
    function cachedSettings(app){return settingsCache.get(settingsKey(app));}
    function rememberSettings(app,value){
        if(!value)return;
        settingsCache.set(settingsKey(app),value);
        document.querySelectorAll('[data-pf-route-status="'+Number(app)+'"]').forEach(function(node){
            node.textContent=t(value.telegram?.chat_id?'lcardChatConnected':'lcardChatMissing');
        });
    }
    async function fetchSettings(app){
        var key=settingsKey(app);
        if(settingsLoads.has(key))return settingsLoads.get(key);
        var promise=U.api('/apps/'+Number(app)+'/project-feedback-settings').then(function(response){
            if(key===settingsKey(app))rememberSettings(app,response.result);
            return response.result;
        }).finally(function(){settingsLoads.delete(key);});
        settingsLoads.set(key,promise);return promise;
    }
    function splitSettings(app,supplied,bridge){
        var cfg=supplied||cachedSettings(app);
        if(supplied)rememberSettings(app,supplied);
        var state=cfg?.impression, live=state?t('pfMode_'+state.mode):t('lmWaiting');
        if(state?.mode==='voluntary'&&state.bonus)live+=' · +'+state.bonus+' $BUST';
        if(cfg?.mutual_campaigns)live+=' · '+t('lcardMutualCampaigns',{n:cfg.mutual_campaigns});
        var request=cfg&&typeof cfg.bridge_reviews==='boolean'?cfg.bridge_reviews:bridge;
        var closed=request?t('lcardBridgeOn',{day:cfg?.bridge_review_day||7}):t('pcParamsOff');
        return '<section class="pc-project-param-split" data-project-param="feedback">'+
            '<button type="button" class="pc-project-param" data-pf-settings="'+Number(app)+'"><span class="pc-project-param__label">'+
            ProjectParameters.icon('reviews')+'<span>'+e(t('lcardLiveFeedback'))+'</span></span><span class="pc-project-param__value">'+e(live)+'</span></button>'+
            '<button type="button" class="pc-project-param" data-lcard-bridge-reviews="'+Number(app)+'"><span class="pc-project-param__label">'+
            ProjectParameters.icon('flask')+'<span>'+e(t('lcardBridgeFeedback'))+'</span></span><span class="pc-project-param__value">'+e(closed)+'</span></button></section>';
    }
    function campaignFields(draft){
        var cfg=cachedSettings(draft.appId),state=cfg?.impression;
        if(!cfg)return '<p role="status">'+e(t('lmLoading'))+'</p>';
        return '<section class="pf-config pf-campaign-config"><strong>'+e(t('lcardProjectFeedback'))+'</strong><p>'+
            e(t('pfMode_'+state.mode)+(state.bonus?' · +'+state.bonus+' $BUST':''))+'</p>'+
            '<label class="pf-inline"><input type="checkbox" data-pf-campaign-mutual'+(draft.impression_mutual?' checked':'')+
            (state.mode==='off'?' disabled':'')+'> '+e(t('lcardRequireMutual'))+'</label>'+
            '<p class="pf-muted">'+e(t('lcardProjectFeedbackHint'))+'</p><button type="button" class="lm-action" data-pf-settings="'+
            Number(draft.appId)+'">'+e(t('lcardOpenProjectFeedback'))+'</button></section>';
    }

    function configFields(value, maxDay, inherit) {
        var current = value || {mode: inherit ? 'inherit' : 'off', day: null, bonus: 0};
        var day = Math.min(maxDay,current.day || Math.max(2, maxDay - 4));
        var jitter = Number(current.jitter_days) || 0;
        var bonusVal = Number(current.bonus) || 0;
        var modeList = inherit ? ['inherit'].concat(modes) : ['off','voluntary'];
        var dayPct = maxDay > 2 ? Math.round((day - 2) * 1000 / (maxDay - 2)) / 10 : 100;
        var commentSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h18v13H8l-5 4Z"/><path d="M7 9h10M7 13h6"/></svg>';
        var modeGroup = '<div class="rt-group">' +
            '<div class="rt-group-head"><span>' + e(t('pfGroupMode')) + '</span></div>' +
            '<div class="rt-card">' +
            '<select data-pf-field="mode" hidden>' + modeList.map(function (mode) {
                return '<option value="' + mode + '"' + (mode === current.mode ? ' selected' : '') + '>' + e(t('pfMode_' + mode)) + '</option>';
            }).join('') + '</select>' +
            '<div class="rt-seg" role="group" aria-label="' + e(t('pfMode')) + '">' + modeList.map(function (mode) {
                return '<button type="button" class="rt-seg-btn" data-pf-mode-pick="' + mode + '" aria-pressed="' + (mode === current.mode) + '">' + e(t('pfModeShort_' + mode)) + '</button>';
            }).join('') + '</div>' +
            '<small class="rt-hint" data-pf-mode-hint>' + e(t('pfModeDesc_' + current.mode)) + '</small>' +
            '</div></div>';
        var criteriaGroup = '<div class="rt-group">' +
            '<div class="rt-group-head"><span>' + e(t('pfGroupCriteria')) + '</span></div>' +
            '<div class="rt-card pf-criteria-card">' +
            '<div class="pf-criteria-stars">' + criteria.map(function (k) {
                return '<div><span>' + e(t(k)) + '</span><span class="pf-stars-glyph" aria-hidden="true">☆☆☆☆☆</span></div>';
            }).join('') + '</div>' +
            '<div class="pf-criteria-comment">' + commentSvg + '<div><strong>' + e(t('pfCommentBoxTitle')) + '</strong><small>' + e(t('pfCommentBoxDesc')) + '</small></div></div>' +
            '</div></div>';
        var scheduleGroup = '<div class="rt-group" data-pf-open-fields' + (modes.indexOf(current.mode) > 0 ? '' : ' hidden') + '>' +
            '<div class="rt-group-head"><span>' + e(t('pfGroupSchedule')) + '</span><b data-pf-day-badge>' + (current.day ? 'D' + day : e(t('pfAutoDayShort'))) + '</b></div>' +
            '<div class="rt-card">' +
            '<label class="pf-switch-row"><span><strong>' + e(t('pfCustomDay')) + '</strong><small>' + e(t('bpBeforeFinish')) + '</small></span>' +
            '<input type="checkbox" class="pf-switch-input" data-pf-field="custom"' + (current.day ? ' checked' : '') + '>' +
            '<span class="lf-switch" aria-hidden="true"></span></label>' +
            '<div class="lcw-slider rt-slider pf-day-slider" data-pf-day-box' + (current.day ? '' : ' hidden') + '>' +
            '<div class="lcw-slider-head"><span>' + e(t('pfOpeningDay')) + '</span><output data-pf-day-output>D' + day + '</output></div>' +
            '<input type="range" class="lcw-range rt-range" data-pf-field="day" min="2" max="' + maxDay + '" value="' + day + '" style="--p:' + dayPct + '%">' +
            '<div class="lcw-slider-scale" aria-hidden="true"><span>D2</span><span>D' + maxDay + '</span></div></div>' +
            '<div class="rt-divider"></div>' +
            '<div class="pf-jitter-block"><span class="pf-field-label">' + e(t('bpJitter')) + '</span>' +
            '<select data-pf-field="jitter" hidden>' + [0,1,2,3].map(function (days) {
                return '<option value="' + days + '"' + (days === jitter ? ' selected' : '') + '>' + days + '</option>';
            }).join('') + '</select>' +
            '<div class="lse-jitter-pills">' + [0,1,2,3].map(function (days) {
                return '<button type="button" data-pf-jitter-pick="' + days + '" aria-pressed="' + (days === jitter) + '">' + (days ? '±' + days : e(t('lseJitterNone'))) + '</button>';
            }).join('') + '</div>' +
            '<small class="rt-hint" data-pf-window data-pf-generic="' + (!inherit) + '"' + (!inherit && !current.day ? ' hidden' : '') + '>' + e(t('bpFeedbackWindow', {
                min: Math.max(2, day - jitter), max: Math.min(maxDay, day + jitter)
            })) + ' · ' + e(t('bpJitterHelp')) + '</small></div>' +
            '</div></div>';
        var bonusGroup = '<div class="rt-group" data-pf-bonus-box' + (current.mode === 'voluntary' ? '' : ' hidden') + '>' +
            '<div class="rt-group-head"><span>' + e(t('pfGroupBonus')) + '</span><b data-pf-bonus-badge>' + (bonusVal ? '+' + bonusVal + ' $BUST' : e(t('pfBonusZero'))) + '</b></div>' +
            '<div class="rt-card">' +
            '<div class="pf-bonus-row"><div class="pf-bonus-stepper">' +
            '<button type="button" data-pf-bonus-step="-5" aria-label="−5">−</button>' +
            '<input type="number" inputmode="numeric" data-pf-field="bonus" min="0" max="300" value="' + bonusVal + '">' +
            '<button type="button" data-pf-bonus-step="5" aria-label="+5">+</button></div>' +
            '<span class="pf-bonus-unit">$BUST</span></div>' +
            '<div class="pf-bonus-presets">' + [0,15,35,50,100].map(function (p) {
                return '<button type="button" data-pf-bonus-preset="' + p + '" aria-pressed="' + (bonusVal === p) + '">' + (p ? '+' + p : '0') + '</button>';
            }).join('') + '</div>' +
            '<small class="rt-hint">' + e(t('pfBonusStepperHint')) + '</small>' +
            '</div></div>';
        return '<div class="pf-config rt-view">' +
            modeGroup + criteriaGroup + scheduleGroup + bonusGroup +
            '<p class="rt-inline-note" data-pf-mirror-hint' + (current.mode === 'mutual' ? '' : ' hidden') + '>' + e(t('pfMirrorHint')) + '</p></div>';
    }

    function configValue(field) {
        var root = field.closest('.pf-config');
        var selected = root.querySelector('[data-pf-field="mode"]').value;
        var custom = root.querySelector('[data-pf-field="custom"]').checked;
        var knob = root.querySelector('[data-pf-field="day"]'), maxDay = Number(knob.max);
        var day = custom ? Number(knob.value) : Math.max(2, maxDay-4);
        var jitter = Number(root.querySelector('[data-pf-field="jitter"]').value);
        var bonus = root.querySelector('[data-pf-field="bonus"]');
        var bonusNum = Math.max(0, Math.min(300, Number(bonus.value) || 0));
        root.querySelector('[data-pf-open-fields]').hidden = !['voluntary','mutual'].includes(selected);
        root.querySelector('[data-pf-bonus-box]').hidden = selected !== 'voluntary';
        root.querySelector('[data-pf-day-box]').hidden = !custom;
        root.querySelector('[data-pf-day-output]').textContent = 'D' + day;
        var dayPct = maxDay > 2 ? Math.round((day - 2) * 1000 / (maxDay - 2)) / 10 : 100;
        knob.style.setProperty('--p', dayPct + '%');
        var dayBadge = root.querySelector('[data-pf-day-badge]');
        if (dayBadge) dayBadge.textContent = custom ? 'D' + day : t('pfAutoDayShort');
        var bonusBadge = root.querySelector('[data-pf-bonus-badge]');
        if (bonusBadge) bonusBadge.textContent = bonusNum ? '+' + bonusNum + ' $BUST' : t('pfBonusZero');
        var modeHint = root.querySelector('[data-pf-mode-hint]');
        if (modeHint) modeHint.textContent = t('pfModeDesc_' + selected);
        root.querySelectorAll('[data-pf-mode-pick]').forEach(function (b) {
            b.setAttribute('aria-pressed', String(b.dataset.pfModePick === selected));
        });
        root.querySelectorAll('[data-pf-jitter-pick]').forEach(function (b) {
            b.setAttribute('aria-pressed', String(Number(b.dataset.pfJitterPick) === jitter));
        });
        var windowHint = root.querySelector('[data-pf-window]');
        windowHint.hidden = !custom && windowHint.dataset.pfGeneric==='true';
        windowHint.textContent = t('bpFeedbackWindow', {
            min:Math.max(2,day-jitter),max:Math.min(maxDay,day+jitter)
        }) + ' · ' + t('bpJitterHelp');
        root.querySelector('[data-pf-mirror-hint]').hidden = selected !== 'mutual';
        if (selected === 'inherit') return null;
        return {mode: selected, day: custom ? day : null, bonus: selected === 'voluntary' ? bonusNum : 0,
            ...(jitter && selected !== 'off' ? {jitter_days:jitter} : {})};
    }

    function badgeLabel(value) {
        if (!value || !['voluntary','mutual'].includes(value.mode)) return '';
        return t(value.mode === 'mutual' ? 'pfChipMutual' : value.bonus ? 'pfChipBonus' : 'pfChipVoluntary', {n: value.bonus});
    }
    function badge(value) {
        var label=badgeLabel(value);
        return label?'<span class="meta-chip pf-badge">'+e(label)+'</span>':'';
    }

    function ownerTools(app, live, routingTitle) {
        return '<button type="button" class="pc-project-param" data-pf-route="' + Number(app) + '" aria-haspopup="dialog">' +
            '<span class="pc-project-param__label"><span aria-hidden="true">🏠</span><span>' + e(t(routingTitle || 'pfRoutes')) + '</span></span>' +
            '<span class="pc-project-param__value">' + e(t('lcConfigure')) + '</span>' +
            '<span class="pc-project-param__edit" aria-hidden="true">›</span></button>' +
            (live ? '<button type="button" class="pc-project-param" data-pf-settings="' + Number(app) + '">⭐ ' + e(t('pfModule')) + '</button>' : '');
    }

    function topicReference(value) {
        var text = value.trim();
        if (!text) return {topic: null};
        if (/^\d+$/.test(text) && Number(text) <= 2147483647) return {topic: Number(text)};
        var url;
        try { url = new URL(text); } catch (_) { return null; }
        if (url.protocol !== 'https:' || url.host !== 't.me' || url.username || url.password) return null;
        var path = url.pathname.replace(/\/$/, '').split('/').slice(1);
        var privateLink = path[0] === 'c';
        if (path.length !== (privateLink ? 4 : 3) ||
            !/^[1-9]\d{0,9}$/.test(path.at(-1)) || !/^[1-9]\d{0,9}$/.test(path.at(-2)) ||
            !(privateLink ? /^[1-9]\d{0,11}$/.test(path[1]) : /^[A-Za-z0-9_]+$/.test(path[0]))) return null;
        var topic = Number(path.at(-2));
        return topic <= 2147483647 ? {topic: topic, chat: privateLink ? '-100' + path[1] : null} : null;
    }

    async function settings(app, routing) {
        var actor = U.auth();
        var layer = U.sheet(t(routing ? 'pfRoutes' : 'pfModule'), '<p>' + e(t('lmLoading')) + '</p>');
        if (!routing) layer.querySelector('.lm-sheet')?.classList.add('lf-sheet-v5');
        var host = layer.querySelector('.lm-sheet-body');
        try {
            var result = await fetchSettings(app);
            if (!layer.isConnected || actor !== U.auth()) return;
            var route = result.telegram || {}, topics = route.topics || {}, defaults=result.profile_telegram||result.suggested_telegram;
            var usingProfile=!!route.inherited;
            host.innerHTML = '<form class="pf-layout">' + (routing ?
                '<p>' + e(t('pfRouteGuide')) + '</p>'+
                (defaults?'<button type="button" class="lm-action" data-pf-use-default>'+e(t(result.profile_telegram?'lcardUseProfile':'lcardUseOtherProject'))+'</button>':'')+
                '<label>' + e(t('pfGroupId')) +
                '<input class="gtw-input" name="chat" type="text" inputmode="text" pattern="-?[0-9]+" placeholder="-100…" value="' + e(route.chat_id || '') + '" required></label>' +
                (route.title ? '<small class="pf-muted">' + e(route.title) + '</small>' : '') +
                ['reports','private','updates'].map(function (key) {
                    return '<label>' + e(t('pfTopic_' + key)) + '<input class="gtw-input" data-pf-topic name="' + key +
                        '" type="text" value="' + e(topics[key]) +
                        '" placeholder="' + e(t('pfTopicDisabled')) + '"></label>';
                }).join('') + '<small class="pf-muted">' + e(t('pfTopicGeneral')) + ' ' + e(t('pfTopicPaste')) + '</small><label class="pf-inline"><input type="checkbox" name="profile_default"> '+
                e(t('lcardProfileDefault'))+'</label><small class="pf-muted">'+e(t('lcardProfileHint'))+'</small>' :
                configFields(result.impression, 60, false)) +
                '<p class="lm-error" role="alert" data-pf-error></p><div class="pf-actions"><button class="' + (routing ? 'lm-action lm-action-primary' : 'lf-save-btn') + '">' +
                e(t('pfSave')) + '</button>' + (routing && route.chat_id ? '<button type="button" class="lm-action" data-pf-disconnect>' +
                e(t('pfDisconnect')) + '</button>' : '') + '</div></form>';
            var form = host.querySelector('form');
            var useDefault=form.querySelector('[data-pf-use-default]');
            if(useDefault)useDefault.onclick=function(){
                form.elements.chat.value=defaults.chat_id;
                ['reports','private','updates'].forEach(function(key){form.elements[key].value=defaults.topics?.[key]??'';});
                usingProfile=!!result.profile_telegram;
            };
            function normalizeTopic(input, replace) {
                var reference = topicReference(input.value);
                var group = form.elements.chat;
                var conflict = reference && reference.chat && group.value.trim() && reference.chat !== group.value.trim();
                input.setCustomValidity(!reference || conflict ? t(conflict ? 'pfTopicWrongGroup' : 'pfTopicInvalidLink') : '');
                if (!reference || conflict) return;
                if (reference.chat && !group.value.trim()) group.value = reference.chat;
                if (replace && reference.topic != null && !reference.chat) input.value = reference.topic;
            }
            form.addEventListener('input', function (event) {
                if(event.target.matches('[data-pf-topic],[name="chat"]'))usingProfile=false;
                if (event.target.dataset.pfField) configValue(event.target);
                if (event.target.matches('[data-pf-topic]')) normalizeTopic(event.target, false);
                if (event.target.name === 'chat') form.querySelectorAll('[data-pf-topic]').forEach(function (input) { normalizeTopic(input, false); });
            });
            form.addEventListener('change', function (event) {
                if (event.target.matches('[data-pf-topic]')) normalizeTopic(event.target, true);
            });
            form.addEventListener('click', function (event) {
                var modeBtn = event.target.closest('[data-pf-mode-pick]');
                if (modeBtn) {
                    var modeSel = form.querySelector('[data-pf-field="mode"]');
                    if (modeSel) { modeSel.value = modeBtn.dataset.pfModePick; configValue(modeSel); }
                    try { (window.Telegram?.WebApp || window.tg)?.HapticFeedback?.selectionChanged?.(); } catch (_) {}
                    return;
                }
                var jitBtn = event.target.closest('[data-pf-jitter-pick]');
                if (jitBtn) {
                    var jitSel = form.querySelector('[data-pf-field="jitter"]');
                    if (jitSel) { jitSel.value = jitBtn.dataset.pfJitterPick; configValue(jitSel); }
                    try { (window.Telegram?.WebApp || window.tg)?.HapticFeedback?.selectionChanged?.(); } catch (_) {}
                    return;
                }
                var btn = event.target.closest('[data-pf-bonus-step],[data-pf-bonus-preset]');
                if (!btn) return;
                var bonusInput = form.querySelector('[data-pf-field="bonus"]');
                if (!bonusInput) return;
                var next = btn.dataset.pfBonusPreset !== undefined
                    ? Number(btn.dataset.pfBonusPreset)
                    : Math.max(0, Math.min(300, (Number(bonusInput.value) || 0) + Number(btn.dataset.pfBonusStep)));
                bonusInput.value = next;
                form.querySelectorAll('[data-pf-bonus-preset]').forEach(function (chip) {
                    chip.setAttribute('aria-pressed', String(Number(chip.dataset.pfBonusPreset) === next));
                });
                configValue(bonusInput);
                try { (window.Telegram?.WebApp || window.tg)?.HapticFeedback?.selectionChanged?.(); } catch (_) {}
            });
            form.onsubmit = function (event) { event.preventDefault(); save(false); };
            var disconnect = form.querySelector('[data-pf-disconnect]');
            if (disconnect) disconnect.onclick = function () { if (window.confirm(t('pfDisconnectConfirm'))) save(true); };
            async function save(remove) {
                var submit = form.querySelector('button:not([type])');
                if (submit.disabled) return;
                submit.disabled = true;
                var path = routing ? 'feedback-telegram-route' : 'project-feedback-settings';
                try {
                    var data = {settings: !routing ? configValue(form.querySelector('[data-pf-field]')) : null};
                    if (routing) {
                        var fields = new FormData(form);
                        data = {chat_id: remove ? null : Number(fields.get('chat')), topics: {},
                            set_default:!remove&&form.elements.profile_default.checked,use_profile:!remove&&usingProfile};
                        if (!remove) ['reports','private','updates'].forEach(function (key) {
                            var raw = fields.get(key);
                            data.topics[key] = topicReference(raw).topic;
                        });
                    }
                    var saved=(await U.api('/apps/' + app + '/' + path, 'PUT', data)).result;
                    if(routing)rememberSettings(app,saved);
                    else rememberSettings(app,Object.assign({},result,{impression:saved}));
                    window.dispatchEvent(new CustomEvent('project-feedback:settings',{detail:{appId:app}}));
                    window.dispatchEvent(new CustomEvent('live-campaigns:refresh',{detail:{appId:app}}));
                    U.close(layer);
                    if (window.showToast) window.showToast(t('pfSaved'));
                } catch (error) { showError(form,error); }
                finally { submit.disabled = false; }
            }
        } catch (error) { host.textContent = errorLabel(error); }
    }

    function errorLabel(error) {
        var key = 'pfError_' + String(error && error.message || '');
        var text = t(key);
        return text === key ? t('lmUnavailable') : text;
    }
    function showError(host, error) {
        var field = host.querySelector('[data-pf-error]');
        if (field) field.textContent = errorLabel(error);
    }
    function mediaUrl(path) {
        return String(window.API_BASE || '/api').replace(/\/$/,'') + path + '?init_data=' + encodeURIComponent(U.auth());
    }
    function iconCopy(text) {
        return '<button type="button" class="meta-chip pf-copy" data-pf-copy="' + e(text) + '" aria-label="' + e(t('growthCopy')) +
            '" title="' + e(t('growthCopy')) + '">📋</button>';
    }
    function historyHtml(items) {
        return '<details class="pf-history" data-pf-history><summary>🕒 ' + e(t('pfHistory')) + '</summary>' +
            (items.length ? '<ol>' + items.map(function (item) {
                var key = ['bug','idea','scenario','screenshot'].includes(item.kind) ? item.kind : 'checkin';
                return '<li><header><span>' + e((item.day ? 'D' + item.day + ' · ' : '') +
                    t('pfKind_' + key) + (item.count > 1 ? ' ×' + item.count : '')) + '</span>' +
                    (item.text ? iconCopy(item.text) : '') + '</header>' +
                    (item.proof_id ? '<button class="pf-thumb" type="button" data-pf-proof="' + Number(item.proof_id) +
                        '" data-pf-count="' + Number(item.count || 1) + '" aria-label="' + e(t('pfOpenProof')) + '">📷</button>' : '') +
                    (item.text ? '<p>' + e(item.text) + '</p>' : '') + '</li>';
            }).join('') + '</ol>' : '<p class="pf-muted">' + e(t('pfHistoryEmpty')) + '</p>') + '</details>';
    }

    async function thumbnails(details) {
        var nodes = Array.from(details.querySelectorAll('[data-pf-proof]:not([data-loaded])'));
        var observer = new IntersectionObserver(function (entries) {
            entries.filter(function (entry) { return entry.isIntersecting; }).forEach(function (entry) {
                var node = entry.target;
                observer.unobserve(node);
                node.dataset.loaded='1';
                U.api('/checkin-proofs/' + Number(node.dataset.pfProof) + '/media-ticket','POST',{variant:'thumb'})
                    .then(function (response) {
                        if (!node.isConnected || !response.url) return;
                        var img = document.createElement('img');
                        img.src = /^https?:/i.test(response.url) ? response.url :
                            String(window.API_BASE || '/api').replace(/\/?api\/?$/,'') + response.url;
                        img.alt = '';
                        node.replaceChildren(img);
                    }).catch(function () { delete node.dataset.loaded; });
            });
        });
        nodes.forEach(function (node) { observer.observe(node); });
    }

    async function openImpression(app) {
        var actor = U.auth();
        var layer = U.sheet('⭐ ' + t('pfTitle'), '<p>' + e(t('lmLoading')) + '</p>');
        var host = layer.querySelector('.lm-sheet-body');
        try {
            var result = (await U.api('/apps/' + app + '/project-impression')).result;
            if (!layer.isConnected || actor !== U.auth()) return;
            var task = result.task;
            if (task && task.stage === 'submitted') {
                U.close(layer); return openThread(task.feedback_id);
            }
            if (!task || task.stage !== 'open') {
                host.textContent = t('pfLocked', {day: task && task.day || '—'}); return;
            }
            var scores = [0,0,0], mutual = task.mode === 'mutual';
            host.innerHTML = '<form class="pf-layout pf-impression"><p class="pf-lead">' + e(t('pfSubtitle')) + '</p>' +
                criteria.map(function (key, index) {
                    return '<fieldset class="pf-score" aria-label="' + e(t(key)) + '"><legend>' + e(t(key)) + '</legend><div>' +
                        [1,2,3,4,5].map(function (score) {
                            return '<button type="button" class="pf-star" aria-label="' + score + ' ★" aria-pressed="false" data-pf-score="' +
                                score + '" data-pf-criterion="' + index + '">★</button>';
                        }).join('') + '</div></fieldset>';
                }).join('') + '<output class="pf-average" data-pf-average>' + e(t('pfAverage',{n:'—'})) + '</output>' +
                '<small class="pf-muted">' + e(t('pfHonesty')) + '</small><label>' + e(t('pfText')) +
                '<textarea name="text" class="gtw-textarea" rows="3" maxlength="4000" placeholder="' + e(t('pfPlaceholder')) +
                '"></textarea></label><small data-pf-counter class="pf-muted"></small>' +
                (task.bonus ? '<label class="pf-inline"><input name="bonus" type="checkbox"> ' + e(t('pfClaimBonus',{n:task.bonus})) + '</label>' : '') +
                historyHtml(result.history || []) + '<label class="pf-inline"><input name="share" type="checkbox"> ' + e(t('pfConsent')) +
                '</label><small class="pf-muted">' + e(t('pfPrivacy')) + '</small><p class="lm-error" role="alert" data-pf-error></p>' +
                '<button class="lm-action lm-action-primary" data-pf-submit disabled>' + e(t('pfSend')) + '</button></form>';
            var form = host.querySelector('form'), submit = form.querySelector('[data-pf-submit]');
            function update() {
                var text = form.elements.text.value.trim().replace(/\s+/gu,' ');
                var length = Array.from(text).length;
                var minimum = mutual || Boolean(form.elements.bonus && form.elements.bonus.checked);
                var count = form.querySelector('[data-pf-counter]');
                count.textContent = minimum ? t('pfMinCount',{n:length}) : t('pfCount',{n:length});
                var complete = scores.every(Boolean), any = scores.some(Boolean);
                submit.disabled = (mutual ? !complete : any && !complete || !any && !length) || minimum && length < 80;
                var mean = complete ? (scores.reduce(function (a,b) { return a+b; },0)/3).toLocaleString(window.lang,{maximumFractionDigits:1}) : '—';
                form.querySelector('[data-pf-average]').textContent = t('pfAverage',{n:mean});
            }
            form.addEventListener('input', update);
            form.addEventListener('click',function (event) {
                var star = event.target.closest('[data-pf-score]');
                if (!star) return;
                var index = Number(star.dataset.pfCriterion), value = Number(star.dataset.pfScore);
                scores[index] = scores[index] === value ? 0 : value;
                form.querySelectorAll('[data-pf-criterion="' + index + '"]').forEach(function (item) {
                    item.classList.toggle('is-filled', Number(item.dataset.pfScore) <= scores[index]);
                    item.setAttribute('aria-pressed', String(Number(item.dataset.pfScore) === scores[index]));
                });
                update();
            });
            form.onsubmit = async function (event) {
                event.preventDefault();
                if (submit.disabled) return;
                submit.disabled = true;
                try {
                    var response = await U.api('/apps/' + app + '/project-impression','POST',{
                        text:form.elements.text.value, scores:scores.every(Boolean)?scores:null,
                        claim_bonus:Boolean(form.elements.bonus&&form.elements.bonus.checked),share_text:form.elements.share.checked});
                    U.close(layer); refreshCards(true); openThread(response.result);
                } catch (error) { showError(form,error); update(); }
            };
            update();
        } catch (error) { host.textContent = errorLabel(error); }
    }

    function threadControls(row) {
        var open = ['pending','needs_reply','new','processing'].includes(row.status);
        var owner = row.role === 'owner';
        return (row.type==='scenario'&&window.LiveScenarioUI?LiveScenarioUI.evidenceSlot(row.id):'')+
            '<div class="pf-chat-log" data-pf-chat-log></div>' +
            (open ? '<form class="pf-layout pf-compose"><small class="pf-muted">' + e(t(['bug','idea'].includes(row.type) ? 'pfPublicMirror' : 'pfPrivateThread')) +
                (owner && ['scenario','project_impression'].includes(row.type) && row.telegram_connected===false ?
                    ' · <button type="button" class="pf-connect-link" data-pf-route="'+Number(row.app_id)+'">'+e(t('lcardConnectChat'))+'</button>' : '')+
                '</small><label>' + e(t('pfReply')) +
                '<textarea class="gtw-textarea" name="body" maxlength="2000" rows="2"></textarea></label>' +
                '<label>' + e(t('pfAddScreenshot')) + '<input type="file" name="file" accept="image/png,image/jpeg,image/webp"></label>' +
                '<button class="lm-action lm-action-primary" disabled>' + e(t(owner ? 'pfAsk' : 'pfSend')) + '</button></form>' : '') +
            (owner && open ? '<div class="pf-actions"><button type="button" class="lm-action" data-pf-close="accepted">' + e(t('pfAccept')) +
                '</button>' + (['project_impression','scenario'].includes(row.type) ? '<button type="button" class="lm-action" data-pf-close="rejected">' +
                e(t('pfDecline')) + '</button>' : '') + '</div>' : '') +
            (owner && row.type === 'project_impression' && row.status === 'accepted' && row.scores && !row.shared_at ?
                '<div class="pf-share">' + (row.share_text ? '<label class="pf-inline"><input data-pf-share-text type="checkbox"> ' +
                e(t('pfIncludeText')) + '</label>' : '') + '<button type="button" class="lm-action" data-pf-share>' +
                e(t('pfShare')) + '</button></div>' : '') + '<p class="lm-error" role="alert" data-pf-error></p>';
    }
    function paintLog(host, row) {
        var log = host.querySelector('[data-pf-chat-log]');
        log.innerHTML = (row.status === 'needs_reply' ? '<p class="pf-muted">' + e(t('pfNeedsReply')) + '</p>' : '') +
            (row.scores ? '<p class="pf-ticket-scores">' + row.scores.map(function (value, index) {return e(t(criteria[index])) + ' · <b>' + Number(value) + '★</b>';}).join('<br>') + '</p>' : '') +
            (row.body ? '<article class="pf-message"><header>' + e(t('pfTester')) + iconCopy(row.body) + '</header><p>' + e(row.body) + '</p></article>' : '') +
            (row.comments.length >= 60 ? '<button type="button" class="meta-chip" data-pf-more>' + e(t('pfMore')) + '</button>' : '') +
            row.comments.map(function (comment) {
                var mine = comment.author_role === row.role;
                return '<article class="pf-message' + (mine ? ' is-mine' : '') + '"><header><span>' +
                    e(t(comment.author_role === 'owner' ? 'pfDeveloper' : 'pfTester')) + '</span>' +
                    (comment.body ? iconCopy(comment.body) : '') + '</header>' + (comment.body ? '<p>' + e(comment.body) + '</p>' : '') +
                    (comment.has_media ? '<a target="_blank" rel="noopener noreferrer" href="' + e(mediaUrl('/feedback/' + row.id +
                        '/thread/' + comment.id + '/media')) + '"><img alt="' + e(t('pfAddScreenshot')) + '" loading="lazy" src="' +
                        e(mediaUrl('/feedback/' + row.id + '/thread/' + comment.id + '/media')) + '"></a>' : '') + '</article>';
            }).join('');
    }
    function paintThread(host, row) {
        if (!host.isConnected) return;
        var card = host.closest('.fb-card');
        if (card && card.dataset.feedbackStatus !== row.status) {
            var open = ['new','pending','processing','needs_reply'].includes(row.status);
            card.dataset.feedbackStatus = row.status;
            card.classList.toggle('fb-card--new', open);
            card.classList.toggle('fb-card--processed', !open);
            card.classList.toggle('fb-card--rejected', row.status === 'rejected');
            if (!open) {
                card.querySelector('.fb-toolbar-decide')?.remove();
                card.querySelector('.fb-avatar-badge-new')?.remove();
            }
            var summary = card.querySelector('.fb-micro-line');
            if (summary && window.buildFeedbackMicroSummaryHtml) summary.innerHTML = window.buildFeedbackMicroSummaryHtml(row, row.status === 'rejected');
            if (window.applyProjectFeedbackFilters) window.applyProjectFeedbackFilters();
        }
        threadState.set(host,row);
        host.innerHTML = threadControls(row);
        paintLog(host,row);
        var form = host.querySelector('form');
        if (!form) return;
        var button = form.querySelector('button'), sending = false;
        function updateButton() {
            button.disabled = sending || (!form.elements.body.value.trim() && !form.elements.file.files.length);
        }
        form.addEventListener('input', updateButton);
        form.addEventListener('change', updateButton);
        form.onsubmit = async function (event) {
            event.preventDefault();
            if (button.disabled) return;
            var file = form.elements.file.files[0];
            sending = true;
            updateButton();
            try {
                var data = new FormData(form);
                if (!file) data.delete('file');
                else if (file.size > 3145728) throw Error('invalid_feedback_comment');
                data.set('init_data', U.auth());
                if (!form.dataset.key) form.dataset.key = window.LiveCampaigns.requestKey();
                data.set('request_key', form.dataset.key);
                var response = await fetch(String(window.API_BASE || '/api').replace(/\/$/,'') + '/feedback/' + row.id + '/thread',
                    {method:'POST',body:data});
                var result = await response.json();
                if (!response.ok) throw Error(result.code || 'unavailable');
                paintThread(host,result.result);
                refreshCards(true);
            } catch (error) { showError(host,error); }
            finally { sending = false; updateButton(); }
        };
    }

    async function loadThread(host, id) {
        var actor = U.auth();
        try {
            var result = (await U.api('/feedback/' + id + '/thread')).result;
            if (host.isConnected && actor === U.auth()) paintThread(host, result);
        }
        catch (error) { if (host.isConnected) host.textContent = errorLabel(error); }
    }
    function openThread(id) {
        var layer = U.sheet(t('pfThread'), '<section class="pf-thread" data-pf-thread-host><p>' + e(t('lmLoading')) + '</p></section>');
        loadThread(layer.querySelector('[data-pf-thread-host]'), Number(id));
    }
    function embed(id) {
        return '<details class="pf-thread-embed" data-pf-embed="' + Number(id) + '"><summary>💬 ' + e(t('pfThread')) +
            '</summary><section class="pf-thread" data-pf-thread-host><p>' + e(t('lmLoading')) + '</p></section></details>';
    }
    function ownerBanner(app) {
        return '';
    }
    function mountCard(card,id) {
        if (!card || !Number(id)) return;
        var slot = document.createElement('div');
        slot.className='pf-test-feedback';
        slot.dataset.pfCard=Number(id);
        card.append(slot);
        paintCards();
    }
    function paintCards() {
        var data = inboxActor === U.auth() ? inbox : {tickets: [], tasks: {}};
        document.querySelectorAll('[data-pf-card]').forEach(function (slot) {
            var app=Number(slot.dataset.pfCard), task=(data.tasks||{})[app];
            var tickets=(data.tickets||[]).filter(function (row) {return Number(row.app_id)===app;});
            var content=(task&&task.stage!=='submitted'?'<button type="button" class="lm-action" data-pf-impression="'+app+'"'+
                (task.stage==='locked'?' disabled':'')+'>⭐ '+e(task.stage==='locked'?t('pfLocked',{day:task.day}):t('pfModule'))+'</button>':'')+
                (tickets.length?'<details'+(tickets.some(function (row) {return row.status==='needs_reply';})?' open':'')+'><summary>💬 '+
                e(t(tickets.some(function (row) {return row.status==='needs_reply';})?'pfNeedsReply':'pfMyThreads'))+'</summary>'+
                tickets.map(function (row) {return '<button type="button" class="lm-action" data-pf-open-ticket="'+Number(row.id)+'">'+
                    e(t('pfKind_'+row.type)+(row.status==='needs_reply'?' · '+t('pfNeedsReply'):'')+
                        (row.message_text?' · '+row.message_text.trim().slice(0,54):''))+'</button>';}).join('')+'</details>':'');
            if (slot.dataset.pfContent!==content) { slot.dataset.pfContent=content; slot.innerHTML=content; }
        });
    }
    function refreshCards(force) {
        var actor=U.auth(), ids=Array.from(new Set(Array.from(document.querySelectorAll('[data-pf-card]'),function (slot) {
            return Number(slot.dataset.pfCard);
        }))).slice(0,100);
        if (inboxActor !== actor) paintCards();
        if (!actor||!ids.length) return;
        var key=actor+'|'+ids.sort().join(',');
        if (!force&&((pending&&pending===key)||key===inboxKey&&Date.now()-loadedAt<20000)) return;
        pending=key;
        var params=new URLSearchParams();
        ids.forEach(function (id) { params.append('app',String(id)); });
        U.api('/my-feedback-threads?'+params).then(function (response) {
            if (actor!==U.auth()||pending!==key) return;
            inbox=response.result||{tickets:[],tasks:{}}; inboxActor=actor; inboxKey=key; loadedAt=Date.now(); paintCards();
        }).catch(function () {}).finally(function () {if(pending===key)pending=null;});
    }

    document.addEventListener('toggle',function (event) {
        var node=event.target;
        if (!(node instanceof HTMLDetailsElement)||!node.open) return;
        if(node.dataset.pfEmbed) loadThread(node.querySelector('[data-pf-thread-host]'),Number(node.dataset.pfEmbed));
        if(node.hasAttribute('data-pf-history')) thumbnails(node);
    },true);
    document.addEventListener('click',async function (event) {
        var bridge=event.target.closest('[data-lcard-bridge-reviews]');
        if(bridge){event.stopPropagation();return LiveCampaigns.openFeedback(Number(bridge.dataset.lcardBridgeReviews));}
        var b=event.target.closest('[data-pf-route],[data-pf-settings],[data-pf-impression],[data-pf-open-ticket],[data-pf-copy],[data-pf-proof],[data-pf-close],[data-pf-share],[data-pf-more]');
        if(!b)return;
        event.stopPropagation();
        if(b.dataset.pfRoute) return settings(Number(b.dataset.pfRoute),true);
        if(b.dataset.pfSettings) return settings(Number(b.dataset.pfSettings),false);
        if(b.dataset.pfImpression) return openImpression(Number(b.dataset.pfImpression));
        if(b.dataset.pfOpenTicket) return openThread(Number(b.dataset.pfOpenTicket));
        if(b.dataset.pfCopy) {
            if(window.LiveRouteUI&&await LiveRouteUI.copy(b.dataset.pfCopy)&&window.showToast)window.showToast(t('growthCopied'));
            return;
        }
        if(b.dataset.pfProof&&window.openCheckinProofOverview)return openCheckinProofOverview(Number(b.dataset.pfProof),{imageCount:Number(b.dataset.pfCount)});
        var host=b.closest('[data-pf-thread-host]'), row=threadState.get(host);
        if(!row||b.disabled)return;
        b.disabled=true;
        try {
            if(b.hasAttribute('data-pf-more')){
                var older=(await U.api('/feedback/'+row.id+'/thread?before='+Number(row.comments[0].id))).result;
                row.comments=older.comments.concat(row.comments);paintLog(host,row);
                var more=host.querySelector('[data-pf-more]');
                if(more)more.hidden=older.comments.length<60;
            } else if(b.hasAttribute('data-pf-share')){
                if(window.confirm(t('pfShareConfirm'))){
                    await U.api('/feedback/'+row.id+'/thread/share','POST',{include_text:Boolean(host.querySelector('[data-pf-share-text]:checked'))});
                    b.remove();
                    if(window.showToast)window.showToast(t('pfShared'));
                }
            } else if(b.dataset.pfClose){
                var canonical=['bug','idea'].includes(row.type);
                var updated=await U.api('/feedback/'+row.id+(canonical?'/accept':'/thread/close'),'POST',canonical?
                    {bust_amount:0,karma_amount:0,reply_text:''}:{action:b.dataset.pfClose});
                if(canonical)await loadThread(host,row.id);else paintThread(host,updated.result);
                refreshCards(true);
            }
        }catch(error){showError(host,error);}
        finally{b.disabled=false;}
    },true);
    setInterval(function () {
        if(document.hidden)return;
        if(document.querySelector('#tab-tests.active'))refreshCards();
        document.querySelectorAll('details[open] > [data-pf-thread-host],.lm-sheet-overlay [data-pf-thread-host]').forEach(function (host) {
            var row=threadState.get(host);
            if(!row||host.querySelector('textarea:focus')||host.querySelector('textarea')?.value||host.querySelector('input[type=file]')?.files.length)return;
            U.api('/feedback/'+row.id+'/thread').then(function (response) {
                if(!host.isConnected||threadState.get(host)!==row)return;
                if(response.result.status!==row.status||response.result.comments.at(-1)?.id!==row.comments.at(-1)?.id)paintThread(host,response.result);
            }).catch(function () {});
        });
    },20000);
    window.ProjectFeedback={configFields:configFields,configValue:configValue,badge:badge,badgeLabel:badgeLabel,embed:embed,ownerTools:ownerTools,
        settingsFor:cachedSettings,cachedSettings:cachedSettings,rememberSettings:rememberSettings,fetchSettings:fetchSettings,splitSettings:splitSettings,campaignFields:campaignFields,
        openRoutes:function(id){return settings(Number(id),true);},
        openSettings:function(id){return settings(Number(id),false);},
        ownerBanner:ownerBanner,mountCard:mountCard,refreshCards:refreshCards};
})();
