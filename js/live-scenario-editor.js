/* LF-SCENARIO-01: Professional Scenario Builder (main overview, Single Step Editor, Visual Schedule, Participant Preview, Policy Check). */
(function () {
    'use strict';
    var sequence = 0;
    var limits = { text: 90, description: 220, quick_copy: 500 };
    var uiState = new WeakMap();

    var ICONS = {
        chev: '<path d="m9 6 6 6-6 6"/>',
        down: '<path d="m6 9 6 6 6-6"/>',
        up: '<path d="m6 15 6-6 6 6"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        trash: '<path d="M3 6h18M9 6V3h6v3M6 6l1 14h10l1-14M10 10v6M14 10v6"/>',
        desc: '<path d="M4 6h16M4 12h16M4 18h10"/>',
        copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
        media: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-5-5L5 20"/>',
        question: '<path d="M4 5h16v11H9l-5 4z"/>',
        proof: '<rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="m8 6 2-3h4l2 3"/>',
        eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
        sliders: '<path d="M4 7h16M4 17h16"/><circle cx="8" cy="7" r="2"/><circle cx="16" cy="17" r="2"/>',
        file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
        warn: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 9v5M12 17h.01"/>'
    };

    function svg(name, size) {
        size = size || 16;
        return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.file) + '</svg>';
    }
    function state(activity) {
        if (!uiState.has(activity)) {
            uiState.set(activity, {
                subView: null,
                scheduleOpen: false,
                proofOpen: false,
                bonusOpen: false,
                advancedOpen: false,
                importOpen: false,
                estimateOpen: false,
                lastAnim: '',
                stepOpen: {}
            });
        }
        return uiState.get(activity);
    }
    function getSubView(activity) { return activity ? state(activity).subView : null; }
    function setSubView(activity, sub) { if (activity) state(activity).subView = sub || null; }

    function t(key, values) { return window.t(key, values || {}, window.lang); }
    function e(value) { return window.escapeHTML(String(value ?? '')); }
    function chars(value) { return Array.from(value || ''); }
    function fmtNum(v, d) {
        return Number(v || 0).toLocaleString(window.lang === 'ru' ? 'ru' : 'en',
            d != null ? { minimumFractionDigits: d, maximumFractionDigits: d } : undefined);
    }
    function cleanEmoji(s) { return String(s || '').replace(/^\p{Extended_Pictographic}[\uFE0F\s]*/u, ''); }
    function stepsSummary(nSteps, nQ) {
        if (window.lang === 'en') return nSteps + ' ' + (nSteps === 1 ? 'step' : 'steps') + ' · ' + nQ + ' q.';
        var pr = new Intl.PluralRules('ru').select(nSteps);
        var word = pr === 'one' ? 'шаг' : pr === 'few' ? 'шага' : 'шагов';
        return nSteps + ' ' + word + ' · ' + nQ + ' вопр.';
    }

    function split(value, notes) {
        return value.trim().split(/(?:^|\r?\n|\s+(?=(?:\d+[.)]|[•–])\s))\s*(?:\d+[.)]|[•–-])?\s*/u)
            .filter(Boolean).flatMap(function (row) {
                var remaining = chars(row.trim()), steps = [];
                while (remaining.length) {
                    var take = remaining.length <= 90 ? remaining.length : remaining.slice(0, 90).lastIndexOf(' ');
                    var text = remaining.splice(0, take > 40 ? take : 90).join('').trim();
                    var description = notes ? remaining.splice(0, 220).join('').trim() : '';
                    if (text) steps.push({ text: text, description: description });
                }
                return steps;
            });
    }

    function normalize(activity) {
        if (!activity.steps?.length) activity.steps = split(activity.instructions || '', true);
        if (!activity.steps.length) activity.steps.push({ text: '' });
        activity.steps.forEach(function (step) { if (!step._key) step._key = 's' + (++sequence); });
        return activity.steps;
    }

    function iterations(activity) { return Number(activity.iterations_count || 1); }
    function lastDay(activity) {
        return Number(activity.open_day || 1) + (iterations(activity) - 1) * Number(activity.iterations_interval_days || 1);
    }

    function cost(activity) {
        if (activity.enabled === false) return { quota: 0, artifacts: 0, total: 0, suggested: 0, proofs: 0, questions: 0, rounds: 1, video: false };
        var steps = activity.steps || [], screenshots = steps.filter(function (s) { return s.require_proof; }).length;
        var questions = steps.filter(function (s) { return s.question; }).length;
        var video = activity.proof_mode === 'video', n = iterations(activity);
        var artifacts = n * (10 * screenshots + 10 * questions + (video ? 15 : 0));
        return {
            proofs: screenshots, questions: questions, rounds: n, video: video,
            quota: n * (50 + 20 * screenshots + 15 * questions + (video ? 25 : 0)),
            artifacts: artifacts,
            total: artifacts + Number(activity.owner_bonus_bust || 0),
            suggested: steps.length > 3 || artifacts || n > 1 ? 20 : 0
        };
    }

    function feeLabel(activity) {
        return t('growthScenarioFee', { price: fmtNum(cost(activity).quota / 100, 2) });
    }

    /* §12 Policy compliance check: detect Google Play public review solicitation or prewritten positive text */
    var REVIEW_PATTERNS = [
        /(?:остав(?:ить|ьте)|напис(?:ать|ите)|сдел(?:ать|айте)|вылож(?:ить|ите)).{0,25}(?:отзыв|review|оценк).{0,25}(?:google\s*play|гугл\s*плей|плей\s*маркет|play\s*store|углу\s*плей)/i,
        /отзыв\s+(?:в|на)\s+(?:google\s*play|гугл\s*плей|play\s*store|углу\s*плей)/i,
        /(?:leave|write|post|submit)\s+(?:a\s+)?(?:\d-?star\s+|positive\s+)?review\s+(?:on|in)\s+(?:google\s*play|play\s*store)/i,
        /(?:классн|отличн|крут|супер)(?:ое|ая|ый)\s+приложени.{0,30}(?:советую|рекомендую|спасибо\s+автору)/i,
        /5\s*(?:зв[её]зд|stars?)\s+(?:в|на|on|in)\s+(?:google\s*play|play\s*store)/i
    ];
    function policyWarning(activity) {
        if (!activity || !activity.enabled) return false;
        var chunks = [activity.title || '', activity.instructions || ''];
        (activity.steps || []).forEach(function (s) {
            chunks.push(s.text || '', s.description || '', s.quick_copy || '', s.question?.prompt || '');
        });
        var blob = chunks.join(' \n ');
        return REVIEW_PATTERNS.some(function (re) { return re.test(blob); });
    }

    function validQuestion(q) {
        if (!q) return true;
        if (chars((q.prompt || '').trim()).length < 2 || chars(q.prompt).length > 220) return false;
        if (q.kind === 'text') return true;
        var values = q.options.map(function (value) { return value.trim().toLowerCase(); });
        return values.length >= 2 && values.length <= 4 && values.every(function (v) { return v && chars(v).length <= 100; }) &&
            new Set(values).size === values.length &&
            (q.correct_index == null || q.correct_index >= 0 && q.correct_index < values.length);
    }
    function stepValid(step) {
        return !!(step.text && step.text.trim()) &&
            Object.keys(limits).every(function (key) { return chars(step[key]).length <= limits[key]; }) &&
            validQuestion(step.question);
    }
    function valid(activity, maxDay) {
        if (!activity.enabled) return true;
        var steps = activity.steps || [], bonus = Number(activity.owner_bonus_bust || 0), share = Number(activity.scenario_share_pct ?? 100);
        return steps.length >= 1 && steps.length <= 12 && steps.filter(function (s) { return s.require_proof; }).length <= 5 &&
            steps.every(stepValid) &&
            lastDay(activity) <= (maxDay || 14) && Number.isInteger(bonus) && bonus >= 0 && bonus <= 300 &&
            (share === 100 || Number.isInteger(share) && share >= 5 && share <= 95);
    }

    function opt(values, selected, label) {
        return values.map(function (v) { return '<option value="' + e(v) + '"' + (v === selected ? ' selected' : '') + '>' + e(label(v)) + '</option>'; }).join('');
    }
    function select(label, attributes, items) {
        return '<label class="lse-select-field"><span>' + e(label) + '</span><select class="gtw-input" ' + attributes + '>' + items + '</select></label>';
    }

    /* Multi-round visual opening window strip */
    function roundWindows(activity, maxDay) {
        var day = Number(activity.open_day || 1), n = iterations(activity);
        var interval = Number(activity.iterations_interval_days || 1);
        var allowed = maxDay || 14;
        var rawJitter = day > 1 ? (Number(activity.jitter_days) || 0) : 0;
        var out = [];
        for (var i = 0; i < n; i++) {
            var center = day + i * interval;
            out.push({
                round: i + 1,
                center: center,
                lo: Math.max(1, center - rawJitter),
                hi: center + rawJitter,
                over: center + rawJitter > allowed
            });
        }
        return out;
    }

    function windowStrip(activity, maxDay) {
        var allowed = maxDay || 14;
        var windows = roundWindows(activity, allowed);
        var jitter = Number(activity.jitter_days) || 0;
        var inDays = new Set(), centerDays = new Set(), overDays = new Set(), loDays = new Set(), hiDays = new Set();
        var minD = allowed, maxD = 1;
        windows.forEach(function (w) {
            centerDays.add(w.center);
            if (w.lo < minD) minD = w.lo;
            if (w.hi > maxD) maxD = w.hi;
            for (var d = w.lo; d <= w.hi; d++) {
                if (d > allowed) overDays.add(d);
                else inDays.add(d);
            }
            if (w.lo >= 1 && w.lo <= allowed) loDays.add(w.lo);
            var clampedHi = Math.min(w.hi, allowed);
            if (clampedHi >= 1) hiDays.add(clampedHi);
        });
        var start = 1, end = Math.max(2, allowed);
        if (end > 16) {
            start = Math.max(1, minD - 2);
            end = Math.min(allowed, Math.max(maxD + 2, start + 11));
            if (end - start > 15) start = Math.max(1, end - 15);
            if (end - start < 9) start = Math.max(1, end - 9);
        }
        var summaryText = windows.map(function (w) {
            var range = w.lo === w.hi ? 'D' + w.lo : 'D' + w.lo + '–D' + w.hi;
            return windows.length > 1 ? '#' + w.round + ' ' + range : range;
        }).join(' · ');
        var cells = '';
        for (var d = start; d <= end; d++) {
            var isC = centerDays.has(d), isIn = inDays.has(d);
            var cls = isC ? 'is-center' : '';
            if (isIn) cls += (cls ? ' ' : '') + 'is-in';
            if (isIn && !inDays.has(d - 1)) cls += ' is-lo';
            if (isIn && !inDays.has(d + 1)) cls += ' is-hi';
            if (isIn && loDays.has(d) && hiDays.has(d) && isC) cls += ' is-solo';
            cells += '<span class="' + cls + '"><i></i><small>' + d + '</small></span>';
        }
        var legend = '<div class="lse-window-legend">' +
            '<span class="is-open"><i></i>' + e(t('lseLegendOpen')) + '</span>' +
            (jitter > 0 ? '<span class="is-spread"><i></i>' + e(t('lseLegendSpread', { n: jitter })) + '</span>' : '') +
            '</div>';
        return '<div class="lse-window-box">' +
            '<div class="lse-window-head"><span>' + e(t('lseWindowLabel')) + '</span><b>' + e(summaryText) + '</b></div>' +
            '<div class="lse-window-bar' + (jitter > 0 ? ' has-jitter' : '') + '">' + cells + '</div>' +
            legend +
            (overDays.size ? '<small class="lse-error">' + e(t('lseOutOfRangeSuggest', { day: lastDay(activity), limit: allowed })) + '</small>' : '') +
            '</div>';
    }

    function stepBadges(step) {
        var tags = [];
        if (step.description && step.description.trim()) tags.push(t('lseOptDescShort'));
        if (step.quick_copy && step.quick_copy.trim()) tags.push(t('lseOptCopyShort'));
        if (step.media?.asset) tags.push(t('lseOptMediaShort'));
        if (step.require_proof) tags.push(t('lseOptProofShort'));
        if (step.question) tags.push(t('lseOptQuestionShort'));
        return tags.join(' · ');
    }

    function policyBanner(activity) {
        if (!policyWarning(activity)) return '';
        return '<div class="lse-policy-warn" role="alert">' + svg('warn', 17) +
            '<div><strong>' + e(t('lsePolicyWarnTitle')) + '</strong><p>' + e(t('lsePolicyWarnBody')) + '</p></div></div>';
    }

    /* Main Screen (Reference Image 4.1) */
    function mainBody(activity, maxDay, opts) {
        activity.economy_version = 2;
        var st = state(activity);
        var steps = normalize(activity);
        var proofs = steps.filter(function (s) { return s.require_proof; }).length;
        var qCount = steps.filter(function (s) { return s.question; }).length;
        var price = cost(activity);
        var allowed = maxDay || 14;
        var day = Number(activity.open_day || 1);
        var curJitter = day > 1 ? (Number(activity.jitter_days) || 0) : 0;
        var n = iterations(activity);
        var interval = Number(activity.iterations_interval_days || 1);
        var last = lastDay(activity);
        var isReady = valid(activity, allowed);
        var loWin = Math.max(1, day - curJitter);
        var hiWin = Math.min(allowed, day + curJitter);
        var winText = loWin === hiWin ? 'D' + loWin : 'D' + loWin + '–D' + hiWin;
        var dayRight = day > 1 && curJitter > 0 ? 'D' + day + ' ± ' + curJitter : 'D' + day;
        var repeatRight = n === 1 ? t('lseOnce') : t('lseRepeatSummary', { n: n, d: interval });
        var share = activity.scenario_share_pct ?? 100;
        var advSummary = (share < 100 ? t('lseShareSummary', { n: share }) : t('lseAllParticipants')) + ' · ' +
            (activity.execution_limit ? t('lseLimitSummary', { n: activity.execution_limit }) : t('lseNoLimit'));
        var finalMode = cleanEmoji(activity.proof_mode === 'video' ? t('growthVideo') : t('growthScreenshot'));

        var maxFit = 0;
        var jitterButtons = [0, 1, 2, 3, 4, 5].map(function (j) {
            var fits = j === 0 || (day - j >= 1 && last + j <= allowed);
            if (fits && j > maxFit) maxFit = j;
            var label = j === 0 ? t('lseJitterNone') : '±' + j;
            return '<button type="button" data-lse-jitter="' + j + '" aria-pressed="' + (curJitter === j) + '"' +
                (fits ? '' : ' disabled title="' + e(t('lseJitterOutOfRange')) + '"') + '>' + e(label) + '</button>';
        }).join('');

        var withSwitch = !!(opts && opts.showEnableSwitch);

        return '<section class="lse-editor lse-v3">' +
            /* 1. Title & Status Card */
            '<div class="lse-head-card">' +
            '<div class="lse-head-row">' +
            '<label class="lse-title-field"><span>' + e(t('lrScenarioTitle')) + '</span>' +
            '<input class="lse-title-input" data-lcw-input="scenarioTitle" maxlength="80" placeholder="' + e(t('lseTitlePlaceholder')) + '" value="' + e(activity.title || '') + '"></label>' +
            (withSwitch ? '<button type="button" class="lse-master-switch" role="switch" aria-checked="true" data-lcw-field="activity" data-value="false" aria-label="' + e(t('lcwActivity')) + '"><i class="lf-switch is-on" aria-hidden="true"></i></button>' : '') +
            '</div>' +
            '<div class="lse-head-meta"><span>' + e(stepsSummary(steps.length, qCount)) + '</span>' +
            '<em class="lse-status-tag' + (isReady ? ' is-ready' : ' is-warn') + '">' + e(t(isReady ? 'lseStatusReady' : 'lseStatusIncomplete')) + '</em></div>' +
            '</div>' +

            policyBanner(activity) +

            /* 2. Participant Actions (compact numbered list) */
            '<div class="lse-group"><div class="lse-group-head">' + e(t('lseGroupActions')) + '</div>' +
            '<div class="lse-card">' +
            steps.map(function (step, i) {
                var num = String(i + 1).padStart(2, '0');
                var summary = stepBadges(step);
                var bad = !stepValid(step);
                return '<div class="lse-step-row' + (bad ? ' is-invalid' : '') + '">' +
                    '<button type="button" class="lse-step-main" data-lse-edit-step="' + e(step._key) + '">' +
                    '<span class="lse-step-badge">' + num + '</span>' +
                    '<span class="lse-step-copy"><strong>' + e(step.text && step.text.trim() ? step.text : t('lseStepEmptyAction')) + '</strong>' +
                    (summary ? '<small>' + e(summary) + '</small>' : '') + '</span>' +
                    (bad ? '<i class="lse-warn-dot" aria-hidden="true"></i>' : '') +
                    svg('chev', 16) + '</button>' +
                    (steps.length > 1 ? '<div class="lse-step-reorder">' +
                        '<button type="button" class="lse-reorder-btn" data-lse-move="-1" data-lse-key="' + e(step._key) + '" aria-label="' + e(t('lseMoveUp')) + '"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
                        '<button type="button" class="lse-reorder-btn" data-lse-move="1" data-lse-key="' + e(step._key) + '" aria-label="' + e(t('lseMoveDown')) + '"' + (i === steps.length - 1 ? ' disabled' : '') + '>↓</button>' +
                        '</div>' : '') +
                    '</div>';
            }).join('') +
            '<div class="lse-actions-bar">' +
            '<button type="button" class="lse-add-link" data-lse-add' + (steps.length >= 12 ? ' disabled' : '') + '>' + svg('plus', 15) + '<span>' + e(t('lseAdd').replace(/^\+\s*/, '')) + '</span></button>' +
            '<button type="button" class="lse-paste-link" data-lse-toggle="importOpen">' + e(t('lsePasteList')) + '</button>' +
            '</div>' +
            (st.importOpen ? '<div class="lse-inline-panel lse-import' + (st.lastAnim === 'importOpen' ? ' is-anim' : '') + '"><textarea class="gtw-textarea" maxlength="5000" aria-label="' + e(t('lseImport')) + '" placeholder="' + e(t('lseImportHint')) + '" data-lse-import-text></textarea>' +
                '<div class="lse-import-actions"><button type="button" class="lse-chip-primary" data-lse-import>' + e(t('lsePasteAdd')) + '</button></div>' +
                '<small data-lse-import-error class="lse-error" role="alert"></small></div>' : '') +
            '</div></div>' +

            /* 3. Schedule */
            '<div class="lse-group"><div class="lse-group-head">' + e(t('lseGroupSchedule')) + '</div>' +
            '<div class="lse-card">' +
            '<button type="button" class="lse-kv-btn" data-lse-toggle="scheduleOpen" aria-expanded="' + !!st.scheduleOpen + '">' +
            '<span><strong>' + e(t('growthOpenDay')) + '</strong><small>' + e(t('lseWindowShort', { w: winText })) + '</small></span>' +
            '<b>' + e(dayRight) + '</b>' + svg(st.scheduleOpen ? 'up' : 'chev', 16) + '</button>' +
            '<button type="button" class="lse-kv-btn" data-lse-toggle="scheduleOpen" aria-expanded="' + !!st.scheduleOpen + '">' +
            '<span><strong>' + e(t('lseRepeatLabel')) + '</strong></span>' +
            '<b>' + e(repeatRight) + '</b>' + svg(st.scheduleOpen ? 'up' : 'chev', 16) + '</button>' +
            '<div class="lse-window-wrap">' + windowStrip(activity, allowed) + '</div>' +
            (st.scheduleOpen ? '<div class="lse-inline-panel' + (st.lastAnim === 'scheduleOpen' ? ' is-anim' : '') + '">' +
                select(t('growthOpenDay'), 'data-lse-setting="open_day"', opt(Array.from({ length: Math.max(day, Math.min(14, allowed)) }, function (_, i) { return i + 1; }), day, function (v) { return 'D' + v; })) +
                (day > 1 ? '<div class="lse-jitter-field"><span>' + e(t('growthJitter')) + '</span><div class="lse-jitter-pills" role="group">' + jitterButtons + '</div></div>' : '') +
                select(t('lseRepeatLabel'), 'data-lse-setting="iterations_count"', opt([1, 2, 3, 4], n, function (v) { return v === 1 ? t('lseOnce') : t('lseRepeat', { n: v }); })) +
                (n > 1 ? select(t('lseRepeatInterval'), 'data-lse-setting="iterations_interval_days"',
                    opt(Array.from({ length: Math.max(interval, Math.max(1, Math.floor((allowed - day) / (n - 1)))) }, function (_, i) { return i + 1; }), interval, function (v) { return t('lseEveryDays', { n: v }); })) : '') +
                '<small' + (last > allowed ? ' class="lse-error"' : ' class="lse-explain"') + '>' + e(t(last > allowed ? 'lseOutsideRetention' : 'lseCalendar', { day: last, limit: allowed })) + '</small>' +
                '</div>' : '') +
            '</div></div>' +

            /* 4. Result & Bonus */
            '<div class="lse-group"><div class="lse-group-head">' + e(t('lseGroupResult')) + '</div>' +
            '<div class="lse-card">' +
            '<button type="button" class="lse-kv-btn" data-lse-toggle="proofOpen" aria-expanded="' + !!st.proofOpen + '">' +
            svg('file', 17) + '<span><strong>' + e(t('lseFinalProofLabel')) + '</strong><small>' + e(t('lseFinalProofShort')) + '</small></span>' +
            '<b>' + e(finalMode) + '</b>' + svg(st.proofOpen ? 'up' : 'chev', 16) + '</button>' +
            (st.proofOpen ? '<div class="lse-inline-panel' + (st.lastAnim === 'proofOpen' ? ' is-anim' : '') + '">' +
                '<div class="sw-seg" role="group">' +
                '<button type="button" data-lse-proof="screenshot" aria-pressed="' + (activity.proof_mode !== 'video') + '">' + e(t('growthScreenshot')) + '</button>' +
                '<button type="button" data-lse-proof="video" aria-pressed="' + (activity.proof_mode === 'video') + '">' + e(t('growthVideo')) + ' · +15 BUST</button>' +
                '</div><small class="lse-explain">' + e(t('lseFinalProofHint')) + '</small></div>' : '') +

            '<button type="button" class="lse-kv-btn" data-lse-toggle="bonusOpen" aria-expanded="' + !!st.bonusOpen + '">' +
            '<span><strong>' + e(t('lseBonusLabel')) + '</strong></span>' +
            '<b class="is-money">' + fmtNum(activity.owner_bonus_bust || 0) + ' BUST</b>' + svg(st.bonusOpen ? 'up' : 'chev', 16) + '</button>' +
            (st.bonusOpen ? '<div class="lse-inline-panel' + (st.lastAnim === 'bonusOpen' ? ' is-anim' : '') + '">' +
                '<div class="pf-bonus-stepper">' +
                '<button type="button" data-lse-bonus-step="-5" aria-label="−5">−</button>' +
                '<input type="number" min="0" max="300" inputmode="numeric" data-lse-setting="owner_bonus_bust" value="' + e(activity.owner_bonus_bust || 0) + '">' +
                '<button type="button" data-lse-bonus-step="5" aria-label="+5">+</button></div>' +
                '<div class="pf-bonus-presets">' + [0, 15, 30, 50].map(function (v) {
                    return '<button type="button" data-lse-bonus="' + v + '" aria-pressed="' + (Number(activity.owner_bonus_bust || 0) === v) + '">' + (v ? '+' : '') + v + ' BUST</button>';
                }).join('') + '</div>' +
                '<small class="lse-explain">' + e(t('lseBonusOnce')) + '</small>' +
                '<small data-lse-suggestion class="lse-explain"></small></div>' : '') +
            '</div></div>' +

            /* 5. Collapsed Advanced Conditions */
            '<div class="lse-card">' +
            '<button type="button" class="lse-kv-btn" data-lse-toggle="advancedOpen" aria-expanded="' + !!st.advancedOpen + '">' +
            svg('sliders', 17) + '<span><strong>' + e(t('lseGroupAdvanced')) + '</strong><small>' + e(advSummary) + '</small></span>' +
            svg(st.advancedOpen ? 'up' : 'down', 16) + '</button>' +
            (st.advancedOpen ? '<div class="lse-inline-panel' + (st.lastAnim === 'advancedOpen' ? ' is-anim' : '') + '">' +
                '<label class="lse-checkbox"><input type="checkbox" data-lse-setting="dose"' + (share < 100 ? ' checked' : '') + '> <span>' + e(t('lseShareLabel')) + '</span></label>' +
                '<small class="lse-explain">' + e(t('lseShareExplain')) + '</small>' +
                (share < 100 ? '<div class="lse-dose"><div class="pf-bonus-presets">' + [10, 15, 25, 35, 50].map(function (v) {
                    return '<button type="button" data-lse-dose="' + v + '" aria-pressed="' + (share === v) + '">' + v + '%</button>';
                }).join('') + '</div>' +
                    '<label class="lse-select-field"><span>' + e(t('growthShare')) + '</span><input class="gtw-input" type="number" min="5" max="95" data-lse-setting="scenario_share_pct" value="' + e(share) + '"></label></div>'
                    : '<small class="lse-explain">' + e(t('growthAllFlow')) + '</small>') +
                '<label class="lse-select-field"><span>' + e(t('lrScenarioLimit')) + '</span><input class="gtw-input" data-lcw-input="scenarioLimit" type="number" min="1" max="100000" placeholder="' + e(t('lrUnlimited')) + '" value="' + e(activity.execution_limit || '') + '"></label>' +
                '<div data-lse-inherited-slot></div>' +
                '</div>' : '') +
            '</div>' +

            /* 6. Participant Preview Entry */
            '<button type="button" class="lse-preview-entry" data-lse-open-preview>' +
            svg('eye', 17) + '<span>' + e(t('lsePreviewEntry')) + '</span>' + svg('chev', 16) + '</button>' +

            /* 7. Collapsible Cost Estimate */
            '<div class="lse-estimate-card">' +
            '<button type="button" class="lse-estimate-head" data-lse-toggle="estimateOpen" aria-expanded="' + !!st.estimateOpen + '">' +
            '<div><small>' + e(t('lseEstimateTitle')) + '</small>' +
            '<strong data-lse-total>' + fmtNum(price.total) + ' $BUST</strong></div>' +
            '<div class="lse-estimate-right"><span data-lse-fee aria-live="polite">' + e(feeLabel(activity)) + '</span>' + svg(st.estimateOpen ? 'up' : 'down', 16) + '</div>' +
            '</button>' +
            '<div class="lse-estimate-body' + (st.lastAnim === 'estimateOpen' ? ' is-anim' : '') + '"' + (st.estimateOpen ? '' : ' hidden') + '>' +
            '<div class="lse-economy-lines" data-lse-breakdown></div>' +
            '<small data-lse-reward aria-live="polite"></small>' +
            '<small data-lse-cost></small>' +
            '<small class="lse-explain">' + e(t('lseEconomyHint')) + '</small>' +
            '</div></div>' +
            '</section>';
    }

    /* Dedicated Single Step Editor (Reference Image 4.2) */
    function stepEditorBody(activity, stepKey) {
        var st = state(activity);
        var steps = normalize(activity);
        var idx = steps.findIndex(function (s) { return s._key === stepKey; });
        if (idx < 0) return mainBody(activity);
        var step = steps[idx];
        var proofs = steps.filter(function (s) { return s.require_proof; }).length;
        var openMap = st.stepOpen[stepKey] = st.stepOpen[stepKey] || {};
        var media = step.media?.asset;
        var field = ' data-lse-key="' + e(stepKey) + '" data-lse-field="';

        var showDesc = openMap.description ?? !!(step.description && step.description.trim());
        var showCopy = openMap.quick_copy ?? !!(step.quick_copy && step.quick_copy.trim());
        var showMedia = openMap.media ?? !!media;
        var showQ = openMap.question ?? !!step.question;
        var showProof = openMap.proof ?? !!step.require_proof;
        var q = step.question;
        var qKey = ' data-lse-key="' + e(stepKey) + '" data-lse-question="';

        function accRow(optName, iconName, title, isOpen, hasValue, bodyHtml) {
            return '<div class="lse-acc-item">' +
                '<button type="button" class="lse-acc-head" data-lse-acc="' + optName + '" data-lse-key="' + e(stepKey) + '" aria-expanded="' + !!isOpen + '">' +
                svg(iconName, 17) + '<span>' + e(title) + '</span>' +
                (hasValue && !isOpen ? '<i class="lse-acc-dot" aria-hidden="true"></i>' : '') +
                svg(isOpen ? 'up' : 'plus', 16) + '</button>' +
                (isOpen ? '<div class="lse-acc-body' + (st.lastAnim === 'acc:' + optName ? ' is-anim' : '') + '">' + bodyHtml + '</div>' : '') +
                '</div>';
        }

        var mediaBody = (media
            ? '<div class="lse-media-preview">' + (step.media.kind === 'video'
                ? '<video controls preload="none" src="' + e(media.url) + '"></video>'
                : '<img src="' + e(media.url) + '" alt="' + e(t('lcwReference')) + '">') +
                '<div class="sw-media-actions">' +
                '<label class="sw-text-btn lse-upload-link">' + e(t('swKeyShotReplace')) + '<input type="file" hidden accept="image/png,image/jpeg,image/webp,video/mp4,video/webm" data-lcw-file="step:' + e(stepKey) + '"></label>' +
                '<button type="button" class="sw-text-btn is-danger" data-lse-media-remove="' + e(stepKey) + '">' + e(t('swKeyShotRemove')) + '</button>' +
                '</div></div>'
            : '<label class="sw-attach-row lse-upload-row">' + svg('media', 17) + '<span>' + e(t('lseAttach')) + '</span>' + svg('plus', 16) +
                '<input type="file" hidden accept="image/png,image/jpeg,image/webp,video/mp4,video/webm" data-lcw-file="step:' + e(stepKey) + '"></label>') +
            '<small class="lse-explain">' + e(t('lseSampleOwnerHint')) + '</small>';

        var qBody = q ? (
            '<div class="lse-question">' +
            '<label class="lse-select-field"><span>' + e(t('lseQuestion')) + '</span><input class="gtw-input" maxlength="220"' + qKey + 'prompt" value="' + e(q.prompt) + '"></label>' +
            select(t('lseAnswerType'), qKey + 'kind"', opt(['text', 'choice'], q.kind, function (v) { return t(v === 'text' ? 'lseFreeText' : 'lseChoice'); })) +
            (q.kind === 'choice'
                ? q.options.map(function (v, i) {
                    return '<label class="lse-select-field"><span>' + e(t('lseChoiceNumber', { n: i + 1 })) + '</span><input class="gtw-input" maxlength="100"' + qKey + i + '" value="' + e(v) + '"></label>';
                }).join('') +
                '<div class="lse-options">' +
                '<button type="button" class="sw-action-chip" data-lse-choice="add" data-lse-key="' + e(stepKey) + '"' + (q.options.length >= 4 ? ' disabled' : '') + '>+ ' + e(t('lseChoice')) + '</button>' +
                (q.options.length > 2 ? '<button type="button" class="sw-action-chip" data-lse-choice="remove" data-lse-key="' + e(stepKey) + '">− ' + e(t('lseChoice')) + '</button>' : '') +
                '</div>' +
                select(t('lseCorrect'), qKey + 'correct_index"', opt([''].concat(q.options.map(function (_, i) { return i; })), q.correct_index ?? '',
                    function (v) { return v === '' ? t('lseSurvey') : t('lseChoiceNumber', { n: v + 1 }); }))
                : '') +
            '<button type="button" class="sw-text-btn is-danger" data-lse-option="question" data-lse-key="' + e(stepKey) + '">' + e(t('swKeyDelete')) + '</button>' +
            '</div>'
        ) : '<button type="button" class="lse-enable-btn" data-lse-option="question" data-lse-key="' + e(stepKey) + '">' +
            svg('plus', 15) + '<span>' + e(t('lseQuestion')) + ' · +10 $BUST / +0,15 ⚡</span></button>';

        var proofDisabled = proofs >= 5 && !step.require_proof;
        var proofBody = '<div class="sw-seg" role="group">' +
            '<button type="button" data-lse-step-proof="false" data-lse-key="' + e(stepKey) + '" aria-pressed="' + (!step.require_proof) + '">' + e(t('lseStepProofNone')) + '</button>' +
            '<button type="button" data-lse-step-proof="true" data-lse-key="' + e(stepKey) + '" aria-pressed="' + !!step.require_proof + '"' + (proofDisabled ? ' disabled' : '') + '>' + e(t('lseStepProofShot')) + ' · +10 BUST</button>' +
            '</div><small class="lse-explain">' + e(t('lseStepProofHint')) + '</small>';

        return '<section class="lse-editor lse-step-subview" data-lse-step-editor="' + e(stepKey) + '">' +
            '<div class="lse-group"><div class="lse-group-head">' + e(t('lseStepActionLabel')) + '</div>' +
            '<div class="lse-card lse-card-pad">' +
            '<input class="gtw-input" maxlength="90" aria-label="' + e(t('lseStep', { n: idx + 1 })) + '" placeholder="' + e(t('lseActionHint')) + '"' + field + 'text" value="' + e(step.text || '') + '">' +
            '</div></div>' +

            '<div class="lse-group"><div class="lse-group-head">' + e(t('lseStepParamsHead')) + '</div>' +
            '<div class="lse-card">' +
            accRow('description', 'desc', t('lseDescription'), showDesc, !!(step.description && step.description.trim()),
                '<textarea class="gtw-textarea" maxlength="220"' + field + 'description" placeholder="' + e(t('lseDescription')) + '">' + e(step.description || '') + '</textarea>') +
            accRow('quick_copy', 'copy', t('growthQuickCopy').replace(/^\p{Extended_Pictographic}[\uFE0F\s]*/u, ''), showCopy, !!(step.quick_copy && step.quick_copy.trim()),
                '<textarea class="gtw-textarea" rows="2" maxlength="500"' + field + 'quick_copy" placeholder="' + e(t('lseQuickCopyExamples')) + '">' + e(step.quick_copy || '') + '</textarea>' +
                '<small class="lse-explain">' + e(t('lseExplainQuickCopy')) + ' ' + e(t('lseQuickCopyExamples')) + '</small>') +
            accRow('media', 'media', t('lseSample'), showMedia, !!media, mediaBody) +
            accRow('question', 'question', t('lseQuestion'), showQ, !!q, qBody) +
            accRow('proof', 'proof', t('lseStepProof'), showProof, !!step.require_proof, proofBody) +
            '</div></div>' +

            '<button type="button" class="sw-delete-row" data-lse-remove="' + e(stepKey) + '"' + (steps.length === 1 ? ' disabled' : '') + '>' +
            '<span>' + e(t('lseStepDelete')) + '</span>' + svg('trash', 17) + '</button>' +
            '<button type="button" class="sw-primary-btn" data-lse-sub-back>' + e(t('lseStepDone')) + '</button>' +
            '</section>';
    }

    /* Read-only Participant Preview (strictly hides correct_index, zero side effects) */
    function previewBody(activity, maxDay) {
        var steps = normalize(activity);
        var price = cost(activity);
        var day = Number(activity.open_day || 1);
        var curJitter = day > 1 ? (Number(activity.jitter_days) || 0) : 0;
        var n = iterations(activity);
        var finalMode = (activity.proof_mode === 'video' ? t('growthVideo') : t('growthScreenshot')).replace(/^\p{Extended_Pictographic}[\uFE0F\s]*/u, '');
        return '<section class="lse-editor lse-preview-view" data-lse-preview>' +
            '<div class="sw-info-note">' + svg('eye', 16) + '<p>' + e(t('lsePreviewNotice')) + '</p></div>' +
            '<div class="lse-preview-card">' +
            '<h3>' + e(activity.title || t('lrScenario')) + '</h3>' +
            '<p class="lse-preview-meta">D' + day + (curJitter ? ' ± ' + curJitter : '') + ' · ' + e(n === 1 ? t('lseOnce') : t('lseRepeat', { n: n })) + '</p>' +
            '<ol class="lse-preview-steps">' + steps.map(function (s) {
                var media = s.media?.asset;
                var mediaHtml = media ? (s.media.kind === 'video'
                    ? '<video controls preload="none" src="' + e(media.url) + '"></video>'
                    : '<img src="' + e(media.url) + '" alt="' + e(t('lcwReference')) + '">') : '';
                var qHtml = s.question ? '<div class="lse-preview-q"><strong>' + e(s.question.prompt || t('lseQuestion')) + '</strong>' +
                    (s.question.kind === 'choice'
                        ? '<ul>' + s.question.options.map(function (o) { return '<li>' + e(o || '—') + '</li>'; }).join('') + '</ul>'
                        : '<small>' + e(t('lseFreeText')) + '</small>') +
                    '</div>' : '';
                return '<li><div class="lse-preview-step-body"><strong>' + e(s.text || t('lseStepEmptyAction')) + '</strong>' +
                    (s.description ? '<p>' + e(s.description) + '</p>' : '') +
                    (s.quick_copy ? '<button type="button" class="sw-action-chip" data-lse-local-copy="' + e(s.quick_copy) + '">' + svg('copy', 14) + '<span>' + e(s.quick_copy) + '</span></button>' : '') +
                    mediaHtml + qHtml +
                    (s.require_proof ? '<span class="lse-preview-proof">' + svg('proof', 13) + ' ' + e(t('lsePreviewProofReq')) + '</span>' : '') +
                    '</div></li>';
            }).join('') + '</ol>' +
            '<div class="lse-preview-foot">' +
            '<span>' + e(t('lsePreviewFinalProof', { mode: finalMode })) + '</span>' +
            '<strong>' + e(t('lsePreviewReward')) + ': ' + fmtNum(price.total) + ' $BUST</strong>' +
            '</div></div>' +
            '<button type="button" class="sw-primary-btn" data-lse-sub-back>' + e(t('lseStepDone')) + '</button>' +
            '</section>';
    }

    function subTitle(activity, sub) {
        if (!sub) return '';
        if (sub.type === 'preview') return t('lsePreviewTitle');
        if (sub.type === 'step') {
            var idx = (activity.steps || []).findIndex(function (s) { return s._key === sub.key; });
            return t('lseStepN', { n: idx >= 0 ? idx + 1 : 1 });
        }
        return '';
    }

    function body(activity, maxDay, opts) {
        var sub = state(activity).subView;
        if (sub && sub.type === 'step') return stepEditorBody(activity, sub.key);
        if (sub && sub.type === 'preview') return previewBody(activity, maxDay);
        return mainBody(activity, maxDay, opts);
    }

    function syncText(activity) {
        activity.instructions = activity.steps.map(function (s, i) { return (i + 1) + '. ' + s.text + (s.description ? '\n' + s.description : ''); }).join('\n\n');
    }

    function refresh(activity, root) {
        var editor = root.querySelector('.lse-editor');
        if (!editor) return;
        var price = cost(activity);
        var fee = editor.querySelector('[data-lse-fee]');
        if (fee) fee.textContent = feeLabel(activity);
        var tot = editor.querySelector('[data-lse-total]');
        if (tot) tot.textContent = fmtNum(price.total) + ' $BUST';
        var rew = editor.querySelector('[data-lse-reward]');
        if (rew) rew.textContent = t('lseReward', { n: price.total, artifacts: price.artifacts });
        var economy = editor.querySelector('[data-lse-breakdown]');
        if (economy) {
            var rounds = price.rounds || 1;
            var lines = [
                t('lseBaseQuotaLine', { n: rounds, q: fmtNum(rounds * 0.5, 2) }),
                t('lseEconomyProofs', { n: price.proofs || 0, amount: fmtNum((price.proofs || 0) * 10 * rounds) }),
                t('lseEconomyQuestions', { n: price.questions || 0, amount: fmtNum((price.questions || 0) * 10 * rounds) }),
                t('lseEconomyVideo', { n: fmtNum(price.video ? 15 * rounds : 0) }),
                t('lseEconomyBonus', { n: fmtNum(Number(activity.owner_bonus_bust || 0)) })
            ];
            if (rounds > 1) lines.push(t('lseEconomyIterations', { n: rounds }));
            economy.innerHTML = lines.map(function (line) { return '<span>' + e(line) + '</span>'; }).join('');
        }
        var c = editor.querySelector('[data-lse-cost]');
        if (c) c.textContent = t('lseQuotaBreakdown', {
            proofs: price.proofs, questions: price.questions,
            video: price.video ? (window.lang === 'ru' ? '0,25' : '0.25') : '0', rounds: price.rounds,
            quota: fmtNum(price.quota / 100, 2)
        });
        var sug = editor.querySelector('[data-lse-suggestion]');
        if (sug) sug.textContent = price.suggested ? t('lseSuggested', { n: price.suggested }) : '';
    }

    function input(activity, element) {
        var key = element.dataset.lseField, setting = element.dataset.lseSetting, question = element.dataset.lseQuestion;
        if (!key && !setting && question === undefined) return false;
        if (setting) {
            if (setting === 'dose') activity.scenario_share_pct = element.checked ? 25 : 100;
            else {
                if (element.type === 'number') {
                    var validNumber = element.value !== '' && Number.isInteger(Number(element.value)) && element.checkValidity();
                    element.setAttribute('aria-invalid', String(!validNumber));
                    if (!validNumber) return true;
                }
                activity[setting] = setting === 'proof_mode' ? element.value : Number(element.value);
            }
            if (setting === 'proof_mode') activity.screenshot = element.value === 'screenshot';
            return true;
        }
        var step = normalize(activity).find(function (item) { return item._key === element.dataset.lseKey; });
        if (!step) return false;
        if (question === undefined) step[key] = element.value;
        else if (question === 'kind') step.question = { kind: element.value, prompt: step.question.prompt, options: element.value === 'choice' ? ['', ''] : [], correct_index: null };
        else if (question === 'prompt') step.question.prompt = element.value;
        else if (question === 'correct_index') step.question.correct_index = element.value === '' ? null : Number(element.value);
        else step.question.options[Number(question)] = element.value;
        syncText(activity);
        return true;
    }

    function click(activity, button, media) {
        var d = button.dataset;
        var handled = ['lseAdd','lseImport','lseDose','lseBonus','lseBonusStep','lseJitter','lseMove','lseOption',
            'lseChoice','lseRemove','lseMediaRemove','lseEditStep','lseOpenPreview','lseSubBack','lseToggle','lseAcc',
            'lseProof','lseStepProof','lseLocalCopy'].some(function (name) { return name in d; });
        if (!handled) return false;
        var st = state(activity);
        var steps = normalize(activity), key = d.lseKey || d.lseRemove || d.lseMediaRemove || d.lseEditStep;
        var idx = steps.findIndex(function (item) { return item._key === key; });
        var step = idx >= 0 ? steps[idx] : null;

        if (d.lseLocalCopy !== undefined) {
            if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(d.lseLocalCopy).catch(function () {});
            if (window.showToast) window.showToast(t('lcwCopied'));
            return false; // no re-render / no dirty edit
        }
        if (d.lseSubBack !== undefined) { st.subView = null; st.lastAnim = ''; return true; }
        if (d.lseOpenPreview !== undefined) { st.subView = { type: 'preview' }; st.lastAnim = ''; return true; }
        if (d.lseEditStep !== undefined && step) { st.subView = { type: 'step', key: step._key }; st.lastAnim = ''; return true; }
        if (d.lseToggle) { st[d.lseToggle] = !st[d.lseToggle]; st.lastAnim = st[d.lseToggle] ? d.lseToggle : ''; return true; }
        if (d.lseAcc && step) {
            var map = st.stepOpen[step._key] = st.stepOpen[step._key] || {};
            var curOpen = map[d.lseAcc] ?? (d.lseAcc === 'media' ? !!step.media?.asset : d.lseAcc === 'question' ? !!step.question : d.lseAcc === 'proof' ? !!step.require_proof : !!(step[d.lseAcc] && String(step[d.lseAcc]).trim()));
            map[d.lseAcc] = !curOpen;
            st.lastAnim = map[d.lseAcc] ? 'acc:' + d.lseAcc : '';
            return true;
        }
        st.lastAnim = '';
        if (d.lseProof) { activity.proof_mode = d.lseProof; activity.screenshot = d.lseProof === 'screenshot'; return true; }
        if (d.lseStepProof !== undefined && step) { step.require_proof = d.lseStepProof === 'true'; return true; }
        if (d.lseBonusStep !== undefined) {
            activity.owner_bonus_bust = Math.max(0, Math.min(300, (Number(activity.owner_bonus_bust) || 0) + Number(d.lseBonusStep)));
            return true;
        }
        if (d.lseAdd !== undefined) {
            if (steps.length < 12) {
                var added = { text: '' };
                steps.push(added);
                added._key = 's' + (++sequence);
                st.subView = { type: 'step', key: added._key };
            }
        } else if (d.lseMove !== undefined && step) {
            var nextIdx = idx + Number(d.lseMove);
            if (nextIdx >= 0 && nextIdx < steps.length) {
                var tmp = steps[idx]; steps[idx] = steps[nextIdx]; steps[nextIdx] = tmp;
            }
        } else if (d.lseImport !== undefined) {
            var panel = button.closest('.lse-import'), imported = split(panel.querySelector('[data-lse-import-text]').value);
            var existing = steps.filter(function (s) { return s.text.trim() || s.description || s.quick_copy || s.media || s.question || s.require_proof; });
            if (!imported.length || existing.length + imported.length > 12) {
                panel.querySelector('[data-lse-import-error]').textContent = t('lseImportLimit');
                return false;
            }
            activity.steps = existing.concat(imported);
            st.importOpen = false;
        } else if (d.lseDose) activity.scenario_share_pct = Number(d.lseDose);
        else if (d.lseJitter !== undefined) activity.jitter_days = Number(d.lseJitter);
        else if (d.lseBonus !== undefined) activity.owner_bonus_bust = Number(d.lseBonus);
        else if (d.lseOption && step) {
            var option = d.lseOption;
            if (option === 'require_proof') step.require_proof = !step.require_proof;
            else if (option === 'question') step.question = step.question ? null : { prompt: '', kind: 'text', options: [], correct_index: null };
        } else if (d.lseChoice && step?.question) {
            if (d.lseChoice === 'add' && step.question.options.length < 4) step.question.options.push('');
            else if (d.lseChoice === 'remove' && step.question.options.length > 2) {
                step.question.options.pop();
                if (step.question.correct_index >= step.question.options.length) step.question.correct_index = null;
            }
        } else if (step) {
            if (media && media.remove) media.remove('step:' + key);
            if (d.lseRemove) {
                activity.steps = steps.filter(function (item) { return item !== step; });
                if (st.subView && st.subView.type === 'step' && st.subView.key === key) st.subView = null;
            } else {
                step.media = null;
            }
        } else return false;
        syncText(activity);
        return true;
    }

    function set(activity, key, value) {
        var step = normalize(activity).find(function (item) { return 'step:' + item._key === key; });
        if (step) step.media = { kind: String(value.type || '').startsWith('video/') ? 'video' : 'image', asset: value };
    }
    async function serialize(activity, save) {
        var out = [];
        for (var step of activity.steps || []) {
            if (!activity.enabled && !step.text.trim()) continue;
            out.push({
                text: step.text.trim(), description: (step.description || '').trim(), quick_copy: (step.quick_copy || '').trim(),
                require_proof: !!step.require_proof, question: !activity.enabled && !validQuestion(step.question) ? null : step.question || null,
                media: step.media?.asset ? { kind: step.media.kind, asset: await save('step:' + step._key, step.media.asset) } : null
            });
        }
        return out;
    }
    function load(activity, asset) {
        (activity.enabled ? normalize(activity) : activity.steps || []).forEach(function (step) {
            if (!step._key) step._key = 's' + (++sequence);
            if (!step.media?.asset) return;
            step.media.asset = asset(step.media.asset.asset_id);
            if (step.media.asset) step.media.asset.type = step.media.kind === 'video' ? 'video/mp4' : 'image/png';
        });
    }

    window.LiveScenarioEditor = {
        body: body, input: input, click: click, set: set, refresh: refresh, feeLabel: feeLabel, valid: valid,
        fee: function (activity) { return cost(activity).quota; }, cost: cost, split: split, serialize: serialize, load: load,
        getSubView: getSubView, setSubView: setSubView, subTitle: subTitle, policyWarning: policyWarning
    };
})();
