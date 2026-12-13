/* Project card — owner's daily dashboard: today's control day and other reports.
   Renders instantly from the /api/projects/{owner_id} payload, then hydrates
   proof details lazily from Testing Control when the block enters the viewport. */
(function () {
    'use strict';

    var MANDATORY_DAYS = [1, 4, 7, 10, 14];
    var CATCHUP_CONTROL_DAYS = [4, 7, 10, 14];
    var MAX_SLOTS = 3;
    var CACHE_TTL_MS = 90000;
    var MAX_TICKET_REQUESTS = 8;
    var MAX_DETAIL_LOOKUPS = 6;
    var PROCESSED_STATUSES = ['accepted', 'approved', 'processed', 'tipped', 'rewarded', 'rejected', 'expired', 'closed', 'resolved', 'done'];
    var FEEDBACK_PROOF_TYPES = ['bug', 'idea', 'play_review'];
    var FULL_SCREENSHOT_COUNT = 5;
    var NOTE_PREVIEW_LIMIT = 72;

    /* appId -> { loadedAt, loading, error, control[], others[], catchupByProgress{} } */
    var cache = new Map();
    var thumbnailCache = new Map();
    var controlReminderStates = new Map();
    var controlReminderSending = new Set();
    var observer = null;
    var expandedOthers = new Set();
    var expandedFullSets = new Set();
    var collapsedReceived = new Set();
    var lastSeenReceivedCounts = new Map();
    var sheetState = { appId: 0, mode: '', testersTab: 'state', historyLoaded: false };
    var PREFS_PREFIX = 'pc_activity_prefs_v2_';
    var ACTIVITY_CACHE_PREFIX = 'pc_activity_cache_v2_';
    var ACTIVITY_FILTERS = ['testers', 'attention', 'control'];
    var REPORT_GROUPS = ['value', 'screens', 'waiting'];
    var optimisticFeedbackBustByTester = {};
    if (typeof window !== 'undefined') {
        window._optimisticFeedbackBustByTester = optimisticFeedbackBustByTester;
        if (typeof window.openDossierModal !== 'function') {
            window.openDossierModal = function (username, testerId, appId) {
                console.log('[DOSSIER STUB]', username, testerId, appId);
            };
        }
    }

    function text(key, fallback, params) {
        if (typeof window.t === 'function') {
            var value = window.t(key, params || {}, typeof lang !== 'undefined' ? lang : undefined);
            if (value && value !== key) return value;
        }
        return fallback;
    }

    function esc(value) {
        return window.escapeHTML ? window.escapeHTML(String(value == null ? '' : value)) : String(value == null ? '' : value);
    }

    function galleryEnabled() {
        return !!(window.App && window.App.testingControlEnabled === true && window.App.checkinProofGalleryEnabled === true);
    }

    function isControlDay(day) {
        return MANDATORY_DAYS.indexOf(Number(day || 0)) !== -1;
    }

    function isCatchupControlDay(day) {
        return CATCHUP_CONTROL_DAYS.indexOf(Number(day || 0)) !== -1;
    }

    function todayString() {
        return typeof getLocalDate === 'function' ? getLocalDate() : new Date().toISOString().slice(0, 10);
    }

    function actorTodayString(tester, row) {
        var value = (row && (row.actorLocalDate || row.actor_local_date))
            || (tester && (tester.actor_local_date || tester.actorLocalDate))
            || '';
        return String(value || todayString()).slice(0, 10);
    }

    function thumbKey(proofId, mediaIndex) {
        return Number(proofId || 0) + ':' + Number(mediaIndex || 0);
    }

    function getCacheEntry(appId) {
        var safeId = Number(appId || 0);
        if (safeId <= 0) return null;
        if (cache.has(safeId)) return cache.get(safeId);
        try {
            var raw = localStorage.getItem(ACTIVITY_CACHE_PREFIX + safeId);
            if (!raw) return null;
            var parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object' && Array.isArray(parsed.control)) {
                if (parsed.date && parsed.date !== todayString()) {
                    parsed.loadedAt = 0;
                }
                cache.set(safeId, parsed);
                (parsed.control || []).concat(parsed.others || []).forEach(function (row) {
                    (row.slots || []).forEach(function (slot) {
                        if (slot && slot.url && slot.proofId) {
                            thumbnailCache.set(thumbKey(slot.proofId, slot.mediaIndex || 0), slot.url);
                        }
                    });
                });
                return parsed;
            }
        } catch (_) {}
        return null;
    }

    function setCacheEntry(appId, entry) {
        var safeId = Number(appId || 0);
        if (safeId <= 0) return;
        cache.set(safeId, entry);
        if (!entry || entry.error) return;
        try {
            var toStore = {
                loadedAt: entry.loadedAt || Date.now(),
                control: entry.control || [],
                others: entry.others || [],
                catchupByProgress: entry.catchupByProgress || {},
                date: todayString(),
            };
            localStorage.setItem(ACTIVITY_CACHE_PREFIX + safeId, JSON.stringify(toStore));
        } catch (e) {
            try {
                localStorage.removeItem('market_cache_v1');
                localStorage.removeItem('incoming_offers_cache_v1');
                localStorage.removeItem('guest_projects_cache_v2');
                localStorage.setItem(ACTIVITY_CACHE_PREFIX + safeId, JSON.stringify(toStore));
            } catch (_) {}
        }
    }

    function deleteCacheEntry(appId) {
        var safeId = Number(appId || 0);
        if (safeId <= 0) return;
        cache.delete(safeId);
        try {
            localStorage.removeItem(ACTIVITY_CACHE_PREFIX + safeId);
        } catch (_) {}
    }

    function shiftDateString(iso, days) {
        var match = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!match) return '';
        var date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
        if (!Number.isFinite(date.getTime())) return '';
        date.setDate(date.getDate() + Number(days || 0));
        var month = date.getMonth() + 1;
        var day = date.getDate();
        return date.getFullYear() + '-' + (month < 10 ? '0' : '') + month + '-' + (day < 10 ? '0' : '') + day;
    }

    function mediaUrl(path) {
        var value = String(path || '').trim();
        if (!value) return '';
        if (/^https:\/\//i.test(value)) return value;
        var base = String(typeof API_BASE !== 'undefined' ? API_BASE : '').replace(/\/api\/?$/i, '').replace(/\/$/, '');
        return base + (value.charAt(0) === '/' ? value : '/' + value);
    }

    function initData() {
        return typeof getTelegramInitDataRaw === 'function' ? getTelegramInitDataRaw() : '';
    }

    function projectById(appId) {
        var list = (typeof myProjects !== 'undefined' && Array.isArray(myProjects)) ? myProjects : [];
        var safeId = Number(appId || 0);
        for (var index = 0; index < list.length; index += 1) {
            if (Number(list[index] && list[index].id) === safeId) return list[index];
        }
        return null;
    }

    function isExcludedControlTester(project, item) {
        if (!project || !item) return true;
        var testerId = Number(item.tester && item.tester.id || 0);
        var progressId = Number(item.progress_id || 0);
        var roster = project.testers || [];
        for (var index = 0; index < roster.length; index += 1) {
            var rosterTester = roster[index];
            if (Number(rosterTester.tester_id || 0) !== testerId && Number(rosterTester.progress_id || 0) !== progressId) {
                continue;
            }
            if (rosterTester.is_left_soft) return true;
            if (rosterTester.is_guest_tester || rosterTester.is_external) return true;
            return false;
        }
        return false;
    }

    function normalizeCatchupState(raw) {
        if (!raw || typeof raw !== 'object') return null;
        var requestedDays = Array.isArray(raw.requestedDays)
            ? raw.requestedDays.map(Number)
            : (Array.isArray(raw.requested_days)
                ? raw.requested_days.map(Number)
                : (Array.isArray(raw.pending_days) ? raw.pending_days.map(Number) : []));
        var requestableMissedDays = Array.isArray(raw.requestableMissedDays)
            ? raw.requestableMissedDays.map(Number)
            : (Array.isArray(raw.requestable_missed_days)
                ? raw.requestable_missed_days.map(Number)
                : []);
        var legacyRequestable = Number(raw.requestableMissedDay != null ? raw.requestableMissedDay : raw.requestable_missed_day || 0);
        if (!requestableMissedDays.length && legacyRequestable > 0) requestableMissedDays = [legacyRequestable];
        return {
            requestableMissedDay: legacyRequestable,
            requestableMissedDays: requestableMissedDays,
            requestedDays: requestedDays,
            requests: Array.isArray(raw.requests) ? raw.requests : [],
            states: raw.states && typeof raw.states === 'object' ? raw.states : {},
        };
    }

    function catchupStateFor(project, tester) {
        var entry = getCacheEntry(Number(project && project.id || 0));
        var progressId = Number(tester && tester.progress_id || 0);
        if (entry && entry.catchupByProgress && progressId > 0) {
            var cached = entry.catchupByProgress[progressId];
            if (cached) return normalizeCatchupState(cached);
        }
        if (tester && tester.catchup_proof) return normalizeCatchupState(tester.catchup_proof);
        return null;
    }

    function collectCatchupAttentionReasons(project, tester) {
        var catchup = catchupStateFor(project, tester);
        var requestableDays = (catchup && catchup.requestableMissedDays || []).map(Number);
        var requestedDays = (catchup && catchup.requestedDays || []).map(Number);
        var states = (catchup && catchup.states) || {};
        var seen = {};
        var days = [];

        function consider(day) {
            var target = Number(day || 0);
            if (!isCatchupControlDay(target) || seen[target]) return;
            var state = String(states[String(target)] || '').toLowerCase();
            var request = catchupRequestForDay(catchup, target);
            if (request) {
                var requestState = String(request.state || '').toLowerCase();
                if (requestState) state = requestState;
            }
            if (state === 'owner_closed' || state === 'closed') {
                seen[target] = true;
                return;
            }
            var proofReceived = state === 'proof_received' || state === 'completed';
            var proofRequested = proofReceived
                || state === 'requested'
                || state === 'pending'
                || requestedDays.indexOf(target) !== -1
                || !!request;
            seen[target] = true;
            days.push({
                day: target,
                proofRequested: proofRequested,
                proofReceived: proofReceived,
                request: request || {},
            });
        }

        (catchup && catchup.requests || []).forEach(function (request) {
            consider(request && request.missed_testing_day);
        });
        requestedDays.forEach(consider);
        Object.keys(states).forEach(consider);
        requestableDays.forEach(consider);
        // The latest check-in date says nothing about an earlier control day:
        // after a Day 5 check-in it no longer equals Day 4 even when Day 4
        // has an attached screenshot. Only the server's proof-backed catch-up
        // state can identify a missed control day.
        days.sort(function (left, right) { return left.day - right.day; });
        return days.map(function (row) {
            var request = row.request || {};
            return {
                code: 'missed_control',
                label: row.proofReceived
                    ? text('pcAttentionProofReceived', 'Proof for day {day} received ✓', { day: row.day })
                    : (row.proofRequested
                        ? requestedProofLabel(row.day, request.requested_at)
                        : text('pcAttentionMissedControlDay', 'Control proof for day {day} was not received', { day: row.day })),
                missedDay: row.day,
                proofRequested: row.proofRequested,
                proofReceived: row.proofReceived,
                proofRequestId: Number(request.id || 0),
                completedProofId: Number(request.completed_proof_id || 0),
                requestedAt: request.requested_at,
            };
        });
    }

    function catchupRequestForDay(catchup, day) {
        var targetDay = Number(day || 0);
        var requests = catchup && Array.isArray(catchup.requests) ? catchup.requests : [];
        for (var index = 0; index < requests.length; index += 1) {
            if (Number(requests[index] && requests[index].missed_testing_day || 0) === targetDay) {
                return requests[index];
            }
        }
        return null;
    }

    function formatCatchupRequestedWhen(requestedAt) {
        if (!requestedAt) return '';
        var parsed = new Date(requestedAt);
        if (!Number.isFinite(parsed.getTime())) return '';
        var month = String(parsed.getMonth() + 1);
        if (month.length < 2) month = '0' + month;
        var day = String(parsed.getDate());
        if (day.length < 2) day = '0' + day;
        var requestedDay = parsed.getFullYear() + '-' + month + '-' + day;
        var today = todayString();
        var start = new Date(requestedDay + 'T00:00:00');
        var end = new Date(today + 'T00:00:00');
        if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) return '';
        var days = Math.round((end.getTime() - start.getTime()) / 86400000);
        if (days <= 0) return text('pcRelativeToday', 'сегодня');
        if (days === 1) return text('pcRelativeYesterday', 'вчера');
        return text('pcRelativeDaysAgo', '{days} дн. назад', { days: days });
    }

    function requestedProofLabel(day, requestedAt) {
        var requestTime = Date.parse(String(requestedAt || ''));
        var elapsedDays = Number.isFinite(requestTime)
            ? Math.max(0, Math.floor((Date.now() - requestTime) / 86400000))
            : 0;
        if (elapsedDays <= 0) {
            return text('pcAttentionProofRequestedWaiting', 'Proof for day {day} requested · awaiting', { day: Number(day || 0) });
        }
        return text('pcAttentionProofRequestedAge', 'Proof for day {day} requested · {days} d.', {
            day: Number(day || 0),
            days: elapsedDays,
        });
    }

    function filterControlRows(project, rows) {
        if (!project || project.status === 'pending_completion' || project.app_status === 'pending_completion') {
            return [];
        }
        if (!rows || !rows.length) return rows || [];
        return rows.filter(function (row) {
            var roster = project.testers || [];
            for (var index = 0; index < roster.length; index += 1) {
                var rosterTester = roster[index];
                if (Number(rosterTester.tester_id || 0) !== Number(row.testerId || 0)
                    && Number(rosterTester.progress_id || 0) !== Number(row.progressId || 0)) {
                    continue;
                }
                return !rosterTester.is_left_soft
                    && !rosterTester.is_guest_tester
                    && !rosterTester.is_external;
            }
            return true;
        });
    }


    window.pcOpenTesterTelegram = function (username) {
        var clean = String(username || '').replace(/^@+/, '').trim();
        if (!clean) return;
        var url = 'https://t.me/' + encodeURIComponent(clean);
        if (window.Telegram && window.Telegram.WebApp && typeof window.Telegram.WebApp.openTelegramLink === 'function') {
            window.Telegram.WebApp.openTelegramLink(url);
        } else if (window.tg && typeof window.tg.openTelegramLink === 'function') {
            window.tg.openTelegramLink(url);
        } else {
            window.open(url, '_blank');
        }
    };

    function testerIdentity(source) {
        source = source || {};
        return {
            fullName: String(source.full_name || source.name || '').trim(),
            username: String(source.username || '').trim().replace(/^@+/, ''),
            testerId: Number(source.tester_id || source.id || 0),
        };
    }

    function handleOf(source) {
        var username = String(source && source.username || '').trim().replace(/^@+/, '');
        if (username) return '@' + username;
        var fullName = String(source && (source.full_name || source.name) || '').trim();
        if (fullName) return fullName;
        return text('idLabel', 'ID {id}', { id: Number(source && (source.tester_id || source.id) || 0) });
    }

    function avatarHtml(source) {
        var url = String(source && source.avatar_url || '').trim();
        if (url) return '<img class="pc-avatar" src="' + esc(url) + '" loading="lazy" alt="">';
        var label = handleOf(source).replace(/^@/, '').trim();
        return '<span class="pc-avatar pc-avatar--letter">' + esc((label.charAt(0) || '?').toUpperCase()) + '</span>';
    }

    /* Compact Material-style glyphs for filtered-tab actions. */
    var ICONS = {
        topic: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.75-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z"/></svg>',
        remind: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg>',
        reward: (typeof window.karmaIconHtml === 'function'
            ? window.karmaIconHtml('karma-yin-icon--inline')
            : '<svg viewBox="-40 -40 80 80" aria-hidden="true"><circle r="38" fill="#000000" stroke="#ffffff" stroke-width="2"></circle><path fill="#ffffff" d="M0,38a38,38 0 0 1 0,-76a19,19 0 0 1 0,38a19,19 0 0 0 0,38"></path><circle r="5.5" cy="19" fill="#ffffff"></circle><circle r="5.5" cy="-19" fill="#000000"></circle></svg>'),
        link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>',
        image: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>',
        process: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 14H6v-2h6v2zm4-4H6v-2h10v2zm0-4H6V7h10v2z"/></svg>',
        done: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>',
    };

    var CONTRIBUTION_ICONS = {
        bug: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19 8h-2.3a6.4 6.4 0 0 0-1.55-1.55L16.5 5.1 15.1 3.7l-1.45 1.45A6.4 6.4 0 0 0 12 5c-.57 0-1.12.08-1.65.22L8.9 3.7 7.5 5.1l1.35 1.35A6.4 6.4 0 0 0 7.3 8H5v2h1.42c-.16.63-.24 1.3-.24 2s.08 1.37.24 2H5v2h2.3a6.4 6.4 0 0 0 1.55 1.55L7.5 18.9l1.4 1.4 1.45-1.45c.53.14 1.08.22 1.65.22s1.12-.08 1.65-.22l1.45 1.45 1.4-1.4-1.35-1.35A6.4 6.4 0 0 0 16.7 16H19v-2h-1.42c.16-.63.24-1.3.24-2s-.08-1.37-.24-2H19V8Zm-7 9a5 5 0 1 1 0-10 5 5 0 0 1 0 10Zm-2-7h4v2h-4v-2Zm0 3h4v2h-4v-2Z"/></svg>',
        idea: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1Zm3-19a7 7 0 0 0-4.5 12.36c.93.78 1.5 1.92 1.5 3.14V18h6v-.5c0-1.22.57-2.36 1.5-3.14A7 7 0 0 0 12 2Zm2.2 10.83c-.78.66-1.37 1.49-1.7 2.42h-1c-.33-.93-.92-1.76-1.7-2.42A4.98 4.98 0 1 1 14.2 12.83Z"/></svg>',
        play_review: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m12 2 2.83 5.74 6.34.92-4.59 4.47 1.08 6.31L12 16.47 6.34 19.44l1.08-6.31L2.83 8.66l6.34-.92L12 2Z"/></svg>',
        screenshots: ICONS.image,
        video: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 6.5A2.5 2.5 0 0 1 6.5 4h7A2.5 2.5 0 0 1 16 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 4 17.5v-11Zm13.2 2.15 2.3-1.4A1 1 0 0 1 21 8.1v7.8a1 1 0 0 1-1.5.85l-2.3-1.4V8.65Z"/></svg>',
        report_note: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 4.5A2.5 2.5 0 0 1 7.5 2h9A2.5 2.5 0 0 1 19 4.5v10.8a2.5 2.5 0 0 1-1.1 2.07l-4.4 2.86a2.5 2.5 0 0 1-2.7 0l-4.4-2.86A2.5 2.5 0 0 1 5 15.3V4.5Zm2.5-.5a.5.5 0 0 0-.5.5v10.8a.5.5 0 0 0 .22.41l4.4 2.86a.5.5 0 0 0 .54 0l4.4-2.86a.5.5 0 0 0 .22-.41V4.5a.5.5 0 0 0-.5-.5h-9ZM8 7h8v2H8V7Zm0 3.5h6v2H8v-2Z"/></svg>',
    };

    // Reasons in Attention are shown directly on the avatar, just like a
    // contribution source. They only visualize the reasons already calculated
    // below; the selection rules themselves stay untouched.
    var ATTENTION_ICONS = {
        debt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18.5v-13ZM6.5 5a.5.5 0 0 0-.5.5v2h12v-2a.5.5 0 0 0-.5-.5h-11ZM6 10v8.5c0 .28.22.5.5.5h11a.5.5 0 0 0 .5-.5V10H6Zm3 2h6v2H9v-2Zm0 3h4v2H9v-2Z"/></svg>',
        skips: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3 1.7 20.5h20.6L12 3Zm1 13h-2V9h2v7Zm0 3h-2v-2h2v2Z"/></svg>',
        missed_control: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 2h10v2h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h3V2Zm2 2h6V3H9v1Zm11 4H4v12h16V8Zm-8 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm1 1v2.59l1.7 1.7-1.4 1.41L11 14v-3h2Z"/></svg>',
        not_opened: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 5c5.3 0 9.27 4.11 10.5 7-1.23 2.89-5.2 7-10.5 7S2.73 14.89 1.5 12C2.73 9.11 6.7 5 12 5Zm0 2c-3.96 0-7.16 2.86-8.39 5 1.23 2.14 4.43 5 8.39 5s7.16-2.86 8.39-5C19.16 9.86 15.96 7 12 7Zm0 2.25A2.75 2.75 0 1 1 9.25 12 2.75 2.75 0 0 1 12 9.25Zm-7.7 9.34L18.6 4.3l1.41 1.41L5.71 20 4.3 18.59Z"/></svg>',
        direct_invite: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z"/></svg>',
        tester_left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M10.09 15.59 11.5 17l5-5-5-5-1.41 1.41L12.67 11H3v2h9.67l-2.58 2.59ZM19 3H5c-1.11 0-2 .9-2 2v4h2V5h14v14H5v-4H3v4c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2Z"/></svg>',
        broken_link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17 7h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1 0 1.43-.98 2.63-2.31 2.98l1.46 1.46C20.88 15.61 22 13.95 22 12c0-2.76-2.24-5-5-5zm-1 4h-2.19l2 2H16v-2zm-7.6 1H7c-1.71 0-3.1-1.39-3.1-3.1 0-1.59 1.2-2.9 2.74-3.07L4.85 4.04C2.56 4.79 1 6.97 1 9.5 1 12.26 3.24 14.5 6 14.5h4v-1.9H8.4zm-6.04-8.86l1.27-1.27L21.49 19.13l-1.27 1.27-3.23-3.23H13v-1.9h2.09L7.54 7.68 2.36 2.5z"/></svg>',
    };

    function iconAct(kind, label, onclick, opts) {
        opts = opts || {};
        var title = opts.title || label || '';
        var labelHtml = label ? '<span class="pc-iconact__label">' + esc(label) + '</span>' : '';
        if (opts.done) {
            return '<span class="pc-iconact pc-iconact--done" title="' + esc(title) + '">' +
                ICONS.done + labelHtml + '</span>';
        }
        return '<button type="button" class="pc-iconact pc-iconact--' + esc(kind) + '" title="' + esc(title) + '" aria-label="' + esc(title) + '"' +
            ' onclick="event.stopPropagation(); ' + onclick + '">' +
            (ICONS[kind] || '') +
            labelHtml +
            '</button>';
    }

    function getTesterAwardedBust(context, testerId, item) {
        var safeTesterId = Number(testerId || 0);
        if (safeTesterId <= 0) return 0;
        var total = 0;

        if (item && Array.isArray(item.reasons)) {
            item.reasons.forEach(function (reason) {
                if (reason && Number(reason.rewardBust || 0) > 0) {
                    total += Number(reason.rewardBust);
                }
            });
        }

        var feedbackItems = (typeof window !== 'undefined' && Array.isArray(window._activeProjectFeedbackItems))
            ? window._activeProjectFeedbackItems
            : [];
        var activeFeedbackBust = 0;
        feedbackItems.forEach(function (fb) {
            if (Number(fb && fb.tester_id || 0) === safeTesterId) {
                var st = String(fb.status || '').toLowerCase();
                if (st === 'closed' || st === 'accepted' || st === 'processed' || st === 'rewarded') {
                    activeFeedbackBust += Number(fb.reward_bust || 0);
                }
            }
        });

        var optimisticBust = Number(optimisticFeedbackBustByTester[safeTesterId] || 0);

        var rosterBust = 0;
        var project = context && context.project;
        if (project && Array.isArray(project.testers)) {
            var found = project.testers.find(function (t) {
                return Number(t && t.tester_id || 0) === safeTesterId;
            });
            if (found && found.rewards_summary) {
                rosterBust = Number(found.rewards_summary.feedback_bust || found.rewards_summary.total_bust || 0);
            }
        }

        var contextBust = Number(context && context.rewardBustByTester && context.rewardBustByTester[safeTesterId] || 0);
        return Math.max(total, activeFeedbackBust, optimisticBust, rosterBust, contextBust);
    }

    function isCatchupCompletedProof(appId, progressId, proofId) {
        var proof = Number(proofId || 0);
        if (proof <= 0) return false;
        var entry = getCacheEntry(appId);
        var catchup = entry && entry.catchupByProgress
            ? entry.catchupByProgress[Number(progressId || 0)]
            : null;
        var requests = catchup && Array.isArray(catchup.requests) ? catchup.requests : [];
        return requests.some(function (req) {
            var state = String(req && req.state || '').toLowerCase();
            return Number(req && req.completed_proof_id || 0) === proof
                && (state === 'proof_received' || state === 'owner_closed' || state === 'closed');
        });
    }

    function getTesterBoostBust(context, testerId, item) {
        var safeTesterId = Number(testerId || 0);
        if (safeTesterId <= 0) return 0;

        var proofBoost = 0;
        if (item && Array.isArray(item.reasons)) {
            item.reasons.forEach(function (reason) {
                if (reason && Number(reason.boostBust || 0) > 0) {
                    proofBoost = Math.max(proofBoost, Number(reason.boostBust));
                }
            });
        }
        if (item && Number(item.boostBust || item.boost_bust || 0) > 0) {
            proofBoost = Math.max(proofBoost, Number(item.boostBust || item.boost_bust || 0));
        }
        // Catch-up proofs consume the campaign day with $0. Never infer a
        // bonus from "campaign enabled + 3 screenshots" — that made дозапрос
        // look like an extra-report payout.
        var appId = Number(context && context.project && (context.project.id || context.project.app_id) || 0);
        var progressId = Number(item && (item.progressId || (item.screenshotRow && item.screenshotRow.progressId)) || 0);
        var proofId = Number(item && (item.proofId || (item.screenshotRow && item.screenshotRow.proofId)) || 0);
        if (!proofId && item && Array.isArray(item.reasons)) {
            item.reasons.forEach(function (reason) {
                if (!proofId && Number(reason && reason.proofId || 0) > 0) {
                    proofId = Number(reason.proofId);
                    progressId = progressId || Number(reason.progressId || 0);
                }
            });
        }
        if (isCatchupCompletedProof(appId, progressId, proofId)) return 0;
        return proofBoost;
    }

    function boostRewardBadgeHtml(amount) {
        var val = Number(amount || 0);
        if (val <= 0) return '';
        var title = text('pcBoostRewardBonusTitle', 'Бонус за доп. отчёт: +{amount} $BUST', { amount: val });
        return '<button type="button" class="pc-award-badge pc-award-badge--boost" onclick="event.stopPropagation(); pcShowBoostBonusToast();" title="' + esc(title) + '">' +
            '<span class="pc-award-badge__value">$BUST ' + esc(val) + ' 🎁</span>' +
        '</button>';
    }

    function rewardEntriesForTester(project, testerId, scope) {
        var run = Number(project && project.run_iteration || 1);
        return (Array.isArray(project && project.reward_history) ? project.reward_history : []).filter(function (entry) {
            if (Number(entry.tester_id) !== Number(testerId)) return false;
            var current = Number(entry.run_iteration || 1) === run;
            return scope === 'previous' ? Number(entry.run_iteration || 1) < run : current;
        });
    }

    function rewardIsToday(project, entry) {
        if (entry.reward_local_date && project && project.reward_owner_local_date) {
            return entry.reward_local_date === project.reward_owner_local_date;
        }
        return entry.is_today === true;
    }

    function rewardAmountLabel(entries) {
        var karma = 0, bust = 0;
        entries.forEach(function (entry) { karma += Number(entry.karma_amount || 0); bust += Number(entry.bust_amount || 0); });
        return (karma > 0 ? '+' + karma.toFixed(1) + ' ' + text('pcRewardKarmaUnit', 'karma') : '') + (karma > 0 && bust > 0 ? ' · ' : '') + (bust > 0 ? '$BUST ' + Number(bust.toFixed(1)) : '');
    }

    function rewardKarmaIconHtml() {
        if (typeof window.karmaIconHtml === 'function') return window.karmaIconHtml('karma-yin-icon--inline');
        return '<svg class="karma-yin-icon karma-yin-icon--inline" viewBox="-40 -40 80 80" aria-hidden="true" focusable="false"><circle r="38" fill="#000000" stroke="#ffffff" stroke-width="2"></circle><path fill="#ffffff" d="M0,38a38,38 0 0 1 0,-76a19,19 0 0 1 0,38a19,19 0 0 0 0,38"></path><circle r="5.5" cy="19" fill="#ffffff"></circle><circle r="5.5" cy="-19" fill="#000000"></circle></svg>';
    }

    function rewardAmountHtml(entries) {
        var karma = 0, bust = 0;
        entries.forEach(function (entry) { karma += Number(entry.karma_amount || 0); bust += Number(entry.bust_amount || 0); });
        return (karma > 0 ? '<span class="pc-reward-amount-karma">' + rewardKarmaIconHtml() + '<span>+' + karma.toFixed(1) + '</span></span>' : '') +
            (karma > 0 && bust > 0 ? '<span aria-hidden="true"> · </span>' : '') +
            (bust > 0 ? '<span>$BUST ' + Number(bust.toFixed(1)) + '</span>' : '');
    }

    function rewardReasonLabel(entry, brief) {
        if (entry.kind === 'feedback') {
            var kind = String(entry.feedback_type || '');
            var label = kind === 'bug' ? text('pcProofBug', 'Bug') : (kind === 'idea' ? text('pcContributionIdea', 'Recommendation') : text('pcProofReview', 'Review'));
            return label + ' #' + Number(entry.feedback_id || 0);
        }
        if (brief && entry.type === 'good') return text('karmaSelectGood', 'Thanks');
        return entry.type === 'good' ? text('pcRewardGeneralThanks', 'Thanks for overall contribution') :
            (entry.type === 'overtime' ? text('pcRewardOvertime', 'Testing beyond the required period') : text('pcRewardGeneralSpecial', 'Special contribution'));
    }

    function todayRewardBadgesHtml(appId, item, context) {
        var project = context.project;
        var entries = rewardEntriesForTester(project, item.testerId).filter(function (entry) {
            return Number(entry.karma_amount || 0) > 0 && rewardIsToday(project, entry) && !(entry.feedback_id && (item.reasons || []).some(function (reason) { return Number(reason.feedbackId) === Number(entry.feedback_id); }));
        });
        return entries.map(function (entry) {
            var click = entry.feedback_id ? 'pcOpenFeedback(' + Number(appId) + ',' + Number(entry.feedback_id) + ')' : 'pcRewardTester(' + Number(appId) + ',' + Number(item.testerId) + ')';
            var amount = Number(entry.karma_amount || 0);
            var amountText = '+' + amount.toFixed(1);
            var title = rewardReasonLabel(entry) + ' · ' + text('pcRewardIssuedToday', 'Issued today') + ' · ' + amountText;
            return '<button type="button" class="pc-award-badge pc-award-badge--karma pc-award-badge--today" onclick="event.stopPropagation(); ' + click + '" title="' + esc(title) + '">' +
                rewardKarmaIconHtml() +
                '<span class="pc-award-badge__value">' + esc(amountText) + '</span>' +
            '</button>';
        }).join('');
    }

    function awardedRewardBadgeHtml(context, testerId, item) {
        var rewards = (context && context.rewardTypesByTester && context.rewardTypesByTester[Number(testerId)]) || [];
        var karmaIcon = typeof window.karmaIconHtml === 'function'
            ? window.karmaIconHtml('karma-yin-icon--inline')
            : '<span class="rewards-icon-glyph">☯</span>';
        var amounts = rewards.map(function (type) {
            if (type === 'good') return '+1.5';
            if (type === 'bug') return '+3.0';
            if (type === 'overtime') return '+2.0';
            return '';
        }).filter(Boolean);
        var amountStr = amounts.length ? amounts.join(' · ') : '+1.5';
        var karmaTitle = text('pcAwardBadgeLabel', 'Награда:') + ' ' + amountStr;
        var karmaHtml = '<span class="pc-award-badge pc-award-badge--karma" title="' + esc(karmaTitle) + '">' +
            karmaIcon +
            '<span class="pc-award-badge__value">' + esc(amountStr) + '</span>' +
        '</span>';

        var ticketBust = getTesterAwardedBust(context, testerId, item);
        var ticketBustHtml = '';
        if (ticketBust > 0) {
            var bustTitle = text('pcTicketRewardTitle', 'Награда за тикет: +{amount} $BUST', { amount: ticketBust });
            ticketBustHtml = '<span class="pc-award-badge pc-award-badge--bust" title="' + esc(bustTitle) + '">' +
                '<span class="pc-award-badge__value">$BUST ' + esc(ticketBust) + '</span>' +
            '</span>';
        }

        return karmaHtml + ticketBustHtml;
    }

    function contributionAvatarMarkerHtml(reasons) {
        var items = Array.isArray(reasons) ? reasons : [];
        var primary = items.some(function (reason) { return reason.kind === 'bug'; }) ? 'bug'
            : items.some(function (reason) { return reason.kind === 'idea'; }) ? 'idea'
                : items.some(function (reason) { return reason.kind === 'play_review'; }) ? 'play_review'
                    : items.some(function (reason) { return reason.kind === 'video'; }) ? 'video'
                        : items.some(function (reason) { return reason.kind === 'report_note'; }) ? 'report_note'
                            : 'screenshots';
        return '<span class="pc-contribution-marker is-' + esc(primary) + '" aria-hidden="true">' +
            (CONTRIBUTION_ICONS[primary] || CONTRIBUTION_ICONS.screenshots) +
            (items.length > 1 ? '<b>+</b>' : '') +
        '</span>';
    }

    function attentionAvatarMarkerHtml(reasons) {
        var items = Array.isArray(reasons) ? reasons : [];
        var primary = items.some(function (reason) { return reason.code === 'not_opened'; }) ? 'not_opened'
            : items.some(function (reason) { return reason.code === 'debt'; }) ? 'debt'
                : items.some(function (reason) { return reason.code === 'skips'; }) ? 'skips'
                    : items.some(function (reason) { return reason.code === 'missed_control'; }) ? 'missed_control'
                        : 'not_opened';
        return '<span class="pc-attention-marker is-' + esc(primary) + '" aria-hidden="true">' +
            (ATTENTION_ICONS[primary] || ATTENTION_ICONS.not_opened) +
            (items.length > 1 ? '<b>+</b>' : '') +
        '</span>';
    }

    function contributionProcessActionHtml(appId, feedbackId) {
        return '<button type="button" class="pc-iconact pc-iconact--process pc-iconact--feedback"' +
            ' title="' + esc(text('pcProcessBtn', 'Process')) + '"' +
            ' onclick="event.stopPropagation(); pcOpenFeedback(' + Number(appId) + ',' + Number(feedbackId) + ')">' +
            '<img class="pc-iconact__img" src="./images/Icons/select-multiple-svgrepo-com.svg" alt="" aria-hidden="true">' +
            '<span class="pc-iconact__label">' + esc(text('pcProcessBtn', 'Process')) + '</span>' +
        '</button>';
    }

    function contributionScreenshotsLabel(count) {
        var amount = Math.max(0, Number(count || 0));
        var key = 'pcContributionScreenshotsMany';
        if (typeof lang === 'undefined' || lang !== 'ru') {
            key = amount === 1 ? 'pcContributionScreenshotsOne' : 'pcContributionScreenshotsMany';
        } else {
            var lastTwo = amount % 100;
            var lastOne = amount % 10;
            if (lastTwo < 11 || lastTwo > 14) {
                if (lastOne === 1) key = 'pcContributionScreenshotsOne';
                else if (lastOne >= 2 && lastOne <= 4) key = 'pcContributionScreenshotsFew';
            }
        }
        return text(key, '{count} screenshots', { count: amount });
    }

    function formatDeviceInfo(device) {
        if (!device) return '';
        if (typeof device === 'string') return device.trim();
        var brand = String(device.brand || '').trim();
        var model = String(device.model || '').trim();
        if (brand && model) {
            var brandLower = brand.toLowerCase();
            var modelLower = model.toLowerCase();
            if (modelLower.indexOf(brandLower) === 0) {
                var stripped = model.slice(brand.length).trim();
                if (stripped) {
                    model = stripped;
                }
            }
        }
        var android = String(device.android_version || '').trim();
        if (android) {
            if (!/^android/i.test(android)) {
                android = 'Android ' + android;
            }
        }
        var parts = [];
        if (brand && model && brand.toLowerCase() !== model.toLowerCase()) {
            parts.push(brand);
            parts.push(model);
        } else if (brand || model) {
            parts.push(brand || model);
        }
        if (android) parts.push(android);
        return parts.join(' · ');
    }

    function testerReliabilityLabel(tester) {
        if (!tester) return '';
        var relName = text('metricReliability', 'Reliability');
        if (tester.reliability_status === 'newbie') {
            return relName + ' · ' + text('bountyAppReliabilityNewbieShort', 'Newbie');
        }
        if (tester.reliability_index != null && !isNaN(Number(tester.reliability_index))) {
            var pct = Math.round(Number(tester.reliability_index));
            return relName + ' ' + pct + '%';
        }
        if (tester.total_expected_checkins != null && typeof getDossierReliabilityState === 'function') {
            var relState = getDossierReliabilityState(tester);
            return relState.isNewbie ? relName + ' · ' + text('bountyAppReliabilityNewbieShort', 'Newbie')
                : relName + ' ' + relState.reliabilityPct + '%';
        }
        return relName + ' · ' + workspaceText('нет данных', 'unavailable');
    }

    function formatTesterKarmaAmount(tester) {
        if (!tester || tester.karma == null || tester.karma === '') return '';
        var value = Number(tester.karma);
        if (!Number.isFinite(value)) return '';
        if (typeof formatUiAmount === 'function') return formatUiAmount(value, 1);
        var rounded = Number(value.toFixed(1));
        return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
    }

    function testerKarmaMetaHtml(tester) {
        var amount = formatTesterKarmaAmount(tester);
        if (!amount) return '';
        var icon = typeof window.karmaIconHtml === 'function'
            ? window.karmaIconHtml('karma-yin-icon--inline')
            : '☯️';
        return '<span class="pc-person__karma" title="' + esc(text('dossierKarma', 'Karma: {karma}', { karma: amount })) + '">' +
            icon + '<span>' + esc(amount) + '</span></span>';
    }

    function skipsLabel(count) {
        var n = Number(count || 0);
        var mod10 = n % 10;
        var mod100 = n % 100;
        var key = 'pcAttentionSkips';
        if (mod100 >= 11 && mod100 <= 19) {
            key = 'pcAttentionSkipsMany';
        } else if (mod10 === 1) {
            key = 'pcAttentionSkipsOne';
        } else if (mod10 >= 2 && mod10 <= 4) {
            key = 'pcAttentionSkipsFew';
        } else {
            key = 'pcAttentionSkipsMany';
        }
        return text(key, '{count} consecutive skips', { count: n });
    }

    function manualReminderStorageKey(appId) {
        return 'pc_manual_reminders_' + Number(appId);
    }

    function getTesterManualReminder(appId, testerId) {
        try {
            var key = manualReminderStorageKey(appId);
            var raw = localStorage.getItem(key);
            if (!raw) return null;
            var map = JSON.parse(raw);
            var entry = map && map[String(testerId)];
            if (entry && entry.sentAt) return entry;
            return null;
        } catch (_) {
            return null;
        }
    }

    function recordTesterManualReminder(appId, testerId, sentAt) {
        try {
            var key = manualReminderStorageKey(appId);
            var raw = localStorage.getItem(key);
            var map = raw ? JSON.parse(raw) : {};
            if (!map || typeof map !== 'object' || Array.isArray(map)) map = {};
            map[String(testerId)] = {
                sentAt: sentAt || new Date().toISOString()
            };
            localStorage.setItem(key, JSON.stringify(map));
        } catch (_) {}
    }

    function getCalendarDayDiff(date1, date2) {
        var d1 = new Date(date1.getFullYear(), date1.getMonth(), date1.getDate());
        var d2 = new Date(date2.getFullYear(), date2.getMonth(), date2.getDate());
        var diffMs = d2.getTime() - d1.getTime();
        return Math.floor(diffMs / (24 * 60 * 60 * 1000));
    }

    function formatDaysAgoText(days) {
        var isRu = typeof lang === 'undefined' || lang === 'ru';
        if (!isRu) {
            return days + (days === 1 ? ' day ago' : ' days ago');
        }
        var mod100 = days % 100;
        var mod10 = days % 10;
        if (mod100 >= 11 && mod100 <= 19) {
            return days + ' дней назад';
        }
        if (mod10 === 1) {
            return days + ' день назад';
        }
        if (mod10 >= 2 && mod10 <= 4) {
            return days + ' дня назад';
        }
        return days + ' дней назад';
    }

    function formatManualReminderWhen(appId, testerId) {
        var entry = getTesterManualReminder(appId, testerId);
        var sentAt = entry && entry.sentAt;
        if (!sentAt) {
            var receipts = controlReminderStates.get(Number(appId));
            if (receipts && Array.isArray(receipts.items)) {
                var item = receipts.items.find(function(it) {
                    return Number(it.tester_id) === Number(testerId) && it.personal_dm_opened_at;
                });
                if (item && item.personal_dm_opened_at) {
                    sentAt = item.personal_dm_opened_at;
                }
            }
        }
        if (!sentAt) return '';

        var sentDate = new Date(sentAt);
        if (isNaN(sentDate.getTime())) return '';

        var now = new Date();
        var diffDays = getCalendarDayDiff(sentDate, now);
        var timeStr = reminderTime(sentDate);

        if (diffDays <= 0) {
            return text('pcManualReminderSentToday', 'Напоминание отправлено {time}', { time: timeStr });
        }
        if (diffDays === 1) {
            return text('pcManualReminderSentYesterday', 'Напоминание отправлено вчера в {time}', { time: timeStr });
        }
        var daysAgoStr = formatDaysAgoText(diffDays);
        return text('pcManualReminderSentDaysAgo', 'Напоминание отправлено {daysAgo} в {time}', { daysAgo: daysAgoStr, time: timeStr });
    }

    function isTesterRemindedToday(appId, testerId) {
        try {
            var entry = getTesterManualReminder(appId, testerId);
            if (entry && entry.sentAt) {
                var sentDate = new Date(entry.sentAt);
                var now = new Date();
                if (sentDate.getFullYear() === now.getFullYear() &&
                    sentDate.getMonth() === now.getMonth() &&
                    sentDate.getDate() === now.getDate()) {
                    return true;
                }
            }
            var key = 'pc_control_reminded_' + Number(appId) + '_' + todayString();
            var val = localStorage.getItem(key);
            var list = val ? JSON.parse(val) : [];
            return Array.isArray(list) && list.indexOf(Number(testerId)) !== -1;
        } catch (_) {
            return false;
        }
    }

    function markTesterRemindedToday(appId, testerId, sentAt) {
        recordTesterManualReminder(appId, testerId, sentAt);
        try {
            var key = 'pc_control_reminded_' + Number(appId) + '_' + todayString();
            var val = localStorage.getItem(key);
            var list = val ? JSON.parse(val) : [];
            if (!Array.isArray(list)) list = [];
            if (list.indexOf(Number(testerId)) === -1) {
                list.push(Number(testerId));
                localStorage.setItem(key, JSON.stringify(list));
            }
            var sheetSendBtn = document.getElementById('pc-activity-sheet-send-btn');
            if (sheetSendBtn) {
                sheetSendBtn.disabled = true;
                sheetSendBtn.classList.add('is-sent');
                sheetSendBtn.textContent = text('pcActivityRemindSent', '✓ Напоминание отправлено');
            }
        } catch (_) {}
    }

    function isMutualOfferPending(testerId) {
        var idStr = String(testerId || '');
        if (typeof _blockedOfferProjectsByOwner !== 'undefined' && _blockedOfferProjectsByOwner && _blockedOfferProjectsByOwner[idStr]) {
            return true;
        }
        if (Array.isArray(window.myOffers)) {
            var found = window.myOffers.some(function (o) {
                var pId = Number(o.responder_id || o.target_id || o.partner_id || 0);
                return pId === Number(testerId) && (o.status === 'pending' || o.status === 'sent');
            });
            if (found) return true;
        }
        return false;
    }

    function dossierClick(appId, tester) {
        var username = dossierUsername(tester);
        var safeUser = typeof escapeInlineJsString === 'function' ? escapeInlineJsString(username) : username.replace(/'/g, "\\'");
        var testerId = Number(tester && (tester.tester_id || tester.id) || 0);
        var safeAppId = Number(appId || 0);
        return 'window.openDossierModal(\'' + safeUser + '\', ' + testerId + ', ' + safeAppId + ')';
    }

    function contributorDossierClick(appId, tester) {
        var username = dossierUsername(tester);
        var safeUser = typeof escapeInlineJsString === 'function' ? escapeInlineJsString(username) : username.replace(/'/g, "\\'");
        var testerId = Number(tester && (tester.tester_id || tester.id) || 0);
        var safeAppId = Number(appId || 0);
        return '(window.openContributorDossierModal || window.openDossierModal)(\'' + safeUser + '\', ' + testerId + ', ' + safeAppId + ')';
    }

    function attentionTone(item) {
        var codes = {};
        (item && item.reasons || []).forEach(function (reason) {
            codes[String(reason.code || '')] = true;
        });
        if (codes.skips || codes.missed_control || codes.debt) return 'amber';
        if (codes.not_opened || codes.direct_invite) return 'sky';
        return 'neutral';
    }

    /**
     * Status-dot is a visual summary of already-known states, not new logic.
     * sky = waiting / expected action; amber = stalling risk; green = done.
     */
    function personRowHtml(opts) {
        var tester = opts.tester || {};
        var project = projectById(opts.appId);
        var testerId = Number(tester.tester_id || tester.id || 0);
        var rosterTester = ((project && project.testers) || []).find(function (person) {
            return Number(person.tester_id || person.id || 0) === testerId;
        });
        tester = Object.assign({}, rosterTester || {}, tester);
        var fullName = String(tester.full_name || tester.name || '').trim();
        var tone = opts.tone || 'neutral';
        var extra = opts.extraHtml || '';
        var identityAvatar = window.ProjectActivityRows
            ? window.ProjectActivityRows.avatarHtml(tester, projectById(opts.appId))
            : '<span class="pc-person__avatar">' + avatarHtml(tester) + '</span>';
        var stateCls = opts.received ? ' is-received' : (opts.waiting ? ' is-waiting' : '');
        var rowCls = opts.rowClass ? ' ' + String(opts.rowClass) : '';
        var timeAgoHtml = opts.timeAgoText
            ? '<span class="pc-person__time-ago">' + esc(opts.timeAgoText) + '</span>'
            : '';
        var rawUsername = String(tester.username || '').trim().replace(/^@+/, '');
        var nameHtml = '';
        // Activity tabs keep the identity compact: the first tap reveals the
        // Telegram handle, and only the second tap (on that handle) opens DM.
        // A username is also the fallback primary label for legacy profiles
        // that have not supplied a Telegram full name yet.
        var primaryName = fullName || rawUsername || handleOf(tester);
        if (rawUsername) {
            var identityTail = (opts.nameSuffixHtml || '') + timeAgoHtml;
            nameHtml = '<span class="pc-person__identity">' +
                '<span class="pc-person__identity-names">' +
                    '<button type="button" class="pc-person__fullname pc-person__fullname-main pc-person__fullname--reveal" ' +
                        'onclick="window.pcRevealTesterNickname(this, event)" aria-expanded="false">' + esc(primaryName) + '</button>' +
                    '<button type="button" class="pc-person__handle pc-person__handle--link pc-person__handle--reveal" ' +
                        'onclick="event.stopPropagation(); window.pcOpenTesterTelegram(\'' + esc(rawUsername) + '\')" ' +
                        'title="Написать в Telegram" tabindex="-1">@' + esc(rawUsername) + '</button>' +
                '</span>' +
                (identityTail ? '<span class="pc-person__identity-tail">' + identityTail + '</span>' : '') +
            '</span>';
            timeAgoHtml = '';
        } else {
            nameHtml = '<span class="pc-person__fullname pc-person__fullname-main">' + esc(primaryName) + '</span>';
            if (opts.nameSuffixHtml) {
                nameHtml += opts.nameSuffixHtml;
            }
        }

        if (timeAgoHtml) {
            nameHtml += timeAgoHtml;
        }

        return '<li class="pc-person is-' + esc(tone) + stateCls + rowCls + '"' +
            (testerId ? ' data-tester-id="' + testerId + '"' : '') +
            ' onclick="' + dossierClick(opts.appId, tester) + '">' +
            '<div class="pc-person__top">' +
                identityAvatar +
                '<div class="pc-person__copy">' +
                    '<span class="pc-person__name notranslate">' + nameHtml + '</span>' +
                    '<span class="pc-person__meta">' + (opts.metaHtml || '') + '</span>' +
                '</div>' +
                '<div class="pc-person__actions">' + (opts.actionsHtml || '') + '</div>' +
                '<span class="pc-person__chev" aria-hidden="true">›</span>' +
            '</div>' +
            extra +
        '</li>';
    }

    function proofTypeLabel(type) {
        if (type === 'bug') return text('pcProofBug', 'Bug');
        if (type === 'idea') return text('pcProofIdea', 'Idea');
        if (type === 'play_review') return text('pcProofReview', 'Review');
        return '';
    }

    function timeLabel(value) {
        var date = new Date(String(value || ''));
        if (!Number.isFinite(date.getTime())) return '';
        try {
            return date.toLocaleTimeString(typeof lang !== 'undefined' && lang === 'ru' ? 'ru-RU' : 'en-US', {
                hour: '2-digit', minute: '2-digit',
            });
        } catch (_) {
            return String(value || '').slice(11, 16);
        }
    }

    /* ───────────────────────────── data loading ───────────────────────────── */

    async function requestJson(url, allowProjectsPayload) {
        var response = await fetchWithRetry(url, { timeoutMs: 25000 }, 1);
        var payload = await response.json().catch(function () { return {}; });
        if (!response.ok || (payload.status !== 'success' && !(allowProjectsPayload && Array.isArray(payload.projects)))) {
            throw new Error((payload && (payload.code || payload.message)) || ('HTTP ' + response.status));
        }
        return payload;
    }

    async function requestThumbnailTicket(proofId, mediaIndex) {
        var response = await fetchWithRetry(API_BASE + '/checkin-proofs/' + Number(proofId || 0) + '/media-ticket', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ init_data: initData(), variant: 'thumbnail', media_index: Number(mediaIndex || 0) }),
            timeoutMs: 20000,
        }, 1);
        var payload = await response.json().catch(function () { return {}; });
        if (!response.ok || payload.status !== 'success' || !payload.url) throw new Error('ticket_failed');
        return mediaUrl(payload.url);
    }

    async function requestProofDetails(proofId) {
        var payload = await requestJson(
            API_BASE + '/checkin-proofs/' + Number(proofId || 0) + '/details?init_data=' + encodeURIComponent(initData())
        );
        return payload.proof || null;
    }

    function todayEntryFor(item) {
        var day = Number(item && item.current_day || 0);
        if (day <= 0) return null;
        var timeline = (item && item.timeline) || [];
        for (var index = 0; index < timeline.length; index += 1) {
            if (Number(timeline[index].day) === day) return timeline[index];
        }
        return null;
    }

    function cachedThumb(proofId, mediaIndex) {
        return thumbnailCache.get(thumbKey(proofId, mediaIndex)) || '';
    }

    function rememberThumb(proofId, mediaIndex, url, appId) {
        var value = String(url || '').trim();
        if (!value) return;
        thumbnailCache.set(thumbKey(proofId, mediaIndex), value);
        var entry = getCacheEntry(Number(appId || 0));
        if (!entry) return;
        var touched = false;
        [entry.control, entry.others].forEach(function (rows) {
            (rows || []).forEach(function (row) {
                (row.slots || []).forEach(function (slot) {
                    if (Number(slot.proofId) === Number(proofId) && Number(slot.mediaIndex) === Number(mediaIndex)) {
                        slot.url = value;
                        touched = true;
                    }
                });
            });
        });
        if (touched) setCacheEntry(Number(appId || 0), entry);
    }

    function buildSlots(proof, thumbnailByProofId) {
        var proofId = Number(proof && proof.id || 0);
        if (proofId <= 0) return [];
        var type = String(proof.type || '');
        if (type === 'screenshot') {
            var total = Math.max(1, Math.min(5, Number(proof.image_count || 1)));
            var visible = Math.min(MAX_SLOTS, total);
            var slots = [];
            for (var index = 0; index < visible; index += 1) {
                slots.push({
                    proofId: proofId,
                    mediaIndex: index,
                    url: (index === 0 ? (thumbnailByProofId[proofId] || '') : '') || cachedThumb(proofId, index),
                    overflow: (index === visible - 1 && total > visible) ? (total - visible) : 0,
                });
            }
            return slots;
        }
        if (FEEDBACK_PROOF_TYPES.indexOf(type) !== -1) {
            return [{ proofId: proofId, mediaIndex: 0, url: cachedThumb(proofId, 0), overflow: 0 }];
        }
        return [];
    }

    function resolveCachedFeedbackRejection(feedbackId) {
        var fid = Number(feedbackId || 0);
        if (fid <= 0) return '';
        try {
            var items = (typeof _activeProjectFeedbackItems !== 'undefined' && Array.isArray(_activeProjectFeedbackItems))
                ? _activeProjectFeedbackItems
                : (window._activeProjectFeedbackItems || []);
            var found = items.find(function(it) {
                return Number(it && (it.id || it.feedback_id) || 0) === fid;
            });
            if (found) {
                return String(found.rejection_reason || found.reject_reason || found.decline_reason || '').trim();
            }
        } catch (e) {}
        return '';
    }

    function proofHasVideo(proof) {
        if (!proof) return false;
        if (proof.has_video === true || proof.hasVideo === true) return true;
        var mime = String(
            (proof.media && proof.media.mime_type) || proof.media_mime_type || proof.mime_type || ''
        ).toLowerCase();
        return mime.indexOf('video/') === 0;
    }

    function buildProofRow(item, proof, thumbnailByProofId) {
        var isScreenshot = String(proof && proof.type || '') === 'screenshot';
        var hasProofMedia = Boolean(proof && (proof.has_media || (proof.image_count && Number(proof.image_count) > 0) || (proof.feedback && proof.feedback.has_media)));
        var totalImages = isScreenshot
            ? Math.max(1, Math.min(5, Number(proof.image_count || 1)))
            : (hasProofMedia ? Math.max(1, Number(proof && proof.image_count || 1)) : 0);
        var proofFb = proof && proof.feedback;
        return {
            progressId: Number(item.progress_id || 0),
            testerId: Number(item.tester && item.tester.id || 0),
            tester: item.tester || {},
            day: Number(item.current_day || 0),
            actorLocalDate: item.actor_local_date || null,
            actorTimezone: item.actor_timezone || null,
            received: true,
            proofId: Number(proof && proof.id || 0),
            proofType: String(proof && proof.type || ''),
            note: String(proof && proof.note || ''),
            createdAt: String(proof && proof.created_at || ''),
            contributionCreatedAt: String(proofFb && proofFb.created_at || proof && proof.created_at || ''),
            imageCount: totalImages,
            hasVideo: isScreenshot && proofHasVideo(proof),
            videoCount: isScreenshot ? Number(proof && proof.video_count || (proofHasVideo(proof) ? 1 : 0)) : 0,
            feedbackId: Number(proof && proof.source_feedback_id || 0),
            feedbackStatus: String(proofFb && (proofFb.status || proofFb.feedback_status) || (proof && proof.feedback_status) || '').toLowerCase(),
            hasMedia: hasProofMedia,
            feedbackText: String(proofFb && (proofFb.message_text || proofFb.text || proofFb.summary || proofFb.title) || ''),
            rewardBust: Number(proofFb && (proofFb.reward_bust || proofFb.rewardBust) || (proof && proof.reward_bust) || 0),
            rewardKarma: Number(proofFb && (proofFb.reward_karma || proofFb.rewardKarma) || (proof && proof.reward_karma) || 0),
            boostBust: Number(proof && (proof.boost_bust || proof.screenshot_boost_bust || proof.bonus_bust) || 0),
            rejectionReason: String(
                proofFb && (proofFb.rejection_reason || proofFb.reject_reason || proofFb.decline_reason)
                || (proof && (proof.rejection_reason || proof.reject_reason))
                || resolveCachedFeedbackRejection(proof && proof.source_feedback_id)
                || ''
            ).trim(),
            slots: buildSlots(proof, thumbnailByProofId),
        };
    }

    function buildRow(item, thumbnailByProofId) {
        var entry = todayEntryFor(item);
        var state = String(entry && entry.state || '');
        var checked = state === 'checked' || state === 'checked_overtime' || state === 'external_checked';
        var proof = checked && entry.proof && entry.proof.type !== 'legacy' ? entry.proof : null;
        var isScreenshot = String(proof && proof.type || '') === 'screenshot';
        var hasProofMedia = Boolean(proof && (proof.has_media || (proof.image_count && Number(proof.image_count) > 0) || (proof.feedback && proof.feedback.has_media)));
        var totalImages = isScreenshot
            ? Math.max(1, Math.min(5, Number(proof.image_count || 1)))
            : (hasProofMedia ? Math.max(1, Number(proof && proof.image_count || 1)) : 0);
        var proofFb = proof && proof.feedback;
        return {
            progressId: Number(item.progress_id || 0),
            testerId: Number(item.tester && item.tester.id || 0),
            tester: Object.assign({}, item.tester || {}, {
                last_check_date: item.last_check_date || (item.tester && item.tester.last_check_date) || null,
                last_checkin_at: item.last_checkin_at || (item.tester && item.tester.last_checkin_at) || null,
                actor_local_date: item.actor_local_date || null,
                actor_timezone: item.actor_timezone || null,
            }),
            day: Number(item.current_day || 0),
            actorLocalDate: item.actor_local_date || null,
            actorTimezone: item.actor_timezone || null,
            device: item.device || null,
            received: !!checked,
            lastCheckDate: item.last_check_date || null,
            lastCheckinAt: item.last_checkin_at || null,
            timeline: item.timeline || [],
            proofId: Number(proof && proof.id || 0),
            proofType: String(proof && proof.type || ''),
            note: String(proof && proof.note || ''),
            createdAt: String(proof && proof.created_at || ''),
            contributionCreatedAt: String(proofFb && proofFb.created_at || proof && proof.created_at || ''),
            imageCount: totalImages,
            hasVideo: isScreenshot && proofHasVideo(proof),
            videoCount: isScreenshot ? Number(proof && proof.video_count || (proofHasVideo(proof) ? 1 : 0)) : 0,
            feedbackId: Number(proof && proof.source_feedback_id || 0),
            feedbackStatus: String(proofFb && (proofFb.status || proofFb.feedback_status) || (proof && proof.feedback_status) || '').toLowerCase(),
            hasMedia: hasProofMedia,
            feedbackText: String(proofFb && (proofFb.message_text || proofFb.text || proofFb.summary || proofFb.title) || ''),
            rewardBust: Number(proofFb && (proofFb.reward_bust || proofFb.rewardBust) || (proof && proof.reward_bust) || 0),
            rewardKarma: Number(proofFb && (proofFb.reward_karma || proofFb.rewardKarma) || (proof && proof.reward_karma) || 0),
            boostBust: Number(proof && (proof.boost_bust || proof.screenshot_boost_bust || proof.bonus_bust) || 0),
            rejectionReason: String(
                proofFb && (proofFb.rejection_reason || proofFb.reject_reason || proofFb.decline_reason)
                || (proof && (proof.rejection_reason || proof.reject_reason))
                || resolveCachedFeedbackRejection(proof && proof.source_feedback_id)
                || ''
            ).trim(),
            rewardsSummary: item.rewards_summary || (item.tester && item.tester.rewards_summary) || null,
            slots: buildSlots(proof, thumbnailByProofId),
        };
    }

    async function attachFeedbackStatuses(rows) {
        var targets = rows.filter(function (row) {
            return row.feedbackId > 0 && row.proofId > 0;
        }).slice(0, MAX_DETAIL_LOOKUPS);
        if (!targets.length || !galleryEnabled()) return;
        await Promise.all(targets.map(async function (row) {
            try {
                var proof = await requestProofDetails(row.proofId);
                var fb = proof && proof.feedback;
                if (fb && fb.status) {
                    row.feedbackStatus = String(fb.status).toLowerCase();
                }
                if (fb) {
                    if (fb.created_at) row.contributionCreatedAt = String(fb.created_at);
                    if (fb.has_media != null) row.hasMedia = Boolean(fb.has_media);
                    if (fb.reward_bust != null) row.rewardBust = Number(fb.reward_bust);
                    if (fb.reward_karma != null) row.rewardKarma = Number(fb.reward_karma);
                    row.feedbackText = String(fb.message_text || fb.text || fb.summary || fb.title || '').replace(/\s+/g, ' ').trim();
                    if (fb.rejection_reason || fb.reject_reason || fb.decline_reason) {
                        row.rejectionReason = String(fb.rejection_reason || fb.reject_reason || fb.decline_reason).trim();
                    }
                }
                if (proof && proof.image_count != null) {
                    row.imageCount = Number(proof.image_count);
                    if (row.imageCount > 0) row.hasMedia = true;
                }
                if (proof && proof.boost_bust != null) {
                    row.boostBust = Number(proof.boost_bust);
                }
                row.feedbackTitle = String(
                    (fb && (fb.title || fb.summary || fb.text || fb.message_text)) || ''
                ).replace(/\s+/g, ' ').trim().slice(0, 80);
            } catch (_) {
                // Preserve existing row properties
            }
        }));
    }

    async function hydrate(appId, force) {
        var safeAppId = Number(appId || 0);
        var current = getCacheEntry(safeAppId);
        if (!force && current && current.loading) return;
        if (!force && current && !current.error && (Date.now() - current.loadedAt) < CACHE_TTL_MS) return;
        var previous = current && !current.error ? current : null;
        var loadingEntry = {
            loadedAt: previous ? previous.loadedAt : 0,
            loading: true,
            error: false,
            control: previous ? previous.control : [],
            others: previous ? previous.others : [],
            catchupByProgress: previous ? previous.catchupByProgress : {},
        };
        cache.set(safeAppId, loadingEntry);
        if (!previous && !force) {
            try {
                paint(safeAppId);
            } catch (error) {
                console.warn('Project today paint failed:', error);
            }
        }

        try {
            var testersPromise = requestJson(
                    API_BASE + '/projects/' + safeAppId + '/testing-control/testers?limit=50&init_data=' + encodeURIComponent(initData())
                );
                var screenshotsPromise = galleryEnabled()
                    ? requestJson(
                        API_BASE + '/projects/' + safeAppId + '/testing-control/screenshots?limit=50&init_data=' + encodeURIComponent(initData())
                    ).catch(function () { return { items: [] }; })
                    : Promise.resolve({ items: [] });

                var results = await Promise.all([testersPromise, screenshotsPromise]);
                if (cache.get(safeAppId) !== loadingEntry) return;
                var thumbnailByProofId = {};
                (results[1].items || []).forEach(function (shot) {
                    var proofId = Number(shot.proof_id || 0);
                    var url = mediaUrl(shot.thumbnail_url);
                    thumbnailByProofId[proofId] = url;
                    if (url) thumbnailCache.set(thumbKey(proofId, 0), url);
                });

                var control = [];
                var others = [];
                var catchupByProgress = {};
                var seenOtherProofIds = {};
                var project = projectById(safeAppId);
                (results[0].items || []).forEach(function (item) {
                    catchupByProgress[Number(item.progress_id || 0)] = {
                        requestableMissedDay: Number(item.catchup_proof && item.catchup_proof.requestable_missed_day || 0),
                        requestableMissedDays: Array.isArray(item.catchup_proof && item.catchup_proof.requestable_missed_days)
                            ? item.catchup_proof.requestable_missed_days.map(Number)
                            : [],
                        requestedDays: Array.isArray(item.catchup_proof && item.catchup_proof.requested_days)
                            ? item.catchup_proof.requested_days.map(Number)
                            : (Array.isArray(item.catchup_proof && item.catchup_proof.pending_days)
                                ? item.catchup_proof.pending_days.map(Number)
                                : []),
                        requests: Array.isArray(item.catchup_proof && item.catchup_proof.requests)
                            ? item.catchup_proof.requests
                            : [],
                        states: item.catchup_proof && typeof item.catchup_proof.states === 'object'
                            ? item.catchup_proof.states
                            : {},
                    };
                    if (isExcludedControlTester(project, item)) return;
                    var row = buildRow(item, thumbnailByProofId);
                    if (row.day <= 0) return;
                    if (isControlDay(row.day)) {
                        if (!row.received) {
                            var assessment = calculateTesterControlActivityAssessment(row, project);
                            row.activityAssessment = assessment;
                            row.activity_assessment = assessment;
                            if (row.tester) {
                                row.tester.activityAssessment = assessment;
                                row.tester.activity_assessment = assessment;
                            }
                        }
                        control.push(row);
                    }
                    else if (row.proofId > 0) {
                        others.push(row);
                        seenOtherProofIds[row.proofId] = true;
                    }
                    (item.extra_proofs || []).forEach(function (proof) {
                        var extra = buildProofRow(item, proof, thumbnailByProofId);
                        if (extra.proofId <= 0 || seenOtherProofIds[extra.proofId]) return;
                        seenOtherProofIds[extra.proofId] = true;
                        others.push(extra);
                    });
                });
                others.sort(function (left, right) {
                    return String(right.createdAt || '').localeCompare(String(left.createdAt || ''));
                });

                await attachFeedbackStatuses(control.concat(others));
            if (cache.get(safeAppId) !== loadingEntry) return;
            var contentChanged = !previous
                || JSON.stringify(previous.control || []) !== JSON.stringify(control)
                || JSON.stringify(previous.others || []) !== JSON.stringify(others)
                || JSON.stringify(previous.catchupByProgress || {}) !== JSON.stringify(catchupByProgress);
            setCacheEntry(safeAppId, {
                loadedAt: Date.now(), loading: false, error: false,
                control: control, others: others, catchupByProgress: catchupByProgress,
            });
            if (contentChanged) paint(safeAppId);
        } catch (error) {
            if (cache.get(safeAppId) !== loadingEntry) return;
            console.warn('Project today hydration failed:', error);
            cache.set(safeAppId, previous
                ? {
                    loadedAt: previous.loadedAt,
                    loading: false,
                    error: false,
                    control: previous.control || [],
                    others: previous.others || [],
                    catchupByProgress: previous.catchupByProgress || {},
                }
                : { loadedAt: Date.now(), loading: false, error: true, control: [], others: [] });
            if (!previous && !force) paint(safeAppId);
        }
        loadPendingThumbnails(safeAppId);
    }

    function findRow(appId, proofId) {
        var entry = getCacheEntry(Number(appId || 0));
        if (!entry) return null;
        var match = function (row) { return Number(row.proofId) === Number(proofId || 0); };
        return entry.control.find(match) || entry.others.find(match) || null;
    }

    /* ─────────────────────────── thumbnail delivery ────────────────────────── */

    async function loadPendingThumbnails(appId, options) {
        var root = document.getElementById('pc-today-' + Number(appId || 0));
        if (!root || !galleryEnabled()) return;
        var scope = (options && options.scope) ? (root.querySelector(options.scope) || root) : root;
        Array.prototype.slice.call(scope.querySelectorAll('img[data-pc-src]')).forEach(function (image) {
            if (image.getAttribute('src')) return;
            image.setAttribute('src', image.getAttribute('data-pc-src'));
        });
        var pending = Array.prototype.slice.call(scope.querySelectorAll('img[data-pc-ticket]')).filter(function (image) {
            if (image.getAttribute('src')) return false;
            var others = image.closest('.pc-others');
            if (others && !others.classList.contains('is-open') && !(options && options.scope === '.pc-others')) {
                return false;
            }
            return true;
        }).slice(0, MAX_TICKET_REQUESTS);
        for (var index = 0; index < pending.length; index += 1) {
            var image = pending[index];
            if (image.getAttribute('src')) continue;
            var parts = String(image.getAttribute('data-pc-ticket') || '').split(':');
            try {
                var url = await requestThumbnailTicket(Number(parts[0]), Number(parts[1]));
                rememberThumb(Number(parts[0]), Number(parts[1]), url, appId);
                if (!image.isConnected) continue;
                image.setAttribute('src', url);
            } catch (_) {
                var slot = image.closest('.pc-slot');
                if (slot) slot.classList.add('is-error');
            }
        }
    }

    /* ───────────────────────────── row rendering ───────────────────────────── */

    function slotHtml(appId, slot, overflow) {
        var cached = String(slot.url || cachedThumb(slot.proofId, slot.mediaIndex) || '').trim();
        var source = cached
            ? ' src="' + esc(cached) + '"'
            : ' data-pc-ticket="' + Number(slot.proofId) + ':' + Number(slot.mediaIndex) + '"';
        var overflowHtml = overflow > 0
            ? '<span class="pc-slot__more">' + esc(text('pcMoreImages', '+{count}', { count: overflow })) + '</span>'
            : '';
        return '<button type="button" class="pc-slot is-filled" ' +
                'onclick="event.stopPropagation(); pcOpenProof(' + Number(appId) + ',' + Number(slot.proofId) + ',' + Number(slot.mediaIndex) + ')">' +
                '<img alt="" loading="lazy"' + source +
                    ' onload="this.closest(\'.pc-slot\').classList.add(\'is-loaded\')"' +
                    ' onerror="this.closest(\'.pc-slot\').classList.add(\'is-error\')">' +
                overflowHtml +
            '</button>';
    }

    function emptySlotHtml() {
        return '<span class="pc-slot is-empty" aria-hidden="true"></span>';
    }

    function slotsHtml(appId, row) {
        var cells = row.slots.map(function (slot) { return slotHtml(appId, slot, slot.overflow); });
        while (cells.length < MAX_SLOTS) cells.push(emptySlotHtml());
        return '<div class="pc-slots">' + cells.join('') + '</div>';
    }

    function isProcessed(row) {
        if (!row) return false;
        var st = String(row.feedbackStatus || row.status || '').toLowerCase();
        if (st && PROCESSED_STATUSES.indexOf(st) !== -1) return true;
        if (Number(row.rewardBust || row.reward_bust || 0) > 0 || Number(row.rewardKarma || row.reward_karma || 0) > 0) {
            return true;
        }
        return false;
    }

    function stateHtml(row) {
        if (!row.received) {
            return '<span class="pc-pstate is-pending">' + esc(text('pcControlPending', 'Pending')) + '</span>';
        }
        var typeLabel = proofTypeLabel(row.proofType);
        var received = '<span class="pc-pstate is-received">' + esc(text('pcControlReceived', 'Received')) + '</span>';
        if (!typeLabel) return received;
        return received + '<span class="pc-tag pc-tag--' + esc(row.proofType) + '">' + esc(typeLabel) + '</span>';
    }

    function activityCardHtml(appId, item, opts) {
        opts = opts || {};
        var safeAppId = Number(appId || 0);
        var type = String(item && (item.kind || item.proofType) || '');
        if (type === 'screenshots') type = 'screenshot';
        if (!type && item && item.proofId > 0) type = 'screenshot';
        var proofId = Number(item && item.proofId || 0);
        var feedbackId = Number(item && item.feedbackId || 0);
        var imageCount = Number(item && item.imageCount || 0);
        var hasMedia = item && item.hasMedia != null ? Boolean(item.hasMedia) : (type === 'screenshot' ? imageCount > 0 : false);

        var iconSvg = ICONS.image;
        var iconMod = 'screenshot';
        var subBadgeHtml = '';

        if (type === 'bug') {
            iconSvg = CONTRIBUTION_ICONS.bug;
            iconMod = 'bug';
            if (hasMedia) {
                subBadgeHtml = '<span class="pc-proof-album-launch__sub-badge" aria-hidden="true">' + ICONS.image + '</span>';
            }
        } else if (type === 'idea') {
            iconSvg = CONTRIBUTION_ICONS.idea;
            iconMod = 'idea';
            if (hasMedia) {
                subBadgeHtml = '<span class="pc-proof-album-launch__sub-badge" aria-hidden="true">' + ICONS.image + '</span>';
            }
        } else if (type === 'play_review') {
            iconSvg = CONTRIBUTION_ICONS.play_review;
            iconMod = 'play_review';
        } else if (type === 'video') {
            iconSvg = CONTRIBUTION_ICONS.video;
            iconMod = 'video';
        } else if (type === 'report_note') {
            iconSvg = CONTRIBUTION_ICONS.report_note;
            iconMod = 'note';
        } else {
            iconSvg = ICONS.image;
            iconMod = 'screenshot';
            if (imageCount > 1) {
                subBadgeHtml = '<b>' + imageCount + '</b>';
            }
        }

        var reportNote = String(item && (item.note || item.reportNote) || '').trim();
        var title = '';
        if (type === 'bug') {
            title = text('pcBugDetected', 'Обнаружен баг');
        } else if (type === 'idea') {
            title = text('pcContributionIdea', 'Рекомендация');
        } else if (type === 'play_review') {
            title = text('pcProofReview', 'Отзыв');
        } else if (type === 'video') {
            title = text('pcContributionVideo', 'Видео-отчёт');
        } else if (type === 'report_note') {
            title = text('pcContributionNote', 'Скрин-отчёт с комментарием');
        } else {
            title = imageCount > 1
                ? text('pcScreenshotSet', 'Серия скриншотов')
                : text('pcScreenshotSingle', 'Скриншот');
        }

        var subtitle = '';
        if (type === 'screenshot') {
            subtitle = reportNote ? '💬 ' + reportNote.slice(0, 90) : text('pcProofAlbumOverview', 'Quick overview of all images');
        } else if (type === 'video' || type === 'report_note') {
            if (reportNote) {
                subtitle = reportNote.length > NOTE_PREVIEW_LIMIT
                    ? (reportNote.slice(0, NOTE_PREVIEW_LIMIT).trim() + '…')
                    : reportNote;
            } else if (type === 'video') {
                subtitle = text('pcContributionVideoHint', 'Ролик к сегодняшнему отчёту');
            } else {
                subtitle = text('pcContributionNoteHint', 'К скринам добавлен комментарий');
            }
        } else {
            var rawText = String(item && (item.feedbackText || item.feedbackTitle || item.label || '')).trim();
            if (rawText === text('pcProofBug', 'Bug') || rawText === text('pcContributionIdea', 'Recommendation') || rawText === text('pcProofReview', 'Review')) {
                rawText = '';
            }
            if (rawText) {
                subtitle = rawText.length > 90 ? (rawText.slice(0, 87) + '...') : rawText;
            } else {
                if (type === 'bug') subtitle = text('pcBugDetailsHint', 'Нажмите для обработки бага');
                else if (type === 'idea') subtitle = text('pcIdeaDetailsHint', 'Нажмите для обработки рекомендации');
                else if (type === 'play_review') subtitle = text('pcReviewDetailsHint', 'Нажмите для просмотра отзыва');
                else subtitle = text('pcProofAlbumOverview', 'Quick overview of all images');
            }
        }

        var itemKarma = Number(item && (item.rewardKarma || item.reward_karma) || 0);
        var itemBust = Number(item && (item.rewardBust || item.reward_bust) || 0);
        if (feedbackId > 0 && (!itemKarma || !itemBust) && Array.isArray(window._activeProjectFeedbackItems)) {
            var fbMatch = window._activeProjectFeedbackItems.find(function (f) {
                return Number(f && f.id) === feedbackId;
            });
            if (fbMatch) {
                if (!itemKarma && Number(fbMatch.reward_karma || 0) > 0) itemKarma = Number(fbMatch.reward_karma);
                if (!itemBust && Number(fbMatch.reward_bust || 0) > 0) itemBust = Number(fbMatch.reward_bust);
            }
        }
        var targetTesterId = Number((item && item.testerId) || (opts && opts.testerId) || 0);
        var rewardProject = opts.context && opts.context.project;
        var linkedReward = feedbackId > 0 ? rewardEntriesForTester(rewardProject, targetTesterId).find(function (entry) { return Number(entry.feedback_id) === feedbackId; }) : null;
        if (linkedReward) {
            itemKarma = rewardIsToday(rewardProject, linkedReward) ? Number(linkedReward.karma_amount || 0) : 0;
            itemBust = rewardIsToday(rewardProject, linkedReward) ? Number(linkedReward.bust_amount || 0) : 0;
        }
        // A reward belongs to one feedback record, not to every later report
        // from the same tester. Do not infer it from the tester's reward history:
        // that showed yesterday's reward on today's new ticket.

        var boostBust = Number(item && (item.boostBust || item.boost_bust) || 0);
        var proofProgressId = Number(item && (item.progressId || item.progress_id) || 0);
        if (!proofProgressId && opts && opts.item) {
            proofProgressId = Number(opts.item.progressId || (opts.item.screenshotRow && opts.item.screenshotRow.progressId) || 0);
        }
        if (isCatchupCompletedProof(safeAppId, proofProgressId, proofId)) {
            boostBust = 0;
        }
        if (!boostBust && targetTesterId > 0 && opts && opts.context) {
            var testerBoost = getTesterBoostBust(opts.context, targetTesterId, opts.item || { reasons: opts.reasons });
            if (testerBoost > 0) {
                var hasTicketWithBust = Array.isArray(opts && opts.reasons) && opts.reasons.some(function (r) {
                    var rType = String(r && (r.kind || r.proofType) || '');
                    var rFbId = Number(r && (r.feedbackId || (r.feedback && r.feedback.id)) || 0);
                    var rBust = Number(r && (r.rewardBust || r.reward_bust) || 0);
                    return (rType === 'bug' || rType === 'idea' || rFbId > 0) && rBust > 0;
                });
                if (itemBust > 0) {
                    boostBust = testerBoost;
                } else if (!hasTicketWithBust && type === 'screenshot') {
                    boostBust = testerBoost;
                }
            }
        }
        if (isCatchupCompletedProof(safeAppId, proofProgressId, proofId)) {
            boostBust = 0;
        }

        var mainClick = '';
        if (feedbackId > 0) {
            mainClick = 'pcOpenFeedback(' + safeAppId + ',' + feedbackId + ')';
        } else if (proofId > 0) {
            var proofOptStr = targetTesterId > 0 ? ('{testerId:' + targetTesterId + '}') : '';
            mainClick = 'pcOpenProofOverview(' + safeAppId + ',' + proofId + (imageCount || proofOptStr ? ',' + (imageCount || 1) : '') + (proofOptStr ? ',' + proofOptStr : '') + ')';
        }

        var feedbackStatus = String(item && (item.feedbackStatus || item.status) || '').toLowerCase();
        var isRejected = feedbackStatus === 'rejected';
        var rejectionReason = String(item && (item.rejectionReason || item.rejection_reason || item.reject_reason || item.decline_reason) || '').trim();
        if ((!rejectionReason || !isRejected) && feedbackId > 0 && Array.isArray(window._activeProjectFeedbackItems)) {
            var fbMatch = window._activeProjectFeedbackItems.find(function (f) {
                return Number(f && f.id) === feedbackId;
            });
            if (fbMatch) {
                if (!isRejected && String(fbMatch.status || '').toLowerCase() === 'rejected') {
                    isRejected = true;
                }
                if (!rejectionReason) {
                    rejectionReason = String(fbMatch.rejection_reason || fbMatch.reject_reason || fbMatch.decline_reason || '').trim();
                }
            }
        }

        var todayRewardBadges = String(opts.todayRewardBadgesHtml || '');
        var awardsRowHtml = '';
        if (isRejected) {
            var rReason = typeof resolveFeedbackRejectReasonLabel === 'function'
                ? resolveFeedbackRejectReasonLabel(rejectionReason)
                : (rejectionReason || '');
            var rejectText = text('projectFeedbackRejectedBadge', 'Отклонён');
            var chipLabel = rReason ? ('❌ ' + rejectText + ': ' + rReason) : ('❌ ' + rejectText);
            var badgeContentHtml = rReason
                ? '<span class="pc-award-badge__label">❌ ' + esc(rejectText) + ':</span> <span class="pc-award-badge__reason">' + esc(rReason) + '</span>'
                : '<span class="pc-award-badge__label">❌ ' + esc(rejectText) + '</span>';
            awardsRowHtml = '<div class="pc-proof-album-card__awards-row pc-proof-album-card__awards-row--rejected"' +
                (mainClick ? ' onclick="event.stopPropagation(); ' + mainClick + '"' : '') +
                '>' +
                '<span class="pc-award-badge pc-award-badge--rejected" title="' + esc(chipLabel) + '">' +
                    badgeContentHtml +
                '</span>' +
                todayRewardBadges +
            '</div>';
        } else if (itemKarma > 0 || itemBust > 0 || boostBust > 0 || todayRewardBadges) {
            var kBadge = '';
            if (itemKarma > 0) {
                var kVal = '+' + (itemKarma % 1 === 0 ? itemKarma.toFixed(1) : itemKarma.toFixed(1));
                var kTitle = text('pcAwardBadgeLabel', 'Награда:') + ' ' + kVal;
                var kIcon = typeof window.karmaIconHtml === 'function'
                    ? window.karmaIconHtml('karma-yin-icon--inline')
                    : '<span class="rewards-icon-glyph">☯</span>';
                kBadge = '<span class="pc-award-badge pc-award-badge--karma" title="' + esc(kTitle) + '">' +
                    kIcon +
                    '<span class="pc-award-badge__value">' + esc(kVal) + '</span>' +
                '</span>';
            }
            var bBadge = '';
            if (boostBust > 0 && itemBust > 0) {
                var bTitle = text('pcTicketRewardTitle', 'Награда за тикет: +{amount} $BUST', { amount: itemBust }) +
                    ' | ' + text('pcBoostRewardBonusTitle', 'Бонус за доп. отчёт: +{amount} $BUST', { amount: boostBust });
                bBadge = '<button type="button" class="pc-award-badge pc-award-badge--bust" onclick="event.stopPropagation(); pcShowBoostBonusToast();" title="' + esc(bTitle) + '">' +
                    '<span class="pc-award-badge__value">$BUST ' + esc(itemBust) + ' +' + esc(boostBust) + '🎁</span>' +
                '</button>';
            } else if (boostBust > 0) {
                var bTitle = text('pcBoostRewardBonusTitle', 'Бонус за доп. отчёт: +{amount} $BUST', { amount: boostBust });
                bBadge = '<button type="button" class="pc-award-badge pc-award-badge--bust" onclick="event.stopPropagation(); pcShowBoostBonusToast();" title="' + esc(bTitle) + '">' +
                    '<span class="pc-award-badge__value">$BUST ' + esc(boostBust) + ' 🎁</span>' +
                '</button>';
            } else if (itemBust > 0) {
                var bTitle = text('pcTicketRewardTitle', 'Награда за тикет: +{amount} $BUST', { amount: itemBust });
                bBadge = '<span class="pc-award-badge pc-award-badge--bust" title="' + esc(bTitle) + '">' +
                    '<span class="pc-award-badge__value">$BUST ' + esc(itemBust) + '</span>' +
                '</span>';
            }
            awardsRowHtml = '<div class="pc-proof-album-card__awards-row"' +
                (mainClick ? ' onclick="event.stopPropagation(); ' + mainClick + '"' : '') +
                '>' + kBadge + bBadge + todayRewardBadges + '</div>';
        }

        var noteFoldHtml = '';
        if ((type === 'video' || type === 'report_note') && reportNote.length > NOTE_PREVIEW_LIMIT) {
            noteFoldHtml = '<div class="pc-note-fold" hidden><p>' + esc(reportNote) + '</p></div>' +
                '<button type="button" class="pc-note-fold-toggle" aria-expanded="false" onclick="event.stopPropagation(); pcToggleNoteFold(this)">' +
                    '<span class="pc-note-fold-label">' + esc(text('pcNoteFoldMore', 'Читать дальше')) + '</span>' +
                '</button>';
        }

        var topHtml = '<button type="button" class="pc-proof-album-card__main" onclick="event.stopPropagation(); ' + mainClick + '">' +
            '<span class="pc-proof-album-launch__icon pc-proof-album-launch__icon--' + esc(iconMod) + '" aria-hidden="true">' +
                iconSvg +
                subBadgeHtml +
            '</span>' +
            '<span class="pc-proof-album-card__info">' +
                '<strong>' + esc(title) + '</strong>' +
                '<small>' + esc(subtitle) + '</small>' +
            '</span>' +
            '<span class="pc-proof-album-card__chev" aria-hidden="true">›</span>' +
        '</button>';

        var bottomHtml = '';
        if (type !== 'play_review' && proofId > 0) {
            var verbText = text('pcProofOpenVerb', 'Открыть');
            var targetText = text('pcProofOpenTopicTail', 'в топике');
            bottomHtml = '<div class="pc-proof-album-card__divider" aria-hidden="true"></div>' +
                '<button type="button" class="pc-proof-album-card__topic-btn" onclick="event.stopPropagation(); openCheckinProofOriginal(' + proofId + ',0,event)">' +
                    ICONS.topic +
                    '<span class="pc-proof-album-card__topic-label">' +
                        '<span class="pc-proof-album-card__topic-verb">' + esc(verbText) + '</span> ' +
                        '<span class="pc-proof-album-card__topic-target">' + esc(targetText) + '</span>' +
                    '</span>' +
                '</button>';
        }

        return '<div class="pc-proof-album-card pc-proof-album-launch pc-proof-album-card--' + esc(iconMod) + '">' +
            topHtml +
            noteFoldHtml +
            awardsRowHtml +
            bottomHtml +
        '</div>';
    }

    var sessionReviewedItems = new Set();

    function isItemActionDone(item) {
        if (!item) return false;
        var type = String(item.kind || item.proofType || '');
        if (type === 'screenshots') type = 'screenshot';
        if (type === 'screenshot' || type === 'video' || type === 'report_note') {
            return true;
        }
        var feedbackId = Number(item.feedbackId || item.source_feedback_id || (item.feedback && item.feedback.id) || 0);
        if (feedbackId > 0 && sessionReviewedItems.has('fb:' + feedbackId)) {
            return true;
        }
        if (item.proofId > 0 && sessionReviewedItems.has('proof:' + item.proofId)) {
            return true;
        }
        return isProcessed(item);
    }

    function activityTimelineHtml(appId, items, opts) {
        opts = opts || {};
        var list = Array.isArray(items) ? items : [items];
        list = list.filter(Boolean);
        if (!list.length) return '';
        var stepOpts = Object.assign({}, opts, { reasons: opts.reasons || list });
        var stepsHtml = list.map(function (item, index) {
            var type = String(item && (item.kind || item.proofType) || '');
            if (type === 'screenshots') type = 'screenshot';
            if (!type && item && item.proofId > 0) type = 'screenshot';
            if (!type) type = 'screenshot';
            var isDone = isItemActionDone(item);
            var itemOpts = index === 0 ? stepOpts : Object.assign({}, stepOpts, { todayRewardBadgesHtml: '' });
            var cardHtml = activityCardHtml(appId, item, itemOpts);
            var nodeIcon = isDone
                ? '<svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
                : '';
            return '<div class="pc-activity-timeline-step pc-activity-timeline-step--' + esc(type) +
                (isDone ? ' is-completed' : ' is-pending') + '">' +
                '<span class="pc-activity-timeline-node" aria-hidden="true">' + nodeIcon + '</span>' +
                cardHtml +
            '</div>';
        }).join('');

        return '<div class="pc-contribution-cards pc-activity-timeline-group">' + stepsHtml + '</div>';
    }

    var _controlActivityAssessments = new Map();
    var _controlRowsByAppAndTester = new Map();

    function activitySignalMatrixHtml(assessment) {
        var signals = ['yesterday', 'skips', 'rhythm', 'profile'];
        return '<span class="pc-smart-bell__matrix" aria-hidden="true">' +
            signals.map(function (key) {
                return '<span class="pc-smart-bell__dot' +
                    (assessment && assessment[key] && assessment[key].risk ? ' is-lit' : '') +
                    '"></span>';
            }).join('') +
        '</span>';
    }

    function controlActivitySignalChipHtml(appId, row) {
        var safeAppId = Number(appId || 0);
        var safeTesterId = Number(row && (row.testerId || (row.tester && (row.tester.id || row.tester.tester_id))) || 0);
        var assessment = row.activityAssessment || calculateTesterControlActivityAssessment(row, projectById(safeAppId));
        row.activityAssessment = assessment;
        if (safeAppId > 0 && safeTesterId > 0) {
            var cacheKey = safeAppId + ':' + safeTesterId;
            _controlActivityAssessments.set(cacheKey, assessment);
            _controlRowsByAppAndTester.set(cacheKey, row);
        }

        var score = Math.max(0, Math.min(4, Number(assessment && assessment.riskScore || 0)));
        var factors = [];
        if (assessment) {
            if (assessment.yesterday && assessment.yesterday.risk) {
                factors.push(text('pcSignalFactorYesterday', 'вчера'));
            }
            if (assessment.skips && assessment.skips.risk) {
                factors.push(text('pcSignalFactorSkips', 'пропуски'));
            }
            if (assessment.rhythm && assessment.rhythm.risk) {
                factors.push(text('pcSignalFactorRhythm', 'ритм'));
            }
            if (assessment.profile && assessment.profile.risk) {
                factors.push(text('pcSignalFactorProfile', 'профиль'));
            }
        }

        var label = '';
        if (score === 0) {
            label = '<span class="pc-control-signal-chip__main">' + esc(text('pcSignalChipZero', 'В графике (всё стабильно)')) + '</span>';
        } else if (score === 1) {
            var f1 = factors[0] || '';
            label = '<span class="pc-control-signal-chip__main">' + esc(text('pcSignalChipOneMain', '1 сигнал')) + '</span> <span class="pc-control-signal-chip__detail">(' + esc(f1) + ')</span>';
        } else if (score === 2) {
            var f1 = factors[0] || '';
            var f2 = factors[1] || '';
            label = '<span class="pc-control-signal-chip__main">' + esc(text('pcSignalChipTwoMain', '2 сигнала')) + '</span> <span class="pc-control-signal-chip__detail">(' + esc(f1 + ' + ' + f2) + ')</span>';
        } else if (score === 3) {
            var f1 = factors[0] || '';
            var f2 = factors[1] || '';
            var f3 = factors[2] || '';
            label = '<span class="pc-control-signal-chip__main">' + esc(text('pcSignalChipThreeMain', '3 сигнала')) + '</span> <span class="pc-control-signal-chip__detail">(' + esc(f1 + ' + ' + f2 + ' + ' + f3) + ')</span>';
        } else {
            label = '<span class="pc-control-signal-chip__main">' + esc(text('pcSignalChipAllMain', '4 сигнала')) + '</span> <span class="pc-control-signal-chip__detail">(' + esc(text('pcSignalFactorAll', 'все факторы')) + ')</span>';
        }

        var arrowSvg = '<svg class="pc-contrib-stat-chip__arrow" viewBox="0 0 10 6" width="7" height="5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 1L5 5L9 1"/></svg>';
        var clickAttr = 'event.stopPropagation(); pcOpenTesterControlActivitySheet(' + safeAppId + ',' + safeTesterId + ')';
        var tooltip = text('pcSignalChipTooltip', 'Оценка активности тестера · Нажмите, чтобы открыть подробности');

        return '<button type="button" class="pc-contrib-stat-chip pc-control-signal-chip pc-control-signal-chip--' + score + '"' +
            ' onclick="' + clickAttr + '"' +
            ' title="' + esc(tooltip) + '">' +
            '<span class="pc-contrib-stat-chip__seg pc-control-signal-chip__label">' + label + '</span>' +
            arrowSvg +
        '</button>';
    }

    function smartBellIndicatorHtml(assessment) {
        return '<span class="pc-smart-bell__icon-wrap">' +
                '<svg class="pc-smart-bell__icon" viewBox="0 0 36 36" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">' +
                    '<path class="pc-smart-bell__waves" d="M8.3 9.1c-2.3 2.3-3.4 4.8-3.4 7.6m22.8-7.6c2.3 2.3 3.4 4.8 3.4 7.6"/>' +
                    '<path class="pc-smart-bell__body" d="M18 9.3c-4.6 0-7.3 3.4-7.3 8.2v6.1l-2.5 2h19.6l-2.5-2v-6.1c0-4.8-2.7-8.2-7.3-8.2Z"/>' +
                    '<path d="M18 9.2V6.7"/>' +
                    '<path d="M15.4 29.1c.4 1.5 1.2 2.3 2.6 2.3s2.2-.8 2.6-2.3"/>' +
                '</svg>' +
            '</span>' +
            activitySignalMatrixHtml(assessment) ;
    }

    function smartBellButtonHtml(appId, row) {
        var safeAppId = Number(appId || 0);
        var safeTesterId = Number(row && (row.testerId || (row.tester && (row.tester.id || row.tester.tester_id))) || 0);
        var assessment = row.activityAssessment || calculateTesterControlActivityAssessment(row, projectById(safeAppId));
        row.activityAssessment = assessment;
        if (safeAppId > 0 && safeTesterId > 0) {
            var cacheKey = safeAppId + ':' + safeTesterId;
            _controlActivityAssessments.set(cacheKey, assessment);
            _controlRowsByAppAndTester.set(cacheKey, row);
        }
        var score = Math.max(0, Math.min(4, Number(assessment && assessment.riskScore || 0)));
        var ariaLabel = text('pcActivityBellAria', 'Оценка активности: {count} из 4 сигналов', { count: score });

        return '<button type="button" class="pc-smart-bell-btn pc-smart-bell--' + score + '"' +
            ' onclick="event.stopPropagation(); pcRemindTester(' + safeAppId + ',' + safeTesterId + ', \'control\')"' +
            ' aria-label="' + esc(ariaLabel) + '"' +
            ' title="' + esc(ariaLabel) + '">' +
            smartBellIndicatorHtml(assessment) +
        '</button>';
    }

    function controlActionsHtml(appId, row, context) {
        var html = '';
        if (!row.received) {
            return smartBellButtonHtml(appId, row);
        }
        if (row.proofId <= 0 && row.feedbackId > 0 && !isProcessed(row)) {
            html += iconAct('process', '',
                'pcOpenFeedback(' + Number(appId) + ',' + Number(row.feedbackId) + ')',
                { title: text('pcProcessBtn', 'Process') });
        }
        return html;
    }

    function controlRowHtml(appId, row, context) {
        var meta = '';
        if (!row.received) {
            meta += controlActivitySignalChipHtml(appId, row);
        }
        var dayNum = Number(row && row.day || 0);
        var dayHtml = '';
        if (dayNum > 0) {
            // A camera is reserved for official control days; a regular daily
            // report stays neutral, matching the day chips in "My tests".
            var isControlReportDay = isControlDay(dayNum);
            var dayClass = 'pc-person__day ' +
                (isControlReportDay
                    ? 'pc-person__day--control is-control-accent'
                    : 'pc-person__day--regular is-regular');
            dayHtml = '<span class="' + dayClass + '">' +
                (isControlReportDay ? '<svg class="pc-person__day-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>' : '') +
                esc(text('testingControlCurrentDay', 'Day {day}', { day: dayNum })) +
            '</span>';
        }
        var typeLabel = row.received ? proofTypeLabel(row.proofType) : '';
        if (typeLabel) {
            meta += (meta ? ' ' : '') + '<span class="pc-tag pc-tag--' + esc(row.proofType) + '">' + esc(typeLabel) + '</span>';
        }
        var receipts = controlReminderStates.get(Number(appId));
        var receipt = receipts && (receipts.items || []).find(function(item) {
            return Number(item.tester_id) === Number(row.testerId) && Number(item.day) === dayNum;
        });
        if (!row.received && receipt && receipt.status !== 'ready' && receipt.status !== 'sent') {
            meta += '<span class="pc-reminder-receipt is-unavailable">' +
                esc(text(receipt.status === 'reserved' || receipt.status === 'uncertain' ? 'pcReminderUnconfirmed' : 'pcReminderUnavailable', 'Delivery unavailable')) + '</span>';
        }
        var manualReceiptText = formatManualReminderWhen(appId, row.testerId);
        if (!row.received && manualReceiptText) {
            meta += '<span class="pc-reminder-receipt is-manual-remind">🔔 ' +
                esc(manualReceiptText) +
            '</span>';
        } else if (!row.received && receipt && receipt.personal_dm_opened_at) {
            meta += '<span class="pc-reminder-receipt is-personal">' +
                esc(text('pcReminderPersonalOpenedAt', 'Personal DM opened in Telegram at {time}', { time: reminderTime(receipt.personal_dm_opened_at) })) +
            '</span>';
        }
        if (!row.received && window.SmartPing && typeof window.SmartPing.isTesterPinged === 'function' && window.SmartPing.isTesterPinged(appId, row.testerId)) {
            var pingTime = window.SmartPing.getTesterPingTime(appId, row.testerId);
            meta += '<span class="pc-reminder-receipt is-smart-ping">⚡ ' +
                esc(text('pcSmartPingSentBadge', 'Пинг отправлен {time}', { time: pingTime })) +
            '</span>';
        }
        var extraHtml = '';
        if (row.received && row.proofId > 0) {
            extraHtml = activityTimelineHtml(appId, [row]);
        }
        return personRowHtml({
            appId: appId,
            tester: row.tester,
            tone: row.received ? 'green' : 'sky',
            received: !!row.received,
            waiting: !row.received,
            metaHtml: meta,
            nameSuffixHtml: dayHtml,
            actionsHtml: controlActionsHtml(appId, row, context),
            extraHtml: extraHtml,
        });
    }

    /* ───────────────────────── control block rendering ─────────────────────── */

    function getTimePartsInTimezone(date, timeZone) {
        if (!date || !Number.isFinite(date.getTime())) return null;
        if (timeZone) {
            try {
                var dtf = new Intl.DateTimeFormat('en-GB', {
                    timeZone: timeZone,
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                });
                var parts = dtf.formatToParts(date);
                var hour = 0;
                var minute = 0;
                for (var i = 0; i < parts.length; i++) {
                    if (parts[i].type === 'hour') hour = parseInt(parts[i].value, 10);
                    if (parts[i].type === 'minute') minute = parseInt(parts[i].value, 10);
                }
                var timeStr = (hour < 10 ? '0' : '') + hour + ':' + (minute < 10 ? '0' : '') + minute;
                return {
                    hour: hour,
                    minute: minute,
                    timeStr: timeStr,
                    totalMinutes: hour * 60 + minute,
                };
            } catch (_) {}
        }
        var hours = date.getHours();
        var minutes = date.getMinutes();
        var str = (hours < 10 ? '0' : '') + hours + ':' + (minutes < 10 ? '0' : '') + minutes;
        return {
            hour: hours,
            minute: minutes,
            timeStr: str,
            totalMinutes: hours * 60 + minutes,
        };
    }

    function formatDeadlineTime(date, timeZone) {
        var parts = getTimePartsInTimezone(date, timeZone);
        return parts ? parts.timeStr : '';
    }

    function parseIsoTimestamp(raw) {
        if (!raw) return null;
        if (raw instanceof Date) return Number.isFinite(raw.getTime()) ? raw : null;
        var s = String(raw).trim();
        if (!s) return null;
        if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s)) {
            s = s.replace(' ', 'T');
        }
        var d = new Date(s);
        return Number.isFinite(d.getTime()) ? d : null;
    }

    function calculateTesterControlActivityAssessment(rowOrTester, project, options) {
        var opts = options || {};
        var row = (rowOrTester && typeof rowOrTester === 'object' && ('tester' in rowOrTester || 'testerId' in rowOrTester))
            ? rowOrTester
            : null;
        var directTester = row ? (row.tester || {}) : (rowOrTester || {});
        var appId = (project && project.id) || (row && row.appId) || opts.appId || 0;
        var proj = project || projectById(appId);
        var testerId = Number(directTester.tester_id || directTester.id || (row && row.testerId) || 0);
        var rosterTester = ((proj && proj.testers) || []).find(function (person) {
            return Number(person.tester_id || person.id || 0) === testerId;
        });
        var tester = Object.assign({}, rosterTester || {}, directTester);

        var currentDay = Number(
            (row && row.day)
            || tester.current_day
            || testerDayNumber(tester)
            || 0
        );

        var today = String(opts.today || actorTodayString(tester, row) || '').slice(0, 10);
        var yesterday = shiftDateString(today, -1);
        var now = opts.now ? new Date(opts.now) : new Date();
        var systemTz = (typeof getUserSystemTimezone === 'function' ? getUserSystemTimezone() : undefined)
            || (typeof Intl !== 'undefined' && Intl.DateTimeFormat ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined);
        var activityTimezone = opts.timeZone
            || (row && (row.actorTimezone || row.actor_timezone))
            || tester.actor_timezone
            || tester.timezone
            || systemTz
            || (proj && (proj.time_zone || proj.timezone || proj.author_timezone));

        // 1. Вчерашний день:
        // Был ли запуск приложения вчера.
        // Если вчера был пропуск — засчитываем как риск («Пропущен вчера»).
        // Если запуск был — всё отлично («Был запуск вчера»).
        var launchedYesterday = false;
        var timeline = (row && row.timeline) || tester.timeline || [];
        var yesterdayDay = currentDay - 1;

        if (currentDay <= 1) {
            // First day of testing: no yesterday exists for this test cycle.
            launchedYesterday = true;
        } else {
            var yesterdayTimelineEntry = null;
            if (Array.isArray(timeline)) {
                yesterdayTimelineEntry = timeline.find(function (t) {
                    return Number(t && t.day) === yesterdayDay;
                });
            }
            if (yesterdayTimelineEntry) {
                var yState = String(yesterdayTimelineEntry.state || '').toLowerCase();
                launchedYesterday = (yState === 'checked' || yState === 'checked_overtime' || yState === 'external_checked');
            } else if (tester.last_check_date) {
                launchedYesterday = (String(tester.last_check_date).slice(0, 10) === yesterday);
            } else if (tester.daily_timeline && typeof tester.daily_timeline === 'string') {
                var markerIdx = yesterdayDay - 1;
                if (markerIdx >= 0 && markerIdx < tester.daily_timeline.length) {
                    var marker = tester.daily_timeline.charAt(markerIdx);
                    launchedYesterday = (marker === '1' || marker === '2' || marker === '6');
                }
            }
        }

        var yesterdayRisk = !launchedYesterday;
        var yesterdayText = yesterdayRisk
            ? text('pcRiskYesterdayMissed', '⚠️ День не закрыт')
            : text('pcRiskYesterdayLaunched', '✓ Успешный запуск');

        // 2. История пропусков:
        // Сколько всего пропусков накопилось за всё время тестирования этого приложения.
        // Если 3 или больше — это риск («Накоплено X пропусков»). До 2 пропусков включительно — норма.
        var totalSkips = 0;
        if (tester.skips_count != null && !isNaN(Number(tester.skips_count))) {
            totalSkips = Math.max(0, Number(tester.skips_count));
        } else if (typeof countGrantSkips === 'function') {
            totalSkips = countGrantSkips(tester);
        } else if (tester.daily_timeline && typeof tester.daily_timeline === 'string') {
            totalSkips = (tester.daily_timeline.match(/[03]/g) || []).length;
        } else if (Array.isArray(timeline)) {
            totalSkips = timeline.filter(function (t) {
                var s = String(t && t.state || '').toLowerCase();
                return s === 'skipped' || s === 'skipped_overtime';
            }).length;
        }

        var skipsRisk = totalSkips >= 3;
        var skipsText = skipsRisk
            ? text('pcRiskSkipsExceeded', '⚠️ Накоплено: {count} (норма ≤ 3)', { count: totalSkips })
            : (totalSkips === 0
                ? text('pcRiskSkipsNormalZero', '✓ Нет пропусков (норма ≤ 3)')
                : text('pcRiskSkipsNormal', '✓ Накоплено: {count} (норма ≤ 3)', { count: totalSkips }));

        // 3. Ритм чекинов:
        // Привычное время активности тестера (часы и минуты последнего чекина),
        // переведённое в часовой пояс самого тестера.
        // Проецируем этот час на сегодняшний локальный день тестера:
        // - Если у тестера сейчас МЕНЬШЕ привычного времени: он ещё в графике дня -> Норма (risk: false).
        //   Даже если вчера был пропуск, с утра этот пункт не горит красным (нет двойного штрафа).
        // - Если у тестера сейчас БОЛЬШЕ привычного времени: привычный час активности прошёл -> Риск (risk: true).
        var lastCheckinRaw = (row && row.lastCheckinAt)
            || tester.last_checkin_at
            || tester.last_checked_at
            || null;

        if (!lastCheckinRaw && Array.isArray(timeline)) {
            for (var i = timeline.length - 1; i >= 0; i -= 1) {
                var tEntry = timeline[i];
                var tState = String(tEntry && tEntry.state || '').toLowerCase();
                if (tState === 'checked' || tState === 'checked_overtime' || tState === 'external_checked') {
                    if (tEntry.created_at) {
                        lastCheckinRaw = tEntry.created_at;
                        break;
                    }
                    if (tEntry.proof && tEntry.proof.created_at) {
                        lastCheckinRaw = tEntry.proof.created_at;
                        break;
                    }
                }
            }
        }

        var hasExplicitTime = lastCheckinRaw && /[T\s]\d{1,2}:\d{2}/.test(String(lastCheckinRaw));
        if (!hasExplicitTime && (tester.last_check_time || (row && row.lastCheckTime))) {
            var checkDatePart = String(tester.last_check_date || today).slice(0, 10);
            var checkTimePart = String(tester.last_check_time || (row && row.lastCheckTime));
            lastCheckinRaw = checkDatePart + 'T' + checkTimePart;
            hasExplicitTime = true;
        }

        var rhythmRisk = false;
        var habitualTimeStr = '19:00';
        var habitualTotalMinutes = 19 * 60;
        var rhythmExceeded = false;
        var nowParts = getTimePartsInTimezone(now, activityTimezone);

        if (lastCheckinRaw) {
            var lastDate = parseIsoTimestamp(lastCheckinRaw);
            if (lastDate && Number.isFinite(lastDate.getTime())) {
                var lastParts = getTimePartsInTimezone(lastDate, activityTimezone);
                if (lastParts) {
                    habitualTimeStr = lastParts.timeStr;
                    habitualTotalMinutes = lastParts.totalMinutes;
                }
            }
        }

        if (currentDay <= 1 && !lastCheckinRaw) {
            // First day of testing without previous checkin: no risk, calm default 19:00
            rhythmRisk = false;
            rhythmExceeded = false;
            habitualTimeStr = '19:00';
        } else {
            if (nowParts) {
                rhythmExceeded = (nowParts.totalMinutes > habitualTotalMinutes);
                rhythmRisk = rhythmExceeded;
            }
        }

        var rhythmText = rhythmRisk
            ? text('pcRiskRhythmExceeded', '🕒 Ориентир был в {time}', { time: habitualTimeStr })
            : text('pcRiskRhythmOnSchedule', '🕒 Ориентир сегодня: {time}', { time: habitualTimeStr });

        // 4. Профиль тестера:
        // Общая репутация на платформе: карма и надежность (reliability в %).
        // Если карма отрицательная ИЛИ надежность ниже 60% — это риск («Низкий рейтинг»).
        // Иначе — норма («Высокая надёжность»).
        var karma = (tester.karma != null && !isNaN(Number(tester.karma)))
            ? Number(tester.karma)
            : null;
        var karmaNegative = (karma !== null && karma < 0);

        var reliability = null;
        if (tester.reliability_index != null && !isNaN(Number(tester.reliability_index))) {
            reliability = Math.round(Number(tester.reliability_index));
        } else if (tester.reliability != null && !isNaN(Number(tester.reliability))) {
            reliability = Math.round(Number(tester.reliability));
        } else if (tester.total_expected_checkins != null && Number(tester.total_expected_checkins) > 0) {
            reliability = Math.round((Number(tester.total_actual_checkins || 0) / Number(tester.total_expected_checkins)) * 100);
        }

        var lowReliability = false;
        if (reliability !== null) {
            lowReliability = (reliability < 60);
        } else if (tester.reliability_status === 'bad') {
            lowReliability = true;
        }

        var profileRisk = karmaNegative || lowReliability;
        var profileText = profileRisk
            ? text('pcRiskProfileLow', 'Низкий рейтинг')
            : text('pcRiskProfileHigh', 'Высокая надёжность');

        // Total risk factors (0 to 4)
        var riskScore = (yesterdayRisk ? 1 : 0)
            + (skipsRisk ? 1 : 0)
            + (rhythmRisk ? 1 : 0)
            + (profileRisk ? 1 : 0);

        var shouldRemind = riskScore > 0;

        return {
            riskScore: riskScore,
            shouldRemind: shouldRemind,
            recommendReminder: shouldRemind,
            recommendation: shouldRemind ? 'yes' : 'no',
            recommendationText: shouldRemind
                ? text('pcRiskRemindYes', 'Рекомендуется напомнить')
                : text('pcRiskRemindNo', 'В графике, напоминание не требуется'),
            yesterday: {
                risk: yesterdayRisk,
                status: yesterdayRisk ? 'risk' : 'normal',
                launched: launchedYesterday,
                text: yesterdayText,
            },
            skips: {
                risk: skipsRisk,
                status: skipsRisk ? 'risk' : 'normal',
                count: totalSkips,
                text: skipsText,
            },
            rhythm: {
                risk: rhythmRisk,
                status: rhythmRisk ? 'risk' : 'normal',
                habitualTime: habitualTimeStr,
                deadlineTime: habitualTimeStr,
                exceeded: rhythmExceeded,
                text: rhythmText,
            },
            profile: {
                risk: profileRisk,
                status: profileRisk ? 'risk' : 'normal',
                karma: karma,
                reliability: reliability,
                karmaNegative: karmaNegative,
                lowReliability: lowReliability,
                text: profileText,
            },
        };
    }

    function fallbackControlRows(project) {
        if (!project || project.status === 'pending_completion' || project.app_status === 'pending_completion') {
            return [];
        }
        return (project.testers || []).filter(function (tester) {
            if (tester.is_left_soft || tester.is_guest_tester || tester.is_external) return false;
            return isControlDay(Number(tester.testing_days || 0));
        }).map(function (tester) {
            var today = actorTodayString(tester);
            var row = {
                progressId: Number(tester.progress_id || 0),
                testerId: Number(tester.tester_id || 0),
                tester: tester,
                day: Number(tester.testing_days || 0),
                device: tester.device || null,
                received: tester.last_check_date === today,
                proofId: 0,
                proofType: '',
                createdAt: '',
                imageCount: 0,
                feedbackId: 0,
                feedbackStatus: '',
                slots: [],
            };
            if (!row.received) {
                var assessment = calculateTesterControlActivityAssessment(row, project);
                row.activityAssessment = assessment;
                row.activity_assessment = assessment;
                if (row.tester) {
                    row.tester.activityAssessment = assessment;
                    row.tester.activity_assessment = assessment;
                }
            }
            return row;
        });
    }

    function controlSectionHtml(project, rows, context, entry) {
        if (!rows.length) return '';
        var done = rows.filter(function (row) { return row.received; }).length;
        var rewardChip = context.rewardsLeft > 0
            ? '<button type="button" class="pc-reward-chip" onclick="event.stopPropagation(); openKarmaDistribution(' +
                Number(project.id) + ');">' +
                (typeof window.withKarmaIcon === 'function'
                    ? window.withKarmaIcon(esc(text('karmaRewards', 'Rewards: {count}', { count: context.rewardsLeft })))
                    : esc(text('karmaRewards', 'Rewards: {count}', { count: context.rewardsLeft }))) +
              '</button>'
            : '';
        var ringHtml = typeof window.buildProjectDailyProgressRingHtml === 'function'
            ? window.buildProjectDailyProgressRingHtml(project)
            : '';
        return '<section class="pc-control' + (entry && entry.loading ? ' is-hydrating' : '') + '">' +
            '<header class="pc-control__head">' +
                '<span class="pc-control__mark" aria-hidden="true">🛡</span>' +
                '<span class="pc-control__titles">' +
                    '<span class="pc-control__title">' + esc(text('pcControlTitle', 'Control day today')) + '</span>' +
                    '<span class="pc-control__sub' + (done >= rows.length ? ' is-complete' : '') + '">' +
                        esc(text('pcControlReportsSubtitle', '{done} of {total} reports', { done: done, total: rows.length })) +
                    '</span>' +
                '</span>' +
                rewardChip +
                ringHtml +
            '</header>' +
            '<ul class="pc-control__rows">' +
                rows.map(function (row) { return controlRowHtml(project.id, row, context); }).join('') +
            '</ul>' +
        '</section>';
    }

    /* ────────────────────── other reports today rendering ──────────────────── */

    function gridCardHtml(appId, row) {
        var slot = row.slots[0];
        var typeLabel = proofTypeLabel(row.proofType);
        var extra = Math.max(0, Number(row.imageCount || 0) - 1);
        var media = slot ? slotHtml(appId, slot, extra) : emptySlotHtml();
        var stamp = timeLabel(row.createdAt);
        return '<article class="pc-grid-card">' +
            '<div class="pc-grid-card__media">' + media +
                (typeLabel ? '<span class="pc-tag pc-tag--' + esc(row.proofType) + ' pc-tag--overlay">' + esc(typeLabel) + '</span>' : '') +
            '</div>' +
            '<div class="pc-grid-card__meta">' +
                '<span class="pc-grid-card__name notranslate">' + esc(handleOf(row.tester)) + '</span>' +
                (stamp ? '<span class="pc-grid-card__time">' + esc(stamp) + '</span>' : '') +
            '</div>' +
        '</article>';
    }

    function othersSectionHtml(project, entry) {
        var rows = (entry && entry.others) || [];
        if (!rows.length) return '';
        var expanded = expandedOthers.has(Number(project.id));
        return '<section class="pc-others' + (expanded ? ' is-open' : '') + '">' +
            '<button type="button" class="pc-others__head" onclick="event.stopPropagation(); pcToggleOthers(' + Number(project.id) + ')">' +
                '<span class="pc-others__mark" aria-hidden="true">🗂</span>' +
                '<span class="pc-others__titles">' +
                    '<span class="pc-others__title">' + esc(text('pcOthersTitle', 'Other reports today')) + ' · ' + rows.length + '</span>' +
                    '<span class="pc-others__sub">' + esc(text('pcOthersSubtitle', 'Extra reports from today')) + '</span>' +
                '</span>' +
                '<span class="pc-others__toggle">' + esc(expanded ? text('pcOthersHide', 'Hide') : text('pcOthersShow', 'Show')) + '</span>' +
            '</button>' +
            '<div class="pc-others__body">' +
                '<div class="pc-others__grid">' + rows.map(function (row) { return gridCardHtml(project.id, row); }).join('') + '</div>' +
                '<button type="button" class="pc-others__deep" onclick="event.stopPropagation(); openTestingControl(' + Number(project.id) + ', { archived: false });">' +
                    esc(text('pcOpenTestingControl', 'Open Testing Control')) + '<span class="pc-others__deep-arrow" aria-hidden="true">→</span>' +
                '</button>' +
            '</div>' +
        '</section>';
    }

    /* ────────────────── activity block: contribution / attention ──────────── */

    // Same source order as the roster day badge in ui-projects.js:
    // exchange_state.left.metrics.testing_days → tester.testing_days → start_date.
    var TESTING_CYCLE_DAYS = 14;
    var SAFE_BREAK_MS = 24 * 60 * 60 * 1000;
    var attentionSafeBreakTimerIv = 0;

    function testerDayNumber(tester) {
        var exchange = tester && tester.exchange_state && Number(tester.exchange_state.version || 0) >= 1
            ? tester.exchange_state
            : null;
        var metrics = exchange && exchange.left && exchange.left.metrics || null;
        if (metrics && Number(metrics.testing_days || 0) > 0) {
            return Number(metrics.testing_days);
        }
        var day = Number(tester && tester.testing_days || 0);
        if (day > 0) return day;
        if (tester && tester.start_date && typeof getUserTestingDay === 'function') {
            return Number(getUserTestingDay(tester.start_date, tester.testing_days) || 0);
        }
        return 0;
    }

    function testerDaysRemaining(tester) {
        return Math.max(0, TESTING_CYCLE_DAYS - testerDayNumber(tester));
    }

    function isNeverOpenedTester(tester) {
        if (!tester) return false;
        if (String(tester.last_check_date || '').trim()) return false;
        var checkins = Number(tester.checkins_count);
        if (Number.isFinite(checkins) && checkins > 0) return false;
        return true;
    }

    function parseJoinTimestampMs(tester) {
        var raw = tester && (tester.created_at || tester.progress_created_at || tester.joined_at);
        if (raw) {
            var parsed = Date.parse(raw);
            if (Number.isFinite(parsed)) return parsed;
        }
        var start = String(tester && tester.start_date || '').trim().slice(0, 10);
        if (!start) return 0;
        var local = new Date(start + 'T00:00:00');
        return Number.isFinite(local.getTime()) ? local.getTime() : 0;
    }

    function safeBreakUntilMs(tester) {
        var join = parseJoinTimestampMs(tester);
        return join > 0 ? join + SAFE_BREAK_MS : 0;
    }

    function neverOpenedPhase(tester, untilMs, day) {
        var until = Number(untilMs || 0) || safeBreakUntilMs(tester);
        if (until > Date.now()) return 'safe';
        var n = Number(day || testerDayNumber(tester) || 0);
        if (n >= 4) return 'critical';
        return 'wait';
    }

    function formatSafeBreakCountdown(msLeft) {
        var totalMin = Math.max(0, Math.ceil(Number(msLeft || 0) / 60000));
        var hours = Math.floor(totalMin / 60);
        var minutes = totalMin % 60;
        if (hours > 0) {
            return text('pcAttentionSafeBreakTimeHm', hours + 'ч ' + minutes + 'м', {
                hours: hours,
                minutes: minutes,
            });
        }
        return text('pcAttentionSafeBreakTimeM', minutes + 'м', { minutes: minutes });
    }

    function attentionSafeBreakTimerLabel(untilMs) {
        var left = Number(untilMs || 0) - Date.now();
        if (left <= 0) return text('pcAttentionSafeBreakEnded', 'Окно разрыва без штрафа истекло');
        return text('pcAttentionSafeBreakTimer', '⏳ Разрыв связи без штрафа: ещё {time}', {
            time: formatSafeBreakCountdown(left),
        });
    }

    function refreshAttentionSafeBreakTimers() {
        var nodes = document.querySelectorAll('[data-safe-break-until]');
        if (!nodes.length) return;
        var expiredAppIds = {};
        Array.prototype.forEach.call(nodes, function (el) {
            var until = Number(el.getAttribute('data-safe-break-until') || 0);
            if (!until) return;
            if (until <= Date.now()) {
                var root = el.closest ? el.closest('[id^="pc-today-"]') : null;
                var rawId = root && String(root.id || '').replace('pc-today-', '');
                var appId = Number(rawId || 0);
                if (appId > 0) expiredAppIds[appId] = true;
                return;
            }
            el.textContent = attentionSafeBreakTimerLabel(until);
        });
        Object.keys(expiredAppIds).forEach(function (appId) {
            refreshActivityWorkspace(Number(appId));
        });
    }

    function ensureAttentionSafeBreakTimerTick() {
        if (attentionSafeBreakTimerIv) return;
        attentionSafeBreakTimerIv = setInterval(refreshAttentionSafeBreakTimers, 30000);
    }

    function daysSince(date) {
        if (!date || !Number.isFinite(date.getTime())) return null;
        var today = new Date();
        today.setHours(0, 0, 0, 0);
        var then = new Date(date.getTime());
        then.setHours(0, 0, 0, 0);
        return Math.round((today.getTime() - then.getTime()) / 86400000);
    }

    function dossierUsername(tester) {
        return String(tester && tester.username || '').trim().replace(/^@+/, '');
    }

    function isValuableRow(row) {
        var type = String(row && row.proofType || '');
        if (FEEDBACK_PROOF_TYPES.indexOf(type) !== -1) return true;
        if (type !== 'screenshot') return false;
        if (row.hasVideo) return true;
        if (String(row.note || '').trim()) return true;
        return Number(row.imageCount || 0) >= FULL_SCREENSHOT_COUNT;
    }

    function controlRowStaysInReports(row) {
        if (!row) return false;
        if (!row.received) return true;
        if (row.hasVideo) return false;
        return !(String(row.proofType || '') === 'screenshot' && Number(row.imageCount || 0) >= FULL_SCREENSHOT_COUNT);
    }

    function regularScreenshotRow(row) {
        if (!row || !row.received || row.hasVideo) return false;
        if (String(row.proofType || '') !== 'screenshot') return false;
        var count = Number(row.imageCount || 0);
        return count >= 1 && count < FULL_SCREENSHOT_COUNT;
    }

    function plainScreenshotRow(row) {
        return regularScreenshotRow(row) && !String(row.note || '').trim();
    }

    function distinctTesterCount(rows, predicate) {
        var seen = {};
        var count = 0;
        (rows || []).forEach(function (row) {
            if (predicate && !predicate(row)) return;
            var testerId = Number(row && row.testerId || 0);
            if (testerId <= 0 || seen[testerId]) return;
            seen[testerId] = true;
            count += 1;
        });
        return count;
    }

    function shortScreenshotReportCount(rows) {
        var seen = {};
        var count = 0;
        (rows || []).forEach(function (row) {
            if (!regularScreenshotRow(row)) return;
            var proofId = Number(row.proofId || 0);
            var key = proofId > 0 ? ('p' + proofId) : ('t' + Number(row.testerId || 0));
            if (seen[key]) return;
            seen[key] = true;
            count += 1;
        });
        return count;
    }

    function isTodaysContribution(row) {
        var raw = String(row.contributionCreatedAt || row.createdAt || '').trim();
        if (!raw) return true; // Legacy rows already selected by today's API.
        if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw === todayString();
        var date = new Date(raw);
        if (!Number.isFinite(date.getTime())) return false;
        // Use the owner's UI calendar, not the UTC prefix of the timestamp.
        var day = date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
        return day === todayString();
    }

    function collectContribution(control, others, project) {
        var byTester = {};
        var order = [];
        (control || []).concat(others || []).forEach(function (row) {
            if (!isValuableRow(row) || !isTodaysContribution(row)) return;
            var testerId = Number(row.testerId || 0);
            if (testerId <= 0) return;
            if (!byTester[testerId]) {
                var rosterTester = null;
                if (project && Array.isArray(project.testers)) {
                    rosterTester = project.testers.find(function (t) {
                        return Number(t && (t.tester_id || t.id) || 0) === testerId;
                    });
                }
                var cachedProfile = (typeof _dossierProfilesCache !== 'undefined' && _dossierProfilesCache && _dossierProfilesCache[String(testerId)]) || null;
                var testerObj = Object.assign({}, cachedProfile || {}, rosterTester || {}, row.tester || {});
                byTester[testerId] = {
                    testerId: testerId,
                    tester: testerObj,
                    progressId: Number(row.progressId || 0),
                    screenshotCount: 0,
                    screenshotSeriesCount: 0,
                    screenshotRow: null,
                    video: null,
                    reportNote: null,
                    bug: null,
                    idea: null,
                    play_review: null,
                    latestCreatedAt: row.createdAt || (row.tester && row.tester.last_check_date) || (rosterTester && rosterTester.last_check_date) || '',
                };
                order.push(testerId);
            }
            var item = byTester[testerId];
            if (row.createdAt) {
                if (!item.latestCreatedAt || new Date(row.createdAt) > new Date(item.latestCreatedAt)) {
                    item.latestCreatedAt = row.createdAt;
                }
            } else if (row.tester && row.tester.last_check_date) {
                if (!item.latestCreatedAt || new Date(row.tester.last_check_date) > new Date(item.latestCreatedAt)) {
                    item.latestCreatedAt = row.tester.last_check_date;
                }
            }
            if (row.proofType === 'screenshot') {
                var shotCount = Number(row.imageCount || 0);
                var shotNote = String(row.note || '').trim();
                if (shotCount >= FULL_SCREENSHOT_COUNT) {
                    item.screenshotSeriesCount = (item.screenshotSeriesCount || 0) + 1;
                }
                if (Number(row.screenshotSeriesCount || 0) > 0) {
                    item.screenshotSeriesCount = Math.max(item.screenshotSeriesCount || 0, Number(row.screenshotSeriesCount));
                }
                if (shotCount > item.screenshotCount) {
                    item.screenshotCount = shotCount;
                    item.screenshotRow = row;
                }
                if (row.hasVideo && !item.video) item.video = row;
                if (shotNote && !row.hasVideo && !item.reportNote) item.reportNote = row;
            }
            if (row.proofType === 'bug' && !item.bug) item.bug = row;
            if (row.proofType === 'idea' && !item.idea) item.idea = row;
            if (row.proofType === 'play_review' && !item.play_review) item.play_review = row;
        });
        // Rewards describe an existing contribution. Processing an older report
        // or issuing general thanks must never manufacture a new contributor.
        return order.map(function (testerId) {
            var item = byTester[testerId];
            var reasons = [];
            if (item.screenshotCount >= FULL_SCREENSHOT_COUNT && item.screenshotRow) {
                reasons.push({
                    kind: 'screenshots',
                    label: contributionScreenshotsLabel(item.screenshotCount),
                    proofId: item.screenshotRow.proofId,
                    note: item.screenshotRow.note || '',
                    progressId: item.screenshotRow.progressId,
                    imageCount: item.screenshotCount,
                    feedbackId: 0,
                    boostBust: Number(item.screenshotRow.boostBust || 0),
                    rejectionReason: '',
                });
            }
            if (item.video) {
                reasons.push({
                    kind: 'video',
                    label: text('pcContributionVideo', 'Video report'),
                    proofId: item.video.proofId,
                    note: item.video.note || '',
                    progressId: item.video.progressId,
                    imageCount: Number(item.video.imageCount || 0),
                    hasVideo: true,
                    feedbackId: 0,
                    boostBust: Number(item.video.boostBust || 0),
                    rejectionReason: '',
                });
            }
            if (item.reportNote && (!item.video || Number(item.reportNote.proofId) !== Number(item.video.proofId))) {
                reasons.push({
                    kind: 'report_note',
                    label: text('pcContributionNote', 'Screenshot report with a comment'),
                    proofId: item.reportNote.proofId,
                    note: item.reportNote.note || '',
                    progressId: item.reportNote.progressId,
                    imageCount: Number(item.reportNote.imageCount || 0),
                    feedbackId: 0,
                    boostBust: Number(item.reportNote.boostBust || 0),
                    rejectionReason: '',
                });
            }
            if (item.bug) {
                reasons.push({
                    kind: 'bug',
                    label: item.bug.feedbackTitle
                        ? (text('pcProofBug', 'Bug') + ' · ' + item.bug.feedbackTitle)
                        : text('pcProofBug', 'Bug'),
                    proofId: item.bug.proofId,
                    feedbackId: item.bug.feedbackId,
                    feedbackStatus: item.bug.feedbackStatus,
                    feedbackText: item.bug.feedbackText || item.bug.feedbackTitle || '',
                    hasMedia: Boolean(item.bug.hasMedia || Number(item.bug.imageCount || 0) > 0),
                    imageCount: Number(item.bug.imageCount || 0),
                    rewardBust: Number(item.bug.rewardBust || 0),
                    rewardKarma: Number(item.bug.rewardKarma || 0),
                    boostBust: Number(item.bug.boostBust || 0),
                    rejectionReason: item.bug.rejectionReason || item.bug.rejection_reason || item.bug.reject_reason || resolveCachedFeedbackRejection(item.bug.feedbackId) || '',
                });
            }
            if (item.idea) {
                reasons.push({
                    kind: 'idea',
                    label: text('pcContributionIdea', 'Recommendation'),
                    proofId: item.idea.proofId,
                    feedbackId: item.idea.feedbackId,
                    feedbackStatus: item.idea.feedbackStatus,
                    feedbackText: item.idea.feedbackText || item.idea.feedbackTitle || '',
                    hasMedia: Boolean(item.idea.hasMedia || Number(item.idea.imageCount || 0) > 0),
                    imageCount: Number(item.idea.imageCount || 0),
                    rewardBust: Number(item.idea.rewardBust || 0),
                    rewardKarma: Number(item.idea.rewardKarma || 0),
                    boostBust: Number(item.idea.boostBust || 0),
                    rejectionReason: item.idea.rejectionReason || item.idea.rejection_reason || item.idea.reject_reason || resolveCachedFeedbackRejection(item.idea.feedbackId) || '',
                });
            }
            if (item.play_review) {
                reasons.push({
                    kind: 'play_review',
                    label: text('pcProofReview', 'Review'),
                    proofId: item.play_review.proofId,
                    feedbackId: item.play_review.feedbackId,
                    feedbackStatus: item.play_review.feedbackStatus,
                    feedbackText: item.play_review.feedbackText || item.play_review.feedbackTitle || '',
                    hasMedia: Boolean(item.play_review.hasMedia || Number(item.play_review.imageCount || 0) > 0),
                    imageCount: Number(item.play_review.imageCount || 0),
                    rewardBust: Number(item.play_review.rewardBust || 0),
                    rewardKarma: Number(item.play_review.rewardKarma || 0),
                    boostBust: Number(item.play_review.boostBust || 0),
                    rejectionReason: item.play_review.rejectionReason || item.play_review.rejection_reason || item.play_review.reject_reason || resolveCachedFeedbackRejection(item.play_review.feedbackId) || '',
                });
            }
            item.reasons = reasons;
            return item;
        });
    }

    function formatContributionTimeAgo(dateStr) {
        if (!dateStr) return '';
        var eventDate = new Date(dateStr);
        if (isNaN(eventDate.getTime())) return '';
        var diffMs = Date.now() - eventDate.getTime();
        var minutes = Math.max(0, Math.floor(diffMs / 60000));
        if (minutes < 1) return text('timeJustNow', 'сейчас');
        if (minutes < 60) return text('timeMinAgo', '{count}м').replace('{count}', minutes);
        var hours = Math.floor(minutes / 60);
        if (hours < 24) return text('timeHourAgo', '{count}ч').replace('{count}', hours);
        var days = Math.floor(hours / 24);
        return text('timeDayAgo', '{count}д').replace('{count}', days);
    }

    function attentionPriority(item) {
        var reasons = item && item.reasons || [];
        var hasActionable = reasons.some(function (r) {
            if (r.code === 'not_opened' || r.code === 'skips') return true;
            if (r.code === 'missed_control') {
                return !r.proofRequested || r.proofReceived;
            }
            return false;
        });
        if (hasActionable) return 1;

        var hasPendingCatchup = reasons.some(function (r) {
            return r.code === 'missed_control' && r.proofRequested && !r.proofReceived;
        });
        if (hasPendingCatchup) return 2;

        return 3;
    }

    function collectAttention(project) {
        var isBuffer = project && (project.status === 'pending_completion' || project.app_status === 'pending_completion');
        var items = [];
        var hasRealIssue = false;

        (project && project.testers || []).forEach(function (tester) {
            if (!tester || tester.is_left_soft || tester.is_guest_tester || tester.is_external) return;
            var reasons = [];
            var neverOpened = isNeverOpenedTester(tester);

            // Exclusive primary: until the first successful open/check-in,
            // no missed-control or catch-up status is allowed to coexist.
            if (neverOpened && !isBuffer) {
                var openedDay = Math.max(1, testerDayNumber(tester));
                var safeUntil = safeBreakUntilMs(tester);
                reasons.push({
                    code: 'not_opened',
                    label: text('pcAttentionNotOpenedTitle', 'Ещё не открывал приложение'),
                    days: openedDay,
                    phase: neverOpenedPhase(tester, safeUntil, openedDay),
                    safeBreakUntil: safeUntil,
                });
                hasRealIssue = true;
            } else {
                collectCatchupAttentionReasons(project, tester).forEach(function (reason) {
                    reasons.push(reason);
                    hasRealIssue = true;
                });

                var metrics = tester.exchange_state && Number(tester.exchange_state.version || 0) >= 1
                    && tester.exchange_state.left && tester.exchange_state.left.metrics;
                var skips = Number(metrics && metrics.consecutive_skips != null ? metrics.consecutive_skips
                    : tester.consecutive_skips != null ? tester.consecutive_skips
                    : (typeof calculateConsecutiveSkips === 'function' ? calculateConsecutiveSkips(tester) : 0)) || 0;

                var joinType = String(tester.join_type || '').toLowerCase();
                var isDebt = (joinType === 'mutual' || joinType === 'prelaunch') && !!tester.is_mutual_debt;
                var isDirectInvite = !isBuffer && (joinType === 'invite' || joinType === 'direct' || !joinType)
                    && !tester.reciprocal_app_id;

                // Scenario a: Debt with skip (is_mutual_debt + skips >= 1)
                // Stable debt testers (skips == 0) DO NOT enter Attention.
                if (isDebt) {
                    if (skips >= 1) {
                        reasons.push({
                            code: 'debt',
                            label: text('pcAttentionDebtTitle', '⚖️ Партнёр завершил свой проект'),
                            skips: skips,
                        });
                        hasRealIssue = true;
                    }
                } else if (isDirectInvite) {
                    // Scenario d: Direct invite with skip (direct_invite + skips >= 1)
                    // Stable direct invite testers (skips == 0) DO NOT enter Attention.
                    if (skips >= 1) {
                        reasons.push({
                            code: 'direct_invite',
                            label: text('pcAttentionDirectTitle', '🔗 Вход по прямой ссылке'),
                            skips: skips,
                        });
                        hasRealIssue = true;
                    }
                } else {
                    // A regular mutual tester needs 3 closed consecutive skips.
                    // Today's control-day badge alone must not lower this threshold.
                    if (!isBuffer && skips >= 3) {
                        reasons.push({
                            code: 'skips',
                            label: skipsLabel(skips),
                            skips: skips,
                        });
                        hasRealIssue = true;
                    }
                }
            }

            if (!reasons.length) return;

            items.push({
                tester: tester,
                testerId: Number(tester.tester_id || 0),
                reasons: reasons,
            });
        });

        if (window.ProjectActivityAttention) {
            return window.ProjectActivityAttention.augment(project, items, {
                lang: typeof lang !== 'undefined' && lang === 'ru' ? 'ru' : 'en',
            });
        }

        // Compatibility fallback when the attention helper is unavailable.
        if (!hasRealIssue) {
            return [];
        }

        // Sorting priority:
        // 1) Actionable issues for owner (skips, not_opened, unrequested or proof-received missed_control)
        // 2) Pending tester catch-up (missed_control requested & awaiting proof)
        // 3) Preventive states (direct_invite, debt)
        items.sort(function (left, right) {
            return attentionPriority(left) - attentionPriority(right);
        });
        return items;
    }

    function controlProofLabel(row) {
        if (!row || !row.received) return text('pcControlPending', 'Pending');
        if (row.proofType === 'screenshot') return text('testingControlProofScreenshot', 'Screenshot');
        return proofTypeLabel(row.proofType) || text('pcControlReceivedMark', 'Received');
    }

    function emptySheetHtml(message) {
        return '<div class="pc-activity-empty">' + esc(message) + '</div>';
    }

    function contributionPriority(item, context) {
        var reasons = item && item.reasons || [];
        var hasUnprocessed = reasons.some(function (r) {
            return r.feedbackId > 0 && !isProcessed(r);
        });
        if (hasUnprocessed) return 1;

        var isRewarded = context && context.rewardedTodayTesterIds && context.rewardedTodayTesterIds.indexOf(Number(item.testerId)) !== -1;
        var hasFeedback = reasons.some(function (r) { return r.feedbackId > 0; });
        var allFeedbackProcessed = hasFeedback && reasons.every(function (r) {
            return r.feedbackId > 0 ? isProcessed(r) : true;
        });

        if (isRewarded || allFeedbackProcessed) return 3;
        return 2;
    }

    var SPARKLE_MODES = ['is-mode-orbit', 'is-mode-reverse', 'is-mode-figure8', 'is-mode-spiral'];
    var karmaSparkleTimers = new Map();

    function stopKarmaSparkle(appId) {
        var safeAppId = Number(appId || 0);
        if (safeAppId > 0) {
            var timer = karmaSparkleTimers.get(safeAppId);
            if (timer) {
                clearTimeout(timer);
                karmaSparkleTimers.delete(safeAppId);
            }
            var root = document.getElementById('pc-today-' + safeAppId);
            if (root) {
                root.querySelectorAll('.pc-reward-accent-btn__orbit').forEach(function (el) { el.remove(); });
            }
        } else {
            karmaSparkleTimers.forEach(function (t) { clearTimeout(t); });
            karmaSparkleTimers.clear();
            document.querySelectorAll('.pc-reward-accent-btn__orbit').forEach(function (el) { el.remove(); });
        }
    }

    function scheduleNextKarmaSparkle(appId, delayMs) {
        var safeAppId = Number(appId || 0);
        if (!safeAppId || prefersReducedMotion()) return;
        var existingTimer = karmaSparkleTimers.get(safeAppId);
        if (existingTimer) {
            clearTimeout(existingTimer);
            karmaSparkleTimers.delete(safeAppId);
        }
        var delay = typeof delayMs === 'number' ? delayMs : (2500 + Math.floor(Math.random() * 1500));
        var timer = setTimeout(function () {
            karmaSparkleTimers.delete(safeAppId);
            launchKarmaSparkle(safeAppId);
        }, delay);
        karmaSparkleTimers.set(safeAppId, timer);
    }

    function launchKarmaSparkle(appId) {
        var safeAppId = Number(appId || 0);
        if (!safeAppId || prefersReducedMotion()) return;
        var root = document.getElementById('pc-today-' + safeAppId);
        if (!root) return;

        var shell = root.querySelector('.pc-activity');
        var folderBody = shell && shell.querySelector('.pc-activity__folder-body');
        var activeFilter = folderBody ? folderBody.getAttribute('data-active-filter') : '';
        if (activeFilter && activeFilter !== 'contribution') {
            stopKarmaSparkle(safeAppId);
            return;
        }

        var list = root.querySelector('.pc-act-list');
        if (!list) return;
        var buttons = Array.from(list.querySelectorAll('.pc-reward-accent-btn:not(.is-tester-rewarded-today)'));
        if (!buttons.length) {
            stopKarmaSparkle(safeAppId);
            return;
        }

        root.querySelectorAll('.pc-reward-accent-btn__orbit').forEach(function (el) { el.remove(); });

        var targetBtn = buttons[Math.floor(Math.random() * buttons.length)];
        var chosenMode = SPARKLE_MODES[Math.floor(Math.random() * SPARKLE_MODES.length)];
        var durationSec = (3.4 + Math.random() * 0.8).toFixed(2);
        var tiltDeg = (Math.floor(Math.random() * 48) - 24) + 'deg';

        var orbit = document.createElement('span');
        orbit.className = 'pc-reward-accent-btn__orbit';
        orbit.setAttribute('aria-hidden', 'true');
        orbit.style.setProperty('--orbit-tilt', tiltDeg);

        var sparkle = document.createElement('span');
        sparkle.className = 'pc-reward-accent-btn__sparkle ' + chosenMode;
        sparkle.style.animationDuration = durationSec + 's';

        var star = document.createElement('span');
        star.className = 'pc-sparkle-glyph pc-sparkle-glyph--star';
        star.setAttribute('aria-hidden', 'true');
        star.textContent = '✦';

        var plus = document.createElement('span');
        plus.className = 'pc-sparkle-glyph pc-sparkle-glyph--plus';
        plus.setAttribute('aria-hidden', 'true');
        plus.textContent = '+';

        sparkle.appendChild(star);
        sparkle.appendChild(plus);
        orbit.appendChild(sparkle);

        var handled = false;
        function onComplete() {
            if (handled) return;
            handled = true;
            orbit.remove();
            scheduleNextKarmaSparkle(safeAppId);
        }

        sparkle.addEventListener('animationend', function (e) {
            if (e.target === sparkle) onComplete();
        });

        setTimeout(onComplete, (parseFloat(durationSec) * 1000) + 1200);

        targetBtn.appendChild(orbit);
    }

    function initKarmaSparkleCycle(appId) {
        var safeAppId = Number(appId || 0);
        if (!safeAppId || prefersReducedMotion()) return;
        var root = document.getElementById('pc-today-' + safeAppId);
        if (!root) return;
        var existingSparkle = root.querySelector('.pc-reward-accent-btn__sparkle');
        if (existingSparkle) {
            var existingOrbit = existingSparkle.closest('.pc-reward-accent-btn__orbit');
            var done = false;
            function onExistingDone() {
                if (done) return;
                done = true;
                if (existingOrbit) existingOrbit.remove();
                scheduleNextKarmaSparkle(safeAppId);
            }
            existingSparkle.addEventListener('animationend', function (e) {
                if (e.target === existingSparkle) onExistingDone();
            });
            setTimeout(onExistingDone, 4500);
        } else {
            scheduleNextKarmaSparkle(safeAppId, 1000);
        }
    }

    function rewardAccentButtonHtml(appId, testerId, opts) {
        opts = opts || {};
        var rewardedToday = !!opts.rewardedToday;
        var karmaIcon = typeof window.karmaIconHtml === 'function'
            ? window.karmaIconHtml('karma-yin-icon--inline')
            : (ICONS.reward || '<span class="rewards-icon-glyph">☯</span>');
        var orbitHtml = '';
        if (opts.hasSparkle && !rewardedToday) {
            var mode = opts.mode || SPARKLE_MODES[Math.floor(Math.random() * SPARKLE_MODES.length)];
            var ang = opts.tilt || ((Math.floor(Math.random() * 40) - 20) + 'deg');
            var dur = opts.duration || '3.8s';
            var style = 'style="animation-duration:' + dur + ';"';
            orbitHtml = '<span class="pc-reward-accent-btn__orbit" aria-hidden="true" style="--orbit-tilt:' + ang + ';">' +
                '<span class="pc-reward-accent-btn__sparkle ' + esc(mode) + '" ' + style + '>' +
                    '<span class="pc-sparkle-glyph pc-sparkle-glyph--star" aria-hidden="true">✦</span>' +
                    '<span class="pc-sparkle-glyph pc-sparkle-glyph--plus" aria-hidden="true">+</span>' +
                '</span>' +
            '</span>';
        }
        var label = opts.muted
            ? text('karmaPoolExhausted', 'Лимит наград исчерпан')
            : (rewardedToday
                ? text('pcRewardTesterRewardedToday', 'A reward has already been issued to this tester today')
                : text('pcRewardBtn', 'Reward'));
        var completeMarkHtml = rewardedToday
            ? '<span class="pc-reward-accent-btn__complete" aria-hidden="true">✓</span>'
            : '';
        var click = opts.onClick || ('pcRewardTester(' + Number(appId) + ',' + Number(testerId) + ')');
        return '<button type="button" class="pc-reward-accent-btn pc-iconact pc-iconact--reward' +
            (rewardedToday ? ' is-tester-rewarded-today' : '') +
            (opts.muted ? ' is-karma-muted' : '') +
            (opts.extraClass ? ' ' + opts.extraClass : '') + '" ' +
            'title="' + esc(label) + '" ' +
            'aria-label="' + esc(label) + '" ' +
            'onclick="event.stopPropagation(); ' + click + '">' +
            '<span class="pc-reward-accent-btn__core">' + karmaIcon + '</span>' +
            completeMarkHtml +
            orbitHtml +
        '</button>';
    }

    function pluralizePoints(score) {
        var n = Math.abs(Math.round(Number(score || 0))) % 100;
        var r = n % 10;
        if (n > 10 && n < 20) return text('countPointsWord_many', 'баллов');
        if (r > 1 && r < 5) return text('countPointsWord_few', 'балла');
        if (r === 1) return text('countPointsWord_one', 'балл');
        return text('countPointsWord_many', 'баллов');
    }

    function pluralizeSeries(count) {
        var n = Math.abs(Math.round(Number(count || 0))) % 100;
        var r = n % 10;
        if (n > 10 && n < 20) return text('pcContribStatSeries_many', 'серий');
        if (r > 1 && r < 5) return text('pcContribStatSeries_few', 'серии');
        if (r === 1) return text('pcContribStatSeries_one', 'серия');
        return text('pcContribStatSeries_many', 'серий');
    }

    function contributionTesterStatsChipHtml(appId, tester, item, context) {
        var t = tester || (item && item.tester) || {};
        var testerId = Number(t.tester_id || t.id || (item && item.testerId) || 0);

        // 1. Вклад за всё время
        var score = Math.round(Number(
            t.contribution_lifetime_score != null
                ? t.contribution_lifetime_score
                : (t.all_time_contribution != null
                    ? t.all_time_contribution
                    : (t.contribution_score != null ? t.contribution_score : 0))
        ));

        // 2. Процент принятия фидбеков (0..100)
        var rawRate = t.acceptance_rate_pct != null ? t.acceptance_rate_pct : t.acceptance_rate;
        var acceptanceRate = (rawRate != null && rawRate !== '' && !isNaN(Number(rawRate)))
            ? Number(rawRate)
            : null;

        // Число проверенных репортов (accepted + rejected)
        var acceptedTotal = Number(t.feedback_accepted_total != null ? t.feedback_accepted_total : (t.accepted_total || 0));
        var rejectedTotal = Number(t.feedback_rejected_total != null ? t.feedback_rejected_total : (t.rejected_total || 0));
        var verifiedTotal = acceptedTotal + rejectedTotal;
        var submittedTotal = Number(t.feedback_submitted_total != null ? t.feedback_submitted_total : (t.submitted_total || 0));
        if (verifiedTotal === 0 && submittedTotal > 0 && acceptanceRate !== null) {
            verifiedTotal = submittedTotal;
        }

        // Репорты на проверке за сегодня / всего
        var reasons = (item && item.reasons) || [];
        var pendingToday = reasons.filter(function (r) {
            if (!r || r.kind === 'screenshots') return false;
            var st = String(r.feedbackStatus || '').toLowerCase();
            return !st || st === 'pending' || st === 'sent' || PROCESSED_STATUSES.indexOf(st) === -1;
        }).length;
        var pendingCount = Math.max(pendingToday, Number(t.pending_feedbacks_count || 0));

        // Были ли текстовые репорты сегодня (баг, рекомендация, отзыв)?
        var hasFeedbackToday = reasons.some(function (r) {
            return r && (r.kind === 'bug' || r.kind === 'idea' || r.kind === 'play_review');
        });

        // Серии скриншотов (3+ скринов)
        var seriesCount = Number((item && item.screenshotSeriesCount) || 0);
        if (seriesCount <= 0) {
            seriesCount = reasons.filter(function (r) {
                return r && r.kind === 'screenshots' && Number(r.imageCount || 0) >= FULL_SCREENSHOT_COUNT;
            }).length;
        }
        if (seriesCount <= 0 && item && Number(item.screenshotCount || 0) >= 3) {
            seriesCount = 1;
        }

        var seriesTotal = Number(
            t.screenshot_series_total != null
                ? t.screenshot_series_total
                : (t.screenshot_series_count != null ? t.screenshot_series_count : 0)
        );
        var isRegularScreenshoter = seriesTotal >= 10 || (seriesCount >= 10) || Boolean(t.is_screenshot_regular);

        // 3. Достижения в спринтах (Топ-5 / Топ-10)
        var top5 = Number(t.contribution_top5_count || t.top5_count || 0);
        var top10 = Number(t.contribution_top10_count || t.top10_count || 0);
        var bestRank = t.contribution_best_rank != null ? Number(t.contribution_best_rank) : (t.best_rank != null ? Number(t.best_rank) : null);
        var seasonRank = t.season_rank != null ? Number(t.season_rank) : null;
        var topBadgeText = '';
        if (top5 > 0 || (bestRank && bestRank <= 5) || (seasonRank && seasonRank <= 5)) {
            topBadgeText = text('pcContribStatTop5', 'Топ-5');
        } else if (top10 > 0 || (bestRank && bestRank <= 10) || (seasonRank && seasonRank <= 10)) {
            topBadgeText = text('pcContribStatTop10', 'Топ-10');
        }

        // Текст вклада: короткое и ёмкое "Вклад {X}"
        var pointsLabel = text('pcContribStatScoreVal', 'Вклад {score}', { score: score });

        var toneClass = '';
        var parts = [];

        // Сценарий 4: Постоянный скриншотер (от 10 серий)
        // Правило: Если у тестера разовая акция (1-2 серии) — в чипе про скриншоты НЕ пишем вообще!
        if (isRegularScreenshoter && seriesCount > 0 && !hasFeedbackToday) {
            toneClass = ' pc-contrib-stat-chip--screenshots';
            parts.push({ text: pointsLabel, cls: 'pc-contrib-stat-chip__seg--score' });
            var displaySeriesCount = (seriesCount >= 3) ? seriesCount : (seriesTotal >= 10 ? seriesTotal : seriesCount);
            var seriesLabel = text('pcContribStatScreenshots', '{count} {series_word} скринов', {
                count: displaySeriesCount,
                series_word: pluralizeSeries(displaySeriesCount),
            });
            parts.push({ text: seriesLabel, cls: 'pc-contrib-stat-chip__seg--series' });
        }
        // Сценарий 1: Новичок или отчеты ждут подтверждения разработчика (< 3 проверенных отчетов)
        // Если даже отчетов нет (только скриншоты) — выводим просто: "Вклад {X} ⌵"
        else if (pendingCount > 0 || verifiedTotal < 3 || acceptanceRate === null || acceptanceRate === 0) {
            toneClass = ' pc-contrib-stat-chip--newbie';
            parts.push({ text: pointsLabel, cls: 'pc-contrib-stat-chip__seg--score' });
            var hasReportsHistory = (submittedTotal > 0 || verifiedTotal > 0 || pendingCount > 0 || hasFeedbackToday);
            if (hasReportsHistory) {
                var newbieLabel = text('pcContribStatNewbie', 'Новичок');
                parts.push({ text: newbieLabel, cls: 'pc-contrib-stat-chip__seg--newbie' });
            }
        }
        // Сценарий 3: Низкий процент (<40% при 3+ отчетах), нейтральный спокойный стиль
        else if (acceptanceRate < 40) {
            toneClass = ' pc-contrib-stat-chip--warn';
            parts.push({ text: pointsLabel, cls: 'pc-contrib-stat-chip__seg--score' });
            var warnLabel = text('pcContribStatWarn', '{pct}% принято', { pct: Math.round(acceptanceRate) });
            parts.push({ text: warnLabel, cls: 'pc-contrib-stat-chip__seg--warn' });
            if (topBadgeText) {
                parts.push({ text: topBadgeText, cls: 'pc-contrib-stat-chip__seg--top pc-contrib-stat-chip__top-badge' });
            }
        }
        // Сценарий 2: Опытный с хорошей историей (>=40% при 3+ отчетах)
        else {
            toneClass = ' pc-contrib-stat-chip--good';
            parts.push({ text: pointsLabel, cls: 'pc-contrib-stat-chip__seg--score' });
            var acceptLabel = text('pcContribStatAccepted', '{pct}% принято', { pct: Math.round(acceptanceRate) });
            parts.push({ text: acceptLabel, cls: 'pc-contrib-stat-chip__seg--rate' });
            if (topBadgeText) {
                parts.push({ text: topBadgeText, cls: 'pc-contrib-stat-chip__seg--top pc-contrib-stat-chip__top-badge' });
            }
        }

        var tooltip = text('pcContribStatTooltip', 'Статистика участника · Нажмите, чтобы открыть досье');
        var clickAttr = 'event.stopPropagation(); ' + contributorDossierClick(appId, t);

        var segmentsHtml = parts.map(function (p) {
            var textVal = (typeof p === 'object' && p !== null) ? p.text : p;
            var extraCls = (typeof p === 'object' && p !== null && p.cls) ? (' ' + p.cls) : '';
            return '<span class="pc-contrib-stat-chip__seg' + extraCls + '">' + esc(textVal) + '</span>';
        }).join('<span class="pc-contrib-stat-chip__sep" aria-hidden="true">•</span>');

        var arrowSvg = '<svg class="pc-contrib-stat-chip__arrow" viewBox="0 0 10 6" width="7" height="5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 1L5 5L9 1"/></svg>';

        return '<button type="button" class="pc-contrib-stat-chip' + toneClass + '"' +
            ' onclick="' + clickAttr + '"' +
            ' title="' + esc(tooltip) + '">' +
            segmentsHtml +
            arrowSvg +
        '</button>';
    }

    function individualContributionReasons(item) {
        return (item && item.reasons || []).filter(function (reason) {
            return reason && reason.kind !== 'screenshots';
        });
    }

    function isFullScreenshotMember(item) {
        return Number(item && item.screenshotCount || 0) >= FULL_SCREENSHOT_COUNT && !!(item && item.screenshotRow);
    }

    function pluralPeopleLabel(count) {
        var amount = Math.max(0, Number(count || 0));
        var key = 'pcFullSetPeopleMany';
        if (typeof lang === 'undefined' || lang !== 'ru') {
            key = amount === 1 ? 'pcFullSetPeopleOne' : 'pcFullSetPeopleMany';
        } else {
            var lastTwo = amount % 100;
            var lastOne = amount % 10;
            if (lastTwo < 11 || lastTwo > 14) {
                if (lastOne === 1) key = 'pcFullSetPeopleOne';
                else if (lastOne >= 2 && lastOne <= 4) key = 'pcFullSetPeopleFew';
            }
        }
        return text(key, '{count} participants', { count: amount });
    }

    function shortTesterName(tester) {
        var fullName = String(tester && (tester.full_name || tester.name) || '').trim();
        if (fullName) return fullName.split(/\s+/)[0];
        var username = String(tester && tester.username || '').trim().replace(/^@+/, '');
        return username || handleOf(tester);
    }

    function contributionPersonHtml(appId, item, context, sparkle, rowClass, reasons) {
        var rewardState = rewardStateForTester(context, item.testerId);
        var headerActionsHtml = '';
        if (rewardState.canReward || rewardState.rewardedToday) {
            headerActionsHtml = rewardAccentButtonHtml(appId, item.testerId, {
                hasSparkle: !!(sparkle && sparkle.testerId === Number(item.testerId) && rewardState.canReward),
                mode: sparkle && sparkle.mode,
                tilt: sparkle && sparkle.tilt,
                duration: '3.8s',
                rewardedToday: rewardState.rewardedToday,
            });
        }
        var visibleReasons = reasons || item.reasons || [];
        var subrowsHtml = activityTimelineHtml(appId, visibleReasons, {
            testerId: item.testerId,
            context: context,
            reasons: visibleReasons,
            item: item,
            todayRewardBadgesHtml: todayRewardBadgesHtml(appId, item, context),
        });
        var timeAgo = formatContributionTimeAgo(item.latestCreatedAt || (item.tester && item.tester.last_check_date) || '');
        return personRowHtml({
            appId: appId,
            tester: item.tester,
            tone: rewardState.rewardedToday ? 'green' : 'sky',
            rowClass: rowClass || 'pc-person--contribution',
            metaHtml: contributionTesterStatsChipHtml(appId, item.tester, item, context),
            actionsHtml: headerActionsHtml,
            avatarMarkerHtml: contributionAvatarMarkerHtml(visibleReasons),
            extraHtml: subrowsHtml,
            timeAgoText: timeAgo,
            nameSuffixHtml: contributionDaySuffixHtml(item.tester),
        });
    }

    function karmaPoolOpen(context) {
        return Number(context && context.thanksLeft || 0) > 0 || Number(context && context.specialLeft || 0) > 0;
    }

    function fullSetOnlyItems(appId) {
        var project = projectById(appId);
        if (!project) return [];
        var data = activityCounts(project);
        var source = reportSections(data).value || [];
        return source.filter(function (item) {
            return isFullScreenshotMember(item) && individualContributionReasons(item).length === 0;
        });
    }

    function fullSetMemberActionsHtml(appId, item) {
        var proofId = Number(item.screenshotRow && item.screenshotRow.proofId || 0);
        if (proofId <= 0) return '';
        var count = FULL_SCREENSHOT_COUNT;
        var testerId = Number(item.testerId || 0);
        return '<div class="pc-fullset__actions">' +
            '<button type="button" class="pc-fullset__view" onclick="event.stopPropagation(); pcOpenProofOverview(' + Number(appId) + ',' + proofId + ',' + count + ',{testerId:' + testerId + ',imageCount:' + count + '})">' +
                '<span class="pc-fullset__view-icon" aria-hidden="true">' + ICONS.image + '</span>' +
                '<span>' + esc(text('pcFullSetScreenshots', 'Скриншоты · 5')) + '</span>' +
                '<span aria-hidden="true">›</span>' +
            '</button>' +
            '<button type="button" class="pc-proof-album-card__topic-btn pc-fullset__topic" onclick="event.stopPropagation(); openCheckinProofOriginal(' + proofId + ',0,event)">' +
                ICONS.topic +
                '<span class="pc-proof-album-card__topic-label">' +
                    '<span class="pc-proof-album-card__topic-verb">' + esc(text('pcProofOpenVerb', 'Открыть')) + '</span> ' +
                    '<span class="pc-proof-album-card__topic-target">' + esc(text('pcProofOpenTopicTail', 'в топике')) + '</span>' +
                '</span>' +
            '</button>' +
        '</div>';
    }

    function fullSetMemberHtml(appId, item, context, sparkle) {
        var rewardState = rewardStateForTester(context, item.testerId);
        var actionsHtml = '';
        if (rewardState.rewardedToday || rewardState.canReward) {
            actionsHtml = rewardAccentButtonHtml(appId, item.testerId, {
                hasSparkle: !!(sparkle && sparkle.testerId === Number(item.testerId) && rewardState.canReward),
                mode: sparkle && sparkle.mode,
                tilt: sparkle && sparkle.tilt,
                duration: '3.8s',
                rewardedToday: rewardState.rewardedToday,
            });
        } else {
            actionsHtml = rewardAccentButtonHtml(appId, item.testerId, {
                muted: true,
                onClick: 'pcFullSetKarmaUnavailable()',
            });
        }
        return personRowHtml({
            appId: appId,
            tester: item.tester,
            tone: rewardState.rewardedToday ? 'green' : 'sky',
            rowClass: 'pc-person--contribution pc-person--fullset',
            metaHtml: contributionTesterStatsChipHtml(appId, item.tester, item, context),
            actionsHtml: actionsHtml,
            extraHtml: fullSetMemberActionsHtml(appId, item),
            timeAgoText: formatContributionTimeAgo(item.latestCreatedAt || ''),
            nameSuffixHtml: contributionDaySuffixHtml(item.tester),
        });
    }

    function contributionDaySuffixHtml(tester) {
        var dayNum = testerDayNumber(tester);
        if (dayNum <= 0) return '';
        if (isControlDay(dayNum)) {
            return '<span class="pc-person__day pc-person__day--control is-control-accent">' +
                '<svg class="pc-person__day-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>' +
                esc(text('testingControlCurrentDay', 'Day {day}', { day: dayNum })) +
            '</span>';
        }
        return '<span class="pc-person__time-ago pc-person__testing-day">' + esc(workspaceText('День ', 'Day ') + dayNum) + '</span>';
    }

    function fullSetChipHtml(appId, item) {
        var tester = item.tester || {};
        var name = shortTesterName(tester);
        var avatarUrl = teamAvatarUrl(tester);
        var face = avatarUrl
            ? '<img src="' + esc(avatarUrl) + '" alt="" loading="lazy">'
            : '<span>' + esc(teamInitials(tester)) + '</span>';
        return '<button type="button" class="pc-fullset__chip" onclick="event.stopPropagation(); pcFocusFullSetMember(' +
            Number(appId) + ',' + Number(item.testerId) + ')">' +
            '<span class="pc-fullset__chip-face">' + face + '</span>' +
            '<span class="pc-fullset__chip-name">' + esc(name) + '</span>' +
        '</button>';
    }

    function fullSetDieHtml() {
        return '<svg class="pc-fullset__die" viewBox="0 0 32 32" aria-hidden="true">' +
            '<ellipse cx="16" cy="28.4" rx="8.2" ry="1.7" fill="rgba(0,0,0,.32)"/>' +
            '<path d="M6.2 12.4 16 7.4 25.8 12.4 16 17.4Z" fill="#eef5ff"/>' +
            '<path d="M6.2 12.4 16 17.4 16 26.8 6.2 21.8Z" fill="#7eaeef"/>' +
            '<path d="M16 17.4 25.8 12.4 25.8 21.8 16 26.8Z" fill="#3c6298"/>' +
            '<path d="M8 11.5 16 7.6 18.2 8.7 10.1 12.6Z" fill="rgba(255,255,255,.72)"/>' +
            '<circle cx="8.6" cy="16.6" r="1.05" fill="#163056"/>' +
            '<circle cx="13.2" cy="18.8" r="1.05" fill="#163056"/>' +
            '<circle cx="10.9" cy="20.2" r="1.05" fill="#163056"/>' +
            '<circle cx="8.8" cy="21.6" r="1.05" fill="#163056"/>' +
            '<circle cx="13.4" cy="23.2" r="1.05" fill="#163056"/>' +
            '<circle cx="23.6" cy="15.8" r=".9" fill="#d7e7ff"/>' +
            '<circle cx="20.9" cy="19.6" r=".9" fill="#d7e7ff"/>' +
            '<circle cx="18.2" cy="23.4" r=".9" fill="#d7e7ff"/>' +
        '</svg>';
    }

    function fullSetGroupHtml(appId, items, context, sparkle) {
        if (!items.length) return '';
        var open = expandedFullSets.has(Number(appId));
        var sorted = items.slice().sort(function (left, right) {
            var leftRewarded = rewardStateForTester(context, left.testerId).rewardedToday ? 1 : 0;
            var rightRewarded = rewardStateForTester(context, right.testerId).rewardedToday ? 1 : 0;
            if (leftRewarded !== rightRewarded) return leftRewarded - rightRewarded;
            return String(shortTesterName(left.tester)).localeCompare(String(shortTesterName(right.tester)));
        });
        var poolOpen = karmaPoolOpen(context);
        return '<li class="pc-fullset-wrap">' +
            '<section class="pc-fullset' + (open ? ' is-open' : '') + (poolOpen ? '' : ' is-karma-empty') + '" id="pc-fullset-' + Number(appId) + '">' +
                '<div class="pc-fullset__head">' +
                    '<button type="button" class="pc-fullset__toggle" onclick="event.stopPropagation(); pcToggleFullSet(' + Number(appId) + ')">' +
                        '<span class="pc-proof-album-launch__icon pc-proof-album-launch__icon--screenshot" aria-hidden="true">' +
                            ICONS.image +
                            '<b>' + FULL_SCREENSHOT_COUNT + '</b>' +
                        '</span>' +
                        '<span class="pc-fullset__copy">' +
                            '<strong>' + esc(text('pcFullSetTitle', 'Максимальные серии')) +
                                ' <span class="pc-fullset__shot-note">' + esc(text('pcFullSetShotNote', '(5 скриншотов)')) + '</span></strong>' +
                            '<small>' + esc(pluralPeopleLabel(sorted.length)) + '</small>' +
                        '</span>' +
                    '</button>' +
                '</div>' +
                '<div class="pc-fullset__rail-row">' +
                    '<div class="pc-fullset__rail"' + (open ? ' aria-hidden="true"' : '') + '>' + sorted.map(function (item) { return fullSetChipHtml(appId, item); }).join('') + '</div>' +
                    '<button type="button" class="pc-fullset__chev" aria-expanded="' + (open ? 'true' : 'false') + '" aria-label="' + esc(text('pcFullSetToggle', 'Показать участников')) + '" onclick="event.stopPropagation(); pcToggleFullSet(' + Number(appId) + ')"></button>' +
                '</div>' +
                '<div class="pc-fullset__tandem">' +
                    rewardAccentButtonHtml(appId, 0, {
                        hasSparkle: poolOpen,
                        extraClass: 'pc-fullset__karma',
                        muted: !poolOpen,
                        onClick: 'pcPickRandomFullSet(' + Number(appId) + ')',
                    }) +
                    '<button type="button" class="pc-fullset__random" aria-label="' + esc(text('pcFullSetRandom', 'Случайный выбор на карму')) + '" onclick="event.stopPropagation(); pcPickRandomFullSet(' + Number(appId) + ')">' +
                        '<span class="pc-fullset__random-label pc-fullset__random-label--lead" aria-hidden="true">' + esc(text('pcFullSetRandomLead', 'Случайный выбор')) + '</span>' +
                        fullSetDieHtml() +
                        '<span class="pc-fullset__random-label pc-fullset__random-label--tail" aria-hidden="true">' + esc(text('pcFullSetRandomTail', 'на карму')) + '</span>' +
                    '</button>' +
                '</div>' +
                '<span class="pc-fullset__status" hidden></span>' +
                '<div class="pc-fullset__body"' + (open ? '' : ' hidden') + '>' +
                    '<ul class="pc-fullset__members">' +
                        sorted.map(function (item) { return fullSetMemberHtml(appId, item, context, sparkle); }).join('') +
                    '</ul>' +
                '</div>' +
            '</section>' +
        '</li>';
    }

    function contributionSheetHtml(appId, items, context) {
        if (!items.length) return emptySheetHtml(text('pcContributionEmpty', 'No extra contribution today'));

        var sorted = items.slice().sort(function (left, right) {
            return contributionPriority(left, context) - contributionPriority(right, context);
        });
        var individual = sorted.filter(function (item) { return individualContributionReasons(item).length > 0; });
        var fullSets = sorted.filter(function (item) {
            return isFullScreenshotMember(item) && individualContributionReasons(item).length === 0;
        });
        if (!individual.length && !fullSets.length) {
            return emptySheetHtml(text('pcContributionEmpty', 'No extra contribution today'));
        }

        var sparklePool = individual.filter(function (item) {
            return rewardStateForTester(context, item.testerId).canReward;
        });
        if (!sparklePool.length) {
            sparklePool = fullSets.filter(function (item) {
                return rewardStateForTester(context, item.testerId).canReward;
            });
        }
        var sparkle = {
            testerId: sparklePool.length ? Number(sparklePool[Math.floor(Math.random() * sparklePool.length)].testerId) : 0,
            mode: SPARKLE_MODES[Math.floor(Math.random() * SPARKLE_MODES.length)],
            tilt: (Math.floor(Math.random() * 40) - 20) + 'deg',
        };

        var rows = individual.map(function (item) {
            return contributionPersonHtml(appId, item, context, sparkle, 'pc-person--contribution', individualContributionReasons(item));
        }).join('');
        return '<ul class="pc-act-list">' + fullSetGroupHtml(appId, fullSets, context, sparkle) + rows + '</ul>';
    }

    window.pcToggleNoteFold = function (button) {
        var card = button && button.closest ? button.closest('.pc-proof-album-card') : null;
        if (!card) return;
        var fold = card.querySelector('.pc-note-fold');
        var label = button.querySelector('.pc-note-fold-label');
        var open = !card.classList.contains('is-note-open');
        card.classList.toggle('is-note-open', open);
        if (fold) fold.hidden = !open;
        button.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (label) label.textContent = open ? text('pcNoteFoldLess', 'Свернуть') : text('pcNoteFoldMore', 'Читать дальше');
    };

    function placeFullSet(root, open) {
        if (!root) return;
        root.classList.toggle('is-open', !!open);
        var body = root.querySelector('.pc-fullset__body');
        if (body) body.hidden = !open;
        var chevron = root.querySelector('.pc-fullset__chev');
        if (chevron) chevron.setAttribute('aria-expanded', open ? 'true' : 'false');
        var rail = root.querySelector('.pc-fullset__rail');
        if (rail) rail.setAttribute('aria-hidden', open ? 'true' : 'false');
    }

    function animateFullSet(root, open) {
        var button = root && root.querySelector('.pc-fullset__random');
        var die = button && button.querySelector('.pc-fullset__die');
        var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (die) {
            die.style.transition = 'none';
            die.style.transform = 'none';
        }
        var first = !reduce && die ? die.getBoundingClientRect() : null;
        placeFullSet(root, open);
        if (!die || !first || first.width <= 0) return;
        var last = die.getBoundingClientRect();
        var dx = first.left - last.left;
        var dy = first.top - last.top;
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
        die.style.transform = 'translate(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px)';
        void die.offsetWidth;
        requestAnimationFrame(function () {
            requestAnimationFrame(function () {
                die.style.transition = 'transform .72s cubic-bezier(.22,.61,.36,1)';
                die.style.transform = 'translate(0px,0px)';
            });
        });
    }

    window.pcToggleFullSet = function (appId) {
        var safeAppId = Number(appId || 0);
        var open = !expandedFullSets.has(safeAppId);
        if (open) expandedFullSets.add(safeAppId);
        else expandedFullSets.delete(safeAppId);
        var root = document.getElementById('pc-fullset-' + safeAppId);
        if (!root) return;
        animateFullSet(root, open);
    };

    window.pcFocusFullSetMember = function (appId, testerId) {
        var safeAppId = Number(appId || 0);
        var safeTesterId = Number(testerId || 0);
        expandedFullSets.add(safeAppId);
        var root = document.getElementById('pc-fullset-' + safeAppId);
        if (!root) return;
        if (root.classList.contains('is-open')) placeFullSet(root, true);
        else animateFullSet(root, true);
        var row = root.querySelector('[data-tester-id="' + safeTesterId + '"]');
        if (!row) return;
        root.querySelectorAll('.is-random-pick').forEach(function (el) { el.classList.remove('is-random-pick'); });
        row.classList.add('is-random-pick');
        if (row.scrollIntoView) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };

    window.pcPickRandomFullSet = function (appId) {
        var safeAppId = Number(appId || 0);
        var root = document.getElementById('pc-fullset-' + safeAppId);
        if (!root) return;
        var project = projectById(safeAppId);
        var pool = project ? contextFor(project) : null;
        if (!karmaPoolOpen(pool)) {
            window.pcFullSetKarmaUnavailable();
            return;
        }
        var wasOpen = root.classList.contains('is-open');
        expandedFullSets.add(safeAppId);
        if (wasOpen) placeFullSet(root, true);
        else animateFullSet(root, true);
        var rows = Array.prototype.slice.call(root.querySelectorAll('.pc-fullset__members [data-tester-id]'));
        var openRows = rows.filter(function (row) { return !row.querySelector('.is-tester-rewarded-today'); });
        var status = root.querySelector('.pc-fullset__status');
        if (!openRows.length) {
            if (status) {
                status.hidden = false;
                status.textContent = text('pcFullSetRandomEmpty', 'Все в этом списке уже награждены');
            }
            return;
        }
        if (status) status.hidden = true;
        var picked = openRows[Math.floor(Math.random() * openRows.length)];
        rows.forEach(function (row) { row.classList.remove('is-random-pick'); });
        picked.classList.add('is-random-pick');
        if (picked.scrollIntoView) picked.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        var testerId = Number(picked.getAttribute('data-tester-id') || 0);
        if (testerId > 0) window.pcRewardTester(safeAppId, testerId, 'dice');
    };

    window.pcFullSetKarmaUnavailable = function () {
        if (typeof showToast === 'function') showToast(text('karmaPoolExhausted', 'Лимит наград исчерпан'), 2800);
    };

    var appreciationReview = null;
    var appreciationFromDice = false;

    window.pcKarmaTesterMetaHtml = function (tester, testerId) {
        if (!tester) return esc('ID: ' + Number(testerId || 0));
        var fullName = String(tester.full_name || tester.name || '').trim();
        var username = String(tester.username || '').replace(/^@+/, '').trim();
        var html = '';
        if (fullName) html += '<span class="karma-select-tester-name">' + esc(fullName) + '</span>';
        if (username) html += '<span class="karma-select-tester-nick">@' + esc(username) + '</span>';
        return html || esc('ID: ' + Number(testerId || tester.tester_id || tester.id || 0));
    };

    window.pcRenderAppreciationReview = function (appId, testerId) {
        var host = document.getElementById('karma-select-review');
        if (!host) return;
        if (!appreciationFromDice) {
            host.hidden = true;
            host.innerHTML = '';
            appreciationReview = null;
            return;
        }
        var items = fullSetOnlyItems(appId);
        var current = null;
        items.forEach(function (item) {
            if (Number(item.testerId) === Number(testerId)) current = item;
        });
        if (!current || Number(current.screenshotRow && current.screenshotRow.proofId || 0) <= 0) {
            host.hidden = true;
            host.innerHTML = '';
            appreciationReview = null;
            return;
        }
        var project = projectById(appId);
        var eligible = items.filter(function (item) {
            return rewardStateForTester(contextFor(project), item.testerId).canReward;
        });
        appreciationReview = {
            appId: Number(appId),
            testerId: Number(testerId),
            proofId: Number(current.screenshotRow.proofId),
            imageCount: FULL_SCREENSHOT_COUNT,
        };
        var reroll = eligible.length > 1
            ? '<button type="button" class="karma-select-review__reroll" onclick="pcRerollAppreciation()">' +
                '<span aria-hidden="true">🎲</span><span>' + esc(text('pcFullSetReroll', 'Перебросить')) + '</span></button>'
            : '';
        host.hidden = false;
        host.innerHTML = '<div class="karma-select-review__row">' +
            '<button type="button" class="karma-select-review__view" onclick="pcViewAppreciationReport()">' +
                '<span class="karma-select-review__icon" aria-hidden="true">' + ICONS.image + '</span>' +
                '<span>' + esc(text('pcFullSetViewReport', 'Посмотреть отчёт (5 скриншотов)')) + '</span>' +
            '</button>' + reroll + '</div>';
    };

    window.pcViewAppreciationReport = function () {
        var review = appreciationReview;
        if (!review || !review.proofId) return;
        if (typeof window.pauseKarmaSelectForProof === 'function') window.pauseKarmaSelectForProof();
        window.pcOpenProofOverview(review.appId, review.proofId, review.imageCount, {
            testerId: review.testerId,
            imageCount: review.imageCount,
            returnToAppreciation: true,
        });
    };

    window.pcRerollAppreciation = function () {
        var review = appreciationReview;
        if (!review) return;
        var project = projectById(review.appId);
        var pool = contextFor(project);
        if (!karmaPoolOpen(pool)) {
            window.pcFullSetKarmaUnavailable();
            return;
        }
        var others = fullSetOnlyItems(review.appId).filter(function (item) {
            return rewardStateForTester(pool, item.testerId).canReward && Number(item.testerId) !== Number(review.testerId);
        });
        if (!others.length) return;
        var next = others[Math.floor(Math.random() * others.length)];
        var root = document.getElementById('pc-fullset-' + review.appId);
        if (root) {
            root.querySelectorAll('.is-random-pick').forEach(function (el) { el.classList.remove('is-random-pick'); });
            var row = root.querySelector('[data-tester-id="' + Number(next.testerId) + '"]');
            if (row) {
                row.classList.add('is-random-pick');
                if (row.scrollIntoView) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            }
        }
        if (typeof openKarmaSelectPopup === 'function') openKarmaSelectPopup(review.appId, Number(next.testerId));
    };

    var expandedAttentionReasons = new Set();

    function formatAttentionDate(dateStr) {
        if (!dateStr) return '';
        var d = new Date(String(dateStr).trim());
        if (isNaN(d.getTime())) return String(dateStr);
        var isRu = typeof lang !== 'undefined' && lang === 'ru';
        try {
            return d.toLocaleDateString(isRu ? 'ru-RU' : 'en-US', { day: 'numeric', month: 'short' });
        } catch (_) {
            return String(dateStr).slice(0, 10);
        }
    }

    function formatAttentionDateTime(dateStr) {
        if (!dateStr) return '';
        var d = new Date(String(dateStr).trim());
        if (isNaN(d.getTime())) return String(dateStr);
        var isRu = typeof lang !== 'undefined' && lang === 'ru';
        try {
            return d.toLocaleDateString(isRu ? 'ru-RU' : 'en-US', { day: 'numeric', month: 'short' }) + ' ' +
                d.toLocaleTimeString(isRu ? 'ru-RU' : 'en-US', { hour: '2-digit', minute: '2-digit' });
        } catch (_) {
            return String(dateStr).slice(0, 16);
        }
    }

    function parseDayDate(value) {
        var raw = String(value || '').trim();
        if (!raw) return null;
        var iso = raw.length >= 10 ? raw.slice(0, 10) : raw;
        var parsed = new Date(iso + 'T00:00:00');
        return Number.isFinite(parsed.getTime()) ? parsed : null;
    }

    function dateFromCycleMetrics(metrics) {
        metrics = metrics || {};
        var start = parseDayDate(metrics.start_date);
        var days = Math.max(0, Number(metrics.testing_days || 0));
        if (start && days > 0) {
            var end = new Date(start.getTime());
            end.setDate(end.getDate() + days - 1);
            return end;
        }
        return parseDayDate(metrics.last_check_date);
    }

    function isCompletedExchangeSide(side) {
        if (!side) return false;
        var app = String(side.app_status || '').toLowerCase();
        var leg = String(side.leg_status || '').toLowerCase();
        return !!side.done || app === 'completed' || app === 'archived' || leg === 'completed';
    }

    function reciprocalProjectFinishedDate(tester) {
        var exchange = tester && tester.exchange_state && Number(tester.exchange_state.version || 0) >= 1
            ? tester.exchange_state
            : null;
        if (!exchange) return null;
        var left = exchange.left || {};
        var right = exchange.right || {};
        // Partner/right is the owner testing the reciprocal app; that freeze
        // date is the closest available "project finished" day.
        var sides = [];
        if (isCompletedExchangeSide(right)) sides.push(right);
        if (isCompletedExchangeSide(left)) sides.push(left);
        for (var i = 0; i < sides.length; i++) {
            var at = dateFromCycleMetrics(sides[i].metrics);
            if (at) return at;
        }
        return null;
    }

    var ATTENTION_GLYPHS = {
        debt: '⚖️',
        skips: '⏳',
        missed_control_unrequested: '📸',
        missed_control_pending: '📸',
        missed_control_received: '📸',
        direct_invite: '🔗',
        tester_left: '🚫',
        broken_link: '💔',
        not_opened: '👀',
    };

    function getAttentionReasonMeta(reason, tester, appId, testerId) {
        var code = String(reason && reason.code || '').toLowerCase();
        var safeAppId = Number(appId || 0);
        var safeTesterId = Number(testerId || (tester && (tester.tester_id || tester.id)) || 0);
        var subKey = reason.missedDay ? ('_' + reason.missedDay) : (reason.feedbackId ? ('_' + reason.feedbackId) : '');
        var key = String(safeTesterId) + '_' + code + subKey;

        var reasonIcon = ATTENTION_GLYPHS[code] || '⚠️';
        var priorityLevel = 'p2';
        var title = '';
        var subtitle = '';
        var spoilerText = '';
        var bodyHtml = '';
        var actions = [];
        var hasAccordion = true;
        var isDone = false;
        var subtitleExtraHtml = '';
        var reminded = isTesterRemindedToday(safeAppId, safeTesterId);
        var isPinged = window.SmartPing && typeof window.SmartPing.isTesterPinged === 'function' && window.SmartPing.isTesterPinged(safeAppId, safeTesterId);

        var isLeftAction = reason.action === 'left_status' || code === 'tester_left';
        var isBrokenLink = reason.action === 'link_status' || code === 'broken_link';

        if (isLeftAction || isBrokenLink) {
            var viewerLeftReciprocal = isBrokenLink && reason.viewerLeft === true && reason.testerLeft !== true;
            priorityLevel = viewerLeftReciprocal ? 'p2' : 'p1';
            reasonIcon = viewerLeftReciprocal ? ATTENTION_GLYPHS.broken_link : ATTENTION_GLYPHS.tester_left;
            title = viewerLeftReciprocal
                ? text('pcAttentionViewerLeftTitle', 'Вы вышли из проекта партнёра')
                : text('pcAttentionLeftTitle', 'Тестер прервал участие');
            hasAccordion = true;
            isDone = false;

            var hasReciprocalApp = Number(tester && tester.reciprocal_app_id || 0) > 0;
            if (viewerLeftReciprocal) {
                subtitle = text('pcAttentionViewerLeftSubtitle', 'Взаимная связь разорвана\nТестер остаётся в вашем проекте');
                spoilerText = text('pcAttentionViewerLeftDrawer', 'Вы прекратили тестирование проекта партнёра, но ваш проект по-прежнему остаётся у тестера. Он видит, что взаимная связь разорвана, и может продолжить тестирование или выйти самостоятельно. При необходимости вы можете исключить его из проекта.');
                actions.push('<button type="button" class="pc-attention-btn" onclick="event.stopPropagation(); openKickTesterModal(' + safeAppId + ',' + safeTesterId + ', event, {forceUnlink:false,unlinkReciprocal:false})">' +
                    esc(text('pcAttentionExcludeTester', 'Исключить из проекта')) + '</button>');
            } else if (hasReciprocalApp) {
                subtitle = text('pcAttentionLeftSubtitle', 'Штраф нарушителю начислен\nВы можете выйти из его теста');
                spoilerText = text('pcAttentionLeftDrawer', 'Участник покинул проект или исключён платформой со штрафом к Карме. Вы больше не обязаны тестировать его приложение: перейдите в проект партнёра, чтобы закрыть тест без штрафа и удалить приложение, либо скройте тестера из списка.');
                actions.push('<button type="button" class="pc-attention-btn pc-attention-btn--danger" onclick="event.stopPropagation(); openLeftTesterLinkStatus(' + safeAppId + ',' + safeTesterId + ', event)">' +
                    esc(text('pcAttentionExitPartnerShort', 'Проект партнёра (Выйти)')) + '</button>');
                actions.push('<button type="button" class="pc-attention-btn" onclick="event.stopPropagation(); dismissLeftTesterRow(' + safeAppId + ',' + safeTesterId + ')">' +
                    esc(text('pcAttentionHide', '👁️ Скрыть')) + '</button>');
            } else {
                subtitle = text('pcAttentionDirectLeftSubtitle', 'Взаимного обязательства не было\nМожно скрыть из списка');
                spoilerText = text('pcAttentionDirectLeftDrawer', 'Участник покинул проект или был исключён. Взаимного обмена с ним не было, поэтому встречных обязательств у вас не возникало. Эту запись можно скрыть из списка.');
                actions.push('<button type="button" class="pc-attention-btn" onclick="event.stopPropagation(); dismissLeftTesterRow(' + safeAppId + ',' + safeTesterId + ')">' +
                    esc(text('pcAttentionHideFromList', '👁️ Скрыть из списка')) + '</button>');
            }
        } else if (code === 'not_opened') {
            var openedDay = Math.max(1, Number(reason.days || testerDayNumber(tester) || 1));
            var safeUntil = Number(reason.safeBreakUntil || 0) || safeBreakUntilMs(tester);
            var phase = String(reason.phase || neverOpenedPhase(tester, safeUntil, openedDay) || 'wait');
            var safeOpen = phase === 'safe' && safeUntil > Date.now();
            reasonIcon = ATTENTION_GLYPHS.not_opened;
            title = text('pcAttentionNotOpenedTitle', 'Ещё не открывал приложение');
            hasAccordion = true;
            isDone = reminded || isPinged;
            priorityLevel = phase === 'critical' ? 'p1' : 'p2';

            if (safeOpen) {
                subtitle = text('pcAttentionNotOpenedSubtitle', 'День {day} без первого запуска', { day: openedDay });
                var breakNowText = text('pcAttentionBreakLinkNow', 'разорвать связь');
                var breakNowHtml = '<button type="button" class="attention-link-action" data-action="unlink" onclick="event.stopPropagation(); openTesterLinkStatusFromRow(' + safeAppId + ',' + safeTesterId + ', event)">' + esc(breakNowText) + '</button>';
                bodyHtml = '<p class="pc-attention-tile__desc">' +
                    text(
                        'pcAttentionNotOpenedDrawerSafe',
                        'Участник присоединился, но ещё ни разу не открывал приложение. Если вы уверены, что данный тестировщик вам не нужен или не подходит — пока идёт таймер, вы можете {breakLink} (льготный выход из взаимного тестирования без штрафа к репутации).<br><br>После окончания таймера выйти без штрафа можно будет только при 3 пропусках подряд со стороны контрагента.',
                        { breakLink: breakNowHtml }
                    ) +
                '</p>';
                spoilerText = text('pcAttentionNotOpenedDrawerSafePlain', 'Участник присоединился, но ещё ни разу не открывал приложение. Пока идёт таймер, доступен разрыв связи без штрафа к репутации. После окончания таймера выйти без штрафа можно будет только при 3 пропусках подряд со стороны контрагента.');
                var timerHint = text('pcAttentionSafeBreakTimerHint', 'Льготный период: разрыв взаимной связи и выход из тестирования без штрафа в первые 24 часа');
                subtitleExtraHtml = '<span class="pc-attention-tile__subline pc-attention-timer" title="' + esc(timerHint) + '" data-safe-break-until="' + esc(String(safeUntil)) + '">' +
                    esc(attentionSafeBreakTimerLabel(safeUntil)) +
                '</span>';
            } else if (phase === 'critical') {
                subtitle = text('pcAttentionNotOpenedSubtitleCritical', 'День {day} без первого запуска\nМожно разорвать связь без штрафа', { day: openedDay });
                var breakLaterText = text('pcAttentionBreakLinkNoPenalty', 'разорвать связь без штрафа');
                var breakLaterHtml = '<button type="button" class="attention-link-action" data-action="unlink" onclick="event.stopPropagation(); openTesterLinkStatusFromRow(' + safeAppId + ',' + safeTesterId + ', event)">' + esc(breakLaterText) + '</button>';
                bodyHtml = '<p class="pc-attention-tile__desc">' +
                    text(
                        'pcAttentionNotOpenedDrawerCritical',
                        'Участник вступил, но ни разу не открывал приложение уже {day} дн. Это незавершённый старт, а не пауза в тесте. Напишите ему в ЛС или топик проекта. Если участник не выходит на связь, вы вправе {breakLink} к своей репутации.',
                        { day: openedDay, breakLink: breakLaterHtml }
                    ) +
                '</p>';
                spoilerText = text('pcAttentionNotOpenedDrawerCriticalPlain', 'Участник ни разу не открывал приложение уже {day} дн.', { day: openedDay });
            } else {
                subtitle = text('pcAttentionNotOpenedSubtitleWait', 'День {day} без первого запуска\nНапомните о первом запуске', { day: openedDay });
                spoilerText = text(
                    'pcAttentionNotOpenedDrawerWait',
                    'Участник вступил, но ни разу не подтвердил участие запуском и отметкой. Пока нет первого чекина, это не пауза в тесте, а незавершённый старт. Напомните о первом запуске. Сейчас разрыв связи без штрафа недоступен — окно первого дня уже закрыто. Выйти без штрафа можно будет при 3 пропусках подряд со стороны контрагента (на 4-й день без активности).',
                    { day: openedDay }
                );
            }

            if (reminded || isPinged) {
                actions.push('<button type="button" class="pc-attention-btn is-remind-again" onclick="event.stopPropagation(); pcRemindTester(' + safeAppId + ',' + safeTesterId + ', \'not_opened\')">' +
                    esc(text('pcAttentionRemindAgain', '🔔 Напомнить повторно')) + '</button>');
            } else {
                actions.push('<button type="button" class="pc-attention-btn" onclick="event.stopPropagation(); pcRemindTester(' + safeAppId + ',' + safeTesterId + ', \'not_opened\')">' +
                    esc(text('pcAttentionRemind', '🔔 Напомнить')) + '</button>');
            }
        } else if (code === 'debt') {
            priorityLevel = 'p2';
            reasonIcon = ATTENTION_GLYPHS.debt;
            title = text('pcAttentionDebtTitle', 'Партнёр завершил свой проект');
            subtitle = text('pcAttentionDebtSubtitle', 'Обязан дотестировать ваш\n⚠️ Пропустил тестирование');

            var projectName = String(tester && (tester.reciprocal_app_name || tester.reciprocal_app_title) || '').trim()
                || workspaceText('Ответный тест', 'Reciprocal test');
            var finishedDaysAgo = daysSince(reciprocalProjectFinishedDate(tester));
            var remainingDays = testerDaysRemaining(tester);
            var finishedDaysStr = (finishedDaysAgo == null || finishedDaysAgo <= 0) ? '0' : String(finishedDaysAgo);

            spoilerText = text('pcAttentionDebtDrawer', '{name} завершён {days} дн. назад. Осталось тестировать вас: {remaining} из 14 дн. У партнёра больше нет прямого стимула — контролируйте тестирование.', {
                name: projectName,
                days: finishedDaysStr,
                remaining: remainingDays,
            });
            hasAccordion = true;
            isDone = reminded || isPinged;

            if (reminded || isPinged) {
                actions.push('<button type="button" class="pc-attention-btn is-remind-again" onclick="event.stopPropagation(); pcRemindTester(' + safeAppId + ',' + safeTesterId + ', \'debt\')">' +
                    esc(text('pcAttentionRemindAgain', '🔔 Напомнить повторно')) + '</button>');
            } else {
                actions.push('<button type="button" class="pc-attention-btn" onclick="event.stopPropagation(); pcRemindTester(' + safeAppId + ',' + safeTesterId + ', \'debt\')">' +
                    esc(text('pcAttentionRemind', '🔔 Напомнить')) + '</button>');
            }
        } else if (code === 'direct_invite') {
            priorityLevel = 'p2';
            reasonIcon = ATTENTION_GLYPHS.direct_invite;
            title = text('pcAttentionDirectTitle', 'Вход по прямой ссылке');
            subtitle = text('pcAttentionDirectSubtitle', 'Нет взаимного обязательства\nПропустил тестирование');
            spoilerText = text('pcAttentionDirectDrawer', 'Участник тестирует проект без взаимного обмена. Предложите взаимку, чтобы закрепить обязательства.');
            hasAccordion = true;

            var isPendingOffer = isMutualOfferPending(safeTesterId);
            isDone = isPendingOffer || reminded || isPinged;

            if (isPendingOffer) {
                actions.push('<button type="button" class="pc-attention-btn is-done" disabled>' +
                    esc(text('pcAttentionOfferPending', '✓ Ожидает ответа')) + '</button>');
            } else {
                actions.push('<button type="button" class="pc-attention-btn" onclick="event.stopPropagation(); pcOfferMutual(' + safeAppId + ',' + safeTesterId + ', event)">' +
                    esc(text('pcAttentionOfferMutual', '🤝 Предложить взаимку')) + '</button>');
            }

            if (reminded || isPinged) {
                actions.push('<button type="button" class="pc-attention-btn is-remind-again" onclick="event.stopPropagation(); pcRemindTester(' + safeAppId + ',' + safeTesterId + ', \'direct_invite\')">' +
                    esc(text('pcAttentionRemindAgain', '🔔 Напомнить повторно')) + '</button>');
            } else {
                actions.push('<button type="button" class="pc-attention-btn" onclick="event.stopPropagation(); pcRemindTester(' + safeAppId + ',' + safeTesterId + ', \'direct_invite\')">' +
                    esc(text('pcAttentionRemind', '🔔 Напомнить')) + '</button>');
            }
        } else if (code === 'skips') {
            var skips = Number(reason.skips || (tester && tester.consecutive_skips) || 0);
            if (skips >= 3) {
                priorityLevel = 'p1';
                reasonIcon = ATTENTION_GLYPHS.skips;
                title = text('pcAttentionSkipsCriticalTitle', '{skips} дн. без тестирования подряд', { skips: skips });
                subtitle = text('pcAttentionSkipsCriticalSubtitle', 'Длительная пауза в активности\nСвязаться с тестировщиком');
                hasAccordion = true;
                isDone = reminded || isPinged;

                var breakLinkActionText = text('pcAttentionBreakLinkWithoutPenalty', 'расторгнуть взаимку без штрафа');
                var breakLinkButtonHtml = '<button type="button" class="attention-link-action" data-action="unlink" onclick="event.stopPropagation(); openTesterLinkStatusFromRow(' + safeAppId + ',' + safeTesterId + ', event)">' + esc(breakLinkActionText) + '</button>';

                bodyHtml = '<p class="pc-attention-tile__desc">' +
                    text('pcAttentionSkipsCriticalDrawer',
                        'Участник не запускал тест уже 3+ дня подряд. Обратите внимание на его показатели (Надёжность, Карма): возможно, возникли временные трудности. Напишите ему в ЛС или топик проекта, чтобы уточнить статус. Если участник не выходит на связь, вы вправе {breakLink} к своей репутации.',
                        { breakLink: breakLinkButtonHtml }
                    ) +
                '</p>';
                spoilerText = 'Участник не запускал тест уже 3+ дня подряд.';

                if (reminded || isPinged) {
                    actions.push('<button type="button" class="pc-attention-btn is-remind-again" onclick="event.stopPropagation(); pcRemindTester(' + safeAppId + ',' + safeTesterId + ', \'skips\', { skips: ' + skips + ' })">' +
                        esc(text('pcAttentionRemindAgain', '🔔 Напомнить повторно')) + '</button>');
                } else {
                    actions.push('<button type="button" class="pc-attention-btn" onclick="event.stopPropagation(); pcRemindTester(' + safeAppId + ',' + safeTesterId + ', \'skips\', { skips: ' + skips + ' })">' +
                        esc(text('pcAttentionRemind', '🔔 Напомнить')) + '</button>');
                }
            }
        } else if (code === 'missed_control') {
            var missedDay = Number(reason.missedDay || 0);
            hasAccordion = true;

            if (reason.proofReceived) {
                priorityLevel = 'p3';
                reasonIcon = ATTENTION_GLYPHS.missed_control_received;
                title = text('pcAttentionMissedControlReceivedTitle', 'Получен отчёт по дозапросу');
                subtitle = text('pcAttentionMissedControlReceivedSubtitle', 'День {day}\nСкриншот ожидает проверки', { day: missedDay });
                spoilerText = text('pcAttentionMissedControlReceivedDrawer', 'Тестер загрузил подтверждающий скриншот за контрольный день {day}. Проверьте отчёт и подтвердите его.', { day: missedDay });
                isDone = true;

                if (reason.completedProofId > 0) {
                    var proofOptStr = '{testerId:' + safeTesterId + ',day:' + missedDay + '}';
                    actions.push('<button type="button" class="pc-attention-btn" onclick="event.stopPropagation(); pcOpenProofOverview(' + safeAppId + ',' + Number(reason.completedProofId) + ',1,' + proofOptStr + ')">' +
                        esc(text('pcAttentionOpenProof', '👁️ Открыть')) + '</button>');
                }
                if (reason.proofRequestId > 0) {
                    actions.push('<button type="button" class="pc-attention-btn pc-attention-btn--accent" onclick="event.stopPropagation(); pcCloseCatchupProofRequest(' + safeAppId + ',' + Number(reason.proofRequestId) + ')">' +
                        esc(text('pcAttentionAcceptReport', '✓ Принять отчёт')) + '</button>');
                }
            } else if (reason.proofRequested) {
                priorityLevel = 'p2';
                reasonIcon = ATTENTION_GLYPHS.missed_control_pending;
                title = text('pcAttentionMissedControlPendingTitle', 'Ожидание отчёта по дозапросу');
                var requestedWhen = formatCatchupRequestedWhen(reason.requestedAt);
                subtitle = requestedWhen
                    ? text('pcAttentionMissedControlPendingSubtitleWhen', 'День {day}\nДозапрос отправлен {when}', { day: missedDay, when: requestedWhen })
                    : text('pcAttentionMissedControlPendingSubtitle', 'День {day}\nДозапрос отправлен тестеру', { day: missedDay });
                spoilerText = text('pcAttentionMissedControlPendingDrawer', 'Дозапрос на скриншот за контрольный день {day} отправлен. Ожидайте загрузки отчёта тестером.', { day: missedDay });
                isDone = reminded || isPinged;

                var pendingDays = reason.pendingDays || [missedDay];
                if (pendingDays.length > 1) {
                    key = String(safeTesterId) + '_missed_control_pending';
                    title = text('pcAttentionMissedControlGroupTitle', 'Ожидаются отчёты по дозапросам');
                    subtitle = text('pcAttentionMissedControlGroupDays', 'Дни {days}', { days: pendingDays.join(', ') });
                    bodyHtml = '<ul class="pc-attention-tile__desc">' + reason.pendingRequests.map(function (item) {
                        var when = formatCatchupRequestedWhen(item.requestedAt);
                        var label = text('dprHistoryDay', 'День {day}', { day: item.missedDay });
                        return '<li>' + esc(when ? label + ' · ' + when : label) + '</li>';
                    }).join('') + '</ul>';
                }
                var reminderArgs = pendingDays.length > 1
                    ? "{ days: [" + pendingDays.join(',') + "] }" : "{ day: " + missedDay + " }";
                actions.push('<button type="button" class="pc-attention-btn' + (isDone ? ' is-remind-again' : '') +
                    '" onclick="event.stopPropagation(); pcRemindTester(' + safeAppId + ',' + safeTesterId + ", 'missed_control', " + reminderArgs + ')">' +
                    esc(isDone ? text('pcAttentionRemindAgain', '🔔 Напомнить повторно') : text('pcAttentionRemind', '🔔 Напомнить')) + '</button>');
            } else {
                priorityLevel = 'p1';
                reasonIcon = ATTENTION_GLYPHS.missed_control_unrequested;
                title = text('pcAttentionMissedControlUnrequestedTitle', 'Пропущен контрольный день');
                subtitle = text('pcAttentionMissedControlUnrequestedSubtitle', 'День {day}\nМожно запросить подтверждение', { day: missedDay });
                spoilerText = text(
                    'pcAttentionMissedControlUnrequestedDrawer',
                    'В контрольный день {day} скриншот не был сдан. Вы можете отправить дозапрос тестеру. Если он не закроет каждый открытый дозапрос до завершения теста, с него будет списано −1 кармы за каждый незакрытый запрос.',
                    { day: missedDay }
                );
                isDone = false;

                actions.push('<button type="button" class="pc-attention-btn" onclick="event.stopPropagation(); pcRequestCatchupProof(' + safeAppId + ',' + safeTesterId + ',' + missedDay + ')">' +
                    esc(text('pcAttentionSendCatchupRequest', '📩 Запросить подтверждение')) + '</button>');
            }
        } else {
            title = esc(reason.label || workspaceText('Требуется внимание', 'Attention needed'));
            subtitle = '';
            spoilerText = esc(reason.description || reason.label || '');
            hasAccordion = !!spoilerText;
            isDone = false;
            priorityLevel = 'p2';
            if (reason.actionHtml) {
                actions.push(reason.actionHtml);
            }
        }

        return {
            key: key,
            code: code,
            priorityLevel: priorityLevel,
            icon: reasonIcon,
            title: title,
            subtitle: subtitle,
            spoilerText: spoilerText,
            bodyHtml: bodyHtml,
            actions: actions,
            hasAccordion: hasAccordion,
            isDone: isDone,
            subtitleExtraHtml: subtitleExtraHtml,
        };
    }

    window.pcToggleAttentionReason = function (el, event) {
        if (event) {
            event.stopPropagation();
            event.preventDefault();
        }
        var tile = el && el.closest ? el.closest('.pc-attention-tile') : null;
        if (!tile || tile.classList.contains('no-accordion')) return;
        var key = tile.getAttribute('data-reason-key');
        var isExpanded = tile.classList.toggle('is-expanded');
        if (key) {
            if (isExpanded) {
                expandedAttentionReasons.add(key);
            } else {
                expandedAttentionReasons.delete(key);
            }
        }
        tile.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
    };

    function attentionSheetHtml(appId, items) {
        if (!items.length) return emptySheetHtml(text('pcAttentionEmpty', 'Nobody needs attention right now'));
        var safeAppId = Number(appId || 0);
        return '<ul class="pc-act-list">' + items.map(function (item) {
            var tester = item.tester || {};
            var safeTesterId = Number(item.testerId || tester.tester_id || 0);
            var currentDay = testerDayNumber(tester);
            var linkedIcon = String(tester.reciprocal_app_icon_url || '').trim();
            var avatarMarkerHtml = linkedIcon
                ? '<img class="pc-person__avatar-linked" src="' + esc(linkedIcon) + '" alt="" loading="lazy">'
                : '<span class="pc-person__dot" aria-hidden="true"></span>';

            var metaHtml = '<span class="pc-person__reliability">' + esc(testerReliabilityLabel(tester)) + '</span>' +
                testerKarmaMetaHtml(tester);
            var manualRemindText = formatManualReminderWhen(safeAppId, safeTesterId);
            if (manualRemindText) {
                metaHtml += '<span class="pc-reminder-receipt is-manual-remind">🔔 ' +
                    esc(manualRemindText) +
                '</span>';
            }
            if (window.SmartPing && typeof window.SmartPing.isTesterPinged === 'function' && window.SmartPing.isTesterPinged(safeAppId, safeTesterId)) {
                var pingTime = window.SmartPing.getTesterPingTime(safeAppId, safeTesterId);
                metaHtml += '<span class="pc-reminder-receipt is-smart-ping">⚡ ' +
                    esc(text('pcSmartPingSentBadge', 'Пинг отправлен {time}', { time: pingTime })) +
                '</span>';
            }

            var reasons = item.reasons || [];
            var pending = reasons.filter(function (reason) {
                return reason.code === 'missed_control' && reason.proofRequested && !reason.proofReceived;
            });
            if (pending.length > 1) {
                var group = Object.assign({}, pending[0], {
                    pendingDays: Array.from(new Set(pending.map(function (reason) { return Number(reason.missedDay); }))).sort(function (a, b) { return a - b; }),
                    pendingRequests: pending.slice().sort(function (a, b) { return a.missedDay - b.missedDay; }),
                });
                reasons = reasons.filter(function (reason) {
                    return reason === pending[0] || pending.indexOf(reason) === -1;
                }).map(function (reason) { return reason === pending[0] ? group : reason; });
            }
            var stepsHtml = reasons.map(function (reason) {
                var meta = getAttentionReasonMeta(reason, tester, safeAppId, safeTesterId);
                var isExpanded = meta.hasAccordion && expandedAttentionReasons.has(meta.key);
                var headerClick = meta.hasAccordion ? ' onclick="pcToggleAttentionReason(this, event)"' : '';
                var chevronHtml = meta.hasAccordion
                    ? '<div class="pc-attention-tile__toggle" aria-hidden="true">' +
                        '<svg class="pc-attention-tile__chevron" viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/></svg>' +
                      '</div>'
                    : '';

                var drawerHtml = '';
                if (meta.hasAccordion && (meta.bodyHtml || meta.spoilerText)) {
                    var contentHtml = meta.bodyHtml || ('<p class="pc-attention-tile__desc">' + esc(meta.spoilerText) + '</p>');
                    drawerHtml = '<div class="pc-attention-tile__drawer">' +
                        '<div class="pc-attention-tile__drawer-inner">' +
                            '<div class="pc-attention-tile__content">' +
                                contentHtml +
                            '</div>' +
                        '</div>' +
                    '</div>';
                }

                var actionsBarHtml = '';
                if (meta.actions && meta.actions.length) {
                    actionsBarHtml = '<div class="pc-attention-tile__actions-bar">' +
                        meta.actions.join('') +
                    '</div>';
                }

                var subtitleLines = Array.isArray(meta.subtitle)
                    ? meta.subtitle
                    : (meta.subtitle ? String(meta.subtitle).split('\n').map(function (s) { return s.trim(); }).filter(Boolean) : []);

                var extraSub = meta.subtitleExtraHtml || '';
                var subtitleHtml = (subtitleLines.length || extraSub)
                    ? '<div class="pc-attention-tile__subtitle">' +
                        subtitleLines.map(function (line) {
                            return '<span class="pc-attention-tile__subline">' + esc(line) + '</span>';
                        }).join('') + extraSub +
                      '</div>'
                    : '';

                var tileHtml = '<div class="pc-attention-tile pc-attention-tile--' + esc(meta.code) +
                    (!meta.hasAccordion ? ' no-accordion' : '') +
                    (isExpanded ? ' is-expanded' : '') + '" data-reason-key="' + esc(meta.key) + '"' +
                    (reason.pendingDays ? ' data-pending-days="' + esc(reason.pendingDays.join(' ')) + '"' : '') +
                    ' onclick="event.stopPropagation()">' +
                    '<div class="pc-attention-tile__header"' + headerClick + '>' +
                        '<div class="pc-attention-tile__info">' +
                            '<span class="pc-attention-tile__icon" aria-hidden="true">' + meta.icon + '</span>' +
                            '<div class="pc-attention-tile__text">' +
                                '<div class="pc-attention-tile__title">' + esc(meta.title) + '</div>' +
                                subtitleHtml +
                            '</div>' +
                        '</div>' +
                        chevronHtml +
                    '</div>' +
                    drawerHtml +
                    actionsBarHtml +
                '</div>';

                var pLevel = meta.priorityLevel || 'p2';
                var nodeIcon = meta.isDone
                    ? '<svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
                    : '';

                return '<div class="pc-activity-timeline-step pc-activity-timeline-step--attention pc-activity-timeline-step--' + esc(pLevel) +
                    (meta.isDone ? ' is-completed' : ' is-pending') + '">' +
                    '<span class="pc-activity-timeline-node pc-status-circle pc-status-circle--' + esc(pLevel) + '" aria-hidden="true">' + nodeIcon + '</span>' +
                    tileHtml +
                '</div>';
            }).join('');

            var tilesHtml = '<div class="pc-activity-timeline-group">' + stepsHtml + '</div>';

            return personRowHtml({
                appId: safeAppId,
                tester: tester,
                tone: attentionTone(item),
                rowClass: 'pc-person--attention',
                nameSuffixHtml: currentDay > 0
                    ? '<span class="pc-person__time-ago pc-person__testing-day">' + esc(workspaceText('День ', 'Day ') + currentDay) + '</span>' : '',
                metaHtml: metaHtml,
                actionsHtml: '',
                avatarMarkerHtml: avatarMarkerHtml,
                extraHtml: tilesHtml,
            });
        }).join('') + '</ul>';
    }

    function compactControlSheetHtml(appId, rows, context, regularReceivedRows) {
        var allRows = (rows || []).concat(regularReceivedRows || []);
        if (!allRows.length) return emptySheetHtml(text('pcControlEmpty', 'No reports today'));
        return '<ul class="pc-act-list">' +
            allRows.map(function (row) { return controlRowHtml(appId, row, context); }).join('') +
        '</ul>';
    }

    function rosterSourceHtml(appId) {
        var source = document.getElementById('pc-roster-source-' + Number(appId || 0));
        return source ? source.innerHTML : '';
    }

    function testersNowHtml(project) {
        var html = rosterSourceHtml(project && project.id);
        if (html) return html;
        // First paint of the card happens before the hidden roster node is in
        // the document. Leave the pane blank; mount() fills it on the same tick.
        return '';
    }

    function reportChipIcon(key) {
        if (key === 'value') return filterIcon('contribution');
        if (key === 'screens') return filterIcon('control');
        return '<svg class="pc-report-toggle__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 8v5l3 2"/></svg>';
    }

    function reportInfoButtonHtml() {
        return '<button type="button" class="pc-activity__info pc-report-toggle__info" aria-label="' +
            esc(text('pcHintInfoAria', 'Filter criteria')) +
            '" onclick="event.stopPropagation(); pcShowFilterCriteria(\'control\')"><svg viewBox="0 0 16 16" width="10" height="10"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.3"/><path fill="currentColor" d="M7.25 5a.75.75 0 1 1 1.5 0 .75.75 0 0 1-1.5 0ZM8.5 11.5h-1V7h1v4.5Z"/></svg></button>';
    }

    function reportConstructorHtml(appId, project) {
        var counts = reportGroupCounts(activityCounts(project));
        var enabled = enabledReportGroups(readPrefs(appId), counts);
        var chips = [
            { key: 'value', label: text('pcReportChipValue', 'Ценные') },
            { key: 'screens', label: text('pcReportChipScreens', 'Базовые') },
            { key: 'waiting', label: text('pcReportChipWaiting', 'Ждём') },
        ].filter(function (chip) { return counts[chip.key] > 0; });
        return '<div class="pc-report-toggles" role="group" aria-label="' + esc(text('pcFilterControl', 'Отчёты')) + '">' +
            chips.map(function (chip) {
                var on = !!enabled[chip.key];
                return '<button type="button" class="pc-report-toggle' + (on ? ' is-on' : '') + '" aria-pressed="' + (on ? 'true' : 'false') + '" onclick="event.stopPropagation(); pcToggleReportSection(' + Number(appId) + ',\'' + chip.key + '\')">' +
                    reportChipIcon(chip.key) +
                    '<span>' + esc(chip.label) + '</span>' +
                    '<strong>' + counts[chip.key] + '</strong>' +
                '</button>';
            }).join('') +
            reportInfoButtonHtml() +
        '</div>';
    }

    function reportSectionHtml(appId, key, title, count, bodyHtml) {
        var folded = !!(readPrefs(appId).reportFolded && readPrefs(appId).reportFolded[key]);
        return '<section class="pc-report-section' + (folded ? ' is-folded' : '') + '" data-report-section="' + key + '">' +
            '<button type="button" class="pc-report-section__head" aria-expanded="' + (folded ? 'false' : 'true') + '" onclick="event.stopPropagation(); pcFoldReportSection(' + Number(appId) + ',\'' + key + '\')">' +
                '<svg class="pc-report-section__chevron" viewBox="0 0 12 12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="m2.5 4.5 3.5 3.5 3.5-3.5"/></svg>' +
                reportChipIcon(key) +
                '<span>' + esc(title) + '</span>' +
                '<strong>' + count + '</strong>' +
            '</button>' +
            '<div class="pc-report-section__body"' + (folded ? ' hidden' : '') + '>' + bodyHtml + '</div>' +
        '</section>';
    }

    function prepareWaitingAssessments(appId, rows) {
        var project = projectById(appId);
        (rows || []).forEach(function (row) {
            if (!row || row.activityAssessment) return;
            var assessment = calculateTesterControlActivityAssessment(row, project);
            row.activityAssessment = assessment;
            row.activity_assessment = assessment;
            if (row.tester) {
                row.tester.activityAssessment = assessment;
                row.tester.activity_assessment = assessment;
            }
        });
    }

    function reportsNowHtml(appId, data, context) {
        var sections = reportSections(data);
        var counts = reportGroupCounts(data);
        var enabled = enabledReportGroups(readPrefs(appId), counts);
        prepareWaitingAssessments(appId, sections.waiting);
        var html = '';
        if (enabled.value && counts.value) {
            html += reportSectionHtml(
                appId,
                'value',
                text('pcReportSectionValue', 'Ценные'),
                counts.value,
                contributionSheetHtml(appId, sections.value, context)
            );
        }
        if (enabled.screens && counts.screens) {
            html += reportSectionHtml(
                appId,
                'screens',
                text('pcReportSectionScreens', 'Базовые'),
                counts.screens,
                '<ul class="pc-act-list pc-activity-control">' +
                    sections.screens.map(function (row) { return controlRowHtml(appId, row, context); }).join('') +
                '</ul>'
            );
        }
        if (enabled.waiting && counts.waiting) {
            html += reportSectionHtml(
                appId,
                'waiting',
                text('pcReportSectionWaiting', 'Ожидаем контрольный отчёт'),
                counts.waiting,
                '<ul class="pc-act-list pc-activity-control">' +
                    sections.waiting.map(function (row) { return controlRowHtml(appId, row, context); }).join('') +
                '</ul>'
            );
        }
        return html || emptySheetHtml(text('pcControlEmpty', 'No reports today'));
    }

    function nowHtmlForFilter(project, filter, data, context) {
        if (filter === 'attention') return attentionSheetHtml(project.id, data.attention, context);
        if (filter === 'control' || filter === 'contribution') return reportsNowHtml(project.id, data, context);
        return testersNowHtml(project);
    }

    function testersSheetHtml(project) {
        var roster = rosterSourceHtml(project && project.id) || emptySheetHtml(text('pcAllTestersHint', 'No testers yet'));
        return '<div id="pc-activity-state-pane" class="pc-activity-pane">' + roster + '</div>' +
            '<div id="pc-activity-history" class="pc-activity-history" hidden></div>';
    }

    function activityCounts(project) {
        var entry = getCacheEntry(Number(project.id));
        // A background refresh keeps the last complete snapshot in `control` /
        // `others`. Continue using it until the new response is complete: the
        // activity filters must not briefly disappear while a card is refreshed.
        var hydrated = !!(entry && !entry.error && entry.loadedAt > 0);
        var rosterControl = hydrated ? filterControlRows(project, entry.control) : fallbackControlRows(project);
        var rosterOthers = hydrated ? filterControlRows(project, entry.others || []) : [];
        var controlRows = rosterControl.filter(controlRowStaysInReports);
        var regularReportRows = rosterOthers.filter(function (row) {
            return row && row.received && !isControlDay(Number(row.day || 0)) && regularScreenshotRow(row);
        });
        return {
            entry: entry,
            hydrated: hydrated,
            loading: !!(entry && entry.loading),
            error: !!(entry && entry.error),
            rosterCount: (project && project.testers || []).filter(function (tester) {
                return tester && (!project || project.phase!=='live' || tester.is_live_tester || tester.connection_type==='live' || tester.live_bridge) && !tester.is_left_soft && !tester.is_guest_tester && !tester.is_external;
            }).length,
            controlRows: controlRows,
            regularReportRows: regularReportRows,
            controlDone: controlRows.filter(function (row) { return row.received; }).length,
            shortScreenshotCount: shortScreenshotReportCount(rosterControl.concat(rosterOthers)),
            plainScreenshotRows: rosterControl.concat(rosterOthers).filter(plainScreenshotRow),
            controlDueCount: distinctTesterCount(rosterControl),
            contribution: collectContribution(
                hydrated ? (entry.control || []) : [],
                hydrated ? (entry.others || []) : [],
                project
            ),
            attention: collectAttention(project),
        };
    }

    function emptyModes() {
        return { contribution: 'now', attention: 'now', control: 'now', testers: 'now' };
    }

    function defaultActivityPrefs() {
        return { filter: 'testers', modes: emptyModes(), touched: false };
    }

    function readPrefs(appId) {
        var key = PREFS_PREFIX + Number(appId || 0);
        var raw = '';
        try {
            raw = localStorage.getItem(key) || '';
        } catch (_) {
            return defaultActivityPrefs();
        }
        if (!raw) return defaultActivityPrefs();
        var parsed = {};
        try {
            parsed = JSON.parse(raw) || {};
        } catch (_) {
            return defaultActivityPrefs();
        }
        if (parsed.touched !== true) return defaultActivityPrefs();
        var modes = emptyModes();
        var stored = parsed.modes && typeof parsed.modes === 'object' ? parsed.modes : {};
        ACTIVITY_FILTERS.forEach(function (modeKey) {
            modes[modeKey] = stored[modeKey] === 'history' ? 'history' : 'now';
        });
        var filter = parsed.filter === 'contribution' ? 'control' : parsed.filter;
        var reportSections = null;
        if (parsed.filter === 'contribution') {
            reportSections = { value: true, screens: false, waiting: false };
        } else if (parsed.reportSections && typeof parsed.reportSections === 'object') {
            reportSections = {};
            REPORT_GROUPS.forEach(function (key) {
                if (parsed.reportSections[key] == null) return;
                reportSections[key] = parsed.reportSections[key] !== false;
            });
        }
        var reportFolded = {};
        if (parsed.reportFolded && typeof parsed.reportFolded === 'object') {
            REPORT_GROUPS.forEach(function (key) {
                reportFolded[key] = parsed.reportFolded[key] === true;
            });
        }
        return {
            filter: ACTIVITY_FILTERS.indexOf(filter) !== -1 ? filter : 'testers',
            modes: modes,
            reportSections: reportSections,
            reportFolded: reportFolded,
            touched: true,
        };
    }

    function writePrefs(appId, prefs) {
        try {
            var payload = {
                filter: prefs.filter,
                modes: prefs.modes,
                touched: true,
            };
            if (prefs.reportSections && typeof prefs.reportSections === 'object') {
                payload.reportSections = prefs.reportSections;
            }
            if (prefs.reportFolded && typeof prefs.reportFolded === 'object') {
                payload.reportFolded = prefs.reportFolded;
            }
            localStorage.setItem(PREFS_PREFIX + Number(appId || 0), JSON.stringify(payload));
        } catch (_) {}
    }

    var PARTICIPANTS_COLLAPSED_PREFIX = 'pc_participants_collapsed_';

    function isParticipantsCollapsed(appId) {
        var safeAppId = Number(appId || 0);
        try {
            var val = localStorage.getItem(PARTICIPANTS_COLLAPSED_PREFIX + safeAppId);
            if (val === '0' || val === 'false') return false;
            if (val === '1' || val === 'true') return true;
        } catch (_) {}
        // Default state: collapsed to emphasize results and coverage
        return true;
    }

    function setParticipantsCollapsed(appId, collapsed) {
        var safeAppId = Number(appId || 0);
        try {
            localStorage.setItem(PARTICIPANTS_COLLAPSED_PREFIX + safeAppId, collapsed ? '1' : '0');
        } catch (_) {}
    }

    function pcToggleParticipantsCollapse(appId, explicitState) {
        var safeAppId = Number(appId || 0);
        var nextState = (typeof explicitState === 'boolean') ? explicitState : !isParticipantsCollapsed(safeAppId);
        setParticipantsCollapsed(safeAppId, nextState);
        var root = document.getElementById('pc-today-' + safeAppId);
        var project = projectById(safeAppId);
        if (root && project) {
            root.innerHTML = innerHtml(project);
            afterPaint(safeAppId);
        }
        if (window.tg && window.tg.HapticFeedback) {
            window.tg.HapticFeedback.selectionChanged();
        }
    }
    window.pcToggleParticipantsCollapse = pcToggleParticipantsCollapse;

    function pcSelectSpecialTabAndExpand(appId, tabKey) {
        var safeAppId = Number(appId || 0);
        var card = document.getElementById('project-card-' + safeAppId);
        var workspace = window.LiveProjectWorkspace?.open(safeAppId, 'team');
        if (!workspace && card && card.classList.contains('card-collapsed')) {
            card.classList.remove('card-collapsed');
            try {
                localStorage.setItem('project_card_collapsed_' + safeAppId, 'false');
            } catch (_) {}
            var chevron = card.querySelector('.card-expand-chevron');
            if (chevron) chevron.classList.remove('is-collapsed');
        }
        setParticipantsCollapsed(safeAppId, false);
        var prefs = readPrefs(safeAppId);
        prefs.filter = tabKey;
        prefs.touched = true;
        writePrefs(safeAppId, prefs);
        var root = document.getElementById('pc-today-' + safeAppId);
        var project = projectById(safeAppId);
        if (root && project) {
            root.innerHTML = innerHtml(project);
            afterPaint(safeAppId);
        }
        if (window.tg && window.tg.HapticFeedback) {
            window.tg.HapticFeedback.selectionChanged();
        }
    }
    window.pcSelectSpecialTabAndExpand = pcSelectSpecialTabAndExpand;

    function pcOnTodayLabelClick(appId) {
        var safeAppId = Number(appId || 0);
        var card = document.getElementById('project-card-' + safeAppId);
        var workspace = window.LiveProjectWorkspace?.open(safeAppId, 'team');
        if (!workspace && card && card.classList.contains('card-collapsed')) {
            card.classList.remove('card-collapsed');
            try {
                localStorage.setItem('project_card_collapsed_' + safeAppId, 'false');
            } catch (_) {}
            var chevron = card.querySelector('.card-expand-chevron');
            if (chevron) chevron.classList.remove('is-collapsed');
        }
        pcToggleParticipantsCollapse(safeAppId, false);
    }
    window.pcOnTodayLabelClick = pcOnTodayLabelClick;

    function visibleFilters(data) {
        var list = ['testers'];
        if (data.attention && data.attention.length) list.push('attention');
        if (filterCount('control', data) > 0) list.push('control');
        return list;
    }

    function resolvedFilter(prefs, data) {
        var visible = visibleFilters(data);
        if (visible.indexOf(prefs.filter) !== -1) return prefs.filter;
        return 'testers';
    }

    function scopeForFilter(filter, data, appId) {
        if (filter === 'testers') return { testerIds: null, progressIds: null };
        var rows = filter === 'attention' ? (data.attention || []) : visibleReportRows(data, readPrefs(appId));
        var testerIds = [];
        var progressIds = [];
        rows.forEach(function (item) {
            var testerId = Number(item.testerId || (item.tester && (item.tester.tester_id || item.tester.id)) || 0);
            var progressId = Number(item.progressId || (item.tester && item.tester.progress_id) || 0);
            if (testerId > 0) testerIds.push(testerId);
            if (progressId > 0) progressIds.push(progressId);
        });
        // A filtered card can be rendered before its tester mapping has been
        // hydrated. Passing two empty arrays to Testing Control then filters
        // every loaded row out and leaves the History pane blank. In that
        // transient case show the project history instead of an empty pane.
        return {
            testerIds: testerIds.length ? testerIds : null,
            progressIds: progressIds.length ? progressIds : null,
        };
    }

    function hintForFilter(filter) {
        if (filter === 'contribution') {
            return text('pcHintContribution', 'Today they went beyond a check-in: feedback, a video, a written report, or a full set of 5 screenshots.');
        }
        if (filter === 'attention') {
            return text('pcHintAttention', 'Риски срыва и пропуски активности');
        }
        if (filter === 'control') {
            return text('pcHintControl', 'Control reports due today and regular reports received today');
        }
        return text('pcHintAll', 'Everyone in the current test.');
    }

    function criteriaForFilter(filter) {
        if (filter === 'contribution') {
            return text('pcHintCriteriaContribution', 'Value: feedback, a video, a report with text, or a full set of 5 screenshots. Shorter screenshot series stay in Reports.');
        }
        if (filter === 'attention') {
            return text('pcHintCriteriaAttention', 'Внимание: участники, требующие реакции. Пропуски чекинов (от 1 дня для должников и инвайтов, от 2 дней для взаимки), выходы из проекта, сорванные контрольные отчёты и нарушенные связи. При 3+ пропусках партнёра доступен выход из его теста без штрафа.');
        }
        if (filter === 'control') {
            return text('pcHintCriteriaControl', 'Reports: control reports due today (days 1, 4, 7, 10, 14) and regular reports received today.');
        }
        return text('pcHintCriteriaAll', 'All: the full current roster of this test.');
    }

    function hasCriticalAttentionIssue(items) {
        return (items || []).some(function (item) {
            var reasons = item && item.reasons || [];
            return reasons.some(function (r) {
                var code = String(r && r.code || '').toLowerCase();
                if (code === 'tester_left') return true;
                if (code === 'missed_control') {
                    var proofRequested = Boolean(r.proofRequested || r.proof_requested);
                    var proofReceived = Boolean(r.proofReceived || r.proof_uploaded);
                    return !proofRequested && !proofReceived;
                }
                if (code === 'skips' && Number(r.skips || (item.tester && item.tester.consecutive_skips) || 0) >= 3) return true;
                if (code === 'not_opened') {
                    return String(r.phase || '') === 'critical' || Number(r.days || 0) >= 4;
                }
                return false;
            });
        });
    }

    function reportSections(data) {
        var value = (data && data.contribution || []).slice();
        var valueIds = {};
        value.forEach(function (item) {
            valueIds[Number(item && item.testerId || 0)] = true;
        });
        var screens = [];
        var screenIds = {};
        (data && data.plainScreenshotRows || []).forEach(function (row) {
            var id = Number(row && row.testerId || 0);
            if (id <= 0 || valueIds[id] || screenIds[id]) return;
            screenIds[id] = true;
            screens.push(row);
        });
        var waiting = [];
        var waitingIds = {};
        (data && data.controlRows || []).forEach(function (row) {
            if (!row || row.received) return;
            var id = Number(row.testerId || 0);
            if (id <= 0 || valueIds[id] || screenIds[id] || waitingIds[id]) return;
            waitingIds[id] = true;
            waiting.push(row);
        });
        return { value: value, screens: screens, waiting: waiting };
    }

    function reportGroupCounts(data) {
        var sections = reportSections(data);
        return {
            value: sections.value.length,
            screens: sections.screens.length,
            waiting: sections.waiting.length,
        };
    }

    function enabledReportGroups(prefs, counts) {
        var stored = prefs && prefs.reportSections;
        var enabled = {};
        REPORT_GROUPS.forEach(function (key) {
            if (!counts || counts[key] <= 0) enabled[key] = false;
            else if (!stored || stored[key] == null) enabled[key] = true;
            else enabled[key] = stored[key] !== false;
        });
        var anyOn = REPORT_GROUPS.some(function (key) { return enabled[key]; });
        if (!anyOn) {
            REPORT_GROUPS.forEach(function (key) {
                enabled[key] = !!(counts && counts[key] > 0);
            });
        }
        return enabled;
    }

    function visibleReportRows(data, prefs) {
        var sections = reportSections(data);
        var enabled = enabledReportGroups(prefs, reportGroupCounts(data));
        var rows = [];
        REPORT_GROUPS.forEach(function (key) {
            if (enabled[key]) rows = rows.concat(sections[key] || []);
        });
        return rows;
    }

    function reportedPeopleCount(data) {
        var counts = reportGroupCounts(data);
        return counts.value + counts.screens;
    }

    function controlShowsRatio(data) {
        return Number(data && data.controlDueCount || 0) > 0;
    }

    function filterCount(key, data) {
        if (key === 'contribution') return (data && data.contribution || []).length;
        if (key === 'attention') return (data && data.attention || []).length;
        if (key === 'control') {
            var counts = reportGroupCounts(data);
            return counts.value + counts.screens + counts.waiting;
        }
        return Math.max(0, Number(data && data.rosterCount || 0));
    }

    function filterBadgeText(key, data) {
        if (key === 'control') {
            var reported = reportedPeopleCount(data);
            var due = Number(data && data.controlDueCount || 0);
            return due > 0 ? (reported + '/' + due) : String(reported);
        }
        return String(filterCount(key, data));
    }

    function activityPercentColor(project) {
        if (!project || typeof getProjectDailyProgressMeta !== 'function') return '';
        var meta = null;
        try { meta = getProjectDailyProgressMeta(project); } catch (_) { return ''; }
        var color = String(meta && meta.teamActivityColor || '').trim();
        if (/^#[0-9a-fA-F]{3,8}$/.test(color) || /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/.test(color)) {
            return color;
        }
        return '';
    }

    function filterBadgeHtml(key, data, project) {
        if (key !== 'control') return esc(String(filterCount(key, data)));
        var reported = reportedPeopleCount(data);
        var due = Number(data && data.controlDueCount || 0);
        if (due <= 0) return esc(String(reported));
        var style = '';
        if (reported > due) {
            var color = activityPercentColor(project);
            if (color) style = ' style="--pc-activity-ratio-x:' + color + '"';
        }
        return '<span class="pc-activity__ratio-x"' + style + '>' + reported + '</span>/' + due;
    }

    function filterIcon(key) {
        var paths = {
            testers: '<circle cx="8" cy="9" r="3"/><circle cx="16.5" cy="8" r="2.5"/><path d="M2.8 19c.4-3.4 2.2-5.2 5.2-5.2s4.8 1.8 5.2 5.2M13 14.2c1-.9 2.2-1.3 3.6-1.3 2.6 0 4.1 1.7 4.5 4.6"/>',
            contribution: '<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/><path d="M7.828 13.07A3 3 0 0 1 12 8.764a3 3 0 0 1 5.004 2.224 3 3 0 0 1-.832 2.083l-3.447 3.62a1 1 0 0 1-1.45-.001z"/>',
            attention: '<path d="M12 3.2 21 19H3z"/><path d="M12 8.3v5.3M12 16.9h.01"/>',
            control: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
        };
        return '<svg class="pc-activity__filter-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[key] + '</svg>';
    }

    var lastSeenTabSignatures = new Map();

    function computeTabSignature(key, data) {
        if (!data) return '';
        if (key === 'contribution') {
            var items = data.contribution || [];
            return items.length + ':' + items.map(function (item) {
                return (item.testerId || 0) + '-' + (item.reasons || []).map(function (r) {
                    return (r.kind || '') + (r.proofId || 0) + (r.feedbackId || 0);
                }).join(',');
            }).join(';');
        }
        if (key === 'attention') {
            var items = data.attention || [];
            return items.length + ':' + items.map(function (item) {
                return (item.tester_id || 0) + '-' + (item.reasons || []).map(function (r) {
                    return r.code || '';
                }).join(',');
            }).join(';');
        }
        if (key === 'control') {
            var sections = reportSections(data);
            return REPORT_GROUPS.map(function (group) {
                return (sections[group] || []).map(function (row) {
                    var reasonSig = (row.reasons || []).map(function (reason) {
                        return (reason.kind || reason.code || '') + (reason.proofId || 0) + (reason.feedbackId || 0);
                    }).join('.');
                    return (row.testerId || 0) + '-' + (row.proofId || 0) + '-' + reasonSig;
                }).join(',');
            }).join('|');
        }
        return '';
    }

    function markTabSeen(appId, key, data) {
        var sig = computeTabSignature(key, data);
        lastSeenTabSignatures.set(Number(appId) + ':' + key, sig);
    }

    function filterLabel(key) {
        if (key === 'contribution') return text('pcFilterContribution', 'Contribution');
        if (key === 'attention') return text('pcFilterAttention', 'Attention');
        if (key === 'control') return text('pcFilterControl', 'Reports');
        return text('pcFilterAll', 'All');
    }

    function tabIsUnread(appId, key, isActive, count, data) {
        if (key === 'testers' || isActive || count < 1) return false;
        var tabKey = Number(appId) + ':' + key;
        if (!lastSeenTabSignatures.has(tabKey)) return true;
        return lastSeenTabSignatures.get(tabKey) !== computeTabSignature(key, data);
    }

    function syncFilterButtonState(btn, appId, key, active, data) {
        var count = filterCount(key, data || {});
        var badge = filterBadgeText(key, data || {});
        var isActive = key === active;
        if (isActive) markTabSeen(appId, key, data);
        var hasUnread = tabIsUnread(appId, key, isActive, count, data);
        var isAttentionWarn = (key === 'attention') && hasCriticalAttentionIssue(data && data.attention);
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        btn.setAttribute('aria-label', filterLabel(key) + ' ' + badge);
        var countEl = btn.querySelector('.pc-activity__count');
        if (countEl) {
            countEl.innerHTML = filterBadgeHtml(key, data, projectById(appId));
            countEl.classList.toggle('is-ratio', key === 'control' && controlShowsRatio(data));
            countEl.classList.toggle('is-warn', !!isAttentionWarn);
            countEl.classList.toggle('has-unread', !!hasUnread);
        }
    }

    function syncFilterbar(filterbarEl, appId, visible, active, data, project) {
        var filtersEl = filterbarEl && filterbarEl.querySelector('.pc-activity__filters');
        var buttons = filtersEl ? Array.prototype.slice.call(filtersEl.querySelectorAll('[data-activity-filter]')) : [];
        var keys = buttons.map(function (btn) { return btn.getAttribute('data-activity-filter'); });
        if (!filterbarEl || keys.join() !== (visible || []).join()) {
            var next = document.createElement('div');
            next.innerHTML = filterbarHtml(appId, visible, active, data, project);
            if (next.firstChild && filterbarEl) filterbarEl.replaceWith(next.firstChild);
            return;
        }
        buttons.forEach(function (btn) {
            syncFilterButtonState(btn, appId, btn.getAttribute('data-activity-filter'), active, data);
        });
    }

    function filtersHtml(appId, visible, active, data, project) {
        visible = visible && visible.length ? visible : ['testers'];
        project = project || projectById(appId);
        return '<div class="pc-activity__filters tabs-row" role="tablist" aria-label="' + esc(workspaceText('Участники тестирования', 'Test participants')) + '">' +
            visible.map(function (key) {
                var count = filterCount(key, data || {});
                var badge = filterBadgeText(key, data || {});
                var isActive = key === active;
                if (isActive) markTabSeen(appId, key, data);
                var hasUnread = tabIsUnread(appId, key, isActive, count, data);
                var isAttentionWarn = (key === 'attention') && hasCriticalAttentionIssue(data && data.attention);
                var countHtml = '<span class="pc-activity__count' + (key === 'control' && controlShowsRatio(data) ? ' is-ratio' : '') + (isAttentionWarn ? ' is-warn' : '') + (hasUnread ? ' has-unread' : '') + '">' + filterBadgeHtml(key, data, project) + '</span>';
                return '<button type="button" class="tab-item pc-activity__filter' + (isActive ? ' is-active' : '') +
                    '" data-activity-filter="' + key +
                    '" role="tab" aria-controls="pc-activity-list-' + Number(appId) + '" aria-selected="' + (isActive ? 'true' : 'false') +
                    '" aria-label="' + esc(filterLabel(key) + ' ' + badge) +
                    '" onclick="event.stopPropagation(); pcSetActivityFilter(' + Number(appId) + ', \'' + key + '\')">' +
                    filterIcon(key) +
                    '<span class="pc-activity__filter-label">' + esc(filterLabel(key)) + '</span>' +
                    countHtml +
                    '</button>';
            }).join('') +
        '</div>';
    }

    function karmaButtonHtml(project) {
        var appId = Number(project && project.id || 0);
        var avail = karmaAvailability(project);
        var karmaMax = avail.max;
        var karmaAvail = avail.available;
        var karmaIcon = typeof window.karmaIconHtml === 'function'
            ? window.karmaIconHtml('karma-yin-icon--inline')
            : '<span class="rewards-icon-glyph">☯</span>';

        return '<button type="button" class="rewards-chip-btn pc-activity__karma" ' +
            'title="' + esc(workspaceText('Наградить тестера', 'Reward a tester')) + '" ' +
            'aria-label="' + esc(workspaceText('Наградить тестера. Доступно ', 'Reward a tester. Available ') + karmaAvail + '/' + karmaMax) + '" ' +
            'onclick="event.stopPropagation(); ' +
            (typeof openKarmaDistribution === 'function'
                ? ('openKarmaDistribution(' + appId + ')')
                : 'void 0') +
            '">' +
            '<span class="rewards-icon">' + karmaIcon + '</span>' +
            '<span class="rewards-text"><b>' + karmaAvail + '/' + karmaMax + '</b></span>' +
            '<span class="rewards-arrow" aria-hidden="true">↗</span>' +
        '</button>';
    }

    function filterbarHtml(appId, visible, active, data, project) {
        return '<div class="pc-activity__filterbar">' +
            filtersHtml(appId, visible, active, data, project) +
            karmaButtonHtml(project) +
        '</div>';
    }

    function karmaAvailability(project) {
        if (typeof window.getProjectKarmaPools === 'function') {
            var pools = window.getProjectKarmaPools(project) || {};
            return {
                available: Math.max(0, Number(pools.thanksAvailable || 0) + Number(pools.specialAvailable || 0)),
                max: Math.max(0, Number(pools.thanksMax || 0) + Number(pools.specialMax || 0)),
            };
        }
        var max = Math.max(0, Number(project && project.likes_max || 0));
        var used = Math.max(0, Number(project && project.likes_used || 0));
        return {
            available: Math.max(0, max - used),
            max: max,
        };
    }

    function workspaceText(ru, en) {
        return typeof lang !== 'undefined' && lang === 'ru' ? ru : en;
    }

    function captionHtml(appId, filter, mode, project) {
        var historyOn = mode === 'history';

        var histBtn = '<div class="pc-activity__mode pc-activity__mode-pill" role="group" aria-label="' + esc(workspaceText('Период просмотра', 'View period')) + '">' +
            ['now', 'history'].map(function (key) {
                return '<button type="button" aria-pressed="' + (mode === key) + '" class="mode-pill-btn pc-activity__mode-btn' + (mode === key ? ' is-active' : '') +
                    '" onclick="event.stopPropagation(); pcSetActivityMode(' + Number(appId) + ',\'' + key + '\')">' +
                    esc(key === 'now' ? workspaceText('Сейчас', 'Now') : workspaceText('История', 'History')) + '</button>';
            }).join('') + '</div>';

        var hints = {
            contribution: workspaceText('Фидбэк, видео, текст и максимальные серии', 'Feedback, video, notes, and maximum sets'),
            attention: text('pcHintAttention', 'Риски срыва и пропуски активности'),
            control: text('pcHintControl', 'Обязательные контрольные отчёты сегодня'),
            testers: workspaceText('Текущий состав команды', 'Current team'),
        };
        var hintText = historyOn ? workspaceText('Выбранная категория за всё время', 'Selected category over time') : hints[filter];
        var hintHtml = filter === 'control'
            ? reportConstructorHtml(appId, project)
            : (hintText ? (
            '<div class="pc-activity__hint-wrap" onclick="event.stopPropagation(); pcShowFilterCriteria(\'' + filter + '\')" role="button" tabindex="0" title="' + esc(text('pcHintInfoAria', 'Критерии фильтра · Нажмите для подробностей')) + '">' +
                '<div class="pc-activity__hint-scroll">' +
                    '<span class="pc-activity__hint-text">' + esc(hintText) + '</span>' +
                    '<button type="button" class="pc-activity__info" aria-label="' +
                        esc(text('pcHintInfoAria', 'Filter criteria')) +
                        '" onclick="event.stopPropagation(); pcShowFilterCriteria(\'' + filter + '\')"><svg viewBox="0 0 16 16" width="10" height="10"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.3"/><path fill="currentColor" d="M7.25 5a.75.75 0 1 1 1.5 0 .75.75 0 0 1-1.5 0ZM8.5 11.5h-1V7h1v4.5Z"/></svg></button>' +
                '</div>' +
            '</div>'
        ) : '<div class="pc-activity__hint-wrap"></div>');

        return '<div class="pc-activity__caption pc-activity__subbar">' +
            hintHtml +
            '<div class="pc-activity__actions">' +
                histBtn +
            '</div>' +
        '</div>';
    }

    function workspaceListHtml(project, filter, mode, data, context) {
        var safeId = Number(project.id);
        return '<div class="pc-activity__list" id="pc-activity-list-' + safeId + '" role="tabpanel">' +
            '<div class="pc-activity__now" id="pc-activity-now-' + safeId + '"' + (mode === 'now' ? '' : ' hidden') + '>' +
                nowHtmlForFilter(project, filter, data, context) +
            '</div>' +
            '<div class="pc-activity-history" id="pc-activity-history-' + safeId + '"' + (mode === 'history' ? '' : ' hidden') + '></div>' +
        '</div>';
    }

    async function loadFilterHistory(appId, filter, data) {
        var pane = document.getElementById('pc-activity-history-' + Number(appId));
        if (!pane) return;
        var scope = scopeForFilter(filter, data, appId);
        if (typeof window.renderTestingControlHistoryInto === 'function') {
            pane.innerHTML = '<div class="pc-activity-empty">' + esc(text('pcActivityHistoryLoading', 'Loading history…')) + '</div>';
            try {
                var loaded = await window.renderTestingControlHistoryInto(pane, appId, {
                    archived: false,
                    testerIds: scope.testerIds,
                    progressIds: scope.progressIds,
                });
                // The feature may be temporarily unavailable while the card is
                // already visible. Keep a useful empty state rather than a blank
                // History pane.
                if (loaded === false && pane.isConnected) {
                    pane.innerHTML = '<div class="pc-activity-empty">' + esc(text('testingControlEmpty', 'There are no testers in this run yet.')) + '</div>';
                }
            } catch (_) {
                if (pane.isConnected) {
                    pane.innerHTML = '<div class="pc-activity-empty">' + esc(text('testingControlLoadError', 'Could not load testing progress.')) + '</div>';
                }
            }
        } else {
            pane.innerHTML = '<div class="pc-activity-empty">' + esc(text('testingControlEmpty', 'There are no testers in this run yet.')) + '</div>';
        }
    }

    function afterPaint(appId) {
        var project = projectById(appId);
        if (!project) return;
        var data = activityCounts(project);
        var prefs = readPrefs(appId);
        var filter = resolvedFilter(prefs, data);
        if (window.SmartPing && typeof window.SmartPing.sync === 'function') {
            window.SmartPing.sync(appId, filter);
        }
        ensureAttentionSafeBreakTimerTick();
        refreshAttentionSafeBreakTimers();
        var mode = prefs.modes[filter] || 'now';
        if (mode === 'history') {
            loadFilterHistory(appId, filter, data);
            stopKarmaSparkle(Number(appId));
        } else if (filter === 'control' || filter === 'contribution') {
            loadControlReminderStatus(Number(appId));
            var reportCounts = reportGroupCounts(data);
            var reportEnabled = enabledReportGroups(prefs, reportCounts);
            if (reportEnabled.value && reportCounts.value > 0) initKarmaSparkleCycle(Number(appId));
            else stopKarmaSparkle(Number(appId));
        } else {
            stopKarmaSparkle(Number(appId));
        }
        var card = document.getElementById('project-card-' + Number(appId || 0));
        if (card) {
            var teamSlot = card.querySelector('.pc-team-collapsed-slot');
            if (teamSlot && typeof buildProjectTeamCollapsedBar === 'function') {
                teamSlot.innerHTML = buildProjectTeamCollapsedBar(project);
            }
        }
    }

    function prefersReducedMotion() {
        return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function refreshControlReminderUi(appId) {
        var safeAppId = Number(appId || 0);
        var folder = document.querySelector('#pc-today-' + safeAppId + ' .pc-activity__folder-body');
        var nowEl = document.getElementById('pc-activity-now-' + safeAppId);
        if (!folder || folder.getAttribute('data-active-filter') !== 'control' || !nowEl || nowEl.hidden) return;
        var project = projectById(safeAppId);
        if (!project) return;
        var data = activityCounts(project);
        var next = document.createElement('div');
        next.innerHTML = reportsNowHtml(project.id, data, contextFor(project));
        var currentPanel = nowEl.querySelector('.pc-control-reminder-panel');
        var nextPanel = next.querySelector('.pc-control-reminder-panel');
        if (currentPanel && nextPanel) currentPanel.replaceWith(nextPanel);
        else if (!currentPanel && nextPanel) {
            var pending = nowEl.querySelector('.pc-control-section--pending');
            if (pending) pending.insertAdjacentElement('afterend', nextPanel);
            else nowEl.insertBefore(nextPanel, nowEl.firstChild);
        } else if (currentPanel && !nextPanel) {
            currentPanel.remove();
        }
        // Keep row actions (including the custom reminder bell) mounted.
        // Only reminder receipts in meta may change after the status fetch.
        Array.prototype.forEach.call(next.querySelectorAll('.pc-person[data-tester-id]'), function (row) {
            var current = nowEl.querySelector('.pc-person[data-tester-id="' + row.getAttribute('data-tester-id') + '"]');
            if (!current) return;
            var curMeta = current.querySelector('.pc-person__meta');
            var nextMeta = row.querySelector('.pc-person__meta');
            if (curMeta && nextMeta && curMeta.innerHTML !== nextMeta.innerHTML) {
                curMeta.innerHTML = nextMeta.innerHTML;
            }
        });
    }

    function refreshActivityWorkspace(appId, options) {
        var safeAppId = Number(appId || 0);
        var root = document.getElementById('pc-today-' + safeAppId);
        var project = projectById(safeAppId);
        if (!root || !project) return;
        var shell = root.querySelector('.pc-activity');
        var insetCard = shell && shell.querySelector('.participants-inset-card');
        var isCurrentlyCollapsed = isParticipantsCollapsed(safeAppId);
        var isDomCollapsed = shell && shell.classList.contains('is-participants-collapsed');
        if (!shell || !insetCard || isCurrentlyCollapsed || isDomCollapsed !== isCurrentlyCollapsed) {
            root.innerHTML = innerHtml(project);
            afterPaint(safeAppId);
            return;
        }
        var data = activityCounts(project);
        var prefs = readPrefs(safeAppId);
        var filter = resolvedFilter(prefs, data);
        if (window.SmartPing && typeof window.SmartPing.sync === 'function') {
            window.SmartPing.sync(safeAppId, filter);
        }
        var mode = prefs.modes[filter] || 'now';
        var context = contextFor(project);

        var filterbarEl = shell.querySelector('.pc-activity__filterbar');
        var folderBodyEl = shell.querySelector('.pc-activity__folder-body');
        var captionEl = shell.querySelector('.pc-activity__caption');
        var nowEl = document.getElementById('pc-activity-now-' + safeAppId);
        var histEl = document.getElementById('pc-activity-history-' + safeAppId);
        var visible = visibleFilters(data);
        if (filterbarEl) syncFilterbar(filterbarEl, safeAppId, visible, filter, data, project);
        if (folderBodyEl) folderBodyEl.setAttribute('data-active-filter', filter);
        if (captionEl) {
            var nextCaption = document.createElement('div');
            nextCaption.innerHTML = captionHtml(safeAppId, filter, mode, project);
            if (nextCaption.firstChild) {
                captionEl.replaceWith(nextCaption.firstChild);
            }
        }
        if (nowEl) {
            nowEl.hidden = mode !== 'now';
            if (mode === 'now') nowEl.innerHTML = nowHtmlForFilter(project, filter, data, context);
        }
        if (histEl) histEl.hidden = mode !== 'history';
        afterPaint(safeAppId);
    }

    function sheetIsOpen() {
        var overlay = document.getElementById('pc-activity-sheet');
        return !!(overlay && overlay.classList.contains('active'));
    }

    function fillActivitySheet() {
        var project = projectById(sheetState.appId);
        var overlay = document.getElementById('pc-activity-sheet');
        var titleEl = document.getElementById('pc-activity-sheet-title');
        var tabsEl = document.getElementById('pc-activity-sheet-tabs');
        var bodyEl = document.getElementById('pc-activity-sheet-body');
        if (!project || !overlay || !bodyEl) return;
        var data = activityCounts(project);
        var context = contextFor(project);
        var titles = {
            contribution: text('pcContributionTitle', 'Valuable contribution'),
            attention: text('pcAttentionTitle', 'Needs attention'),
            control: text('pcFilterControl', 'Reports'),
            testers: text('pcAllTestersEntry', 'All testers'),
        };
        if (titleEl) titleEl.textContent = titles[sheetState.mode] || '';
        if (tabsEl) tabsEl.hidden = sheetState.mode !== 'testers';
        if (sheetState.mode === 'contribution') {
            bodyEl.innerHTML = contributionSheetHtml(project.id, data.contribution, context);
        } else if (sheetState.mode === 'attention') {
            bodyEl.innerHTML = attentionSheetHtml(project.id, data.attention);
        } else if (sheetState.mode === 'control') {
            bodyEl.innerHTML = compactControlSheetHtml(project.id, data.controlRows, context, data.regularReportRows);
        } else if (sheetState.mode === 'testers') {
            bodyEl.innerHTML = testersSheetHtml(project);
            applyAllTestersTab(sheetState.testersTab || 'state');
        }
        if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();
    }

    function applyAllTestersTab(tab) {
        sheetState.testersTab = tab === 'history' ? 'history' : 'state';
        var stateBtn = document.getElementById('pc-activity-tab-state');
        var historyBtn = document.getElementById('pc-activity-tab-history');
        var statePane = document.getElementById('pc-activity-state-pane');
        var historyPane = document.getElementById('pc-activity-history');
        if (stateBtn) stateBtn.classList.toggle('is-active', sheetState.testersTab === 'state');
        if (historyBtn) historyBtn.classList.toggle('is-active', sheetState.testersTab === 'history');
        if (statePane) statePane.hidden = sheetState.testersTab !== 'state';
        if (historyPane) historyPane.hidden = sheetState.testersTab !== 'history';
        if (sheetState.testersTab === 'history' && historyPane && !sheetState.historyLoaded) {
            sheetState.historyLoaded = true;
            historyPane.innerHTML = '<div class="pc-activity-empty">' + esc(text('pcActivityHistoryLoading', 'Loading history…')) + '</div>';
            if (typeof window.renderTestingControlHistoryInto === 'function') {
                window.renderTestingControlHistoryInto(historyPane, sheetState.appId, { archived: false });
            } else if (typeof openTestingControl === 'function') {
                openTestingControl(sheetState.appId, { archived: false });
            }
        }
        if (stateBtn) stateBtn.textContent = text('pcAllTestersStateTab', 'Status');
        if (historyBtn) historyBtn.textContent = text('pcAllTestersHistoryTab', 'History');
    }

    function compactEntryHtml(appId, mode, title, meta, count, tone, extraClass) {
        var countHtml = (count === '' || count == null)
            ? ''
            : '<span class="pc-act-row__count' + (tone ? ' is-' + tone : '') + '">' + esc(String(count)) + '</span>';
        return '<button type="button" class="pc-act-row' + (extraClass ? ' ' + extraClass : '') + '" onclick="event.stopPropagation(); pcOpenActivitySheet(' +
            Number(appId) + ', \'' + mode + '\')">' +
            '<span class="pc-act-row__text">' +
                '<span class="pc-act-row__title">' + esc(title) + (meta ? ' · ' + esc(meta) : '') + '</span>' +
            '</span>' +
            countHtml +
            '<span class="pc-act-row__chev" aria-hidden="true">→</span>' +
        '</button>';
    }

    /* ───────────────────────────── public surface ──────────────────────────── */

    function contextFor(project) {
        var rewardTypesByTester = {};
        var rewardedTodayTesterIds = Array.isArray(project.rewarded_today_tester_ids)
            ? project.rewarded_today_tester_ids.map(function (id) { return Number(id || 0); }).filter(function (id) { return id > 0; })
            : [];
        var rewardBustByTester = {};
        var likes = Array.isArray(project.likes) ? project.likes : [];
        likes.forEach(function (like) {
            var testerId = Number(like && like.tester_id || 0);
            var type = String(like && like.type || '').toLowerCase();
            if (!testerId) return;
            if (!rewardTypesByTester[testerId]) rewardTypesByTester[testerId] = [];
            if (type && rewardTypesByTester[testerId].indexOf(type) === -1) {
                rewardTypesByTester[testerId].push(type);
            }
        });
        (project.testers || []).forEach(function (tester) {
            var testerId = Number(tester && tester.tester_id || 0);
            if (!testerId) return;
            if (tester.rewards_summary) {
                var bust = Number(tester.rewards_summary.feedback_bust || tester.rewards_summary.total_bust || 0);
                if (bust > 0) rewardBustByTester[testerId] = bust;
            }
        });
        var fallbackThanksUsed = likes.filter(function (like) {
            return String(like && like.type || '').toLowerCase() === 'good';
        }).length;
        var fallbackSpecialUsed = likes.filter(function (like) {
            return String(like && like.type || '').toLowerCase() === 'bug';
        }).length;
        var thanksMax = project.thanks_max != null ? Number(project.thanks_max || 0) : 2;
        var specialMax = project.special_max != null ? Number(project.special_max || 0) : 1;
        var thanksUsed = project.thanks_used != null ? Number(project.thanks_used || 0) : fallbackThanksUsed;
        var specialUsed = project.special_used != null ? Number(project.special_used || 0) : fallbackSpecialUsed;
        return {
            project: project,
            rewardsLeft: Math.max(0, Number(project.likes_max || 0) - Number(project.likes_used || 0)),
            rewardedTesterIds: (project.likes || []).map(function (like) { return Number(like.tester_id || 0); }),
            rewardTypesByTester: rewardTypesByTester,
            rewardedTodayTesterIds: rewardedTodayTesterIds,
            rewardBustByTester: rewardBustByTester,
            thanksLeft: Math.max(0, thanksMax - thanksUsed),
            specialLeft: Math.max(0, specialMax - specialUsed),
            screenshotBoostCampaign: project.screenshot_boost_campaign || null,
        };
    }

    function rewardStateForTester(context, testerId) {
        var safeTesterId = Number(testerId || 0);
        var rewardedToday = !!(context && context.rewardedTodayTesterIds && context.rewardedTodayTesterIds.indexOf(safeTesterId) !== -1);
        var canGiveThanks = !rewardedToday && Number(context && context.thanksLeft || 0) > 0;
        var canGiveSpecial = !rewardedToday && Number(context && context.specialLeft || 0) > 0;
        return {
            canReward: canGiveThanks || canGiveSpecial,
            rewardedToday: rewardedToday,
        };
    }

    function activeTeamRoster(project) {
        return (project && project.testers || []).filter(function (tester) {
            return tester && (!project || project.phase!=='live' || tester.is_live_tester || tester.connection_type==='live' || tester.live_bridge) && !tester.is_left_soft && !tester.is_guest_tester && !tester.is_external;
        });
    }

    function teamTesterId(source) {
        return Number(source && (source.testerId || source.tester_id || source.id
            || (source.tester && (source.tester.tester_id || source.tester.id))) || 0);
    }

    function teamTesterCheckedInToday(tester) {
        var lastCheck = String(tester && tester.last_check_date || '').slice(0, 10);
        return !!lastCheck && lastCheck === String(actorTodayString(tester) || '').slice(0, 10);
    }

    function teamAvatarUrl(tester) {
        tester = tester || {};
        function resolve(value) {
            var clean = String(value || '').trim();
            if (!clean) return '';
            if (/^(?:https?:|data:|blob:)/i.test(clean)) return clean;
            return mediaUrl(clean);
        }
        var direct = tester.small_avatar_url || tester.avatar_small_url || tester.avatar_thumb_url
            || tester.thumbnail_url || tester.small_file_url;
        if (direct) return resolve(direct);
        var smallFileId = String(tester.small_file_id || tester.avatar_small_file_id || '').trim();
        if (smallFileId) {
            if (/^(?:https?:|data:|blob:)/i.test(smallFileId) || smallFileId.indexOf('/') === 0) return resolve(smallFileId);
            return mediaUrl('/api/telegram-media/' + encodeURIComponent(smallFileId));
        }
        return resolve(tester.avatar_url || '');
    }

    function teamInitials(tester) {
        var fullName = String(tester && (tester.full_name || tester.name) || '').trim();
        var parts = fullName.split(/\s+/).filter(Boolean);
        if (parts.length > 1) return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
        var handle = String(tester && tester.username || fullName || '?').replace(/^@+/, '');
        return (handle.slice(0, 2) || '?').toUpperCase();
    }

    function teamContributionKind(item) {
        var reasons = item && item.reasons || [];
        if (reasons.some(function (reason) { return reason.kind === 'bug'; })) return 'bug';
        if (reasons.some(function (reason) { return reason.kind === 'idea'; })) return 'idea';
        if (reasons.some(function (reason) { return reason.kind === 'play_review'; })) return 'review';
        if (reasons.some(function (reason) { return reason.kind === 'video'; })) return 'video';
        if (reasons.some(function (reason) { return reason.kind === 'report_note'; })) return 'note';
        return 'screenshots';
    }

    function teamStatusIcon(status, detail) {
        var paths = {
            attention: '<path d="M12 3.2 21 19H3z"/><path d="M12 8.2v5.4M12 16.8h.01"/>',
            control: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="m20 15-3.2-3.2a1.7 1.7 0 0 0-2.4 0L7 19"/>',
            bug: '<path d="M9 7V5.8a3 3 0 0 1 6 0V7M8 4 6.5 2.5M16 4l1.5-1.5M6.5 10H3M21 10h-3.5M6.5 15H3M21 15h-3.5"/><rect x="6.5" y="7" width="11" height="13" rx="5.5"/><path d="M12 8v11"/>',
            idea: '<path d="M9 18h6M10 21h4M8.5 13.8a5.5 5.5 0 1 1 7 0c-1 .8-1.5 1.8-1.5 3.2h-4c0-1.4-.5-2.4-1.5-3.2Z"/>',
            review: '<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>',
            screenshots: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="m20 15-3.2-3.2a1.7 1.7 0 0 0-2.4 0L7 19"/>',
            video: '<rect x="3" y="6" width="12" height="12" rx="2"/><path d="m15 10 6-3v10l-6-3z"/>',
            note: '<path d="M6 4h9l3 3v13H6z"/><path d="M15 4v3h3M8 12h8M8 16h5"/>',
            done: '<path d="m5 12.5 4.2 4L19 7"/>',
            waiting: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4.5l3 1.8"/>',
        };
        var key = status === 'contribution' ? (detail || 'screenshots') : status;
        return '<svg class="pc-avatar-status__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            (paths[key] || paths.waiting) + '</svg>';
    }

    function teamContributionScore(item) {
        var weights = { bug: 40, idea: 30, play_review: 20, video: 18, report_note: 16, screenshots: 10 };
        return (item && item.reasons || []).reduce(function (score, reason) {
            return score + Number(weights[reason.kind] || 0) + Math.min(9, Number(reason.imageCount || 0));
        }, 0);
    }

    function representativeTeam(project, data) {
        var roster = activeTeamRoster(project);
        var rosterById = {};
        roster.forEach(function (tester) { rosterById[teamTesterId(tester)] = tester; });

        var attention = (data.attention || []).filter(function (item) { return rosterById[teamTesterId(item)]; });
        var control = (data.controlRows || []).concat(data.regularReportRows || []).filter(function (item) {
            return rosterById[teamTesterId(item)];
        });
        control.sort(function (left, right) { return Number(!!left.received) - Number(!!right.received); });
        var contribution = (data.contribution || []).filter(function (item) { return rosterById[teamTesterId(item)]; }).slice();
        contribution.sort(function (left, right) { return teamContributionScore(right) - teamContributionScore(left); });

        var attentionById = {};
        var controlById = {};
        var contributionById = {};
        attention.forEach(function (item) { attentionById[teamTesterId(item)] = item; });
        control.forEach(function (item) { controlById[teamTesterId(item)] = item; });
        contribution.forEach(function (item) { contributionById[teamTesterId(item)] = item; });

        var ordered = [];
        var added = {};
        function add(source) {
            var id = teamTesterId(source);
            if (!id || added[id] || !rosterById[id]) return;
            added[id] = true;
            ordered.push(rosterById[id]);
        }

        // First screen is deliberately representative instead of being a run
        // of people from one category. Remaining people stay in roster order.
        add(attention[0]);
        add(control[0]);
        add(contribution[0]);
        add(roster.find(function (tester) {
            var id = teamTesterId(tester);
            return !attentionById[id] && !controlById[id] && !contributionById[id] && teamTesterCheckedInToday(tester);
        }) || roster.find(function (tester) { return !added[teamTesterId(tester)]; }));
        roster.forEach(add);

        return ordered.map(function (tester) {
            var id = teamTesterId(tester);
            var status = attentionById[id] ? 'attention'
                : controlById[id] ? 'control'
                    : contributionById[id] ? 'contribution'
                        : teamTesterCheckedInToday(tester) ? 'done' : 'waiting';
            return {
                tester: tester,
                status: status,
                detail: status === 'contribution' ? teamContributionKind(contributionById[id]) : '',
            };
        });
    }

    function teamAvatarCardHtml(appId, entry, index) {
        var tester = entry.tester || {};
        var id = teamTesterId(tester);
        var label = handleOf(tester);
        var compactLabel = String(tester.username || tester.full_name || tester.name || label).replace(/^@+/, '');
        var visibleLabel = String(tester.username ? '@' + compactLabel : compactLabel);
        var avatarUrl = teamAvatarUrl(tester);
        var hue = (id * 47 + index * 23) % 360;
        var statusLabels = {
            attention: workspaceText('Нужно внимание', 'Needs attention'),
            control: workspaceText('Контрольный отчёт', 'Control report'),
            contribution: workspaceText('Полезный вклад', 'Valuable contribution'),
            done: workspaceText('Отметился сегодня', 'Checked in today'),
            waiting: workspaceText('Ожидается отметка', 'Check-in pending'),
        };
        var imageHtml = avatarUrl
            ? '<img class="pc-avatar-card__image" src="' + esc(avatarUrl) + '" alt="" loading="lazy" decoding="async" onload="this.parentElement.classList.add(\'is-loaded\')" onerror="this.remove()">'
            : '';
        return '<button type="button" class="pc-avatar-card is-' + entry.status + '" style="--avatar-hue:' + hue + '" ' +
            'onclick="event.stopPropagation(); ' + dossierClick(appId, tester) + '" ' +
            'title="' + esc(label + ' · ' + statusLabels[entry.status]) + '" aria-label="' + esc(label + '. ' + statusLabels[entry.status]) + '">' +
                '<span class="pc-avatar-card__visual">' +
                    '<span class="pc-avatar-card__fallback">' + esc(teamInitials(tester)) + '</span>' +
                    imageHtml +
                    '<span class="pc-avatar-status is-' + entry.status + '">' + teamStatusIcon(entry.status, entry.detail) + '</span>' +
                '</span>' +
                '<span class="pc-avatar-card__name notranslate">' + esc(visibleLabel) + '</span>' +
            '</button>';
    }

    function collapsedKarmaButtonHtml(project) {
        var appId = Number(project && project.id || 0);
        var avail = karmaAvailability(project);
        var karmaIcon = typeof window.karmaIconHtml === 'function'
            ? window.karmaIconHtml('karma-yin-icon--inline')
            : '<span class="rewards-icon-glyph">☯</span>';
        var title = workspaceText('Распределить награды', 'Distribute rewards');
        return '<button type="button" class="pc-team-rewards" onclick="event.stopPropagation(); openKarmaDistribution(' + appId + ')" ' +
            'title="' + esc(title) + '" aria-label="' + esc(title + ': ' + avail.available + '/' + avail.max) + '">' +
                '<span class="pc-team-rewards__icon">' + karmaIcon + '</span>' +
                '<strong>' + avail.available + '/' + avail.max + '</strong>' +
            '</button>';
    }

    function collapsedTeamHtml(project, data) {
        var appId = Number(project.id || 0);
        var team = representativeTeam(project, data);
        var teamLabel = project.phase === 'live' ? text('liveUsersLabel', 'Users') : text('pcTeamLabel', 'Команда');
        var quickTabs = [
            { key: 'attention', warn: hasCriticalAttentionIssue(data.attention) },
            { key: 'control', warn: false },
        ].map(function (tab) {
            tab.count = filterCount(tab.key, data);
            tab.label = filterBadgeText(tab.key, data);
            return tab;
        }).filter(function (tab) { return tab.count > 0; });
        var avatarsHtml = team.length
            ? team.map(function (entry, index) { return teamAvatarCardHtml(appId, entry, index); }).join('')
            : '<button type="button" class="pc-team-empty" onclick="event.stopPropagation(); pcToggleParticipantsCollapse(' + appId + ');">' +
                filterIcon('testers') + '<span>' + esc(workspaceText('Участники появятся после принятия заявок', 'Participants will appear after applications are accepted')) + '</span></button>';
        var todayLabel = text('pcTeamQuickToday', workspaceText('Сегодня', 'Today'));
        var quickHtml = quickTabs.length ? '<div class="pc-team-quick-filters" role="group" aria-label="' + esc(workspaceText('Быстрые фильтры команды', 'Team quick filters')) + '">' +
            '<span class="pc-team-quick-today" onclick="event.stopPropagation(); pcOnTodayLabelClick(' + appId + ');" title="' + esc(todayLabel) + '">' + esc(todayLabel) + '</span>' +
            quickTabs.map(function (tab) {
                return '<button type="button" class="pc-team-quick-filter is-' + tab.key + (tab.warn ? ' is-warn' : '') + '" ' +
                    'onclick="event.stopPropagation(); pcSelectSpecialTabAndExpand(' + appId + ',\'' + tab.key + '\')">' +
                    filterIcon(tab.key) + '<strong>' + filterBadgeHtml(tab.key, data, project) + '</strong><span>' + esc(filterLabel(tab.key)) + '</span>' +
                '</button>';
            }).join('') + '</div>' : '';

        return '<div class="pc-team-collapsed">' +
            '<div class="pc-team-collapsed__header">' +
                '<button type="button" class="pc-team-collapsed__identity" onclick="event.stopPropagation(); pcToggleParticipantsCollapse(' + appId + ');" aria-expanded="false">' +
                    filterIcon('testers') + '<span>' + esc(teamLabel) + ' · ' + team.length + '</span>' +
                '</button>' +
                '<div class="pc-team-collapsed__actions">' + collapsedKarmaButtonHtml(project) +
                    (project.phase === 'live' ? window.SmartPing?.buttonHtml(appId) || '' : '') +
                    '<button type="button" class="pc-team-collapsed__chevron" onclick="event.stopPropagation(); pcToggleParticipantsCollapse(' + appId + ');" aria-label="' + esc(workspaceText('Развернуть команду', 'Expand team')) + '">' +
                        '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>' +
                    '</button>' +
                '</div>' +
            '</div>' +
            '<div class="pc-avatar-carousel" role="list" aria-label="' + esc(workspaceText('Участники проекта', 'Project participants')) + '">' + avatarsHtml + '</div>' +
            quickHtml +
        '</div>';
    }

    function buildProjectTeamCollapsedBar(project) {
        if (!project) return '';
        var appId = Number(project.app_id || project.id || 0);
        var data = activityCounts(project);
        var quickTabs = [
            { key: 'attention', warn: hasCriticalAttentionIssue(data.attention) },
            { key: 'control', warn: false },
        ].map(function (tab) {
            tab.count = filterCount(tab.key, data);
            tab.label = filterBadgeText(tab.key, data);
            return tab;
        }).filter(function (tab) { return tab.count > 0; });

        var ping = project.phase === 'live' ? window.SmartPing?.buttonHtml(appId) || '' : '';
        if (!quickTabs.length && !ping) return '';

        var todayLabel = text('pcTeamQuickToday', workspaceText('Сегодня', 'Today'));
        var chipsHtml = quickTabs.map(function (tab) {
            return '<button type="button" class="pc-team-quick-filter is-' + tab.key + (tab.warn ? ' is-warn' : '') + '" ' +
                'onclick="event.stopPropagation(); pcSelectSpecialTabAndExpand(' + appId + ',\'' + tab.key + '\')">' +
                filterIcon(tab.key) + '<strong>' + filterBadgeHtml(tab.key, data, project) + '</strong><span>' + esc(filterLabel(tab.key)) + '</span>' +
            '</button>';
        }).join('');

        return '<div class="pc-team-collapsed-bar" role="group" aria-label="' + esc(workspaceText('Активные вкладки сегодня', 'Active tabs today')) + '" onclick="event.stopPropagation(); pcOnTodayLabelClick(' + appId + ');">' +
            (quickTabs.length ? '<span class="pc-team-quick-today" onclick="event.stopPropagation(); pcOnTodayLabelClick(' + appId + ');" title="' + esc(todayLabel) + '">' + esc(todayLabel) + '</span>' : '') +
            chipsHtml + ping +
        '</div>';
    }
    window.buildProjectTeamCollapsedBar = buildProjectTeamCollapsedBar;

    function innerHtml(project) {
        var appId = Number(project.id || 0);
        var data = activityCounts(project);
        var prefs = readPrefs(appId);
        var filter = resolvedFilter(prefs, data);
        var mode = prefs.modes[filter] || 'now';
        var context = contextFor(project);
        var collapsed = isParticipantsCollapsed(appId);

        var errorHtml = data.error
            ? '<div class="pc-today__error">' + esc(text('pcTodayLoadError', "Could not load today's reports")) +
                '<button type="button" onclick="event.stopPropagation(); pcRetryToday(' + appId + ')">' +
                esc(text('pcTodayRetry', 'Retry')) + '</button></div>'
            : '';

        var participantsTitle = project.phase === 'live' ? text('liveUsersLabel', 'Users') : text('pcTeamLabel', 'Команда');

        var headerHtml = '<div class="pc-participants-header" onclick="event.stopPropagation(); pcToggleParticipantsCollapse(' + appId + ');" role="button" tabindex="0" aria-expanded="' + (collapsed ? 'false' : 'true') + '">' +
            '<span class="pc-participants-title">' + esc(participantsTitle) + '</span>' +
            '<span class="pc-participants-chevron-wrap">' +
                '<svg class="pc-participants-chevron' + (collapsed ? '' : ' is-expanded') + '" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>' +
            '</span>' +
        '</div>';

        var contentHtml = '';
        if (collapsed) {
            contentHtml = collapsedTeamHtml(project, data);
        } else {
            contentHtml = filterbarHtml(appId, visibleFilters(data), filter, data, project) +
                '<div class="pc-activity__folder-body" data-active-filter="' + filter + '">' +
                    captionHtml(appId, filter, mode, project) +
                    workspaceListHtml(project, filter, mode, data, context) +
                    errorHtml +
                '</div>';
        }

        return '<section class="pc-activity pc-activity--workspace' + (data.loading ? ' is-hydrating' : '') + (collapsed ? ' is-participants-collapsed' : ' is-participants-expanded') + '">' +
            '<div class="participants-inset-card' + (collapsed ? ' is-collapsed' : '') + '">' +
                (collapsed ? '' : project.phase === 'live' && window.SmartPing
                    ? '<div class="pc-live-roster-header">' + headerHtml + SmartPing.buttonHtml(appId) + '</div>' : headerHtml) +
                contentHtml +
            '</div>' +
        '</section>';
    }

    function paint(appId) {
        var safeAppId = Number(appId || 0);
        if (typeof window.deferUntilProjectsScrollIdle === 'function' && window.deferUntilProjectsScrollIdle(
            'project-activity-' + safeAppId,
            function() { paint(safeAppId); }
        )) return;
        var root = document.getElementById('pc-today-' + safeAppId);
        var project = projectById(safeAppId);
        if (!root || !project) return;
        if (root.querySelector('.pc-activity')) {
            refreshActivityWorkspace(safeAppId);
        } else {
            root.innerHTML = innerHtml(project);
            afterPaint(safeAppId);
        }
        if (sheetIsOpen() && Number(sheetState.appId) === safeAppId && sheetState.mode !== 'testers') {
            fillActivitySheet();
        }
    }

    function buildSection(project) {
        return '<div class="pc-today" id="pc-today-' + Number(project.id) + '" data-pc-app="' + Number(project.id) + '">' +
            innerHtml(project) +
        '</div>';
    }

    function ensureObserver() {
        if (observer || !('IntersectionObserver' in window)) return;
        observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (item) {
                if (!item.isIntersecting) return;
                observer.unobserve(item.target);
                hydrate(Number(item.target.getAttribute('data-pc-app') || 0));
            });
        }, { rootMargin: '220px 0px' });
    }

    function mount(cardEl, project) {
        var root = cardEl && cardEl.querySelector('#pc-today-' + Number(project.id));
        if (!root) return;
        // The card is in the document now, so the hidden roster source exists.
        // Re-paint "All / Now" from it — the first innerHtml() ran too early.
        refreshActivityWorkspace(Number(project.id));
        if (!window.App || window.App.testingControlEnabled !== true) return;
        var status = String(project.app_status || project.status || 'active').toLowerCase();
        if (status !== 'active' && status !== 'pending_completion') return;
        var entry = getCacheEntry(Number(project.id));
        if (entry && !entry.loading && !entry.error && (Date.now() - entry.loadedAt) < CACHE_TTL_MS) {
            loadPendingThumbnails(Number(project.id), { scope: '.pc-activity__list' });
            return;
        }
        ensureObserver();
        if (observer) observer.observe(root);
        else hydrate(Number(project.id));
    }

    function recordFeedbackReward(appId, feedbackId, extra) {
        var safeAppId = Number(appId || 0);
        var safeFeedbackId = Number(feedbackId || 0);
        var rewardBust = Number((extra && (extra.reward_bust || extra.rewardBust)) || 0);
        var testerId = Number((extra && (extra.tester_id || extra.user_id || extra.author_id)) || 0);

        if (!testerId && safeFeedbackId && Array.isArray(window._activeProjectFeedbackItems)) {
            var found = window._activeProjectFeedbackItems.find(function (item) {
                return Number(item && item.id) === safeFeedbackId;
            });
            if (found) {
                testerId = Number(found.user_id || found.tester_id || found.author_id || 0);
            }
        }

        if (testerId && rewardBust > 0) {
            optimisticFeedbackBustByTester[testerId] = (Number(optimisticFeedbackBustByTester[testerId]) || 0) + rewardBust;
        }

        if (safeAppId) {
            refreshActivityWorkspace(safeAppId);
        }
    }

    window.ProjectToday = {
        buildSection: buildSection,
        buildCollapsedBar: buildProjectTeamCollapsedBar,
        mount: mount,
        isControlDay: isControlDay,
        getCacheEntry: getCacheEntry,
        recordFeedbackReward: recordFeedbackReward,
        getAttentionReasonMeta: getAttentionReasonMeta,
        collectAttention: collectAttention,
        collectCatchupAttentionReasons: collectCatchupAttentionReasons,
        focusAttentionCatchup: focusAttentionCatchup,
        activityCounts: activityCounts,
        isParticipantsCollapsed: isParticipantsCollapsed,
        setParticipantsCollapsed: setParticipantsCollapsed,
        toggleParticipantsCollapse: pcToggleParticipantsCollapse,
        selectSpecialTabAndExpand: pcSelectSpecialTabAndExpand,
        calculateTesterControlActivityAssessment: calculateTesterControlActivityAssessment,
        calculateTesterControlRisk: calculateTesterControlActivityAssessment,
        getTesterManualReminder: getTesterManualReminder,
        recordTesterManualReminder: recordTesterManualReminder,
        formatManualReminderWhen: formatManualReminderWhen,
        isTesterRemindedToday: isTesterRemindedToday,
        markTesterRemindedToday: markTesterRemindedToday,
        invalidate: function (appId) {
            var safeAppId = Number(appId || 0);
            var current = cache.get(safeAppId);
            if (current && current.loading) return;
            deleteCacheEntry(safeAppId);
        },
        refresh: function (appId, options) {
            var safeAppId = Number(appId || 0);
            if (!safeAppId) return;
            if (!window.App || window.App.testingControlEnabled !== true) return;
            var project = projectById(safeAppId);
            var status = String(project && (project.app_status || project.status) || 'active').toLowerCase();
            if (!project || (status !== 'active' && status !== 'pending_completion')) return;
            var current = getCacheEntry(safeAppId);
            if (current && current.loading) return;
            var maxAgeMs = Math.max(0, Number(options && options.maxAgeMs || 0));
            if (current && !current.error && maxAgeMs > 0 && (Date.now() - current.loadedAt) < maxAgeMs) return;
            var root = document.getElementById('pc-today-' + safeAppId);
            if (!root) return;
            ensureObserver();
            if (observer) observer.observe(root);
            else hydrate(safeAppId);
        },
    };

    window.pcShowBoostBonusToast = function () {
        var msg = text('pcBoostBonusToast', 'Today, a tester received a bonus from your rewards pool for submitting additional reports.');
        if (typeof showToast === 'function') {
            showToast(msg);
        }
    };

    window.pcRevealTesterNickname = function (trigger, event) {
        if (event) event.stopPropagation();
        var identity = trigger && trigger.closest ? trigger.closest('.pc-person__identity') : null;
        if (!identity) return;
        var revealed = identity.classList.toggle('is-nickname-revealed');
        trigger.setAttribute('aria-expanded', revealed ? 'true' : 'false');
        var handle = identity.querySelector('.pc-person__handle--reveal');
        if (handle) {
            if (revealed) handle.removeAttribute('tabindex');
            else handle.setAttribute('tabindex', '-1');
        }
        if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();
    };

    function focusAttentionCatchup(appId, testerId, missedDay) {
        var safeAppId = Number(appId || 0);
        var safeTesterId = Number(testerId || 0);
        var safeDay = Number(missedDay || 0);
        if (typeof window.pcSetActivityFilter === 'function') {
            window.pcSetActivityFilter(safeAppId, 'attention');
        }
        window.setTimeout(function () {
            var root = document.getElementById('pc-today-' + safeAppId);
            var row = root && root.querySelector('.pc-person--attention[data-tester-id="' + safeTesterId + '"]');
            if (!row) return;
            if (safeDay <= 0) {
                row.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
            var tile = row.querySelector('[data-reason-key="' + safeTesterId + '_missed_control_' + safeDay + '"]')
                || row.querySelector('[data-reason-key="' + safeTesterId + '_missed_control_pending"][data-pending-days~="' + safeDay + '"]');
            if (!tile) {
                row.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
            // Focus the exact catch-up tile, not the whole tester row with all reasons.
            tile.scrollIntoView({ behavior: 'smooth', block: 'center' });
            tile.classList.add('is-catchup-focus');
            var step = tile.closest('.pc-activity-timeline-step--attention');
            if (step) step.classList.add('is-catchup-focus');
            if (!tile.classList.contains('is-expanded') && typeof window.pcToggleAttentionReason === 'function') {
                var header = tile.querySelector('.pc-attention-tile__header');
                if (header) window.pcToggleAttentionReason(header);
            }
            window.setTimeout(function () {
                tile.classList.remove('is-catchup-focus');
                if (step) step.classList.remove('is-catchup-focus');
            }, 2600);
        }, 80);
    }

    window.pcFocusAttentionCatchup = focusAttentionCatchup;

    window.pcSetActivityFilter = function (appId, filter) {
        setParticipantsCollapsed(appId, false);
        var prefs = readPrefs(appId);
        if (filter === 'contribution') {
            prefs.filter = 'control';
            prefs.reportSections = { value: true, screens: false, waiting: false };
        } else {
            prefs.filter = ACTIVITY_FILTERS.indexOf(filter) !== -1 ? filter : 'testers';
        }
        writePrefs(appId, prefs);
        var project = projectById(appId);
        if (project) markTabSeen(appId, prefs.filter, activityCounts(project));
        refreshActivityWorkspace(appId);
        if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();
    };

    window.pcToggleReportSection = function (appId, key) {
        var safeAppId = Number(appId || 0);
        var project = projectById(safeAppId);
        if (!project || REPORT_GROUPS.indexOf(key) === -1) return;
        var data = activityCounts(project);
        var counts = reportGroupCounts(data);
        if (counts[key] <= 0) return;
        var prefs = readPrefs(safeAppId);
        var enabled = enabledReportGroups(prefs, counts);
        var nonEmpty = REPORT_GROUPS.filter(function (item) { return counts[item] > 0; });
        var enabledKeys = nonEmpty.filter(function (item) { return enabled[item]; });
        if (enabled[key] && enabledKeys.length === 1) {
            nonEmpty.forEach(function (item) { enabled[item] = true; });
        } else {
            enabled[key] = !enabled[key];
        }
        var stored = {};
        nonEmpty.forEach(function (item) { stored[item] = !!enabled[item]; });
        prefs.reportSections = stored;
        prefs.filter = 'control';
        writePrefs(safeAppId, prefs);
        refreshActivityWorkspace(safeAppId);
        if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();
    };

    window.pcFoldReportSection = function (appId, key) {
        var safeAppId = Number(appId || 0);
        if (!projectById(safeAppId) || REPORT_GROUPS.indexOf(key) === -1) return;
        var prefs = readPrefs(safeAppId);
        var folded = {};
        REPORT_GROUPS.forEach(function (item) {
            folded[item] = !!(prefs.reportFolded && prefs.reportFolded[item]);
        });
        folded[key] = !folded[key];
        prefs.reportFolded = folded;
        prefs.filter = 'control';
        writePrefs(safeAppId, prefs);
        refreshActivityWorkspace(safeAppId);
        if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();
    };

    window.pcToggleActivityHistory = function (appId) {
        var project = projectById(appId);
        var prefs = readPrefs(appId);
        var filter = resolvedFilter(prefs, activityCounts(project || { testers: [] }));
        var next = prefs.modes[filter] === 'history' ? 'now' : 'history';
        window.pcSetActivityMode(appId, next);
    };

    window.pcShowFilterCriteria = function (filter) {
        var message = criteriaForFilter(filter);
        if (typeof showToast === 'function') showToast(message, 4500);
    };

    window.pcSetActivityMode = function (appId, mode) {
        var project = projectById(appId);
        var prefs = readPrefs(appId);
        var filter = resolvedFilter(prefs, activityCounts(project || { testers: [] }));
        prefs.modes[filter] = mode === 'history' ? 'history' : 'now';
        writePrefs(appId, prefs);
        refreshActivityWorkspace(appId);
        if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();
    };

    window.pcOpenActivitySheet = function (appId, mode) {
        sheetState.appId = Number(appId || 0);
        sheetState.mode = String(mode || 'testers');
        sheetState.testersTab = 'state';
        sheetState.historyLoaded = false;
        var overlay = document.getElementById('pc-activity-sheet');
        if (!overlay) return;
        fillActivitySheet();
        overlay.classList.add('active');
        if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
        if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();
    };

    window.pcCloseActivitySheet = function (event) {
        var overlay = document.getElementById('pc-activity-sheet');
        if (event && event.target !== overlay) return;
        if (overlay) overlay.classList.remove('active');
        sheetState.historyLoaded = false;
        var liveHistory = document.querySelector('[id^="pc-activity-history-"]:not([hidden])');
        if (!liveHistory && typeof window.clearTestingControlHistoryEmbed === 'function') {
            window.clearTestingControlHistoryEmbed();
        }
        if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
    };

    window.pcSetAllTestersTab = function (tab) {
        applyAllTestersTab(tab);
        if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();
    };

    window.pcToggleOthers = function (appId) {
        var safeAppId = Number(appId || 0);
        var opening = !expandedOthers.has(safeAppId);
        if (opening) expandedOthers.add(safeAppId);
        else expandedOthers.delete(safeAppId);
        var root = document.getElementById('pc-today-' + safeAppId);
        var section = root && root.querySelector('.pc-others');
        if (section) {
            section.classList.toggle('is-open', opening);
            var toggle = section.querySelector('.pc-others__toggle');
            if (toggle) toggle.textContent = opening ? text('pcOthersHide', 'Hide') : text('pcOthersShow', 'Show');
            if (opening) loadPendingThumbnails(safeAppId, { scope: '.pc-others' });
        } else {
            paint(safeAppId);
            if (opening) loadPendingThumbnails(safeAppId, { scope: '.pc-others' });
        }
        if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();
    };

    window.pcRetryToday = function (appId) {
        deleteCacheEntry(Number(appId || 0));
        hydrate(appId);
    };

    window.pcOpenFeedback = function (appId, feedbackId) {
        var fid = Number(feedbackId || 0);
        if (fid > 0) {
            sessionReviewedItems.add('fb:' + fid);
            var btn = document.querySelector('[onclick*="pcOpenFeedback(' + Number(appId) + ',' + fid + ')"]');
            if (btn) {
                var step = btn.closest('.pc-activity-timeline-step');
                if (step) {
                    step.classList.remove('is-pending');
                    step.classList.add('is-completed');
                }
            }
        }
        if (typeof openProjectFeedback !== 'function' || fid <= 0) return;
        openProjectFeedback(Number(appId || 0), false, {
            focusFeedbackId: fid,
            preferUnprocessed: false,
        });
    };

    window.getTesterTodayBoost = function (appId, testerId) {
        var safeAppId = Number(appId || 0);
        var safeTesterId = Number(testerId || 0);
        if (safeAppId <= 0 || safeTesterId <= 0) return 0;
        var project = projectById(safeAppId);
        if (!project) return 0;
        var context = contextFor(project);
        var counts = activityCounts(project);
        var item = (counts && counts.contribution || []).find(function (c) {
            return Number(c.testerId) === safeTesterId;
        });
        return getTesterBoostBust(context, safeTesterId, item);
    };

    window.pcRewardTester = function (appId, testerId, source) {
        appreciationFromDice = source === 'dice';
        if (typeof openKarmaSelectPopup === 'function') openKarmaSelectPopup(Number(appId || 0), Number(testerId || 0));
        else if (typeof openKarmaDistribution === 'function') openKarmaDistribution(Number(appId || 0));
    };

    window.pcRemindTester = function (appId, testerId, reasonCode, extraData) {
        var safeAppId = Number(appId || 0);
        var safeTesterId = Number(testerId || 0);
        var project = projectById(safeAppId);
        var tester = project && (project.testers || []).find(function (item) {
            return Number(item && item.tester_id) === safeTesterId;
        });
        if (!tester || typeof openBellRemindPreview !== 'function') return;
        var skips = extraData && extraData.skips != null
            ? Number(extraData.skips)
            : Number(tester.consecutive_skips || 0);
        var day = extraData && extraData.day != null
            ? Number(extraData.day)
            : Number(tester.current_day || tester.testing_days || 0);

        openBellRemindPreview({
            username: String(tester.username || '').replace(/^@+/, ''),
            fullName: tester.full_name || '',
            avatarUrl: tester.avatar_url || '',
            testerId: safeTesterId,
            remindAppId: safeAppId,
            remindAppName: project.name || '',
            remindReason: reasonCode || 'regular',
            consecutiveSkips: skips,
            controlDay: day,
            controlDays: extraData && extraData.days,
            onSent: function (target) {
                markTesterRemindedToday(safeAppId, safeTesterId);
                if (extraData && typeof extraData.onSent === 'function') {
                    try { extraData.onSent(target); } catch (_) {}
                }
                if (target !== 'dm') {
                    refreshActivityWorkspace(safeAppId);
                    return;
                }
                fetch(API_BASE + '/projects/' + safeAppId + '/testing-control/personal-reminder-opened', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ init_data: initData(), tester_id: safeTesterId }),
                }).then(function (response) {
                    if (!response.ok) throw new Error('personal_reminder_failed');
                    return response.json();
                }).then(function (payload) {
                    if (!payload || payload.status !== 'success' || !payload.personal_dm_opened_at) {
                        throw new Error('personal_reminder_failed');
                    }
                    var state = controlReminderStates.get(safeAppId);
                    if (state && Array.isArray(state.items)) {
                        state.items.forEach(function (item) {
                            if (Number(item.tester_id) === safeTesterId) item.personal_dm_opened_at = payload.personal_dm_opened_at;
                        });
                        controlReminderStates.set(safeAppId, state);
                    }
                    refreshActivityWorkspace(safeAppId);
                }).catch(function () {
                    // Do not show a receipt when its durable write was not confirmed.
                    refreshActivityWorkspace(safeAppId);
                });
            },
        });
    };

    window.pcApplySmartPingCatchups = function (appId, requests) {
        var project = projectById(Number(appId));
        if (!project || !Array.isArray(requests)) return;
        var entry = getCacheEntry(Number(appId));
        requests.forEach(function (request) {
            var tester = (project.testers || []).find(function (row) { return Number(row.tester_id) === Number(request.tester_id); });
            var day = Number(request.day || 0);
            if (!tester || day <= 0 || Number(request.request_id || 0) <= 0) return;
            var current = catchupStateFor(project, tester) || {};
            var days = (current.requestedDays || []).slice();
            if (days.indexOf(day) === -1) days.push(day);
            var rows = (current.requests || []).filter(function (row) { return Number(row.missed_testing_day) !== day; });
            rows.push({ id: Number(request.request_id), missed_testing_day: day, state: 'requested',
                requested_at: request.requested_at });
            var states = Object.assign({}, current.states || {});
            states[String(day)] = 'requested';
            var next = {
                requestableMissedDays: (current.requestableMissedDays || []).filter(function (value) { return Number(value) !== day; }),
                requestedDays: days, requests: rows, states: states,
            };
            tester.catchup_proof = next;
            if (entry && Number(tester.progress_id) > 0) {
                entry.catchupByProgress = entry.catchupByProgress || {};
                entry.catchupByProgress[Number(tester.progress_id)] = next;
            }
        });
        refreshActivityWorkspace(Number(appId));
    };

    function reminderTime(value) {
        if (!value) return '—';
        return new Date(value).toLocaleTimeString(typeof lang !== 'undefined' && lang === 'ru' ? 'ru-RU' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
    }

    function controlReminderFeedbackHtml(state) {
        if (!state) return '';
        if (state.error) return '<span class="is-error">' + esc(text('pcRemindersFailed', 'Could not send reminders. Please retry.')) + '</span>';
        var items = state.items || [];
        var sent = items.filter(function(item) { return item.status === 'sent'; });
        var unavailable = items.filter(function(item) { return ['unavailable', 'failed', 'rate_limited'].indexOf(item.status) !== -1; });
        var uncertain = items.filter(function(item) { return ['reserved', 'uncertain'].indexOf(item.status) !== -1; });
        var at = sent.map(function(item) { return item.sent_at || ''; }).sort().pop();
        return (sent.length ? '<span class="is-sent">' + esc(text('pcRemindersSentCount', 'Reminders sent via bot: {count} · {time}', { count: sent.length, time: reminderTime(at) })) + '</span>' : '') +
            (unavailable.length ? '<span class="is-error">' + esc(text('pcRemindersUnavailableCount', 'Not delivered: {count}', { count: unavailable.length })) + '</span>' : '') +
            (uncertain.length ? '<span>' + esc(text('pcRemindersUnconfirmedCount', 'Delivery unconfirmed: {count}', { count: uncertain.length })) + '</span>' : '');
    }

    async function loadControlReminderStatus(appId, force) {
        var previous = controlReminderStates.get(Number(appId));
        if (!force && previous && (previous.loading || Date.now() - previous.loadedAt < CACHE_TTL_MS)) return;
        controlReminderStates.set(Number(appId), Object.assign({}, previous, { loading: true }));
        try {
            var payload = await requestJson(API_BASE + '/projects/' + Number(appId) + '/testing-control/reminders?init_data=' + encodeURIComponent(initData()));
            controlReminderStates.set(Number(appId), Object.assign({}, payload, { loadedAt: Date.now(), loading: false }));
            refreshControlReminderUi(appId);
        } catch (_) {
            controlReminderStates.set(Number(appId), Object.assign({}, previous, { loadedAt: Date.now(), loading: false }));
        }
    }

    function playBellRemindAnimation(appId) {
        var safeAppId = Number(appId || 0);
        var container = document.getElementById('pc-today-' + safeAppId) || document.getElementById('project-card-' + safeAppId);
        if (!container) return;
        var existing = container.querySelector('.pc-bell-anim-overlay');
        if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

        var overlay = document.createElement('div');
        overlay.className = 'pc-bell-anim-overlay';
        overlay.setAttribute('aria-hidden', 'true');
        overlay.innerHTML = '<div class="pc-bell-anim-card">' +
            '<div class="pc-bell-anim-ripple"></div>' +
            '<div class="pc-bell-anim-ripple pc-bell-anim-ripple--2"></div>' +
            '<div class="pc-bell-anim-icon">' +
                '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg>' +
            '</div>' +
            '<span class="pc-bell-anim-text">' + esc(text('pcControlRemindAllSuccess', 'Reminders sent')) + '</span>' +
        '</div>';
        if (!container.style.position) container.style.position = 'relative';
        container.appendChild(overlay);

        if (window.tg && window.tg.HapticFeedback) {
            window.tg.HapticFeedback.notificationOccurred('success');
            setTimeout(function () {
                if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.impactOccurred('medium');
            }, 180);
            setTimeout(function () {
                if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.impactOccurred('light');
            }, 360);
        }

        setTimeout(function () {
            overlay.classList.add('is-fade-out');
            setTimeout(function () {
                if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
            }, 360);
        }, 1400);
    }

    window.pcToggleReceivedSection = function (appId) {
        var safeAppId = Number(appId || 0);
        if (collapsedReceived.has(safeAppId)) {
            collapsedReceived.delete(safeAppId);
            var data = cache.get(safeAppId);
            var count = (data && data.controlRows || []).filter(function (r) { return r.received; }).length;
            lastSeenReceivedCounts.set(safeAppId, count);
        } else {
            collapsedReceived.add(safeAppId);
        }
        refreshActivityWorkspace(safeAppId);
        if (window.tg && window.tg.HapticFeedback) {
            window.tg.HapticFeedback.selectionChanged();
        }
    };

    window.pcRemindAllPendingControl = async function (appId) {
        var safeAppId = Number(appId || 0);
        var project = projectById(safeAppId);
        if (!project || controlReminderSending.has(safeAppId)) return;
        controlReminderSending.add(safeAppId);
        refreshControlReminderUi(safeAppId);
        try {
            var response = await fetch(API_BASE + '/projects/' + safeAppId + '/testing-control/reminders', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ init_data: initData() }),
            });
            var payload = await response.json();
            if (!response.ok || payload.status !== 'success') throw new Error('reminders_failed');
            controlReminderStates.set(safeAppId, Object.assign({}, payload, { loadedAt: Date.now() }));
            playBellRemindAnimation(safeAppId);
            if (typeof showToast === 'function') showToast(text('pcRemindersResultToast', 'DMs sent: {count}', { count: Number(payload.sent_count || 0) }));
        } catch (_) {
            var previous = controlReminderStates.get(safeAppId) || {};
            controlReminderStates.set(safeAppId, Object.assign({}, previous, { error: true }));
        } finally {
            controlReminderSending.delete(safeAppId);
            refreshControlReminderUi(safeAppId);
        }
    };

    window.pcOfferMutual = function (appId, testerId, event) {
        if (event && event.stopPropagation) event.stopPropagation();
        var safeAppId = Number(appId || 0);
        var safeTesterId = Number(testerId || 0);
        var project = projectById(safeAppId);
        var tester = project && (project.testers || []).find(function (item) {
            return Number(item && item.tester_id) === safeTesterId;
        });
        var username = String(tester && (tester.username || '')).replace(/^@+/, '');
        if (typeof openDossierModal === 'function') {
            openDossierModal(username, safeTesterId, safeAppId);
        }
    };

    function removeCatchupProofRequestDialog() {
        var dialog = document.getElementById('pc-catchup-proof-request-dialog');
        if (dialog && dialog.parentNode) dialog.parentNode.removeChild(dialog);
    }

    function openCatchupProofRequestDialog(appId, testerId, missedDay) {
        removeCatchupProofRequestDialog();
        var project = projectById(appId);
        var tester = project && (project.testers || []).find(function (item) {
            return Number(item && item.tester_id || 0) === Number(testerId || 0);
        });
        if (!project || !tester) return;
        var catchup = catchupStateFor(project, tester);
        var day = Number(missedDay || 0);
        var requestableDays = (catchup && catchup.requestableMissedDays || []).map(Number);
        if (!isCatchupControlDay(day) || requestableDays.indexOf(day) === -1) {
            day = Number(requestableDays[0] || 0);
        }
        if (!isCatchupControlDay(day) || requestableDays.indexOf(day) === -1) return;
        var html = '<div id="pc-catchup-proof-request-dialog" class="modal-overlay pc-catchup-request-modal" role="presentation" onclick="if (event.target === this) pcCloseCatchupProofRequestDialog()">' +
            '<section class="modal-content pc-catchup-request-sheet" role="dialog" aria-modal="true" aria-labelledby="pc-catchup-request-title">' +
                '<div class="sheet-handle" aria-hidden="true"></div>' +
                '<div class="pc-catchup-request-sheet__head">' +
                    '<div class="pc-catchup-request-sheet__icon" aria-hidden="true">' + ICONS.image + '</div>' +
                    '<div><h3 id="pc-catchup-request-title">' + esc(text('pcCatchupRequestTitle', 'Catch-up control proof')) + '</h3>' +
                    '<p>' + esc(text('pcCatchupRequestDay', 'Control day {day}', { day: day })) + '</p></div>' +
                '</div>' +
                '<div class="pc-catchup-request-sheet__tester">' + avatarHtml(tester) +
                    '<span>' + esc(handleOf(tester)) + '</span></div>' +
                '<p class="pc-catchup-request-sheet__lead">' +
                    esc(text('pcCatchupRequestLead', 'The control proof for day {day} was missed. Send a request to complete it?', { day: day })) +
                '</p>' +
                '<ul class="pc-catchup-request-sheet__facts">' +
                    '<li>' + esc(text('pcCatchupRequestFactRegular', 'One screenshot, Bug, or Idea with a screenshot on the next regular day will close the request.')) + '</li>' +
                    '<li>' + esc(text('pcCatchupRequestFactBothWays', 'A catch-up report also completes today\'s test. Conversely, today\'s test with a screenshot closes one catch-up request.')) + '</li>' +
                    '<li>' + esc(text('pcCatchupRequestFactPenalty', 'If the tester does not close catch-up requests before the test ends, they receive −1 karma for each unclosed request.')) + '</li>' +
                '</ul>' +
                '<div class="pc-catchup-request-sheet__actions">' +
                    '<button type="button" class="btn btn-secondary" onclick="pcCloseCatchupProofRequestDialog()">' +
                        esc(text('pcCancel', 'Cancel')) + '</button>' +
                    '<button id="pc-catchup-request-submit" type="button" class="btn btn-primary" onclick="pcSubmitCatchupProofRequest(' + Number(appId) + ',' + Number(testerId) + ',' + day + ')">' +
                        esc(text('pcRequestProof', 'Request proof')) + '</button>' +
                '</div>' +
            '</section>' +
        '</div>';
        document.body.insertAdjacentHTML('beforeend', html);
        var dialog = document.getElementById('pc-catchup-proof-request-dialog');
        window.requestAnimationFrame(function () {
            if (dialog) dialog.classList.add('active');
        });
    }

    window.pcCloseCatchupProofRequestDialog = function () {
        var dialog = document.getElementById('pc-catchup-proof-request-dialog');
        if (!dialog) return;
        dialog.classList.remove('active');
        window.setTimeout(removeCatchupProofRequestDialog, 220);
    };

    window.pcRequestCatchupProof = function (appId, testerId, missedDay) {
        openCatchupProofRequestDialog(Number(appId), Number(testerId), Number(missedDay || 0));
    };

    window.pcSubmitCatchupProofRequest = async function (appId, testerId, missedDay) {
        var submit = document.getElementById('pc-catchup-request-submit');
        if (submit && submit.disabled) return;
        if (submit) {
            submit.disabled = true;
            submit.setAttribute('aria-busy', 'true');
            submit.classList.add('is-loading');
            submit.textContent = text('pcCatchupRequestSending', 'Sending…');
        }
        try {
            var response = await fetch(API_BASE + '/projects/' + Number(appId) + '/testing-control/catchup-proof-requests', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    init_data: initData(),
                    tester_id: Number(testerId),
                    missed_testing_day: Number(missedDay || 0),
                }),
            });
            var payload = await response.json();
            if (!response.ok || payload.status !== 'success') throw new Error(payload.error || payload.detail || 'catchup_request_failed');
            if (typeof showToast === 'function') showToast(text('pcCatchupRequestSent', 'Proof request sent'));
            window.pcCloseCatchupProofRequestDialog();
            var receipt = payload.request || {};
            if (receipt.state === 'requested') {
                window.pcApplySmartPingCatchups(appId, [{
                    tester_id: testerId,
                    day: receipt.missed_testing_day || missedDay,
                    request_id: receipt.id,
                    requested_at: receipt.requested_at,
                }]);
            }
            hydrate(appId, true);
        } catch (_) {
            if (typeof showToast === 'function') showToast(text('pcCatchupRequestFailed', 'Could not request proof'));
            if (submit) {
                submit.disabled = false;
                submit.removeAttribute('aria-busy');
                submit.classList.remove('is-loading');
                submit.textContent = text('pcRequestProof', 'Request');
            }
        }
    };

    window.pcCloseCatchupProofRequest = async function (appId, requestId) {
        if (Number(requestId || 0) <= 0) return;
        try {
            var response = await fetch(API_BASE + '/projects/' + Number(appId) + '/testing-control/catchup-proof-requests/' + Number(requestId) + '/close', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ init_data: initData() }),
            });
            var payload = await response.json();
            if (!response.ok || payload.status !== 'success') throw new Error(payload.error || payload.detail || 'catchup_close_failed');
            if (typeof showToast === 'function') showToast(text('pcCatchupClosed', 'Proof request closed'));
            hydrate(appId, true);
        } catch (_) {
            if (typeof showToast === 'function') showToast(text('pcCatchupCloseFailed', 'Could not close proof request'));
        }
    };

    function removeTesterControlActivitySheet() {
        var dialog = document.getElementById('pc-tester-activity-dialog');
        if (dialog && dialog.parentNode) dialog.parentNode.removeChild(dialog);
    }

    window.pcCloseTesterControlActivitySheet = function () {
        var dialog = document.getElementById('pc-tester-activity-dialog');
        if (!dialog) return;
        dialog.classList.remove('active');
        window.setTimeout(removeTesterControlActivitySheet, 220);
    };
    window.closeTesterControlActivitySheet = window.pcCloseTesterControlActivitySheet;

    function testerControlActivityView(appId, testerId, includeSummary, projectSnapshot) {
        var safeAppId = Number(appId || 0);
        var safeTesterId = Number(testerId || 0);
        var project = projectSnapshot || projectById(safeAppId) || (typeof _fixtureProject !== 'undefined' ? _fixtureProject : null);
        var tester = project && (project.testers || []).find(function (item) {
            return Number(item && (item.tester_id || item.id) || 0) === safeTesterId;
        });
        if (!project || !tester) return;

        var cacheKey = safeAppId + ':' + safeTesterId;
        var cachedRow = !projectSnapshot && _controlRowsByAppAndTester.get(cacheKey);
        var assessment = (cachedRow && cachedRow.activityAssessment)
            || (!projectSnapshot && _controlActivityAssessments.get(cacheKey))
            || (cachedRow ? calculateTesterControlActivityAssessment(cachedRow, project) : null)
            || (tester && tester.activityAssessment)
            || calculateTesterControlActivityAssessment(tester, project);
        var score = Math.max(0, Math.min(4, Number(assessment && assessment.riskScore || 0)));

        var cleanUsername = String(tester.username || '').replace(/^@+/, '');
        var titleText = cleanUsername
            ? text('pcActivitySheetTitle', 'Оценка активности: @{username}', { username: cleanUsername })
            : text('pcActivitySheetTitleFallback', 'Оценка активности: {name}', { name: tester.full_name || 'Тестер' });
        var subtitleText = text('pcActivitySheetSubtitle', 'Сигналы внимания');

        // Card 1: Yesterday
        var yData = (assessment && assessment.yesterday) || {};
        var yBadgeClass = yData.risk ? 'pc-activity-badge--warn' : 'pc-activity-badge--ok';
        var yBadgeText = yData.risk
            ? text('pcActivityBadgeMiss', 'Пропуск')
            : text('pcActivityBadgeNormal', 'Норма');

        // Card 2: Skips
        var sData = (assessment && assessment.skips) || {};
        var sBadgeClass = sData.risk ? 'pc-activity-badge--warn' : 'pc-activity-badge--ok';
        var sBadgeText = sData.risk
            ? text('pcActivityBadgeSkipsExceeded', 'Превышение')
            : text('pcActivityBadgeSkipsNormal', 'Норма');

        // Card 3: Rhythm
        var rData = (assessment && assessment.rhythm) || {};
        var rBadgeClass = rData.risk ? 'pc-activity-badge--warn' : 'pc-activity-badge--ok';
        var rBadgeText = rData.risk ? text('pcActivityBadgeDelay', 'Задержка') : text('pcActivityBadgeOnSchedule', 'В графике');

        // Card 4: Profile
        var pData = (assessment && assessment.profile) || {};
        var pBadgeClass = pData.risk ? 'pc-activity-badge--warn' : 'pc-activity-badge--ok';
        var pBadgeText = pData.risk ? text('pcActivityBadgeLowRating', 'Низкий рейтинг') : text('pcActivityBadgeNormal', 'Норма');
        var rVal = (pData.reliability != null) ? pData.reliability : 100;
        var kVal = (pData.karma != null) ? (pData.karma > 0 ? '+' + pData.karma : pData.karma) : 0;
        var pRelText = text('pcActivityProfileReliability', 'Надёжность {reliability}%', { reliability: rVal });
        var pKarmaText = text('pcActivityProfileKarma', 'Карма {karma}', { karma: kVal });
        var showReliability = !pData.risk || pData.lowReliability === true || (pData.lowReliability == null && rVal < 60);
        var showKarma = !pData.risk || pData.karmaNegative === true || (pData.karmaNegative == null && Number(pData.karma) < 0);
        if (pData.risk && !showReliability && !showKarma) {
            showReliability = true;
            showKarma = true;
        }
        var pTextHtml = '<span class="pc-activity-card__text pc-activity-card__text--profile">' +
            (showReliability ? '<span class="pc-activity-card__metric">' + esc(pRelText) + '</span>' : '') +
            (showKarma ? '<span class="pc-activity-card__metric">' + esc(pKarmaText) + '</span>' : '') +
        '</span>';

        // Summary Banner — meaningful verdict by signal count
        var summaryText = '';
        if (score <= 0) {
            summaryText = text(
                'pcActivitySummaryNormal',
                'Сигналов внимания нет. Тестер идёт по графику, но вы можете отправить напоминание при необходимости.'
            );
        } else if (score === 1) {
            summaryText = text(
                'pcActivitySummaryOne',
                'Зафиксирован 1 сигнал внимания. Ситуация стабильная — напоминание сейчас не критично.'
            );
        } else {
            summaryText = text(
                'pcActivitySummaryRisk',
                'Сработали {riskScore} из 4 сигналов внимания. Темп тестера сбит — напоминание поможет не сорвать день.',
                { riskScore: score }
            );
        }

        var infoIconSvg = '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="6.5"/><line x1="8" y1="7" x2="8" y2="11.5"/><circle cx="8" cy="5" r="0.75" fill="currentColor"/></svg>';

        return {tester:tester, assessment:assessment, score:score, titleText:titleText, subtitleText:subtitleText,
            detailsHtml: '<div class="pc-activity-cards-grid">' +
                    '<div class="pc-activity-card' + (yData.risk ? ' is-risk' : '') + '">' +
                        '<div class="pc-activity-card__header">' +
                            '<span class="pc-activity-card__category">' + esc(text('pcActivityCardYesterday', 'Вчерашний день')) + '</span>' +
                            '<span class="pc-activity-badge ' + yBadgeClass + '">' + esc(yBadgeText) + '</span>' +
                        '</div>' +
                        '<div class="pc-activity-card__body">' +
                            '<span class="pc-activity-card__text">' + esc(yData.text || '') + '</span>' +
                        '</div>' +
                    '</div>' +
                    '<div class="pc-activity-card' + (sData.risk ? ' is-risk' : '') + '">' +
                        '<div class="pc-activity-card__header">' +
                            '<span class="pc-activity-card__category">' + esc(text('pcActivityCardSkips', 'История пропусков')) + '</span>' +
                            '<span class="pc-activity-badge ' + sBadgeClass + '">' + esc(sBadgeText) + '</span>' +
                        '</div>' +
                        '<div class="pc-activity-card__body">' +
                            '<span class="pc-activity-card__text">' + esc(sData.text || '') + '</span>' +
                        '</div>' +
                    '</div>' +
                    '<div class="pc-activity-card' + (rData.risk ? ' is-risk' : '') + '">' +
                        '<div class="pc-activity-card__header">' +
                            '<span class="pc-activity-card__category">' + esc(text('pcActivityCardRhythm', 'Ритм активности')) + '</span>' +
                            '<span class="pc-activity-badge ' + rBadgeClass + '">' + esc(rBadgeText) + '</span>' +
                        '</div>' +
                        '<div class="pc-activity-card__body">' +
                            '<span class="pc-activity-card__text">' + esc(rData.text || '') + '</span>' +
                        '</div>' +
                    '</div>' +
                    '<div class="pc-activity-card' + (pData.risk ? ' is-risk' : '') + '">' +
                        '<div class="pc-activity-card__header">' +
                            '<span class="pc-activity-card__category">' + esc(text('pcActivityCardProfile', 'Профиль тестера')) + '</span>' +
                            '<span class="pc-activity-badge ' + pBadgeClass + '">' + esc(pBadgeText) + '</span>' +
                        '</div>' +
                        '<div class="pc-activity-card__body">' +
                            pTextHtml +
                        '</div>' +
                    '</div>' +
                '</div>' +
                (includeSummary === false ? '' : '<div class="pc-activity-summary-banner' + (score > 0 ? ' has-signals' : '') + '">' +
                    '<span class="pc-activity-summary-banner__icon" aria-hidden="true">' + infoIconSvg + '</span>' +
                    '<span class="pc-activity-summary-banner__text">' + esc(summaryText) + '</span>' +
                '</div>') };
    }

    window.pcOpenTesterControlActivitySheet = function (appId, testerId) {
        removeTesterControlActivitySheet();
        var view = testerControlActivityView(appId, testerId);
        if (!view) return;
        var safeAppId = Number(appId || 0), safeTesterId = Number(testerId || 0);
        var tester = view.tester, score = view.score, titleText = view.titleText, subtitleText = view.subtitleText;
        // Remind check: personal reminder already sent today?
        var currentDay = Number(tester.current_day || tester.testing_days || 0);
        var alreadyReminded = isTesterRemindedToday(safeAppId, safeTesterId);
        if (!alreadyReminded) {
            var receipts = controlReminderStates.get(safeAppId);
            if (receipts && Array.isArray(receipts.items)) {
                var found = receipts.items.find(function (item) {
                    return Number(item.tester_id) === safeTesterId && (!currentDay || Number(item.day) === currentDay);
                });
                if (found && found.personal_dm_opened_at) {
                    alreadyReminded = true;
                }
            }
        }

        var sendBtnHtml = alreadyReminded
            ? '<button id="pc-activity-sheet-send-btn" type="button" class="pc-activity-sheet__send-btn is-sent" disabled>' +
                esc(text('pcActivityRemindAlreadySent', '✓ Напоминание уже отправлено')) + '</button>'
            : '<button id="pc-activity-sheet-send-btn" type="button" class="pc-activity-sheet__send-btn" onclick="pcSubmitActivitySheetReminder(' + safeAppId + ',' + safeTesterId + ')">' +
                esc(text('pcActivitySendRemindBtn', 'Отправить напоминание')) + '</button>';

        var cancelBtnHtml = '<button type="button" class="pc-activity-sheet__cancel-btn" onclick="pcCloseTesterControlActivitySheet()">' +
            esc(text('pcActivityCloseBtn', 'Закрыть')) + '</button>';

        var html = '<div id="pc-tester-activity-dialog" class="modal-overlay pc-tester-activity-modal" role="presentation" onclick="if (event.target === this) pcCloseTesterControlActivitySheet()">' +
            '<section class="modal-content pc-tester-activity-sheet" role="dialog" aria-modal="true" aria-labelledby="pc-tester-activity-title" aria-describedby="pc-tester-activity-subtitle">' +
                '<div class="sheet-handle" aria-hidden="true"></div>' +
                '<div class="pc-tester-activity-sheet__header">' +
                    '<div class="pc-tester-activity-sheet__title-row">' +
                        '<h3 id="pc-tester-activity-title" class="pc-tester-activity-sheet__title">' + esc(titleText) + '</h3>' +
                        '<span class="pc-tester-activity-sheet__signal-count">' + score + '/4</span>' +
                    '</div>' +
                    '<div id="pc-tester-activity-subtitle" class="pc-tester-activity-sheet__subtitle">' + esc(subtitleText) + '</div>' +
                '</div>' +
                view.detailsHtml +
                '<div class="pc-activity-sheet__footer">' +
                    sendBtnHtml +
                    cancelBtnHtml +
                '</div>' +
            '</section>' +
        '</div>';

        document.body.insertAdjacentHTML('beforeend', html);
        var dialog = document.getElementById('pc-tester-activity-dialog');
        window.requestAnimationFrame(function () {
            if (dialog) dialog.classList.add('active');
        });
    };

    window.pcRenderTesterActivityAssessment = function(container, appId, testerId, projectSnapshot) {
        if (!container) return;
        var requestToken = {};
        container._pcAssessmentRequest = requestToken;
        var view = testerControlActivityView(appId, testerId, false, projectSnapshot);
        var canLoad = !view && !projectSnapshot && Number(appId) > 0 && Number(testerId) > 0
            && typeof userId !== 'undefined' && Number(userId) > 0;
        var assessment = view ? view.assessment : null;
        var score = view ? view.score : null;
        var status = text('bellActivityStatus' + (view ? score : 'Unknown'), 'Нет данных');
        var subtitle = canLoad ? text('bellActivityLoading', 'Загружаем оценку активности…')
            : text(view ? 'bellActivitySubtitle' + score : 'bellActivityUnavailable', 'Данные оценки пока недоступны.');
        container.innerHTML = '<details class="bell-remind-assessment bell-remind-assessment--' + (view ? score : 'unknown') + '">' +
            '<summary class="bell-remind-assessment__toggle">' +
                '<span class="bell-remind-assessment__indicator pc-smart-bell--' + (view ? view.score : 0) + '" aria-hidden="true">' + smartBellIndicatorHtml(assessment) + '</span>' +
                '<strong class="bell-remind-assessment__title">' + esc(text('bellActivityTitle', 'Оценка активности')) + '</strong>' +
                '<span class="bell-remind-assessment__status"><span class="bell-remind-assessment__count">' + (view ? score : '—') + '/4</span> · ' + esc(status) + '</span>' +
                '<svg class="bell-remind-assessment__chevron" aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m3.5 6 4.5 4 4.5-4"/></svg>' +
                '<span class="bell-remind-assessment__subtitle">' + esc(subtitle) + '</span>' +
            '</summary><div class="bell-remind-assessment__body">' +
                (view ? view.detailsHtml : '') +
            '</div></details>';
        if (canLoad) {
            requestJson(API_BASE + '/projects/' + Number(userId) + '?init_data=' + encodeURIComponent(initData()), true)
                .then(function(payload) {
                    if (container._pcAssessmentRequest !== requestToken || !container.innerHTML) return;
                    var project = (payload.projects || []).find(function(item) {
                        return Number(item.id || item.app_id) === Number(appId);
                    });
                    window.pcRenderTesterActivityAssessment(container, appId, testerId,
                        project ? Object.assign({}, project, { id: Number(appId) }) : { id: Number(appId), testers: [] });
                }).catch(function() {
                    if (container._pcAssessmentRequest !== requestToken || !container.innerHTML) return;
                    window.pcRenderTesterActivityAssessment(container, appId, testerId, { id: Number(appId), testers: [] });
                });
        }
    };
    window.openTesterControlActivitySheet = window.pcOpenTesterControlActivitySheet;

    window.pcSubmitActivitySheetReminder = function (appId, testerId) {
        var safeAppId = Number(appId || 0);
        var safeTesterId = Number(testerId || 0);
        var project = projectById(safeAppId) || (typeof _fixtureProject !== 'undefined' ? _fixtureProject : null);
        var tester = project && (project.testers || []).find(function (item) {
            return Number(item && (item.tester_id || item.id) || 0) === safeTesterId;
        });
        if (!tester) return;
        var day = Number(tester.current_day || tester.testing_days || 0);
        var skips = Number(tester.consecutive_skips || 0);

        pcRemindTester(safeAppId, safeTesterId, 'control', {
            day: day,
            skips: skips,
            onSent: function () {
                var sendBtn = document.getElementById('pc-activity-sheet-send-btn');
                if (sendBtn) {
                    sendBtn.disabled = true;
                    sendBtn.classList.add('is-sent');
                    sendBtn.textContent = text('pcActivityRemindSent', '✓ Напоминание отправлено');
                }
            },
        });
    };

    window.pcOpenProof = function (appId, proofId, mediaIndex, extraOptions) {
        if (mediaIndex == null && typeof pcOpenProofOverview === 'function') {
            return pcOpenProofOverview(appId, proofId, 1, extraOptions);
        }
        var row = findRow(appId, proofId);
        var project = (typeof projectById === 'function' && appId) ? projectById(appId) : null;
        var tester = (row && row.tester) || null;
        var day = (row && row.day) || (extraOptions && extraOptions.day) || 0;
        if (!tester && extraOptions && extraOptions.testerId && project && Array.isArray(project.testers)) {
            tester = project.testers.find(function (t) {
                return Number(t && (t.tester_id || t.id) || 0) === Number(extraOptions.testerId);
            }) || null;
        }
        var fallbackTitle = (tester && handleOf(tester)) || (extraOptions && extraOptions.title) || '';
        var fallbackSubtitle = day ? (workspaceText('День ', 'Day ') + day) : ((extraOptions && extraOptions.subtitle) || '');
        var safeTesterId = Number((tester && (tester.tester_id || tester.id)) || (extraOptions && extraOptions.testerId) || 0);
        var identity = testerIdentity(tester);
        if (typeof openCheckinProofPreview !== 'function') return;
        return openCheckinProofPreview(Number(proofId || 0), Number(mediaIndex || 0), {
            appId: Number(appId || 0),
            testerId: safeTesterId || identity.testerId,
            fullName: identity.fullName,
            username: identity.username,
            imageCount: Number((extraOptions && extraOptions.imageCount) || (row && row.imageCount) || 1),
            title: fallbackTitle,
            subtitle: fallbackSubtitle,
        });
    };

    window.pcOpenProofOverview = function(appId, proofId, fallbackCount, extraOptions) {
        var pid = Number(proofId || 0);
        if (pid > 0) {
            sessionReviewedItems.add('proof:' + pid);
            var btn = document.querySelector('[onclick*="pcOpenProofOverview(' + Number(appId) + ',' + pid + '"]');
            if (btn) {
                var step = btn.closest('.pc-activity-timeline-step');
                if (step) {
                    step.classList.remove('is-pending');
                    step.classList.add('is-completed');
                }
            }
        }
        var row = findRow(appId, proofId);
        var project = (typeof projectById === 'function' && appId) ? projectById(appId) : null;
        var tester = (row && row.tester) || null;
        var day = (row && row.day) || (extraOptions && extraOptions.day) || 0;
        if (!tester && extraOptions && extraOptions.testerId && project && Array.isArray(project.testers)) {
            tester = project.testers.find(function (t) {
                return Number(t && (t.tester_id || t.id) || 0) === Number(extraOptions.testerId);
            }) || null;
        }
        var fallbackTitle = (tester && handleOf(tester)) || (extraOptions && extraOptions.title) || '';
        var fallbackSubtitle = day ? (workspaceText('День ', 'Day ') + day) : ((extraOptions && extraOptions.subtitle) || '');
        var fallbackImageCount = Number((extraOptions && extraOptions.imageCount) || (row && row.imageCount) || fallbackCount || 1);
        var identity = testerIdentity(tester);
        var safeTesterId = Number((tester && (tester.tester_id || tester.id)) || (extraOptions && extraOptions.testerId) || identity.testerId || 0);

        if (typeof openCheckinProofOverview === 'function') {
            return openCheckinProofOverview(Number(proofId), {
                appId: Number(appId || 0),
                testerId: safeTesterId,
                fullName: identity.fullName,
                username: identity.username,
                imageCount: fallbackImageCount,
                title: fallbackTitle,
                subtitle: fallbackSubtitle,
                returnToAppreciation: !!(extraOptions && extraOptions.returnToAppreciation),
            });
        }
        if (typeof openCheckinProofPreview === 'function') {
            return openCheckinProofPreview(Number(proofId || 0), 0, {
                appId: Number(appId || 0),
                testerId: safeTesterId,
                fullName: identity.fullName,
                username: identity.username,
                imageCount: fallbackImageCount,
                title: fallbackTitle,
                subtitle: fallbackSubtitle,
                returnToAppreciation: !!(extraOptions && extraOptions.returnToAppreciation),
            });
        }
    };

    /* ==========================================================================
       Contributor Dossier Modal Implementation
       ========================================================================== */

    var _contributorDossierSeq = 0;
    var _contributorDossierProfiles = new Map();

    function setupDossierSwipeDown(modalEl) {
        var sheet = modalEl ? modalEl.querySelector('.pc-dossier-sheet') : null;
        var body = modalEl ? modalEl.querySelector('.pc-dossier-body') : null;
        if (!sheet || sheet._hasSwipeListener) return;
        sheet._hasSwipeListener = true;
        var startY = 0;
        var currentY = 0;
        var isDragging = false;

        sheet.addEventListener('touchstart', function (e) {
            if (body && body.contains(e.target) && body.scrollTop > 5) return;
            startY = e.touches[0].clientY;
            currentY = startY;
            isDragging = true;
        }, { passive: true });

        sheet.addEventListener('touchmove', function (e) {
            if (!isDragging) return;
            currentY = e.touches[0].clientY;
            var delta = currentY - startY;
            if (delta > 0) {
                sheet.style.transform = 'translateY(' + delta + 'px)';
            }
        }, { passive: true });

        sheet.addEventListener('touchend', function () {
            if (!isDragging) return;
            isDragging = false;
            var delta = currentY - startY;
            sheet.style.transform = '';
            if (delta > 90) {
                window.closeContributorDossierModal();
            }
        });
        sheet.addEventListener('touchcancel', function () {
            isDragging = false;
            sheet.style.transform = '';
        });
    }

    function rewardCategory(entry) {
        if (entry.kind !== 'feedback') return 'general';
        var kind = String(entry.feedback_type || '');
        return kind === 'bug' ? 'bug' : (kind === 'idea' ? 'idea' : 'review');
    }

    function dossierRewardCategoryHtml(project, testerId, category) {
        var entries = rewardEntriesForTester(project, testerId).filter(function (entry) { return rewardCategory(entry) === category; });
        if (!entries.length) return '';
        return '<button type="button" class="pc-dossier-reward-note" onclick="pcFocusContributorRewards(\'' + category + '\')">' +
            esc(text('pcRewardsCategoryLabel', 'Appreciation')) + ': ' + rewardAmountHtml(entries) + ' <span aria-hidden="true">›</span></button>';
    }

    function dossierRewardEntriesHtml(project, entries, focus) {
        return entries.map(function (entry) {
            var today = rewardIsToday(project, entry) && Number(entry.run_iteration || 1) === Number(project.run_iteration || 1);
            var focused = focus === 'earlier' ? !today : (focus && rewardCategory(entry) === focus);
            var day = entry.reward_local_date || '';
            var dateLabel = day ? new Date(day + 'T12:00:00Z').toLocaleDateString(typeof lang !== 'undefined' && lang === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : text('pcRewardDateUnknown', 'Date not recorded');
            var action = entry.feedback_id ? '<button type="button" class="pc-dossier-reward__open" onclick="closeContributorDossierModal(); pcOpenFeedback(' + Number(project.id || project.app_id) + ',' + Number(entry.feedback_id) + ')">' + esc(text('pcRewardOpenReport', 'Open report')) + ' ›</button>' : '';
            var row = '<span class="pc-dossier-reward__main"><span class="pc-dossier-reward__label">' + esc(rewardReasonLabel(entry, true)) + '</span>' +
                '<span class="pc-dossier-reward__date">' + (today ? esc(text('pcRewardTodayShort', 'Today')) + ' · ' : '') + esc(dateLabel) + '</span></span>' +
                '<span class="pc-dossier-reward__amount" aria-label="' + esc(rewardAmountLabel([entry])) + '">' + rewardAmountHtml([entry]) + '</span>';
            if (!entry.reason && !action) {
                return '<div class="pc-dossier-reward' + (focused ? ' is-focused' : '') + '" data-reward-category="' + rewardCategory(entry) + '" data-reward-earlier="' + (!today) + '" title="' + esc(rewardReasonLabel(entry)) + '"><div class="pc-dossier-reward__summary">' + row + '</div></div>';
            }
            return '<details class="pc-dossier-reward' + (focused ? ' is-focused' : '') + '" data-reward-category="' + rewardCategory(entry) + '" data-reward-earlier="' + (!today) + '">' +
                '<summary>' + row + '</summary>' +
                '<div class="pc-dossier-reward__detail">' +
                (entry.reason ? '<p class="pc-dossier-reward__reason">' + esc(entry.reason) + '</p>' : '') + action + '</div></details>';
        }).join('');
    }

    function dossierRewardHistoryHtml(project, testerId, focus) {
        if (!project) return '';
        var current = rewardEntriesForTester(project, testerId);
        var previous = rewardEntriesForTester(project, testerId, 'previous');
        var allEntries = current.concat(previous);
        if (!allEntries.length) return '';

        var totalKarma = 0;
        var totalBust = 0;
        allEntries.forEach(function (entry) {
            totalKarma += Number(entry.karma_amount || 0);
            totalBust += Number(entry.bust_amount || 0);
        });

        var karmaChipHtml = totalKarma > 0
            ? '<span class="pc-dossier-reward-sum-chip is-karma">' + rewardKarmaIconHtml() + '<span>+' + totalKarma.toFixed(1) + ' ' + esc(text('karmaWord', 'кармы')) + '</span></span>'
            : '';
        var bustChipHtml = totalBust > 0
            ? '<span class="pc-dossier-reward-sum-chip is-bust">💎 <span>+' + Number(totalBust.toFixed(1)) + ' $BUST</span></span>'
            : '';

        var fromYou = text('pcDossierUnifiedFromYou', 'От вас тестеру');
        var runsNote = previous.length
            ? (current.length ? text('pcDossierUnifiedRunsBoth', 'текущий и прошлые запуски') : text('pcDossierUnifiedRunsPast', 'прошлые запуски'))
            : text('pcDossierUnifiedRunsCurrent', 'текущий запуск');
        var countStr = text('pcDossierUnifiedRewardsCount', '{count} поощр.', { count: allEntries.length });
        var subtitleStr = fromYou + ' · ' + runsNote + ' · ' + countStr;

        var currentHtml = current.length
            ? '<div id="pc-dossier-current-rewards" class="pc-dossier-rewards-group">' +
                (previous.length
                    ? '<div class="pc-dossier-rewards-group__title">' + esc(text('pcRewardsRunTitle', 'Благодарности за текущий запуск')) + '</div>'
                    : '') +
                dossierRewardEntriesHtml(project, current, focus) +
              '</div>'
            : '<div id="pc-dossier-current-rewards"></div>';

        var previousHtml = '';
        if (previous.length) {
            var runs = Array.from(new Set(previous.map(function (entry) { return Number(entry.run_iteration || 1); }))).sort(function (a, b) { return b - a; });
            previousHtml = '<details class="pc-dossier-previous-rewards"><summary><span>' + esc(text('pcRewardsPreviousRuns', 'Предыдущие запуски')) + '</span><span class="pc-dossier-rewards-count">' + previous.length + '</span></summary>' +
                runs.map(function (oldRun) { return '<h4 class="pc-dossier-reward-run">' + esc(text('pcLaunchNumber', 'Run {run}', { run: oldRun })) + '</h4>' + dossierRewardEntriesHtml(project, previous.filter(function (entry) { return Number(entry.run_iteration || 1) === oldRun; }), ''); }).join('') + '</details>';
        }

        return '<section class="pc-dossier-section pc-dossier-rewards-section">' +
            '<details class="pc-dossier-rewards-unified pc-dossier-rewards-current"' + (focus ? ' open' : '') + '>' +
                '<summary class="pc-dossier-rewards-unified__head">' +
                    '<div class="pc-dossier-rewards-unified__head-row">' +
                        '<div class="pc-dossier-rewards-unified__title-group">' +
                            '<span class="pc-dossier-rewards-unified__icon" aria-hidden="true">🎁</span>' +
                            '<div class="pc-dossier-rewards-unified__title">' + esc(text('pcDossierUnifiedRewardsTitle', 'Выданные награды')) + '</div>' +
                        '</div>' +
                        '<span class="pc-dossier-rewards-unified__arrow" aria-hidden="true">›</span>' +
                    '</div>' +
                    '<div class="pc-dossier-rewards-unified__sub-row">' +
                        '<div class="pc-dossier-rewards-unified__subtitle">' + esc(subtitleStr) + '</div>' +
                        '<div class="pc-dossier-rewards-unified__meta">' +
                            karmaChipHtml +
                            bustChipHtml +
                        '</div>' +
                    '</div>' +
                '</summary>' +
                '<div class="pc-dossier-rewards-unified__body">' +
                    currentHtml +
                    previousHtml +
                '</div>' +
            '</details>' +
        '</section>';
    }

    window.pcFocusContributorRewards = function (category) {
        var section = document.getElementById('pc-dossier-current-rewards') || document.querySelector('.pc-dossier-rewards-unified');
        if (!section) return;
        var unified = section.closest('.pc-dossier-rewards-unified') || section.querySelector('.pc-dossier-rewards-unified');
        if (unified) unified.open = true;
        var first = null;
        var root = section.closest('.pc-dossier-rewards-section') || section;
        root.querySelectorAll('.pc-dossier-reward').forEach(function (node) {
            var match = category === 'earlier' ? node.getAttribute('data-reward-earlier') === 'true' : node.getAttribute('data-reward-category') === category;
            node.classList.toggle('is-focused', match);
            if (match && !first) first = node;
        });
        if (first) {
            first.open = true;
            try { first.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (_) {}
        }
    };

    function renderContributorDossierHtml(opts) {
        var profile = opts.profile || {};
        var tester = opts.tester || {};
        var appId = opts.appId;
        var testerId = opts.testerId;
        var safeTesterId = Number(testerId || 0);
        var project = opts.project || (typeof projectById === 'function' ? projectById(appId) : null);
        var username = opts.username || profile.username || tester.username || '';
        var cleanUsername = String(username || '').replace(/^@+/, '');

        // 1. Hero identity
        var fullName = profile.full_name || tester.full_name || cleanUsername || ('ID: ' + testerId);
        var avatarUrl = profile.avatar_url || tester.avatar_url || '';
        var initials = (fullName.trim().split(/\s+/).map(function (w) { return w[0] || ''; }).join('').slice(0, 2) || cleanUsername.slice(0, 2) || '?').toUpperCase();
        var avatarHtml = avatarUrl
            ? '<img src="' + esc(avatarUrl) + '" alt="" onerror="this.style.display=\'none\'; if (this.nextElementSibling) this.nextElementSibling.style.display=\'flex\';" /><span style="display:none;">' + esc(initials) + '</span>'
            : '<span>' + esc(initials) + '</span>';

        var karmaIcon = typeof window.karmaIconHtml === 'function'
            ? window.karmaIconHtml('karma-yin-icon--inline')
            : '<svg class="karma-yin-icon karma-yin-icon--inline" viewBox="-40 -40 80 80" aria-hidden="true" focusable="false" style="width:12px;height:12px;"><circle r="38" fill="#000000" stroke="#ffffff" stroke-width="2"></circle><path fill="#ffffff" d="M0,38a38,38 0 0 1 0,-76a19,19 0 0 1 0,38a19,19 0 0 0 0,38"></path><circle r="5.5" cy="19" fill="#ffffff"></circle><circle r="5.5" cy="-19" fill="#000000"></circle></svg>';
        var karmaRaw = profile.karma != null ? profile.karma : (tester.karma != null ? tester.karma : 0);
        var karmaNum = Number(karmaRaw || 0);
        var karmaFormatted = karmaNum > 0 ? ('+' + karmaNum) : String(karmaNum);
        var karmaLabel = text('pcDossierKarma', 'Карма: {karma}', { karma: karmaFormatted });

        // Platform-wide Quality & Sprint metrics
        var bugsAccepted = Number(profile.bugs_count || profile.bugs_accepted_count || 0);
        var bugsPending = Number(profile.bugs_pending_count || 0);
        var ideasAccepted = Number(profile.ideas_count || profile.ideas_accepted_count || 0);
        var ideasPending = Number(profile.ideas_pending_count || 0);
        var reviewsAccepted = Number(profile.play_reviews_count || profile.play_reviews_accepted_count || 0);
        var reviewsPending = Number(profile.play_reviews_pending_count || 0);

        var allAccepted = bugsAccepted + ideasAccepted + reviewsAccepted;
        var acceptedTotal = Math.max(allAccepted, Number(profile.feedback_accepted_total || 0));
        var rejectedTotal = Number(profile.feedback_rejected_total != null ? profile.feedback_rejected_total : (tester.feedback_rejected_total || 0));
        var resolvedTotal = acceptedTotal + rejectedTotal;
        var allPending = bugsPending + ideasPending + reviewsPending;
        var submittedTotal = Number(profile.feedback_submitted_total != null ? profile.feedback_submitted_total : (resolvedTotal + allPending));

        var acceptanceRate = resolvedTotal > 0 ? Math.round((acceptedTotal / resolvedTotal) * 100) : null;

        var lifetimeScore = Math.round(Number(profile.contribution_lifetime_score != null ? profile.contribution_lifetime_score : (tester.contribution_lifetime_score || profile.season_score || 0)));
        var wins = Number(profile.contribution_wins_count || tester.contribution_wins_count || 0);
        var top5 = Number(profile.contribution_top5_count || tester.contribution_top5_count || 0);
        var top10 = Number(profile.contribution_top10_count || tester.contribution_top10_count || 0);
        var topFinishes = top5 + top10;
        var bestRank = profile.contribution_best_rank != null ? Number(profile.contribution_best_rank) : (tester.contribution_best_rank != null ? Number(tester.contribution_best_rank) : (profile.season_rank != null ? Number(profile.season_rank) : null));

        var projectSeries = Number(profile.project_screenshot_series_count != null ? profile.project_screenshot_series_count : (tester.screenshotSeriesCount || 0));
        var totalSeries = Number(profile.screenshot_series_total != null ? profile.screenshot_series_total : (tester.screenshot_series_total || 0));
        var isNewbie = Boolean(profile.reliability_status === 'newbie' || tester.reliability_status === 'newbie' || resolvedTotal < 3);

        // Compute Rank Status
        var rankClass = '--newbie';
        var rankText = text('pcDossierRankNewbie', '🐣 Новый участник');

        if (acceptanceRate != null && acceptanceRate < 40 && resolvedTotal >= 3) {
            rankClass = '--warn';
            rankText = text('pcDossierRankMixed', '⚠️ Смешанная точность');
        } else if (wins > 0 || top5 > 0 || (bestRank && bestRank <= 5) || lifetimeScore > 100) {
            rankClass = '--top5';
            rankText = text('pcDossierRankTop5', '⭐️ Высокая активность / Участник Топ-5');
        } else if (acceptanceRate != null && acceptanceRate >= 70 && resolvedTotal >= 3) {
            rankClass = '--experienced';
            rankText = text('pcDossierRankExperienced', '🎯 Опытный контрибьютор');
        } else if (projectSeries > 0 || totalSeries >= 10 || Boolean(tester.is_screenshot_regular)) {
            rankClass = '--explorer';
            rankText = text('pcDossierRankExplorer', '📱 Исследователь интерфейса');
        } else if (isNewbie || resolvedTotal < 3) {
            rankClass = '--newbie';
            rankText = text('pcDossierRankNewbie', '🐣 Новый участник');
        }

        // Section 1: Sprints & Achievements
        var sprintsContent = '';
        var hasSprintParticipation = (lifetimeScore > 0 || wins > 0 || topFinishes > 0 || (bestRank && bestRank > 0));
        if (!hasSprintParticipation) {
            sprintsContent = '<div class="pc-dossier-card-empty">' +
                '<div style="font-size: 16px; margin-bottom: 4px;" aria-hidden="true">⏱️</div>' +
                '<div>' + esc(text('pcDossierSprintsEmpty', 'Ещё не участвовал в сезонных спринтах')) + '</div>' +
            '</div>';
        } else {
            var bestRankStr = bestRank ? text('pcDossierRankPlace', '#{rank} место', { rank: bestRank }) : '—';
            sprintsContent = '<div class="pc-dossier-grid">' +
                '<div class="pc-dossier-stat-card">' +
                    '<div class="pc-dossier-stat-card__val notranslate">' + lifetimeScore + '</div>' +
                    '<div class="pc-dossier-stat-card__lbl">' + esc(text('pcDossierLifetimeScore', 'Вклад за всё время')) + '</div>' +
                '</div>' +
                '<div class="pc-dossier-stat-card">' +
                    '<div class="pc-dossier-stat-card__val notranslate">' + wins + '</div>' +
                    '<div class="pc-dossier-stat-card__lbl">' + esc(text('pcDossierWins', 'Победы (1-е место)')) + '</div>' +
                '</div>' +
                '<div class="pc-dossier-stat-card">' +
                    '<div class="pc-dossier-stat-card__val notranslate">' + topFinishes + '</div>' +
                    '<div class="pc-dossier-stat-card__lbl">' + esc(text('pcDossierTopFinishes', 'В Топ-5 / Топ-10')) + '</div>' +
                '</div>' +
                '<div class="pc-dossier-stat-card">' +
                    '<div class="pc-dossier-stat-card__val notranslate">' + esc(bestRankStr) + '</div>' +
                    '<div class="pc-dossier-stat-card__lbl">' + esc(text('pcDossierBestRank', 'Лучший результат')) + '</div>' +
                '</div>' +
            '</div>';
        }

        // Section 2: Feedback Quality (Strict mathematical consistency)
        var qualityText = '';
        var barFillClass = 'pc-dossier-bar__fill--sky';
        var barWidthPct = 0;

        if (resolvedTotal < 3) {
            qualityText = text('pcDossierQualityPending', '⏳ На рассмотрении (статистика формируется после первых проверок)');
            barWidthPct = (submittedTotal > 0 || allPending > 0) ? 35 : 15;
            barFillClass = 'pc-dossier-bar__fill--sky';
        } else {
            var roundRate = Math.round(acceptanceRate);
            barWidthPct = Math.max(8, Math.min(100, roundRate));
            qualityText = text('pcDossierAcceptanceRate', 'Принятие отчётов: {pct}% ({accepted} из {total} одобрено)', {
                pct: roundRate,
                accepted: acceptedTotal,
                total: resolvedTotal
            });
            barFillClass = roundRate >= 70 ? 'pc-dossier-bar__fill--good' : (roundRate >= 40 ? 'pc-dossier-bar__fill--warn' : 'pc-dossier-bar__fill--bad');
        }

        var bugsPendingHtml = bugsPending > 0
            ? '<span class="pc-dossier-subtext">' + esc(text('pcDossierPendingPart', ' • {count} на рассмотрении', { count: bugsPending })) + '</span>'
            : '';
        var ideasPendingHtml = ideasPending > 0
            ? '<span class="pc-dossier-subtext">' + esc(text('pcDossierPendingPart', ' • {count} на рассмотрении', { count: ideasPending })) + '</span>'
            : '';
        var reviewsPendingHtml = reviewsPending > 0
            ? '<span class="pc-dossier-subtext">' + esc(text('pcDossierPendingPart', ' • {count} на рассмотрении', { count: reviewsPending })) + '</span>'
            : '';

        var bugsRowHtml = '🐞 <strong class="pc-dossier-row-label">' + esc(text('pcDossierLabelBugs', 'Найдено багов:')) + '</strong> ' +
            esc(text('pcDossierAcceptedCount', '{count} принято', { count: bugsAccepted })) + bugsPendingHtml;
        var ideasRowHtml = '💡 <strong class="pc-dossier-row-label">' + esc(text('pcDossierLabelIdeas', 'Рекомендаций:')) + '</strong> ' +
            esc(text('pcDossierApprovedCount', '{count} одобрено', { count: ideasAccepted })) + ideasPendingHtml;
        var reviewsRowHtml = '📝 <strong class="pc-dossier-row-label">' + esc(text('pcDossierLabelReviews', 'Отзывов:')) + '</strong> ' +
            esc(text('pcDossierAcceptedCount', '{count} принято', { count: reviewsAccepted })) + reviewsPendingHtml;

        // Section 3: Contribution to Your Project
        var checkinsDone = Number(tester.checkins_count != null ? tester.checkins_count : (profile.project_checkins_count || 0));
        var currentDay = testerDayNumber(tester);
        if (!currentDay || currentDay < 1) {
            currentDay = Number(tester.testing_days || tester.testing_day || profile.testing_days || 0);
        }
        if (currentDay < 1 && (tester.start_date || profile.project_start_date)) {
            var sDate = new Date(tester.start_date || profile.project_start_date);
            if (!isNaN(sDate.getTime())) {
                var now = new Date();
                var diff = Math.floor((now - sDate) / (1000 * 60 * 60 * 24)) + 1;
                if (diff > 0) currentDay = diff;
            }
        }
        var expectedDays = Math.max(1, Math.min(14, Math.max(currentDay || 1, checkinsDone)));
        var checkinsPct = Math.min(100, Math.round((checkinsDone / expectedDays) * 100));
        var checkinsLabel = text('pcDossierCheckinProgress', '{done} из {total} дней • {pct}%', { done: checkinsDone, total: expectedDays, pct: checkinsPct });

        var reviewsRequested = Boolean(!project || project.request_reviews !== false);
        var playStatusRaw = String(tester.play_review_status || profile.project_play_review_status || '').toLowerCase();
        var playReviewLabel = text('pcDossierPlayReviewNone', '⚪️ Пока не оставлен');
        var playReviewBadgeClass = 'pc-dossier-badge-status--neutral';

        if (playStatusRaw === 'approved' || Boolean(tester.play_feedback_submitted)) {
            playReviewLabel = text('pcDossierPlayReviewApproved', '⭐️ Оставлен и подтверждён');
            playReviewBadgeClass = 'pc-dossier-badge-status--green';
        } else if (playStatusRaw === 'pending' || playStatusRaw === 'submitted') {
            playReviewLabel = text('pcDossierPlayReviewPending', '⏳ На проверке');
            playReviewBadgeClass = 'pc-dossier-badge-status--sky';
        } else if (!reviewsRequested) {
            playReviewLabel = text('pcDossierPlayReviewNotRequested', 'Не запрашивался вами');
            playReviewBadgeClass = 'pc-dossier-badge-status--neutral';
        }

        var seriesText = text('pcDossierProjectSeriesCount', '{count} {series_word}', { count: projectSeries, series_word: pluralizeSeries(projectSeries) });

        // Project Feedback Counts
        var projectBugsTotal = Number(profile.project_bugs_total != null ? profile.project_bugs_total : 0);
        var projectBugsAccepted = Number(profile.project_bugs_accepted != null ? profile.project_bugs_accepted : 0);
        var projectBugsPending = Number(profile.project_bugs_pending != null ? profile.project_bugs_pending : 0);
        var projectIdeasTotal = Number(profile.project_ideas_total != null ? profile.project_ideas_total : 0);
        var projectIdeasAccepted = Number(profile.project_ideas_accepted != null ? profile.project_ideas_accepted : 0);
        var projectIdeasPending = Number(profile.project_ideas_pending != null ? profile.project_ideas_pending : 0);
        var projectReviewsTotal = Number(profile.project_reviews_total != null ? profile.project_reviews_total : 0);
        var projectReviewsAccepted = Number(profile.project_reviews_accepted != null ? profile.project_reviews_accepted : 0);
        var projectReviewsPending = Number(profile.project_reviews_pending != null ? profile.project_reviews_pending : 0);

        if (typeof window !== 'undefined' && Array.isArray(window._activeProjectFeedbackItems) && (!projectBugsTotal && !projectIdeasTotal && !projectReviewsTotal)) {
            var pBugs = 0, pBugsAcc = 0, pBugsPend = 0;
            var pIdeas = 0, pIdeasAcc = 0, pIdeasPend = 0;
            var pRevs = 0, pRevsAcc = 0, pRevsPend = 0;
            window._activeProjectFeedbackItems.forEach(function (f) {
                if (!f || Number(f.tester_id || f.user_id || 0) !== safeTesterId) return;
                if (Number(f.app_id || 0) !== Number(appId || 0)) return;
                if (Number(f.run_iteration || 1) !== Number(project && project.run_iteration || 1)) return;
                var t = String(f.type || '').toLowerCase();
                var st = String(f.status || '').toLowerCase();
                var isAcc = st === 'accepted' || st === 'approved' || st === 'processed' || st === 'tipped';
                var isPend = st === 'pending' || st === 'submitted' || st === 'new';
                if (t === 'bug') {
                    pBugs++;
                    if (isAcc) pBugsAcc++;
                    else if (isPend) pBugsPend++;
                } else if (t === 'idea') {
                    pIdeas++;
                    if (isAcc) pIdeasAcc++;
                    else if (isPend) pIdeasPend++;
                } else if (t.indexOf('review') >= 0) {
                    pRevs++;
                    if (isAcc) pRevsAcc++;
                    else if (isPend) pRevsPend++;
                }
            });
            if (pBugs > 0) { projectBugsTotal = pBugs; projectBugsAccepted = pBugsAcc; projectBugsPending = pBugsPend; }
            if (pIdeas > 0) { projectIdeasTotal = pIdeas; projectIdeasAccepted = pIdeasAcc; projectIdeasPending = pIdeasPend; }
            if (pRevs > 0) { projectReviewsTotal = pRevs; projectReviewsAccepted = pRevsAcc; projectReviewsPending = pRevsPend; }
        }

        var projectFeedbackPendingTotal = Number(profile.project_feedback_pending_total != null
            ? profile.project_feedback_pending_total
            : (projectBugsPending + projectIdeasPending + projectReviewsPending));
        var hasProjectPendingFeedback = Boolean(
            projectFeedbackPendingTotal > 0 ||
            playStatusRaw === 'pending' ||
            playStatusRaw === 'submitted' ||
            Boolean(tester && (tester.hasPendingFeedbackInProject || tester.hasProjectPendingFeedback))
        );

        var projectContributionsHtml = '';

        // 1. Checkin Discipline row
        projectContributionsHtml += '<div class="pc-dossier-detail-row" style="flex-direction: column; align-items: stretch; gap: 6px;">' +
            '<div style="display: flex; justify-content: space-between; font-size: 12px;">' +
                '<span style="color: #94a3b8;">' + esc(text('pcDossierCheckinDiscipline', 'Дисциплина чекинов')) + '</span>' +
                '<span style="font-weight: 600;">' + esc(checkinsLabel) + '</span>' +
            '</div>' +
            '<div class="pc-dossier-bar">' +
                '<div class="pc-dossier-bar__fill pc-dossier-bar__fill--sky" style="width: ' + checkinsPct + '%;"></div>' +
            '</div>' +
        '</div>';

        // 2. Google Play review row
        projectContributionsHtml += '<div class="pc-dossier-detail-row">' +
            '<span style="color: #94a3b8;">' + esc(text('pcDossierPlayReview', 'Отзыв в Google Play')) + '</span>' +
            '<span class="pc-dossier-badge-status ' + playReviewBadgeClass + '">' + esc(playReviewLabel) + '</span>' +
            (projectReviewsTotal > 0 ? '' : dossierRewardCategoryHtml(project, safeTesterId, 'review')) +
        '</div>';

        // 3. Screenshot series row (rendered if > 0)
        if (projectSeries > 0) {
            projectContributionsHtml += '<div class="pc-dossier-detail-row">' +
                '<span style="color: #94a3b8;">' + esc(text('pcDossierProjectSeries', 'Серии 3+ скриншотов')) + '</span>' +
                '<span style="font-weight: 600;">' + esc(seriesText) + '</span>' +
            '</div>';
        }

        // 4. Project Bugs (strictly omitted if 0)
        if (projectBugsTotal > 0) {
            var bAccHtml = projectBugsAccepted > 0
                ? '<span class="pc-dossier-subtext">' + esc(text('pcDossierProjectAcceptedPart', ' ({count} подтверждено)', { count: projectBugsAccepted })) + '</span>'
                : '';
            var bPendHtml = projectBugsPending > 0
                ? '<span class="pc-dossier-subtext">' + esc(text('pcDossierPendingPart', ' • {count} на рассмотрении', { count: projectBugsPending })) + '</span>'
                : '';
            var bugsProjHtml = '🐞 <strong class="pc-dossier-row-label">' + esc(text('pcDossierLabelProjectBugs', 'Баги:')) + '</strong> ' +
                esc(text('pcDossierSentCount', '{count} отправлено', { count: projectBugsTotal })) + bAccHtml + bPendHtml;
            projectContributionsHtml += '<div class="pc-dossier-detail-row">' +
                '<span>' + bugsProjHtml + '</span>' +
                dossierRewardCategoryHtml(project, safeTesterId, 'bug') +
            '</div>';
        }

        // 5. Project Ideas (strictly omitted if 0)
        if (projectIdeasTotal > 0) {
            var iAccHtml = projectIdeasAccepted > 0
                ? '<span class="pc-dossier-subtext">' + esc(text('pcDossierProjectAcceptedPart', ' ({count} подтверждено)', { count: projectIdeasAccepted })) + '</span>'
                : '';
            var iPendHtml = projectIdeasPending > 0
                ? '<span class="pc-dossier-subtext">' + esc(text('pcDossierPendingPart', ' • {count} на рассмотрении', { count: projectIdeasPending })) + '</span>'
                : '';
            var ideasProjHtml = '💡 <strong class="pc-dossier-row-label">' + esc(text('pcDossierLabelProjectIdeas', 'Рекомендации:')) + '</strong> ' +
                esc(text('pcDossierSentCount', '{count} отправлено', { count: projectIdeasTotal })) + iAccHtml + iPendHtml;
            projectContributionsHtml += '<div class="pc-dossier-detail-row">' +
                '<span>' + ideasProjHtml + '</span>' +
                dossierRewardCategoryHtml(project, safeTesterId, 'idea') +
            '</div>';
        }

        // 6. Project Reviews (strictly omitted if 0)
        if (projectReviewsTotal > 0) {
            var rAccHtml = projectReviewsAccepted > 0
                ? '<span class="pc-dossier-subtext">' + esc(text('pcDossierProjectAcceptedPart', ' ({count} подтверждено)', { count: projectReviewsAccepted })) + '</span>'
                : '';
            var rPendHtml = projectReviewsPending > 0
                ? '<span class="pc-dossier-subtext">' + esc(text('pcDossierPendingPart', ' • {count} на рассмотрении', { count: projectReviewsPending })) + '</span>'
                : '';
            var revsProjHtml = '📝 <strong class="pc-dossier-row-label">' + esc(text('pcDossierLabelProjectReviews', 'Отзывы:')) + '</strong> ' +
                esc(text('pcDossierSentCount', '{count} отправлено', { count: projectReviewsTotal })) + rAccHtml + rPendHtml;
            projectContributionsHtml += '<div class="pc-dossier-detail-row">' +
                '<span>' + revsProjHtml + '</span>' +
                dossierRewardCategoryHtml(project, safeTesterId, 'review') +
            '</div>';
        }

        // Section 4: Smart Summary
        var isExemplary = (resolvedTotal >= 3 && acceptanceRate != null && acceptanceRate >= 70 && (checkinsPct >= 70 || playReviewBadgeClass === 'pc-dossier-badge-status--green'));
        var summaryClass = '--exemplary';
        var summaryText = text('pcDossierSummaryExemplary', 'Надёжный тестер: стабильные чекины, оставляет содержательные фидбеки и отзыв в Google Play.');

        if (acceptanceRate != null && acceptanceRate < 40 && resolvedTotal >= 3) {
            summaryClass = '--mixed';
            summaryText = text('pcDossierSummaryMixed', 'Некоторые прошлые отчёты отклонялись. Рекомендуется внимательно проверить присланные замечания.');
        } else if (hasProjectPendingFeedback) {
            summaryClass = '--pending';
            summaryText = text('pcDossierSummaryPending', 'Отправил свежий отчёт в ваш проект. Ознакомьтесь с ним в списке фидбеков для начисления баллов.');
        } else if (isExemplary) {
            summaryClass = '--exemplary';
            summaryText = text('pcDossierSummaryExemplary', 'Надёжный тестер: стабильные чекины, оставляет содержательные фидбеки и отзыв в Google Play.');
        } else if (projectSeries > 0 || totalSeries >= 10 || Boolean(tester.is_screenshot_regular)) {
            summaryClass = '--explorer';
            summaryText = text('pcDossierSummaryExplorer', 'Провёл глубокий прогон приложения с серией скриншотов ключевых экранов.');
        } else if (isNewbie || resolvedTotal < 3) {
            summaryClass = '--newbie';
            summaryText = text('pcDossierSummaryNewbie', 'Новый участник сообщества — проходит свои первые тесты, репутация ещё формируется.');
        }

        return '' +
            '<div class="pc-dossier-hero">' +
                '<div class="pc-dossier-avatar">' + avatarHtml + '</div>' +
                '<div class="pc-dossier-hero__info">' +
                    '<div id="pc-dossier-tester-name" class="pc-dossier-hero__name notranslate">' + esc(fullName) + '</div>' +
                    '<div class="pc-dossier-hero__sub">' +
                        (cleanUsername ? ('<button type="button" class="pc-dossier-hero__username notranslate" onclick="event.stopPropagation(); window.pcOpenTesterTelegram(\'' + esc(cleanUsername) + '\')">@' + esc(cleanUsername) + '</button>') : '') +
                        '<span class="pc-dossier-karma-badge notranslate">' +
                            karmaIcon +
                            '<span>' + esc(karmaLabel) + '</span>' +
                        '</span>' +
                    '</div>' +
                    (typeof window.buildDossierActivityHtml === 'function' ? window.buildDossierActivityHtml(profile) : '') +
                '</div>' +
            '</div>' +
            '<section class="pc-dossier-section">' +
                '<div class="pc-dossier-section__title">' +
                    '<span class="pc-dossier-section__title-ico" aria-hidden="true">🏆</span>' +
                    '<span>' + esc(text('pcDossierSecSprints', 'Спринты и достижения')) + '</span>' +
                '</div>' +
                sprintsContent +
            '</section>' +
            '<section class="pc-dossier-section">' +
                '<div class="pc-dossier-section__title">' +
                    '<span class="pc-dossier-section__title-ico" aria-hidden="true">🎯</span>' +
                    '<span>' + esc(text('pcDossierSecQuality', 'Качество фидбеков')) + '</span>' +
                    '<span class="pc-dossier-section__subtitle">' + esc(text('pcDossierQualityPlatform', 'Глобальная история')) + '</span>' +
                '</div>' +
                '<div class="pc-dossier-detail-row" style="flex-direction: column; align-items: stretch; gap: 6px;">' +
                    '<div style="display: flex; justify-content: space-between; font-weight: 550; font-size: 12.5px;">' +
                        '<span>' + esc(qualityText) + '</span>' +
                    '</div>' +
                    '<div class="pc-dossier-bar">' +
                        '<div class="pc-dossier-bar__fill ' + barFillClass + '" style="width: ' + barWidthPct + '%;"></div>' +
                    '</div>' +
                '</div>' +
                '<div class="pc-dossier-detail-row">' +
                    '<span>' + bugsRowHtml + '</span>' +
                '</div>' +
                '<div class="pc-dossier-detail-row">' +
                    '<span>' + ideasRowHtml + '</span>' +
                '</div>' +
                '<div class="pc-dossier-detail-row">' +
                    '<span>' + reviewsRowHtml + '</span>' +
                '</div>' +
            '</section>' +
            '<section class="pc-dossier-section">' +
                '<div class="pc-dossier-section__title">' +
                    '<span class="pc-dossier-section__title-ico" aria-hidden="true">📱</span>' +
                    '<span>' + esc(text('pcDossierSecProject', 'Вклад в ваш проект')) + '</span>' +
                    '<span class="pc-dossier-section__subtitle">' + esc(text('pcCurrentLaunch', 'Current run')) + '</span>' +
                '</div>' +
                projectContributionsHtml +
            '</section>' +
            dossierRewardHistoryHtml(project, safeTesterId, opts.rewardFocus) +
            '<div class="peer-slot" data-peer-target="' + safeTesterId + '" data-peer-progress="' + Number(tester.progress_id || tester.id || 0) + '"></div>';
    }

    window.closeContributorDossierModal = function (event) {
        if (event && event.target && event.target.id !== 'contributor-dossier-modal') return;
        var modal = document.getElementById('contributor-dossier-modal');
        if (modal) modal.classList.remove('active');
        if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
    };

    window.openContributorDossierModal = async function (username, testerId, appId, options) {
        options = options || {};
        if (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.HapticFeedback) {
            try { window.Telegram.WebApp.HapticFeedback.selectionChanged(); } catch (_) {}
        }
        var modal = document.getElementById('contributor-dossier-modal');
        var bodyEl = document.getElementById('contributor-dossier-body');
        if (!modal || !bodyEl) {
            if (typeof openDossierModal === 'function') {
                return openDossierModal(username, testerId, appId);
            }
            return;
        }

        var openSeq = ++_contributorDossierSeq;
        var heading = modal.querySelector('.pc-dossier-heading');
        if (!heading) {
            bodyEl.insertAdjacentHTML('beforebegin', '<div class="pc-dossier-heading"><h2 id="pc-dossier-title"></h2></div>');
        }
        modal.querySelector('#pc-dossier-title').textContent = text('pcContributorDossierTitle', 'Tester contribution');
        bodyEl.scrollTop = 0;
        modal.classList.add('active');
        if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();

        var safeTesterId = Number(testerId || 0);
        var safeAppId = Number(appId || 0);
        var project = projectById(safeAppId);
        var rosterTester = null;
        if (project && Array.isArray(project.testers)) {
            rosterTester = project.testers.find(function (t) {
                return Number(t && (t.tester_id || t.id) || 0) === safeTesterId;
            });
        }
        var cachedProfile = (typeof _dossierProfilesCache !== 'undefined' && _dossierProfilesCache && _dossierProfilesCache[String(safeTesterId)]) || null;
        var profileKey = safeTesterId + ':' + safeAppId + ':' + Number(project && project.run_iteration || 1);
        if (_contributorDossierProfiles.has(profileKey)) {
            cachedProfile = _contributorDossierProfiles.get(profileKey);
        } else if (cachedProfile) {
            cachedProfile = Object.assign({}, cachedProfile);
            Object.keys(cachedProfile).forEach(function (key) { if (key.indexOf('project_') === 0) delete cachedProfile[key]; });
        }

        bodyEl.innerHTML = renderContributorDossierHtml({
            username: username || (rosterTester && rosterTester.username) || '',
            testerId: safeTesterId,
            appId: safeAppId,
            project: project,
            tester: rosterTester || {},
            profile: cachedProfile || rosterTester || {},
            isLoading: !cachedProfile,
            rewardFocus: options.rewardFocus,
        });
        if (window.PeerReviews) PeerReviews.scan(bodyEl);

        if (options.rewardFocus) window.pcFocusContributorRewards(options.rewardFocus);

        setupDossierSwipeDown(modal);

        try {
            var url = API_BASE + '/users/' + safeTesterId + '/profile' + (safeAppId ? ('?app_id=' + safeAppId) : '');
            var resp = await fetch(url);
            if (resp.ok) {
                var freshProfile = await resp.json();
                if (openSeq !== _contributorDossierSeq) return;
                _contributorDossierProfiles.set(profileKey, freshProfile);
                if (typeof _dossierProfilesCache !== 'undefined' && _dossierProfilesCache) {
                    _dossierProfilesCache[String(safeTesterId)] = Object.assign({}, cachedProfile || {}, freshProfile);
                }
                bodyEl.innerHTML = renderContributorDossierHtml({
                    username: username || freshProfile.username || (rosterTester && rosterTester.username) || '',
                    testerId: safeTesterId,
                    appId: safeAppId,
                    project: project,
                    tester: rosterTester || {},
                    profile: freshProfile,
                    isLoading: false,
                    rewardFocus: options.rewardFocus,
                });
                if (window.PeerReviews) PeerReviews.scan(bodyEl);
                if (options.rewardFocus) window.pcFocusContributorRewards(options.rewardFocus);
            }
        } catch (fetchErr) {
            console.warn('[ContributorDossier] profile fetch error:', fetchErr);
        }
    };

    window.smartBellButtonHtml = smartBellButtonHtml;
    window.controlActivitySignalChipHtml = controlActivitySignalChipHtml;
    window.controlRowHtml = controlRowHtml;
    window.renderContributorDossierHtml = renderContributorDossierHtml;
    window.pcRewardEntriesForTester = rewardEntriesForTester;
    window.pcRewardAmountLabel = rewardAmountLabel;
    window.pcRewardAmountHtml = rewardAmountHtml;
    window.calculateTesterControlActivityAssessment = calculateTesterControlActivityAssessment;
    window.calculateTesterControlRisk = calculateTesterControlActivityAssessment;
})();
