/* Shared LIVE visual helpers for DTH-UX-03/04. No business rules live here. */
(function () {
    'use strict';

    function e(value) {
        return window.escapeHTML ? window.escapeHTML(String(value ?? '')) : String(value ?? '')
            .replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    }

    function chart(values, label) {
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
        return '<svg class="lf-graph dth-chart" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" role="img" aria-label="' +
            e(label || '') + '"><line x1="0" y1="' + (h - 8) + '" x2="' + w + '" y2="' + (h - 8) + '"></line>' +
            '<polyline points="' + points.join(' ') + '"></polyline>' +
            '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="4"></circle></svg>';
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
            occupied.push({
                id: 'bridge',
                kind: 'bridge',
                titleKey: 'dthExtBridge',
                detail: (bridge.free_occupied != null && bridge.total_slots != null)
                    ? String(bridge.free_occupied) + ' / ' + String(bridge.total_slots) : '',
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

    window.DthLive = {chart, checkpoints, checkpointState, extensionsModel, escape: e};
})();
