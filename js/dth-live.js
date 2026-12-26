/* Shared LIVE visual helpers for DTH-UX-03/04. No business rules live here. */
(function () {
    'use strict';

    function e(value) {
        return window.escapeHTML ? window.escapeHTML(String(value ?? '')) : String(value ?? '')
            .replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    }

    function svg(name) {
        return window.LFProjectSpace?.icon ? window.LFProjectSpace.icon(name) : '';
    }

    /* Grouped-list row: icon · title · subtitle · trailing value · chevron. */
    function item(options) {
        const o = options || {};
        const tag = o.action ? 'button' : 'div';
        const attrs = o.action
            ? ' type="button" data-lf-action="' + e(o.action) + '"' + (o.disabled ? ' disabled' : '')
            : '';
        const end = (o.value != null && o.value !== ''
            ? '<span class="' + (o.mono ? 'dth-item-mono' : 'dth-item-value' + (o.text ? ' is-text' : '')) + (o.accent ? ' is-accent' : '') + '">' + e(o.value) + '</span>'
            : '') + (o.endIcon ? svg(o.endIcon) : '') + (o.action && o.chevron !== false ? svg('chev') : '');
        return '<' + tag + ' class="dth-item' + (o.top ? ' is-top' : '') + (o.cls ? ' ' + o.cls : '') + '"' + attrs + '>' +
            (o.icon ? svg(o.icon) : '') +
            '<span class="dth-item-text"><span class="dth-item-title' + (o.small ? ' is-sm' : '') + '">' + e(o.title) + '</span>' +
            (o.sub ? '<span class="dth-item-sub' + (o.wrap ? ' is-wrap' : '') + (o.warn ? ' is-warn' : '') + '">' + e(o.sub) + '</span>' : '') +
            '</span>' + (end ? '<span class="dth-item-end">' + end + '</span>' : '') + '</' + tag + '>';
    }

    function kv(label, value, kind) {
        return '<div class="dth-kv"><span>' + e(label) + '</span><strong' + (kind ? ' class="is-' + kind + '"' : '') + '>' +
            e(value == null || value === '' ? '—' : value) + '</strong></div>';
    }

    function chart(values, label, alt) {
        if (!Array.isArray(values) || !values.length) return '';
        const nums = values.map(n => Number(n) || 0);
        const max = Math.max(1, ...nums);
        const w = 320, h = 76, pad = 8;
        const step = nums.length === 1 ? 0 : (w - pad * 2) / (nums.length - 1);
        const points = nums.map((n, i) => {
            const x = pad + i * step;
            const y = h - 8 - ((h - 20) * n / max);
            return x.toFixed(1) + ',' + y.toFixed(1);
        });
        const last = points[points.length - 1].split(',');
        const firstX = points[0].split(',')[0];
        const base = h - 8;
        const area = firstX + ',' + base + ' ' + points.join(' ') + ' ' + last[0] + ',' + base;
        return '<svg class="lf-graph dth-chart' + (alt ? ' is-alt' : '') + '" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" role="img" aria-label="' +
            e(label || '') + '"><line x1="0" y1="' + base + '" x2="' + w + '" y2="' + base + '"></line>' +
            '<polygon class="dth-chart-area" points="' + area + '"></polygon>' +
            '<polyline points="' + points.join(' ') + '"></polyline>' +
            '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="3.5"></circle></svg>';
    }

    function checkpointState(day, currentDay, timelineDay) {
        const state = String(timelineDay && timelineDay.state || '');
        if (['checked', 'checked_overtime', 'external_checked'].includes(state)) return 'done';
        if (state === 'pending' && day === currentDay) return 'open';
        if (['skipped', 'skipped_overtime'].includes(state) || (day < currentDay && state !== 'checked')) {
            if (day < currentDay) return 'overdue';
        }
        if (day === currentDay) return 'open';
        if (day > currentDay) return 'future';
        return 'future';
    }

    function checkpoints(options) {
        const days = Array.isArray(options.controlDays) ? options.controlDays.map(Number).filter(n => n > 0) : [];
        const unique = [...new Set(days)].sort((a, b) => a - b);
        if (!unique.length) return '';
        const current = Number(options.currentDay || 0);
        const byDay = {};
        (options.timeline || []).forEach(item => { byDay[Number(item.day)] = item; });
        const compact = unique.length > 8;
        const shown = compact ? unique.filter((day, i) => i < 6 || day === current || i === unique.length - 1) : unique;
        const extra = compact && shown.length < unique.length ? unique.length - shown.length : 0;
        return '<div class="dth-days" role="list">' + shown.map(day => {
            const kind = checkpointState(day, current, byDay[day]);
            return '<span class="dth-day is-' + kind + '" role="listitem" title="D' + day + '">D' + day + '</span>';
        }).join('') + (extra ? '<span class="dth-day is-future">+' + extra + '</span>' : '') + '</div>';
    }

    function extensionsModel(project) {
        const rows = project.live_campaign_rows || [];
        const occupied = [];
        const bridge = rows.find(r => r.kind === 'closed_bridge');
        if (bridge && bridge.status === 'active') {
            const seatsUnit = (typeof window.t === 'function')
                ? String(window.t('extSeatsUnit', {}, window.lang || 'ru'))
                : '';
            occupied.push({
                id: 'bridge',
                kind: 'bridge',
                titleKey: 'dthExtBridge',
                detail: (bridge.free_occupied != null && bridge.total_slots != null)
                    ? String(bridge.free_occupied) + ' / ' + String(bridge.total_slots) + (seatsUnit && seatsUnit !== 'extSeatsUnit' ? ' ' + seatsUnit : '') : '',
                action: 'bridge'
            });
        }
        const extras = rows.filter(r => r.kind === 'custom' && r.parent_campaign_id && (r.status === 'active' || r.contracts_enabled));
        extras.forEach(row => {
            occupied.push({
                id: 'campaign-' + row.id,
                kind: 'campaign',
                titleKey: 'dthExtCampaign',
                detail: row.name || row.title || '',
                action: 'campaigns'
            });
        });
        const main = rows.find(r => r.kind === 'custom' && !r.parent_campaign_id);
        const scenarioOn = !!(main && main.definition && (main.definition.activity || main.definition.scenario));
        if (scenarioOn) {
            occupied.push({
                id: 'scenario',
                kind: 'scenario',
                titleKey: 'dthExtScenario',
                detail: '',
                action: 'cooperation'
            });
        }
        const keywords = main && main.definition && Array.isArray(main.definition.keywords) ? main.definition.keywords : [];
        if (keywords.length) {
            occupied.push({
                id: 'keywords',
                kind: 'keywords',
                titleKey: 'dthExtKeywords',
                detail: String(keywords.length),
                action: 'cooperation'
            });
        }
        return {
            universalSlotsReady: false,
            occupied,
            catalog: [
                {id: 'bridge', action: 'bridge', titleKey: 'dthExtBridge'},
                {id: 'scenario', action: 'cooperation', titleKey: 'dthExtScenario'},
                {id: 'keywords', action: 'cooperation', titleKey: 'dthExtKeywords'},
                {id: 'campaign', action: 'campaigns', titleKey: 'dthExtCampaign'}
            ]
        };
    }

    window.DthLive = {chart, checkpoints, checkpointState, extensionsModel, item, kv, escape: e};
})();
