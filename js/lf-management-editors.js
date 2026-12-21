/* Focused v5.2 bottom-sheet editors and readonly participant preview for LIVE Management. */
(function () {
    'use strict';
    function apiBase() { return String(window.API_BASE || '/api').replace(/\/+$/, ''); }
    function auth() {
        try { return typeof window.getTelegramInitDataRaw === 'function' ? window.getTelegramInitDataRaw() : (window.Telegram?.WebApp?.initData || ''); }
        catch (_) { return ''; }
    }
    function t(k, v) { return String(window.t(k, v || {}, window.lang === 'en' ? 'en' : 'ru')); }
    function e(v) { return window.escapeHTML(String(v ?? '')); }
    function toast(k) { if (typeof window.showToast === 'function') window.showToast(t(k)); }

    function haptic(kind) {
        try {
            var h = (window.Telegram && window.Telegram.WebApp || window.tg)?.HapticFeedback;
            if (!h) return;
            if (kind === 'select' && h.selectionChanged) h.selectionChanged();
            else if (kind === 'success' && h.notificationOccurred) h.notificationOccurred('success');
            else if (h.impactOccurred) h.impactOccurred('light');
        } catch (_) {}
    }
    function sheet(title, inner) {
        var overlay = document.createElement('div');
        overlay.className = 'modal-overlay active lm-sheet-overlay';
        overlay.innerHTML = '<section class="project-instructions-sheet lm-sheet lf-sheet-v5" role="dialog" aria-modal="true" aria-label="' + e(title) + '">' +
            '<header class="lm-sheet-header"><h2>' + e(title) + '</h2><button type="button" data-lfe-close aria-label="' + e(t('mgClose')) + '">×</button></header>' +
            '<div class="lf-sheet-v5-body">' + inner + '</div></section>';
        document.body.appendChild(overlay);
        haptic('light');
        var closed = false;
        function close() {
            if (closed) return;
            closed = true;
            document.removeEventListener('keydown', onKey);
            var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
            if (typeof window.syncTelegramBackButton === 'function') window.syncTelegramBackButton();
            if (reduced) { overlay.remove(); return; }
            overlay.classList.add('is-closing');
            setTimeout(function () { overlay.remove(); }, 185);
        }
        function onKey(ev) { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(); } }
        overlay.addEventListener('click', function (ev) { if (ev.target === overlay || ev.target.closest('[data-lfe-close]')) close(); });
        document.addEventListener('keydown', onKey);
        if (typeof window.syncTelegramBackButton === 'function') window.syncTelegramBackButton();
        return { overlay: overlay, body: overlay.querySelector('.lf-sheet-v5-body'), close: close };
    }

    async function putProject(appId, payload) {
        var initData = auth();
        if (!initData) throw new Error('unauthorized');
        var res = await fetch(apiBase() + '/projects/' + Number(appId), {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(Object.assign({ init_data: initData }, payload))
        });
        var data = await res.json().catch(function () { return {}; });
        if (!res.ok || data.status !== 'success') throw new Error(data.code || 'save_failed');
        return data;
    }

    function syncLocal(appId, patch) {
        var p = (window.myProjects || []).find(function (item) { return Number(item.id || item.app_id) === Number(appId); });
        if (p) Object.assign(p, patch);
        window.dispatchEvent(new CustomEvent('live-campaigns:refresh', { detail: { appId: Number(appId) } }));
    }

    function openComment(project) {
        var appId = Number(project.id || project.app_id);
        var visible = project.owner_comment_visible !== false;
        var chips = ['chipBrowse', 'chipScreenshot3', 'chipJustOpen', 'chipTryFeatures'].map(function (k) { return t(k); }).filter(function (v) { return v && !v.startsWith('chip'); });
        var modal = sheet(t('mgOwnerComment'),
            '<button type="button" class="lf-switch-row" role="switch" aria-checked="' + visible + '" data-lfe-toggle>' +
            '<span><strong>' + e(t('ownerCommentToggle')) + '</strong><small>' + e(t('mgOwnerCommentToggleHint')) + '</small></span>' +
            '<i class="lf-switch' + (visible ? ' is-on' : '') + '" aria-hidden="true"></i></button>' +
            '<label class="field">' + e(t('pcParamsInstructionsModalLabel')) +
            '<textarea data-lfe-input maxlength="5000" rows="5" placeholder="' + e(t('instPlaceholder')) + '">' + e(project.instructions || '') + '</textarea></label>' +
            (chips.length ? '<div class="lf-chips-wrap">' + chips.map(function (c) { return '<button type="button" class="lf-chip-btn" data-lfe-chip="' + e(c) + '">' + e(c) + '</button>'; }).join('') + '</div>' : '') +
            '<p class="lm-error" role="alert" data-lfe-err></p>' +
            '<button type="button" class="lf-save-btn" data-lfe-save>' + e(t('mgSave')) + '</button>'
        );
        var sw = modal.body.querySelector('[data-lfe-toggle]');
        var ta = modal.body.querySelector('[data-lfe-input]');
        var err = modal.body.querySelector('[data-lfe-err]');
        var save = modal.body.querySelector('[data-lfe-save]');
        sw.onclick = function () {
            visible = !visible;
            haptic('select');
            sw.setAttribute('aria-checked', String(visible));
            sw.querySelector('.lf-switch').classList.toggle('is-on', visible);
        };
        modal.body.querySelectorAll('[data-lfe-chip]').forEach(function (btn) {
            btn.onclick = function () {
                var val = btn.dataset.lfeChip;
                ta.value = (ta.value ? ta.value.replace(/\s*$/, '\n') : '') + val;
                ta.focus({ preventScroll: true });
            };
        });
        save.onclick = async function () {
            save.disabled = true; err.textContent = '';
            var text = ta.value.trim();
            try {
                await putProject(appId, { instructions: text, owner_comment_visible: visible });
                syncLocal(appId, { instructions: text, owner_comment_visible: visible });
                haptic('success');
                toast('mgOwnerCommentSaved');
                modal.close();
            } catch (_) {
                err.textContent = t('pcParamsSaveError');
                save.disabled = false;
            }
        };
    }

    function openAccess(project) {
        var appId = Number(project.id || project.app_id);
        var hasData = !!(String(project.test_login || '').trim() || String(project.test_password || '').trim() || String(project.test_credentials_note || '').trim());
        var enabled = project.test_access_enabled !== false;
        var modal = sheet(t('mgTestAccess'),
            '<div class="lf-note-box">' + e(t('mgTestAccessPrivacy')) + '</div>' +
            '<button type="button" class="lf-switch-row" role="switch" aria-checked="' + enabled + '" data-lfe-toggle>' +
            '<span><strong>' + e(t('mgTestAccessToggle')) + '</strong><small>' + e(t('mgTestAccessToggleKeepHint')) + '</small></span>' +
            '<i class="lf-switch' + (enabled ? ' is-on' : '') + '" aria-hidden="true"></i></button>' +
            '<div class="lf-access-fields">' +
            '<label class="field">' + e(t('testLoginLabel')) + '<input data-lfe-login maxlength="150" autocomplete="off" spellcheck="false" value="' + e(project.test_login || '') + '"></label>' +
            '<label class="field">' + e(t('testPasswordLabel')) + '<input data-lfe-password maxlength="150" autocomplete="off" spellcheck="false" value="' + e(project.test_password || '') + '"></label>' +
            '<label class="field">' + e(t('testCredentialsNoteLabel')) + '<textarea data-lfe-note maxlength="300" rows="2" placeholder="' + e(t('testCredentialsPlaceholder')) + '">' + e(project.test_credentials_note || '') + '</textarea></label>' +
            '</div>' +
            '<p class="lm-error" role="alert" data-lfe-err></p>' +
            '<button type="button" class="lf-save-btn" data-lfe-save>' + e(t('mgSave')) + '</button>' +
            (hasData ? '<button type="button" class="lf-danger-btn" data-lfe-delete>' + e(t('mgTestAccessDelete')) + '</button>' : '')
        );
        var sw = modal.body.querySelector('[data-lfe-toggle]');
        var login = modal.body.querySelector('[data-lfe-login]');
        var pass = modal.body.querySelector('[data-lfe-password]');
        var note = modal.body.querySelector('[data-lfe-note]');
        var err = modal.body.querySelector('[data-lfe-err]');
        var save = modal.body.querySelector('[data-lfe-save]');
        var del = modal.body.querySelector('[data-lfe-delete]');
        sw.onclick = function () {
            enabled = !enabled;
            haptic('select');
            sw.setAttribute('aria-checked', String(enabled));
            sw.querySelector('.lf-switch').classList.toggle('is-on', enabled);
        };
        save.onclick = async function () {
            save.disabled = true; err.textContent = '';
            var patch = {
                test_access_enabled: enabled,
                test_login: login.value.trim().slice(0, 150),
                test_password: pass.value.trim().slice(0, 150),
                test_credentials_note: note.value.trim().slice(0, 300)
            };
            try {
                await putProject(appId, patch);
                syncLocal(appId, patch);
                haptic('success');
                toast(enabled ? 'mgTestAccessSaved' : 'mgTestAccessPaused');
                modal.close();
            } catch (_) {
                err.textContent = t('pcParamsSaveError');
                save.disabled = false;
            }
        };
        if (del) del.onclick = async function () {
            var ok = await new Promise(function (resolve) {
                var tg = window.Telegram && window.Telegram.WebApp;
                try { if (tg && typeof tg.showConfirm === 'function') { tg.showConfirm(t('mgTestAccessDeleteConfirm'), resolve); return; } } catch (_) {}
                resolve(window.confirm(t('mgTestAccessDeleteConfirm')));
            });
            if (!ok) return;
            del.disabled = true; save.disabled = true; err.textContent = '';
            var cleared = { test_access_enabled: false, test_login: '', test_password: '', test_credentials_note: '' };
            try {
                await putProject(appId, cleared);
                syncLocal(appId, cleared);
                toast('mgTestAccessCleared');
                modal.close();
            } catch (_) {
                err.textContent = t('pcParamsSaveError');
                del.disabled = false; save.disabled = false;
            }
        };
    }

    function openReputation(project) {
        var appId = Number(project.id || project.app_id);
        var cur = Number(project.min_reliability || 0);
        var modal = sheet(t('mgReputation'),
            '<div class="lf-note-box">' + e(t('mgReputationHint')) + '</div>' +
            '<label class="field">' + e(t('mgReputation')) + ' (%)<input type="number" inputmode="numeric" min="0" max="100" data-lfe-rel value="' + cur + '"></label>' +
            '<div class="lf-chips-wrap">' + [0, 50, 70, 80, 90].map(function (v) {
                return '<button type="button" class="lf-chip-btn" data-lfe-preset="' + v + '" aria-pressed="' + (cur === v) + '">' + (v === 0 ? e(t('mgNoThreshold')) : v + '%') + '</button>';
            }).join('') + '</div>' +
            '<p class="lm-error" role="alert" data-lfe-err></p>' +
            '<button type="button" class="lf-save-btn" data-lfe-save>' + e(t('mgSave')) + '</button>'
        );
        var inp = modal.body.querySelector('[data-lfe-rel]');
        var err = modal.body.querySelector('[data-lfe-err]');
        var save = modal.body.querySelector('[data-lfe-save]');
        function syncChips() {
            var val = Number(inp.value);
            modal.body.querySelectorAll('[data-lfe-preset]').forEach(function (c) {
                c.setAttribute('aria-pressed', String(Number(c.dataset.lfePreset) === val));
            });
        }
        inp.addEventListener('input', syncChips);
        modal.body.querySelectorAll('[data-lfe-preset]').forEach(function (c) {
            c.onclick = function () { inp.value = c.dataset.lfePreset; syncChips(); };
        });
        save.onclick = async function () {
            var val = Math.max(0, Math.min(100, Math.round(Number(inp.value) || 0)));
            save.disabled = true; err.textContent = '';
            try {
                await putProject(appId, { min_reliability: val });
                syncLocal(appId, { min_reliability: val });
                haptic('success');
                toast('mgReputationSaved');
                modal.close();
            } catch (_) {
                err.textContent = t('pcParamsSaveError');
                save.disabled = false;
            }
        };
    }

    var FALLBACK_HUD_LANGS = [
        ['am','AM','appLanguageOptionAm'],['ar','AR','appLanguageOptionAr'],['az','AZ','appLanguageOptionAz'],
        ['bg','BG','appLanguageOptionBg'],['bn','BN','appLanguageOptionBn'],['bs','BS','appLanguageOptionBs'],
        ['ca','CA','appLanguageOptionCa'],['cs','CS','appLanguageOptionCs'],['da','DA','appLanguageOptionDa'],
        ['de','DE','appLanguageOptionDe'],['el','EL','appLanguageOptionEl'],['es','ES','appLanguageOptionEs'],
        ['et','ET','appLanguageOptionEt'],['fa','FA','appLanguageOptionFa'],['fi','FI','appLanguageOptionFi'],
        ['fr','FR','appLanguageOptionFr'],['gu','GU','appLanguageOptionGu'],['he','HE','appLanguageOptionHe'],
        ['hi','HI','appLanguageOptionHi'],['hr','HR','appLanguageOptionHr'],['hu','HU','appLanguageOptionHu'],
        ['hy','HY','appLanguageOptionHy'],['id','ID','appLanguageOptionId'],['is','IS','appLanguageOptionIs'],
        ['it','IT','appLanguageOptionIt'],['ja','JA','appLanguageOptionJa'],['ka','KA','appLanguageOptionKa'],
        ['kk','KK','appLanguageOptionKk'],['ko','KO','appLanguageOptionKo'],['lt','LT','appLanguageOptionLt'],
        ['lv','LV','appLanguageOptionLv'],['ml','ML','appLanguageOptionMl'],['mr','MR','appLanguageOptionMr'],
        ['ms','MS','appLanguageOptionMs'],['nl','NL','appLanguageOptionNl'],['no','NO','appLanguageOptionNo'],
        ['pl','PL','appLanguageOptionPl'],['pt','PT','appLanguageOptionPt'],['pt-br','BR','appLanguageOptionPtBr'],
        ['ro','RO','appLanguageOptionRo'],['sk','SK','appLanguageOptionSk'],['sl','SL','appLanguageOptionSl'],
        ['sq','SQ','appLanguageOptionSq'],['sr','SR','appLanguageOptionSr'],['sv','SV','appLanguageOptionSv'],
        ['sw','SW','appLanguageOptionSw'],['ta','TA','appLanguageOptionTa'],['te','TE','appLanguageOptionTe'],
        ['th','TH','appLanguageOptionTh'],['tl','TL','appLanguageOptionTl'],['tr','TR','appLanguageOptionTr'],
        ['uk','UK','appLanguageOptionUk'],['ur','UR','appLanguageOptionUr'],['vi','VI','appLanguageOptionVi'],
        ['zh-cn','ZH','appLanguageOptionZhCn'],['zh-tw','ZH','appLanguageOptionZhTw']
    ];
    function hudLanguages(tr) {
        var translate = tr || t;
        var source = (typeof AUTO_TRANSLATE_LANGUAGE_OPTIONS !== 'undefined' && Array.isArray(AUTO_TRANSLATE_LANGUAGE_OPTIONS))
            ? AUTO_TRANSLATE_LANGUAGE_OPTIONS
            : FALLBACK_HUD_LANGS.map(function (row) { return { code: row[0], shortLabel: row[1], labelKey: row[2] }; });
        var base = [
            { code: 'ALL', short: 'ALL', label: translate('mgAnyLanguage'), primary: true },
            { code: 'RU', short: 'RU', label: 'Русский', primary: true },
            { code: 'EN', short: 'EN', label: 'English', primary: true }
        ];
        var extras = source.map(function (item) {
            var code = String(item.code || '').toUpperCase();
            var label = translate(item.labelKey);
            if (!label || label === item.labelKey) label = code;
            return { code: code, short: code, label: label, primary: false };
        });
        return base.concat(extras);
    }
    function languageLabel(code, tr) {
        var translate = tr || t;
        var norm = String(code || 'ALL').trim().toUpperCase();
        if (!norm || norm === 'ALL') return translate('mgAnyLanguage');
        var found = hudLanguages(translate).find(function (item) { return item.code === norm; });
        return found ? found.label : norm;
    }
    function openLanguage(project) {
        var appId = Number(project.id || project.app_id);
        var current = String(project.target_lang || 'ALL').trim().toUpperCase() || 'ALL';
        var selected = current;
        var items = hudLanguages(t);
        var checkSvg = '<svg class="lf-choice-check" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 13 4 4L19 7"/></svg>';
        var primaryItems = items.filter(function (i) { return i.primary; });
        var otherItems = items.filter(function (i) { return !i.primary; });
        function rowHtml(item) {
            var on = item.code === selected;
            return '<button type="button" class="lf-choice-row" data-lfe-lang="' + e(item.code) + '" data-lfe-search="' + e((item.label + ' ' + item.code).toLowerCase()) + '" aria-pressed="' + on + '">' +
                '<span class="lf-choice-copy"><strong>' + e(item.label) + '</strong></span>' +
                '<span class="lf-choice-right">' + (item.code !== 'ALL' ? '<span class="lf-choice-code">' + e(item.short) + '</span>' : '') + checkSvg + '</span></button>';
        }
        var modal = sheet(t('pcParamsLanguage'),
            '<div class="rt-view lf-lang-sheet">' +
            '<p class="bp-sec-lead">' + e(t('mgLanguageSheetLead')) + '</p>' +
            '<div class="lf-search-box"><input type="search" class="lf-search-input" data-lfe-lang-search placeholder="' + e(t('mgLanguageSearch')) + '" autocomplete="off"></div>' +
            '<div class="rt-group" data-lfe-lang-primary><div class="rt-group-head"><span>' + e(t('mgLanguageMainGroup')) + '</span><b data-lfe-lang-badge>' + e(languageLabel(selected, t)) + '</b></div>' +
            '<div class="lf-choice-card">' + primaryItems.map(rowHtml).join('') + '</div></div>' +
            '<div class="rt-group"><div class="rt-group-head"><span>' + e(t('mgLanguageAllGroup')) + '</span><b>' + otherItems.length + '</b></div>' +
            '<div class="lf-choice-card lf-choice-scroll" data-lfe-lang-list>' + otherItems.map(rowHtml).join('') + '</div>' +
            '<small class="rt-hint" data-lfe-lang-empty hidden>' + e(t('mgLanguageEmpty')) + '</small></div>' +
            '<p class="lm-error" role="alert" data-lfe-error></p>' +
            '<button type="button" class="lf-save-btn" data-lfe-save>' + e(t('lmSave')) + '</button>' +
            '</div>');
        var body = modal.body;
        var save = body.querySelector('[data-lfe-save]');
        var err = body.querySelector('[data-lfe-error]');
        var search = body.querySelector('[data-lfe-lang-search]');
        var badge = body.querySelector('[data-lfe-lang-badge]');
        var empty = body.querySelector('[data-lfe-lang-empty]');
        var primaryGroup = body.querySelector('[data-lfe-lang-primary]');
        function syncSelection() {
            body.querySelectorAll('[data-lfe-lang]').forEach(function (btn) {
                btn.setAttribute('aria-pressed', String(btn.dataset.lfeLang === selected));
            });
            if (badge) badge.textContent = languageLabel(selected, t);
        }
        body.addEventListener('click', function (ev) {
            var btn = ev.target.closest('[data-lfe-lang]');
            if (!btn) return;
            selected = btn.dataset.lfeLang;
            haptic('select');
            syncSelection();
        });
        if (search) {
            search.addEventListener('input', function () {
                var q = (search.value || '').trim().toLowerCase(), shown = 0, primaryShown = 0;
                body.querySelectorAll('[data-lfe-lang]').forEach(function (btn) {
                    var ok = !q || (btn.dataset.lfeSearch || '').includes(q);
                    btn.hidden = !ok;
                    if (ok) {
                        if (btn.closest('[data-lfe-lang-primary]')) primaryShown++;
                        else shown++;
                    }
                });
                if (primaryGroup) primaryGroup.hidden = !!q && primaryShown === 0;
                if (empty) empty.hidden = (shown + primaryShown) > 0;
            });
        }
        save.onclick = async function () {
            if (selected === current) { modal.close(); return; }
            save.disabled = true; err.textContent = '';
            try {
                await putProject(appId, { target_lang: selected });
                syncLocal(appId, { target_lang: selected });
                haptic('success');
                toast('pcParamsSaved');
                modal.close();
            } catch (_) {
                err.textContent = t('pcParamsSaveError');
                save.disabled = false;
            }
        };
    }

    function participantPreview(project, route, tab, tr, esc) {
        var def = route?.definition || {};
        var sources = def.allowed_sources || (def.source ? [def.source] : []);
        var sourceNames = { link: tr('lcwLink'), web: tr('lcwWeb'), keywords: tr('lcwKeywords') };
        var ret = def.retention || {};
        var days = ret.min_days && ret.max_days && ret.min_days !== ret.max_days
            ? ret.min_days + '–' + ret.max_days + ' ' + tr('mgDays')
            : (def.preferred_track?.days || ret.days || 14) + ' ' + tr('mgDays');
        var scenario = def.activity || {};
        var iconUrl = project.icon_url || project.play_store_raw?.icon_url || project.play_store_raw?.icon || '';
        var avatar = /^https?:\/\//i.test(iconUrl)
            ? '<span class="lf-avatar"><img src="' + esc(iconUrl) + '" alt=""></span>'
            : '<span class="lf-avatar"></span>';
        var chips = [
            '<span class="lf-pill is-blue">' + esc(days) + '</span>',
            sources.length ? '<span class="lf-pill">' + esc(sources.map(function (s) { return sourceNames[s] || s; }).join(' · ')) + '</span>' : '',
            scenario.enabled ? '<span class="lf-pill is-good">' + esc(tr('mgScenario')) + '</span>' : ''
        ].filter(Boolean).join('');
        var isMarket = tab !== 'activity';
        var rows = isMarket
            ? [
                [tr('mgSourcesEntry'), sources.map(function (s) { return sourceNames[s] || s; }).join(' · ') || '—'],
                [tr('mgGeography'), def.country || tr('mgAllCountries')],
                [tr('pcParamsLanguage'), languageLabel(project.target_lang, tr)],
                project.min_android_version ? [tr('pcParamsAndroid'), 'Android ' + project.min_android_version + '+'] : null,
                Number(project.min_reliability) > 0 ? [tr('mgReputation'), project.min_reliability + '%+'] : null
            ].filter(Boolean)
            : [
                [tr('mgDuration'), days],
                [tr('mgScenario'), scenario.enabled ? tr('mgScenarioSteps', { n: (scenario.steps || []).length }) : tr('mgDisabled')],
                [tr('pfModule'), project.live_project_control?.feedback_settings?.impression ? tr('pfMode_' + project.live_project_control.feedback_settings.impression.mode) : '—']
            ];
        return '<div class="lf-preview-card">' +
            '<div class="lf-preview-card-head">' + avatar + '<div><strong class="notranslate">' + esc(project.name || project.package_name || 'LIVE') + '</strong><small>LIVE · Google Play</small></div></div>' +
            '<div class="lf-preview-chips">' + chips + '</div>' +
            '<div class="lf-preview-rows">' + rows.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>'; }).join('') + '</div>' +
            '<button type="button" class="lf-preview-cta" disabled>' + esc(tr(isMarket ? 'mgTabMarket' : 'mgTabActivity')) + '</button>' +
            '<p class="lf-preview-meta">' + esc(tr('mgPreviewDisclaimer')) + '</p></div>';
    }

    window.LFManagementEditors = {
        openComment: openComment,
        openAccess: openAccess,
        openReputation: openReputation,
        openLanguage: openLanguage,
        languageLabel: languageLabel,
        participantPreview: participantPreview
    };
})();
